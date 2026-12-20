import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {sealSyntheticReset} from './reset-fixture.ts';
import {courseFixture} from './course-fixture.ts';
import pg from 'pg';
const ctx=await localContext();after(ctx.close);
const proof={candidateSha:'a'.repeat(40),web:'isolated-test',backend:'isolated-test',android:'synthetic gate fixture; not APK proof',acceptance:'transactional erasure test only'};

test('chave de leitura omitida no manifesto só é resolvida pelo fingerprint congelado exato',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);await f.publish();
 const full=await sealSyntheticReset(ctx,owner.id,f.profileId);
 const payload=JSON.parse(full.serialized);payload.campaign_id='synthetic-reset-'+uuid();
 const reads=payload.targets.filter((t:any)=>t.entity_type==='course_reads');assert.ok(reads.length);
 for(const t of reads)delete t.identity.hash;
 const serialized=JSON.stringify(payload),hash=createHash('sha256').update(serialized).digest('hex');
 const sealed=(await ctx.admin.query('select um.seal_reset_campaign($1,$2,$3) r',[serialized,hash,JSON.stringify(full.columns)])).rows[0].r;
 assert.equal(sealed.state,'sealed');
 const stored=(await ctx.admin.query('select canonical_payload,manifest_hash from um.reset_campaigns where id=$1',[payload.campaign_id])).rows[0];
 assert.equal(stored.canonical_payload,serialized);assert.equal(stored.manifest_hash,hash,'não altera corte ou payload congelado');
 const keys=(await ctx.admin.query("select row_key from um.reset_targets where campaign_id=$1 and table_name='course_reads'",[payload.campaign_id])).rows;
 assert.equal(keys.length,reads.length);assert.ok(keys.every((r:any)=>typeof r.row_key.hash==='string'));
 // Another hash at the same draft/item/reader/revision cannot be selected by
 // convenience. A forged/changed original fingerprint must fail closed.
 const bad=JSON.parse(serialized);bad.campaign_id='synthetic-reset-'+uuid();bad.targets.find((t:any)=>t.entity_type==='course_reads').row_hash_without_biography='0'.repeat(32);
 const badText=JSON.stringify(bad),badHash=createHash('sha256').update(badText).digest('hex');
 await assert.rejects(ctx.admin.query('select um.seal_reset_campaign($1,$2,$3)',[badText,badHash,JSON.stringify(full.columns)]),/RESET_COMPOSITE_KEY_NOT_EXACT/);
 assert.equal((await ctx.admin.query('select count(*) n from um.reset_campaigns where id=$1',[bad.campaign_id])).rows[0].n,'0','falha não deixa campanha parcialmente registrada');
 const outcome=(await ctx.admin.query('select um.run_reset_campaign($1,$2,$3) r',[payload.campaign_id,hash,proof])).rows[0].r;
 assert.equal(outcome.state,'awaiting_files');assert.equal(outcome.receipt.counts.protected,undefined);
 assert.equal((await ctx.admin.query('select count(*) n from um.course_reads where draft_id=$1',[f.draftId])).rows[0].n,'0');
 await ctx.admin.query('select um.complete_reset_campaign($1,$2)',[payload.campaign_id,hash]);
 const ledger=(await ctx.admin.query('select um.export_reset_ledger($1) l',[payload.campaign_id])).rows[0].l;
 assert.equal(ledger.canonicalPayload,serialized);assert.equal(ledger.targets.length,payload.targets.length);
 assert.ok(ledger.targets.filter((t:any)=>t.table==='course_reads').every((t:any)=>typeof t.key.hash==='string'));
});

test('interrupção da conexão antes do commit desfaz a manutenção e permite retomar o mesmo manifesto',async()=>{
 const owner=await ctx.account();
 const profileId=(await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Interrupção sintética'}},owner) as any).result.profileId;
 const campaign=await sealSyntheticReset(ctx,owner.id,profileId);
 const runner=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});await runner.connect();
 try{
  await runner.query('begin');
  const tentative=(await runner.query('select um.run_reset_campaign($1,$2,$3) r',[campaign.id,campaign.hash,proof])).rows[0].r;
  assert.equal(tentative.state,'awaiting_files');
  // Closing the connection without COMMIT models the lost controller. Its
  // transactional locks and mutations must disappear, not strand maintenance.
 }finally{await runner.end();}
 const before=(await ctx.admin.query('select state,canonical_payload,manifest_hash from um.reset_campaigns where id=$1',[campaign.id])).rows[0];
 assert.equal(before.state,'sealed');assert.equal(before.canonical_payload,campaign.serialized);assert.equal(before.manifest_hash,campaign.hash);
 assert.equal((await ctx.admin.query('select fields from um.profiles where id=$1',[profileId])).rows[0].fields.name,'Interrupção sintética');
 assert.equal((await ctx.admin.query('select count(*) from um.reset_epochs where campaign_id=$1',[campaign.id])).rows[0].count,'0');
 assert.equal((await campaign.run()).state,'awaiting_files');
 await ctx.admin.query('select um.complete_reset_campaign($1,$2)',[campaign.id,campaign.hash]);
 assert.equal((await campaign.run()).state,'completed');
});

test('novo hash após resolução da chave congelada protege a cascata inteira',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);await f.publish();
 const full=await sealSyntheticReset(ctx,owner.id,f.profileId),payload=JSON.parse(full.serialized);
 payload.campaign_id='synthetic-reset-'+uuid();for(const t of payload.targets.filter((t:any)=>t.entity_type==='course_reads'))delete t.identity.hash;
 const serialized=JSON.stringify(payload),hash=createHash('sha256').update(serialized).digest('hex');
 await ctx.admin.query('select um.seal_reset_campaign($1,$2,$3)',[serialized,hash,JSON.stringify(full.columns)]);
 const row=(await ctx.admin.query('select to_jsonb(r) r from um.course_reads r where draft_id=$1 limit 1',[f.draftId])).rows[0].r;
 row.hash='b'.repeat(64);await ctx.admin.query('insert into um.course_reads select * from jsonb_populate_record(null::um.course_reads,$1)',[row]);
 const result=(await ctx.admin.query('select um.run_reset_campaign($1,$2,$3) r',[payload.campaign_id,hash,proof])).rows[0].r;
 assert.ok(result.receipt.counts.protected>0);
 assert.equal((await ctx.admin.query('select count(*) n from um.course_reads where draft_id=$1 and hash=$2',[f.draftId,row.hash])).rows[0].n,'1');
 assert.equal((await ctx.admin.query('select count(*) n from um.courses where id=$1',[f.courseId])).rows[0].n,'1','cascata não apaga leitura nova nem o curso do qual depende');
});
test('campanha congelada apaga curso pessoal completo, conserva Auth/fontes e bloqueia fila antiga com outro ID',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner);await f.publish();
 const campaign=await sealSyntheticReset(ctx,owner.id,f.profileId),beforeAuth=(await ctx.admin.query('select id from auth.users where id=$1',[owner.id])).rows;
 await assert.rejects(ctx.admin.query('select um.run_reset_campaign($1,$2,$3)',[campaign.id,campaign.hash,{}]),/RESET_RELEASE/);
 const outcome=await campaign.run();assert.equal(outcome.state,'awaiting_files');assert.equal(outcome.receipt.counts.protected,undefined);
 assert.equal((await ctx.admin.query('select count(*) from um.courses where id=$1',[f.courseId])).rows[0].count,'0');
 assert.equal((await ctx.admin.query('select count(*) from um.course_items where draft_id=$1',[f.draftId])).rows[0].count,'0');
 assert.deepEqual((await ctx.admin.query('select fields from um.profiles where id=$1',[f.profileId])).rows[0].fields,{});
 assert.deepEqual((await ctx.admin.query('select id from auth.users where id=$1',[owner.id])).rows,beforeAuth);
 assert.equal((await ctx.admin.query('select count(*) from um.sources where id=$1',[f.sourceId])).rows[0].count,'1');
 const receipt=(await ctx.admin.query('select um.complete_reset_campaign($1,$2) r',[campaign.id,campaign.hash])).rows[0].r;
 assert.deepEqual((await campaign.run()).receipt,receipt,'campanha concluída retorna recibo e nunca recalcula o corte');
 const request={operationId:uuid(),profileId:f.profileId,objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista',discipline:'Informática',noticeUrl:'',goal:''}};
 await assert.rejects(execute('preparation_request',request,owner),(e:any)=>e.code==='DATA_EPOCH_CHANGED');
 await assert.rejects(execute('preparation_request',{...request,operationId:uuid()},owner),(e:any)=>e.code==='DATA_EPOCH_CHANGED');
 await assert.rejects(transaction(owner,db=>db.query("update um.profiles set fields='{}',revision=revision+1 where id=$1",[f.profileId])),/DATA_EPOCH_CHANGED/,'guarda também existe no banco');
 const epochs=await execute('data_epoch_get',{},owner) as any;
 assert.equal(epochs.account,1);assert.equal(epochs.profiles[f.profileId],1);
 const fresh=await execute('preparation_request',{...request,operationId:uuid(),dataEpochs:epochs},owner) as any;assert.equal(fresh.status,'confirmed');
 await campaign.run();assert.equal((await ctx.admin.query('select count(*) from um.preparations where id=$1',[fresh.result.preparationId])).rows[0].count,'1');
 await assert.rejects(ctx.admin.query('select um.seal_reset_campaign($1,$2,$3)',[campaign.serialized.replace('Concurso inexistente','x')+' ',campaign.hash,JSON.stringify(campaign.columns)]),/RESET_HASH/);
 await assert.rejects(transaction(owner,db=>db.query('select um.run_reset_campaign($1,$2,$3)',[campaign.id,campaign.hash,proof])),/permission denied/);
});

test('cascata com descendente pós-T0 preserva a preparação inteira; alterações e pessoas alheias sobrevivem',async()=>{
 const owner=await ctx.account(),other=await ctx.account();
 const profileId=(await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa fictícia'}},owner) as any).result.profileId;
 const prep=(await execute('preparation_request',{operationId:uuid(),profileId,objective:{purpose:'contest',contest:'Concurso',role:'Cargo',discipline:'Informática',noticeUrl:'',goal:''}},owner) as any).result.preparationId;
 await execute('preparation_authorize',{operationId:uuid(),preparationId:prep,expectedRevision:1,authorAllowed:true,items:[],recipient:'chatgpt',understandsDisclosure:true},owner);
 const unrelated=(await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Outra pessoa fictícia'}},other) as any).result.profileId;
 await execute('preparation_define',{operationId:uuid(),preparationId:prep,expectedRevision:2,objective:{purpose:'contest',contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',sourceUrls:[]},nextStep:'Preparar curso.'},owner);
 const campaign=await sealSyntheticReset(ctx,owner.id,profileId);
 // New course is not in the immutable list. ON DELETE SET NULL must be guarded.
 const f=await courseFixture(owner,true,{profileId,preparationId:prep,contextIds:[]});
 await execute('profile_update',{operationId:uuid(),profileId,expectedRevision:2,fields:{repertoire:'Relato novo após T0.'}},owner);
 const before=(await ctx.admin.query('select to_jsonb(t) r from um.profiles t where id=$1',[unrelated])).rows;
 const outcome=await campaign.run();assert.ok(outcome.receipt.counts.protected>=2);
 assert.equal((await ctx.admin.query('select preparation_id from um.courses where id=$1',[f.courseId])).rows[0].preparation_id,prep);
 assert.equal((await ctx.admin.query('select fields from um.profiles where id=$1',[profileId])).rows[0].fields.repertoire,'Relato novo após T0.');
 assert.deepEqual((await ctx.admin.query('select to_jsonb(t) r from um.profiles t where id=$1',[unrelated])).rows,before);
 const stored=(await ctx.admin.query('select canonical_payload,manifest_hash from um.reset_campaigns where id=$1',[campaign.id])).rows[0];
 assert.equal(stored.canonical_payload,campaign.serialized);assert.equal(stored.manifest_hash,campaign.hash);
 await campaign.run();assert.equal((await ctx.admin.query('select count(*) from um.courses where id=$1',[f.courseId])).rows[0].count,'1');
});

test('escrita concorrente que aguardou a transação da limpeza não atravessa a geração antiga',async()=>{
 const owner=await ctx.account();
 const profileId=(await execute('profile_create',{operationId:uuid(),self:true,fields:{}},owner) as any).result.profileId;
 const campaign=await sealSyntheticReset(ctx,owner.id,profileId);
 await ctx.admin.query('begin');let committed=false;
 try{
  await campaign.run();
  const pending=execute('preparation_request',{operationId:uuid(),profileId,objective:{purpose:'contest',contest:'Concurso',role:'Cargo',discipline:'Informática',noticeUrl:'',goal:''}},owner);
  const observed=pending.then(()=>({accepted:true}),error=>({accepted:false,code:error.code}));
  let waiting=false;
  for(let n=0;n<100&&!waiting;n++){
   waiting=(await ctx.admin.query("select exists(select 1 from pg_stat_activity where application_name='um' and wait_event_type='Lock') waiting")).rows[0].waiting;
   if(!waiting)await new Promise(resolve=>setTimeout(resolve,20));
  }
  assert.equal(waiting,true,'a escrita alcançou o banco durante a manutenção transacional');
  await ctx.admin.query('commit');committed=true;
  assert.deepEqual(await observed,{accepted:false,code:'DATA_EPOCH_CHANGED'});
  assert.equal((await ctx.admin.query('select count(*) from um.preparations where profile_id=$1',[profileId])).rows[0].count,'0');
 }finally{if(!committed)await ctx.admin.query('rollback');}
});

test('ledger externo reaplica exclusões em backup anterior sem reabrir conteúdo nem aceitar fila antiga',async()=>{
 const owner=await ctx.account();
 const profileId=(await execute('profile_create',{operationId:uuid(),self:true,fields:{name:'Backup sintético'}},owner) as any).result.profileId,itemId=uuid();
 const args={operationId:uuid(),profileId,dataEpochs:await execute('data_epoch_get',{},owner),changes:[{id:itemId,kind:'relato',expectedRevision:0,body:{titulo:'Registro',texto:'Conteúdo sintético que será retirado'}}]};
 await execute('repertoire_apply',args,owner);
 const oldProfile=(await ctx.admin.query('select to_jsonb(t) r from um.profiles t where id=$1',[profileId])).rows[0].r;
 const oldMemory=(await ctx.admin.query('select to_jsonb(t) r from um.entries t where id=$1',[itemId])).rows[0].r;
 const version=(await ctx.admin.query('select to_jsonb(t) r from um.entry_versions t where id=$1',[itemId])).rows[0].r;
 const campaign=await sealSyntheticReset(ctx,owner.id,profileId);
 assert.ok(campaign.payload.targets.some(t=>t.entity_type==='entries'));
 assert.ok(campaign.payload.targets.some(t=>t.entity_type==='entry_versions'));
 await campaign.run();
 assert.equal((await ctx.admin.query('select count(*) n from um.entries where profile_id=$1',[profileId])).rows[0].n,'0');
 assert.equal((await ctx.admin.query('select count(*) n from um.entry_versions where profile_id=$1',[profileId])).rows[0].n,'0');
 await ctx.admin.query('select um.complete_reset_campaign($1,$2)',[campaign.id,campaign.hash]);
 const ledger=(await ctx.admin.query('select um.export_reset_ledger($1) ledger',[campaign.id])).rows[0].ledger;
 assert.ok(!JSON.stringify(ledger).includes(args.changes[0].body.texto),'ledger não contém corpos biográficos');
 // Model a restore of the exact old row images, like pg_restore with triggers
 // suspended by its privileged operator. LocalContext guards the isolated DB;
 // only these two synthetic rows and their own campaign metadata are touched.
 await ctx.admin.query('begin');
 try{
  await ctx.admin.query('set local session_replication_role=replica');
  await ctx.admin.query('delete from um.profiles where id=$1',[profileId]);
  await ctx.admin.query('insert into um.profiles select * from jsonb_populate_record(null::um.profiles,$1)',[oldProfile]);
  await ctx.admin.query('insert into um.entries select * from jsonb_populate_record(null::um.entries,$1)',[oldMemory]);
  await ctx.admin.query('insert into um.entry_versions select * from jsonb_populate_record(null::um.entry_versions,$1)',[version]);
  await ctx.admin.query('delete from um.reset_epochs where campaign_id=$1',[campaign.id]);
  await ctx.admin.query('delete from um.reset_targets where campaign_id=$1',[campaign.id]);
  await ctx.admin.query('delete from um.reset_campaigns where id=$1',[campaign.id]);
  await ctx.admin.query('commit');
 }catch(error){await ctx.admin.query('rollback');throw error;}
 assert.equal((await ctx.admin.query('select body->>\'texto\' as value from um.entries where id=$1',[itemId])).rows[0].value,args.changes[0].body.texto);
 const replay=(await ctx.admin.query('select um.restore_reset_ledger($1) r',[ledger])).rows[0].r;assert.equal(replay.state,'awaiting_files');
 assert.equal((await ctx.admin.query('select count(*) from um.entries where id=$1',[itemId])).rows[0].count,'0');
 assert.deepEqual((await ctx.admin.query('select fields from um.profiles where id=$1',[profileId])).rows[0].fields,{});
 await ctx.admin.query('select um.complete_reset_campaign($1,$2)',[campaign.id,campaign.hash]);
 await assert.rejects(execute('repertoire_apply',{...args,operationId:uuid(),dataEpochs:{account:0,profiles:{[profileId]:0}}},owner),(e:any)=>['DATA_EPOCH_CHANGED','MEMORY_EPOCH'].includes(e.code));
 const epochs=await execute('data_epoch_get',{},owner) as any;assert.ok(epochs.account>=1);assert.ok(epochs.profiles[profileId]>=1);
 await execute('repertoire_apply',{...args,operationId:uuid(),changes:[{id:uuid(),kind:'relato',expectedRevision:0,body:{titulo:'Registro',texto:'Dado novo após restauração'}}],dataEpochs:epochs},owner);
 const again=(await ctx.admin.query('select um.restore_reset_ledger($1) r',[ledger])).rows[0].r;assert.equal(again.state,'completed');
 assert.equal((await ctx.admin.query('select body->>\'texto\' as value from um.entries where profile_id=$1',[profileId])).rows[0].value,'Dado novo após restauração');
});
