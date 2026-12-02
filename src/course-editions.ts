import type {CoursePackage,CourseScreen} from './course-contracts.ts';
import {contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';

export type EditionChange='new_edition'|'editorial'|'conceptual';
export async function editionRow(db:Transaction,courseId:string,editionId?:string){
 const row=(await db.query(`select e.* from um.course_editions e join um.courses c on c.id=e.course_id
  where e.course_id=$1 and ($2::uuid is null or e.id=$2)
  order by exists(select 1 from um.course_publications p where p.course_id=e.course_id and p.revision=e.latest_revision and not p.withdrawn) desc,
  (e.latest_revision is not null) desc,e.ordinal desc limit 1`,[courseId,editionId??null])).rows[0];
 ensure(row,'NOT_FOUND','Edição indisponível.',404);return row;
}
/** An editorial correction preserves traversal, not an assertion of mastery.
 * Its complete semantic review is still required by the publication gate. */
export function validateEditorialRevision(previous:CoursePackage|undefined,plan:CoursePackage['plan'],screens:CourseScreen[],reason:string){
 ensure(previous,'EDITION','Uma correção editorial exige edição já publicada.');
 ensure(reason.trim().length>=30,'EDITORIAL_REASON','Descreva a correção e por que ela não altera os conceitos ou as atividades.');
 ensure(contentHash(previous!.plan)===contentHash(plan),'EDITORIAL_SCOPE','Mudança de sequência ou cobertura exige revisão conceitual ou nova edição.');
 ensure(screens.length===previous!.screens.length,'EDITORIAL_SCOPE','Uma correção editorial não acrescenta nem remove telas.');
 ensure(new Set(screens.map(s=>s.id)).size===screens.length&&screens.every(s=>previous!.screens.some(old=>old.id===s.id)),'EDITORIAL_SCOPE','A correção editorial deve conservar o conjunto de telas sem repetições.');
 for(const screen of screens){
  const old=previous!.screens.find(s=>s.id===screen.id);
  const invariant=(s:CourseScreen)=>({topicId:s.topicId,knowledgeIds:s.knowledgeIds,learningRevision:s.learningRevision??1,activity:s.activity,discourse:s.discourse,reviewActivity:s.reviewActivity,retrievalVariants:s.retrievalVariants});
  ensure(old&&contentHash(invariant(old))===contentHash(invariant(screen)),'EDITORIAL_SCOPE','Mudança de conceito ou atividade exige revisão conceitual ou nova edição.');
 }
}
