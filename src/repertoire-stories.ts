import {z} from 'zod';
import {randomUUID,createHash} from 'node:crypto';
import {id,type Identity} from './contracts.ts';
import {transaction,operation,contentHash,type Transaction} from './db.ts';
import {ensure} from './errors.ts';
import {naturalBank,naturalCollection,naturalCollections,naturalRoute} from './natural-bank.ts';
import {validatePrivateInput,type PrivateInput} from './private-repertoire-input.ts';
import {reconcileAnchor,concisePreview} from './repertoire-text.ts';
import {privateStories} from './private-repertoire-plan.ts';
const rev=z.number().int().nonnegative(),scope={profileId:id},write={...scope,operationId:id,expectedEpoch:rev};
const reference=z.strictObject({id,label:z.string().trim().min(1).max(20000),collectionId:z.string().max(100).default('common.livre'),kind:z.string().trim().min(1).max(100).default('referencia'),aliases:z.array(z.string().max(500)).max(100).default([]),description:z.string().max(20000).default(''),category:z.string().max(500).optional(),chosenTitle:z.boolean().optional(),expectedRevision:rev.default(0)});
const anchor=z.strictObject({start:rev,end:rev,quote:z.string().max(2000000),prefix:z.string().max(200).optional(),suffix:z.string().max(200).optional(),state:z.enum(['linked','uncertain'])});
const link=z.strictObject({id,referenceId:id,role:z.string().max(500).default(''),expression:z.string().max(20000).default(''),anchor:anchor.nullable().default(null),state:z.enum(['linked','uncertain']).default('linked')});
const annotation=z.strictObject({id,anchor,nature:z.enum(['memory','hypothesis','reported','interpretation','unspecified']),reading:z.string().max(2000000).default('')});
export const storySchemas={
 story_list:z.strictObject({epoch:rev.optional(),...scope,referenceId:id.optional(),search:z.string().max(500).default(''),offset:rev.default(0),limit:z.number().int().min(1).max(100).default(30)}),
 story_get:z.strictObject({...scope,storyId:id}),
 story_save:z.strictObject({...write,storyId:id,expectedRevision:rev,title:z.string().max(500).default(''),body:z.string().max(2000000),nature:z.enum(['memory','hypothesis','reported','interpretation','unspecified']).default('memory'),timeExpression:z.string().max(2000).default(''),links:z.array(link).max(500),references:z.array(reference).max(100).default([]),annotations:z.array(annotation).max(500).optional()}),
 story_delete:z.strictObject({...write,storyId:id,expectedRevision:rev}),
 story_reference_list:z.strictObject({epoch:rev.optional(),kind:z.string().max(100).optional(),...scope,referenceId:id.optional(),search:z.string().max(500).default(''),offset:rev.default(0),limit:z.number().int().min(1).max(100).default(30)}),
 story_reference_save:z.strictObject({...write,reference}),
 story_export:z.strictObject({...scope}),
 story_import_preview:z.strictObject({...scope,document:z.unknown(),matches:z.record(z.string().max(200),z.strictObject({referenceId:id,expectedRevision:rev})).default({}),exclude:z.array(z.string().max(200)).max(5000).default([])}),
 story_import_commit:z.strictObject({...write,document:z.unknown(),matches:z.record(z.string().max(200),z.strictObject({referenceId:id,expectedRevision:rev})).default({}),exclude:z.array(z.string().max(200)).max(5000).default([]),previewHash:z.string().length(64),confirmed:z.literal(true)}),
 story_import_get:z.strictObject({...scope,batchId:id}),
 story_import_undo:z.strictObject({...write,batchId:id,expectedRevision:rev,confirmed:z.literal(true)}),
 story_excerpt_save:z.strictObject({...write,storyId:id,storyRevision:rev,preparationId:id,itemId:id,expectedRevision:rev,text:z.string().trim().min(1).max(20000)}),
};
export const storyReadTasks=new Set(['story_list','story_get','story_reference_list','story_export','story_import_preview','story_import_get']);
export const storyAppOnly=Object.keys(storySchemas) as (keyof typeof storySchemas)[];
const epoch=async(db:Transaction,p:string,lock=false)=>Number((await db.query('select um.memory_epoch($1,$2) as epoch',[p,lock])).rows[0].epoch);
const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
export async function storyReferences(db:Transaction,p:string){return (await db.query(`select r.*,coalesce(m.value#>>'{}','') as label,d.kind,d.aliases,d.description,d.metadata,d.revision as detail_revision from um.guided_references r
 left join lateral (select value from um.memory_items where guided_reference_id=r.id and profile_id=r.profile_id and provenance->>'questionId' in ('identity.label','RGC-001') and guided_active and semantic_state='answered' order by (provenance->>'questionId'='identity.label') desc,created_at,id limit 1) m on true
 left join um.repertoire_reference_details d on d.reference_id=r.id where r.profile_id=$1 and r.deleted_at is null order by r.created_at,r.id`,[p])).rows;}
const references=storyReferences;
export async function saveStoryReference(db:Transaction,p:string,r:any){
 const old=(await db.query('select * from um.guided_references where id=$1 and profile_id=$2 for update',[r.id,p])).rows[0];
 ensure(!old?.deleted_at&&Number(old?.reference_revision??0)===r.expectedRevision,'CONFLICT','A referência mudou. Confira as duas versões.',409);
 const c=naturalCollection(old?(old.collection_id?naturalRoute(old.collection_id,old.theme_id).collectionId:naturalBank.themes.find(t=>t.id===old.theme_id)?.id+'.'+naturalBank.themes.find(t=>t.id===old.theme_id)?.primary_recipe_id):r.collectionId);
 if(!old)await db.query('insert into um.guided_references(id,profile_id,theme_id,bank_id,bank_version,collection_id,reference_revision) values($1,$2,$3,$4,1,$5,0)',[r.id,p,c.theme_id,naturalBank.bank_id,c.id]);
 // Same temporal selector the readers use: identity.label first, then original
 // created_at,id. A legacy RGC-001 row is never promoted or rewritten into the
 // canonical identification; when saveStoryReference writes the canonical row
 // it edits that same row rather than trading provenance.
 const identityRows=(await db.query("select * from um.memory_items where guided_reference_id=$1 and provenance->>'questionId' in ('identity.label','RGC-001') and guided_active and semantic_state='answered' order by (provenance->>'questionId'='identity.label') desc,created_at,id",[r.id])).rows;
 const label=identityRows.find(m=>m.provenance?.questionId==='identity.label')??identityRows[0]??null;
 const detail=(await db.query('select * from um.repertoire_reference_details where reference_id=$1',[r.id])).rows[0];
 const metadata={...detail?.metadata,...r.metadata,...(r.chosenTitle!==undefined?{chosenTitle:r.chosenTitle}:{}),...(r.category!==undefined?{category:r.category}:{})};
 const same=label?.value===r.label&&detail?.kind===r.kind&&contentHash(detail?.aliases)===contentHash(r.aliases)&&detail?.description===r.description&&contentHash(metadata)===contentHash(detail?.metadata??{});
 if(same)return {referenceId:r.id,revision:old.reference_revision,unchanged:true};
 // A new private note never changes rights or replaces the description of an existing declaration.
 if(label?.value!==r.label){if(label)await db.query('select um.withdraw_memory_derivatives($1)',[label.id]);
  await db.query(`insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance,private_only,guided_reference_id,guided_active)
  values($1,$2,$3,'1','repertoire','answered',$4,$5,true,$6,true) on conflict(id) do update set value=excluded.value,revision=um.memory_items.revision+1,updated_at=now()`,[label?.id??r.labelItemId??randomUUID(),p,label?.question_key??`RN:${r.id}:identity.label:1`,JSON.stringify(r.label),JSON.stringify({origin:'holder_app',naturalVersion:1,questionId:'identity.label',referenceId:r.id,themeId:c.theme_id,collectionId:c.id,bankId:naturalBank.bank_id,bankVersion:1}),r.id]);
 }
 await db.query(`insert into um.repertoire_reference_details(profile_id,reference_id,kind,aliases,description,metadata) values($1,$2,$3,$4,$5,$6) on conflict(reference_id) do update set kind=excluded.kind,aliases=excluded.aliases,description=excluded.description,metadata=excluded.metadata,revision=um.repertoire_reference_details.revision+1`,[p,r.id,r.kind,JSON.stringify(r.aliases),r.description,JSON.stringify(metadata)]);
 const out=(await db.query('update um.guided_references set reference_revision=reference_revision+1 where id=$1 returning reference_revision',[r.id])).rows[0];
 await db.query('select um.reconcile_repertoire_entries($1)',[p]);return {referenceId:r.id,revision:out.reference_revision,unchanged:false};
}
const saveReference=saveStoryReference;
async function importPlan(db:Transaction,p:string,input:any){
 const doc=validatePrivateInput(input.document),documentKey=contentHash(doc.fontes.map(f=>({id:f.id,sha256:f.sha256}))),prior=(await db.query('select id,revision,undone_at,manifest from um.repertoire_imports where profile_id=$1 and document_key=$2',[p,documentKey])).rows[0];
 const existing=await references(db,p),matches:Record<string,any>={},ambiguities:any[]=[];
 ensure(Object.keys(input.matches).every(k=>doc.referencias.some(r=>r.id===k)),'PRIVATE_INPUT','Correspondência desconhecida.');
 ensure(input.exclude.every((k:string)=>doc.registros.some(r=>r.id===k)),'PRIVATE_INPUT','Trecho desconhecido.');
 for(const r of doc.referencias){if(r.tipo==='titular')continue;
  const picked=input.matches[r.id];if(picked){const ref=existing.find(e=>e.id===picked.referenceId);ensure(ref&&ref.reference_revision===picked.expectedRevision,'CONFLICT','Uma referência selecionada mudou.',409);matches[r.id]=picked;}
  else {const candidates=existing.filter(e=>[e.label,...e.aliases??[]].some(n=>[r.rotulo,...r.apelidos??[]].some(v=>fold(v)===fold(n))));if(candidates.length)ambiguities.push({key:r.id,label:r.rotulo,candidates:candidates.map(e=>({id:e.id,label:e.label,revision:e.reference_revision,kind:e.kind,description:e.description,aliases:e.aliases}))});}
 }
 const omitted=new Set(input.exclude),unresolved=new Set(ambiguities.map(a=>a.key));
 const records=doc.registros.filter(r=>r.acao==='incorporar_privado'&&!omitted.has(r.id));
 const needed=new Set(records.flatMap(r=>r.vinculos.map((l:any)=>l.ref)));
 for(const relation of doc.relacoes.filter(r=>r.origem.some((id:string)=>records.some(v=>v.id===id)))){needed.add(relation.de);needed.add(relation.para);}
 const fresh=doc.referencias.filter(r=>needed.has(r.id)&&r.tipo!=='titular'&&!r.acao&&!matches[r.id]&&!unresolved.has(r.id));
 const stories=privateStories(doc,input.exclude);
 // A changed package must explicitly exclude already imported segments. Never
 // create references before discovering overlap, reuse a tombstone, or silently
 // replace a subset by the older, larger scene.
 if(!prior)for(const story of stories)for(const source of story.sources){
  const overlap=await db.query('select 1 from um.repertoire_story_sources where profile_id=$1 and source_key=$2 and record_key=$3 limit 1',[p,source.sourceKey,source.record.id]);
  ensure(!overlap.rowCount,'IMPORT_OVERLAP','Este trecho pertence a outro lote. Exclua os trechos já incorporados e confira somente os novos; nenhuma referência foi criada.',409);
 }
 const plan={documentKey,existingBatch:prior??null,createdStories:prior?0:stories.length,createdReferences:prior?0:fresh.length,linkedReferences:Object.keys(matches).length,matched:Object.entries(matches).map(([key,m])=>({key,label:existing.find(e=>e.id===m.referenceId)?.label})),ambiguous:ambiguities,context:doc.registros.filter(r=>r.acao==='somente_contexto').length,excluded:omitted.size,privateStories:stories.length,segments:records.length,matches,epoch:await epoch(db,p)};
 return {doc,records,fresh,plan,previewHash:contentHash({document:doc,plan,matches:input.matches,exclude:input.exclude})};
}
export async function storyTask(identity:Identity,task:keyof typeof storySchemas,input:unknown):Promise<unknown>{
 const a=storySchemas[task].parse(input) as any;
 ensure(!identity.study&&!identity.clientId&&identity.channel==='app','FORBIDDEN','Este fluxo pertence ao titular no aplicativo.',403);
 return transaction(identity,async db=>{
  ensure((await db.query('select um.private_repertoire_access($1) as ok',[a.profileId])).rows[0].ok,'FORBIDDEN','Abra o perfil de titular nesta conta.',403);
  if(task==='story_reference_list'){const version=await epoch(db,a.profileId);ensure(a.offset===0||a.epoch!==undefined,'COLLECTION_CHANGED','Atualize a busca antes de continuar.',409);ensure(a.epoch===undefined||a.epoch===version,'COLLECTION_CHANGED','A coleção mudou. Atualize a busca.',409);const all=(await references(db,a.profileId)).filter(r=>(!a.referenceId||r.id===a.referenceId)&&(!a.kind||(r.kind??({'pessoas.pessoa':'pessoa','livros.personagem':'personagem','filmes.personagem':'personagem','jogos.personagem':'personagem','lugares.lugar':'lugar'} as Record<string,string>)[r.collection_id])===a.kind)&&fold([r.label,...r.aliases??[],r.description??'',r.metadata?.category??''].join(' ')).includes(fold(a.search)));const relations=(await db.query('select * from um.repertoire_reference_relations where profile_id=$1',[a.profileId])).rows;ensure(await epoch(db,a.profileId)===version,'COLLECTION_CHANGED','A coleção mudou durante a busca.',409);return {epoch:version,items:all.slice(a.offset,a.offset+a.limit).map(r=>a.referenceId?({...r,relations:relations.filter(l=>(l.from_reference_id===r.id||l.to_reference_id===r.id)&&!l.origin?.manual?.retiredAt)}):({id:r.id,label:r.label,kind:r.kind,collection_id:r.collection_id,reference_revision:r.reference_revision})),total:all.length,nextOffset:a.offset+a.limit<all.length?a.offset+a.limit:null,catalog:naturalCollections.map(c=>naturalCollection(c.id))};}
  if(task==='story_list'){
   const version=await epoch(db,a.profileId);ensure(a.epoch===undefined||a.epoch===version,'COLLECTION_CHANGED','A coleção mudou. Atualize a busca.',409);
   const all=(await db.query(`select distinct s.* from um.repertoire_stories s left join um.repertoire_story_links l on l.story_id=s.id where s.profile_id=$1 and s.deleted_at is null and ($2::uuid is null or l.reference_id=$2) order by s.updated_at desc,s.id`,[a.profileId,a.referenceId??null])).rows.filter(s=>fold(s.title+' '+s.body+' '+s.time_expression).includes(fold(a.search)));
   ensure(await epoch(db,a.profileId)===version,'COLLECTION_CHANGED','A coleção mudou durante a leitura. Atualize a busca.',409);
   return {epoch:version,items:all.slice(a.offset,a.offset+a.limit).map(s=>({id:s.id,title:s.title,preview:'',revision:s.revision,nature:s.nature,timeExpression:s.time_expression})),total:all.length,nextOffset:a.offset+a.limit<all.length?a.offset+a.limit:null};
  }
  if(task==='story_get'){const story=(await db.query('select * from um.repertoire_stories where id=$1 and profile_id=$2 and deleted_at is null',[a.storyId,a.profileId])).rows[0];ensure(story,'NOT_FOUND','Lembrança indisponível.',404);return {story,links:(await db.query('select * from um.repertoire_story_links where story_id=$1',[story.id])).rows,sources:(await db.query('select record_key,original,interpretation,metadata from um.repertoire_story_sources where story_id=$1',[story.id])).rows,history:(await db.query('select revision,snapshot,recorded_at from um.repertoire_story_history where story_id=$1 order by revision',[story.id])).rows,epoch:await epoch(db,a.profileId)};}
  if(task==='story_import_preview'){const p=await importPlan(db,a.profileId,a);return {...p.plan,previewHash:p.previewHash};}
  if(task==='story_import_get'){const batch=(await db.query('select * from um.repertoire_imports where id=$1 and profile_id=$2',[a.batchId,a.profileId])).rows[0];ensure(batch,'NOT_FOUND','Lote indisponível.',404);return {batch};}
  if(task==='story_export'){const out:Record<string,unknown>={format:'um-private-stories/1'};for(const table of ['repertoire_stories','repertoire_story_links','repertoire_story_sources','repertoire_story_history','repertoire_reference_details','repertoire_reference_relations','repertoire_imports'])out[table]=(await db.query(`select * from um.${table} where profile_id=$1`,[a.profileId])).rows;return out;}
  return operation(db,identity,a.operationId,task,a,async()=>{
   ensure(await epoch(db,a.profileId,true)===a.expectedEpoch,'MEMORY_EPOCH','O repertório mudou. Compare seu rascunho com o que foi salvo.',409);
   let result:any;
   if(task==='story_reference_save')result=await saveReference(db,a.profileId,a.reference);
   if(task==='story_save'){
    ensure(a.body.trim()||a.title.trim(),'EMPTY','Escreva um nome ou uma frase.');
    const old=(await db.query('select * from um.repertoire_stories where id=$1 and profile_id=$2 for update',[a.storyId,a.profileId])).rows[0];ensure(!old?.deleted_at&&Number(old?.revision??0)===a.expectedRevision,'CONFLICT','Esta lembrança mudou em outro aparelho. Seu rascunho foi preservado.',409);
    ensure(new Set(a.links.map((l:any)=>l.id)).size===a.links.length,'VALIDATION','Vínculo repetido.');
    for(const r of a.references)await saveReference(db,a.profileId,r);
    const previous=(await db.query('select * from um.repertoire_story_links where story_id=$1 order by id',[a.storyId])).rows;
    const links=[];for(const l of a.links){const target=(await db.query('select id from um.guided_references where profile_id=$1 and id=$2 and deleted_at is null',[a.profileId,l.referenceId])).rows[0];ensure(target,'NOT_FOUND','Referência indisponível neste perfil.',404);
     let bound=l.anchor;const prior=previous.find(v=>v.id===l.id);if(old&&prior?.anchor&&contentHash(bound)===contentHash(prior.anchor))bound=reconcileAnchor(old.body,a.body,bound);
     if(bound?.state==='linked')ensure(Array.from(a.body).slice(bound.start,bound.end).join('')===bound.quote,'ANCHOR','O trecho mudou. Escolha novamente onde vincular.');
     links.push({...l,anchor:bound,state:bound?.state??l.state,direction:prior?.direction??'with',time:prior?.time??{expression:''}});
    }
    const simplified=(rows:any[])=>rows.map(l=>({id:l.id,referenceId:l.reference_id??l.referenceId,role:l.role,expression:l.expression,anchor:l.anchor,state:l.state})).sort((x,y)=>x.id.localeCompare(y.id));
    const annotations=(a.annotations??old?.metadata?.annotations??[]).map((v:any)=>{const prior=old?.metadata?.annotations?.find((p:any)=>p.id===v.id);const bound=old&&prior&&contentHash(prior.anchor)===contentHash(v.anchor)?reconcileAnchor(old.body,a.body,v.anchor):v.anchor;if(bound.state==='linked')ensure(Array.from(a.body).slice(bound.start,bound.end).join('')===bound.quote,'ANCHOR','O trecho mudou. Confira a procedência antes de salvar.');return {...v,anchor:bound};});
    ensure(new Set(annotations.map((v:any)=>v.id)).size===annotations.length,'VALIDATION','Trecho repetido.');
    const metadata={...old?.metadata,annotations,...(old?.metadata?.fichaTime?{fichaTime:{...old.metadata.fichaTime,expression:a.timeExpression}}:{})};
    const same=old&&old.title===a.title&&old.body===a.body&&old.nature===a.nature&&old.time_expression===a.timeExpression&&contentHash(simplified(previous))===contentHash(simplified(links))&&contentHash(old.metadata)===contentHash(metadata);
    if(!same){await db.query(`insert into um.repertoire_stories(id,profile_id,title,body,original,nature,time_expression,metadata) values($1,$2,$3,$4,$4,$5,$6,$7) on conflict(id) do update set title=excluded.title,body=excluded.body,nature=excluded.nature,time_expression=excluded.time_expression,metadata=excluded.metadata,revision=um.repertoire_stories.revision+1,updated_at=now()`,[a.storyId,a.profileId,a.title,a.body,a.nature,a.timeExpression,JSON.stringify(metadata)]);
     await db.query('delete from um.repertoire_story_links where story_id=$1',[a.storyId]);for(const l of links)await db.query('insert into um.repertoire_story_links(id,profile_id,story_id,reference_id,role,expression,anchor,state,direction,time) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[l.id,a.profileId,a.storyId,l.referenceId,l.role,l.expression,l.anchor,l.state,l.direction,JSON.stringify(l.time)]);
    }result={storyId:a.storyId,revision:a.expectedRevision+(same?0:1),unchanged:Boolean(same),links,annotations};
   }
   if(task==='story_delete'){const r=await db.query('update um.repertoire_stories set deleted_at=now(),revision=revision+1 where id=$1 and profile_id=$2 and revision=$3 and deleted_at is null returning revision',[a.storyId,a.profileId,a.expectedRevision]);ensure(r.rowCount,'CONFLICT','A lembrança mudou.',409);result={storyId:a.storyId,revision:r.rows[0].revision,deleted:true};}
   if(task==='story_import_commit'){
    const planned=await importPlan(db,a.profileId,a);ensure(planned.previewHash===a.previewHash,'CONFLICT','O lote ou o repertório mudou. Confira a prévia novamente.',409);
    const {doc,records,fresh,plan}=planned;if(plan.existingBatch){ensure(!plan.existingBatch.undone_at,'IMPORT_UNDONE','Este lote foi desfeito. Não será reimportado automaticamente.',409);return {profileId:a.profileId,batchId:plan.existingBatch.id,created:0,createdReferences:0,linked:0,private:0,ambiguous:plan.existingBatch.manifest.counts.ambiguous,previousCounts:plan.existingBatch.manifest.counts,repeated:true,epoch:await epoch(db,a.profileId)};}
    const batchId=randomUUID(),refMap:Record<string,string>={},stories=privateStories(doc,a.exclude),manifest:any={stories:[],references:[],relations:[],unresolved:plan.ambiguous.map((v:any)=>v.key),counts:{created:0,linked:0,private:stories.length,ambiguous:plan.ambiguous.length,context:plan.context,segments:records.length,relations:0}};
    await db.query('insert into um.repertoire_imports(id,profile_id,document_key,payload) values($1,$2,$3,$4)',[batchId,a.profileId,plan.documentKey,JSON.stringify(doc)]);
    for(const [key,pick]of Object.entries(plan.matches)){refMap[key]=pick.referenceId;manifest.references.push({key,id:pick.referenceId,created:false,revision:pick.expectedRevision});}
    for(const r of fresh){const refId=randomUUID(),proposed=({pessoa:'pessoas.pessoa',grupo:'pessoas.pessoa',personagem:'livros.personagem',lugar:'lugares.lugar',obra:'livros.obra_escrita'} as Record<string,string>)[r.tipo],collectionId=naturalCollections.some(c=>c.id===proposed)?proposed:'common.livre';const saved=await saveReference(db,a.profileId,{id:refId,label:r.rotulo,kind:r.tipo,aliases:r.apelidos??[],description:r.descricao??'',metadata:{declaration:r},collectionId,expectedRevision:0});refMap[r.id]=refId;manifest.references.push({key:r.id,id:refId,created:true,revision:saved.revision});}
    for(const s of stories){
     const prior=[];for(const source of s.sources){const found=(await db.query('select s.id,s.revision from um.repertoire_story_sources x join um.repertoire_stories s on s.id=x.story_id where x.profile_id=$1 and x.source_key=$2 and x.record_key=$3',[a.profileId,source.sourceKey,source.record.id])).rows[0];if(found)prior.push(found);}
     ensure(!prior.length||prior.length===s.sources.length&&new Set(prior.map(s=>s.id)).size===1,'IMPORT_OVERLAP','Há trechos deste agrupamento em outro lote. Confira antes de incorporar.',409);
     if(prior.length){manifest.stories.push({key:s.key,id:prior[0].id,revision:prior[0].revision,created:false});continue;}
     const storyId=randomUUID(),originKey=createHash('sha256').update(s.sources.map(v=>v.sourceKey+':'+v.record.id).join('|')).digest('hex');
     await db.query('insert into um.repertoire_stories(id,profile_id,title,body,original,nature,time_expression,metadata,batch_id,origin_key) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[storyId,a.profileId,s.title,s.body,s.original,s.nature,s.timeExpression,JSON.stringify(s.metadata),batchId,originKey]);
     manifest.stories.push({key:s.key,id:storyId,revision:1,created:true});manifest.counts.created++;
     for(const source of s.sources)await db.query('insert into um.repertoire_story_sources(id,profile_id,story_id,batch_id,source_key,record_key,original,interpretation,metadata) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),a.profileId,storyId,batchId,source.sourceKey,source.record.id,source.original,source.record.leitura,JSON.stringify(source.record)]);
     const seen=new Set<string>();for(const l of s.records.flatMap(r=>r.vinculos)){const refId=refMap[l.ref],key=refId+':'+l.papel+':'+(l.expressao??'');if(!refId||seen.has(key))continue;seen.add(key);await db.query('insert into um.repertoire_story_links(id,profile_id,story_id,reference_id,role,expression) values($1,$2,$3,$4,$5,$6)',[randomUUID(),a.profileId,storyId,refId,l.papel,l.expressao??'']);manifest.counts.linked++;}
    }
    const holder=doc.referencias.find(r=>r.tipo==='titular')?.id;
    for(const r of doc.relacoes){if(!r.origem.some((id:string)=>records.some(v=>v.id===id)))continue;const from=refMap[r.de]??null,to=refMap[r.para]??null;if((!from&&r.de!==holder)||(!to&&r.para!==holder)||!from&&!to)continue;const id=randomUUID();await db.query('insert into um.repertoire_reference_relations(id,profile_id,from_reference_id,to_reference_id,role,qualifier,origin,batch_id) values($1,$2,$3,$4,$5,$6,$7,$8)',[id,a.profileId,from,to,r.relacao,r.qualificador??r.qualificacao??'',JSON.stringify(r),batchId]);manifest.relations.push({id,revision:1});manifest.counts.relations++;}
    await db.query('update um.repertoire_imports set manifest=$2 where id=$1',[batchId,JSON.stringify(manifest)]);result={batchId,...manifest.counts,createdReferences:fresh.length,repeated:false};
   }
   if(task==='story_import_undo'){
    const b=(await db.query('select * from um.repertoire_imports where profile_id=$1 and id=$2 for update',[a.profileId,a.batchId])).rows[0];ensure(b&&b.revision===a.expectedRevision&&!b.undone_at,'CONFLICT','O lote mudou.',409);let removed=0,preserved=0;
    for(const s of b.manifest.stories.filter((s:any)=>s.created)){const r=await db.query(`update um.repertoire_stories s set deleted_at=now(),revision=revision+1 where id=$1 and profile_id=$2 and revision=$3 and deleted_at is null
     and not exists(select 1 from um.repertoire_excerpt_sources e where e.story_id=s.id)
     and not exists(select 1 from um.repertoire_imports i where i.profile_id=s.profile_id and i.id<>$4 and i.undone_at is null and exists(select 1 from jsonb_array_elements(i.manifest->'stories') v where v->>'id'=s.id::text)) returning id`,[s.id,a.profileId,s.revision,b.id]);if(r.rowCount)removed++;else preserved++;}
    for(const relation of b.manifest.relations??[])if(relation.created!==false)await db.query(`delete from um.repertoire_reference_relations r where id=$1 and profile_id=$2 and batch_id=$3 and revision=$4
     and not exists(select 1 from um.repertoire_story_sources x join um.repertoire_stories s on s.id=x.story_id where x.batch_id=$3 and s.deleted_at is null and r.origin->'origem' ? x.record_key)`,[relation.id,a.profileId,b.id,relation.revision]);
    let removedReferences=0;for(const ref of b.manifest.references.filter((r:any)=>r.created)){const r=await db.query(`update um.guided_references r set deleted_at=now(),reference_revision=reference_revision+1 where r.id=$1 and r.profile_id=$2 and reference_revision=$3 and deleted_at is null
      and not exists(select 1 from um.repertoire_story_links l join um.repertoire_stories s on s.id=l.story_id where l.reference_id=r.id and s.deleted_at is null)
      and not exists(select 1 from um.repertoire_reference_relations l where l.from_reference_id=r.id or l.to_reference_id=r.id)
      and not exists(select 1 from um.repertoire_fichas f where f.profile_id=r.profile_id and f.origin='reference' and f.source_id=r.id)
      and not exists(select 1 from um.repertoire_participations l where l.profile_id=r.profile_id and l.reference_id=r.id)
      and not exists(select 1 from um.memory_items m where m.guided_reference_id=r.id and (m.provenance->>'questionId'<>'identity.label' or m.revision>1)) returning id`,[ref.id,a.profileId,ref.revision]);removedReferences+=r.rowCount??0;}
    await db.query('update um.repertoire_imports set undone_at=now(),revision=revision+1 where id=$1',[b.id]);result={batchId:b.id,removed,preserved,removedReferences,retainedReferences:b.manifest.references.length-removedReferences};
   }
   if(task==='story_excerpt_save'){
    const story=(await db.query('select * from um.repertoire_stories where id=$1 and profile_id=$2 and deleted_at is null',[a.storyId,a.profileId])).rows[0];ensure(story&&story.revision===a.storyRevision,'CONFLICT','A lembrança mudou.',409);
    const prep=(await db.query('select * from um.preparations where id=$1 and profile_id=$2',[a.preparationId,a.profileId])).rows[0];ensure(prep,'NOT_FOUND','Preparação indisponível.',404);
    const old=(await db.query('select * from um.memory_items where id=$1 and profile_id=$2',[a.itemId,a.profileId])).rows[0];ensure(Number(old?.revision??0)===a.expectedRevision&&(!old||old.question_key===`excerpt:${a.itemId}`),'CONFLICT','A versão escolhida mudou.',409);
    if(old)await db.query('select um.withdraw_memory_derivatives($1)',[old.id]);
    await db.query(`insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,value,provenance,private_only) values($1,$2,$3,'repertoire','answered',$4,$5,false) on conflict(id) do update set value=excluded.value,private_only=false,revision=um.memory_items.revision+1,updated_at=now()`,[a.itemId,a.profileId,`excerpt:${a.itemId}`,JSON.stringify(a.text),JSON.stringify({origin:'holder_selected_version',purpose:'chosen_excerpt',preparationId:a.preparationId,meaning:'A version explicitly chosen by the holder; not the original narrative'})]);
    await db.query('insert into um.repertoire_excerpt_sources(profile_id,item_id,story_id,story_revision,preparation_id) values($1,$2,$3,$4,$5) on conflict(item_id) do update set story_id=excluded.story_id,story_revision=excluded.story_revision,preparation_id=excluded.preparation_id',[a.profileId,a.itemId,a.storyId,a.storyRevision,a.preparationId]);result={itemId:a.itemId,revision:a.expectedRevision+1};
   }
   ensure(result,'NOT_FOUND','Operação indisponível.');return {...result,profileId:a.profileId,epoch:await epoch(db,a.profileId)};
  });
 });
}
