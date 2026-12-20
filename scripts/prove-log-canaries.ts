import {localContext} from '../tests/local-context.ts';
import {courseFixture} from '../tests/course-fixture.ts';
import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
const ctx=await localContext(),account=await ctx.accountSession(),f=await courseFixture(account.identity,false),canary='personal-canary-'+uuid();
const call=async(task:string,args:any)=>{const response=await fetch('http://127.0.0.1:4417/api/'+task,{method:'POST',headers:{'X-Um-Version':'0.0.1',authorization:'Bearer '+account.session.access_token,'content-type':'application/json'},body:JSON.stringify(args)});return {status:response.status,data:await response.json() as any};};
try{
 const edit=await call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,fields:{canary}});assert.equal(edit.status,200);
 const code=await call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[]});assert.equal(code.status,200);
 const invitation=await call('invite_create',{operationId:uuid(),profileId:f.profileId});assert.equal(invitation.status,200);
 const failure=await call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:1,fields:{canary}});assert.equal(failure.status,409);assert.ok(!JSON.stringify(failure).includes(canary));
 const removed=await call('profile_edit',{operationId:uuid(),profileId:f.profileId,expectedRevision:2,removeFields:['canary'],derivedData:'delete_courses_and_answers'});assert.equal(removed.status,200);
 const secrets=[canary,code.data.data.code,invitation.data.data.token];assert.ok(secrets.every(s=>typeof s==='string'&&s.length>10));
 const rows=(await ctx.admin.query('select * from um.operations where account_id=$1',[account.identity.id])).rows;for(const s of secrets)assert.ok(!JSON.stringify(rows).includes(s));

 console.log('Canários enviados por HTTP real; respostas e recibos sem valores brutos.');
}finally{await ctx.close();}
