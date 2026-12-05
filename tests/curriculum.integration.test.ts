import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {validateCurriculum} from '../src/curriculum.ts';
import type {CoursePlan} from '../src/course-contracts.ts';
const ctx=await localContext();const curriculumIds:string[]=[];
after(async()=>{for(const id of curriculumIds)await ctx.admin.query('delete from um.curriculum_versions where id=$1',[id]);await ctx.close();});
test('F33: autores concorrentes recuperam uma estrutura canônica, sem equivalência por título',async()=>{
 const first=await ctx.account(),second=await ctx.account(),f=await courseFixture(first);
 const objective={contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()};
 const args={objective,sources:[{url:'https://example.org/edital-sintetico',title:'Escopo sintético',version:'1',sha256:'a'.repeat(64)}],blocks:[{id:uuid(),title:'Consultas',topicId:f.topicId,topicTitle:'Consultas SQL',objective:'Distinguir seleção, origem e filtragem.',knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[],sourceUrls:['https://example.org/edital-sintetico']}],publicStructureOnly:true};
 const results=await Promise.all([execute('curriculum_register',{...args,operationId:uuid()},first),execute('curriculum_register',{...args,operationId:uuid()},second)]) as any[];
 const id=results[0].result.curriculumVersionId;curriculumIds.push(id);assert.equal(results[1].result.curriculumVersionId,id);assert.equal(results.filter(r=>r.result.reused).length,1);
 const incompatible=await execute('curriculum_register',{...args,operationId:uuid(),blocks:[{...args.blocks[0],id:uuid()}]},second) as any;
 assert.equal(incompatible.result.curriculumVersionId,id);assert.equal(incompatible.result.adaptToExistingStructure,true);
 const block={id:args.blocks[0].id,topicId:f.topicId,title:'Consultas',screenIds:f.screens.map(s=>s.id),knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[]};
 await f.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan:{...f.plan,curriculumVersionId:id,learningBlocks:[block]},nextStep:'Conferir a identidade de cada bloco.'});
 await f.publish(3);
 assert.equal((await f.call('course_get',{courseId:f.courseId})).package.plan.curriculumVersionId,id);
 await assert.rejects(transaction(second,db=>db.query('update um.curriculum_versions set blocks=$2 where id=$1',[id,'[]'])));
 const changedVersion=await execute('curriculum_register',{...args,operationId:uuid(),objective:{...objective,noticeVersion:'retificação 2'}},second) as any;
 curriculumIds.push(changedVersion.result.curriculumVersionId);assert.notEqual(changedVersion.result.curriculumVersionId,id);
});

test('conhecimentos e pré-requisitos equivalentes não dependem da ordem dos IDs, sem aceitar membros diferentes ou repetidos',async()=>{
 const author=await ctx.account(),topicId=uuid(),ids=[uuid(),uuid(),uuid()],knowledge=[uuid(),uuid()];
 const objective={contest:'Concurso sintético',role:'Analista',discipline:'Informática',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()};
 const blocks=ids.map((id,n)=>({id,title:'Bloco '+n,topicId,topicTitle:'Informática',objective:'Comparar relações distintas.',knowledgeIds:knowledge,prerequisiteBlockIds:n===2?ids.slice(0,2):[],sourceUrls:['https://example.org/edital-sintetico']}));
 const result=await execute('curriculum_register',{operationId:uuid(),objective,sources:[{url:'https://example.org/edital-sintetico',title:'Escopo sintético',version:'1',sha256:'b'.repeat(64)}],blocks,publicStructureOnly:true},author) as any;
 const curriculumVersionId=result.result.curriculumVersionId;curriculumIds.push(curriculumVersionId);
 const plan={topics:[],requirements:[],prerequisites:[],curriculumVersionId,learningBlocks:blocks.map(b=>({...b,screenIds:[uuid()],knowledgeIds:[...b.knowledgeIds].reverse(),prerequisiteBlockIds:[...b.prerequisiteBlockIds].reverse()}))} as CoursePlan;
 await transaction(author,db=>validateCurriculum(db,plan,objective));
 for(const change of ['different','missing','duplicate','prerequisite','identity']){
  const bad=structuredClone(plan),block=bad.learningBlocks![2];
  if(change==='different')block.knowledgeIds[0]=uuid();
  if(change==='missing')block.knowledgeIds.pop();
  if(change==='duplicate')block.knowledgeIds[0]=block.knowledgeIds[1];
  if(change==='prerequisite')block.prerequisiteBlockIds.pop();
  if(change==='identity')block.id=uuid();
  await assert.rejects(transaction(author,db=>validateCurriculum(db,bad,objective)),(e:any)=>e.code==='CURRICULUM');
 }
});
