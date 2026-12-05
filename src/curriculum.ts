import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {contentHash,operation,transaction,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import type {CoursePlan} from './course-contracts.ts';
const text=z.string().trim().min(1).max(2000),title=text.max(500);
export const curriculumObjectiveSchema=z.strictObject({contest:title,role:title,discipline:title,notice:title,noticeVersion:title,curriculumVersion:title});
const sourceSchema=z.strictObject({url:z.url().max(2000),title,version:title,sha256:z.string().regex(/^[a-f0-9]{64}$/)});
const blockSchema=z.strictObject({id,title,topicId:id,topicTitle:title,objective:text,knowledgeIds:z.array(id).min(1).max(100),prerequisiteBlockIds:z.array(id).max(100),sourceUrls:z.array(z.url().max(2000)).min(1).max(20)});
export const curriculumSchemas={
 curriculum_list:z.strictObject({query:z.string().max(200).default(''),offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20)}),
 curriculum_get:z.strictObject({curriculumVersionId:id}),
 curriculum_register:z.strictObject({operationId:id,objective:curriculumObjectiveSchema,sources:z.array(sourceSchema).min(1).max(100),blocks:z.array(blockSchema).min(1).max(500),publicStructureOnly:z.literal(true)}),
};
export const curriculumReadTasks=new Set(['curriculum_get','curriculum_list']);
export async function curriculumTask(identity:Identity,task:keyof typeof curriculumSchemas,input:unknown){
 const a=curriculumSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  if(task==='curriculum_get'){const row=(await db.query('select id,identity_hash,definition_hash,objective,sources,blocks from um.curriculum_versions where id=$1',[a.curriculumVersionId])).rows[0];ensure(row,'NOT_FOUND','Estrutura curricular indisponível.',404);return row;}
  if(task==='curriculum_list')return {items:(await db.query('select id,identity_hash,objective,sources from um.curriculum_versions where objective::text ilike $1 order by created_at,id limit $2 offset $3',[`%${a.query}%`,a.limit,a.offset])).rows,offset:a.offset,limit:a.limit};
  const sources=[...a.sources].sort((x:any,y:any)=>x.url.localeCompare(y.url)),urls=new Set(sources.map((s:any)=>s.url));
  for(const source of sources){const url=new URL(source.url);ensure(url.protocol==='https:'&&!url.username&&!url.password,'SOURCE','A estrutura compartilhada exige URLs públicas HTTPS sem credenciais.');}
  ensure(urls.size===sources.length,'DUPLICATE','Fonte curricular repetida.');
  const visited=new Set<string>();
  for(const block of a.blocks){ensure(!visited.has(block.id)&&block.prerequisiteBlockIds.every((p:string)=>visited.has(p)),'PREREQUISITE','Blocos repetidos ou pré-requisitos fora da ordem.');ensure(block.sourceUrls.every((url:string)=>urls.has(url)),'SOURCE','Bloco sem fonte do escopo.');visited.add(block.id);}
  const fingerprint=contentHash({objective:a.objective,sources}),definitionHash=contentHash(a.blocks);
  return operation(db,identity,a.operationId,task,a,async()=>{
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`curriculum:${fingerprint}`]);
   const prior=(await db.query('select id,definition_hash from um.curriculum_versions where identity_hash=$1',[fingerprint])).rows[0];
   if(prior)return {curriculumVersionId:prior.id,reused:true,adaptToExistingStructure:prior.definition_hash!==definitionHash};
   const row=(await db.query('insert into um.curriculum_versions(identity_hash,definition_hash,objective,sources,blocks,created_by) values($1,$2,$3,$4,$5,$6) returning id',[fingerprint,definitionHash,JSON.stringify(a.objective),JSON.stringify(sources),JSON.stringify(a.blocks),identity.id])).rows[0];
   return {curriculumVersionId:row.id,reused:false,adaptToExistingStructure:false};
  });
 });
}
export async function validateCurriculum(db:Transaction,plan:CoursePlan,metadata:Record<string,unknown>,scope:'complete'|'focused'='complete'){
 if(!plan.curriculumVersionId)return;
 ensure(plan.learningBlocks?.length,'CURRICULUM','Mapeie os blocos de aprendizagem da estrutura curricular.');
 const row=(await db.query('select blocks,objective from um.curriculum_versions where id=$1',[plan.curriculumVersionId])).rows[0];ensure(row,'CURRICULUM','Versão curricular indisponível.');
 for(const field of ['contest','role','discipline','notice','noticeVersion'])ensure(row.objective[field]===metadata[field],'CURRICULUM','O objetivo e a versão do edital não correspondem à estrutura curricular.');
 const canonical=row.blocks as z.infer<typeof blockSchema>[];
 ensure(scope==='focused'||plan.learningBlocks!.length===canonical.length,'CURRICULUM','O curso completo deve desenvolver todos os blocos curriculares.');
 // Membership defines knowledge and prerequisite identity. Their array order
 // is not the learner's screen sequence and may differ between authors.
 const sameMembers=(a:string[],b:string[])=>a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(id=>b.includes(id));
 for(const block of plan.learningBlocks!){const source=canonical.find(b=>b.id===block.id);ensure(source&&source.topicId===block.topicId&&sameMembers(source.knowledgeIds,block.knowledgeIds)&&sameMembers(source.prerequisiteBlockIds,block.prerequisiteBlockIds),'CURRICULUM','Identidade ou pré-requisitos do bloco não correspondem à versão curricular.');}
}
