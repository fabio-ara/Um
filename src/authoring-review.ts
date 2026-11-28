import {z} from 'zod';
import {id,type Identity} from './contracts.ts';
import {contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {getFile} from './files.ts';
const text=z.string().trim().min(1).max(12000);
export const legacyReviewReportSchema=z.strictObject({
 items:z.array(z.strictObject({kind:z.enum(['unit','resource','choice','coverage','reason']),id,hash:z.string().regex(/^[a-f0-9]{64}$/),assessment:text,evidence:text})).min(1).max(11000),
 globalConsistency:text,
 corrections:z.array(z.strictObject({revision:z.number().int().positive(),findingIndex:z.number().int().nonnegative(),evidence:text})).max(1000).default([]),
});
export async function legacyInputs(db:Transaction,d:any){
 return {
  project:(await db.query('select revision,metadata from um.projects where id=$1',[d.project_id])).rows[0],
  profile:d.profile_id?(await db.query('select revision from um.profiles where id=$1',[d.profile_id])).rows[0]:null,
  sources:(await db.query('select s.id,s.revision from um.sources s join um.project_sources ps on s.id=ps.source_id where ps.project_id=$1 order by s.id',[d.project_id])).rows,
  participation:d.profile_id?(await db.query('select submission_id,form_id from um.participations where project_id=$1 and profile_id=$2',[d.project_id,d.profile_id])).rows[0]:null,
  parameters:{account:(await db.query('select account_id,revision from um.account_parameters order by account_id')).rows,units:(await db.query('select unit_id,revision from um.unit_parameters where project_id=$1 order by unit_id',[d.project_id])).rows},
 };
}
export async function legacyItems(db:Transaction,draftId:string,identity:Identity){
 const rows=(await db.query('select kind,id,position,file_path from um.authoring_items where draft_id=$1 order by kind,position,id',[draftId])).rows;
 for(const row of rows){row.body=JSON.parse((await getFile(identity,row.file_path,db)).toString('utf8'));row.hash=contentHash(row.body);}
 return rows;
}
export const legacyFingerprint=(rows:any[])=>contentHash(rows.map(x=>({kind:x.kind,id:x.id,position:x.position,hash:x.hash})));
export async function requireLegacyReview(db:Transaction,d:any,identity:Identity){
 const state=d.review_state,rows=await legacyItems(db,d.id,identity);
 ensure(state?.phase==='inspected'&&state.revision===d.revision&&state.fingerprint===legacyFingerprint(rows),'REVIEW_REQUIRED','Conclua, releia e inspecione a preparação salva antes de publicar.',409);
 ensure(contentHash(state.inputs)===contentHash(await legacyInputs(db,d)),'STALE_INPUTS','As entradas da preparação mudaram. Releia e reinspecione.',409);
 ensure(d.inspection.completed&&!d.inspection.findings.length,'REVIEW_REQUIRED','Há pendências de revisão.',409);
 const last=d.review_report?.history?.at(-1),parsed=legacyReviewReportSchema.safeParse(last?.report);
 ensure(last?.revision===d.revision&&last.fingerprint===state.fingerprint&&contentHash(last.inspection)===contentHash(d.inspection)&&parsed.success,'REVIEW_REQUIRED','O parecer deve pertencer à revisão inspecionada.',409);
 ensure(parsed.data.items.length===rows.length&&rows.every(x=>parsed.data.items.filter(r=>r.kind===x.kind&&r.id===x.id&&r.hash===x.hash).length===1),'REVIEW_REQUIRED','O parecer não corresponde aos itens atuais.',409);
 return rows;
}
