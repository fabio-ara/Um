import {mountPreparationExcerpt} from './preparation-excerpt-view.ts';
import {mountExplanationPreferences} from './explanation-preferences-view.ts';
import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton,announce,type StudyApi} from './dom.ts';
import {memoryLabel,memoryValue} from './memory-display.ts';
export function preparationStatus(status:string){return ({questions:'Perguntas em preparação',ready:'Respostas disponíveis para preparar o estudo',writing:'Conteúdo em preparação',reviewing:'Conteúdo em revisão',published:'Edição publicada',paused:'Preparação pausada'} as Record<string,string>)[status]??'Preparação disponível';}
export async function mountPreparation(root:HTMLElement,options:{preparationId:string;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onQuestionnaire:(id:string)=>void;onRepertoire?:()=>void;canChoosePrivateStories?:boolean;onBackChange?:(back:()=>void)=>void}){
 const controller=new AbortController();let disposed=false,busy=false,styleDispose:(()=>void)|undefined,excerptDispose:(()=>void)|undefined;
 const loaded=await options.api('preparation_get',{preparationId:options.preparationId}),p=loaded.preparation;
 if(!root.isConnected)return()=>{};
 let available:any[]=[],page=0,query='',candidateSeq=0,queryTimer:ReturnType<typeof setTimeout>|undefined;const opened=new Map<string,any>();const selected=new Map<string,number>(loaded.grants.filter((g:any)=>g.active).map((g:any)=>[g.item_id,g.item_revision]));
 const author=loaded.authorIdentity;
 const candidateLabel=(i:any)=>i.label??'Referência para este curso';
 const loadCandidates=async(search='',attempt=0):Promise<boolean>=>{const seq=++candidateSeq,rows:any[]=[];let epoch:number|undefined;try{for(let offset=0;;offset+=50){const result=await options.api('preparation_candidates',{preparationId:p.id,search,offset,limit:50,...(epoch===undefined?{}:{epoch})});if(disposed||seq!==candidateSeq)return false;epoch=result.epoch;rows.push(...result.items);if(result.nextOffset===null)break;}available=rows;return true;}catch(e:any){if(e.code==='COLLECTION_CHANGED'&&attempt<1)return loadCandidates(search,attempt+1);throw e;}};
 const candidateRows=()=>available.slice(page*10,page*10+10).map(i=>`<div class="reference-choice"><label class="option"><input type="checkbox" data-reference="${esc(i.id)}" ${selected.get(i.id)===i.revision?'checked':''} ${authorAllowed?'':'disabled'}><span>${esc(candidateLabel(i))}</span></label>${iconButton('preview','Conferir conteúdo','prep-candidate',`data-candidate="${i.id}"`)}${opened.has(i.id)?`<p class="memory-answer">${esc(memoryValue(opened.get(i.id)))}</p>`:''}</div>`).join('')||'<p>Nenhuma referência disponível nesta busca. Você pode prosseguir sem repertório.</p>';
 const candidatePages=()=>{const pages=Math.max(1,Math.ceil(available.length/10));return pages>1?`<div class="toolbar">${iconButton('arrow-left','Referências anteriores','prep-previous',page?'':'disabled')}<span>${page+1} / ${pages}</span>${iconButton('arrow-right','Próximas referências','prep-next',page+1<pages?'':'disabled')}</div>`:'';};
 let projection:any=null;let authorAllowed=p.author_allowed,discourseAllowed=p.discourse_allowed,studyEvidenceAllowed=p.study_evidence_allowed;
 const reflectBusy=()=>root.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=busy);
 const overview=()=>{
  excerptDispose?.();excerptDispose=undefined;styleDispose?.();styleDispose=undefined;options.onBackChange?.(options.onExit);
  root.innerHTML=`<section class="preparation-view"><h1>${esc(p.title)}</h1><p>${esc(preparationStatus(p.status))}</p><section><h2>Perguntas e respostas</h2>${loaded.questionnaires.length?loaded.questionnaires.map((q:any)=>`<article class="card study-card"><p>${q.published?'Suas perguntas e respostas':'Perguntas em preparação'}</p>${q.published?iconButton('edit','Consultar ou responder perguntas','prep-form',`data-form-id="${esc(q.id)}"`):''}</article>`).join(''):`<p>${['writing','reviewing','published'].includes(p.status)?'Nenhuma pergunta específica pendente nesta preparação.':'Quando as perguntas específicas estiverem prontas, você poderá respondê-las aqui.'}</p>`}</section><p>Você pode estudar sem informar referências pessoais.</p>${!authorAllowed?'<p>Antes de iniciar a preparação, escolha Usar exemplos do meu repertório ou Continuar sem repertório. Você pode autorizar sem compartilhar repertório.</p>':''}<div class="toolbar">${iconButton('book-text','Usar exemplos do meu repertório','prep-permissions')}${iconButton('ready-state','Continuar sem repertório','prep-without')}${iconButton('edit','Como prefiro as explicações (opcional)','prep-style')}</div><details><summary>Preparar este estudo pelo ChatGPT</summary><p>O autor prepara perguntas e conteúdo com o Um conectado ao ChatGPT. Depois, você responde e estuda aqui. Fechar a conversa não deixa uma geração em andamento.</p><p>A orientação abaixo identifica somente a preparação, sem copiar suas respostas.</p>${iconButton('copy','Copiar orientação para o autor','prep-copy')}</details><p role="status" class="preparation-status"></p></section>`;reflectBusy();
 };
 const permissions=()=>{
  if(disposed)return;options.onBackChange?.(overview);
  const pages=Math.max(1,Math.ceil(available.length/10));page=Math.min(page,pages-1);
  root.innerHTML=`<section class="preparation-view"><h1>Usar exemplos do meu repertório</h1><p>Autorize somente o que deseja compartilhar para preparar ${esc(p.title)}. Quem opera a conversa no ChatGPT poderá ler as referências selecionadas. Guardar no Um não significa enviar.</p><p class="preparation-author">${author?.label?`Autoria: ${esc(author.label)}${author.email&&author.email!==author.label?` (${esc(author.email)})`:""}.`:'Conecte-se para conferir a identidade do autor antes de autorizar.'}</p><label class="option"><input type="checkbox" data-permission="author" ${authorAllowed?'checked':''}>Permitir que este autor prepare o estudo</label><details><summary>Respostas de atividades e percurso de estudo</summary><label class="option"><input type="checkbox" data-permission="discourse" ${discourseAllowed?'checked':''} ${authorAllowed?'':'disabled'}>Autorizar a avaliação posterior das minhas respostas discursivas avaliativas, incluindo as que eu enviar depois</label><label class="option"><input type="checkbox" data-permission="evidence" ${studyEvidenceAllowed?'checked':''} ${authorAllowed?'':'disabled'}>Autorizar o uso de tentativas, apoios e percurso para preparar novas explicações e atividades</label></details><div class="toolbar">${(options.canChoosePrivateStories!==false?iconButton('edit','Escolher ou adaptar um trecho','prep-excerpt'):'')+(options.onRepertoire?iconButton('book-text','Abrir meu repertório','prep-repertoire'):'')}${iconButton('close','Retirar autorização','prep-revoke')}</div><label class="field">Buscar referência<input type="search" data-reference-search value="${esc(query)}"></label><fieldset><legend>Referências que este autor pode receber</legend><div data-candidate-rows>${candidateRows()}</div></fieldset><div data-candidate-pages>${candidatePages()}</div><p>Retirar uma referência suspende conteúdos que dependem dela. Cópias já recebidas fora do Um não podem ser apagadas pelo aplicativo.</p><div class="submit-row">${iconButton('arrow-left','Voltar à preparação','prep-overview')}${iconButton('preview','Ver texto que chegará ao autor','prep-preview')}${iconButton('ready-state','Salvar autorização','prep-save')}</div><section class="authorization-preview">${projection?`<h2>Texto que chegará ao autor</h2>${projection.items.length?projection.items.map((i:any)=>`<p class="memory-answer">${esc(memoryValue(i))}</p>`).join(''):'<p>Nenhuma referência pessoal.</p>'}${projection.omitted.length?'<p>Há trechos fora desta seleção por versão, privacidade ou dependência ausente. Eles não serão enviados.</p>':''}`:''}</section><p role="status" class="preparation-status"></p></section>`;reflectBusy();
 };
 overview();
 root.addEventListener('change',event=>{
  const input=event.target as HTMLInputElement;projection=null;
  if(input.dataset.reference){if(input.checked)selected.set(input.dataset.reference,available.find(i=>i.id===input.dataset.reference).revision);else selected.delete(input.dataset.reference);}
  if(input.dataset.permission==='author'){authorAllowed=input.checked;if(!authorAllowed){discourseAllowed=false;studyEvidenceAllowed=false;selected.clear();}permissions();root.querySelector<HTMLInputElement>('[data-permission=author]')?.focus();}
  if(input.dataset.permission==='discourse')discourseAllowed=input.checked;
  if(input.dataset.permission==='evidence')studyEvidenceAllowed=input.checked;
 },{signal:controller.signal});
 const refreshSearch=()=>{clearTimeout(queryTimer);queryTimer=setTimeout(()=>void loadCandidates(query).then(fresh=>{if(!fresh||disposed)return;const rows=root.querySelector('[data-candidate-rows]'),pages=root.querySelector('[data-candidate-pages]');if(rows)rows.innerHTML=candidateRows();if(pages)pages.innerHTML=candidatePages();}).catch(e=>{const status=root.querySelector('.preparation-status');if(status)status.textContent=e.message;}),250);};
 root.addEventListener('compositionend',event=>{const input=event.target as HTMLInputElement;if(input.matches('[data-reference-search]')){query=input.value;page=0;refreshSearch();}},{signal:controller.signal});
 root.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement;projection=null;if(!input.matches('[data-reference-search]'))return;
  query=input.value;page=0;clearTimeout(queryTimer);if(!(event as InputEvent).isComposing)refreshSearch();
 },{signal:controller.signal});
 root.addEventListener('click',async event=>{
  const button=(event.target as Element).closest<HTMLButtonElement>('button');if(!button||busy)return;const action=button.dataset.action;
  if(button.dataset.formId){options.onQuestionnaire(button.dataset.formId);return;}
  if(action==='prep-repertoire'){options.onRepertoire?.();return;}
  if(action==='prep-overview'){overview();return;}
  if(action==='prep-previous'||action==='prep-next'){page+=action==='prep-next'?1:-1;permissions();return;}
  busy=true;reflectBusy();
  try{
   if(action==='prep-candidate'){const result=await options.api('preparation_candidates',{preparationId:p.id,candidateId:button.dataset.candidate});opened.set(button.dataset.candidate!,result.item);const rows=root.querySelector('[data-candidate-rows]');if(rows)rows.innerHTML=candidateRows();}
   if(action==='prep-copy'){await navigator.clipboard.writeText(`No Um conectado, retome a preparação ${p.id}. Consulte o objetivo e somente o contexto autorizado; prepare as perguntas pertinentes no aplicativo antes de produzir o curso.`);announce('Orientação copiada, sem respostas pessoais.');}
   if(action==='prep-style'){styleDispose=await mountExplanationPreferences(root,{...options,onBack:overview});options.onBackChange?.(overview);}
   if(action==='prep-permissions'||action==='prep-without'){
    query='';page=0;await loadCandidates();
    for(const [id,revision] of selected)if(!available.some(i=>i.id===id&&i.revision===revision))selected.delete(id);
    for(const i of available)if(i.question_key.startsWith('QFP-14:')&&!selected.has(i.sourceReferenceId))selected.delete(i.id);
    if(action==='prep-without'){selected.clear();authorAllowed=true;projection=null;}
    if(!disposed)permissions();
   }
   if(action==='prep-excerpt'){
    excerptDispose?.();excerptDispose=await mountPreparationExcerpt(root,{...options,onBack:()=>{excerptDispose?.();excerptDispose=undefined;permissions();},onSaved:async saved=>{
     excerptDispose?.();excerptDispose=undefined;projection=null;
     query='';page=0;await loadCandidates();
     const item=available.find(i=>i.id===saved.itemId);if(item)selected.set(item.id,item.revision);permissions();root.querySelector('.preparation-status')!.textContent='Versão escolhida. Confira a prévia e confirme a autorização para este curso.';
    }});options.onBackChange?.(()=>{excerptDispose?.();excerptDispose=undefined;permissions();});
   }
   if(action==='prep-revoke'){authorAllowed=false;discourseAllowed=false;studyEvidenceAllowed=false;selected.clear();projection=null;permissions();root.querySelector('.preparation-status')!.textContent='Confirme em Salvar autorização para retirar o acesso deste autor.';}
   if(action==='prep-preview'){
    projection=await options.api('preparation_preview',{preparationId:p.id,expectedRevision:p.revision,authorAllowed,items:[...selected].map(([itemId,revision])=>({itemId,revision}))});permissions();
   }
   if(action==='prep-save'){
    if(selected.size>100)throw Error('Escolha até 100 referências; nenhuma seleção foi cortada.');
    if(!projection&&authorAllowed&&selected.size){projection=await options.api('preparation_preview',{preparationId:p.id,expectedRevision:p.revision,authorAllowed,items:[...selected].map(([itemId,revision])=>({itemId,revision}))});permissions();root.querySelector('.preparation-status')!.textContent='Confira o texto abaixo e confirme em Salvar autorização.';return;}

    if(authorAllowed&&!author?.label)throw Error('Conecte-se e reabra a preparação para conferir quem receberá suas referências.');
    const result=await options.api('preparation_authorize',{operationId:crypto.randomUUID(),preparationId:p.id,expectedRevision:p.revision,authorAllowed,discourseAllowed,studyEvidenceAllowed,items:[...selected].map(([itemId,revision])=>({itemId,revision})),...(projection?{previewHash:projection.previewHash}:{}),recipient:'chatgpt',understandsDisclosure:true});
    if(result.status!=='confirmed')throw Error('Conecte-se para confirmar esta autorização.');p.revision=result.result.revision;
    if(projection){projection=await options.api('preparation_preview',{preparationId:p.id,expectedRevision:p.revision,authorAllowed,items:[...selected].map(([itemId,revision])=>({itemId,revision}))});permissions();}
    if(!disposed)root.querySelector('.preparation-status')!.textContent=result.result.unchanged?'Suas autorizações já estão salvas.':'Autorização salva para esta preparação.';
   }
  }catch(e){if(!disposed)root.querySelector('.preparation-status')!.textContent=(e as Error).message;}
  finally{busy=false;if(!disposed){reflectBusy();if(action==='prep-candidate')root.querySelector<HTMLButtonElement>(`[data-candidate="${CSS.escape(button.dataset.candidate!)}"]`)?.focus({preventScroll:true});}}
 },{signal:controller.signal});
 return()=>{disposed=true;clearTimeout(queryTimer);candidateSeq++;excerptDispose?.();styleDispose?.();controller.abort();};
}
