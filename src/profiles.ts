import {randomBytes,createHash} from 'node:crypto';
import {z} from 'zod';
import type {Identity,Profile} from './contracts.ts';
import {id,revision} from './contracts.ts';
import {ensure} from './errors.ts';
import {personalExportSchemas,personalExportTask} from './personal-export.ts';
import {operation,transaction,priorOperation,type Transaction} from './db.ts';
import {config} from './config.ts';
import {appLink} from './app-links.ts';
const fieldsSchema=z.record(z.string().min(1).max(80),z.string().max(4000)).refine(v=>Object.keys(v).length<=40,'Perfil excede 40 campos.');
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
function profile(row:any):Profile{return {id:row.id,creatorId:row.creator_id,holderId:row.holder_id,creatorAccess:row.creator_access,visibility:row.visibility,fields:row.fields,fieldEvidence:row.field_evidence,revision:row.revision};}
export const fieldEvidenceInput=z.record(z.string().min(1).max(80),z.strictObject({kind:z.enum(['context','declared_knowledge']),origin:z.enum(['holder_declaration','administrator_report','inference']).optional(),reference:z.string().trim().min(1).max(1000).optional()}));
export function revisedFieldEvidence(identity:Identity,holderId:string|null,fields:Record<string,string>,declared:Record<string,any>={},previous:Record<string,any>={}){
 ensure(Object.keys(declared).every(k=>Object.hasOwn(fields,k)),'SCOPE','A procedência deve acompanhar o campo alterado.');
 const result={...previous};
 for(const key of Object.keys(fields)){
  const info=declared[key],origin=info?.origin??(holderId===identity.id?'holder_declaration':'administrator_report');
  ensure(origin!=='holder_declaration'||holderId===identity.id,'RESPONDENT','Relato de terceiro não é declaração do titular.',403);
  result[key]={kind:info?.kind??previous[key]?.kind??'context',origin,authorId:identity.id,recordedAt:new Date().toISOString(),...(info?.reference?{reference:info.reference}:{})};
 }return result;
}
export const profileSchemas={
  profile_list:z.strictObject({offset:z.number().int().min(0).default(0),limit:z.number().int().min(1).max(50).default(20)}),
  profile_get:z.strictObject({profileId:id}),
  profile_create:z.strictObject({operationId:id,fields:fieldsSchema,self:z.boolean().default(false),fieldEvidence:fieldEvidenceInput.default({})}),
  profile_update:z.strictObject({operationId:id,profileId:id,expectedRevision:revision,fields:fieldsSchema,fieldEvidence:fieldEvidenceInput.default({})}),
  invite_create:z.strictObject({operationId:id,profileId:id,expiresInHours:z.number().int().min(1).max(168).default(72)}),
  invite_list:z.strictObject({profileId:id,offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(50).default(20)}),
  invite_revoke:z.strictObject({operationId:id,inviteId:id}),
  invite_accept:z.strictObject({operationId:id,token:z.string().regex(/^[A-Za-z0-9_-]{43}$/)}),
  profile_control:z.strictObject({operationId:id,profileId:id,action:z.enum(['revoke_creator','publish','private','delete'])}),
  ...personalExportSchemas,
};
export const profileReadTasks=new Set(['profile_list','profile_get','invite_list',...Object.keys(personalExportSchemas)]);
async function requireProfile(db:Transaction,profileId:string){const q=await db.query('select * from um.profiles where id=$1',[profileId]);ensure(q.rowCount,'NOT_FOUND','Perfil indisponível.',404);return profile(q.rows[0]);}
export async function profileTask(identity:Identity,task:keyof typeof profileSchemas,input:unknown){
  if(Object.hasOwn(personalExportSchemas,task))return personalExportTask(identity,task as keyof typeof personalExportSchemas,input);
  const args=profileSchemas[task].parse(input) as any;
  const exposed=(p:Profile)=>identity.channel==='mcp'?{...p,fields:{},fieldEvidence:{},contextInstructions:'Consulte preparation_context: somente referências explicitamente autorizadas podem sair pelo MCP.'}:p;
  return transaction(identity,async db=>{
    if(task==='profile_control'&&args.action==='delete'){
      const prior=await priorOperation(db,identity,args.operationId,task,args);if(prior)return prior;
    }
    if(task==='profile_list')return {items:(await db.query('select * from um.profiles order by id limit $1 offset $2',[args.limit,args.offset])).rows.map(r=>exposed(profile(r))),offset:args.offset,limit:args.limit};
    if(task==='profile_get')return exposed(await requireProfile(db,args.profileId));
    if(task==='invite_list'){await requireProfile(db,args.profileId);return {items:(await db.query('select id,profile_id,expires_at,revoked,used_by is not null as used from um.invites where profile_id=$1 order by expires_at desc,id limit $2 offset $3',[args.profileId,args.limit,args.offset])).rows,offset:args.offset,limit:args.limit};}
    // Check current access BEFORE a receipt can be returned after revocation.
    if(args.profileId)await requireProfile(db,args.profileId);
    let invitation:{token:string;inviteUrl:string}|undefined;
    const receipt=await operation(db,identity,args.operationId,task,args,async()=>{
      if(task==='profile_create'){
        const evidence=revisedFieldEvidence(identity,args.self?identity.id:null,args.fields,args.fieldEvidence);
        const q=await db.query('insert into um.profiles(creator_id,fields,field_evidence) values($1,$2,$3) returning id',[identity.id,JSON.stringify(args.fields),JSON.stringify(evidence)]),profileId=q.rows[0].id;
        if(args.self){const token=randomBytes(32).toString('base64url');await db.query("insert into um.invites(profile_id,token_hash,expires_at,created_by) values($1,$2,now()+interval '1 minute',$3)",[profileId,digest(token),identity.id]);await db.query('select um.accept_invite($1)',[digest(token)]);}
        return {profileId};
      }
      if(task==='profile_update'){
        const p=await requireProfile(db,args.profileId),evidence=revisedFieldEvidence(identity,p.holderId,args.fields,args.fieldEvidence,p.fieldEvidence);
        ensure(Object.keys({...p.fields,...args.fields}).length<=40,'LIMIT','Perfil excede 40 campos.');
        const q=await db.query('update um.profiles set fields=fields||$2::jsonb,field_evidence=$4,revision=revision+1 where id=$1 and revision=$3 returning revision',[args.profileId,JSON.stringify(args.fields),args.expectedRevision,JSON.stringify(evidence)]);
        ensure(q.rowCount,'CONFLICT','Perfil mudou. Releia antes de editar.',409);return {profileId:args.profileId,revision:q.rows[0].revision};
      }
      if(task==='invite_create'){
        const p=await requireProfile(db,args.profileId);ensure(p.holderId===null&&p.creatorId===identity.id,'FORBIDDEN','Perfil já associado ou sem permissão.',403);
        const token=randomBytes(32).toString('base64url');
        const q=await db.query("insert into um.invites(profile_id,token_hash,expires_at,created_by) values($1,$2,now()+make_interval(hours=>$3),$4) returning id,expires_at",[args.profileId,digest(token),args.expiresInHours,identity.id]);
        invitation={token,inviteUrl:appLink(config.origin,'invite',token)};
        return {inviteId:q.rows[0].id,profileId:args.profileId,expiresAt:q.rows[0].expires_at.toISOString()};
      }
      if(task==='invite_revoke'){
        const q=await db.query('update um.invites set revoked=true where id=$1 returning id',[args.inviteId]);ensure(q.rowCount,'NOT_FOUND','Convite indisponível.',404);return {inviteId:args.inviteId};
      }
      if(task==='invite_accept'){
        const q=await db.query('select um.accept_invite($1) as id',[digest(args.token)]);return {profileId:q.rows[0].id};
      }
      if(task==='profile_control'){
        await db.query('select um.profile_control($1,$2)',[args.profileId,args.action]);return {profileId:args.profileId,action:args.action};
      }
      throw Error('Tarefa de perfil não implementada.');
    });
    return {...receipt,...(invitation??(task==='invite_create'?{tokenUnavailable:true,message:'Convite já emitido; se a resposta original se perdeu, revogue e emita outro.'}:{}))};
  });
}
