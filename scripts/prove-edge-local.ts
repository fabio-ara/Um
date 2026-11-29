import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
const state=JSON.parse(await readFile('.local/contest-v3.json','utf8'));assert.equal(state.kind,'local-synthetic-contest-demonstration');
const origin='http://127.0.0.1:4424';
const auth=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state.credentials)});assert.ok(auth.ok);const token=(await auth.json() as any).access_token;
const call=async(task:string,args:any,authenticated=true)=>{const r=await fetch(origin+'/api/'+task,{method:'POST',headers:{'content-type':'application/json',...(authenticated?{authorization:'Bearer '+token}:{})},body:JSON.stringify(args)});return {status:r.status,body:await r.json() as any};};
const health=await fetch(origin+'/health').then(r=>r.json()) as any;assert.equal(health.version,'0.3.0');
const capabilities=await call('capabilities',{});assert.equal(capabilities.status,200);assert.equal(capabilities.body.data.evolution,'UM-20261128-rigor-v3');
const course=await call('course_get',{courseId:state.courses[0].courseId});assert.equal(course.status,200);assert.equal(course.body.data.package.screens.length,31);
const denied=await call('course_get',{courseId:state.courses[0].courseId},false);assert.equal(denied.status,401);
const args={operationId:uuid(),fields:{name:'Perfil sintético de verificação Deno'}};const created=await call('profile_create',args);assert.equal(created.status,200);const profileId=created.body.data.result.profileId;
try{
 assert.deepEqual((await call('profile_create',args)).body,created.body);
 const edit=await call('profile_edit',{operationId:uuid(),profileId,expectedRevision:1,fields:{context:'Verificação técnica isolada.'}});assert.equal(edit.status,200);
 const stale=await call('profile_edit',{operationId:uuid(),profileId,expectedRevision:1,fields:{context:'Não persistir.'}});assert.equal(stale.status,409);
 const saved=await call('profile_get',{profileId});assert.equal(saved.body.data.fields.context,'Verificação técnica isolada.');
 await writeFile('.local/proofs/v3/edge-runtime.json',JSON.stringify({at:new Date().toISOString(),runtime:'Deno local executando staging de supabase/functions/um-api, sem gateway hospedado',port:4424,health,capabilityEvolution:capabilities.body.data.evolution,pilotCourseScreens:31,unauthorized:401,profileCreateReadEdit:true,replaySingleEffect:true,staleRevision:409,identity:JSON.parse(await readFile('.local/edge/um-api/build-identity.json','utf8'))},null,2));
 console.log('PASS: Edge/Deno local — saúde, catálogo, publicação lida, autorização, escrita/leitura, CAS e recibo.');
}finally{assert.equal((await call('profile_control',{operationId:uuid(),profileId,action:'delete'})).status,200);}
