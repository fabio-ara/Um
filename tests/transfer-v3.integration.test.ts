import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,randomBytes} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {transaction,operation} from '../src/db.ts';
import {exchangeStudyCode,studyIdentity} from '../src/study-access.ts';
const ctx=await localContext();after(ctx.close);

test('transferência expirada libera nova solicitação sem reativar o aceite antigo',async()=>{
 const owner=await ctx.account(),recipient=await ctx.accountSession(),f=await courseFixture(owner,false),{call}=f;
 const request=async()=> (await call('transfer_request',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,destinationEmail:recipient.credentials.email})).result.transferId;
 const expired=await request();
 await ctx.admin.query("update um.profile_transfers set expires_at=now()-interval '1 second' where id=$1",[expired]);
 await assert.rejects(call('transfer_accept',{operationId:uuid(),transferId:expired,accept:true},recipient.identity),/Transferência indisponível/);
 const concurrent=await Promise.allSettled([
  call('transfer_accept',{operationId:uuid(),transferId:expired,accept:true},recipient.identity),request()
 ]);
 assert.equal(concurrent[0].status,'rejected');
 if(concurrent[0].status==='rejected')assert.match(concurrent[0].reason.message,/Transferência indisponível/);
 assert.equal(concurrent[1].status,'fulfilled');
 const current=concurrent[1].status==='fulfilled'?concurrent[1].value:undefined;assert.notEqual(current,expired);
 assert.equal((await ctx.admin.query('select status from um.profile_transfers where id=$1',[expired])).rows[0].status,'cancelled');
 await assert.rejects(call('transfer_accept',{operationId:uuid(),transferId:expired,accept:true},recipient.identity),/Transferência indisponível/);
 await call('transfer_accept',{operationId:uuid(),transferId:current,accept:true},recipient.identity);
 await assert.rejects(call('transfer_request',{operationId:uuid(),profileId:f.profileId,expectedRevision:2,destinationEmail:recipient.credentials.email}),/indisponível/);
});

test('limite de trocas pertence ao código; esgotar um não bloqueia outro',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner,false),{call}=f;
 const issue=()=>call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],expiresInDays:1});
 const a=await issue(),b=await issue();
 await ctx.admin.query('begin');
 try {
  const bucket=Number((await ctx.admin.query('select floor(extract(epoch from clock_timestamp())/60) bucket')).rows[0].bucket),digest=(await ctx.admin.query('select token_hash from um.study_codes where id=$1',[a.result.codeId])).rows[0].token_hash;
  // Exhaust both adjacent windows so crossing a minute during the assertion
  // cannot make this a flaky test. The clock comes from the actual database.
  await ctx.admin.query('insert into um.study_exchange_limits(bucket,attempts,code_id) values($1,60,$3),($2,60,$3)',[bucket,bucket+1,a.result.codeId]);
  // A whole minute of calls is represented by the actual persisted counter.
  assert.equal((await ctx.admin.query('select um.exchange_study_code($1,$2,$3) id',[digest,uuid(),'3'.repeat(64)])).rows[0].id,null);
  assert.equal((await ctx.admin.query('select max(attempts) attempts from um.study_exchange_limits where code_id=$1',[a.result.codeId])).rows[0].attempts,61);
  const other=(await ctx.admin.query('select token_hash from um.study_codes where id=$1',[b.result.codeId])).rows[0].token_hash;
  assert.equal((await ctx.admin.query('select um.exchange_study_code($1,$2,$3) id',[other,uuid(),'4'.repeat(64)])).rows[0].id,f.profileId);
 } finally {await ctx.admin.query('rollback');}
});

test('transferência: recusa, falha antes do commit e repetição não separam identidade e permissões',async()=>{
 const owner=await ctx.account(),recipient=await ctx.accountSession(),f=await courseFixture(owner,false),{call}=f;await f.publish();
 const request=async()=> (await call('transfer_request',{operationId:uuid(),profileId:f.profileId,expectedRevision:(await call('profile_get',{profileId:f.profileId})).revision,destinationEmail:recipient.credentials.email})).result.transferId;
 const declined=await request();await call('transfer_accept',{operationId:uuid(),transferId:declined,accept:false},recipient.identity);
 assert.equal((await call('profile_get',{profileId:f.profileId})).holderId,null);
 assert.equal((await ctx.admin.query('select status from um.profile_transfers where id=$1',[declined])).rows[0].status,'declined');
 const transferId=await request(),args={operationId:uuid(),transferId,accept:true};
 await assert.rejects(transaction(recipient.identity,async db=>{
  await operation(db,recipient.identity,args.operationId,'transfer_accept',args,async()=>({profileId:(await db.query('select um.accept_profile_transfer($1,true) id',[transferId])).rows[0].id,accepted:true}));
  throw Error('controlled-before-commit');
 }),/controlled-before-commit/);
 assert.equal((await call('profile_get',{profileId:f.profileId})).holderId,null);
 assert.equal((await ctx.admin.query('select status from um.profile_transfers where id=$1',[transferId])).rows[0].status,'pending');
 assert.equal((await ctx.admin.query('select id from um.operations where id=$1',[args.operationId])).rowCount,0);
 const receipt=await call('transfer_accept',args,recipient.identity);assert.deepEqual(await call('transfer_accept',args,recipient.identity),receipt);
 assert.equal((await call('profile_get',{profileId:f.profileId},recipient.identity)).holderId,recipient.identity.id);
 await assert.rejects(call('course_get',{courseId:f.courseId}),/indisponível/);
});

test('códigos expiram e revogam; canários pessoais e segredos não entram em recibos persistidos',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner,false),{call}=f,canary='private-canary-'+uuid();
 await call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,fields:{privateField:canary}});
 const invite=await call('invite_create',{operationId:uuid(),profileId:f.profileId});
 const issued=await call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],expiresInDays:1});
 const listed=await call('study_code_list',{profileId:f.profileId});assert.ok(!JSON.stringify(listed).includes(issued.code));
 // Isolated transaction: exercise the actual SQL limiter, then restore its prior
 // counters by rollback. No production/global rate configuration is changed.
 await ctx.admin.query('begin');
 try{
  for(let i=0;i<61;i++)assert.equal((await ctx.admin.query('select um.exchange_study_code($1,$2,$3) id',['0'.repeat(64),uuid(),'1'.repeat(64)])).rows[0].id,null);
  const digest=(await ctx.admin.query('select token_hash from um.study_codes where id=$1',[issued.result.codeId])).rows[0].token_hash;
  assert.equal((await ctx.admin.query('select um.exchange_study_code($1,$2,$3) id',[digest,uuid(),'2'.repeat(64)])).rows[0].id,f.profileId,'Tentativas inválidas não bloqueiam um estudante com código válido.');
 }finally{await ctx.admin.query('rollback');}
 const student=studyIdentity('Bearer '+(await exchangeStudyCode({code:issued.code})).token)!;
 await ctx.admin.query("update um.study_codes set expires_at=now()-interval '1 second' where id=$1",[issued.result.codeId]);
 await assert.rejects(exchangeStudyCode({code:issued.code}),/inválido|expirado/);await assert.rejects(call('course_list',{profileId:f.profileId},student),/revogada/);
 await assert.rejects(exchangeStudyCode({code:randomBytes(32).toString('base64url')}),/inválido|expirado/);
 await call('study_code_update',{operationId:uuid(),profileId:f.profileId,codeId:issued.result.codeId,expectedRevision:1,courseIds:[f.courseId],questionnaireIds:[],revoked:true});
 await call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:2,removeFields:['privateField']});
 assert.equal((await call('profile_get',{profileId:f.profileId})).fields.privateField,undefined);
 const receipts=JSON.stringify((await ctx.admin.query('select * from um.operations where account_id=$1',[owner.id])).rows);
 for(const secret of [canary,invite.token,issued.code])assert.ok(!receipts.includes(secret));
 await assert.rejects(call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,fields:{privateField:canary}}),/mudou/);
 const afterFailure=JSON.stringify((await ctx.admin.query('select * from um.operations where account_id=$1',[owner.id])).rows);assert.ok(!afterFailure.includes(canary));
});
