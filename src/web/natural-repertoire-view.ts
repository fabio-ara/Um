import {mountRepertoire as mountLegacyResponses} from './repertoire-view.ts';
import {mountStories} from './story-view.ts';
import {mountFicha} from './ficha-view.ts';
import {semanticField,semanticSections,isOrdinaryFragment} from '../repertoire-semantics.ts';
import {entryFields,earlierContextFields} from '../repertoire-entry-fields.ts';
import {guidedQuestion,choicesOf} from '../guided-bank.ts';
import {naturalViewBank as concreteBank,naturalCollection as concreteCollection,naturalFields,normalizeNaturalDetails as normalizeConcreteDetails,normalizeNaturalInventory as normalizeConcreteInventory,type NaturalDetails as ConcreteDetails,type NaturalField as ConcreteField,type NaturalValue,type NaturalRow} from '../natural-bank.ts';
import {escapeHtml as esc,confirmRemoval,type StudyApi} from './dom.ts';
import {renderUiIcon} from './icons.js';
import {memoryValue,memoryLabel} from './memory-display.ts';
import {profileBank} from '../profile-bank.ts';
import type {OfflineStore} from './offline.ts';
import {mountRepertoire as mountPrevious} from './concrete-repertoire-view.ts';

type Route={themeId?:string;view:'themes'|'inventory'|'list'|'detail'|'earlier'|'response';collectionId?:string;referenceId?:string;scrollTop?:number;page?:number;search?:string;focusReferenceId?:string;panel?:'edit'|'fields'|'privacy'|'history'|'organize'|'memory'|'preferences';fieldId?:string;itemId?:string;editName?:boolean;returnReferenceId?:string};
type Row={id:string;label:string;variant?:string;expectedRevision:number;original?:string;pending?:string;pendingLabel?:string;pendingContext?:{value:ConcreteDetails;privateFields:string[];legacyPrivacy?:Record<string,boolean>};conflict?:boolean;remote?:{label:string;revision:number;details?:ConcreteDetails;privateFields?:string[]}};
type LegacyValue=any;
type LegacyPending={id:string;itemId:string;itemRevision:number;value:LegacyValue};
type Detail={needsHydration?:boolean;entryKind?:string;sourceOnly?:boolean;newMemory?:string;primaryReferenceId?:string;collectionId:string;label:string;nameDraft?:string;pendingName?:{id:string;label:string};baseRevision:number;value:ConcreteDetails;baseline:ConcreteDetails;privateFields:string[];baselinePrivate:string[];pending?:{id:string;value:ConcreteDetails;privateFields:string[];legacyPrivacy?:Record<string,boolean>;label?:string;newMemory?:string;fragmentEdits?:Record<string,any>};conflict?:boolean;organizationHistory?:any[];legacy?:any[];legacyDrafts?:Record<string,LegacyValue>;legacyPending?:LegacyPending;legacyNeedsRefresh?:boolean;incomingRelations?:any[];history?:any[];fragments?:any[];originals?:any[];sourceReferences?:any[];readingLinks?:any[];ambiguousTargetIds?:string[];legacyPrivateDrafts?:Record<string,boolean>;legacyBaseRevisions?:Record<string,number>};
type Workspace={lastRoute?:Route;themeAnswers?:Record<string,boolean>;inlineReferenceId?:string;contextTargets?:string[];showEntryDetails?:boolean;hiddenReferenceIds?:string[];earlier?:any[];responses?:Record<string,{item:any;draft?:any;pending?:{id:string;value:any;state?:string;privateOnly?:boolean};conflict?:boolean;remote?:any;privateDraft?:boolean;history?:any[];readingLink?:any}>;route:Route;inventories:Record<string,Row[]>;details:Record<string,Detail>;references:Record<string,any>;needsReconciliation?:boolean;lastReferenceId?:string};
type Options={profileLabel?:string;privateStories?:boolean;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onBackChange?:(back:()=>void)=>void;initialRoute?:Route};
const workspaceKey='natural-workspace:1';
const empty=():ConcreteDetails=>({selected:[],fields:{},common:{}});
const icons:Record<string,string>={cozinha:'recipe',musica:'audio',livros:'book-open',filmes:'film',jogos:'game',ideias:'idea',atividades:'clipboard-list',lugares:'landmark',pessoas:'account',estudos:'book-text'};
const button=(text:string,action:string,extra='')=>`<button type="button" class="icon-button icon-button--labeled" aria-label="${esc(text)}" data-concrete="${action}" ${extra}><span>${esc(text)}</span></button>`;
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

async function mountDetails(root:HTMLElement,o:Options):Promise<()=>void>{
 const controller=new AbortController(),tag=crypto.randomUUID();const scroller=root.closest<HTMLElement>('.shell')??root;let disposed=false,busy=false,epoch=0,notice='',error='',page=0,search='',server:any=null,previousDispose:(()=>void)|undefined;
 const workspace:Workspace=(await o.store.record(workspaceKey) as Workspace|null)??{route:{view:'themes'},inventories:{},details:{},references:{}};
 workspace.lastRoute??=workspace.route.view!=='themes'?structuredClone(workspace.route):undefined;let route:Route=o.initialRoute??{view:'themes'};if(route.collectionId)workspace.inventories[route.collectionId]??=[{id:crypto.randomUUID(),label:'',expectedRevision:0}];page=route.page??0;search=route.search??'';history.replaceState({...history.state,umConcrete:tag,route},'');let refs:any[]=[],listUnavailable=false,total=0,hasNext=false,showSearch=false,chain:Promise<unknown>=Promise.resolve();const stack:Route[]=[];let focusAfterBusy:string|undefined;let showTypes=false;
 const scope=()=>({profileId:o.profileId,referenceId:route.referenceId!});
 const newRow=():Row=>({id:crypto.randomUUID(),label:'',expectedRevision:0});
 const save=()=>{workspace.route=route;if(route.view!=='themes')workspace.lastRoute=structuredClone(route);const snapshot=structuredClone(workspace);const next=chain.then(()=>o.store.putRecord(workspaceKey,snapshot));chain=next.catch(()=>{});return next;};
 const status=(text:string)=>{notice=text;const n=root.querySelector('[data-concrete-status]');if(n)n.textContent=text;};
 const fail=(e:unknown)=>{error=(e as Error)?.message??'Não foi possível guardar. Mantenha esta tela aberta e tente novamente.';const n=root.querySelector('[data-concrete-error]');if(n)n.textContent=error;};
 const autosave=(message='Rascunho guardado neste aparelho.')=>{void save().then(()=>status(message)).catch(()=>fail(Error('Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta e tente novamente.')));};
 const restoreReferenceFocus=()=>{if(!busy&&focusAfterBusy){root.querySelector<HTMLElement>(`[data-ref="${CSS.escape(focusAfterBusy)}"]`)?.focus({preventScroll:true});focusAfterBusy=undefined;}};
 const reflectBusy=()=>{root.setAttribute('aria-busy',String(busy));if(busy)root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)').forEach(el=>{el.dataset.busyDisabled='true';el.disabled=true;});else{root.querySelectorAll<HTMLButtonElement>('[data-busy-disabled]').forEach(el=>{el.disabled=false;delete el.dataset.busyDisabled;});restoreReferenceFocus();}};
 const d=()=>workspace.details[(route.referenceId??workspace.inlineReferenceId)!];
 const currentRow=()=>workspace.inventories[c().id].find(r=>r.id===route.itemId)??workspace.inventories[c().id].find(r=>!r.pending&&!r.expectedRevision);
 const displayValue=(item:any)=>memoryValue(item.provenance?.naturalVersion===1&&item.value?.role==='unspecified'?{...item,value:{...item.value,role:''}}:item);
 const c=()=>concreteCollection(route.collectionId!);
 const relationChildKeys=(field:ConcreteField)=>((d()?.value.fields[field.id] as NaturalRow[]|undefined)??[]).map(row=>`${field.id}:${row.id}`);
 const fieldIsPrivate=(field:ConcreteField)=>{const detail=d();if(!detail)return false;if(field.type!=='relation_list')return detail.privateFields.includes(field.id);const children=relationChildKeys(field);return detail.privateFields.includes(field.id)||children.length>0&&children.every(key=>detail.privateFields.includes(key));};
 const setFieldPrivacy=(field:ConcreteField,checked:boolean)=>{const detail=d();if(!detail)return;const children=new Set(relationChildKeys(field));detail.privateFields=detail.privateFields.filter(key=>key!==field.id&&!children.has(key));if(checked)detail.privateFields.push(field.id);};
 const legacyQuestion=(item:any):any=>guidedQuestion(item.provenance.questionId)??(item.provenance.questionOptions?.length?{type:Array.isArray(item.value)?'multi':'single',prompt:semanticField(item).label,options:item.provenance.questionOptions}:null);
 const legacyValue=(item:any)=>{const value=d()?.legacyDrafts?.[item.id]??item.value;return Array.isArray(value)?value.join('\n'):String(value??'');};
 const legacyEditor=(item:any)=>{
  const q=legacyQuestion(item);if(!q||!['single','multi'].includes(q.type))return `<label class="field">${esc(semanticField(item).label)}<textarea aria-label="${esc(semanticField(item).label)}" data-legacy="${esc(item.id)}" rows="4">${esc(String(legacyValue(item)))}</textarea></label>`;
  const value=d()?.legacyDrafts?.[item.id]??item.value,choices=q.type==='single'?[value]:choicesOf(value),custom=typeof value==='object'&&!Array.isArray(value)?value.custom:'';
  return `<fieldset><legend>${esc(semanticField(item).label)}</legend>${q.options?.map((opt:any)=>`<label class="option"><input type="${q.type==='single'?'radio':'checkbox'}" name="legacy-${esc(item.id)}" data-legacy-choice="${esc(item.id)}" value="${esc(opt.id)}" ${choices.includes(opt.id)?'checked':''}>${esc(opt.label)}</label>`).join('')}${q.allow_custom?`<label class="field">Outra resposta<textarea data-legacy-custom="${esc(item.id)}">${esc(custom??'')}</textarea></label>`:''}</fieldset>`;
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
   if(op?.state==='confirmed'||navigator.onLine){
    try{const receipt=await o.api('operation_get',{operationId:id});if(receipt?.status==='confirmed')confirmed.set(id!,receipt.result);else if(!op)absent.add(id!);}
    catch(e){if(!['OFFLINE','TRANSPORT'].includes((e as any).code)&&!((e as any).status>=500)&&!(e instanceof TypeError))throw e;}
   }
  }
  for(const rows of Object.values(workspace.inventories))for(const row of rows)if(row.pending&&(failed.has(row.pending)||absent.has(row.pending))){row.conflict=failed.has(row.pending);delete row.pending;delete row.pendingLabel;}
  for(const detail of Object.values(workspace.details)){
   if(detail.pending&&(failed.has(detail.pending.id)||absent.has(detail.pending.id))){detail.conflict=failed.has(detail.pending.id);delete detail.pending;}
   if(detail.pendingName&&(failed.has(detail.pendingName.id)||absent.has(detail.pendingName.id))){detail.conflict=failed.has(detail.pendingName.id);detail.nameDraft??=detail.pendingName.label;delete detail.pendingName;}
   if(detail.legacyPending&&(failed.has(detail.legacyPending.id)||absent.has(detail.legacyPending.id))){detail.conflict=failed.has(detail.legacyPending.id);detail.legacyDrafts??={};detail.legacyDrafts[detail.legacyPending.itemId]??=detail.legacyPending.value;detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[detail.legacyPending.itemId]??=detail.legacyPending.itemRevision;delete detail.legacyPending;}
  }
  for(const [collectionId,rows] of Object.entries(workspace.inventories))for(const row of rows)if(row.pending&&confirmed.has(row.pending)){
   const result=confirmed.get(row.pending).references?.find((r:any)=>r.referenceId===row.id);
   if(result){row.expectedRevision=result.revision;row.original=row.pendingLabel??workspace.references[row.id]?.label??row.label;confirmInlineContext(row,result.revision);delete row.pending;delete row.pendingLabel;savedInventoryIds.add(row.id);cacheReference({id:row.id,label:row.original,variant:row.variant,collection_id:collectionId,reference_revision:result.revision});if(workspace.references[row.id])workspace.references[row.id].pending=false;}
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pendingName&&confirmed.has(detail.pendingName.id)){
   const saved=confirmed.get(detail.pendingName.id).references.find((r:any)=>r.referenceId===ref);detail.baseRevision=saved.revision;detail.label=detail.pendingName.label;if(detail.nameDraft===detail.label)delete detail.nameDraft;delete detail.pendingName;savedInventoryIds.add(ref);if(workspace.references[ref]){workspace.references[ref]={...workspace.references[ref],label:detail.label,reference_revision:saved.revision,pending:false};}
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pending&&confirmed.has(detail.pending.id)){
   const result=confirmed.get(detail.pending.id);
   if(detail.pending.label!==undefined){detail.label=detail.pending.label;if(detail.nameDraft===detail.pending.label)delete detail.nameDraft;}
   if(detail.newMemory===detail.pending.newMemory)delete detail.newMemory;
   for(const [id,value]of Object.entries(detail.pending.fragmentEdits??{})){if(equal(detail.legacyDrafts?.[id],value)){delete detail.legacyDrafts![id];delete detail.legacyBaseRevisions?.[id];}else if(result.itemRevisions?.[id]){detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[id]=result.itemRevisions[id];}}
   detail.baseRevision=result.revision;detail.baseline=detail.pending.value;detail.baselinePrivate=detail.pending.privateFields;for(const [id,value] of Object.entries(detail.pending.legacyPrivacy??{}))if(detail.legacyPrivateDrafts?.[id]===value)delete detail.legacyPrivateDrafts[id];delete detail.pending;
   if(typeof result.epoch==='number')epoch=result.epoch;if(workspace.references[ref])workspace.references[ref]={...workspace.references[ref],label:detail.label,reference_revision:result.revision};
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
  if(confirmed.size&&(notice.includes('aguardando sincronização')||notice.startsWith('Sem conexão.')))notice='Alterações confirmadas.';
 }
 function forget(id:string){delete workspace.references[id];delete workspace.details[id];for(const key of Object.keys(workspace.inventories))workspace.inventories[key]=workspace.inventories[key].filter(r=>r.id!==id);}
 async function load(){
  // A failed request must never relabel the previous collection's results.
  // Clear before the epoch request too: it can fail before the list is fetched.
  if(route.view==='list'){refs=[];listUnavailable=true;}
  if(route.view==='detail')server=null;
  try{epoch=Number((await o.api('memory_epoch_get',{profileId:o.profileId})).epoch);}catch(e){if(!['OFFLINE','TRANSPORT'].includes((e as any).code)&&!((e as any).status>=500)&&!(e instanceof TypeError))throw e;epoch=Number(await o.store.record('memory-epoch')??0);}
  await reconcileReceipts();
  if(route.view==='response'&&workspace.responses?.[route.itemId!]?.item.semantic_state==='deleted')route=workspace.route={view:'earlier',themeId:route.themeId};
  if(route.view==='inventory'||route.view==='list')for(const row of workspace.inventories[route.collectionId!]??[])if(row.conflict){
   try{const current=await o.api('natural_reference_get',{profileId:o.profileId,referenceId:row.id});if(current.reference.deleted_at){forget(row.id);continue;}row.remote={label:current.label,revision:current.reference.reference_revision,details:current.details,privateFields:current.privateFields};}
   catch(e){if((e as any).status===404)row.remote={label:'',revision:0};else throw e;}
  }
  if(route.view==='list'){
   let result:any;
   try{result=await o.api('natural_reference_list',{profileId:o.profileId,themeId:c().theme_id,search,offset:page*20,limit:20});}
   catch(e){if(!navigator.onLine||(e as any).status>=500||e instanceof TypeError){result={items:[]};notice='Sem conexão. Mostrando os itens salvos neste aparelho.';}else throw e;}
   refs=(result.items as any[]).map(ref=>{cacheReference(ref);return canonicalRef(ref);});listUnavailable=false;total=result.total??refs.length;hasNext=result.nextOffset!==undefined?result.nextOffset!==null:refs.length===20;
   if(result.hasThemeAnswers!==undefined){workspace.themeAnswers??={};workspace.themeAnswers[c().theme_id]=result.hasThemeAnswers;}
   if(result.hiddenReferenceIds)workspace.hiddenReferenceIds=result.hiddenReferenceIds;
   for(const id of result.deletedReferenceIds??[])forget(id);
   if(page===0)for(const ref of Object.values(workspace.references))if(concreteCollection(ref.collection_id).theme_id===c().theme_id&&!workspace.hiddenReferenceIds?.includes(ref.id)&&!refs.some(r=>r.id===ref.id)&&(ref.pending||pendingLabel(ref.id)!==undefined||!navigator.onLine)&&String(ref.label??'').toLocaleLowerCase().includes(search.toLocaleLowerCase()))refs.push(canonicalRef(ref));
  }
  if(route.view==='detail'){
   workspace.lastReferenceId=route.referenceId;server=null;
   try{server=await o.api('natural_reference_get',scope());}catch(e){const offline=!navigator.onLine||(e as any).status>=500||(e as any).code==='TRANSPORT'||e instanceof TypeError;if(!(workspace.details[route.referenceId!]&&offline)&&!(workspace.references[route.referenceId!]?.pending&&[404,503].includes((e as any).status)))throw e;}
   await reconcileReceipts();
   if(!server&&!d()&&!workspace.references[route.referenceId!]?.pending)throw Error('Conecte-se para abrir este item pela primeira vez.');
   if(server?.reference.deleted_at){forget(route.referenceId!);route={view:'list',collectionId:route.collectionId};error='Este item foi excluído. O rascunho antigo foi retirado.';await load();return;}
   if(server?.reference.id!==undefined&&server.reference.id!==route.referenceId){
    const previous=workspace.details[route.referenceId!];
    // Keep old unsent work under its original source; it is recovered explicitly below.
    if(previous&&(previous.pending||previous.pendingName||previous.legacyPending||Boolean(previous.newMemory)||!equal(previous.value,previous.baseline)||previous.nameDraft!==undefined||Object.keys(previous.legacyDrafts??{}).length||!equal(previous.privateFields,previous.baselinePrivate)||Object.keys(previous.legacyPrivateDrafts??{}).length)){
     server=await o.api('natural_reference_get',{...scope(),sourceOnly:true});
    }else{route.referenceId=server.reference.id;workspace.lastReferenceId=route.referenceId;}
   }
   const ref=server?.reference??workspace.references[route.referenceId!];
   if(!d())workspace.details[route.referenceId!]={needsHydration:!server,collectionId:ref.collection_id,label:server?.label??ref.label,baseRevision:ref.reference_revision,value:structuredClone(server?.details??empty()),baseline:structuredClone(server?.details??empty()),privateFields:server?.privateFields??[],baselinePrivate:server?.privateFields??[]};
   else if(server){const detail=d(),inventoryPending=Object.values(workspace.inventories).flat().some(row=>row.id===route.referenceId&&row.pending),draft=!equal(detail.value,detail.baseline)||!equal(detail.privateFields,detail.baselinePrivate)||detail.nameDraft!==undefined||Boolean(Object.keys(detail.legacyDrafts??{}).length);if((detail.needsHydration||detail.baseRevision!==ref.reference_revision)&&!detail.pending&&!detail.pendingName&&!detail.legacyPending&&!inventoryPending){if(draft)detail.conflict=true;else{detail.value=structuredClone(server.details);detail.baseline=structuredClone(server.details);detail.privateFields=[...server.privateFields];detail.baselinePrivate=[...server.privateFields];detail.baseRevision=ref.reference_revision;detail.conflict=false;delete detail.needsHydration;}}if(!detail.pendingName)detail.label=server.label;epoch=server.epoch;}
   if(server){
    const detail=d();if(!detail.pending&&!equal(detail.privateFields,detail.baselinePrivate)){
     detail.legacyPrivateDrafts??={};for(const item of server.items??[]){const key=['identity.label','RGC-001'].includes(item.provenance?.questionId)?'identity.label':item.provenance?.questionId,field=item.provenance?.fieldId;const next=detail.privateFields.includes(key)||Boolean(field&&detail.privateFields.includes(field));const before=detail.baselinePrivate.includes(key)||Boolean(field&&detail.baselinePrivate.includes(field));if(next!==before)detail.legacyPrivateDrafts[item.id]=next;}
     detail.privateFields=[...server.privateFields];detail.baselinePrivate=[...server.privateFields];
    }
    d().organizationHistory=server.organizationHistory;d().entryKind=server.reference.entryKind;d().sourceOnly=server.sourceOnly;d().primaryReferenceId=server.reference.primaryReferenceId??server.reference.id;for(const [id,revision] of Object.entries(d().legacyBaseRevisions??{})){const current=(server.storyFragments??[]).find((i:any)=>i.id===id);if(d().legacyDrafts?.[id]!==undefined&&current?.revision!==revision&&!d().legacyPending)d().conflict=true;}d().legacy=server.legacy;d().fragments=server.storyFragments??server.legacy;d().originals=server.originals??server.items;d().sourceReferences=server.sourceReferences??[server.reference];d().readingLinks=server.readingLinks??[];d().ambiguousTargetIds=server.ambiguousTargetIds??[];delete d().legacyNeedsRefresh;d().incomingRelations=server.incomingRelations??[];d().history=server.history;cacheReference({...ref,label:server.label},server.label,ref.reference_revision);}route.collectionId=ref.collection_id;
  }
  if(route.view==='inventory'){let row=currentRow();if(!row){row=newRow();workspace.inventories[c().id].push(row);}route.itemId=row.id;await prepareInline(row.id);workspace.inlineReferenceId=row.id;}
  if(route.view==='earlier'){const result=await o.api('natural_earlier_list',{profileId:o.profileId,themeId:route.themeId,offset:page*20,limit:20});workspace.earlier=result.items;hasNext=result.nextOffset!==null;epoch=result.epoch;}
  if(route.view==='response'){workspace.responses??={};const result=await o.api('natural_earlier_get',{profileId:o.profileId,itemId:route.itemId});const known=workspace.responses[route.itemId!];if((known?.draft!==undefined||known?.privateDraft!==undefined)&&known.item.revision!==result.item.revision){known.conflict=true;known.remote=result.item;}else if(!known?.pending){workspace.responses[route.itemId!]={...known,item:result.item,history:result.history,readingLink:result.readingLink};}epoch=result.epoch;if(route.panel==='edit'&&workspace.responses[route.itemId!].draft===undefined)workspace.responses[route.itemId!].draft=structuredClone(result.item.value);}
 }
 async function navigate(next:Route,push=true,nextNotice=''){
  delete workspace.inlineReferenceId;
  route.scrollTop=scroller.scrollTop;route.page=page;route.search=search;if(route.view==='list'&&next.view==='detail')route.focusReferenceId=next.referenceId;
  await save();if(push){stack.push({...route});history.replaceState({...history.state,umConcrete:tag,route},'');history.pushState({umConcrete:tag,route:next},'');}route=next;error='';notice=nextNotice;page=next.page??0;search=next.search??'';
  if(route.view==='inventory'||route.view==='list')workspace.inventories[route.collectionId!]??=[newRow()];
  try{await load();}catch(e){fail(e);}
  await save();render(true);if(!push||route.focusReferenceId){scroller.scrollTop=route.scrollTop??0;focusAfterBusy=route.focusReferenceId;restoreReferenceFocus();}
 }
 async function leave(){await save();o.onExit();}
 const back=async()=>{if(previousDispose){previousDispose();previousDispose=undefined;render(true);o.onBackChange?.(back);return;}if(route.panel&&route.panel!=='edit'){if(route.returnReferenceId){await navigate({view:'detail',referenceId:route.returnReferenceId,collectionId:route.collectionId},false);return;}delete route.panel;if(route.view==='detail')delete route.itemId;delete route.fieldId;delete route.editName;await save();render(true);return;}if(o.initialRoute&&route.view===o.initialRoute.view||route.view==='themes')await leave();else if(route.view==='detail'||route.view==='inventory')await navigate(returnList(),false);else if(route.view==='response')await navigate({view:'earlier',themeId:route.themeId},false);else await navigate({view:'themes'},false);};
 o.onBackChange?.(back);
 function confirmInlineContext(row:Row,revision:number){
  const detail=workspace.details[row.id];if(!detail)return;detail.baseRevision=revision;if(row.pendingContext){detail.baseline=structuredClone(row.pendingContext.value);detail.baselinePrivate=[...row.pendingContext.privateFields];delete row.pendingContext;}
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
 function cardContext(ref:any){const collection=concreteCollection(ref.collection_id),fields=ref.contextFields??{},labels=collection.facets.flatMap(f=>{const value=fields[f.id];if(!value)return [];const text=Array.isArray(value)?value.map((v:any)=>typeof v==='string'?v:v.text??v.name??'').filter(Boolean).join('; '):String(value);return text?[text]:[];});return labels.length?`<span class="field-hint">${esc(labels.slice(0,2).join(' · '))}</span>`:'';}
 function contextSummary(id:string){const detail=workspace.details[id];return c().facets.map(field=>{const values=fragments().filter(i=>i.provenance?.fieldId===field.id);if(!values.length)return '';return `<p class="natural-context"><strong>${esc(entryFields(c().id).find(m=>m.sourceFieldId===field.id)?.label.replace(' (opcional)','')??field.label)}:</strong> ${esc([...new Set(values.map(displayValue))].join('; '))}</p>`;}).join('');}
 function contextComparison(value?:ConcreteDetails){return naturalFields(c().id).filter(f=>value?.fields[f.id]).map(f=>{const v=value!.fields[f.id];const show=(entry:any)=>typeof entry==='string'?entry:[entry.text,...(f.columns??[]).map(col=>entry[col.key]),entry.role?(f.role_labels?.[entry.role]??entry.role):''].filter(Boolean).join(' · ');return `<p><strong>${esc(f.label)}</strong>: ${esc(Array.isArray(v)?v.map(show).join('; '):v)}</p>`;}).join('');}
 function simpleField(field:ConcreteField,label:string,value:NaturalValue|undefined,placeholder='',multiline=field.type==='long_text'){
  const attr=`data-entry-field="${esc(field.id)}"`;
  if(field.type==='explicit_multi_choice')return `<fieldset><legend>${esc(label)}</legend>${(field.options??[]).map(opt=>{const id=typeof opt==='string'?opt:opt.id??opt.value!,name=typeof opt==='string'?opt:opt.label;return `<label class="option"><input type="checkbox" data-concrete-field="${esc(field.id)}" value="${esc(id)}" ${Array.isArray(value)&&value.includes(id as never)?'checked':''}>${esc(name)}</label>`;}).join('')}</fieldset>`;
  if(field.type==='relation_list'||field.type==='row_list'){
   const rows=Array.isArray(value)&&value.length?value as NaturalRow[]:[{} as NaturalRow];
   const columns=field.type==='row_list'?field.columns??[]:[{key:'text',label}];
   return rows.map((row,index)=>columns.map(col=>`<label class="field">${esc(columns.length>1?col.label:label)}${row.role&&row.role!=='unspecified'?` — ${esc(field.role_labels?.[row.role]??row.role)}`:''}<input ${attr} data-entry-index="${index}" data-entry-column="${esc(col.key)}" maxlength="20000" value="${esc(row[col.key]??'')}" placeholder="${esc(placeholder)}"></label>`).join('')+(row.context?`<p class="field-hint">${esc(row.context)}</p>`:'')).join('');
  }
  if(field.type==='ordered_name_list'){
   const values=Array.isArray(value)&&value.length?value:[''];
   return values.map((v,index)=>`<label class="field">${esc(label)}<textarea aria-label="${esc(label)}" ${attr} data-entry-index="${index}" rows="4" maxlength="20000">${esc(v as string)}</textarea></label>`).join('');
  }
  return `<label class="field">${esc(label)}${multiline?`<textarea aria-label="${esc(label)}" ${attr} rows="5" maxlength="20000" placeholder="${esc(placeholder)}">${esc(value??'')}</textarea>`:`<input ${attr} maxlength="20000" value="${esc(value??'')}" placeholder="${esc(placeholder)}">`}</label>`;
 }
 function entryForm(adding=false){
  const detail=d(),row=adding?currentRow():null,basic=entryFields(c().id,adding?currentRow()?.variant:workspace.references[route.referenceId!]?.variant).filter(meta=>adding||meta.purpose!=='context'||detail.value.fields[meta.sourceFieldId]!==undefined||detail.baseline.fields[meta.sourceFieldId]!==undefined||!extraPieces().some(i=>isOrdinaryFragment(i)&&i.semantic_state==='answered'&&i.guided_active!==false&&earlierContextFields[meta.sourceFieldId]?.includes(i.provenance?.fieldId)));
  return basic.filter(meta=>adding||meta.purpose!=='story'||!ordinaryPieces().length).map(meta=>meta.purpose==='identity'?`<label class="field">${esc(meta.label)}<input ${adding?`data-row="${esc(row!.id)}"`:'data-name'} maxlength="20000" value="${esc(adding?row!.label:detail.nameDraft??detail.label)}" placeholder="${esc(c().recipeId==='comida'?'Ex.: Espaguete ao molho sugo':'')}"></label>`:simpleField(naturalFields(c().id).find(f=>f.id===meta.sourceFieldId)!,meta.label,detail.value.fields[meta.sourceFieldId],c().recipeId==='comida'&&meta.purpose==='context'?'Ex.: Italiana':'',meta.multiline)).join('');
 }
 function inventoryRowsHtml(){return (c().variants?`<label class="field">Tipo<select data-entry-variant>${Object.entries(c().variants!).map(([id,v])=>`<option value="${esc(id)}" ${currentRow()?.variant===id?'selected':''}>${esc(v.label)}</option>`).join('')}</select></label>`:'')+entryForm(true);}

 const fragments=()=>d()?.fragments??d()?.legacy??[];
 const fragmentLabel=(item:any)=>semanticField(item).label;
 const ordinaryPieces=()=>fragments().filter(isOrdinaryFragment);
 const stateLabel=(state:string)=>({refused:'Você preferiu não responder.',skipped:'Você deixou esta pergunta para depois.',dont_know:'Você informou que não sabe.',dont_remember:'Você informou que não lembra.',draft:'Rascunho ainda não confirmado.',deleted:'Resposta retirada.'} as Record<string,string>)[state]??'';
 const grouped=(parts:{item:any;html:string}[],heading=2)=>semanticSections.map(([section,title])=>{const group=parts.filter(p=>semanticField(p.item).section===section).sort((a,b)=>semanticField(a.item).order-semanticField(b.item).order);return group.length?`<section class="natural-semantic-section"><h${heading}>${esc(title)}</h${heading}>${group.map(p=>p.html).join('')}</section>`:'';}).join('');
 const savedStory=(items:any[])=>grouped(items.filter((item,index)=>items.findIndex(other=>semanticField(other).key===semanticField(item).key&&displayValue(other)===displayValue(item))===index).map(i=>({item:i,html:`<article class="natural-story-piece"><strong>${esc(fragmentLabel(i))}</strong><p class="natural-story">${esc(displayValue(i))}</p></article>`})),3);
 function semanticEditors(scope='item'){
  const detail=d(),basicContext=new Set(entryFields(c().id).filter(f=>f.purpose==='context').map(f=>f.sourceFieldId));
  const fields=scope==='item'?naturalFields(c().id).filter(f=>(detail.value.fields[f.id]||detail.baseline.fields[f.id])&&!basicContext.has(f.id)&&(f.id!==c().initial_detail.id||ordinaryPieces().length>0)).map(f=>({item:{provenance:{fieldId:f.id}},html:simpleField(f,semanticField({provenance:{fieldId:f.id}}).label,detail.value.fields[f.id])})):[];
  const earlier=extraPieces().filter(i=>semanticField(i).scope===scope&&(!i.readingCovered||detail.legacyDrafts?.[i.id]!==undefined)&&!(['identity.label','RGC-001'].includes(i.provenance?.questionId)&&i.guided_reference_id===(detail.primaryReferenceId??route.referenceId))).map(item=>({item,html:extraEditor(item)}));
  const movedDrafts=scope==='item'?extraPieces().filter(i=>semanticField(i).scope!=='item'&&detail.legacyDrafts?.[i.id]!==undefined).map(item=>({item,html:extraEditor(item)})):[];
  return grouped([...fields,...earlier,...movedDrafts]);
 }
 const draftExists=()=>{const detail=d();return detail&&(!equal(detail.value,detail.baseline)||detail.nameDraft!==undefined||!equal(detail.privateFields,detail.baselinePrivate)||Boolean(Object.keys(detail.legacyPrivateDrafts??{}).length)||Boolean(Object.keys(detail.legacyDrafts??{}).length)||Boolean(detail.newMemory));};
 function conflictHtml(){return d()?.conflict?`<aside class="notice"><h2>Há uma alteração em outro aparelho</h2><p>Seu rascunho foi guardado.</p><h3>Versão mais recente</h3>${savedStory(server?.storyFragments??[])}<h3>Seu rascunho</h3>${contextComparison(d().value)}${Object.values(d().legacyDrafts??{}).map(v=>`<p class="natural-story">${esc(typeof v==='string'?v:JSON.stringify(v))}</p>`).join('')}${button('Conferi; continuar minha edição','reconcile')}</aside>`:'';}
 const organizeHtml=()=>`<h2>Este relato é sobre um item que você já guardou?</h2><p>Escolha somente se for o mesmo item. O texto continuará inteiro e com a mesma privacidade.</p><div class="natural-saved-list">${refs.filter(r=>r.id!==route.referenceId).map(r=>button(r.label,'associate',`data-ref="${esc(r.id)}"`)).join('')}</div>${button('Manter separado','keep-separate')}`;
 const extraPieces=()=>fragments().filter(i=>i.guided_reference_id!==(d().primaryReferenceId??route.referenceId)||i.provenance?.naturalVersion!==1||i.provenance?.entryMemory);
 function extraEditor(item:any){
  if(item.value&&typeof item.value==='object'&&(typeof item.value.name==='string'||Array.isArray(item.value)&&item.value.every((v:any)=>typeof v?.name==='string'))){
   const value=d().legacyDrafts?.[item.id]??item.value,values=Array.isArray(value)?value:[value];return values.map((v:any,index:number)=>`<fieldset><legend>Relato anterior</legend><label class="field">Nome<input data-fragment-object="${esc(item.id)}" data-fragment-index="${index}" data-fragment-key="name" value="${esc(v.name)}"></label><label class="field">O que você contou<textarea aria-label="O que você contou" data-fragment-object="${esc(item.id)}" data-fragment-index="${index}" data-fragment-key="description" rows="4">${esc(v.description??'')}</textarea></label></fieldset>`).join('');
  }
  if(!item.guided_reference_id&&!/^QFP-(0[0-9]|1[0-3])$/.test(item.question_key)&&!item.question_key.startsWith('reference:'))return `<p class="natural-story">${esc(displayValue(item))}</p><p>Este texto pode ser alterado na atividade em que foi registrado.</p>`;

  if(item.provenance?.naturalVersion===1&&item.provenance.rowId){const value=d().legacyDrafts?.[item.id]??item.value;return `<label class="field">${esc(fragmentLabel(item))}<input data-fragment-text="${esc(item.id)}" value="${esc(value.text??'')}" maxlength="20000"></label>`;}
  return legacyEditor(item);
 }
 function detailHtml(){
  if(!route.panel)route.panel='edit';
  const detail=d(),pieces=fragments(),title=`<h1 tabindex="-1">${esc(detail.entryKind==='earlier'?'Relato anterior':detail.pendingName?.label??detail.label)}</h1>`;
  if(route.panel==='history')return title+`<h2>Histórico</h2><h3>Como você registrou</h3>${(detail.originals??[]).map(i=>`<article><p><strong>${esc(i.provenance?.questionPrompt??fragmentLabel(i))}</strong></p><p class="natural-story">${esc(i.semantic_state==='answered'?displayValue(i):stateLabel(i.semantic_state))}</p>${i.guided_active===false&&i.semantic_state==='answered'?'<p class="field-hint">Resposta anterior, fora de uso.</p>':''}</article>`).join('')}<h3>Alterações anteriores</h3>${detail.history?.length?detail.history.map(h=>`<article><p class="field-hint">${esc(new Date(h.recorded_at).toLocaleDateString('pt-BR'))}</p><p class="natural-story">${esc(h.state==='answered'?displayValue(h):stateLabel(h.state))}</p></article>`).join(''):'<p>Nenhuma alteração anterior.</p>'}${detail.organizationHistory?.length?`<h3>Organização dos relatos</h3>${detail.organizationHistory.map(move=>`<p>${esc(new Date(move.recorded_at).toLocaleDateString('pt-BR'))}: ${move.reason==='semantic-theme-v2'?'Resposta organizada no tema a que pertence.':move.reason==='separate'?'Relato separado.':'Relatos reunidos no mesmo item.'} A autorização de uso não mudou.</p>`).join('')}`:''}${button('Organizar este relato','organize')}${(detail.sourceReferences??[]).filter(r=>r.id!==route.referenceId).map(r=>button('Mostrar este relato separado','separate',`data-ref="${esc(r.id)}"`)).join('')}`;
  if(route.panel==='privacy')return title+`<h2>Privacidade</h2><p>Salvar não envia nada ao ChatGPT. Você escolhe o que autoriza em cada preparação.</p>${(detail.originals??[]).filter(i=>i.semantic_state!=='deleted').map(i=>`<article><p class="natural-story">${esc(i.semantic_state==='answered'?displayValue(i):stateLabel(i.semantic_state))}</p><label class="option"><input type="checkbox" data-legacy-private="${esc(i.id)}" ${(detail.legacyPrivateDrafts?.[i.id]??i.private_only)?'checked':''}>Manter somente para mim</label></article>`).join('')}<details><summary>Excluir item</summary><p>A exclusão retira este item, seus relatos e os conteúdos que dependem deles.</p>${button('Excluir este item','delete')}</details>`;
  if(route.panel==='preferences')return title+`<h2>Preferências de estudo</h2><p>Estas escolhas não autorizam o envio dos seus relatos.</p>`+semanticEditors('preference');
  if(route.panel==='organize')return title+organizeHtml();
  if(route.panel==='memory')return title+conflictHtml()+`<label class="field">Que lembrança você quer acrescentar?<textarea aria-label="Que lembrança você quer acrescentar?" data-new-memory rows="7" maxlength="20000">${esc(detail.newMemory??'')}</textarea></label>`;
  if(route.panel==='edit'||route.panel==='fields')return conflictHtml()+(detail.entryKind==='earlier'?`<label class="field">O que você contou<textarea aria-label="O que você contou" data-name rows="6" maxlength="20000">${esc(detail.nameDraft??detail.label)}</textarea></label>`:entryForm())+semanticEditors()+incomingRelationsHtml()+`<div class="toolbar">${button('Acrescentar outra lembrança','add-memory')}${o.privateStories!==false?button('Lembranças ligadas a esta referência','reference-stories'):''}${button('Privacidade','privacy')}${button('Histórico','history')}</div>`;
  const contextIds=new Set(c().facets.map(f=>f.id)),stories=pieces.filter(i=>isOrdinaryFragment(i)&&!contextIds.has(i.provenance?.fieldId)),pending=detail.pending||detail.pendingName||detail.legacyPending;
  return title+contextSummary(route.referenceId!)+`<h2>O que você contou</h2>${stories.length?savedStory(stories):'<p>Você guardou o nome. Pode acrescentar uma lembrança quando desejar.</p>'}${pending?'<p role="status">Sua alteração está guardada neste aparelho e aguarda sincronização.</p>':draftExists()?'<p>Há um rascunho guardado neste aparelho.</p>':''}<div class="toolbar">${button('Editar','edit-main')}${button('Acrescentar lembrança','add-memory')}</div><details class="natural-secondary-actions"><summary>Mais opções</summary>${button('Privacidade','privacy')}${button('Histórico','history')}${pieces.some(i=>semanticField(i).scope==='preference')?button('Preferências de estudo','preferences'):''}</details>`;
 }

 function incomingRelationsHtml(){const relations=d()?.incomingRelations??[];if(!relations.length)return '';return `<section class="natural-related"><h2>Também aparece em</h2>${relations.map((r:any)=>button(r.label,'open',`data-ref="${esc(r.referenceId)}"`)).join('')}</section>`;}
 function responseHtml(){
  if(!route.panel)route.panel='edit';
  const entry=workspace.responses?.[route.itemId!];if(!entry)return '<h1>Relato indisponível</h1>';
  const item=entry.item;const title=`<h1 tabindex="-1">${esc(memoryLabel(item))}</h1>`;
  if(route.panel==='organize')return title+organizeHtml();
  if(route.panel==='privacy')return title+`<h2>Privacidade</h2><p>Salvar não envia nada ao ChatGPT. Você escolhe o que autoriza em cada preparação.</p><label class="option"><input type="checkbox" data-response-private ${(entry.privateDraft??item.private_only)?'checked':''}>Manter este relato somente para mim</label>${item.semantic?.scope==='theme'?`<details><summary>Excluir resposta</summary><p>Retira esta resposta sobre o tema e os conteúdos que dependem dela. Os itens do repertório continuam guardados.</p>${button('Excluir esta resposta','delete-response')}</details>`:''}`;
  if(route.panel==='history')return title+`<h2>Como você registrou</h2><p class="natural-story">${esc(item.semantic_state==='answered'?memoryValue(item):stateLabel(item.semantic_state))}</p><h3>Alterações anteriores</h3>${entry.history?.length?entry.history.map(h=>`<p class="natural-story">${esc(h.state==='answered'?displayValue(h):stateLabel(h.state))}</p>`).join(''):'<p>Nenhuma alteração anterior.</p>'}${item.semantic_state==='answered'&&item.semantic?.scope!=='theme'?button('Organizar relato','organize'):''}`;
  const q:any=item.semantic?.scope==='theme'?guidedQuestion(item.provenance.questionId):profileBank.questions.find(q=>q.id===item.question_key),value=entry.draft??item.value;
  let editor='';
  if(route.panel==='edit'){
   if(q?.type==='text'||typeof value==='string'&&!['single','multi'].includes(q?.type)||value===null)editor=`<label class="field">Seu relato<textarea aria-label="Seu relato" data-response-text rows="6">${esc(typeof value==='string'?value:'')}</textarea></label>`;
   else if(['multiple','multi','single'].includes(q?.type))editor=`<fieldset><legend>${esc(q.prompt)}</legend>${(q as any).options.map((v:any)=>`<label class="option"><input type="${q.type==='single'?'radio':'checkbox'}" name="response-choice" data-response-choice value="${esc(v.id)}" ${(q.type==='single'?value===v.id:choicesOf(value).includes(v.id))?'checked':''}>${esc(v.label)}</label>`).join('')}${q.allow_custom?`<label class="field">Outra resposta<textarea data-response-custom>${esc(value?.custom??'')}</textarea></label>`:''}</fieldset>`;
   else if(Array.isArray(value)&&value.every(v=>v&&typeof v==='object'&&'name'in v))editor=value.map((v,i)=>`<fieldset><legend>Item ${i+1}</legend><label class="field">Nome<input data-response-index="${i}" data-response-key="name" value="${esc(v.name)}"></label><label class="field">O que você contou<textarea data-response-index="${i}" data-response-key="description">${esc(v.description??'')}</textarea></label></fieldset>`).join('');
   else if(value&&typeof value==='object'&&typeof value.name==='string')editor=`<label class="field">Nome<input data-response-key="name" value="${esc(value.name)}"></label><label class="field">O que você contou<textarea data-response-key="description">${esc(value.description??'')}</textarea></label>`;
   else editor='<p>Esta resposta foi registrada em uma preparação. A leitura está preservada; sua alteração segue o controle da preparação.</p>';
  }
  return `<h1 tabindex="-1">${esc(memoryLabel(item))}</h1>${entry.conflict?`<aside><p role="alert">A resposta mudou em outro aparelho. Seu rascunho permanece guardado.</p><h2>Versão mais recente</h2><p class="natural-story">${esc(entry.remote?memoryValue(entry.remote):'Conecte-se para conferir.')}</p>${button('Conferi; continuar minha edição','reconcile-response')}</aside>`:''}${editor||`<p class="natural-story">${esc(item.semantic_state==='answered'?memoryValue(item):stateLabel(item.semantic_state))}</p>${item.semantic?.scope==='theme'&&item.guided_active!==false||/^QFP-(0[0-9]|1[0-3])$/.test(item.question_key)||item.question_key.startsWith('reference:')?button('Editar','edit-response'):''}`}${entry.pending?'<p>Aguardando sincronização.</p>':entry.draft!==undefined||entry.privateDraft!==undefined?'<p>Há um rascunho guardado neste aparelho.</p>':''}${route.panel?'':`<div class="natural-secondary-actions">${button('Privacidade','privacy')}${button('Histórico','history')}</div>`}`;
 }
 function render(focus=false){
  if(disposed)return;let body='',actions='';
  if(route.view==='themes'){
   body=`<div class="section-title"><h1 tabindex="-1">Meu repertório</h1><div class="toolbar">${o.privateStories!==false?button('Guardar uma lembrança','story-new'):''}${workspace.lastRoute?button('Retomar último ponto','resume-last'):''}${o.privateStories!==false?button('Buscar lembranças','stories'):''}</div></div><div class="guided-themes">${concreteBank.themes.map(t=>`<button type="button" class="guided-theme" data-concrete="theme" data-theme="${esc(t.id)}">${renderUiIcon(icons[t.id])}<span>${esc(t.label)}</span></button>`).join('')}${button('Outras coisas','theme')}</div><div class="natural-secondary-actions">${button('Outros relatos salvos','earlier')}${button('Recuperar rascunhos anteriores','previous')}</div>`;
   actions=button('Voltar ao estudo','exit');
  }
  if(route.view==='list'){
   const heading=concreteBank.themes.find(t=>t.id===c().theme_id)?.label??'Outras coisas',drafts=workspace.inventories[c().id].filter(r=>r.label.trim()&&!r.pending&&!refs.some(ref=>ref.id===r.id));
   body=`<h1 tabindex="-1">${esc(heading)}</h1><div class="natural-list-actions">${button('Adicionar','inventory')}${button('Outros tipos','show-types')}${showTypes?concreteBank.collections.filter(x=>x.theme_id===c().theme_id&&x.id!==c().id).map(t=>button(t.label,'add-type',`data-collection="${esc(t.id)}"`)).join(''):''}${total>6||search||showSearch?`<label class="field">Buscar<input data-search type="search" value="${esc(search)}"></label>`:''}</div>${drafts.length?`<details><summary>Rascunhos neste aparelho (${drafts.length})</summary>${drafts.map(row=>button('Continuar: '+row.label,'resume-draft',`data-item="${esc(row.id)}"`)).join('')}</details>`:''}<div class="natural-saved-list">${refs.map(r=>`<button type="button" data-concrete="open" data-ref="${esc(r.id)}" class="natural-saved-card" aria-label="${esc(r.label)}" ${r.preview||r.hasSavedStory?`aria-describedby="preview-${esc(r.id)}"`:r.pending?'aria-description="Aguardando sincronização"':''}><strong>${esc(r.label||r.preview||'Lembrança')}</strong>${cardContext(r)}${r.preview||r.hasSavedStory?`<span id="preview-${esc(r.id)}">${esc(r.preview||'Relato salvo')}</span>`:''}${r.pending?'<small>Aguardando sincronização</small>':''}</button>`).join('')||(listUnavailable?'<p>Não foi possível abrir a lista. Tente novamente quando conectar.</p>':search?'<p>Nenhum item encontrado nesta busca.</p>':'<p>Nenhum item salvo neste tema.</p>')}</div>${page||hasNext?`<div class="toolbar">${button('Anteriores','previous-page',page?'':'disabled')}<span>Página ${page+1}</span>${button('Próximos','next-page',hasNext?'':'disabled')}</div>`:''}`;
   body+=workspace.themeAnswers?.[c().theme_id]?`<div class="natural-secondary-actions">${button('Minha relação com este tema','theme-answers')}</div>`:'';
   actions=button('Voltar aos temas','back');
  }
  if(route.view==='inventory'){
   const row=currentRow();if(row&&!row.variant&&c().variants)row.variant=Object.keys(c().variants!)[0];body=`<h1 tabindex="-1">Adicionar</h1><div class="concrete-rows">${row&&d()?inventoryRowsHtml():'<p>O cadastro não está disponível. Volte à lista e tente novamente.</p>'}</div>${row?.conflict?`<aside class="notice"><p>O item mudou em outro aparelho. Seu rascunho foi guardado.</p><p>Salvo: ${esc(row.remote?.label??'Ainda não salvo')}<br>Seu rascunho: ${esc(row.label)}</p>${contextComparison(row.remote?.details)}${button('Conferi; continuar minha edição','reconcile-list')}</aside>`:''}`;
   actions=button('Voltar à lista','back')+button('Salvar','continue',row?'':'disabled');
  }
  if(route.view==='detail'){
   body=d()?detailHtml():'<h1 tabindex="-1">Item indisponível</h1><p>Conecte-se para abrir este item pela primeira vez.</p>';
   actions=button(route.panel&&route.panel!=='edit'?'Voltar à edição':'Voltar à lista','back');
   if(['edit','fields','memory','preferences'].includes(route.panel??''))actions+=button('Salvar','continue');
   if(route.panel==='privacy')actions+=button('Salvar privacidade','continue');
  }
  if(route.view==='earlier'){body=`<h1 tabindex="-1">${route.themeId?'Minha relação com '+(concreteBank.themes.find(t=>t.id===route.themeId)?.label??'este tema'):'Outros relatos salvos'}</h1><div class="natural-saved-list">${(workspace.earlier??[]).map(i=>`<button type="button" class="natural-saved-card" data-concrete="open-response" data-item="${esc(i.id)}"><strong>${esc(i.semantic?.scope==='theme'?semanticField(i).label:memoryLabel(i))}</strong><span>${esc(i.semantic_state==='answered'?memoryValue(i).slice(0,160):stateLabel(i.semantic_state))}</span></button>`).join('')||'<p>Nenhum outro relato salvo.</p>'}</div>${page||hasNext?`<div class="toolbar">${button('Anteriores','previous-page',page?'':'disabled')}${button('Próximos','next-page',hasNext?'':'disabled')}</div>`:''}`;actions=button('Voltar aos temas','back');}
  if(route.view==='response'){body=responseHtml();actions=button(route.panel&&route.panel!=='edit'?'Voltar à edição':'Voltar à lista','back')+(route.panel==='edit'?button('Salvar','save-response'):route.panel==='privacy'?button('Salvar privacidade','save-response'):'');}
  root.innerHTML=`<section class="guided-repertoire concrete-repertoire natural-reading">${body}<p data-concrete-error role="alert">${esc(error)}</p><p data-concrete-status role="status">${esc(notice)}</p><div class="concrete-actions">${actions}</div></section>`;
  reflectBusy();if(focus){root.querySelector<HTMLElement>('h1')?.focus();scroller.scrollTop=0;}
 }

 async function continueInventory(){
  if(navigator.onLine&&workspace.inventories[c().id].some(r=>r.pending))await load();
  const rows=workspace.inventories[c().id],current=currentRow();if(!current)throw Error('Abra um cadastro.');const currentDetails=workspace.details[current.id];if(!current.label.trim()&&!Object.values(currentDetails?.value.fields??{}).some(v=>typeof v==='string'?v.trim():v.length))throw Error('Escreva um nome ou uma frase.');const filled=normalizeConcreteInventory([{...current,details:currentDetails?.value}]),changes=filled.filter(r=>{const row=rows.find(x=>x.id===r.id)!;const detail=workspace.details[r.id];return !row.pending&&(row.original!==r.label||detail&&(!equal(normalizeConcreteDetails(c().id,detail.value),detail.baseline)||!equal(detail.privateFields,detail.baselinePrivate)));});
  await save();
  if(current.conflict||workspace.details[current.id]?.conflict)throw Error('Confira a lista atual antes de confirmar seu rascunho.');
  if(changes.length){
   const operationId=crypto.randomUUID(),payload={operationId,profileId:o.profileId,expectedEpoch:epoch,bankId:concreteBank.bank_id,bankVersion:1,collectionId:c().id,rows:changes.map(r=>{const detail=workspace.details[r.id];return {id:r.id,label:r.label,variant:rows.find(x=>x.id===r.id)?.variant,expectedRevision:rows.find(x=>x.id===r.id)!.expectedRevision,...(detail?{details:normalizeConcreteDetails(c().id,detail.value),privateFields:detail.privateFields}:{})};})};
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;row.pending=operationId;row.pendingLabel=change.label;const input=payload.rows.find(r=>r.id===row.id)!;if(input.details)row.pendingContext={value:structuredClone(input.details),privateFields:[...input.privateFields!]};}
   await save();
   let receipt:any;try{receipt=await o.api('natural_inventory_save',payload);}catch(e){if((e as any).status===409){for(const row of rows.filter(row=>row.pending===operationId)){delete row.pending;delete row.pendingLabel;row.conflict=true;}await load();await save();render();}throw e;}
   const confirmed=receipt.status==='confirmed';
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;const saved=confirmed?receipt.result.references?.find((r:any)=>r.referenceId===row.id):undefined;if(confirmed&&!saved)throw Error('A confirmação não informou todos os nomes salvos.');row.original=change.label;row.expectedRevision=saved?.revision??row.expectedRevision+1;if(confirmed)confirmInlineContext(row,row.expectedRevision);row.pending=confirmed?undefined:operationId;workspace.references[row.id]={id:row.id,label:change.label,variant:row.variant,collection_id:c().id,reference_revision:row.expectedRevision,pending:!confirmed};}
   if(confirmed)removeSavedInventoryRows(new Set(changes.map(change=>change.id)));
   notice=receipt.status==='confirmed'?'Salvo.':'Guardado neste aparelho; aguardando sincronização.';
  }else notice=rows.some(r=>r.pending)?'Sua lista aguarda sincronização. Você pode continuar.':'';
  if(!changes.length&&route.view==='list'){await navigate({view:'themes'});return;}
  await navigate({view:'list',collectionId:c().id},true,notice);
 }
 const returnList=()=>({...stack.findLast(r=>r.view==='list'&&r.collectionId===route.collectionId),view:'list' as const,collectionId:route.collectionId});
 async function continueDetail(){
  const inventoryPending=()=>Object.values(workspace.inventories).flat().some(row=>row.id===route.referenceId&&row.pending);
  if(navigator.onLine&&(d()?.pending||d()?.pendingName||d()?.legacyPending||inventoryPending()))await load();
  const detail=d();if(!detail)throw Error('Abra o item novamente.');await save();
  if(detail.pending||detail.pendingName||detail.legacyPending||inventoryPending())throw Error('Sua alteração anterior aguarda sincronização. O rascunho continua guardado.');
  if(detail.conflict)throw Error('Confira a versão atual antes de salvar. Seu rascunho continua guardado.');
  const privacyOnly=route.panel==='privacy',memoryOnly=route.panel==='memory',value=normalizeConcreteDetails(c().id,memoryOnly||privacyOnly?detail.baseline:detail.value),label=memoryOnly||privacyOnly?detail.label:detail.nameDraft??detail.label;
  if(!label.trim()&&!Object.values(value.fields).some(v=>typeof v==='string'?v.trim():v.length))throw Error('Escreva um nome ou uma frase.');
  const edits=privacyOnly||memoryOnly?[]:Object.entries(detail.legacyDrafts??{}).map(([itemId,draft])=>{const old=fragments().find(i=>i.id===itemId);if(!old)throw Error('Abra o item novamente para conferir um relato anterior.');return {itemId,itemRevision:detail.legacyBaseRevisions?.[itemId]??old.revision,value:Array.isArray(old.value)&&typeof draft==='string'?draft.split('\n'):draft};});
  const privacy=Object.entries(detail.legacyPrivateDrafts??{}).map(([itemId,privateOnly])=>{const item=detail.originals?.find(i=>i.id===itemId);if(!item)throw Error('Abra o item novamente para conferir a privacidade.');return {itemId,itemRevision:item.revision,privateOnly};});
  const operationId=crypto.randomUUID(),newMemory=memoryOnly?detail.newMemory:undefined;
  if(memoryOnly&&!newMemory?.trim())throw Error('Escreva a lembrança antes de salvar.');
  const payload=privacyOnly?{...scope(),operationId,expectedEpoch:epoch,expectedRevision:detail.baseRevision,items:privacy}:{...scope(),operationId,expectedEpoch:epoch,expectedRevision:detail.baseRevision,bankId:concreteBank.bank_id,bankVersion:1,collectionId:c().id,sourceOnly:detail.sourceOnly??false,label,details:value,detailsMode:'patch',fragmentEdits:edits,...(newMemory?{newMemory}:{})};
  detail.pending={id:operationId,value,privateFields:[...detail.privateFields],label,...(privacyOnly?{legacyPrivacy:{...detail.legacyPrivateDrafts}}:{fragmentEdits:Object.fromEntries(edits.map(e=>[e.itemId,detail.legacyDrafts![e.itemId]]))}),newMemory};await save();
  let receipt:any;try{receipt=await o.api(privacyOnly?'natural_entry_privacy':'natural_entry_save',payload);}catch(e){if((e as any).status===409){delete detail.pending;detail.conflict=true;await load();await save();render();}throw e;}
  if(receipt.status==='confirmed'){
   detail.baseRevision=receipt.result.revision;detail.baseline=value;detail.label=label;if(detail.nameDraft===label)delete detail.nameDraft;
   if(privacyOnly){for(const [id,value]of Object.entries(detail.pending?.legacyPrivacy??{}))if(detail.legacyPrivateDrafts?.[id]===value)delete detail.legacyPrivateDrafts[id];}else for(const e of edits){if(equal(detail.legacyDrafts?.[e.itemId],detail.pending?.fragmentEdits?.[e.itemId])){delete detail.legacyDrafts?.[e.itemId];delete detail.legacyBaseRevisions?.[e.itemId];}else if(receipt.result.itemRevisions?.[e.itemId]){detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[e.itemId]=receipt.result.itemRevisions[e.itemId];}}
   if(memoryOnly&&detail.newMemory===newMemory)delete detail.newMemory;delete detail.pending;epoch=receipt.result.epoch;notice='Salvo.';
  }else notice='Guardado neste aparelho; aguardando sincronização.';
  await navigate({view:'detail',collectionId:route.collectionId,referenceId:route.referenceId,panel:'edit'},false,notice);
 }
 root.addEventListener('input',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.hasAttribute('data-entry-variant')){currentRow()!.variant=el.value;autosave();render();return;}
  if(el.hasAttribute('data-response-text')){workspace.responses![route.itemId!].draft=el.value;autosave();}
  if(el.hasAttribute('data-response-key')){const response=workspace.responses![route.itemId!];response.draft??=structuredClone(response.item.value);const value=el.dataset.responseIndex!==undefined?response.draft[Number(el.dataset.responseIndex)]:response.draft;value[el.dataset.responseKey!]=el.value;autosave();}
  if(el.hasAttribute('data-response-custom')){const choices=[...root.querySelectorAll<HTMLInputElement>('[data-response-choice]:checked')].map(el=>el.value);workspace.responses![route.itemId!].draft=el.value?{choices,custom:el.value}:choices;autosave();}
  if(el.hasAttribute('data-new-memory')){d().newMemory=el.value;autosave();}
  if(el.dataset.fragmentObject){const detail=d(),item=fragments().find(i=>i.id===el.dataset.fragmentObject);detail.legacyDrafts??={};detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[item.id]??=item.revision;const draft=detail.legacyDrafts[item.id]??=structuredClone(item.value),target=Array.isArray(draft)?draft[Number(el.dataset.fragmentIndex)]:draft;target[el.dataset.fragmentKey!]=el.value;autosave();}
  if(el.dataset.fragmentText){const detail=d(),old=fragments().find(i=>i.id===el.dataset.fragmentText);detail.legacyDrafts??={};detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[old.id]??=old.revision;const value={...(detail.legacyDrafts[old.id]??old.value),text:el.value};delete value.referenceId;detail.legacyDrafts[old.id]=value;autosave();}
  if(el.dataset.entryField){const field=naturalFields(c().id).find(f=>f.id===el.dataset.entryField)!,index=Number(el.dataset.entryIndex??0);
   if(['relation_list','row_list'].includes(field.type)){const rows=(d().value.fields[field.id]??=[]) as NaturalRow[];rows[index]??={id:crypto.randomUUID()};const row=rows[index],key=el.dataset.entryColumn!;if(key==='text'&&el.value!==row.text)delete row.referenceId;row[key]=el.value;}
   else if(field.type==='ordered_name_list'){const values=(d().value.fields[field.id]??=[]) as string[];values[index]=el.value;}
   else d().value.fields[field.id]=el.value;autosave();
  }
  if(el.hasAttribute('data-name')){d().nameDraft=el.value;autosave();}
  if(el.dataset.legacyChoice||el.dataset.legacyCustom){const detail=d(),id=el.dataset.legacyChoice??el.dataset.legacyCustom!,old=fragments().find(i=>i.id===id),q=old?legacyQuestion(old):null;if(q){const choices=[...root.querySelectorAll<HTMLInputElement>(`[data-legacy-choice="${CSS.escape(id)}"]:checked`)].map(e=>e.value),custom=root.querySelector<HTMLTextAreaElement>(`[data-legacy-custom="${CSS.escape(id)}"]`)?.value??'';detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[id]??=old.revision;detail.legacyDrafts??={};detail.legacyDrafts[id]=q.type==='single'?choices[0]:custom?{choices,custom}:choices;autosave();}}
  if(el.dataset.legacy){const detail=d();if(detail){detail.legacyBaseRevisions??={};detail.legacyBaseRevisions[el.dataset.legacy]??=fragments().find(i=>i.id===el.dataset.legacy)?.revision;detail.legacyDrafts??={};detail.legacyDrafts[el.dataset.legacy]=el.value;autosave();}}
  if(el.dataset.row){workspace.inventories[c().id].find(r=>r.id===el.dataset.row)!.label=el.value;if(workspace.details[el.dataset.row])workspace.details[el.dataset.row].label=el.value;autosave();}
  if(el.dataset.concreteField&&el.tagName==='TEXTAREA'){const field=naturalFields(c().id).find(f=>f.id===el.dataset.concreteField)!;d().value.fields[field.id]=field.type==='ordered_name_list'?el.value.split('\n'):el.value;autosave();}
  if(el.hasAttribute('data-search')){search=el.value;page=0;}
 },{signal:controller.signal});
 root.addEventListener('change',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.hasAttribute('data-entry-variant')){currentRow()!.variant=el.value;autosave();render();return;}
  if(el.hasAttribute('data-response-private')){workspace.responses![route.itemId!].privateDraft=el.checked;autosave();}
  if(el.hasAttribute('data-response-choice')){const response=workspace.responses![route.itemId!],choices=[...root.querySelectorAll<HTMLInputElement>('[data-response-choice]:checked')].map(el=>el.value),custom=root.querySelector<HTMLTextAreaElement>('[data-response-custom]')?.value??'';response.draft=el.type==='radio'?choices[0]:custom?{choices,custom}:choices;autosave();}
  if(el.hasAttribute('data-add-type')&&!busy)void navigate({view:'inventory',collectionId:el.value},false).catch(fail);
  if(el.dataset.aspect){d().value.selected=d().value.selected.filter(id=>id!==el.dataset.aspect);if(el.checked)d().value.selected.push(el.dataset.aspect);root.querySelector<HTMLElement>(`[id="fields-${el.dataset.aspect}"]`)!.hidden=!el.checked;autosave(el.checked?'Campos opcionais disponíveis logo abaixo. Rascunho guardado neste aparelho.':'Campos recolhidos; o texto continua no rascunho.');}
  if(el.dataset.legacyPrivate){d().legacyPrivateDrafts??={};d().legacyPrivateDrafts![el.dataset.legacyPrivate]=el.checked;autosave();}
  if(el.dataset.private){const field=naturalFields(c().id).find(f=>f.id===el.dataset.private);if(field)setFieldPrivacy(field,el.checked);else{d().privateFields=d().privateFields.filter(id=>id!==el.dataset.private);if(el.checked)d().privateFields.push(el.dataset.private);}autosave();}
  if(el.dataset.concreteField&&el.type!=='textarea'&&el.tagName==='INPUT'){const key=el.dataset.concreteField,values=d().value.fields;if(el.type==='radio')values[key]=el.value;else{const old=values[key],next=(Array.isArray(old)?old.filter(x=>typeof x==='string') as string[]:[]).filter(x=>x!==el.value);if(el.checked)next.push(el.value);values[key]=next;}autosave();}
  if(el.hasAttribute('data-search')&&!busy){busy=true;reflectBusy();void(async()=>{try{await load();route.page=page;route.search=search;await save();render();root.querySelector<HTMLInputElement>('[data-search]')?.focus();}catch(e){fail(e);render();}finally{busy=false;reflectBusy();}})();}
 },{signal:controller.signal});
 root.addEventListener('click',async event=>{
  if(disposed||previousDispose)return;
  const el=(event.target as Element).closest<HTMLElement>('[data-concrete]');if(!el||busy)return;busy=true;reflectBusy();error='';
  try{
   const action=el.dataset.concrete;
   if(action==='resume-last'&&workspace.lastRoute){route=structuredClone(workspace.lastRoute);await load();render(true);return;}
   if(action==='story-new'||action==='stories'||action==='reference-stories'){
    await save();previousDispose=await mountStories(root,{...o,create:action==='story-new',referenceId:action==='reference-stories'?route.referenceId:undefined,onExit:()=>{previousDispose?.();previousDispose=undefined;render();}});return;
   }

   if(action==='earlier'||action==='theme-answers')await navigate({view:'earlier',themeId:action==='theme-answers'?c().theme_id:undefined});
   if(action==='open-response'){const item=workspace.earlier?.find(i=>i.id===el.dataset.item);await navigate(item?.guided_reference_id&&semanticField(item).scope!=='theme'?{view:'detail',referenceId:item.guided_reference_id}:{view:'response',itemId:el.dataset.item,themeId:route.themeId});}
   if(action==='edit-response'){route.panel='edit';await save();render(true);}
   if(action==='reconcile-response'){const response=workspace.responses![route.itemId!];if(!response.remote)throw Error('Conecte-se para conferir a resposta atual.');response.item=response.remote;delete response.remote;response.conflict=false;await save();render(true);}
   if(action==='delete-response'&&await confirmRemoval('Excluir esta resposta sobre o tema e os conteúdos que dependem dela?',el,controller.signal)){
    const response=workspace.responses![route.itemId!],item=response.item;if(response.pending||response.conflict)throw Error('Confira a alteração pendente antes de excluir.');
    const operationId=crypto.randomUUID();response.pending={id:operationId,value:null,state:'deleted',privateOnly:item.private_only};await save();
    try{const receipt=await o.api('natural_theme_answer_save',{operationId,profileId:o.profileId,itemId:item.id,itemRevision:item.revision,expectedEpoch:epoch,value:null,privateOnly:item.private_only,deleted:true});
     if(receipt.status==='confirmed'){delete workspace.responses![item.id];await navigate({view:'earlier',themeId:route.themeId},false,'Resposta excluída.');}else{status('Exclusão guardada neste aparelho; aguardando sincronização.');}
    }catch(e){if((e as any).status===409){response.conflict=true;delete response.pending;await save();}throw e;}
   }
   if(action==='save-response'){
    const response=workspace.responses![route.itemId!],item=response.item;if(response.conflict||response.pending)throw Error('Confira a alteração em outro aparelho ou aguarde a sincronização.');
    const privacyOnly=route.panel==='privacy',value=privacyOnly?item.value:response.draft??item.value,state=privacyOnly?item.semantic_state:'answered',privateOnly=response.privateDraft??item.private_only,operationId=crypto.randomUUID();response.pending={id:operationId,value,state,privateOnly};await save();
    const receipt=item.semantic?.scope==='theme'?await o.api('natural_theme_answer_save',{operationId,profileId:o.profileId,itemId:item.id,itemRevision:item.revision,expectedEpoch:epoch,value,privateOnly,privacyOnly}):await o.api('memory_save',{operationId,profileId:o.profileId,itemId:item.id,expectedRevision:item.revision,expectedEpoch:epoch,questionKey:item.question_key,kind:item.kind,state,value,privateOnly});
    if(receipt.status==='confirmed'){response.item={...item,value,semantic_state:state,private_only:privateOnly,revision:receipt.result.revision};if(!privacyOnly)delete response.draft;delete response.privateDraft;delete response.pending;epoch=receipt.result.epoch;notice='Salvo.';}else{response.pending={id:operationId,value,state,privateOnly};notice='Guardado neste aparelho; aguardando sincronização.';}
    delete route.panel;if(route.returnReferenceId){await navigate({view:'detail',referenceId:route.returnReferenceId,collectionId:route.collectionId},false,notice);}else{await save();render(true);}
   }
   if(action==='privacy'||action==='history'||action==='preferences'){route.panel=action;await save();render(true);}
   if(action==='edit-main'||action==='add-memory'){delete route.itemId;delete route.fieldId;delete route.editName;route.panel=action==='add-memory'?'memory':'edit';await save();render(true);}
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

   if(action==='show-types'){showTypes=!showTypes;render();}
   if(action==='add-type')await navigate({view:'inventory',collectionId:el.dataset.collection});
   if(action==='theme')await navigate({view:'list',collectionId:el.dataset.theme?concreteBank.primary_collection_by_theme[el.dataset.theme]:concreteBank.other_collection_id});
   if(action==='collection')await navigate({view:'list',collectionId:el.dataset.collection});
   if(action==='inventory'){let row=workspace.inventories[c().id].find(r=>!r.label.trim()&&!r.pending&&!r.expectedRevision);if(!row){row=newRow();workspace.inventories[c().id].push(row);}await navigate({view:'inventory',collectionId:c().id,itemId:row.id});}
   if(action==='resume-draft')await navigate({view:'inventory',collectionId:c().id,itemId:el.dataset.item});
   if(action==='list')await navigate({view:'list',collectionId:c().id});
   if(action==='open')await navigate({view:'detail',collectionId:c().id,referenceId:el.dataset.ref});
   if(action==='resume'){const id=workspace.lastReferenceId!;await navigate({view:'detail',collectionId:workspace.details[id].collectionId,referenceId:id});}
   if(action==='continue'){if(route.view==='inventory'||route.view==='list')await continueInventory();else if(route.view==='detail')await continueDetail();else await navigate({view:'themes'});}
   if(action==='back')await back();
   if(action==='exit')await leave();
   if(action==='next-page'||action==='previous-page'){page+=action==='next-page'?1:-1;await load();render(true);}
   if(action==='clear-choice'){delete (el.dataset.field!.startsWith('common.')?d().value.common:d().value.fields)[el.dataset.field!];root.querySelectorAll<HTMLInputElement>(`input[data-concrete-field="${el.dataset.field}"]`).forEach(x=>x.checked=false);autosave();}
   if(action==='reconcile-list'){await load();for(const row of workspace.inventories[c().id])if(row.conflict&&row.remote){row.expectedRevision=row.remote.revision;row.original=row.remote.label;row.conflict=false;const detail=workspace.details[row.id];if(detail){detail.baseRevision=row.remote.revision;detail.baseline=structuredClone(row.remote.details??empty());detail.baselinePrivate=[...(row.remote.privateFields??[])];detail.conflict=false;}delete row.pendingContext;delete row.remote;}await save();render();}
   if(action==='reconcile'){if(!server||d().pending||d().legacyPending)throw Error('Conecte-se e confira a confirmação pendente primeiro.');d().baseRevision=server.reference.reference_revision;d().baseline=server.details;d().baselinePrivate=server.privateFields;d().legacy=server.legacy;d().legacyBaseRevisions=Object.fromEntries((server.storyFragments??[]).map((i:any)=>[i.id,i.revision]));d().conflict=false;epoch=server.epoch;cacheReference({...server.reference,label:server.label},server.label,server.reference.reference_revision);await save();render();}
   if(action==='delete'&&await confirmRemoval('Excluir esta referência, seu histórico e os conteúdos que dependem dela?',el,controller.signal)){
    const receipt=await o.api('natural_entry_delete',{...scope(),operationId:crypto.randomUUID(),expectedEpoch:epoch,expectedRevision:d().baseRevision});if(receipt.status!=='confirmed')throw Error('A exclusão aguarda sincronização. Não há confirmação de exclusão no servidor ainda.');forget(route.referenceId!);await navigate({view:'list',collectionId:c().id});
   }
   if(action==='previous'){await save();previousDispose=await mountPrevious(root,{...o,initialRoute:undefined,onExit:()=>void leave().catch(fail)});}
  }catch(e){fail(e);}finally{busy=false;reflectBusy();}
 },{signal:controller.signal});
 const refresh=async()=>{if(busy||disposed||previousDispose)return;busy=true;reflectBusy();const active=document.activeElement as HTMLInputElement|null,selection=active?.selectionStart,selectionEnd=active?.selectionEnd,scroll=scroller.scrollTop;
  let focusSelector:string|undefined;
  if(active&&root.contains(active))for(const attribute of ['data-entry-field','data-name','data-row','data-legacy','data-legacy-custom','data-new-memory','data-response-text','data-fragment-text','data-concrete-field'])if(active.hasAttribute(attribute)){
   focusSelector=`[${attribute}="${CSS.escape(active.getAttribute(attribute)??'')}"]`;for(const part of ['data-entry-index','data-entry-column'])if(active.hasAttribute(part))focusSelector+=`[${part}="${CSS.escape(active.getAttribute(part)!)}"]`;break;
  }
  try{await load();await save();const secondaryOpen=root.querySelector('details.natural-secondary-actions')?.hasAttribute('open');render();if(secondaryOpen)root.querySelector('details.natural-secondary-actions')?.setAttribute('open','');scroller.scrollTop=scroll;if(focusSelector){const input=root.querySelector<HTMLInputElement|HTMLTextAreaElement>(focusSelector);input?.focus({preventScroll:true});if(selection!==null&&selection!==undefined&&input&&['TEXTAREA','INPUT'].includes(input.tagName))input.setSelectionRange(selection,selectionEnd??selection);}}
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

/** The writing surface owns the collection; older editors are optional details. */
export async function mountRepertoire(root:HTMLElement,o:Options):Promise<()=>void>{
 let disposed=false,childDispose:(()=>void)|undefined;
 root.innerHTML=`<p class="profile-in-use">${esc(o.profileLabel??'Meu perfil')}</p><div data-repertoire-home></div><div data-repertoire-detail hidden></div>`;
 const home=root.querySelector<HTMLElement>('[data-repertoire-home]')!,detail=root.querySelector<HTMLElement>('[data-repertoire-detail]')!;
 const scroller=root.closest<HTMLElement>('.shell')??root;
 let homeBack:()=>void=o.onExit;
 const homeDispose=await mountFicha(home,{...o,onBackChange:back=>{homeBack=back;o.onBackChange?.(back);},onLegacy:async(item:any)=>{
  const scroll=scroller.scrollTop;home.hidden=true;detail.hidden=false;
  const initialRoute:Route=item.target==='theme'?{view:'list',collectionId:item.collectionId}:item.target==='response'?{view:'response',itemId:item.id,panel:'edit'}:item.target==='draft'?item.route:{view:'detail',referenceId:item.id,collectionId:item.collectionId,panel:'edit'};
  const onExit=()=>{childDispose?.();childDispose=undefined;detail.innerHTML='';detail.hidden=true;home.hidden=false;home.dispatchEvent(new CustomEvent('um-collection-return'));scroller.scrollTop=scroll;o.onBackChange?.(homeBack);};
  if(item.target==='import'||item.target==='story-draft'||item.target==='story')childDispose=await mountStories(detail,{...o,initialPanel:item.target==='import'?'import':undefined,resumeId:item.target!=='import'?item.id:undefined,onExit});
  else if(item.target==='concrete-draft')childDispose=await mountPrevious(detail,{...o,initialRoute:item.route,onExit});
  else if(item.target==='guided-draft'){const {mountRepertoire}=await import('./guided-repertoire-view.ts');childDispose=await mountRepertoire(detail,{...o,initialRoute:item.route,onExit});}
  else childDispose=item.target==='history'||item.target==='legacy-answer'?await mountLegacyResponses(detail,{...o,initialView:'history',initialQuestion:item.questionKey,onExit}):await mountDetails(detail,{...o,initialRoute,onExit});
  if(disposed)childDispose?.();
 }});
 return()=>{disposed=true;homeDispose();childDispose?.();};
}
