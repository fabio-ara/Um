import {z} from 'zod';
import {id,revision} from './contracts.ts';
import {ensure} from './errors.ts';
import {contentHash,type Transaction} from './db.ts';
import type {CoursePlan} from './course-contracts.ts';

const text=z.string().trim().min(1).max(12000);
const dimensions=['curricular','conceptual','pedagogical','editorial','activities','representation','sources_privacy'] as const;
const finding=z.strictObject({findingId:id,screenId:id.nullable(),blocking:z.boolean(),evidence:text,correction:text,status:z.enum(['open','resolved']).default('open'),resolution:z.strictObject({inspectionId:id,evidence:text}).optional()}).superRefine((f,ctx)=>{
 if(f.status==='resolved'&&(f.blocking||!f.resolution))ctx.addIssue({code:'custom',message:'Resolução exige referência à correção e não pode continuar bloqueante.'});
 if(f.status==='open'&&f.resolution)ctx.addIssue({code:'custom',message:'Achado aberto não contém resolução.'});
});
export const courseInspectionSchema=z.strictObject({
 dimensions:z.object(Object.fromEntries(dimensions.map(d=>[d,text])) as Record<typeof dimensions[number],typeof text>),
 screens:z.array(z.strictObject({screenId:id,hash:z.string().regex(/^[a-f0-9]{64}$/),assessment:text,evidence:text})).min(1).max(1000),
 requirements:z.array(z.strictObject({requirementId:id,screens:z.array(z.strictObject({screenId:id,relationship:text,evidence:text})).min(1).max(1000)})).min(1).max(500),
 sources:z.array(z.strictObject({sourceId:id,revision,evidence:text})).min(1).max(100),
 findings:z.array(finding).max(200),globalConsistency:text,
});
export type CourseInspection=z.infer<typeof courseInspectionSchema>;
// Historical reports stay intact in storage. Stable IDs make old findings
// addressable when resuming a preparation created before this contract.
export function inspectionFindings(inspection:any){return (inspection.report.findings??[]).map((f:any,index:number)=>{
 const h=contentHash({inspectionId:inspection.id,index});
 return {...f,findingId:f.findingId??`${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`,status:f.status??'open'};
});}
function unique<T>(items:T[],key:(x:T)=>string){const map=new Map(items.map(x=>[key(x),x]));ensure(map.size===items.length,'DUPLICATE','Parecer contém identificador repetido.');return map;}

/** Structural evidence only: the author must judge the actual saved content. */
export async function validateCourseInspection(db:Transaction,d:any,rows:{id:string;hash:string}[],plan:CoursePlan,fingerprint:string,value:unknown){
 const r=courseInspectionSchema.parse(value),screens=unique(r.screens,x=>x.screenId),requirements=unique(r.requirements,x=>x.requirementId),sources=unique(r.sources,x=>x.sourceId),findings=unique(r.findings,x=>x.findingId);
 const manifest=d.inputs?.memory??[];
 ensure(Array.isArray(manifest)&&manifest.every((ref:any)=>typeof ref.id==='string'&&Number.isInteger(ref.revision)&&ref.revision>0),'CONTEXT_REVOKED','O manifesto de contexto da edição está inválido. Atualize as entradas e reinspecione.',409);
 ensure(new Set(manifest.map((ref:any)=>ref.id)).size===manifest.length,'CONTEXT_REVOKED','O manifesto de contexto contém a mesma entrada mais de uma vez.',409);
 const planContext=d.inputs?.memoryPlan?.context??[];
 ensure(Array.isArray(planContext)&&planContext.every((ref:any)=>manifest.some((entry:any)=>entry.id===ref.itemId&&entry.revision===ref.revision)),'CONTEXT_REVOKED','O parecer exige que todo contexto do plano conste na revisão aprovada da edição.',409);
 ensure(screens.size===rows.length&&rows.every(x=>screens.get(x.id)?.hash===x.hash),'REVIEW_COVERAGE','O parecer deve examinar cada tela na versão atual.',409);
 ensure(requirements.size===plan.requirements.length,'REVIEW_COVERAGE','O parecer deve examinar cada item do edital.',409);
 for(const requirement of plan.requirements){
  const mapped=requirements.get(requirement.id);ensure(mapped,'REVIEW_COVERAGE','Item do edital sem parecer.',409);
  const ids=unique(mapped.screens,x=>x.screenId);ensure(ids.size===requirement.screenIds.length&&requirement.screenIds.every(id=>ids.has(id)),'REVIEW_COVERAGE','Cobertura sem relação com as telas declaradas.',409);
 }
 const expected=Object.entries(d.inputs.sourceRevisions) as [string,number][];
 ensure(sources.size===expected.length&&expected.every(([id,v])=>sources.get(id)?.revision===v),'REVIEW_COVERAGE','Fontes do parecer ausentes ou desatualizadas.',409);
 const prior=(await db.query('select id,revision,content_hash,report from um.course_inspections where draft_id=$1 order by created_at,id',[d.id])).rows;
 const byId=new Map(prior.map(p=>[p.id,p])),open=new Map<string,any>();
 for(const p of prior)for(const f of inspectionFindings(p)){if(f.status==='resolved')open.delete(f.findingId);else open.set(f.findingId,{inspection:p,finding:f});}
 for(const [id,old]of open){const next=findings.get(id);ensure(next&&next.screenId===old.finding.screenId&&(!old.finding.blocking||next.blocking||next.status==='resolved'),'FINDING_REQUIRED','Achado anterior exige correção rastreada.',409);}
 for(const f of r.findings){
  if(f.status==='open'){ensure(f.screenId===null||screens.has(f.screenId),'SCOPE','Achado aberto refere tela inexistente.');continue;}
  const origin=byId.get(f.resolution!.inspectionId),old=origin&&inspectionFindings(origin).find((x:any)=>x.findingId===f.findingId&&x.status==='open');
  ensure(old&&old.screenId===f.screenId,'FINDING_REQUIRED','Resolução sem achado de origem verificável.',409);
  ensure(origin.revision<d.revision&&origin.content_hash!==fingerprint,'FINDING_UNCHANGED','Corrija e releia antes de resolver o achado.',409);
  const before=origin.report.screens?.find((x:any)=>x.screenId===f.screenId),now=f.screenId&&screens.get(f.screenId);
  if(before&&now)ensure(before.hash!==now.hash,'FINDING_UNCHANGED','A tela do achado não foi corrigida.',409);
 }
 return r;
}
