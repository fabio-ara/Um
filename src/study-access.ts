import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {z} from 'zod';
import {id,revision,type Identity} from './contracts.ts';
import {pool,transaction,operation} from './db.ts';
import {ensure} from './errors.ts';
import {config} from './config.ts';
export const tokenDigest=(value:string)=>createHash('sha256').update(value).digest('hex');
export function studyIdentity(header:string|undefined):Identity|null{
 if(!header?.startsWith('Bearer umstudy.'))return null;
 const token=header.slice(7),parts=token.split('.');
 ensure(parts.length===3&&z.uuid().safeParse(parts[1]).success&&/^[A-Za-z0-9_-]{43}$/.test(parts[2]),'UNAUTHENTICATED','Código de sessão inválido.',401);
 return {id:parts[1],sessionId:parts[1],permission:'write',study:{hash:tokenDigest(token)}};
}
export async function exchangeStudyCode(input:unknown){
 const parsed=z.strictObject({code:z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/)}).safeParse(input);ensure(parsed.success,'VALIDATION','Confira o código recebido.');const a=parsed.data,sessionId=randomUUID(),token=`umstudy.${sessionId}.${randomBytes(32).toString('base64url')}`;
 const db=await pool.connect();let profileId:string|undefined;
 try{await db.query('begin');await db.query('set local role authenticated');await db.query("select set_config('request.jwt.claims','{}',true),set_config('request.jwt.claim.sub','',true)");profileId=(await db.query('select um.exchange_study_code($1,$2,$3) as id',[tokenDigest(a.code),sessionId,tokenDigest(token)])).rows[0].id;await db.query('commit');}catch(e){await db.query('rollback');throw e;}finally{db.release();}
 ensure(profileId,'UNAUTHENTICATED','Código inválido, expirado ou muitas tentativas. Confira o código e aguarde um minuto.',401);
 return {token,profileId,sessionId};
}
const page={offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(100).default(30)};
export const accessSchemas={
 study_code_create:z.strictObject({operationId:id,profileId:id,courseIds:z.array(id).max(100),questionnaireIds:z.array(id).max(100),repertoireAccess:z.boolean().default(false),expiresInDays:z.number().int().min(1).max(365).default(90)}),
 study_code_list:z.strictObject({profileId:id,...page}),
 study_code_update:z.strictObject({operationId:id,profileId:id,codeId:id,expectedRevision:revision,courseIds:z.array(id).max(100),questionnaireIds:z.array(id).max(100),repertoireAccess:z.boolean().default(false),revoked:z.boolean()}),
 transfer_request:z.strictObject({operationId:id,profileId:id,expectedRevision:revision,destinationEmail:z.email()}),
 transfer_list:z.strictObject({...page}),
 transfer_accept:z.strictObject({operationId:id,transferId:id,accept:z.boolean()}),
 study_session_get:z.strictObject({}),
};
export const accessReadTasks=new Set(['study_code_list','transfer_list','study_session_get']);
export async function accessTask(identity:Identity,task:keyof typeof accessSchemas,input:unknown){
 const a=accessSchemas[task].parse(input) as any;
 return transaction(identity,async db=>{
  if(task==='study_session_get'){ensure(identity.study,'FORBIDDEN','Esta consulta pertence à sessão de estudo.',403);return {profileId:identity.study.profileId,sessionId:identity.sessionId,repertoireAccess:(await db.query('select um.student_memory_access($1) as allowed',[identity.study.profileId])).rows[0].allowed};}
  ensure(!identity.study,'FORBIDDEN','O código permite apenas estudar.',403);
  if(task==='transfer_list')return {items:(await db.query('select id,profile_id,profile_label,from_id,to_id,status,expires_at from um.profile_transfers order by id limit $1 offset $2',[a.limit,a.offset])).rows};
  if(a.profileId)ensure((await db.query('select um.profile_admin($1) as allowed',[a.profileId])).rows[0].allowed,'FORBIDDEN','Administração de perfil indisponível.',403);
  if(task==='study_code_list')return {items:(await db.query('select id,profile_id,course_ids,questionnaire_ids,repertoire_access,expires_at,revoked,revision from um.study_codes where profile_id=$1 order by id limit $2 offset $3',[a.profileId,a.limit,a.offset])).rows};
  // The plaintext capability is deliberately excluded from idempotent receipts.
  let code:string|undefined;
  const receipt=await operation(db,identity,a.operationId,task,a,async()=>{
   if(task==='transfer_request'){
    const p=(await db.query('select revision from um.profiles where id=$1 for update',[a.profileId])).rows[0];ensure(p.revision===a.expectedRevision,'CONFLICT','Perfil mudou.',409);
    return {profileId:a.profileId,transferId:(await db.query('select um.request_profile_transfer($1,$2) as id',[a.profileId,a.destinationEmail])).rows[0].id};
   }
   if(task==='transfer_accept'){ensure(!identity.clientId,'FORBIDDEN','Aceite a transferência na conta destinatária no aplicativo.',403);return {profileId:(await db.query('select um.accept_profile_transfer($1,$2) as id',[a.transferId,a.accept])).rows[0].id,accepted:a.accept};}
   for(const courseId of a.courseIds)ensure((await db.query('select id from um.courses where id=$1 and profile_id=$2',[courseId,a.profileId])).rowCount,'SCOPE','Curso fora do perfil.');
   for(const formId of a.questionnaireIds)ensure((await db.query('select id from um.questionnaires where id=$1 and profile_id=$2',[formId,a.profileId])).rowCount,'SCOPE','Questionário fora do perfil.');
   if(task==='study_code_create'){
    ensure(a.repertoireAccess||a.courseIds.length+a.questionnaireIds.length>0,'SCOPE','Autorize repertório, curso ou questionário.');code=randomBytes(32).toString('base64url');
    const r=(await db.query("insert into um.study_codes(profile_id,token_hash,course_ids,questionnaire_ids,expires_at,repertoire_access) values($1,$2,$3,$4,now()+make_interval(days=>$5),$6) returning id,expires_at",[a.profileId,tokenDigest(code),a.courseIds,a.questionnaireIds,a.expiresInDays,a.repertoireAccess])).rows[0];return {profileId:a.profileId,codeId:r.id,revision:1,expiresAt:r.expires_at};
   }
   const r=await db.query('update um.study_codes set course_ids=$4,questionnaire_ids=$5,revoked=$6,repertoire_access=$7,revision=revision+1 where id=$1 and profile_id=$2 and revision=$3 returning revision',[a.codeId,a.profileId,a.expectedRevision,a.courseIds,a.questionnaireIds,a.revoked,a.repertoireAccess]);ensure(r.rowCount,'CONFLICT','Código mudou.',409);return {profileId:a.profileId,codeId:a.codeId,revision:r.rows[0].revision};
  });
  return {...receipt,...(code?{code,appUrl:config.origin}:task==='study_code_create'?{codeUnavailable:true,message:'Código já emitido; se a resposta original se perdeu, revogue e emita outro.'}:{})};
 });
}
