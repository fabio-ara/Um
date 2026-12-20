import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton,announce,type StudyApi} from './dom.ts';
import {preparationEntryKindLabels,renderPreparationEntryBody} from './preparation-excerpt-view.ts';

export function preparationStatus(status:string){return ({questions:'Perguntas em preparação',ready:'Respostas disponíveis para preparar o estudo',writing:'Conteúdo em preparação',reviewing:'Conteúdo em revisão',published:'Edição publicada',paused:'Preparação pausada'} as Record<string,string>)[status]??'Preparação disponível';}

export async function mountPreparation(root:HTMLElement,options:{preparationId:string;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onQuestionnaire:(id:string)=>void;onRepertoire?:()=>void;canChoosePrivateStories?:boolean;onBackChange?:(back:()=>void)=>void}){
 const controller=new AbortController(),{signal}=controller;
 let disposed=false,busy=false,styleDispose:(()=>void)|undefined;
 const loaded=await options.api('preparation_get',{preparationId:options.preparationId}),p=loaded.preparation,author=loaded.authorIdentity;
 if(!root.isConnected)return()=>{};
 let revision=Number(p.revision);
 let authorAllowed=Boolean(p.author_allowed),discourseAllowed=Boolean(p.discourse_allowed),studyEvidenceAllowed=Boolean(p.study_evidence_allowed);
 let grants:any[]=loaded.grants??[],available:any[]=[],page=0,query='',candidateSeq=0,queryTimer:ReturnType<typeof setTimeout>|undefined;
 let projection:any=null,projectionKey='';
 const opened=new Map<string,any>(),labels=new Map<string,string>();
 let selected=new Map<string,number>();
 const syncFromGrants=()=>{
  selected=new Map();
  for(const grant of grants)if(grant.active){selected.set(grant.item_id,grant.item_revision);if(!labels.has(grant.item_id)&&grant.kind)labels.set(grant.item_id,preparationEntryKindLabels[grant.kind]??grant.kind);}
 };
 syncFromGrants();
 const selectionItems=()=>[...selected].sort(([left],[right])=>left.localeCompare(right)).map(([itemId,value])=>({itemId,revision:value}));
 const selectionKey=()=>JSON.stringify({authorAllowed,items:selectionItems()});
 const projectionMatches=()=>Boolean(projection&&projectionKey===selectionKey());
 const matchesGrantState=()=>{
  const active=grants.filter((grant:any)=>grant.active),items=selectionItems();
  return active.length===items.length&&active.every((grant:any)=>items.some(item=>item.itemId===grant.item_id&&item.revision===grant.item_revision))&&authorAllowed===Boolean(p.author_allowed)&&discourseAllowed===Boolean(p.discourse_allowed)&&studyEvidenceAllowed===Boolean(p.study_evidence_allowed);
 };
 const reflectBusy=()=>root.querySelectorAll<HTMLButtonElement>('button').forEach(button=>{button.disabled=busy;});
 const setStatus=(text:string)=>{const node=root.querySelector<HTMLElement>('.preparation-status');if(node)node.textContent=text;announce(text);};

 const loadCandidates=async(search='',attempt=0):Promise<boolean>=>{
  const seq=++candidateSeq,rows:any[]=[];let epoch:number|undefined;
  try{
   for(let offset=0;;offset+=50){
    const result=await options.api('preparation_candidates',{preparationId:p.id,search,offset,limit:50,...(epoch===undefined?{}:{epoch})});
    if(disposed||seq!==candidateSeq)return false;
    epoch=result.epoch;rows.push(...result.items);
    if(result.nextOffset===null)break;
   }
   available=rows;for(const row of rows)labels.set(row.id,row.label);
   return true;
  }catch(error){if((error as any).code==='COLLECTION_CHANGED'&&attempt<1)return loadCandidates(search,attempt+1);throw error;}
 };
 const pruneSelection=()=>{for(const [id,value] of [...selected])if(!available.some(item=>item.id===id&&item.revision===value))selected.delete(id);};
 const candidateRows=()=>available.slice(page*10,page*10+10).map(item=>`<div class="reference-choice"><label class="option"><input type="checkbox" data-reference="${esc(item.id)}" ${selected.get(item.id)===item.revision?'checked':''} ${authorAllowed?'':'disabled'}><span>${esc(item.label)} <small>${esc(preparationEntryKindLabels[item.kind]??item.kind)} · revisão ${item.revision}</small></span></label>${iconButton('preview','Conferir texto recortado','prep-candidate',`data-candidate="${esc(item.id)}"`)}${opened.has(item.id)?renderPreparationEntryBody(opened.get(item.id).text):item.preview?`<p class="muted">${esc(item.preview)}</p>`:''}</div>`).join('')||'<p>Nenhuma entrada disponível nesta busca. Você pode prosseguir sem repertório pessoal.</p>';
 const candidatePages=()=>{const pages=Math.max(1,Math.ceil(available.length/10));return pages>1?`<div class="toolbar">${iconButton('arrow-left','Entradas anteriores','prep-previous',page?'':'disabled')}<span>${page+1} / ${pages}</span>${iconButton('arrow-right','Próximas entradas','prep-next',page+1<pages?'':'disabled')}</div>`:'';};

 const overview=()=>{
  styleDispose?.();styleDispose=undefined;options.onBackChange?.(options.onExit);
  root.innerHTML=`<section class="preparation-view"><h1>${esc(p.title)}</h1><p>${esc(preparationStatus(p.status))}</p><section><h2>Perguntas e respostas</h2>${loaded.questionnaires.length?loaded.questionnaires.map((q:any)=>`<article class="card study-card"><p>${q.published?'Suas perguntas e respostas':'Perguntas em preparação'}</p>${q.published?iconButton('edit','Consultar ou responder perguntas','prep-form',`data-form-id="${esc(q.id)}"`):''}</article>`).join(''):`<p>${['writing','reviewing','published'].includes(p.status)?'Nenhuma pergunta específica pendente nesta preparação.':'Quando as perguntas específicas estiverem prontas, você poderá respondê-las aqui.'}</p>`}</section><p>Você pode estudar sem compartilhar dados pessoais.</p>${!authorAllowed?'<p>Antes de iniciar a preparação, escolha Usar entradas do meu repertório ou Continuar sem repertório. Você pode autorizar sem compartilhar dados pessoais.</p>':''}<div class="toolbar">${iconButton('book-text','Usar entradas do meu repertório','prep-permissions')}${iconButton('ready-state','Continuar sem repertório','prep-without')}${options.onRepertoire?iconButton('edit','Abrir meu repertório','prep-repertoire'):''}</div><p class="muted">A autoria deste estudo acontece fora deste aplicativo. Aqui você escolhe o que pode ser usado e responde às perguntas quando quiser.</p><p role="status" class="preparation-status"></p></section>`;
  reflectBusy();
 };

 const permissions=()=>{
  if(disposed)return;options.onBackChange?.(overview);
  const pages=Math.max(1,Math.ceil(available.length/10));page=Math.min(page,pages-1);
  const current=projectionMatches()?projection:null;
  root.innerHTML=`<section class="preparation-view"><h1>Usar entradas do meu repertório</h1><p>Autorize somente os textos recortados que deseja compartilhar para preparar ${esc(p.title)}. Quem opera o canal de autoria poderá ler exatamente estes textos, nesta revisão, sem o restante da entrada ou de suas relações. Guardar no Um não significa enviar.</p><p class="preparation-author">${author?.label?`Autoria: ${esc(author.label)}.`:'Conecte-se para conferir a identidade do autor antes de autorizar.'}</p><label class="option"><input type="checkbox" data-permission="author" ${authorAllowed?'checked':''}>Permitir que este autor prepare o estudo</label><details><summary>Respostas de atividades e percurso de estudo</summary><label class="option"><input type="checkbox" data-permission="discourse" ${discourseAllowed?'checked':''} ${authorAllowed?'':'disabled'}>Autorizar a avaliação posterior das minhas respostas discursivas avaliativas, incluindo as que eu enviar depois</label><label class="option"><input type="checkbox" data-permission="evidence" ${studyEvidenceAllowed?'checked':''} ${authorAllowed?'':'disabled'}>Autorizar o uso de tentativas, apoios e percurso para preparar novas explicações e atividades</label></details><div class="toolbar">${options.onRepertoire?iconButton('book-text','Abrir meu repertório','prep-repertoire'):''}${iconButton('close','Retirar autorização','prep-revoke')}</div><label class="field">Buscar entrada no repertório<input type="search" data-reference-search value="${esc(query)}"></label><fieldset><legend>Textos que este autor pode receber</legend><div data-candidate-rows>${candidateRows()}</div></fieldset><div data-candidate-pages>${candidatePages()}</div><p>Somente os textos recortados selecionados saem nesta autorização. Rascunhos, identificadores de vínculos e dados de outras pessoas nunca são incluídos. Retirar uma entrada suspende os conteúdos que dependem dela; cópias já recebidas fora do Um não podem ser apagadas pelo aplicativo.</p><p class="muted">${selected.size} entrada(s) selecionada(s).</p><div class="submit-row">${iconButton('arrow-left','Voltar à preparação','prep-overview')}${iconButton('preview','Ver prévia real','prep-preview')}${iconButton('ready-state','Salvar autorização','prep-save')}</div><section class="authorization-preview">${current?`<h2>Prévia real do que chegará ao autor</h2>${current.items.length?current.items.map((item:any)=>`<article class="card"><h3>${esc(item.provenance?.questionPrompt??preparationEntryKindLabels[item.kind]??'Entrada aprovada')} · ${esc(labels.get(item.id)??item.kind)}</h3>${renderPreparationEntryBody(item.value)}<p class="muted">Revisão ${item.revision}</p></article>`).join(''):'<p>Nenhum texto pessoal será compartilhado.</p>'}${current.omitted?.length?`<p class="muted" role="alert">Há ${current.omitted.length} entrada(s) indisponível(is) ou alterada(s) fora desta seleção. Elas não serão enviadas.</p>`:''}`:''}</section><p role="status" class="preparation-status"></p></section>`;
  reflectBusy();
 };

 overview();
 root.addEventListener('change',event=>{
  const input=event.target as HTMLInputElement;projection=null;projectionKey='';
  if(input.dataset.reference){if(input.checked){const item=available.find(entry=>entry.id===input.dataset.reference);if(item)selected.set(item.id,item.revision);}else selected.delete(input.dataset.reference);}
  if(input.dataset.permission==='author'){authorAllowed=input.checked;if(!authorAllowed){discourseAllowed=false;studyEvidenceAllowed=false;selected.clear();}permissions();root.querySelector<HTMLInputElement>('[data-permission=author]')?.focus();}
  if(input.dataset.permission==='discourse')discourseAllowed=input.checked;
  if(input.dataset.permission==='evidence')studyEvidenceAllowed=input.checked;
 },{signal});

 const refreshSearch=()=>{clearTimeout(queryTimer);queryTimer=setTimeout(()=>void loadCandidates(query).then(fresh=>{if(!fresh||disposed)return;const rows=root.querySelector('[data-candidate-rows]'),pages=root.querySelector('[data-candidate-pages]');if(rows)rows.innerHTML=candidateRows();if(pages)pages.innerHTML=candidatePages();}).catch(error=>setStatus((error as Error).message)),250);};
 root.addEventListener('compositionend',event=>{const input=event.target as HTMLInputElement;if(input.matches('[data-reference-search]')){query=input.value;page=0;projection=null;projectionKey='';refreshSearch();}},{signal});
 root.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement;if(!input.matches('[data-reference-search]'))return;
  query=input.value;page=0;projection=null;projectionKey='';clearTimeout(queryTimer);if(!(event as InputEvent).isComposing)refreshSearch();
 },{signal});
 root.addEventListener('click',async event=>{
  const button=(event.target as Element).closest<HTMLButtonElement>('button');if(!button||busy)return;const action=button.dataset.action;
  if(button.dataset.formId){options.onQuestionnaire(button.dataset.formId);return;}
  if(action==='prep-repertoire'){options.onRepertoire?.();return;}
  if(action==='prep-overview'){overview();return;}
  if(action==='prep-previous'||action==='prep-next'){page+=action==='prep-next'?1:-1;permissions();return;}
  busy=true;reflectBusy();
  try{
   if(action==='prep-candidate'){const result=await options.api('preparation_candidates',{preparationId:p.id,candidateId:button.dataset.candidate});opened.set(button.dataset.candidate!,result.item);const rows=root.querySelector('[data-candidate-rows]');if(rows)rows.innerHTML=candidateRows();}
   if(action==='prep-permissions'||action==='prep-without'){
    query='';page=0;await loadCandidates();pruneSelection();
    if(action==='prep-without'){selected.clear();authorAllowed=true;projection=null;projectionKey='';}
    if(!disposed)permissions();
   }
   if(action==='prep-revoke'){authorAllowed=false;discourseAllowed=false;studyEvidenceAllowed=false;selected.clear();projection=null;projectionKey='';permissions();setStatus('Confirme em Salvar autorização para retirar o acesso deste autor.');}
   if(action==='prep-preview'){
    const result=await options.api('preparation_preview',{preparationId:p.id,expectedRevision:revision,authorAllowed,items:selectionItems()});
    if(disposed)return;projection=result;projectionKey=selectionKey();permissions();
   }
   if(action==='prep-save'){
    const items=selectionItems();
    if(items.length>100)throw Error('Escolha até 100 entradas; nenhuma seleção foi cortada.');
    if(authorAllowed&&items.length&&!projectionMatches()&&!matchesGrantState()){
     const result=await options.api('preparation_preview',{preparationId:p.id,expectedRevision:revision,authorAllowed,items});
     if(disposed)return;projection=result;projectionKey=selectionKey();permissions();setStatus('Confira a prévia real exibida e clique novamente em Salvar autorização.');return;
    }
    if(authorAllowed&&!author?.label)throw Error('Conecte-se e reabra a preparação para conferir quem receberá suas entradas.');
    const previewHash=projectionMatches()?projection.previewHash:undefined;
    const receipt=await options.api('preparation_authorize',{operationId:crypto.randomUUID(),preparationId:p.id,expectedRevision:revision,authorAllowed,discourseAllowed,studyEvidenceAllowed,items,...(previewHash?{previewHash}:{}),recipient:'chatgpt',understandsDisclosure:true});
    if(receipt.status!=='confirmed')throw Error('Conecte-se para confirmar esta autorização.');
    revision=receipt.result.revision;
    const fresh=await options.api('preparation_get',{preparationId:p.id});
    if(disposed)return;
    grants=fresh.grants??[];p.author_allowed=fresh.preparation.author_allowed;p.discourse_allowed=fresh.preparation.discourse_allowed;p.study_evidence_allowed=fresh.preparation.study_evidence_allowed;p.revision=fresh.preparation.revision;
    revision=Number(fresh.preparation.revision);syncFromGrants();projection=null;projectionKey='';permissions();
    setStatus(receipt.result.unchanged?'Suas autorizações já estão salvas.':'Autorização salva para esta preparação.');
   }
  }catch(error){if(!disposed)setStatus((error as Error).message);}
  finally{busy=false;if(!disposed){reflectBusy();if(action==='prep-candidate')root.querySelector<HTMLButtonElement>(`[data-candidate="${CSS.escape(button.dataset.candidate!)}"]`)?.focus({preventScroll:true});}}
 },{signal});
 return()=>{disposed=true;clearTimeout(queryTimer);candidateSeq++;styleDispose?.();controller.abort();};
}
