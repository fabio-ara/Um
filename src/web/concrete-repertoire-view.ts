import {concreteBank,concreteCollection,normalizeConcreteDetails,normalizeConcreteInventory,type ConcreteDetails,type ConcreteField} from '../concrete-bank.ts';
import {escapeHtml as esc,iconButton,confirmRemoval,type StudyApi} from './dom.ts';
import {renderUiIcon} from './icons.js';
import {memoryValue} from './memory-display.ts';
import type {OfflineStore} from './offline.ts';
import {mountRepertoire as mountPrevious} from './guided-repertoire-view.ts';

type Route={itemId?:string;view:'themes'|'inventory'|'list'|'detail';collectionId?:string;referenceId?:string;scrollTop?:number;page?:number;search?:string;focusReferenceId?:string};
type Row={id:string;label:string;expectedRevision:number;original?:string;pending?:string;pendingLabel?:string;conflict?:boolean;remote?:{label:string;revision:number}};
type Detail={collectionId:string;label:string;nameDraft?:string;pendingName?:{id:string;label:string};baseRevision:number;value:ConcreteDetails;baseline:ConcreteDetails;privateFields:string[];baselinePrivate:string[];pending?:{id:string;value:ConcreteDetails;privateFields:string[]};conflict?:boolean};
type Workspace={route:Route;inventories:Record<string,Row[]>;details:Record<string,Detail>;references:Record<string,any>;needsReconciliation?:boolean;lastReferenceId?:string};
type Options={initialRoute?:Route;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onBackChange?:(back:()=>void)=>void};
const workspaceKey='concrete-workspace:2';
const empty=():ConcreteDetails=>({selected:[],fields:{},common:{}});
const icons:Record<string,string>={cozinha:'recipe',musica:'audio',livros:'book-open',filmes:'film',jogos:'game',ideias:'idea',atividades:'clipboard-list',lugares:'landmark',pessoas:'account',estudos:'book-text'};
const button=(text:string,action:string,extra='')=>['theme','add-type'].includes(action)?`<button type="button" data-concrete="${action}" ${extra}>${esc(text)}</button>`:`<button type="button" class="icon-button icon-button--labeled" aria-label="${esc(text)}" data-concrete="${action}" ${extra}>${renderUiIcon(action.includes('delete')?'trash':action.includes('save')?'ready-state':action==='back'?'arrow-left':'more')}<span class="icon-button__label">${esc(text)}</span></button>`;
const continueButton=()=>`<button type="button" class="icon-button icon-button--labeled" aria-label="Continuar" data-concrete="continue">${renderUiIcon('arrow-right')}<span class="icon-button__label">Continuar</span></button>`;
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export async function mountRepertoire(root:HTMLElement,o:Options):Promise<()=>void>{
 const controller=new AbortController(),tag=crypto.randomUUID();const scroller=root.closest<HTMLElement>('.shell')??root;let disposed=false,busy=false,epoch=0,notice='',error='',page=0,search='',server:any=null,previousDispose:(()=>void)|undefined;
 const workspace:Workspace=(await o.store.record(workspaceKey) as Workspace|null)??{route:{view:'themes'},inventories:{},details:{},references:{}};
 let route=o.initialRoute??workspace.route;page=route.page??0;search=route.search??'';history.replaceState({...history.state,umConcrete:tag,route},'');let refs:any[]=[],listUnavailable=false,chain:Promise<unknown>=Promise.resolve();const stack:Route[]=[];let focusAfterBusy:string|undefined;
 const scope=()=>({profileId:o.profileId,referenceId:route.referenceId!});
 const newRow=():Row=>({id:crypto.randomUUID(),label:'',expectedRevision:0});
 const save=()=>{workspace.route=route;const snapshot=structuredClone(workspace);const next=chain.then(()=>o.store.putRecord(workspaceKey,snapshot));chain=next.catch(()=>{});return next;};
 const status=(text:string)=>{notice=text;const n=root.querySelector('[data-concrete-status]');if(n)n.textContent=text;};
 const fail=(e:unknown)=>{error=(e as Error)?.message??'Não foi possível guardar. Mantenha esta tela aberta e tente novamente.';const n=root.querySelector('[data-concrete-error]');if(n)n.textContent=error;};
 const autosave=(message='Rascunho guardado neste aparelho.')=>{void save().then(()=>status(message)).catch(()=>fail(Error('Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta e tente novamente.')));};
 const restoreReferenceFocus=()=>{if(!busy&&focusAfterBusy){root.querySelector<HTMLElement>(`[data-ref="${CSS.escape(focusAfterBusy)}"]`)?.focus({preventScroll:true});focusAfterBusy=undefined;}};
 const reflectBusy=()=>{root.setAttribute('aria-busy',String(busy));if(busy)root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)').forEach(el=>{el.dataset.busyDisabled='true';el.disabled=true;});else{root.querySelectorAll<HTMLButtonElement>('[data-busy-disabled]').forEach(el=>{el.disabled=false;delete el.dataset.busyDisabled;});restoreReferenceFocus();}};
 const d=()=>workspace.details[route.referenceId!];
 const c=()=>concreteCollection(route.collectionId!);
 async function reconcileReceipts(){
  const pendingIds=new Set([...Object.values(workspace.inventories).flatMap(rows=>rows.map(r=>r.pending)),...Object.values(workspace.details).flatMap(d=>[d.pending?.id,d.pendingName?.id])].filter(Boolean));
  if(!pendingIds.size)return;
  const ops=await o.store.operations();
  const confirmed=new Map<string,any>();
  const failed=new Set<string>(),absent=new Set<string>();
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
  }
  for(const rows of Object.values(workspace.inventories))for(const row of rows)if(row.pending&&confirmed.has(row.pending)){
   const result=confirmed.get(row.pending).references?.find((r:any)=>r.referenceId===row.id);
   if(result){row.expectedRevision=result.revision;row.original=row.pendingLabel??workspace.references[row.id]?.label??row.label;delete row.pending;delete row.pendingLabel;if(workspace.references[row.id])workspace.references[row.id].pending=false;}
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pendingName&&confirmed.has(detail.pendingName.id)){
   const saved=confirmed.get(detail.pendingName.id).references.find((r:any)=>r.referenceId===ref);detail.baseRevision=saved.revision;detail.label=detail.pendingName.label;if(detail.nameDraft===detail.label)delete detail.nameDraft;delete detail.pendingName;
  }
  for(const [ref,detail] of Object.entries(workspace.details))if(detail.pending&&confirmed.has(detail.pending.id)){
   const result=confirmed.get(detail.pending.id);detail.baseRevision=result.revision;detail.baseline=detail.pending.value;detail.baselinePrivate=detail.pending.privateFields;delete detail.pending;
   if(workspace.references[ref])workspace.references[ref].reference_revision=result.revision;
  }
 }
 function forget(id:string){delete workspace.references[id];delete workspace.details[id];for(const key of Object.keys(workspace.inventories))workspace.inventories[key]=workspace.inventories[key].filter(r=>r.id!==id);}
 async function load(){
  // A failed request must never relabel the previous collection's results.
  // Clear before the epoch request too: it can fail before the list is fetched.
  if(route.view==='list'){refs=[];listUnavailable=true;}
  if(route.view==='detail')server=null;
  try{epoch=Number((await o.api('memory_epoch_get',{profileId:o.profileId})).epoch);}catch(e){if(!['OFFLINE','TRANSPORT'].includes((e as any).code)&&!((e as any).status>=500)&&!(e instanceof TypeError))throw e;epoch=Number(await o.store.record('memory-epoch')??0);}
  await reconcileReceipts();
  if(route.view==='inventory')for(const row of workspace.inventories[route.collectionId!]??[])if(row.conflict){
   try{const current=await o.api('concrete_reference_get',{profileId:o.profileId,referenceId:row.id});if(current.reference.deleted_at){forget(row.id);continue;}row.remote={label:current.label,revision:current.reference.reference_revision};}
   catch(e){if((e as any).status===404)row.remote={label:'',revision:0};else throw e;}
  }
  if(route.view==='list'){
   let result:any;
   try{result=await o.api('concrete_reference_list',{profileId:o.profileId,collectionId:route.collectionId,search,offset:page*20,limit:20});}
   catch(e){if(!navigator.onLine||(e as any).status>=500||e instanceof TypeError){result={items:[]};notice='Sem conexão: mostrando as referências guardadas neste aparelho.';}else throw e;}
   refs=result.items;listUnavailable=false;
   for(const id of result.deletedReferenceIds??[])forget(id);
   for(const ref of refs)workspace.references[ref.id]=ref;
   if(page===0)for(const ref of Object.values(workspace.references))if(ref.collection_id===route.collectionId&&!refs.some(r=>r.id===ref.id)&&(ref.pending||!navigator.onLine)&&ref.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()))refs.push(ref);
  }
  if(route.view==='detail'){
   workspace.lastReferenceId=route.referenceId;server=null;
   try{server=await o.api('concrete_reference_get',scope());}catch(e){const offline=!navigator.onLine||(e as any).status>=500||(e as any).code==='TRANSPORT'||e instanceof TypeError;if(!(workspace.details[route.referenceId!]&&offline)&&!(workspace.references[route.referenceId!]?.pending&&[404,503].includes((e as any).status)))throw e;}
   await reconcileReceipts();
   if(!server&&!workspace.references[route.referenceId!])throw Error('Conecte-se para abrir esta referência pela primeira vez.');
   if(server?.reference.deleted_at){forget(route.referenceId!);route={view:'list',collectionId:route.collectionId};error='Esta referência foi excluída. O rascunho antigo foi retirado.';await load();return;}
   const ref=server?.reference??workspace.references[route.referenceId!];
   if(!d())workspace.details[route.referenceId!]={collectionId:ref.collection_id,label:server?.label??ref.label,baseRevision:ref.reference_revision,value:structuredClone(server?.details??empty()),baseline:structuredClone(server?.details??empty()),privateFields:server?.privateFields??[],baselinePrivate:server?.privateFields??[]};
   else if(server){d().conflict=d().conflict||(d().baseRevision!==ref.reference_revision&&!d().pending&&!d().pendingName);d().label=server.label;epoch=server.epoch;}
   route.collectionId=ref.collection_id;
  }
 }
 async function navigate(next:Route,push=true,nextNotice=''){
  route.scrollTop=scroller.scrollTop;route.page=page;route.search=search;if(route.view==='list'&&next.view==='detail')route.focusReferenceId=next.referenceId;
  await save();if(push){stack.push({...route});history.replaceState({...history.state,umConcrete:tag,route},'');history.pushState({umConcrete:tag,route:next},'');}route=next;error='';notice=nextNotice;page=next.page??0;search=next.search??'';
  if(route.view==='inventory')workspace.inventories[route.collectionId!]??=[newRow(),newRow(),newRow()];
  try{await load();}catch(e){fail(e);}
  await save();render(true);if(!push||route.focusReferenceId){scroller.scrollTop=route.scrollTop??0;focusAfterBusy=route.focusReferenceId;restoreReferenceFocus();}
 }
 async function leave(){await save();o.onExit();}
 const back=()=>{if(o.initialRoute&&route.view===o.initialRoute.view&&route.referenceId===o.initialRoute.referenceId){void leave().catch(fail);return;}if(previousDispose){previousDispose();previousDispose=undefined;render(true);o.onBackChange?.(back);return;}if(route.view==='themes')void leave().catch(fail);else if(stack.length&&history.state?.umConcrete===tag)history.back();else void navigate({view:'themes'},false).catch(fail);};
 o.onBackChange?.(back);
 function fieldHtml(field:ConcreteField,value:string|string[]|undefined,common=false){
  const prompt=field.prompt.replaceAll('{name}',d().label),attr=`data-concrete-field="${esc(field.id)}" ${common?'data-common="true"':''}`;
  if(field.type==='single'||field.type==='multi')return `<fieldset><legend>${esc(prompt)}</legend>${field.options!.map(opt=>`<label class="option"><input type="${field.type==='single'?'radio':'checkbox'}" name="${esc(field.id)}" ${attr} value="${esc(opt.id)}" ${(field.type==='single'?value===opt.id:Array.isArray(value)&&value.includes(opt.id))?'checked':''}>${esc(opt.label)}</label>`).join('')}${field.type==='single'?button('Deixar sem resposta','clear-choice',`data-field="${esc(field.id)}"`):''}</fieldset>`;
  return `<label class="field">${esc(prompt)}${field.hint?`<span class="field-hint">${esc(field.hint)}</span>`:''}<textarea ${attr} rows="${field.type==='long_text'?4:2}" maxlength="20000">${esc(Array.isArray(value)?value.join('\n'):value??'')}</textarea>${field.type==='name_list'?'<span class="field-hint">Um nome ou descrição por linha. Vírgulas fazem parte do texto.</span>':''}</label>`;
 }
 function detailHtml(){
  const detail=d();
  return `<h1 tabindex="-1">${esc(c().detail_prompt.replaceAll('{name}',detail.label))}</h1><p>Marque apenas o que quiser contar. Os detalhes são opcionais.</p>${detail.conflict?`<aside class="notice"><p>Esta referência mudou em outro lugar. Seu rascunho foi preservado. Confira a resposta atual antes de usar sua edição.</p><details><summary>Ler resposta atual</summary>${(server?.items??[]).filter((i:any)=>i.guided_active&&i.semantic_state==='answered').map((i:any)=>`<p><strong>${esc(i.provenance.questionPrompt)}</strong><br>${esc(memoryValue(i))}</p>`).join('')}</details>${button('Conferi; usar meu rascunho nesta versão','reconcile')}</aside>`:''}
   <div class="concrete-aspects">${c().aspects.map(a=>`<section class="concrete-aspect"><label class="option"><input type="checkbox" data-aspect="${esc(a.id)}" aria-controls="fields-${esc(a.id)}" ${detail.value.selected.includes(a.id)?'checked':''}><span>${esc(a.label)}</span></label><div class="concrete-fields" id="fields-${esc(a.id)}" ${detail.value.selected.includes(a.id)?'':'hidden'}>${a.fields.map(f=>fieldHtml(f,detail.value.fields[f.id])).join('')}</div></section>`).join('')}</div>
   <details><summary>Interesse, história e uso (opcional)</summary>${concreteBank.common_optional.fields.map(f=>fieldHtml(f,detail.value.common[f.id],true)).join('')}<p>Preferir uma referência para exemplos não autoriza seu envio. O compartilhamento é escolhido na preparação do estudo.</p></details>
   <details><summary>Identificação, privacidade e histórico</summary><label class="field">Nome, apelido ou descrição<input data-name maxlength="500" value="${esc(detail.nameDraft??detail.label)}"></label>${button('Salvar identificação','rename')}
    <fieldset><legend>Manter somente para mim</legend>${[{id:'identity.label',prompt:'Nome, apelido ou descrição'},...c().aspects.flatMap(a=>[{id:a.id,prompt:a.label},...a.fields]),...concreteBank.common_optional.fields].map(f=>`<label class="option"><input type="checkbox" data-private="${esc(f.id)}" ${detail.privateFields.includes(f.id)?'checked':''}>${esc(f.prompt.replaceAll('{name}',detail.label))}</label>`).join('')}</fieldset><p>As escolhas de privacidade são guardadas ao continuar. Liberar um campo não o compartilha automaticamente.</p>
    ${server?.history?.length?`<details><summary>Respostas anteriores desta referência</summary>${server.history.map((h:any)=>`<p>${esc(h.provenance.questionPrompt)}<br>${esc(memoryValue(h))}</p>`).join('')}</details>`:''}${button('Excluir esta referência e seus derivados','delete')}</details>`;
 }
 function render(focus=false){
  if(disposed)return;let body='';
  if(route.view==='themes')body=`<h1 tabindex="-1">Seu repertório</h1><p>Escolha um tema para listar referências que conhece. Você decide quais detalhar, agora ou depois. Tudo é opcional.</p><div class="guided-themes">${concreteBank.themes.map(t=>`<button type="button" class="guided-theme" data-concrete="theme" data-theme="${esc(t.id)}">${renderUiIcon(icons[t.id])}<span>${esc(t.label)}</span></button>`).join('')}${button('Outra referência','theme')}</div>${workspace.lastReferenceId&&workspace.details[workspace.lastReferenceId]?button('Retomar uma referência','resume'):''}${button('Respostas e rascunhos anteriores','previous')}<p><a href="https://github.com/fabio-ara/Um/blob/main/docs/privacidade.md" target="_blank" rel="noopener">Privacidade e pedidos sobre dados</a></p>`;
  if(route.view==='inventory'||route.view==='list')body=`<h1 tabindex="-1">${esc(route.view==='inventory'?c().inventory_prompt:c().label)}</h1>${route.view==='inventory'?`<p>${esc(c().hint)}</p><div class="concrete-rows">${workspace.inventories[c().id].filter(r=>!route.itemId||r.id===route.itemId).map((r,i)=>`<label class="field">${esc(c().item_label)} ${i+1}<input data-row="${esc(r.id)}" maxlength="500" value="${esc(r.label)}"></label>`).join('')}</div>${route.itemId?'':button('Adicionar outra linha','add-row')}${workspace.inventories[c().id].some(r=>r.conflict)?`<aside class="notice"><p>A confirmação anterior não foi aplicada. Confira a lista salva; seu rascunho foi preservado.</p>${workspace.inventories[c().id].filter(r=>r.conflict).map(r=>`<p>Atual: ${esc(r.remote?.label||'Referência ainda não criada')}<br>Seu rascunho: ${esc(r.label)}</p>`).join('')}${button('Conferi a lista; usar meu rascunho','reconcile-list')}</aside>`:''}`:`<label class="field">Buscar nesta lista<input data-search type="search" value="${esc(search)}"></label><div class="concrete-list">${refs.map((r,i)=>`<article class="card"><h2>${esc(r.label)}</h2><p>Referência ${page*20+i+1}${r.pending?' · aguardando sincronização':''}</p>${button('Abrir referência','open',`data-ref="${esc(r.id)}" aria-label="Abrir referência ${page*20+i+1}: ${esc(r.label)}"`)}</article>`).join('')||(listUnavailable?'<p>Não foi possível consultar esta lista. Tente novamente em Consultar lista salva.</p>':'<p>Nenhuma referência nesta lista. Você pode continuar sem responder.</p>')}</div><div class="toolbar">${button('Anteriores','previous-page',page?'':'disabled')}<span>Página ${page+1}</span>${button('Próximas','next-page',refs.length===20?'':'disabled')}</div>${button('Acrescentar referências','inventory')}`}<details><summary>Outro tipo neste tema</summary>${concreteBank.collections.filter(x=>x.theme_id===c().theme_id&&x.id!==c().id).map(x=>button(x.label,'collection',`data-collection="${x.id}"`)).join('')}</details>${button('Consultar lista salva','list')}`;
  if(route.view==='detail')body=d()?detailHtml():'<h1 tabindex="-1">Referência indisponível</h1><p>Volte à lista para conferir o acesso ou tente novamente após conectar.</p>';
  root.innerHTML=`<section class="guided-repertoire concrete-repertoire">${body}<p data-concrete-error role="alert">${esc(error)}</p><p data-concrete-status role="status">${esc(notice)}</p><div class="concrete-actions">${button('Voltar','back')}${route.view==='themes'?button('Voltar ao estudo','exit'):continueButton()}${route.view!=='themes'?button('Pausar e voltar ao estudo','exit'):''}</div></section>`;
  reflectBusy();
  if(focus){root.querySelector<HTMLElement>('h1')?.focus();const shell=root.closest<HTMLElement>('.shell');if(shell)shell.scrollTop=0;}
 }
 async function continueInventory(){
  if(navigator.onLine&&workspace.inventories[c().id].some(r=>r.pending))await load();
  const rows=workspace.inventories[c().id].filter(r=>!route.itemId||r.id===route.itemId),filled=normalizeConcreteInventory(rows),changes=filled.filter(r=>{const row=rows.find(x=>x.id===r.id)!;return !row.pending&&row.original!==r.label;});
  await save();
  if(rows.some(r=>r.conflict))throw Error('Confira a lista atual antes de confirmar seu rascunho.');
  if(changes.length){
   const operationId=crypto.randomUUID(),payload={operationId,profileId:o.profileId,expectedEpoch:epoch,bankId:concreteBank.bank_id,bankVersion:concreteBank.version,collectionId:c().id,rows:changes.map(r=>({...r,expectedRevision:rows.find(x=>x.id===r.id)!.expectedRevision}))};
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;row.pending=operationId;row.pendingLabel=change.label;}
   await save();
   const receipt=await o.api('concrete_inventory_save',payload);
   for(const change of changes){const row=rows.find(x=>x.id===change.id)!;row.original=change.label;row.expectedRevision=receipt.status==='confirmed'?receipt.result.references.find((r:any)=>r.referenceId===row.id).revision:row.expectedRevision+1;row.pending=receipt.status==='confirmed'?undefined:operationId;workspace.references[row.id]={id:row.id,label:change.label,collection_id:c().id,reference_revision:row.expectedRevision,pending:receipt.status!=='confirmed'};}
   notice=receipt.status==='confirmed'?'Lista salva. Escolha uma referência se quiser detalhar.':'Lista guardada neste aparelho; aguardando sincronização.';
  }else notice=rows.some(r=>r.pending)?'Sua lista aguarda sincronização. Você pode continuar.':'';
  await navigate({view:'list',collectionId:c().id},true,notice);
 }
 const returnList=()=>({...stack.findLast(r=>r.view==='list'&&r.collectionId===route.collectionId),view:'list' as const,collectionId:route.collectionId});
 async function continueDetail(){
  if(navigator.onLine&&(d()?.pending||d()?.pendingName))await load();
  const detail=d();if(!detail){await navigate({view:'list',collectionId:route.collectionId});return;}const value=normalizeConcreteDetails(c().id,detail.value),privacy=[...new Set(detail.privateFields)].sort();
  await save();
  if(detail.pending||detail.pendingName){notice='A confirmação anterior aguarda sincronização. Sua edição posterior fica como rascunho; volte para confirmá-la depois.';await navigate(returnList(),true,notice);return;}
  if(!equal(value,detail.baseline)||!equal(privacy,[...detail.baselinePrivate].sort())){
   if(detail.conflict)throw Error('Confira a versão atual antes de confirmar. Seu rascunho continua guardado.');
   const operationId=crypto.randomUUID();detail.pending={id:operationId,value,privateFields:privacy};await save();const receipt=await o.api('concrete_details_save',{...scope(),operationId,expectedEpoch:epoch,expectedRevision:detail.baseRevision,bankId:concreteBank.bank_id,bankVersion:concreteBank.version,collectionId:c().id,details:value,privateFields:privacy});
   if(receipt.status==='confirmed'){detail.baseRevision=receipt.result.revision;detail.baseline=value;detail.baselinePrivate=privacy;delete detail.pending;epoch=receipt.result.epoch;notice='Detalhes confirmados.';}
   else{detail.pending={id:operationId,value,privateFields:privacy};notice='Detalhes guardados neste aparelho; aguardando sincronização.';}
  }else notice='';
  await navigate(returnList(),true,notice);
 }
 root.addEventListener('input',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.hasAttribute('data-name')){d().nameDraft=el.value;autosave();}
  if(el.dataset.row){workspace.inventories[c().id].find(r=>r.id===el.dataset.row)!.label=el.value;autosave();}
  if(el.dataset.concreteField&&el.tagName==='TEXTAREA'){const field=el.dataset.concreteField;(el.dataset.common?d().value.common:d().value.fields)[field]=el.value;autosave();}
  if(el.hasAttribute('data-search')){search=el.value;page=0;}
 },{signal:controller.signal});
 root.addEventListener('change',event=>{
  if(disposed||previousDispose)return;
  const el=event.target as HTMLInputElement;
  if(el.dataset.aspect){d().value.selected=d().value.selected.filter(id=>id!==el.dataset.aspect);if(el.checked)d().value.selected.push(el.dataset.aspect);root.querySelector<HTMLElement>(`[id="fields-${el.dataset.aspect}"]`)!.hidden=!el.checked;autosave(el.checked?'Campos opcionais disponíveis logo abaixo. Rascunho guardado neste aparelho.':'Campos recolhidos; o texto continua no rascunho.');}
  if(el.dataset.private){d().privateFields=d().privateFields.filter(id=>id!==el.dataset.private);if(el.checked)d().privateFields.push(el.dataset.private);autosave();}
  if(el.dataset.concreteField&&el.type!=='textarea'&&el.tagName==='INPUT'){const key=el.dataset.concreteField,values=el.dataset.common?d().value.common:d().value.fields;if(el.type==='radio')values[key]=el.value;else{const old=values[key],next=(Array.isArray(old)?old:[]).filter(x=>x!==el.value);if(el.checked)next.push(el.value);(values as Record<string,string|string[]>)[key]=next;}autosave();}
  if(el.hasAttribute('data-search')&&!busy){busy=true;reflectBusy();void(async()=>{try{await load();route.page=page;route.search=search;await save();render();root.querySelector<HTMLInputElement>('[data-search]')?.focus();}catch(e){fail(e);render();}finally{busy=false;reflectBusy();}})();}
 },{signal:controller.signal});
 root.addEventListener('click',async event=>{
  if(disposed||previousDispose)return;
  const el=(event.target as Element).closest<HTMLElement>('[data-concrete]');if(!el||busy)return;busy=true;reflectBusy();error='';
  try{
   const action=el.dataset.concrete;
   if(action==='theme')await navigate({view:'inventory',collectionId:el.dataset.theme?concreteBank.primary_collection_by_theme[el.dataset.theme]:concreteBank.other_collection_id});
   if(action==='collection')await navigate({view:'inventory',collectionId:el.dataset.collection});
   if(action==='inventory')await navigate({view:'inventory',collectionId:c().id});
   if(action==='list')await navigate({view:'list',collectionId:c().id});
   if(action==='open')await navigate({view:'detail',collectionId:c().id,referenceId:el.dataset.ref});
   if(action==='resume'){const id=workspace.lastReferenceId!;await navigate({view:'detail',collectionId:workspace.details[id].collectionId,referenceId:id});}
   if(action==='add-row'){workspace.inventories[c().id].push(newRow());await save();render();root.querySelector<HTMLInputElement>('.concrete-rows label:last-child input')?.focus();}
   if(action==='continue'){if(route.view==='inventory')await continueInventory();else if(route.view==='detail')await continueDetail();else await navigate({view:'themes'});}
   if(action==='back')back();
   if(action==='exit')await leave();
   if(action==='next-page'||action==='previous-page'){page+=action==='next-page'?1:-1;await load();render(true);}
   if(action==='clear-choice'){delete (el.dataset.field!.startsWith('common.')?d().value.common:d().value.fields)[el.dataset.field!];root.querySelectorAll<HTMLInputElement>(`input[data-concrete-field="${el.dataset.field}"]`).forEach(x=>x.checked=false);autosave();}
   if(action==='reconcile-list'){await load();for(const row of workspace.inventories[c().id])if(row.conflict&&row.remote){row.expectedRevision=row.remote.revision;row.original=row.remote.label;row.conflict=false;delete row.remote;}await save();render();}
   if(action==='reconcile'){if(!server||d().pending)throw Error('Conecte-se e confira a confirmação pendente primeiro.');d().baseRevision=server.reference.reference_revision;d().baseline=server.details;d().baselinePrivate=server.privateFields;d().conflict=false;epoch=server.epoch;await save();render();}
   if(action==='rename'){
    const detail=d(),label=(detail.nameDraft??detail.label).trim();if(!label)throw Error('Informe um nome, apelido ou descrição para esta referência.');
    await save();if(label===detail.label){status('A identificação não mudou.');return;}
    if(detail.pending||detail.pendingName||detail.conflict)throw Error('Confira a confirmação pendente ou a versão atual antes de mudar a identificação.');
    const operationId=crypto.randomUUID();detail.pendingName={id:operationId,label};await save();
    const receipt=await o.api('concrete_inventory_save',{profileId:o.profileId,operationId,expectedEpoch:epoch,bankId:concreteBank.bank_id,bankVersion:concreteBank.version,collectionId:c().id,rows:[{id:route.referenceId,label,expectedRevision:detail.baseRevision}]});
    if(receipt.status==='confirmed'){detail.baseRevision=receipt.result.references[0].revision;detail.label=label;delete detail.nameDraft;delete detail.pendingName;epoch=receipt.result.epoch;}
    await save();render();status(receipt.status==='confirmed'?'Identificação salva.':'Identificação guardada neste aparelho; aguardando sincronização.');
   }
   if(action==='delete'&&await confirmRemoval('Excluir esta referência, seu histórico e os conteúdos que dependem dela?',el,controller.signal)){
    const receipt=await o.api('guided_reference_delete',{...scope(),operationId:crypto.randomUUID(),expectedEpoch:epoch});if(receipt.status!=='confirmed')throw Error('A exclusão aguarda sincronização. Não há confirmação de exclusão no servidor ainda.');forget(route.referenceId!);await navigate({view:'list',collectionId:c().id});
   }
   if(action==='previous'){await save();previousDispose=await mountPrevious(root,{...o,initialRoute:undefined,onExit:()=>void leave().catch(fail)});}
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
