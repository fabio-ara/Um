import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {transaction,operation,contentHash} from './db.ts';
import {ensure} from './errors.ts';
import {acceptBlockPosition} from './learning-policy.ts';
const label=z.string().trim().min(1).max(100),token=z.string().regex(/^[a-f0-9]{48}$/);
export const groupSchemas={
 group_create:z.strictObject({operationId:id,courseId:id,title:label,displayName:label}),
 group_list:z.strictObject({courseId:id}),
 group_get:z.strictObject({groupId:id}),
 group_invite:z.strictObject({operationId:id,groupId:id}),
 group_invite_revoke:z.strictObject({operationId:id,inviteId:id}),
 group_join:z.strictObject({operationId:id,courseId:id,token,displayName:label}),
 group_leave:z.strictObject({operationId:id,memberId:id}),
 group_authorize:z.strictObject({operationId:id,memberId:id,expectedRevision:revision,preparationId:id.nullable()}),
 group_position_claim:z.strictObject({operationId:id,memberId:id,leaseId:id}),
 group_position:z.strictObject({memberId:id,leaseId:id,leaseEpoch:z.number().int().positive(),editionId:id,curriculumVersionId:id,learningBlockId:id,sequence:z.number().int().positive(),observedAt:z.iso.datetime(),online:z.boolean()}),
 joint_plan_create:z.strictObject({operationId:id,groupId:id,members:z.array(z.strictObject({memberId:id,revision})).min(2).max(100),knowledgeIds:z.array(id).min(1).max(500)}),
 joint_plan_get:z.strictObject({planId:id}),
 joint_plan_bind:z.strictObject({operationId:id,planId:id,memberId:id,draftId:id}),
};
export const groupReadTasks=new Set(['group_list','group_get','joint_plan_get']);
export const groupAppOnly=Object.keys(groupSchemas).filter(k=>k.startsWith('group_')) as (keyof typeof groupSchemas)[];
export async function groupTask(identity:Identity,task:keyof typeof groupSchemas,input:unknown):Promise<any>{
 const a=groupSchemas[task].parse(input) as any;
 // The bearer invitation never enters an operation receipt or log.
 const secret=task==='group_invite'?randomBytes(24).toString('hex'):null;let issued=false;
 const result=await transaction(identity,async db=>{
  if(task==='group_list')return {items:(await db.query('select g.*,m.id as member_id,m.display_name,m.role,m.revision,m.joint_preparation_id from um.study_group_members m join um.study_groups g on g.id=m.group_id where m.course_id=$1 and m.active order by g.created_at,g.id',[a.courseId])).rows};
  if(task==='group_get'){
   const group=(await db.query('select * from um.study_groups where id=$1',[a.groupId])).rows[0];ensure(group,'NOT_FOUND','Grupo indisponível.',404);
   return {group,participants:(await db.query('select um.group_positions($1) as items',[a.groupId])).rows[0].items,invitations:(await db.query('select um.group_invitation_list($1) as items',[a.groupId])).rows[0].items,ownMemberships:(await db.query('select id,course_id,revision,joint_preparation_id,role from um.study_group_members where group_id=$1 and active and um.group_member_own(id)',[a.groupId])).rows};
  }
  if(task==='joint_plan_get'){
   const plan=(await db.query('select * from um.joint_revision_plans where id=$1',[a.planId])).rows[0];ensure(plan,'NOT_FOUND','Plano indisponível para este autor.',404);
   return {plan,participants:(await db.query('select p.member_id,p.preparation_id,p.draft_id from um.joint_revision_participants p join um.study_group_members m on m.id=p.member_id and m.active and m.joint_preparation_id=p.preparation_id where p.plan_id=$1 and um.preparation_author(p.preparation_id)',[a.planId])).rows,instructions:'Cada participante conserva seu curso e recebe uma edição pessoal completa. Associação não autoriza divulgar respostas aos colegas. Publicações independentes; não espere todos concluírem.'};
  }
  if(task==='group_position'){
   const prior=(await db.query('select * from um.study_group_positions where member_id=$1',[a.memberId])).rows[0];
   ensure(prior&&prior.lease_id===a.leaseId&&Number(prior.lease_epoch)===a.leaseEpoch,'CONFLICT','Outro dispositivo ou aba assumiu esta posição. Retome o compartilhamento.',409);
   const previous=Number(prior.position_epoch)===a.leaseEpoch?prior.data:null;
   const now=new Date((await db.query('select clock_timestamp() as now')).rows[0].now);
   const incoming={...a,completedScreens:0,totalScreens:1,receivedAt:now.toISOString()};
   const accepted=acceptBlockPosition(previous,incoming,now);
   if(previous&&accepted.sequence===previous.sequence)return {accepted:false,reason:'older_position'};
   await db.query('select um.save_group_position($1,$2,$3,$4)',[a.memberId,a.leaseId,a.leaseEpoch,JSON.stringify(accepted)]);return {accepted:true};
  }
  return operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='group_create'){
    const row=(await db.query("select p.package->'plan'->>'curriculumVersionId' as curriculum from um.courses c join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where c.id=$1 and not p.withdrawn",[a.courseId])).rows[0];ensure(row?.curriculum,'CURRICULUM','Este curso precisa de uma estrutura curricular identificada para compartilhar blocos.');
    return (await db.query('select um.create_study_group($1,$2,$3,$4) as result',[a.courseId,a.title,a.displayName,row.curriculum])).rows[0].result;
   }
   if(task==='group_invite'){const row=(await db.query('select um.invite_study_group($1,$2) as id',[a.groupId,contentHash(secret)])).rows[0];issued=true;return {groupId:a.groupId,inviteId:row.id,expiresInDays:7};}
   if(task==='group_invite_revoke'){await db.query('select um.revoke_group_invite($1)',[a.inviteId]);return {inviteId:a.inviteId,revoked:true};}
   if(task==='group_join')return (await db.query('select um.join_study_group($1,$2,$3) as result',[contentHash(a.token),a.courseId,a.displayName])).rows[0].result;
   if(task==='group_leave'){await db.query('select um.leave_study_group($1)',[a.memberId]);return {memberId:a.memberId,sharing:false};}
   if(task==='group_authorize'){await db.query('select um.authorize_joint_revision($1,$2,$3)',[a.memberId,a.expectedRevision,a.preparationId]);return {memberId:a.memberId,revision:a.expectedRevision+1,authorized:a.preparationId!==null};}
   if(task==='group_position_claim'){const row=(await db.query('select um.claim_group_position($1,$2) as epoch',[a.memberId,a.leaseId])).rows[0];const now=(await db.query('select clock_timestamp() as now')).rows[0].now;return {memberId:a.memberId,leaseId:a.leaseId,leaseEpoch:Number(row.epoch),serverNow:new Date(now).toISOString()};}
   if(task==='joint_plan_create'){
    ensure(new Set(a.members.map((m:any)=>m.memberId)).size===a.members.length,'DUPLICATE','Participante repetido.');
    const members=(await db.query('select * from um.study_group_members where group_id=$1 and id=any($2::uuid[]) and active order by profile_id,id',[a.groupId,a.members.map((m:any)=>m.memberId)])).rows;
    ensure(members.length===a.members.length,'FORBIDDEN','Todos os participantes devem autorizar esta autoria conjunta.',403);
    for(const m of members)await db.query('select um.lock_authoring_memory($1)',[m.joint_preparation_id]);
    for(const m of members){const current=(await db.query('select revision,joint_preparation_id,active from um.study_group_members where id=$1',[m.id])).rows[0];ensure(current?.active&&current.revision===a.members.find((x:any)=>x.memberId===m.id).revision&&current.joint_preparation_id===m.joint_preparation_id,'CONFLICT','Uma autorização conjunta mudou. Reabra os participantes.',409);}
    const group=(await db.query('select g.curriculum_version_id,c.blocks from um.study_groups g join um.curriculum_versions c on c.id=g.curriculum_version_id where g.id=$1',[a.groupId])).rows[0];ensure(group,'NOT_FOUND','Estrutura indisponível.',404);
    for(const member of members){const current=(await db.query("select p.package->'plan'->>'curriculumVersionId' as curriculum from um.courses c join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where c.id=$1 and not p.withdrawn",[member.course_id])).rows[0];ensure(current?.curriculum===group.curriculum_version_id,'CURRICULUM','Uma edição não está alinhada ao grupo. O estudo individual continua disponível.');}
    const allowed=new Set(group.blocks.flatMap((b:any)=>b.knowledgeIds));ensure(new Set(a.knowledgeIds).size===a.knowledgeIds.length&&a.knowledgeIds.every((k:string)=>allowed.has(k)),'SCOPE','O plano comum contém somente conhecimentos identificados na estrutura curricular.');
    const plan=(await db.query('insert into um.joint_revision_plans(group_id,author_id,curriculum_version_id,knowledge_ids) values($1,$2,$3,$4) returning id',[a.groupId,identity.id,group.curriculum_version_id,a.knowledgeIds])).rows[0];
    for(const m of members)await db.query('insert into um.joint_revision_participants(plan_id,member_id,preparation_id) values($1,$2,$3)',[plan.id,m.id,m.joint_preparation_id]);
    return {planId:plan.id,participants:members.length};
   }
   const participant=(await db.query('select p.*,m.course_id from um.joint_revision_participants p join um.study_group_members m on m.id=p.member_id and m.active and m.joint_preparation_id=p.preparation_id where p.plan_id=$1 and p.member_id=$2',[a.planId,a.memberId])).rows[0];ensure(participant,'FORBIDDEN','Participante não autorizado.',403);
   await db.query('select um.lock_authoring_memory($1)',[participant.preparation_id]);
   const draft=(await db.query('select id,course_id,plan from um.course_drafts where id=$1',[a.draftId])).rows[0];ensure(draft?.course_id===participant.course_id,'SCOPE','Cada edição deve pertencer ao curso do próprio participante.');
   const plan=(await db.query('select curriculum_version_id from um.joint_revision_plans where id=$1',[a.planId])).rows[0];ensure(draft.plan?.curriculumVersionId===plan?.curriculum_version_id,'CURRICULUM','A edição pessoal deve conservar a estrutura comum autorizada.');
   await db.query('update um.joint_revision_participants set draft_id=$3 where plan_id=$1 and member_id=$2',[a.planId,a.memberId,a.draftId]);return {planId:a.planId,memberId:a.memberId,draftId:a.draftId};
  });
 });
 return task==='group_invite'?{...result,token:issued?secret:null}:result;
}

