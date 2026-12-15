import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {getFile} from './files.ts';
import {coursePackage} from './courses.ts';

const sections={
 fichas:'select * from um.repertoire_fichas where profile_id=$1',
 fichaQuestions:'select * from um.repertoire_questions where profile_id=$1',
 fichaOccasions:'select * from um.repertoire_occasions where profile_id=$1',
 fichaAnswers:'select * from um.repertoire_answers where profile_id=$1',
 fichaParticipations:'select * from um.repertoire_participations where profile_id=$1',
 fichaHistory:"select kind||':'||record_id::text||':'||revision::text as id,* from um.repertoire_ficha_history where profile_id=$1",
 fichaSources:"select item_id::text||':'||source_kind||':'||source_id::text as id,* from um.repertoire_ficha_excerpt_sources where profile_id=$1",
 stories:'select * from um.repertoire_stories where profile_id=$1',
 storySources:'select * from um.repertoire_story_sources where profile_id=$1',
 referenceRelations:'select * from um.repertoire_reference_relations where profile_id=$1',
 storyLinks:'select * from um.repertoire_story_links where profile_id=$1',
 storyHistory:"select story_id::text||':'||revision::text as id,* from um.repertoire_story_history where profile_id=$1",
 referenceDetails:'select reference_id as id,* from um.repertoire_reference_details where profile_id=$1',
 privateImports:'select * from um.repertoire_imports where profile_id=$1',

 memoryPlans:'select preparation_id as id,* from um.memory_plans where profile_id=$1',
 memoryPlanHistory:"select preparation_id::text||':'||revision as id,* from um.memory_plan_history where profile_id=$1",
 memoryPlanRecords:"select preparation_id::text||':'||kind||':'||id::text as id,id as record_id,preparation_id,profile_id,kind,revision,plan_revision,body,context,created_at,updated_at from um.memory_plan_records where profile_id=$1",
 memoryPlanRecordHistory:"select preparation_id::text||':'||kind||':'||id::text||':'||revision::text as id,id as record_id,preparation_id,profile_id,kind,revision,plan_revision,body,context,created_at from um.memory_plan_record_history where profile_id=$1",
 preparations:'select * from um.preparations where profile_id=$1',
 memory:'select m.*,um.guided_memory_eligible(m.id) as authoring_eligible,exists(select 1 from um.memory_references r where r.parent_id=m.id) as has_individual_references,(select max(r.parent_revision) from um.memory_references r where r.parent_id=m.id) as separated_revision from um.memory_items m where profile_id=$1',
 memoryReferences:'select item_id as id,* from um.memory_references where profile_id=$1',
 guidedReferences:'select * from um.guided_references where profile_id=$1',
 guidedAnswerHistory:"select item_id::text||':'||revision::text as id,* from um.guided_answer_history where profile_id=$1",
 memoryGrants:"select preparation_id::text||':'||item_id::text as id,* from um.memory_grants where profile_id=$1",
 discourseResponses:'select * from um.discourse_responses where profile_id=$1',
 discourseEvaluations:'select e.id,e.response_id,e.response_revision,e.report,e.created_at from um.discourse_evaluations e join um.discourse_responses r on r.id=e.response_id where r.profile_id=$1',
 courseEditions:'select e.* from um.course_editions e join um.courses c on c.id=e.course_id where c.profile_id=$1',
 editionProgress:'select edition_id as id,* from um.course_edition_progress where profile_id=$1',
 courses:'select * from um.courses where profile_id=$1',
 coursePublications:"select p.course_id::text||':'||p.revision::text as id,p.* from um.course_publications p join um.courses c on c.id=p.course_id where c.profile_id=$1",
 courseProgress:'select course_id as id,* from um.course_progress where profile_id=$1',
 courseAttempts:'select * from um.course_attempts where profile_id=$1',
 questionnaires:'select * from um.questionnaires where profile_id=$1',
 questionnaireAnswers:'select * from um.questionnaire_answers where profile_id=$1',
 participations:'select * from um.participations where profile_id=$1',
 forms:'select * from um.forms where profile_id=$1',
 formHistory:"select r.form_id::text||':'||r.revision::text as id,r.* from um.form_revisions r join um.forms f on f.id=r.form_id where f.profile_id=$1",
 submissions:'select * from um.submissions where profile_id=$1',
 records:'select * from um.reader_records where profile_id=$1',
 bundles:'select * from um.bundles where profile_id=$1',
 reasons:'select resource_id as id,* from um.personalization_reasons where profile_id=$1',
 authoring:'select * from um.authoring_drafts where profile_id=$1',
 authoringItems:"select i.draft_id::text||':'||i.kind||':'||i.id::text as id,i.kind,i.position,i.file_path from um.authoring_items i join um.authoring_drafts d on d.id=i.draft_id where d.profile_id=$1",
 comments:'select * from um.comments where origin_profile_id=$1',
 observations:'select * from um.observations where origin_profile_id=$1',
 files:'select path as id,path,sha256,bytes,media_type,offline_allowed from um.files where profile_id=$1',
} as const;
const sectionNames=Object.keys(sections) as (keyof typeof sections)[];
export const personalExportSchemas={
 profile_export:z.strictObject({profileId:id}),
 profile_export_page:z.strictObject({profileId:id,section:z.enum(sectionNames),offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(100)}),
 profile_export_file:z.strictObject({profileId:id,path:z.string().regex(/^[a-f0-9-]{36}\/[a-f0-9-]{36}$/)}),
};
export const personalExportReadTasks=new Set(Object.keys(personalExportSchemas));
async function ownProfile(db:Transaction,identity:Identity,profileId:string){
 const row=(await db.query('select * from um.profiles where id=$1',[profileId])).rows[0];ensure(row,'NOT_FOUND','Perfil indisponível.',404);
 ensure(row.holder_id===identity.id||row.holder_id===null&&row.creator_id===identity.id,'FORBIDDEN','A exportação pertence ao titular.',403);
 return {id:row.id,creatorId:row.creator_id,holderId:row.holder_id,creatorAccess:row.creator_access,visibility:row.visibility,fields:row.fields,fieldEvidence:row.field_evidence,revision:row.revision};
}
export async function personalExportTask(identity:Identity,task:keyof typeof personalExportSchemas,input:unknown):Promise<unknown>{
 const a=personalExportSchemas[task].parse(input) as any;
 if(task==='profile_export_file'){
  const file=await transaction(identity,async db=>{await ownProfile(db,identity,a.profileId);const row=(await db.query('select path,sha256,bytes,media_type,offline_allowed from um.files where profile_id=$1 and path=$2',[a.profileId,a.path])).rows[0];ensure(row,'NOT_FOUND','Arquivo pessoal indisponível.',404);ensure(row.offline_allowed,'RIGHTS','Os direitos registrados permitem consulta, mas não exportação deste material preparado.',403);return row;});
  const bytes=await getFile(identity,file.path);
  return {...file,encoding:'base64',content:bytes.toString('base64')};
 }
 return transaction(identity,async db=>{
  const profile=await ownProfile(db,identity,a.profileId);
  if(task==='profile_export_page'){
   const sql=sections[a.section as keyof typeof sections];
   const items=(await db.query(`select * from (${sql}) e order by e.id limit $2 offset $3`,[a.profileId,a.limit,a.offset])).rows;
   if(a.section==='coursePublications')for(const item of items){
    try{const pkg=await coursePackage(db,item.course_id,item.revision);item.package=pkg.offlineAllowed?pkg:null;if(!item.package)item.contentRestriction='Fonte permite consulta, mas não exportação.';}
    catch(error){if((error as any).status!==403)throw error;item.package=null;item.contentRestriction='Fonte não está mais autorizada.';}
   }
   return {profileId:a.profileId,section:a.section,items,offset:a.offset,limit:a.limit};
  }
  const inventory=[];
  for(const name of sectionNames){
   // The SQL digest detects changes during a paginated export; it does not
   // replace the SHA-256 integrity check on canonical file bytes.
   const stat=(await db.query(`select count(*)::int total,md5(coalesce(string_agg(md5(to_jsonb(e)::text),'' order by e.id),'')) signature from (${sections[name]}) e`,[a.profileId])).rows[0];
   inventory.push({name,...stat});
  }
  return {format:'um-personal-export/2',exportedAt:new Date().toISOString(),profile,sections:inventory.map(({name,total})=>({name,total})),snapshot:contentHash({profile,inventory}),retention:{personal:'Perfil, formulários, respostas, estado, apoios e justificativas são dados desta exportação.',preparedFiles:'Arquivos preparados são obtidos separadamente quando os direitos permitem. O índice registra as restrições.',externalCopies:'Cópias exportadas para fora do Um não podem ser recolhidas pelo serviço.'}};
 });
}
