import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {storyReferences} from './repertoire-stories.ts';

const rev=z.number().int().nonnegative(),scope={profileId:id},write={...scope,operationId:id,expectedEpoch:rev};
const relation=z.strictObject({id,fromReferenceId:id.nullable(),toReferenceId:id.nullable(),role:z.string().trim().min(1).max(500),qualifier:z.string().max(2000).default(''),timeExpression:z.string().max(2000).default(''),nature:z.enum(['memory','hypothesis','reported','interpretation','unspecified']).default('unspecified'),certainty:z.string().max(500).default(''),expectedRevision:rev,retired:z.boolean().default(false)});
export const relationSchemas={
 ficha_relation_save:z.strictObject({...write,relation}),
 ficha_relation_list:z.strictObject({...scope,referenceId:id}),
};
export const relationReadTasks=['ficha_relation_list'] as const;
export const relationAppOnly=Object.keys(relationSchemas) as (keyof typeof relationSchemas)[];

const epoch=async(db:Transaction,p:string,lock=false)=>Number((await db.query('select um.memory_epoch($1,$2) as epoch',[p,lock])).rows[0].epoch);

// The table is shared with imported relations. Imported rows carry batch_id and
// a source-shaped origin. Manual edits therefore never rewrite origin/batch_id
// for imported rows: everything this contract owns lives under origin.manual,
// with the imported payload kept verbatim under origin.manual.importedOrigin.
const MANUAL_TAG='manual_relation_v1';
const manualState=(origin:any)=>origin&&origin.manual?.format===MANUAL_TAG?origin.manual:null;
const natureOf=(row:any)=>manualState(row.origin)?.nature??'unspecified';
const certaintyOf=(row:any)=>manualState(row.origin)?.certainty??'';
const timeOf=(row:any)=>manualState(row.origin)?.timeExpression??'';
const qualifierOf=(row:any)=>manualState(row.origin)?.qualifier??row.qualifier??'';
const retiredAt=(row:any)=>manualState(row.origin)?.retiredAt??null;
const historyOf=(row:any)=>manualState(row.origin)?.history??[];

type Side='from'|'to';
const sides={from:{column:'from_reference_id',label:'De'},to:{column:'to_reference_id',label:'Para'}} as const;
type Row={id:string;profile_id:string;from_reference_id:string|null;to_reference_id:string|null;role:string;qualifier:string;origin:any;revision:number;batch_id:string|null};

function dto(row:Row,labels:Map<string,string>,viewerId:string|null){
 const manual=manualState(row.origin)??{},retired=Boolean(retiredAt(row));
 const counterpart=(side:Side)=>row[sides[side].column];
 const fromId=counterpart('from'),toId=counterpart('to');
 const label=(value:string|null)=>value?(labels.get(value)??'Referência indisponível'):'Você';
 return {id:row.id,fromReferenceId:fromId,toReferenceId:toId,fromLabel:label(fromId),toLabel:label(toId),role:row.role,qualifier:manual.qualifier??row.qualifier??'',timeExpression:manual.timeExpression??'',nature:manual.nature??'unspecified',certainty:manual.certainty??'',retired,retiredAt:retired?retiredAt(row):null,retiredNature:retired?(manual.retiredNature??null):null,revision:row.revision,imported:Boolean(row.batch_id),origin:row.origin,history:manual.history??[]};
}

async function labelsFor(db:Transaction,p:string){const refs=await storyReferences(db,p);return {labels:new Map(refs.map((r:any)=>[r.id,String(r.label)])),refs};}

async function guardReference(db:Transaction,p:string,referenceId:string,what:string){
 const row=(await db.query(`select r.id,r.deleted_at,d.deleted_at as ficha_deleted from um.guided_references r
  left join lateral(select deleted_at from um.repertoire_fichas f where f.profile_id=r.profile_id and f.origin='reference' and f.source_id=r.id order by (f.deleted_at is null) desc,created_at desc limit 1) d on true
  where r.profile_id=$1 and r.id=$2`,[p,referenceId])).rows[0];
 ensure(row,'NOT_FOUND',`${what}: referência indisponível neste perfil.`,404);
 ensure(!row.deleted_at,'NOT_FOUND',`${what}: referência retirada da coleção.`,404);
 ensure(!row.ficha_deleted,'NOT_FOUND',`${what}: a ficha da referência foi retirada.`,404);
}

export async function saveRelation(db:Transaction,p:string,a:any){
 const r=a.relation,direction=`${sides.from.label} ${sides.to.label}`;
 ensure(r.fromReferenceId!==r.toReferenceId,'VALIDATION','Uma relação precisa de duas referências distintas. Não deduzimos identidade nem papéis recíprocos.');
 if(r.fromReferenceId)await guardReference(db,p,r.fromReferenceId,'Origem');
 if(r.toReferenceId)await guardReference(db,p,r.toReferenceId,'Destino');
 ensure(!(await db.query('select 1 from um.repertoire_reference_relations where id=$1 and profile_id<>$2',[r.id,p])).rowCount,'CONFLICT','Essa relação pertence a outro perfil.',409);
 const old=(await db.query('select * from um.repertoire_reference_relations where profile_id=$1 and id=$2 for update',[p,r.id])).rows[0] as Row|undefined;
 ensure(Number(old?.revision??0)===r.expectedRevision,'CONFLICT','A relação mudou. Compare seu rascunho com o que foi salvo.',409);
 ensure(old||r.fromReferenceId&&r.toReferenceId,'VALIDATION','Escolha duas referências para a relação.');
 if(old){ensure(old.from_reference_id===r.fromReferenceId&&old.to_reference_id===r.toReferenceId,'CONFLICT','A direção ou as referências dessa relação mudaram. Crie uma nova relação.',409);}
 const now=new Date().toISOString(),prior=manualState(old?.origin)??{};
 const state={format:MANUAL_TAG,nature:r.nature,certainty:r.certainty,timeExpression:r.timeExpression,qualifier:r.qualifier,retiredAt:r.retired?now:null,retiredNature:r.retired?(r.nature==='unspecified'?'unspecified':r.nature):null,history:[...(prior.history??[]),{revision:r.expectedRevision,at:now,action:r.retired?'retire':'save',retired:r.retired,role:r.role,qualifier:r.qualifier,timeExpression:r.timeExpression,nature:r.nature,certainty:r.certainty}],...(!r.retired&&prior.retiredAt?{lastRestoredAt:now}:{}),...(old?.batch_id?{importedOrigin:prior.importedOrigin??Object.fromEntries(Object.entries(old.origin).filter(([key])=>key!=='manual'))}:{})};
 const origin=old?.batch_id?{...old.origin,manual:state}:{format:'manual_relation_v1',origin:'holder_app',relation:r.role,direction,manual:state};
 const unchanged=old&&old.role===r.role&&qualifierOf(old)===r.qualifier&&timeOf(old)===r.timeExpression&&natureOf(old)===r.nature&&certaintyOf(old)===r.certainty&&Boolean(retiredAt(old))===r.retired;
 if(!old){
  await db.query('insert into um.repertoire_reference_relations(id,profile_id,from_reference_id,to_reference_id,role,qualifier,origin,revision) values($1,$2,$3,$4,$5,$6,$7,1)',[r.id,p,r.fromReferenceId,r.toReferenceId,r.role,r.qualifier,JSON.stringify(origin)]);
 }else if(!unchanged){
  await db.query('update um.repertoire_reference_relations set role=$3,qualifier=$4,origin=$5,revision=revision+1 where profile_id=$1 and id=$2',[p,r.id,r.role,r.qualifier,JSON.stringify(origin)]);
 }
 const {labels,refs}=await labelsFor(db,p);
 const saved=(await db.query('select * from um.repertoire_reference_relations where profile_id=$1 and id=$2',[p,r.id])).rows[0] as Row;
 const viewer=refs.some((v:any)=>v.id===p)?p:null;
 return {relationId:saved.id,revision:Number(saved.revision),unchanged:Boolean(unchanged),retired:Boolean(retiredAt(saved)),relation:dto(saved,labels,viewer),imported:Boolean(saved.batch_id),fromReferenceId:saved.from_reference_id,toReferenceId:saved.to_reference_id};
}

export async function listRelations(db:Transaction,p:string,referenceId:string){
 await guardReference(db,p,referenceId,'Referência');
 const reference=(await db.query('select id,deleted_at,reference_revision from um.guided_references where profile_id=$1 and id=$2',[p,referenceId])).rows[0];
 ensure(reference&&!reference.deleted_at,'NOT_FOUND','Referência indisponível neste perfil.',404);
 const {labels,refs}=await labelsFor(db,p);
 const rows=(await db.query('select * from um.repertoire_reference_relations where profile_id=$1 and (from_reference_id=$2 or to_reference_id=$2) order by revision,id',[p,referenceId])).rows as Row[];
 const viewer=refs.some((v:any)=>v.id===p)?p:null;
 const items=rows.filter(row=>!retiredAt(row)).map(row=>dto(row,labels,viewer));
 return {referenceId,referenceLabel:labels.get(referenceId)??'Referência indisponível',referenceRevision:Number(reference.reference_revision),items,total:items.length,epoch:await epoch(db,p)};
}

export async function relationTask(identity:Identity,task:keyof typeof relationSchemas,input:unknown):Promise<unknown>{
 const a=relationSchemas[task].parse(input) as any;
 ensure(!identity.study&&!identity.clientId&&identity.channel==='app','FORBIDDEN','As relações entre referências pertencem ao titular no aplicativo.',403);
 return transaction(identity,async db=>{
  ensure((await db.query('select um.private_repertoire_access($1) as ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Abra o perfil de titular nesta conta.',403);
  if(task==='ficha_relation_list')return listRelations(db,a.profileId,a.referenceId);
  return operation(db,identity,a.operationId,task,a,async()=>{
   ensure(await epoch(db,a.profileId,true)===a.expectedEpoch,'MEMORY_EPOCH','O repertório mudou. Compare seu rascunho com o que foi salvo.',409);
   const result=await saveRelation(db,a.profileId,a);
   return {...result,profileId:a.profileId,epoch:await epoch(db,a.profileId)};
  });
 });
}
