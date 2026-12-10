import {guidedQuestion,choicesOf} from '../guided-bank.ts';
import {naturalViewBank as concreteBank,naturalCollection as concreteCollection,naturalFields,normalizeNaturalDetails as normalizeConcreteDetails,normalizeNaturalInventory as normalizeConcreteInventory,type NaturalDetails as ConcreteDetails,type NaturalField as ConcreteField,type NaturalValue,type NaturalRow} from '../natural-bank.ts';
import {escapeHtml as esc,iconButton,confirmRemoval,type StudyApi} from './dom.ts';
import {renderUiIcon} from './icons.js';
import {memoryValue,memoryLabel} from './memory-display.ts';
import {profileBank} from '../profile-bank.ts';
import type {OfflineStore} from './offline.ts';
import {mountRepertoire as mountPrevious} from './concrete-repertoire-view.ts';

type Route={view:'themes'|'inventory'|'list'|'detail'|'earlier'|'response';collectionId?:string;referenceId?:string;scrollTop?:number;page?:number;search?:string;focusReferenceId?:string;panel?:'edit'|'fields'|'privacy'|'history'|'organize';fieldId?:string;itemId?:string;editName?:boolean;returnReferenceId?:string};
type Row={id:string;label:string;expectedRevision:number;original?:string;pending?:string;pendingLabel?:string;pendingContext?:{value:ConcreteDetails;privateFields:string[];legacyPrivacy?:Record<string,boolean>};conflict?:boolean;remote?:{label:string;revision:number;details?:ConcreteDetails;privateFields?:string[]}};
type LegacyValue=string|string[]|{choices:string[];custom:string};
type LegacyPending={id:string;itemId:string;itemRevision:number;value:LegacyValue};
type Detail={collectionId:string;label:string;nameDraft?:string;pendingName?:{id:string;label:string};baseRevision:number;value:ConcreteDetails;baseline:ConcreteDetails;privateFields:string[];baselinePrivate:string[];pending?:{id:string;value:ConcreteDetails;privateFields:string[];legacyPrivacy?:Record<string,boolean>};conflict?:boolean;legacy?:any[];legacyDrafts?:Record<string,LegacyValue>;legacyPending?:LegacyPending;legacyNeedsRefresh?:boolean;incomingRelations?:any[];history?:any[];fragments?:any[];originals?:any[];sourceReferences?:any[];readingLinks?:any[];ambiguousTargetIds?:string[];legacyPrivateDrafts?:Record<string,boolean>;legacyBaseRevisions?:Record<string,number>};
type Workspace={inlineReferenceId?:string;contextTargets?:string[];showEntryDetails?:boolean;hiddenReferenceIds?:string[];earlier?:any[];responses?:Record<string,{item:any;draft?:any;pending?:{id:string;value:any;state?:string;privateOnly?:boolean};conflict?:boolean;remote?:any;privateDraft?:boolean;readingLink?:any}>;route:Route;inventories:Record<string,Row[]>;details:Record<string,Detail>;references:Record<string,any>;needsReconciliation?:boolean;lastReferenceId?:string};
type Options={profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onBackChange?:(back:()=>void)=>void};
type ReferencePicker={fieldId:string;rowId:string;page:number;search:string;items:any[];error?:string;unavailable?:boolean;hasNext?:boolean};
const workspaceKey='natural-workspace:1';
const empty=():ConcreteDetails=>({selected:[],fields:{},common:{}});
const icons:Record<string,string>={cozinha:'recipe',musica:'audio',livros:'book-open',filmes:'film',jogos:'game',ideias:'idea',atividades:'clipboard-list',lugares:'landmark',pessoas:'account',estudos:'book-text'};
const button=(text:string,action:string,extra='')=>`<button type="button" data-concrete="${action}" ${extra}>${esc(text)}</button>`;
const continueButton=()=>`<button type="button" data-concrete="continue">${renderUiIcon('arrow-right')}<span>Continuar</span></button>`;
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export async function mountRepertoire(root:HTMLElement,o:Options):Promise<()=>void>{
 const controller=new AbortController(),tag=crypto.randomUUID();const scroller=root.closest<HTMLElement>('.shell')??root;let disposed=false,busy=false,epoch=0,notice='',error='',page=0,search='',server:any=null,picker:ReferencePicker|null=null,previousDispose:(()=>void)|undefined;
 const workspace:Workspace=(await o.store.record(workspaceKey) as Workspace|null)??{route:{view:'themes'},inventories:{},details:{},references:{}};
 let route=workspace.route;if(route.collectionId)workspace.inventories[route.collectionId]??=[{id:crypto.randomUUID(),label:'',expectedRevision:0}];page=route.page??0;search=route.search??'';history.replaceState({...history.state,umConcrete:tag,route},'');let refs:any[]=[],listUnavailable=false,total=0,hasNext=false,showSearch=false,chain:Promise<unknown>=Promise.resolve();const stack:Route[]=[];let focusAfterBusy:string|undefined;
 const scope=()=>({profileId:o.profileId,referenceId:route.referenceId!});
 const newRow=():Row=>({id:crypto.randomUUID(),label:'',expectedRevision:0});
 const save=()=>{workspace.route=route;const snapshot=structuredClone(workspace);const next=chain.then(()=>o.store.putRecord(workspaceKey,snapshot));chain=next.catch(()=>{});return next;};
 const status=(text:string)=>{notice=text;const n=root.querySelector('[data-concrete-status]');if(n)n.textContent=text;};
 const fail=(e:unknown)=>{error=(e as Error)?.message??'Não foi possível guardar. Mantenha esta tela aberta e tente novamente.';const n=root.querySelector('[data-concrete-error]');if(n)n.textContent=error;};
 const autosave=(message='Rascunho guardado neste aparelho.')=>{void save().then(()=>status(message)).catch(()=>fail(Error('Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta e tente novamente.')));};
 const restoreReferenceFocus=()=>{if(!busy&&focusAfterBusy){root.querySelector<HTMLElement>(`[data-ref="${CSS.escape(focusAfterBusy)}"]`)?.focus({preventScroll:true});focusAfterBusy=undefined;}};
 const reflectBusy=()=>{root.setAttribute('aria-busy',String(busy));if(busy)root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)').forEach(el=>{el.dataset.busyDisabled='true';el.disabled=true;});else{root.querySelectorAll<HTMLButtonElement>('[data-busy-disabled]').forEach(el=>{el.disabled=false;delete el.dataset.busyDisabled;});restoreReferenceFocus();}};
 const d=()=>workspace.details[(route.referenceId??workspace.inlineReferenceId)!];
 const c=()=>concreteCollection(route.collectionId!);
 const relationChildKeys=(field:ConcreteField)=>((d()?.value.fields[field.id] as NaturalRow[]|undefined)??[]).map(row=>`${field.id}:${row.id}`);
 const fieldIsPrivate=(field:ConcreteField)=>{const detail=d();if(!detail)return false;if(field.type!=='relation_list')return detail.privateFields.includes(field.id);const children=relationChildKeys(field);return detail.privateFields.includes(field.id)||children.length>0&&children.every(key=>detail.privateFields.includes(key));};
 const setFieldPrivacy=(field:ConcreteField,checked:boolean)=>{const detail=d();if(!detail)return;const children=new Set(relationChildKeys(field));detail.privateFields=detail.privateFields.filter(key=>key!==field.id&&!children.has(key));if(checked)detail.privateFields.push(field.id);};
 const legacyQuestion=(item:any):any=>guidedQuestion(item.provenance.questionId)??(item.provenance.questionOptions?.length?{type:Array.isArray(item.value)?'multi':'single',prompt:'Sua resposta',options:item.provenance.questionOptions}:null);
 const legacyValue=(item:any)=>d()?.legacyDrafts?.[item.id]??(Array.isArray(item.value)?item.value.join('\n'):String(item.value??''));
 const legacyEditor=(item:any)=>{
  const q=legacyQuestion(item);if(!q||!['single','multi'].includes(q.type))return `<label class="field">Seu relato<textarea aria-label="Seu relato" data-legacy="${esc(item.id)}" rows="4">${esc(String(legacyValue(item)))}</textarea></label>`;
  const value=d()?.legacyDrafts?.[item.id]??item.value,choices=q.type==='single'?[value]:choicesOf(value),custom=typeof value==='object'&&!Array.isArray(value)?value.custom:'';
  return `<fieldset><legend>${esc(q.prompt)}</legend>${q.options?.map((opt:any)=>`<label class="option"><input type="${q.type==='single'?'radio':'checkbox'}" name="legacy-${esc(item.id)}" data-legacy-choice="${esc(item.id)}" value="${esc(opt.id)}" ${choices.includes(opt.id)?'checked':''}>${esc(opt.label)}</label>`).join('')}${q.allow_custom?`<label class="field">Outra resposta<textarea data-legacy-custom="${esc(item.id)}">${esc(custom??'')}</textarea></label>`:''}</fieldset>`;
 };
 const cacheReference=(ref:any,label=ref.label,revision=ref.reference_revision)=>{if(!ref?.id)return;workspace.references[ref.id]={...workspace.references[ref.id],...ref,label,reference_revision:revision};};
 const pendingLabel=(id:string)=>workspace.details[id]?.pendingName?.label;
 const canonicalRef=(ref:any)=>{const label=pendingLabel(ref.id);return label===undefined?ref:{...ref,label,pending:true};};
 const removeSavedInventoryRows=(ids:Set<string>)=>{for(const [collectionId,rows]of Object.entries(workspace.inventories)){const kept=rows.filter(row=>!ids.has(row.id));workspace.inventories[collectionId]=kept.length?kept:[newRow()];}};
 async function reconcileReceipts(){
  const pendingIds=new Set([...Object.values(workspace.inventories).flatMap(rows=>rows.map(r=>r.pending)),...Object.values(workspace.details).flatMap(d=>[d.pending?.id,d.pendingName?.id,d.legacyPending?.id]),...Object.values(workspace.responses??{}).map(r=>r.pending?.id)].filter(Boolean));
  if(!pendingIds.size)return;
  const ops=await o.store.operations();
  const confirmed=new Map<string,any>();
  const failed=new Set<string>(),absent=new Set<string>(),savedInventoryIds=new Set<string>();
  for(const id of pendingIds){
   const op=ops.find(x=>x.id===id);
   if(op&&['error','conflict'].includes(op.state)){failed.add(id!);continue;}
   if(op?.state==='confirmed'||(!op&&navigator.onLine)){
    const receipt=await o.api('operation_get',{operationId:id});if(receipt?.status==='confirmed')confirmed.set(id!,receipt.result);else if(!op)absent.add(id!);
   }
  }
  for(const rows of Object.values(workspace.inventories))for(const row of rows)if(row.pending&&(failed.has(row.pending)||absent.has(row.pending))){row.conflict=failed.has(row.pending);delete row.pending;delete row.pendingLabel;}
  for(const detail of Object.values(workspace.details)){
   if(detail.pending&&(failed.has(detail.pending.id)||absent.has(detail.pending.id))){detail.conflict=failed.has(detail.pending.id);delete detail.pending;}
   if(detail.pendingName&&(failed.has(detail.pendingName.id)||absent.has(detail.pendingName.id))){detail.conflict=failed.has(detail.pendingName.id);delete detail.pendingName;}
   if(detail.legacyPending&&(failed.has(detail.legacyPending.id)||absent.has(detail.legacyPending.id))){detail.conflict=failed.has(detail.legacyPending.id);delete detail.legacyPending;}
  }
  for(const [collectionId,rows] of Object.entries(workspace.inventories))for(const row of rows)if(row.pending&&confirmed.has(row.pending)){
   const result=confirmed.get(row.pending).references?.find((r:any)=>r.referenceId===row.id);
   if(result){row.expectedRevision=result.revision;row.original=row.pendingLabel??workspace.references[row.id]?.label??row.label;confirmInlineContext(row,result.revision);delete row.pending;delete row.pendingLabel;savedInventoryIds.add(row.id);cacheReference({id:row.id,label:row.original,collection_id:collectionId,reference_revision:result.revision});if(workspace.references[row.id])workspace.references[row.id].pending=false;}
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pendingName&&confirmed.has(detail.pendingName.id)){
   const saved=confirmed.get(detail.pendingName.id).references.find((r:any)=>r.referenceId===ref);detail.baseRevision=saved.revision;detail.label=detail.pendingName.label;if(detail.nameDraft===detail.label)delete detail.nameDraft;delete detail.pendingName;savedInventoryIds.add(ref);if(workspace.references[ref]){workspace.references[ref]={...workspace.references[ref],label:detail.label,reference_revision:saved.revision,pending:false};}
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pending&&confirmed.has(detail.pending.id)){
   const result=confirmed.get(detail.pending.id);detail.baseRevision=result.revision;detail.baseline=detail.pending.value;detail.baselinePrivate=detail.pending.privateFields;for(const [id,value] of Object.entries(detail.pending.legacyPrivacy??{}))if(detail.legacyPrivateDrafts?.[id]===value)delete detail.legacyPrivateDrafts[id];delete detail.pending;
   if(typeof result.epoch==='number')epoch=result.epoch;if(workspace.references[ref])workspace.references[ref]={...workspace.references[ref],reference_revision:result.revision};
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.legacyPending&&confirmed.has(detail.legacyPending.id)){
   const pending=detail.legacyPending,result=confirmed.get(pending.id),itemId=pending.itemId;
   if(result.referenceId===ref&&typeof result.revision==='number'){detail.baseRevision=result.revision;if(workspace.references[ref])workspace.references[ref].reference_revision=result.revision;}
   if(detail.legacyBaseRevisions?.[itemId]!==undefined)detail.legacyBaseRevisions[itemId]=pending.itemRevision+1;if(typeof result.epoch==='number')epoch=result.epoch;detail.legacyNeedsRefresh=true;delete detail.legacyPending;
   const sent=Array.isArray(pending.value)?pending.value.join('\n'):pending.value;
   if(detail.legacyDrafts&&equal(detail.legacyDrafts[itemId],sent)){delete detail.legacyDrafts[itemId];delete detail.legacyBaseRevisions?.[itemId];if(!Object.keys(detail.legacyDrafts).length)delete detail.legacyDrafts;}
  }
  for(const response of Object.values(workspace.responses??{}))if(response.pending){
   const pending=response.pending;
   if(confirmed.has(pending.id)){const result=confirmed.get(pending.id);response.item={...response.item,value:pending.value,revision:result.revision,semantic_state:pending.state??'answered',private_only:pending.privateOnly??response.item.private_only};if(response.privateDraft===pending.privateOnly)delete response.privateDraft;if(equal(response.draft,pending.value))delete response.draft;delete response.pending;if(typeof result.epoch==='number')epoch=result.epoch;}
   else if(failed.has(pending.id)||absent.has(pending.id)){response.conflict=failed.has(pending.id);delete response.pending;}
  }
  if(savedInventoryIds.size)removeSavedInventoryRows(savedInventoryIds);
 }
 function forget(id:string){delete workspace.references[id];delete workspace.details[id];for(const key of Object.keys(workspace.inventories))workspace.inventories[key]=workspace.inventories[key].filter(r=>r.id!==id);}
 async function load(){
  // A failed request must never relabel the previous collection's results.
  // Clear before the epoch request too: it can fail before the list is fetched.
  if(route.view==='list'){refs=[];listUnavailable=true;}
  if(route.view==='detail')server=null;
  try{epoch=Number((await o.api('memory_epoch_get',{profileId:o.profileId})).epoch);}catch(e){if(!['OFFLINE','TRANSPORT'].includes((e as any).code)&&!((e as any).status>=500)&&!(e instanceof TypeError))throw e;epoch=Number(await o.store.record('memory-epoch')??0);}
  await reconcileReceipts();
  if(route.view==='inventory'||route.view==='list')for(const row of workspace.inventories[route.collectionId!]??[])if(row.conflict){
   try{const current=await o.api('natural_reference_get',{profileId:o.profileId,referenceId:row.id});if(current.reference.deleted_at){forget(row.id);continue;}row.remote={label:current.label,revision:current.reference.reference_revision,details:current.details,privateFields:current.privateFields};}
   catch(e){if((e as any).status===404)row.remote={label:'',revision:0};else throw e;}
  }
  if(route.view==='list'){
   let result:any;
   try{result=await o.api('natural_reference_list',{profileId:o.profileId,themeId:c().theme_id,search,offset:page*20,limit:20});}
   catch(e){if(!navigator.onLine||(e as any).status>=500||e instanceof TypeError){result={items:[]};notice='Sem conexão. Mostrando os itens salvos neste aparelho.';}else throw e;}
   refs=(result.items as any[]).map(ref=>{cacheReference(ref);return canonicalRef(ref);});listUnavailable=false;total=result.total??refs.length;hasNext=result.nextOffset!==undefined?result.nextOffset!==null:refs.length===20;
   if(result.hiddenReferenceIds)workspace.hiddenReferenceIds=result.hiddenReferenceIds;
   for(const id of result.deletedReferenceIds??[])forget(id);
   if(page===0)for(const ref of Object.values(workspace.references))if(concreteCollection(ref.collection_id).theme_id===c().theme_id&&!workspace.hiddenReferenceIds?.includes(ref.id)&&!refs.some(r=>r.id===ref.id)&&(ref.pending||pendingLabel(ref.id)!==undefined||!navigator.onLine)&&String(ref.label??'').toLocaleLowerCase().includes(search.toLocaleLowerCase()))refs.push(canonicalRef(ref));
  }
  if(route.view==='detail'){
   workspace.lastReferenceId=route.referenceId;server=null;
   try{server=await o.api('natural_reference_get',scope());}catch(e){const offline=!navigator.onLine||(e as any).status>=500||(e as any).code==='TRANSPORT'||e instanceof TypeError;if(!(workspace.details[route.referenceId!]&&offline)&&!(workspace.references[route.referenceId!]?.pending&&[404,503].includes((e as any).status)))throw e;}
   await reconcileReceipts();
   if(!server&&!workspace.references[route.referenceId!])throw Error('Conecte-se para abrir este item pela primeira vez.');
   if(server?.reference.deleted_at){forget(route.referenceId!);route={view:'list',collectionId:route.collectionId};error='Este item foi excluído. O rascunho antigo foi retirado.';await load();return;}
   const ref=server?.reference??workspace.references[route.referenceId!];
   if(!d())workspace.details[route.referenceId!]={collectionId:ref.collection_id,label:server?.label??ref.label,baseRevision:ref.reference_revision,value:structuredClone(server?.details??empty()),baseline:structuredClone(server?.details??empty()),privateFields:server?.privateFields??[],baselinePrivate:server?.privateFields??[]};
   else if(server){const detail=d(),inventoryPending=Object.values(workspace.inventories).flat().some(row=>row.id===route.referenceId&&row.pending),draft=!equal(detail.value,detail.baseline)||!equal(detail.privateFields,detail.baselinePrivate)||detail.nameDraft!==undefined||Boolean(Object.keys(detail.legacyDrafts??{}).length);if(detail.baseRevision!==ref.reference_revision&&!detail.pending&&!detail.pendingName&&!detail.legacyPending&&!inventoryPending){if(draft)detail.conflict=true;else{detail.value=structuredClone(server.details);detail.baseline=structuredClone(server.details);detail.privateFields=[...server.privateFields];detail.baselinePrivate=[...server.privateFields];detail.baseRevision=ref.reference_revision;detail.conflict=false;}}if(!detail.pendingName)detail.label=server.label;epoch=server.epoch;}
   if(server){for(const [id,revision] of Object.entries(d().legacyBaseRevisions??{})){const current=(server.storyFragments??[]).find((i:any)=>i.id===id);if(d().legacyDrafts?.[id]!==undefined&&current?.revision!==revision&&!d().legacyPending)d().conflict=true;}d().legacy=server.legacy;d().fragments=server.storyFragments??server.legacy;d().originals=server.originals??server.items;d().sourceReferences=server.sourceReferences??[server.reference];d().readingLinks=server.readingLinks??[];d().ambiguousTargetIds=server.ambiguousTargetIds??[];delete d().legacyNeedsRefresh;d().incomingRelations=server.incomingRelations??[];d().history=server.history;cacheReference({...ref,label:server.label},server.label,ref.reference_revision);}route.collectionId=ref.collection_id;
  }
  if(route.view==='earlier'){const result=await o.api('natural_earlier_list',{profileId:o.profileId,offset:page*20,limit:20});workspace.earlier=result.items;hasNext=result.nextOffset!==null;epoch=result.epoch;}
  if(route.view==='response'){workspace.responses??={};const result=await o.api('natural_earlier_get',{profileId:o.profileId,itemId:route.itemId});const known=workspace.responses[route.itemId!];if((known?.draft!==undefined||known?.privateDraft!==undefined)&&known.item.revision!==result.item.revision){known.conflict=true;known.remote=result.item;}else if(!known?.pending){workspace.responses[route.itemId!]={...known,item:result.item,readingLink:result.readingLink};}epoch=result.epoch;}
 }
 async function loadPicker(){
  if(!picker)return;
  const active=picker;active.error='';active.unavailable=false;
  try{
   const result=await o.api('natural_reference_list',{profileId:o.profileId,search:active.search,offset:active.page*20,limit:20});
   if(picker!==active)return;active.items=(result.items??[]).map(canonicalRef);active.hasNext=result.nextOffset!==null;
  }catch(e){
   if(picker!==active)return;
   active.items=[];active.error=(e as Error)?.message??'Não foi possível consultar os nomes salvos.';active.unavailable=!navigator.onLine||(e as any).status>=500||e instanceof TypeError;
  }
 }
 async function navigate(next:Route,push=true,nextNotice=''){
  picker=null;delete workspace.inlineReferenceId;workspace.contextTargets=[];
  route.scrollTop=scroller.scrollTop;route.page=page;route.search=search;if(route.view==='list'&&next.view==='detail')route.focusReferenceId=next.referenceId;
  await save();if(push){stack.push({...route});history.replaceState({...history.state,umConcrete:tag,route},'');history.pushState({umConcrete:tag,route:next},'');}route=next;error='';notice=nextNotice;page=next.page??0;search=next.search??'';
  if(route.view==='inventory'||route.view==='list')workspace.inventories[route.collectionId!]??=[newRow()];
  try{await load();}catch(e){fail(e);}
  await save();render(true);if(!push||route.focusReferenceId){scroller.scrollTop=route.scrollTop??0;focusAfterBusy=route.focusReferenceId;restoreReferenceFocus();}
 }
 async function leave(){await save();o.onExit();}
 const back=async()=>{if(previousDispose){previousDispose();previousDispose=undefined;render(true);o.onBackChange?.(back);return;}if(route.panel){if(route.returnReferenceId){await navigate({view:'detail',referenceId:route.returnReferenceId,collectionId:route.collectionId},false);return;}delete route.panel;if(route.view==='detail')delete route.itemId;delete route.fieldId;delete route.editName;await save();render(true);return;}if(route.view==='themes')await leave();else if(route.view==='detail'||route.view==='inventory')await navigate(returnList(),false);else if(route.view==='response')await navigate({view:'earlier'},false);else await navigate({view:'themes'},false);};
 o.onBackChange?.(back);
 function relationPickerHtml(field:ConcreteField,row:NaturalRow){
  if(!picker||picker.fieldId!==field.id||picker.rowId!==row.id)return '';
  const label=`Escolher um nome salvo para ${field.label}`;
  return `<section class="natural-reference-picker" aria-label="${esc(label)}"><div class="natural-reference-picker-head"><h3>Usar um nome já salvo</h3>${button('Fechar escolha','close-natural-reference')}</div><label class="field">Buscar nomes salvos<input type="search" data-reference-search value="${esc(picker.search)}" maxlength="500"></label>${picker.error?`<p class="error" role="alert">${esc(picker.error)}</p>`:''}${picker.items.length?`<div class="natural-reference-results">${picker.items.map(ref=>`<article><p><strong>${esc(ref.label)}</strong></p><p class="field-hint">Nome salvo</p>${button('Usar este nome','select-natural-reference',`data-field="${esc(field.id)}" data-rowid="${esc(row.id)}" data-refid="${esc(ref.id)}"`)}</article>`).join('')}</div>`:'<p class="field-hint">Nenhum nome salvo nesta página.</p>'}<div class="toolbar"><span>Página ${picker.page+1}</span>${button('Anteriores','reference-picker-previous',picker.page?'':'disabled')}${button('Próximas','reference-picker-next',picker.hasNext?'':'disabled')}</div></section>`;
 }
 function relationRowHtml(field:ConcreteField,row:NaturalRow,roleLabels:Record<string,string>|null){
  const linkedLabel=row.text?.trim()||workspace.references[row.referenceId!]?.label||'';
  return `<div class="natural-row natural-relation-row"><label class="field">Nome ou descrição<textarea rows="2" maxlength="20000" data-natural-row="${esc(row.id)}" data-field="${esc(field.id)}" data-column="text">${esc(row.text??'')}</textarea></label><div class="natural-relation-reference"><p><span class="field-hint">${row.referenceId?'Usando um nome salvo':'Nome digitado'}</span>${row.referenceId&&linkedLabel&&linkedLabel!==row.text?` · <strong>${esc(linkedLabel)}</strong>`:''}</p>${button(row.referenceId?'Trocar o nome salvo':'Usar um nome já salvo','choose-natural-reference',`data-field="${esc(field.id)}" data-rowid="${esc(row.id)}" aria-expanded="${picker?.fieldId===field.id&&picker.rowId===row.id}"`)}${row.referenceId?button('Usar somente o nome digitado','unlink-natural-reference',`data-field="${esc(field.id)}" data-rowid="${esc(row.id)}"`):''}</div>${roleLabels?`<label class="field">Participação (opcional)<select data-natural-row="${esc(row.id)}" data-field="${esc(field.id)}" data-column="role">${Object.entries(roleLabels).map(([id,label])=>`<option value="${esc(id)}" ${(row.role??field.role_default??'unspecified')===id?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`:''}${relationPickerHtml(field,row)}${button('Retirar ligação','remove-natural-row',`data-field="${esc(field.id)}" data-rowid="${esc(row.id)}"`)}</div>`;
 }
 function fieldHtml(field:ConcreteField,value:NaturalValue|undefined){
  const prompt=field.prompt.replaceAll('{name}',d().label),attr=`data-concrete-field="${esc(field.id)}"`;
  if(field.type==='explicit_multi_choice')return `<fieldset><legend>${esc(prompt)}</legend>${(field.options??[]).map(opt=>{const id=typeof opt==='string'?opt:opt.id??opt.value!,label=typeof opt==='string'?opt:opt.label;return `<label class="option"><input type="checkbox" ${attr} value="${esc(id)}" ${Array.isArray(value)&&value.includes(id as never)?'checked':''}>${esc(label)}</label>`;}).join('')}</fieldset>`;
  if(field.type==='relation_list'||field.type==='row_list'){
   const rows=Array.isArray(value)?value as NaturalRow[]:[];
   const cols=field.type==='row_list'?field.columns??[]:[{key:'text',label:'Nome ou descrição'}];
   const roleLabels=field.role_labels??(field.relation_kind==='creator_credit_inverse'?(c().theme_id==='musica'?{unspecified:'Função não informada',performer:'Canta ou toca',composer:'Compõe',lyricist:'Escreve a letra'}:{unspecified:'Função não informada',author:'Autoria',coauthor:'Coautoria',translator:'Tradução'}):null);
   return `<fieldset data-natural-rows="${esc(field.id)}"><legend>${esc(prompt)}</legend>${rows.map(r=>field.type==='relation_list'?relationRowHtml(field,r,roleLabels):`<div class="natural-row">${cols.map(col=>`<label class="field">${esc(col.label)}<textarea rows="2" maxlength="20000" data-natural-row="${esc(r.id)}" data-field="${esc(field.id)}" data-column="${esc(col.key)}">${esc(r[col.key]??'')}</textarea></label>`).join('')}${roleLabels?`<label class="field">Participação (opcional)<select data-natural-row="${esc(r.id)}" data-field="${esc(field.id)}" data-column="role">${Object.entries(roleLabels).map(([id,label])=>`<option value="${esc(id)}" ${(r.role??field.role_default??'unspecified')===id?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`:''}${button('Retirar ligação','remove-natural-row',`data-field="${esc(field.id)}" data-rowid="${esc(r.id)}"`)}</div>`).join('')}${button('Adicionar linha','add-natural-row',`data-field="${esc(field.id)}"`)}</fieldset>`;
  }
  return `<label class="field">${esc(prompt)}<textarea aria-label="${esc(prompt)}" ${attr} rows="${field.type==='long_text'?4:3}" maxlength="20000">${esc(Array.isArray(value)?value.join('\n'):value??'')}</textarea>${field.type==='ordered_name_list'?'<span class="field-hint">Um nome por linha. A ordem será mantida.</span>':''}</label>`;
 }

 function confirmInlineContext(row:Row,revision:number){
  const detail=workspace.details[row.id];if(detail&&row.pendingContext){detail.baseRevision=revision;detail.baseline=structuredClone(row.pendingContext.value);detail.baselinePrivate=[...row.pendingContext.privateFields];delete row.pendingContext;}
 }
 async function prepareInline(id:string){
  let row=workspace.inventories[c().id].find(r=>r.id===id);const ref=refs.find(r=>r.id===id)??workspace.references[id];
  if(!row){if(!ref)throw Error('Este item não está disponível.');row={id,label:ref.label,original:ref.label,expectedRevision:ref.reference_revision};workspace.inventories[c().id].push(row);}
  if(row.pending||workspace.details[id]?.pending||workspace.details[id]?.pendingName)throw Error('Aguarde a confirmação anterior antes de mudar estas informações.');
  const known=workspace.details[id];if(known&&known.baseRevision!==row.expectedRevision&&equal(known.value,known.baseline)&&equal(known.privateFields,known.baselinePrivate))delete workspace.details[id];
  if(!workspace.details[id]){
   if(row.expectedRevision){const current=await o.api('natural_reference_get',{profileId:o.profileId,referenceId:id});if(current.reference.deleted_at)throw Error('Referência excluída.');row.expectedRevision=current.reference.reference_revision;row.original=current.label;row.label=current.label;epoch=current.epoch;workspace.details[id]={collectionId:c().id,label:current.label,baseRevision:row.expectedRevision,value:structuredClone(current.details),baseline:structuredClone(current.details),privateFields:[...current.privateFields],baselinePrivate:[...current.privateFields]};}
   else workspace.details[id]={collectionId:c().id,label:row.label,baseRevision:0,value:empty(),baseline:empty(),privateFields:[],baselinePrivate:[]};
  }
  if(workspace.details[id].baseRevision!==row.expectedRevision){workspace.details[id].conflict=true;row.conflict=true;throw Error('Este item mudou. Abra-o para comparar seu rascunho com a versão atual.');}
  workspace.details[id].label=row.label;return row;
 }
 function contextSummary(id:string){const fields=workspace.details[id]?.value.fields??workspace.references[id]?.contextFields??{};return c().facets.flatMap(f=>{const value=fields[f.id];if(!value)return [];const label=Array.isArray(value)?value.map((r:any)=>typeof r==='string'?r:r.text??r.name??'').filter(Boolean).join('; '):String(value);return label?[`${f.label}: ${label}`]:[];}).map(text=>`<p class="field-hint">${esc(text)}</p>`).join('');}
 function contextComparison(value?:ConcreteDetails){return naturalFields(c().id).filter(f=>value?.fields[f.id]).map(f=>{const v=value!.fields[f.id];const show=(entry:any)=>typeof entry==='string'?entry:[entry.text,...(f.columns??[]).map(col=>entry[col.key]),entry.role?(f.role_labels?.[entry.role]??entry.role):''].filter(Boolean).join(' · ');return `<p><strong>${esc(f.label)}</strong>: ${esc(Array.isArray(v)?v.map(show).join('; '):v)}</p>`;}).join('');}
 function inlineContextHtml(id:string){
  if(workspace.inlineReferenceId!==id)return '';
  const row=workspace.inventories[c().id].find(r=>r.id===id),detail=workspace.details[id];if(!detail)return '';
  return `<section class="natural-inline-context" aria-label="Contexto desta linha"><fieldset ${row?.pending?'disabled':''}><legend>Informações opcionais sobre este nome</legend>${c().facets.slice(0,2).map(f=>`<details data-natural-editor="${esc(f.id)}" ${detail.value.fields[f.id]?'open':''}><summary>${esc(f.label)}</summary>${fieldHtml(f,detail.value.fields[f.id])}</details>`).join('')}<p>Marque os outros nomes que também devem receber estas informações. Confira cada nome antes de salvar.</p>${button('Usar estas informações nos nomes marcados','apply-inline-context')}${button('Fechar estas informações','close-inline-context')}</fieldset></section>`;
 }
 const contextSelect=(id:string)=>workspace.inlineReferenceId&&id!==workspace.inlineReferenceId?`<label class="option"><input type="checkbox" data-context-target="${esc(id)}" ${(workspace.contextTargets??[]).includes(id)?'checked':''}>Também para ${esc(workspace.inventories[c().id].find(r=>r.id===id)?.label||'este nome')}</label>`:'';
 const contextButton=(id:string)=>c().facets.length?button('Mais informações (opcional)','inline-context',`data-ref="${esc(id)}"`):'';
 function inventoryRowsHtml(){return workspace.inventories[c().id].filter(r=>!r.pending&&!refs.some(ref=>ref.id===r.id)).map((r,i)=>`<div class="natural-inventory-row"><label class="field">${esc(c().item_label)}${i?` <span class="field-hint">(${i+1})</span>`:''}<textarea rows="2" data-row="${esc(r.id)}" maxlength="20000">${esc(r.label)}</textarea></label>${workspace.showEntryDetails?contextSummary(r.id)+contextSelect(r.id)+contextButton(r.id)+inlineContextHtml(r.id):''}</div>`).join('');}

 const fragments=()=>d()?.fragments??d()?.legacy??[];
 const fragmentLabel=(item:any)=>naturalFields(c().id).find(f=>f.id===item.provenance?.fieldId)?.label??(item.provenance?.questionId==='RGC-001'?'Relato salvo':item.provenance?.questionPrompt??'Relato salvo');
 const stateLabel=(state:string)=>({refused:'Você preferiu não responder.',skipped:'Você deixou esta pergunta para depois.',dont_know:'Você informou que não sabe.',dont_remember:'Você informou que não lembra.',draft:'Rascunho ainda não confirmado.',deleted:'Resposta retirada.'} as Record<string,string>)[state]??'';
 const savedStory=(items:any[])=>items.map((i,index)=>`<article class="natural-story-piece">${i.provenance?.fieldId&&i.provenance.fieldId!==c().initial_detail.id&&(index===0||items[index-1].provenance?.fieldId!==i.provenance.fieldId||items[index-1].guided_reference_id!==i.guided_reference_id)?`<h3>${esc(fragmentLabel(i))}</h3>`:''}<p class="natural-story">${esc(memoryValue(i))}</p></article>`).join('');
 const draftExists=()=>{const detail=d();return detail&&(!equal(detail.value,detail.baseline)||detail.nameDraft!==undefined||!equal(detail.privateFields,detail.baselinePrivate)||Boolean(Object.keys(detail.legacyPrivateDrafts??{}).length)||Boolean(Object.keys(detail.legacyDrafts??{}).length));};
 function conflictHtml(){return d()?.conflict?`<aside class="notice"><h2>Há uma alteração em outro aparelho</h2><p>Seu rascunho foi guardado.</p><h3>Versão mais recente</h3>${savedStory(server?.storyFragments??[])}<h3>Seu rascunho</h3>${contextComparison(d().value)}${Object.values(d().legacyDrafts??{}).map(v=>`<p class="natural-story">${esc(typeof v==='string'?v:JSON.stringify(v))}</p>`).join('')}${button('Conferi; continuar minha edição','reconcile')}</aside>`:'';}
 const organizeHtml=()=>`<h2>Este relato é sobre um item que você já guardou?</h2><p>Escolha somente se for o mesmo item. O texto continuará inteiro e com a mesma privacidade.</p><div class="natural-saved-list">${refs.filter(r=>r.id!==route.referenceId).map(r=>button(r.label,'associate',`data-ref="${esc(r.id)}"`)).join('')}</div>${button('Manter separado','keep-separate')}`;
 function detailHtml(){
  const detail=d(),col=c(),pieces=fragments();
  const title=`<h1 tabindex="-1">${esc(detail.pendingName?.label??detail.label)}</h1>`;
  if(route.panel==='history')return title+`<h2>Histórico</h2><h3>Como você registrou</h3>${(detail.originals??[]).map(i=>`<article><p><strong>${esc(i.provenance?.questionPrompt??'Resposta')}</strong></p><p class="natural-story">${esc(i.semantic_state==='answered'?memoryValue(i):stateLabel(i.semantic_state))}</p></article>`).join('')}<h3>Alterações anteriores</h3>${detail.history?.length?detail.history.map(h=>`<p class="natural-story">${esc(memoryValue(h))}</p>`).join(''):'<p>Nenhuma alteração anterior.</p>'}${button('Organizar este relato','organize')}${(detail.sourceReferences??[]).filter(r=>r.id!==route.referenceId).map(r=>button('Mostrar este relato separado','separate',`data-ref="${esc(r.id)}"`)).join('')}`;
  if(route.panel==='privacy')return title+`<h2>Privacidade</h2><p>Salvar não envia nada ao ChatGPT. Você escolhe o que autoriza em cada preparação.</p><fieldset><legend>Manter somente para mim</legend>${[{id:'identity.label',label:'Nome',type:'short_text'},...naturalFields(col.id).filter(f=>detail.value.fields[f.id])].map(f=>`<label class="option"><input type="checkbox" data-private="${esc(f.id)}" ${fieldIsPrivate(f as ConcreteField)?'checked':''}>${esc(f.label)}</label>`).join('')}</fieldset>${pieces.filter(i=>i.provenance?.naturalVersion!==1).map(i=>`<article><p class="natural-story">${esc(memoryValue(i))}</p><label class="option"><input type="checkbox" data-legacy-private="${esc(i.id)}" ${(detail.legacyPrivateDrafts?.[i.id]??i.private_only)?'checked':''}>Manter este relato somente para mim</label></article>`).join('')}${pieces.filter(i=>i.provenance?.naturalVersion===1&&i.guided_reference_id!==route.referenceId).map(i=>button('Privacidade: '+memoryValue(i).slice(0,80),'source-privacy',`data-ref="${esc(i.guided_reference_id)}"`)).join('')}<details><summary>Excluir item</summary><p>A exclusão também retira os conteúdos que dependem deste item.</p>${button('Excluir este item','delete')}</details>`;
  if(route.panel==='organize')return title+organizeHtml();
  if(route.panel==='fields')return title+`<h2>Qual parte você quer editar?</h2><div class="natural-edit-choices">${button('Nome','edit-name')}${pieces.filter(i=>i.provenance?.naturalVersion!==1||i.guided_reference_id!==route.referenceId).map(i=>`<button type="button" data-concrete="edit-piece" data-item="${esc(i.id)}"><strong>Relato salvo</strong><span>${esc(memoryValue(i).slice(0,100))}</span></button>`).join('')}${naturalFields(col.id).map(f=>button(detail.value.fields[f.id]?f.label:'Acrescentar: '+f.label,'edit-field',`data-field="${esc(f.id)}"`)).join('')}</div>`;
  if(route.panel==='edit'){
   const old=pieces.find(i=>i.id===route.itemId),field=naturalFields(col.id).find(f=>f.id===route.fieldId);
   return title+conflictHtml()+(route.editName?`<label class="field">Nome ou descrição<textarea data-name rows="2" maxlength="20000">${esc(detail.nameDraft??detail.label)}</textarea></label>`:old?legacyEditor(old):field?fieldHtml(field,detail.value.fields[field.id]):'<p>Escolha o texto que deseja editar.</p>')+button('Editar outra parte do relato','edit-options');
  }
  const pending=detail.pending||detail.pendingName||detail.legacyPending;
  return title+`<h2>O que você contou</h2>${pieces.length?savedStory(pieces):'<p>Você guardou o nome. Pode acrescentar um relato quando desejar.</p>'}${pending?'<p role="status">Sua alteração está guardada neste aparelho e aguarda sincronização.</p>':draftExists()?'<p>Há um rascunho guardado neste aparelho.</p>':''}${button(pieces.length||draftExists()?'Editar / Acrescentar':'Acrescentar relato','edit-main')}<div class="natural-secondary-actions">${button('Privacidade','privacy')}${button('Histórico','history')}</div>${detail.ambiguousTargetIds?.length?`<p>Há nomes parecidos. Os relatos continuam separados.</p>${button('Organizar relato','organize')}`:''}`;
 }
 function incomingRelationsHtml(){const relations=d()?.incomingRelations??[];if(!relations.length||route.panel)return '';return `<section class="natural-related"><h2>Também aparece em</h2>${relations.map((r:any)=>button(r.label,'open',`data-ref="${esc(r.referenceId)}"`)).join('')}</section>`;}
 function responseHtml(){
  const entry=workspace.responses?.[route.itemId!];if(!entry)return '<h1>Relato indisponível</h1>';
  const item=entry.item;const title=`<h1 tabindex="-1">${esc(memoryLabel(item))}</h1>`;
  if(route.panel==='organize')return title+organizeHtml();
  if(route.panel==='privacy')return title+`<h2>Privacidade</h2><p>Salvar não envia nada ao ChatGPT. Você escolhe o que autoriza em cada preparação.</p><label class="option"><input type="checkbox" data-response-private ${(entry.privateDraft??item.private_only)?'checked':''}>Manter este relato somente para mim</label>`;
  if(route.panel==='history')return title+`<h2>Como você registrou</h2><p class="natural-story">${esc(item.semantic_state==='answered'?memoryValue(item):stateLabel(item.semantic_state))}</p>${item.semantic_state==='answered'?button('Organizar relato','organize'):''}`;
  const q=profileBank.questions.find(q=>q.id===item.question_key),value=entry.draft??item.value;
  let editor='';
  if(route.panel==='edit'){
   if(q?.type==='text'||typeof value==='string'||value===null)editor=`<label class="field">Seu relato<textarea aria-label="Seu relato" data-response-text rows="6">${esc(typeof value==='string'?value:'')}</textarea></label>`;
   else if(q?.type==='multiple')editor=`<fieldset><legend>Sua resposta</legend>${(q as any).options.map((v:any)=>`<label class="option"><input type="checkbox" data-response-choice value="${esc(v.id)}" ${Array.isArray(value)&&value.includes(v.id)?'checked':''}>${esc(v.label)}</label>`).join('')}</fieldset>`;
   else if(Array.isArray(value)&&value.every(v=>v&&typeof v==='object'&&'name'in v))editor=value.map((v,i)=>`<fieldset><legend>Item ${i+1}</legend><label class="field">Nome<input data-response-index="${i}" data-response-key="name" value="${esc(v.name)}"></label><label class="field">O que você contou<textarea data-response-index="${i}" data-response-key="description">${esc(v.description??'')}</textarea></label></fieldset>`).join('');
   else if(value&&typeof value==='object'&&typeof value.name==='string')editor=`<label class="field">Nome<input data-response-key="name" value="${esc(value.name)}"></label><label class="field">O que você contou<textarea data-response-key="description">${esc(value.description??'')}</textarea></label>`;
   else editor='<p>Esta resposta foi registrada em uma preparação. A leitura está preservada; sua alteração segue o controle da preparação.</p>';
  }
  return `<h1 tabindex="-1">${esc(memoryLabel(item))}</h1>${entry.conflict?`<aside><p role="alert">A resposta mudou em outro aparelho. Seu rascunho permanece guardado.</p><h2>Versão mais recente</h2><p class="natural-story">${esc(entry.remote?memoryValue(entry.remote):'Conecte-se para conferir.')}</p>${button('Conferi; continuar minha edição','reconcile-response')}</aside>`:''}${editor||`<p class="natural-story">${esc(item.semantic_state==='answered'?memoryValue(item):stateLabel(item.semantic_state))}</p>${/^QFP-(0[0-9]|1[0-3])$/.test(item.question_key)||item.question_key.startsWith('reference:')?button('Editar','edit-response'):''}`}${entry.pending?'<p>Aguardando sincronização.</p>':entry.draft!==undefined||entry.privateDraft!==undefined?'<p>Há um rascunho guardado neste aparelho.</p>':''}${route.panel?'':`<div class="natural-secondary-actions">${button('Privacidade','privacy')}${button('Histórico','history')}</div>`}`;
 }
 function render(focus=false){
  if(disposed)return;let body='',actions='';
  if(route.view==='themes'){
   body=`<h1 tabindex="-1">Meu repertório</h1><div class="guided-themes">${concreteBank.themes.map(t=>`<button type="button" class="guided-theme" data-concrete="theme" data-theme="${esc(t.id)}">${renderUiIcon(icons[t.id])}<span>${esc(t.label)}</span></button>`).join('')}${button('Outras coisas','theme')}</div><div class="natural-secondary-actions">${button('Outros relatos salvos','earlier')}${button('Recuperar rascunhos anteriores','previous')}</div>`;
   actions=button('Voltar ao estudo','exit');
  }
  if(route.view==='list'){
   const heading=concreteBank.themes.find(t=>t.id===c().theme_id)?.label??'Outras coisas',drafts=workspace.inventories[c().id].filter(r=>r.label.trim()&&!r.pending&&!refs.some(ref=>ref.id===r.id));
   body=`<h1 tabindex="-1">${esc(heading)}</h1><div class="natural-list-actions">${button('Adicionar','inventory')}${total>6||search||showSearch?`<label class="field">Buscar<input data-search type="search" value="${esc(search)}"></label>`:''}</div>${drafts.length?button('Continuar cadastro iniciado','inventory'):''}<div class="natural-saved-list">${refs.map(r=>`<button type="button" data-concrete="open" data-ref="${esc(r.id)}" class="natural-saved-card" aria-label="${esc(r.label)}" ${r.preview||r.hasSavedStory?`aria-describedby="preview-${esc(r.id)}"`:r.pending?'aria-description="Aguardando sincronização"':''}><strong>${esc(r.label)}</strong>${r.preview||r.hasSavedStory?`<span id="preview-${esc(r.id)}">${esc(r.preview||'Relato salvo')}</span>`:''}${r.pending?'<small>Aguardando sincronização</small>':''}</button>`).join('')||(listUnavailable?'<p>Não foi possível abrir a lista. Tente novamente quando conectar.</p>':search?'<p>Nenhum item encontrado nesta busca.</p>':'<p>Nenhum item salvo neste tema.</p>')}</div>${page||hasNext?`<div class="toolbar">${button('Anteriores','previous-page',page?'':'disabled')}<span>Página ${page+1}</span>${button('Próximos','next-page',hasNext?'':'disabled')}</div>`:''}`;
   actions=button('Voltar aos temas','back');
  }
  if(route.view==='inventory'){
   const types=concreteBank.collections.filter(x=>x.theme_id===c().theme_id);
   body=`<h1 tabindex="-1">${esc(c().inventory_prompt)}</h1>${types.length>1?`<label class="field">O que vai acrescentar?<select data-add-type>${types.map(t=>`<option value="${esc(t.id)}" ${t.id===c().id?'selected':''}>${esc(t.label)}</option>`).join('')}</select></label>`:''}<div class="concrete-rows">${inventoryRowsHtml()}</div>${button('Adicionar outro nome','add-row')}<details><summary>Acrescentar detalhes agora</summary>${button(workspace.showEntryDetails?'Ocultar campos opcionais':'Mostrar campos opcionais','entry-details')}</details>${workspace.inventories[c().id].some(r=>r.conflict)?`<aside class="notice"><p>A lista mudou em outro aparelho. Seu rascunho foi guardado.</p>${workspace.inventories[c().id].filter(r=>r.conflict).map(r=>`<p>Salvo: ${esc(r.remote?.label??'Ainda não salvo')}<br>Seu rascunho: ${esc(r.label)}</p>${contextComparison(r.remote?.details)}${contextComparison(workspace.details[r.id]?.value)}`).join('')}${button('Conferi; continuar minha edição','reconcile-list')}</aside>`:''}`;
   actions=button('Voltar à lista','back')+button('Salvar','continue');
  }
  if(route.view==='detail'){
   body=d()?detailHtml()+incomingRelationsHtml():'<h1 tabindex="-1">Item indisponível</h1><p>Conecte-se para abrir este item pela primeira vez.</p>';
   actions=button(route.panel?'Voltar ao relato':'Voltar à lista','back');
   if(route.panel==='edit')actions+=button('Salvar',route.editName?'rename':route.itemId?'save-legacy':'continue',route.itemId?`data-item="${esc(route.itemId)}"`:'');
   if(route.panel==='privacy')actions+=button('Salvar privacidade','continue');
  }
  if(route.view==='earlier'){body=`<h1 tabindex="-1">Outros relatos salvos</h1><div class="natural-saved-list">${(workspace.earlier??[]).map(i=>`<button type="button" class="natural-saved-card" data-concrete="open-response" data-item="${esc(i.id)}"><strong>${esc(memoryLabel(i))}</strong><span>${esc(i.semantic_state==='answered'?memoryValue(i).slice(0,160):stateLabel(i.semantic_state))}</span></button>`).join('')||'<p>Nenhum outro relato salvo.</p>'}</div>${page||hasNext?`<div class="toolbar">${button('Anteriores','previous-page',page?'':'disabled')}${button('Próximos','next-page',hasNext?'':'disabled')}</div>`:''}`;actions=button('Voltar aos temas','back');}
  if(route.view==='response'){body=responseHtml();actions=button(route.panel?'Voltar ao relato':'Voltar à lista','back')+(route.panel==='edit'?button('Salvar','save-response'):route.panel==='privacy'?button('Salvar privacidade','save-response'):'');}
  root.innerHTML=`<section class="guided-repertoire concrete-repertoire natural-reading">${body}<p data-concrete-error role="alert">${esc(error)}</p><p data-concrete-status role="status">${esc(notice)}</p><div class="concrete-actions">${actions}</div></section>`;
  reflectBusy();if(focus){root.querySelector<HTMLElement>('h1')?.focus();scroller.scrollTop=0;}
 }

 async function continueInventory(){
  if(navigator.onLine&&workspace.inventories[c().id].some(r=>r.pending))await load();
  const rows=workspace.inventories[c().id],filled=normalizeConcreteInventory(rows),changes=filled.filter(r=>{const row=rows.find(x=>x.id===r.id)!;const detail=workspace.details[r.id];return !row.pending&&(row.original!==r.label||detail&&(!equal(normalizeConcreteDetails(c().id,detail.value),detail.baseline)||!equal(detail.privateFields,detail.baselinePrivate)));});
  await save();
  if(rows.some(r=>r.conflict||workspace.details[r.id]?.conflict))throw Error('Confira a lista atual antes de confirmar seu rascunho.');
  if(changes.length){
   const operationId=crypto.randomUUID(),payload={operationId,profileId:o.profileId,expectedEpoch:epoch,bankId:concreteBank.bank_id,bankVersion:1,collectionId:c().id,rows:changes.map(r=>{const detail=workspace.details[r.id];return {id:r.id,label:r.label,expectedRevision:rows.find(x=>x.id===r.id)!.expectedRevision,...(detail?{details:normalizeConcreteDetails(c().id,detail.value),privateFields:detail.privateFields}:{})};})};
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;row.pending=operationId;row.pendingLabel=change.label;const input=payload.rows.find(r=>r.id===row.id)!;if(input.details)row.pendingContext={value:structuredClone(input.details),privateFields:[...input.privateFields!]};}
   await save();
   let receipt:any;try{receipt=await o.api('natural_inventory_save',payload);}catch(e){if((e as any).status===409){for(const row of rows.filter(row=>row.pending===operationId)){delete row.pending;delete row.pendingLabel;row.conflict=true;}await load();await save();render();}throw e;}
   const confirmed=receipt.status==='confirmed';
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;const saved=confirmed?receipt.result.references?.find((r:any)=>r.referenceId===row.id):undefined;if(confirmed&&!saved)throw Error('A confirmação não informou todos os nomes salvos.');row.original=change.label;row.expectedRevision=saved?.revision??row.expectedRevision+1;if(confirmed)confirmInlineContext(row,row.expectedRevision);row.pending=confirmed?undefined:operationId;workspace.references[row.id]={id:row.id,label:change.label,collection_id:c().id,reference_revision:row.expectedRevision,pending:!confirmed};}
   if(confirmed)removeSavedInventoryRows(new Set(changes.map(change=>change.id)));
   notice=receipt.status==='confirmed'?'Salvo.':'Guardado neste aparelho; aguardando sincronização.';
  }else notice=rows.some(r=>r.pending)?'Sua lista aguarda sincronização. Você pode continuar.':'';
  if(!changes.length&&route.view==='list'){await navigate({view:'themes'});return;}
  await navigate({view:'list',collectionId:c().id},true,notice);
 }
 async function editSource(item:any){if(!item.guided_reference_id){await navigate({view:'response',itemId:item.id,panel:'edit',returnReferenceId:route.referenceId,collectionId:route.collectionId});return;}await navigate({view:'detail',referenceId:item.guided_reference_id,collectionId:route.collectionId,panel:'edit',fieldId:item.provenance.fieldId,editName:['identity.label','RGC-001'].includes(item.provenance.questionId),returnReferenceId:route.referenceId});}
 const returnList=()=>({...stack.findLast(r=>r.view==='list'&&r.collectionId===route.collectionId),view:'list' as const,collectionId:route.collectionId});
 async function continueDetail(){
  if(navigator.onLine&&(d()?.pending||d()?.pendingName||d()?.legacyPending))await load();
  const detail=d();if(!detail){await navigate({view:'list',collectionId:route.collectionId});return;}const value=normalizeConcreteDetails(c().id,detail.value),privacy=[...new Set(detail.privateFields)].sort();
  await save();
  if(detail.pending||detail.pendingName||detail.legacyPending||Object.values(workspace.inventories).flat().some(row=>row.id===route.referenceId&&row.pending&&row.pendingContext)){notice='A confirmação anterior aguarda sincronização. Sua edição posterior fica como rascunho; volte para confirmá-la depois.';await navigate(returnList(),true,notice);return;}
  const legacyPrivacy=Object.entries(detail.legacyPrivateDrafts??{}).map(([itemId,privateOnly])=>{const item=fragments().find(i=>i.id===itemId);if(!item)throw Error('Abra o relato novamente antes de alterar a privacidade.');return {itemId,itemRevision:item.revision,privateOnly};});
  if(!equal(value,detail.baseline)||!equal(privacy,[...detail.baselinePrivate].sort())||legacyPrivacy.length){
   if(detail.conflict)throw Error('Confira a versão atual antes de confirmar. Seu rascunho continua guardado.');
   const operationId=crypto.randomUUID();detail.pending={id:operationId,value,privateFields:privacy,legacyPrivacy:{...detail.legacyPrivateDrafts}};await save();const receipt=await o.api('natural_details_save',{...scope(),operationId,expectedEpoch:epoch,expectedRevision:detail.baseRevision,bankId:concreteBank.bank_id,bankVersion:1,collectionId:c().id,details:value,privateFields:privacy,legacyPrivacy});
   if(receipt.status==='confirmed'){detail.baseRevision=receipt.result.revision;detail.baseline=value;detail.baselinePrivate=privacy;delete detail.pending;delete detail.legacyPrivateDrafts;epoch=receipt.result.epoch;if(workspace.references[route.referenceId!])workspace.references[route.referenceId!]={...workspace.references[route.referenceId!],reference_revision:receipt.result.revision};notice='Salvo.';}
   else{detail.pending={id:operationId,value,privateFields:privacy,legacyPrivacy:{...detail.legacyPrivateDrafts}};notice='Guardado neste aparelho; aguardando sincronização.';}
  }else notice='';
  const inventoryRow=workspace.inventories[c().id]?.find(row=>row.id===route.referenceId);if(inventoryRow&&!inventoryRow.pending&&inventoryRow.label===detail.label){inventoryRow.expectedRevision=detail.baseRevision;inventoryRow.conflict=false;delete inventoryRow.pendingContext;}
  await navigate({view:'detail',collectionId:route.collectionId,referenceId:route.returnReferenceId??route.referenceId},false,notice);
 }
 root.addEventListener('input',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.hasAttribute('data-response-text')){workspace.responses![route.itemId!].draft=el.value;autosave();}
  if(el.hasAttribute('data-response-key')){const response=workspace.responses![route.itemId!];response.draft??=structuredClone(response.item.value);const value=el.dataset.responseIndex!==undefined?response.draft[Number(el.dataset.responseIndex)]:response.draft;value[el.dataset.responseKey!]=el.value;autosave();}
  if(el.hasAttribute('data-name')){d().nameDraft=el.value;autosave();}
  if(el.dataset.legacyChoice||el.dataset.legacyCustom){const detail=d(),id=el.dataset.legacyChoice??el.dataset.legacyCustom!,old=fragments().find(i=>i.id===id),q=old?legacyQuestion(old):null;if(q){const choices=[...root.querySelectorAll<HTMLInputElement>(`[data-legacy-choice="${CSS.escape(id)}"]:checked`)].map(e=>e.value),custom=root.querySelector<HTMLTextAreaElement>(`[data-legacy-custom="${CSS.escape(id)}"]`)?.value??'';detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[id]??=old.revision;detail.legacyDrafts??={};detail.legacyDrafts[id]=q.type==='single'?choices[0]:custom?{choices,custom}:choices;autosave();}}
  if(el.dataset.legacy){const detail=d();if(detail){detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[el.dataset.legacy]??=fragments().find(i=>i.id===el.dataset.legacy)?.revision;detail.legacyDrafts??={};detail.legacyDrafts[el.dataset.legacy]=el.value;autosave();}}
  if(el.dataset.row){workspace.inventories[c().id].find(r=>r.id===el.dataset.row)!.label=el.value;if(workspace.details[el.dataset.row])workspace.details[el.dataset.row].label=el.value;autosave();}
  if(el.dataset.naturalRow){const rows=d().value.fields[el.dataset.field!] as NaturalRow[],row=rows.find(r=>r.id===el.dataset.naturalRow)!;if(el.dataset.column==='text'&&el.value!==row.text)delete row.referenceId;row[el.dataset.column!]=el.value;autosave();}
  if(el.dataset.concreteField&&el.tagName==='TEXTAREA'){const field=naturalFields(c().id).find(f=>f.id===el.dataset.concreteField)!;d().value.fields[field.id]=field.type==='ordered_name_list'?el.value.split('\n'):el.value;autosave();}
  if(el.hasAttribute('data-search')){search=el.value;page=0;}
  if(el.hasAttribute('data-reference-search')&&picker)picker.search=el.value;
 },{signal:controller.signal});
 root.addEventListener('change',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.hasAttribute('data-response-private')){workspace.responses![route.itemId!].privateDraft=el.checked;autosave();}
  if(el.hasAttribute('data-response-choice')){workspace.responses![route.itemId!].draft=[...root.querySelectorAll<HTMLInputElement>('[data-response-choice]:checked')].map(el=>el.value);autosave();}
  if(el.hasAttribute('data-add-type')&&!busy)void navigate({view:'inventory',collectionId:el.value},false).catch(fail);
  if(el.dataset.contextTarget){workspace.contextTargets=(workspace.contextTargets??[]).filter(id=>id!==el.dataset.contextTarget);if(el.checked)workspace.contextTargets.push(el.dataset.contextTarget);autosave();}
  if(el.dataset.aspect){d().value.selected=d().value.selected.filter(id=>id!==el.dataset.aspect);if(el.checked)d().value.selected.push(el.dataset.aspect);root.querySelector<HTMLElement>(`[id="fields-${el.dataset.aspect}"]`)!.hidden=!el.checked;autosave(el.checked?'Campos opcionais disponíveis logo abaixo. Rascunho guardado neste aparelho.':'Campos recolhidos; o texto continua no rascunho.');}
  if(el.dataset.legacyPrivate){d().legacyPrivateDrafts??={};d().legacyPrivateDrafts![el.dataset.legacyPrivate]=el.checked;autosave();}
  if(el.dataset.private){const field=naturalFields(c().id).find(f=>f.id===el.dataset.private);if(field)setFieldPrivacy(field,el.checked);else{d().privateFields=d().privateFields.filter(id=>id!==el.dataset.private);if(el.checked)d().privateFields.push(el.dataset.private);}autosave();}
  if(el.dataset.concreteField&&el.type!=='textarea'&&el.tagName==='INPUT'){const key=el.dataset.concreteField,values=d().value.fields;if(el.type==='radio')values[key]=el.value;else{const old=values[key],next=(Array.isArray(old)?old.filter(x=>typeof x==='string') as string[]:[]).filter(x=>x!==el.value);if(el.checked)next.push(el.value);values[key]=next;}autosave();}
  if(el.hasAttribute('data-search')&&!busy){busy=true;reflectBusy();void(async()=>{try{await load();route.page=page;route.search=search;await save();render();root.querySelector<HTMLInputElement>('[data-search]')?.focus();}catch(e){fail(e);render();}finally{busy=false;reflectBusy();}})();}
  if(el.hasAttribute('data-reference-search')&&picker&&!busy){busy=true;reflectBusy();void(async()=>{try{picker!.page=0;await loadPicker();render();root.querySelector<HTMLInputElement>('[data-reference-search]')?.focus();}catch(e){fail(e);render();}finally{busy=false;reflectBusy();}})();}
 },{signal:controller.signal});
 root.addEventListener('click',async event=>{
  if(disposed||previousDispose)return;
  const el=(event.target as Element).closest<HTMLElement>('[data-concrete]');if(!el||busy)return;busy=true;reflectBusy();error='';
  try{
   const action=el.dataset.concrete;
   if(action==='entry-details'){workspace.showEntryDetails=!workspace.showEntryDetails;await save();render();}
   if(action==='earlier')await navigate({view:'earlier'});
   if(action==='open-response')await navigate({view:'response',itemId:el.dataset.item});
   if(action==='edit-response'){route.panel='edit';await save();render(true);}
   if(action==='reconcile-response'){const response=workspace.responses![route.itemId!];if(!response.remote)throw Error('Conecte-se para conferir a resposta atual.');response.item=response.remote;delete response.remote;response.conflict=false;await save();render(true);}
   if(action==='save-response'){
    const response=workspace.responses![route.itemId!],item=response.item;if(response.conflict||response.pending)throw Error('Confira a alteração em outro aparelho ou aguarde a sincronização.');
    const privacyOnly=route.panel==='privacy',value=privacyOnly?item.value:response.draft??item.value,state=privacyOnly?item.semantic_state:'answered',privateOnly=response.privateDraft??item.private_only,operationId=crypto.randomUUID();response.pending={id:operationId,value,state,privateOnly};await save();
    const receipt=await o.api('memory_save',{operationId,profileId:o.profileId,itemId:item.id,expectedRevision:item.revision,expectedEpoch:epoch,questionKey:item.question_key,kind:item.kind,state,value,privateOnly});
    if(receipt.status==='confirmed'){response.item={...item,value,semantic_state:state,private_only:privateOnly,revision:receipt.result.revision};if(!privacyOnly)delete response.draft;delete response.privateDraft;delete response.pending;epoch=receipt.result.epoch;notice='Salvo.';}else{response.pending={id:operationId,value,state,privateOnly};notice='Guardado neste aparelho; aguardando sincronização.';}
    delete route.panel;if(route.returnReferenceId){await navigate({view:'detail',referenceId:route.returnReferenceId,collectionId:route.collectionId},false,notice);}else{await save();render(true);}
   }
   if(action==='source-privacy'){await navigate({view:'detail',referenceId:el.dataset.ref,collectionId:route.collectionId,panel:'privacy',returnReferenceId:route.referenceId});}
   if(action==='privacy'||action==='history'){route.panel=action;await save();render(true);}
   if(action==='edit-main'){
    const pieces=fragments(),legacy=pieces.filter(i=>i.provenance?.naturalVersion!==1);
    delete route.itemId;delete route.fieldId;delete route.editName;route.panel=pieces.length>1?'fields':'edit';
    if(pieces.length===1&&(!pieces[0].guided_reference_id||pieces[0].guided_reference_id!==route.referenceId&&pieces[0].provenance?.naturalVersion===1)){await editSource(pieces[0]);return;}
    if(pieces.length<=1){if(legacy.length)route.itemId=legacy[0].id;else route.fieldId=pieces[0]?.provenance?.fieldId??c().initial_detail.id;}
    await save();render(true);
   }
   if(action==='edit-options'){route.panel='fields';await save();render(true);}
   if(action==='edit-field'||action==='edit-piece'||action==='edit-name'){
    route.panel='edit';delete route.itemId;delete route.fieldId;delete route.editName;
    if(action==='edit-field')route.fieldId=el.dataset.field;
    if(action==='edit-piece'){const item=fragments().find(i=>i.id===el.dataset.item);if(item&&(item.provenance?.naturalVersion===1||!item.guided_reference_id)){await editSource(item);return;}route.itemId=el.dataset.item;}
    if(action==='edit-name')route.editName=true;
    await save();render(true);
   }
   if(action==='organize'){refs=[];let offset=0;do{const result=await o.api('natural_reference_list',{profileId:o.profileId,limit:50,offset});refs.push(...result.items);offset=result.nextOffset;}while(offset!==null);route.panel='organize';await save();render(true);}
   if(action==='associate'||action==='keep-separate'||action==='separate'){
    const sourceId=action==='separate'?el.dataset.ref:route.referenceId;
    const source=route.view==='response'?workspace.responses![route.itemId!].item:(d().originals??[]).find(i=>i.guided_reference_id===sourceId&&['identity.label','RGC-001'].includes(i.provenance.questionId)&&i.semantic_state==='answered');if(!source)throw Error('Abra o relato novamente antes de organizá-lo.');
    const target=action==='associate'?await o.api('natural_reference_get',{profileId:o.profileId,referenceId:el.dataset.ref}):null;
    const label=target?.items.find((i:any)=>['identity.label','RGC-001'].includes(i.provenance.questionId)&&i.semantic_state==='answered'&&i.guided_active);
    const prior=route.view==='response'?workspace.responses![route.itemId!].readingLink:d().readingLinks?.find(l=>l.source_item_id===source.id);
    const receipt=await o.api('natural_presentation_save',{profileId:o.profileId,operationId:crypto.randomUUID(),expectedEpoch:epoch,sourceItemId:source.id,sourceRevision:source.revision,targetReferenceId:target?.reference.id??null,targetLabelRevision:label?.revision??null,expectedRevision:prior?.revision??0,decision:target?'together':'separate'});
    if(receipt.status==='confirmed'){workspace.hiddenReferenceIds=[];await navigate(route.view==='response'?{view:'earlier'}:{view:'list',collectionId:route.collectionId},false,'Organização salva. Nenhuma autorização foi alterada.');}else status('Organização guardada neste aparelho; aguardando sincronização.');
   }

   if(action==='inline-context'){await prepareInline(el.dataset.ref!);workspace.inlineReferenceId=el.dataset.ref;workspace.contextTargets=[];picker=null;await save();render();root.querySelector<HTMLElement>('.natural-inline-context summary')?.focus();}
   if(action==='close-inline-context'){delete workspace.inlineReferenceId;workspace.contextTargets=[];picker=null;await save();render();}
   if(action==='apply-inline-context'){
    const origin=d();if(!origin)throw Error('Abra o contexto de uma linha.');const source=structuredClone(origin.value.fields),keys=c().facets.slice(0,2).map(f=>f.id).filter(key=>source[key]);if(!keys.length)throw Error('Informe o contexto que deseja aplicar.');const ids=(workspace.contextTargets??[]).filter(id=>id!==workspace.inlineReferenceId);if(!ids.length)throw Error('Selecione as linhas que devem receber este contexto.');
    for(const id of ids)await prepareInline(id);
    // Validate every target before changing drafts. Existing independent text is never silently replaced.
    for(const id of ids)for(const key of keys){const prior=workspace.details[id].value.fields[key],value=source[key];if(prior&&!Array.isArray(prior)&&!equal(prior,value))throw Error('Uma linha já tem outro contexto. Edite essa linha individualmente antes de aplicar.');}
    for(const id of ids){const detail=workspace.details[id];for(const key of keys){const value=source[key],prior=detail.value.fields[key];detail.value.fields[key]=Array.isArray(value)?[...(Array.isArray(prior)?prior:[]),...value.map(v=>{if(typeof v==='string')return v;const copy={...v,id:crypto.randomUUID()};if(origin.privateFields.includes(key+':'+v.id))detail.privateFields.push(key+':'+copy.id);return copy;})] as NaturalValue:value;if(origin.privateFields.includes(key)&&!detail.privateFields.includes(key))detail.privateFields.push(key);}}
    workspace.contextTargets=[];await save();render();status('As informações foram acrescentadas apenas aos nomes marcados. Confira e salve.');
   }

   if(action==='add-natural-row'){
    const key=el.dataset.field!;const list=d().value.fields[key];picker=null;d().value.fields[key]=[...(Array.isArray(list)?list as NaturalRow[]:[]),{id:crypto.randomUUID()}];await save();render();root.querySelector<HTMLElement>(`[data-natural-editor="${CSS.escape(key)}"]`)?.setAttribute('open','');root.querySelector<HTMLElement>(`[data-natural-rows="${CSS.escape(key)}"] .natural-row:last-child textarea`)?.focus();
   }
   if(action==='remove-natural-row'){const key=el.dataset.field!,rowId=el.dataset.rowid!;d().value.fields[key]=(d().value.fields[key] as NaturalRow[]).filter(r=>r.id!==rowId);d().privateFields=d().privateFields.filter(id=>id!==`${key}:${rowId}`);if(picker?.fieldId===key&&picker.rowId===rowId)picker=null;await save();render();}
   if(action==='choose-natural-reference'){
    const fieldId=el.dataset.field!,rowId=el.dataset.rowid!;if(picker?.fieldId===fieldId&&picker.rowId===rowId)picker=null;else{picker={fieldId,rowId,page:0,search:'',items:[]};await loadPicker();}render();root.querySelector<HTMLInputElement>('[data-reference-search]')?.focus();
   }
   if(action==='close-natural-reference'){const fieldId=picker?.fieldId,rowId=picker?.rowId;picker=null;render();if(fieldId&&rowId)root.querySelector<HTMLElement>(`[data-concrete="choose-natural-reference"][data-field="${CSS.escape(fieldId)}"][data-rowid="${CSS.escape(rowId)}"]`)?.focus();}
   if(action==='reference-picker-previous'||action==='reference-picker-next'){if(picker){picker.page+=action==='reference-picker-next'?1:-1;await loadPicker();render();root.querySelector<HTMLInputElement>('[data-reference-search]')?.focus();}}
   if(action==='select-natural-reference'){
    if(!picker)throw Error('Escolha indisponível.');const ref=picker.items.find(item=>item.id===el.dataset.refid);if(!ref)throw Error('O nome escolhido não está mais disponível.');const rows=d().value.fields[picker.fieldId] as NaturalRow[],row=rows?.find(item=>item.id===picker!.rowId);if(!row)throw Error('Esta linha não está mais disponível.');row.referenceId=ref.id;row.text=ref.label;picker=null;await save();render();status(`Nome salvo ${ref.label} vinculada. O papel permanece como você escolheu.`);
   }
   if(action==='unlink-natural-reference'){const rows=d().value.fields[el.dataset.field!] as NaturalRow[],row=rows?.find(item=>item.id===el.dataset.rowid);if(!row)throw Error('Esta linha não está mais disponível.');delete row.referenceId;await save();render();status('O nome foi mantido como você digitou.');}
   if(action==='save-legacy'){
    const detail=d(),old=fragments().find(i=>i.id===el.dataset.item);if(!detail||!old)throw Error('Relato indisponível.');
    if(detail.pending||detail.pendingName||detail.legacyPending||detail.legacyNeedsRefresh||detail.conflict)throw Error('Conclua ou atualize a alteração pendente antes de mudar este relato.');
    const input=root.querySelector<HTMLTextAreaElement>(`[data-legacy="${CSS.escape(old.id)}"]`)!;
    const value=input?(Array.isArray(old.value)?input.value.split('\n'):input.value):(detail.legacyDrafts?.[old.id]??old.value);
    detail.legacyDrafts??={};detail.legacyDrafts[old.id]=input?.value??value;const operationId=crypto.randomUUID();detail.legacyPending={id:operationId,itemId:old.id,itemRevision:old.revision,value};await save();
    const sourceId=old.guided_reference_id??route.referenceId;
    const receipt=await o.api('natural_legacy_save',{profileId:o.profileId,referenceId:sourceId,operationId,expectedEpoch:epoch,expectedRevision:old.sourceReferenceRevision??detail.baseRevision,itemId:old.id,itemRevision:detail.legacyBaseRevisions?.[old.id]??old.revision,value,privateOnly:Boolean(old.private_only)});
    if(receipt.status==='confirmed'){
     if(sourceId===route.referenceId)detail.baseRevision=receipt.result.revision;epoch=receipt.result.epoch;delete detail.legacyPending;delete detail.legacyDrafts[old.id];delete detail.legacyBaseRevisions?.[old.id];if(!Object.keys(detail.legacyDrafts).length)delete detail.legacyDrafts;delete route.panel;delete route.itemId;await load();await save();render(true);status('Relato atualizado.');
    }else status('Relato guardado neste aparelho; aguardando sincronização.');
   }

   if(action==='theme')await navigate({view:'list',collectionId:el.dataset.theme?concreteBank.primary_collection_by_theme[el.dataset.theme]:concreteBank.other_collection_id});
   if(action==='collection')await navigate({view:'list',collectionId:el.dataset.collection});
   if(action==='inventory')await navigate({view:'inventory',collectionId:c().id});
   if(action==='list')await navigate({view:'list',collectionId:c().id});
   if(action==='open')await navigate({view:'detail',collectionId:c().id,referenceId:el.dataset.ref});
   if(action==='resume'){const id=workspace.lastReferenceId!;await navigate({view:'detail',collectionId:workspace.details[id].collectionId,referenceId:id});}
   if(action==='add-row'){workspace.inventories[c().id].push(newRow());await save();render();root.querySelector<HTMLTextAreaElement>('.concrete-rows .natural-inventory-row:last-child [data-row]')?.focus();}
   if(action==='continue'){if(route.view==='inventory'||route.view==='list')await continueInventory();else if(route.view==='detail')await continueDetail();else await navigate({view:'themes'});}
   if(action==='back')await back();
   if(action==='exit')await leave();
   if(action==='next-page'||action==='previous-page'){page+=action==='next-page'?1:-1;await load();render(true);}
   if(action==='clear-choice'){delete (el.dataset.field!.startsWith('common.')?d().value.common:d().value.fields)[el.dataset.field!];root.querySelectorAll<HTMLInputElement>(`input[data-concrete-field="${el.dataset.field}"]`).forEach(x=>x.checked=false);autosave();}
   if(action==='reconcile-list'){await load();for(const row of workspace.inventories[c().id])if(row.conflict&&row.remote){row.expectedRevision=row.remote.revision;row.original=row.remote.label;row.conflict=false;const detail=workspace.details[row.id];if(detail){detail.baseRevision=row.remote.revision;detail.baseline=structuredClone(row.remote.details??empty());detail.baselinePrivate=[...(row.remote.privateFields??[])];detail.conflict=false;}delete row.pendingContext;delete row.remote;}await save();render();}
   if(action==='reconcile'){if(!server||d().pending||d().legacyPending)throw Error('Conecte-se e confira a confirmação pendente primeiro.');d().baseRevision=server.reference.reference_revision;d().baseline=server.details;d().baselinePrivate=server.privateFields;d().legacy=server.legacy;d().legacyBaseRevisions=Object.fromEntries((server.storyFragments??[]).map((i:any)=>[i.id,i.revision]));d().conflict=false;epoch=server.epoch;cacheReference({...server.reference,label:server.label},server.label,server.reference.reference_revision);await save();render();}
   if(action==='rename'){
    const detail=d(),label=(detail.nameDraft??detail.label).trim();if(!label)throw Error('Informe um nome, apelido ou descrição para esta referência.');
    await save();if(label===detail.label){status('A identificação não mudou.');return;}
    if(detail.pending||detail.pendingName||detail.legacyPending||detail.conflict)throw Error('Confira a confirmação pendente ou a versão atual antes de mudar a identificação.');
    const operationId=crypto.randomUUID();detail.pendingName={id:operationId,label};await save();
    const receipt=await o.api('natural_inventory_save',{profileId:o.profileId,operationId,expectedEpoch:epoch,bankId:concreteBank.bank_id,bankVersion:1,collectionId:c().id,rows:[{id:route.referenceId,label,expectedRevision:detail.baseRevision}]});
    if(receipt.status==='confirmed'){const saved=receipt.result.references?.find((row:any)=>row.referenceId===route.referenceId);if(!saved)throw Error('A confirmação não informou a identificação salva.');detail.baseRevision=saved.revision;detail.label=label;delete detail.nameDraft;delete detail.pendingName;epoch=receipt.result.epoch;removeSavedInventoryRows(new Set([route.referenceId!]));cacheReference({...workspace.references[route.referenceId!],id:route.referenceId!,label,reference_revision:saved.revision},label,saved.revision);}
    const message=receipt.status==='confirmed'?'Nome salvo.':'Nome guardado neste aparelho; aguardando sincronização.';await navigate({view:'detail',referenceId:route.returnReferenceId??route.referenceId,collectionId:route.collectionId},false,message);
   }
   if(action==='delete'&&await confirmRemoval('Excluir esta referência, seu histórico e os conteúdos que dependem dela?',el,controller.signal)){
    const receipt=await o.api('guided_reference_delete',{...scope(),operationId:crypto.randomUUID(),expectedEpoch:epoch});if(receipt.status!=='confirmed')throw Error('A exclusão aguarda sincronização. Não há confirmação de exclusão no servidor ainda.');forget(route.referenceId!);await navigate({view:'list',collectionId:c().id});
   }
   if(action==='previous'){await save();previousDispose=await mountPrevious(root,{...o,onExit:()=>void leave().catch(fail)});}
  }catch(e){fail(e);}finally{busy=false;reflectBusy();}
 },{signal:controller.signal});
 const refresh=async()=>{if(busy||disposed||previousDispose)return;busy=true;reflectBusy();const active=document.activeElement as HTMLInputElement|null,field=active?.dataset.concreteField,selection=active?.selectionStart,scroll=scroller.scrollTop;
  try{await load();await save();render();scroller.scrollTop=scroll;if(field){const input=root.querySelector<HTMLTextAreaElement>(`[data-concrete-field="${CSS.escape(field)}"]`);input?.focus({preventScroll:true});if(selection!==null&&selection!==undefined&&input?.tagName==='TEXTAREA')input.setSelectionRange(selection,selection);}}
  catch(e){fail(e);render();}finally{busy=false;reflectBusy();}
 };
 const online=()=>{void refresh();};
 window.addEventListener('online',online,{signal:controller.signal});
 for(const eventName of ['um-sync-complete','um-memory-invalidated'])window.addEventListener(eventName,event=>{if((event as CustomEvent).detail?.profileId===o.profileId)void refresh();},{signal:controller.signal});
 window.addEventListener('um-flush',()=>void save().catch(fail),{signal:controller.signal});
 window.addEventListener('popstate',event=>{if(disposed||previousDispose)return;if(event.state?.umConcrete===tag){stack.pop();void navigate(event.state.route,false).catch(fail);}else void leave().catch(fail);},{signal:controller.signal});
 try{await load();}catch(e){fail(e);}render();
 return()=>{disposed=true;controller.abort();previousDispose?.();};
}
