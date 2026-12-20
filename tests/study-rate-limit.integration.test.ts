import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {httpHandler} from '../src/http.ts';
import {studySourceDigest} from '../src/study-rate-limit.ts';
import {createApp} from '../src/server.ts';
import {config} from '../src/config.ts';
import pg from 'pg';
const ctx=await localContext();after(()=>ctx.close());
const address=(last:number)=>`2001:db8:${randomUUID().slice(0,4)}::${last}`;
async function fillBuckets(hash:string,attempts:number){await ctx.admin.query(`insert into um.study_exchange_source_limits(bucket,source_hash,attempts)
 select b,$1,$2 from generate_series(floor(extract(epoch from clock_timestamp())/60)::bigint,floor(extract(epoch from clock_timestamp())/60)::bigint+1) b
 on conflict(bucket,source_hash) do update set attempts=excluded.attempts`,[hash,attempts]);}
const request=(code:string,headers:Record<string,string>={})=>new Request('http://127.0.0.1:4417/api/study_code_exchange',{method:'POST',headers:{'X-Um-Version':'0.0.1','content-type':'application/json',...headers},body:JSON.stringify({code})});

test('invalid attempts are bounded per source before validation; another source can use a valid code',async()=>{
 const owner=await ctx.account(),f=await courseFixture(owner,false),issued=await f.call('study_code_create',{operationId:randomUUID(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[]});
 const bad=address(1),good=address(2),digest=studySourceDigest(bad);
 try{
  await fillBuckets(digest,59);
  const invalid=await httpHandler(request('x'),{clientAddress:bad});assert.equal(invalid.status,400);
  const blocked=await httpHandler(request(issued.code,{'cf-connecting-ip':good,'x-forwarded-for':good}),{clientAddress:bad});assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'60');
  const allowed=await httpHandler(request(issued.code),{clientAddress:good});assert.equal(allowed.status,200);
  const student=(await allowed.json() as any).data;assert.equal(student.profileId,f.profileId);
  const admin=await httpHandler(new Request('http://127.0.0.1:4417/api/profile_list',{method:'POST',headers:{'X-Um-Version':'0.0.1','content-type':'application/json',authorization:'Bearer '+student.token},body:'{}'}),{clientAddress:good});assert.equal(admin.status,403);
  const expired=studySourceDigest(address(4));await ctx.admin.query('insert into um.study_exchange_source_limits values(floor(extract(epoch from clock_timestamp())/60)::bigint-3,$1,61)',[expired]);
  assert.equal((await ctx.admin.query('select um.consume_study_exchange_attempt($1) allowed',[expired])).rows[0].allowed,true,'Expired fixed UTC-minute budget resets');await ctx.admin.query('delete from um.study_exchange_source_limits where source_hash=$1',[expired]);
  assert.equal(studySourceDigest('::ffff:192.0.2.1'),studySourceDigest('192.0.2.1'));
 }finally{await ctx.admin.query('delete from um.study_exchange_source_limits where source_hash=any($1)',[[digest,studySourceDigest(good)]]);}
});

test('concurrent source attempts share one atomic budget and source counters are not publicly readable',async()=>{
 const digest=studySourceDigest(address(3));await fillBuckets(digest,59);
 try{
  const parallel=new pg.Pool({connectionString:process.env.MIGRATION_DATABASE_URL,max:6});
  const clients=await Promise.all(Array.from({length:6},()=>parallel.connect()));
  const results=await Promise.all(clients.map(async db=>{try{return await db.query('select um.consume_study_exchange_attempt($1) allowed',[digest]);}finally{db.release();}}));await parallel.end();
  assert.equal(results.filter(r=>r.rows[0].allowed).length,1);
  const before=(await ctx.admin.query('select bucket,xmin::text,ctid::text,attempts from um.study_exchange_source_limits where source_hash=$1 order by bucket',[digest])).rows;
  for(let i=0;i<12;i++)assert.equal((await ctx.admin.query('select um.consume_study_exchange_attempt($1) allowed',[digest])).rows[0].allowed,false);
  assert.deepEqual((await ctx.admin.query('select bucket,xmin::text,ctid::text,attempts from um.study_exchange_source_limits where source_hash=$1 order by bucket',[digest])).rows,before,'Blocked source does not write another tuple');
  await ctx.admin.query('begin');await ctx.admin.query('set local role authenticated');
  await assert.rejects(ctx.admin.query('select * from um.study_exchange_source_limits'),/permission denied/);await ctx.admin.query('rollback');
 }finally{await ctx.admin.query('rollback');await ctx.admin.query('delete from um.study_exchange_source_limits where source_hash=$1',[digest]);}
});

test('Node adapter takes the socket peer and ignores forged forwarding headers',async()=>{
 const digest=studySourceDigest('127.0.0.1');await fillBuckets(digest,60);const server=createApp().listen(0,'127.0.0.1'),originalOrigin=config.apiOrigin;
 try{
  await new Promise<void>(resolve=>server.once('listening',resolve));const port=(server.address() as any).port;
  config.apiOrigin=`http://127.0.0.1:${port}`;
  const response=await fetch(config.apiOrigin+'/api/study_code_exchange',{method:'POST',headers:{'X-Um-Version':'0.0.1','content-type':'application/json','cf-connecting-ip':'192.0.2.99','x-forwarded-for':'198.51.100.23'},body:'{"code":"x"}'});assert.equal(response.status,429);
 }finally{config.apiOrigin=originalOrigin;await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));await ctx.admin.query('delete from um.study_exchange_source_limits where source_hash=$1',[digest]);}
});
