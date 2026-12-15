import {guidedBank,guidedQuestion,guidedEligibility,normalizeGuidedValue,presentedQuestion,initialGuidedSession,choicesOf,type GuidedAnswer} from '../guided-bank.ts';
import {escapeHtml as esc,iconButton,announce,confirmRemoval,type StudyApi} from './dom.ts';
import {renderUiIcon} from './icons.js';
import type {OfflineStore} from './offline.ts';
import {memoryValue} from './memory-display.ts';
import {mountRepertoire as mountLegacyRepertoire} from './repertoire-view.ts';

type Route={view:'themes'|'question'|'reference'|'history'|'more';referenceId?:string;themeId?:string|null;plan?:string[];step?:number;fromHistory?:boolean;group?:string;scrollTop?:number;};
type Draft={itemId:string;value:unknown;baseRevision:number;variantId:string|null;updatedAt:string;pendingOperationId?:string};
type Workspace={route:Route;drafts:Record<string,Draft>;localReferences:Record<string,{id:string;theme_id:string|null}>;search:string;themeFilter:string;page:number;needsReconciliation?:boolean;paused?:Route;visitAnswers?:string[]};
type Options={initialRoute?:Route;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void;onBackChange?:(back:()=>void)=>void};
const stateLabels:Record<string,string>={answered:'Respondido',skipped:'Pulado',dont_know:'Não sei',dont_remember:'Não lembro',refused:'Prefiro não informar',deleted:'Resposta excluída'};
const themeIcons:Record<string,string>={cozinha:'recipe',musica:'audio',livros:'book-open',filmes:'film',jogos:'game',ideias:'idea',atividades:'clipboard-list',lugares:'landmark',pessoas:'account',estudos:'book-text'};
const answerOf=(m:any):GuidedAnswer=>({referenceId:m.guided_reference_id,questionId:m.provenance.questionId,questionVersion:m.provenance.questionVersion,state:m.semantic_state,value:m.value,variantId:m.provenance.variantId,themeId:m.provenance.themeId});

export async function mountRepertoire(root:HTMLElement,o:Options):Promise<()=>void>{
 root.setAttribute('aria-busy','true');
 const controller=new AbortController(),tag=crypto.randomUUID();let disposed=false,busy=false,epoch=0,items:any[]=[],themeItems:any[]=[],refs:any[]=[],pending:any[]=[],answerHistory:any[]=[],referencePrivate=false,menu=false,error='',savedNotice='',nextNotice='',legacyDispose:(()=>void)|undefined;
 const scroller=root.closest<HTMLElement>('.shell')??root;
 let chain:Promise<unknown>=Promise.resolve(),routeStack:Route[]=[];
 const workspace:Workspace=(await o.store.record('guided-workspace') as Workspace|null)??{route:{view:'themes'},drafts:{},localReferences:{},search:'',themeFilter:'',page:0};
 let route=o.initialRoute??workspace.route;
 const draftKey=(qid:string,ref=route.referenceId)=>`${ref}:${qid}:1`;
 const forgetReference=(id:string)=>{for(const key of Object.keys(workspace.drafts))if(key.startsWith(id+':'))delete workspace.drafts[key];delete workspace.localReferences[id];if(workspace.paused?.referenceId===id)delete workspace.paused;};
 const current=(qid:string)=>items.find(i=>i.provenance?.questionId===qid);
 const allAnswers=()=>[...items,...themeItems].map(answerOf);
 const enqueue=<T>(f:()=>Promise<T>)=>{const p=chain.then(f,f);chain=p.then(()=>undefined,()=>undefined);return p;};
 const saveWorkspace=()=>{if(route.view==='question')workspace.paused=structuredClone(route);return enqueue(()=>o.store.putRecord('guided-workspace',{...workspace,route:structuredClone(route),drafts:structuredClone(workspace.drafts)}));};
 const status=(message:string)=>{savedNotice=message;const node=root.querySelector<HTMLElement>('[data-guided-status]');if(node&&node.textContent!==message)node.textContent=message;};
 const draftError=()=>{error='Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta e tente novamente.';const node=root.querySelector<HTMLElement>('[data-guided-error]');if(node)node.textContent=error;};
 const themeName=(id:string|null|undefined)=>guidedBank.themes.find(t=>t.id===id)?.label??'Outra referência';
 const refName=()=>{const label=items.find(i=>i.provenance.questionId==='RGC-001'&&i.semantic_state==='answered');return label?String(label.value):'Referência sem identificação';};
 const scope=()=>({profileId:o.profileId,referenceId:route.referenceId!});
 const isPending=(qid:string)=>pending.some(op=>op.arguments.referenceId===route.referenceId&&op.arguments.questionId===qid);
 const readPending=async()=>{const operations=await o.store.operations();pending=operations.filter(op=>['local','pending','uncertain'].includes(op.state)&&op.task==='guided_answer_save');for(const [key,draft] of Object.entries(workspace.drafts))if(draft.pendingOperationId&&operations.some(op=>op.id===draft.pendingOperationId&&op.state==='confirmed'))delete workspace.drafts[key];
  const referenceOperations=operations.filter(op=>op.task==='guided_answer_save'&&op.arguments.referenceId===route.referenceId);
  if(savedNotice==='Confirmada neste aparelho; aguardando sincronização.'&&referenceOperations.length&&referenceOperations.every(op=>op.state==='confirmed'))status('Respostas sincronizadas.');
 };
 const overlay=()=>{for(const op of pending){const a=op.arguments,q=presentedQuestion(a.questionId,a.themeId,allAnswers(),a.referenceId);const item={id:a.itemId,profile_id:o.profileId,guided_reference_id:a.referenceId,question_key:`RG:${a.referenceId}:${a.questionId}:${a.questionVersion}`,semantic_state:a.state,value:a.value,private_only:a.privateOnly,revision:a.expectedRevision,pending:true,guided_active:true,provenance:{questionId:a.questionId,questionVersion:a.questionVersion,themeId:a.themeId,variantId:a.variantId,questionPrompt:q.prompt,questionOptions:q.options??[]}};if(a.referenceId===route.referenceId){const index=items.findIndex(i=>i.id===a.itemId);if(index<0)items.push(item);else items[index]=item;}if(q.scope==='theme'){themeItems=themeItems.filter(i=>i.provenance.questionId!==a.questionId);themeItems.push(item);}}};
 async function loadReference(){
  items=[];await readPending();
  try{const r=await o.api('guided_reference_get',scope());items=r.items;themeItems=r.themeAnswers??[];answerHistory=r.history??[];referencePrivate=r.reference.private_only;epoch=r.epoch;route.themeId=r.reference.theme_id;
   for(const item of items)if(item.semantic_state==='deleted')delete workspace.drafts[draftKey(item.provenance.questionId)];
   if(r.reference.deleted_at){forgetReference(route.referenceId!);route={view:'history'};savedNotice='';await saveWorkspace();error='Esta referência foi excluída. Seus rascunhos antigos foram retirados.';}
  }catch(e){const failure=e as any,unavailable=['NOT_FOUND','OFFLINE','TRANSPORT'].includes(failure.code)||[404,503].includes(failure.status)||e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);if(!workspace.localReferences[route.referenceId!]||!unavailable)throw e;}
  // The API read can reconcile the queue. Do not overlay its confirmed result
  // with the stale pending snapshot captured before that reconciliation.
  await readPending();overlay();
 }
 async function loadList(){
  const res=await o.api('guided_reference_list',{profileId:o.profileId,offset:workspace.page*10,limit:10,search:workspace.search,...(workspace.themeFilter?{themeId:workspace.themeFilter}:{})});refs=res.items;themeItems=res.themeAnswers??[];await readPending();
  for(const id of res.deletedReferenceIds??[])forgetReference(id);
  overlay();
  if(workspace.page===0)for(const op of pending.filter(p=>p.arguments.questionId==='RGC-001'&&p.arguments.state==='answered')){const a=op.arguments;if(refs.some(r=>r.id===a.referenceId)||workspace.themeFilter&&workspace.themeFilter!==a.themeId||workspace.search&&!String(a.value).toLocaleLowerCase().includes(workspace.search.toLocaleLowerCase()))continue;refs.push({id:a.referenceId,theme_id:a.themeId,label:a.value,pending:true});}
 }
 async function navigate(next:Route,push=true){
  if(disposed)return;if(push)route.scrollTop=scroller.scrollTop;await saveWorkspace();if(push){routeStack.push(structuredClone(route));history.replaceState({umGuided:tag,route},'');history.pushState({umGuided:tag,route:next},'');}
  if(next.view==='reference'&&route.view==='question'&&(route.step??0)+1>=route.plan!.length)delete workspace.paused;route=next;menu=false;error='';savedNotice=nextNotice;nextNotice='';if(next.referenceId)await loadReference();if(next.view==='history'||next.view==='themes')await loadList();await saveWorkspace();render(true);
 }
 let leaving=false;
 const leave=async()=>{if(leaving)return;leaving=true;try{await saveWorkspace();o.onExit();}catch(e){leaving=false;throw e;}};
 const back=()=>{if(o.initialRoute&&route.view===o.initialRoute.view&&route.referenceId===o.initialRoute.referenceId){void leave().catch(draftError);return;}if(menu){menu=false;render(false);root.querySelector<HTMLElement>('[data-action=rg-menu]')?.focus();return;}if(route.view==='themes'){void leave().catch(draftError);return;}if(routeStack.length){history.back();return;}if(route.view==='question'||route.view==='more')void navigate({view:'reference',referenceId:route.referenceId,themeId:route.themeId,fromHistory:route.fromHistory},false);else if(route.view==='reference')void navigate({view:route.fromHistory?'history':'themes'},false);else if(route.view==='history')void navigate({view:'themes'},false);else void leave().catch(draftError);};
 o.onBackChange?.(back);
 history.replaceState({umGuided:tag,route},'');
 const valueFor=(qid:string)=>workspace.drafts[draftKey(qid)]?.value??current(qid)?.value??(guidedQuestion(qid)?.type==='multi'?[]:'');
 const updateDraft=(qid:string,value:unknown)=>{const key=draftKey(qid),old=workspace.drafts[key],q=presentedQuestion(qid,route.themeId??null,allAnswers(),route.referenceId!);workspace.drafts[key]={itemId:old?.itemId??current(qid)?.id??crypto.randomUUID(),value,baseRevision:old?.baseRevision??current(qid)?.revision??0,variantId:old?.variantId??q.variantId,updatedAt:new Date().toISOString()};void saveWorkspace().then(()=>status('Rascunho guardado neste aparelho.')).catch(draftError);};
 const button=(label:string,action:string,extra='')=>action==='rg-theme'?`<button type="button" data-action="${action}" ${extra}>${esc(label)}</button>`:`<button type="button" class="icon-button icon-button--labeled" ${extra.includes('aria-label=')?'':`aria-label="${esc(label)}"`} data-action="${action}" ${extra}>${renderUiIcon(action.includes('delete')?'trash':action.includes('save')?'ready-state':action.includes('back')?'arrow-left':'more')}<span class="icon-button__label">${esc(label)}</span></button>`;
 function questionHtml(){
  const qid=route.plan![route.step??0],q=presentedQuestion(qid,route.themeId??null,allAnswers(),route.referenceId!),value=valueFor(qid),old=current(qid),disabled=isPending(qid)||busy?'disabled':'';
  let fields='';
  if(q.type==='short_text')fields=`<label class="field">Sua resposta (opcional)<input data-guided-text maxlength="2000" value="${esc(value)}" ${disabled}></label>`;
  else if(q.type==='long_text')fields=`<label class="field">Seu relato (opcional)<textarea data-guided-text maxlength="20000" ${disabled}>${esc(value)}</textarea></label>`;
  else{
   fields=`<fieldset><legend>${q.type==='multi'?'Você pode marcar mais de uma opção.':'Escolha uma opção, se quiser.'}</legend>${q.options!.map(opt=>`<label class="option"><input type="${q.type==='multi'?'checkbox':'radio'}" name="guided-choice" data-guided-choice value="${esc(opt.id)}" ${(q.type==='single'?value===opt.id:choicesOf(value).includes(opt.id))?'checked':''} ${disabled}> <span>${esc(opt.label)}</span></label>`).join('')}</fieldset>`;
   if(q.allow_custom)fields+=`<label class="field">Uma alternativa sua (opcional)<input data-guided-custom maxlength="2000" value="${esc(value&&typeof value==='object'&&!Array.isArray(value)?(value as any).custom??'':'')}" ${disabled}></label>`;
  }
  const draft=workspace.drafts[draftKey(qid)],conflict=draft&&((old&&!old.pending&&draft.baseRevision!==old.revision)||draft.variantId!==q.variantId);
  return `<p class="field-hint">${esc(themeName(route.themeId))} · Etapa ${(route.step??0)+1} de ${route.plan!.length} desta sessão</p><h1 tabindex="-1">${esc(q.prompt)}</h1>${q.hint?`<p>${esc(q.hint)}</p>`:''}${old?`<p class="field-hint">${esc(stateLabels[old.semantic_state]??old.semantic_state)}${old.pending?' · aguardando sincronização':''}</p>`:''}${conflict?`<aside class="notice"><p>A resposta ou a pergunta mudou. Compare seu rascunho com o enunciado e a resposta atuais antes de confirmar.</p><p class="memory-answer">${esc(old?memoryValue(old):'Ainda não há resposta confirmada.')}</p>${button('Conferi; usar meu rascunho nesta versão','rg-reconcile')}</aside>`:''}${fields}<div class="submit-row">${iconButton('ready-state','Confirmar resposta e continuar','rg-confirm',disabled+(conflict?' disabled':''))}${iconButton('more','Outras opções desta pergunta','rg-menu',`aria-expanded="${menu}" aria-controls="guided-options"`)}</div>${menu?`<div id="guided-options" class="guided-options" role="group" aria-label="Outras opções">${button('Pular esta pergunta','rg-absence','data-state="skipped"')}${button('Não sei','rg-absence','data-state="dont_know"')}${button('Não lembro','rg-absence','data-state="dont_remember"')}${button('Prefiro não informar','rg-absence','data-state="refused"')}${old?button('Continuar sem alterar a resposta','rg-next'):''}${old&&old.semantic_state!=='deleted'?button('Excluir esta resposta e seus derivados','rg-delete-answer'):''}${button('Pausar e voltar aos temas','rg-themes')}${button('Voltar ao estudo','rg-exit')}</div>`:''}`;
 }
 function referenceHtml(){
  // An old concrete answer is not evidence for a different newly selected prompt.
  // Offer the new variant once; absence/refusal in the current variant remains final.
  const oldConcrete=current('RGC-008'),newVariant=presentedQuestion('RGC-008',route.themeId??null,allAnswers(),route.referenceId!).variantId;
  const engine=guidedEligibility(route.referenceId!,route.themeId??null,allAnswers().filter(a=>a.questionId!=='RGC-008')),
   concrete=engine.eligible('RGC-008')&&(!oldConcrete||oldConcrete.provenance.variantId!==newVariant),support=!engine.eligible('RGC-008')&&!current('RGC-012');
  return `<h1 tabindex="-1">${esc(refName())}</h1><p>Você pode concluir por aqui. Nenhuma referência será compartilhada automaticamente.</p>${concrete?`<article class="card"><h2>Uma parte que você lembra</h2><p>${esc(presentedQuestion('RGC-008',route.themeId??null,allAnswers(),route.referenceId!).prompt)}</p>${button('Acrescentar esta parte','rg-detail','data-question="RGC-008"')}</article>`:support?`<p>Não é necessário lembrar outros detalhes.</p>${button('Escolher um apoio para reconhecer','rg-detail','data-question="RGC-012"')}`:''}<div class="toolbar">${button('Concluir','rg-themes')}${button('Acrescentar outra referência','rg-add')}${iconButton('more','Consultar respostas e outras opções','rg-menu',`aria-expanded="${menu}"`)}</div>${menu?`<div class="guided-options"><h2>Suas respostas</h2>${items.map(i=>`<article class="card"><p>${esc(i.provenance.questionPrompt)}</p><p>${esc(stateLabels[i.semantic_state]??i.semantic_state)}${i.pending?' · aguardando sincronização':''}${i.guided_active===false?' · fora do ramo atual':''}</p><p class="memory-answer">${esc(memoryValue(i))}</p>${i.semantic_state!=='deleted'?button('Consultar ou editar','rg-edit',`data-question="${esc(i.provenance.questionId)}"`):''}</article>`).join('')}${answerHistory.length?`<details><summary>Versões anteriores das respostas</summary>${answerHistory.map(h=>`<article class="card"><p>${esc(h.provenance.questionPrompt)}</p><p>${esc(stateLabels[h.state]??h.state)}</p><p class="memory-answer">${esc(memoryValue({...h,question_key:'',revision:h.revision}))}</p></article>`).join('')}</details>`:''}<label class="option"><input type="checkbox" data-guided-private ${referencePrivate?'checked':''}>Manter esta referência somente para mim</label>${button('Salvar privacidade','rg-private')}<p>Alterar a privacidade retira autorizações e conteúdos dependentes. Liberar a referência não a compartilha automaticamente.</p>${button('Escolher um aprofundamento','rg-more')}${button('Excluir esta referência e seus derivados','rg-delete')}${button('Voltar ao estudo','rg-exit')}</div>`:''}`;
 }
 function moreHtml(){
  const engine=guidedEligibility(route.referenceId!,route.themeId??null,allAnswers()),r=guidedBank.recommended_routes;
  const theme=r.optional_blocks.find(t=>t.theme_id===route.themeId);
  const groups=[{id:'history',label:r.history_optional.label,ids:r.history_optional.candidate_ids},{id:'relation',label:r.relation_optional.label,ids:r.relation_optional.candidate_ids},{id:'story',label:r.story_optional.label,ids:r.story_optional.candidate_ids},{id:'support',label:r.context_support_optional.label,ids:r.context_support_optional.candidate_ids},...(theme?[{id:'theme',label:'Mais sobre '+themeName(route.themeId),ids:[theme.reference_kind_id,...theme.familiarity_candidate_ids]},{id:'theme-relations',label:'Relações neste tema',ids:theme.relation_candidate_ids},{id:'theme-details',label:'Detalhes deste tema',ids:theme.detail_candidate_ids}]:[])];
  const eligible=(ids:string[])=>ids.filter(id=>engine.eligible(id)&&!current(id)&&!(workspace.visitAnswers?.includes(draftKey('RGC-007'))&&theme?.familiarity_candidate_ids.includes(id)));
  const selected=groups.find(g=>g.id===route.group);
  return `<h1 tabindex="-1">${esc(selected?.label??'Escolher um aprofundamento')}</h1><p>Escolha somente o que quiser contar. Cada complemento abre uma pergunta e termina com uma nova escolha.</p>${selected?eligible(selected.ids).map(id=>button(presentedQuestion(id,route.themeId??null,allAnswers(),route.referenceId!).prompt,'rg-detail',`data-question="${esc(id)}"`)).join('')||'<p>Nenhuma pergunta adicional neste ramo.</p>':groups.filter(g=>eligible(g.ids).length).map(g=>button(g.label,'rg-more',`data-group="${g.id}"`)).join('')}`;
 }
 const historyHtml=()=>`<h1 tabindex="-1">Minhas referências</h1><label class="field">Buscar referência<input type="search" data-guided-search value="${esc(workspace.search)}"></label><label class="field">Tema<select data-guided-filter aria-label="Tema"><option value="">Todos os temas</option>${guidedBank.themes.map(t=>`<option value="${esc(t.id)}" ${workspace.themeFilter===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}</select></label><div data-guided-results>${refs.map((r,i)=>`<article class="card"><h2>${esc(r.label)}</h2><p>${esc(themeName(r.theme_id))}${r.pending?' · aguardando sincronização':''}</p>${button('Abrir referência','rg-open',`data-ref="${esc(r.id)}" data-theme="${esc(r.theme_id??'')}" aria-label="Abrir referência ${i+1}: ${esc(r.label)}"`)}</article>`).join('')||'<p>Nenhuma referência nesta busca.</p>'}</div><div class="toolbar" data-guided-pagination>${iconButton('arrow-left','Referências anteriores','rg-previous',workspace.page?'':'disabled')}<span>Página ${workspace.page+1}</span>${iconButton('arrow-right','Mais referências','rg-next-page',refs.length>=10?'':'disabled')}</div>`;
 function render(focus=false){
  if(disposed)return;let body='';
  if(route.view==='themes')body=`<h1 tabindex="-1">Seu repertório</h1><p>Por onde você gostaria de começar? Escolha um tema ou volte ao estudo. Tudo aqui é opcional.</p>${workspace.paused?button('Retomar minha sessão','rg-resume'):''}<div class="guided-themes">${guidedBank.themes.map(t=>`<button type="button" class="guided-theme" data-action="rg-theme" data-theme="${esc(t.id)}">${renderUiIcon(themeIcons[t.id])}<span>${esc(t.label)}</span></button>`).join('')}${button('Outra referência','rg-theme')}</div><div class="toolbar">${iconButton('list','Consultar minhas referências','rg-history')}${iconButton('book-open','Respostas anteriores e privacidade','rg-legacy')}</div><p class="field-hint">Pessoas podem ser mencionadas pela relação ou por apelido. Você controla o uso das respostas.</p><a href="https://github.com/fabio-ara/Um/blob/main/docs/privacidade.md" target="_blank" rel="noopener">Privacidade e pedidos sobre dados</a>`;
  if(route.view==='question')body=questionHtml();
  if(route.view==='reference')body=referenceHtml();
  if(route.view==='more')body=moreHtml();
  if(route.view==='history')body=historyHtml();
  root.innerHTML=`<section class="repertoire-view guided-repertoire">${body}<p data-guided-error role="alert">${esc(error)}</p><p data-guided-status class="statusline" role="status">${esc(savedNotice)}</p></section>`;
  root.setAttribute('aria-busy','false');
  if(focus){root.querySelector<HTMLElement>('h1')?.focus({preventScroll:true});scroller.scrollTop=route.scrollTop??0;}
 }
 async function start(themeId:string|null){
  const id=crypto.randomUUID();workspace.localReferences[id]={id,theme_id:themeId};items=[];
  await navigate({view:'question',referenceId:id,themeId,plan:initialGuidedSession(themeId,allAnswers(),id),step:0});
 }
 async function advance(){
  if(route.fromHistory&&route.plan?.length===1&&routeStack.at(-1)?.view==='reference'){history.back();return;}
  if((route.step??0)+1<route.plan!.length)await navigate({...route,step:(route.step??0)+1});
  else await navigate({view:'reference',referenceId:route.referenceId,themeId:route.themeId,fromHistory:route.fromHistory});
 }
 async function confirm(state='answered'){
  if(busy)return;const qid=route.plan![route.step??0];if(isPending(qid)){status('Esta resposta aguarda sincronização. Você pode continuar nas outras perguntas.');return;}
  const q=presentedQuestion(qid,route.themeId??null,allAnswers(),route.referenceId!),prior=current(qid),draft=workspace.drafts[draftKey(qid)];
  let value=null;if(state==='answered')value=normalizeGuidedValue(q,valueFor(qid));
  if(state!=='deleted'&&draft&&((prior&&!prior.pending&&draft.baseRevision!==prior.revision)||draft.variantId!==q.variantId))throw Error('Confira a alteração da pergunta ou da resposta antes de confirmar.');
  const intent={operationId:crypto.randomUUID(),...scope(),itemId:draft?.itemId??prior?.id??crypto.randomUUID(),expectedRevision:draft?.baseRevision??prior?.revision??0,expectedEpoch:epoch,bankId:guidedBank.bank_id,bankVersion:guidedBank.version,questionId:qid,questionVersion:q.version,themeId:route.themeId??null,variantId:q.variantId,state,value,privateOnly:prior?.private_only??false};
  // Draft + immutable confirmation must reach durable storage before moving on.
  busy=true;
  try{await saveWorkspace();const receipt=await o.api('guided_answer_save',intent);if(receipt.status==='confirmed'){delete workspace.drafts[draftKey(qid)];epoch=receipt.result.epoch;}else if(state==='answered'){workspace.drafts[draftKey(qid)]={itemId:intent.itemId,value,baseRevision:intent.expectedRevision,variantId:q.variantId,updatedAt:new Date().toISOString(),pendingOperationId:intent.operationId};}workspace.visitAnswers=[...new Set([...(workspace.visitAnswers??[]),draftKey(qid)])];await saveWorkspace();await readPending();busy=false;nextNotice=receipt.status==='confirmed'?'Resposta confirmada.':'Confirmada neste aparelho; aguardando sincronização.';await advance();}
  catch(e){try{await loadReference();}catch{}throw e;}finally{busy=false;}
 }
 async function click(event:Event){
  const el=(event.target as HTMLElement).closest<HTMLElement>('[data-action^="rg-"]');if(!el||busy)return;const a=el.dataset.action;
  try{
   error='';
   if(a==='rg-resume'&&workspace.paused)await navigate(workspace.paused);
   else if(a==='rg-theme')await start(el.dataset.theme??null);
   else if(a==='rg-menu'){menu=!menu;render();if(menu)root.querySelector<HTMLElement>('.guided-options button')?.focus();}
   else if(a==='rg-confirm')await confirm();
   else if(a==='rg-absence')await confirm(el.dataset.state!);
   else if(a==='rg-delete-answer'&&await confirmRemoval('Excluir esta resposta, seu histórico e os conteúdos que dependem dela?',el,controller.signal))await confirm('deleted');
   else if(a==='rg-next')await advance();
   else if(a==='rg-reconcile'){const qid=route.plan![route.step??0],d=workspace.drafts[draftKey(qid)];if(d){d.baseRevision=current(qid)?.revision??0;d.variantId=presentedQuestion(qid,route.themeId??null,allAnswers(),route.referenceId!).variantId;await saveWorkspace();render();}}
   else if(a==='rg-history'){await navigate({view:'history'});}
   else if(a==='rg-themes')await navigate({view:'themes'});
   else if(a==='rg-exit')await leave();
   else if(a==='rg-add')await start(route.themeId??null);
   else if(a==='rg-open'){workspace.visitAnswers=[];await navigate({view:'reference',referenceId:el.dataset.ref,themeId:el.dataset.theme||null,fromHistory:true});}
   else if(a==='rg-detail'||a==='rg-edit')await navigate({...route,view:'question',plan:[el.dataset.question!],step:0});
   else if(a==='rg-more')await navigate({...route,view:'more',group:el.dataset.group});
   else if(a==='rg-previous'||a==='rg-next-page'){workspace.page+=a==='rg-previous'?-1:1;await loadList();await saveWorkspace();render(true);}
   else if(a==='rg-private'){const desired=root.querySelector<HTMLInputElement>('[data-guided-private]')!.checked;const receipt=await o.api('guided_reference_privacy',{...scope(),operationId:crypto.randomUUID(),expectedEpoch:epoch,privateOnly:desired});if(receipt.status!=='confirmed')throw Error('Privacidade aguardando confirmação da conexão.');await loadReference();status(receipt.result.unchanged?'Sua privacidade já está salva.':'Privacidade salva.');render();}
   else if(a==='rg-delete'&&await confirmRemoval('Excluir esta referência, suas respostas e os conteúdos que dependem dela?',el,controller.signal)){
    const receipt=await o.api('guided_reference_delete',{...scope(),operationId:crypto.randomUUID(),expectedEpoch:epoch});
    if(receipt.status!=='confirmed')throw Error('A exclusão aguarda conexão para confirmação.');
    for(const key of Object.keys(workspace.drafts))if(key.startsWith(route.referenceId+':'))delete workspace.drafts[key];delete workspace.localReferences[route.referenceId!];await navigate({view:'history'});
   }else if(a==='rg-legacy'){
    await saveWorkspace();legacyDispose=await mountLegacyRepertoire(root,{profileId:o.profileId,api:o.api,store:o.store,initialView:'history',onBackChange:o.onBackChange,onExit:()=>{legacyDispose?.();legacyDispose=undefined;o.onBackChange?.(back);render(true);}});
   }
  }catch(e){error=(e as Error).message;render();announce(error);}
 }
 root.addEventListener('click',event=>void click(event),{signal:controller.signal});
 root.addEventListener('input',event=>{
  const el=event.target as HTMLInputElement;if(legacyDispose)return;
  if(el.matches('[data-guided-search]')){workspace.search=el.value;workspace.page=0;void enqueue(async()=>{await loadList();if(route.view!=='history')return;const fragment=document.createElement('section');fragment.innerHTML=historyHtml();for(const selector of ['[data-guided-results]','[data-guided-pagination]'])root.querySelector(selector)?.replaceWith(fragment.querySelector(selector)!);}).then(()=>saveWorkspace()).catch(draftError);return;}
  if(route.view!=='question')return;const qid=route.plan![route.step??0];
  if(el.matches('[data-guided-text]'))updateDraft(qid,el.value);
  if(el.matches('[data-guided-custom]')){const q=guidedQuestion(qid)!;const choices=choicesOf(valueFor(qid)).filter(id=>!q.options?.some(o=>o.id===id&&o.exclusive));for(const input of root.querySelectorAll<HTMLInputElement>('[data-guided-choice]'))if(!choices.includes(input.value))input.checked=false;updateDraft(qid,{choices,custom:el.value});}
 },{signal:controller.signal});
 root.addEventListener('change',event=>{
  const el=event.target as HTMLInputElement;
  if(el.matches('[data-guided-filter]')){workspace.themeFilter=el.value;workspace.page=0;void loadList().then(()=>saveWorkspace()).then(()=>render()).catch(draftError);return;}
  if(!el.matches('[data-guided-choice]')||route.view!=='question')return;
  const qid=route.plan![route.step??0],q=guidedQuestion(qid)!;
  if(q.type==='single'){updateDraft(qid,el.value);return;}
  const selected=q.options!.find(opt=>opt.id===el.value)!,custom=root.querySelector<HTMLInputElement>('[data-guided-custom]');
  if(el.checked){for(const input of root.querySelectorAll<HTMLInputElement>('[data-guided-choice]'))if(input!==el&&(selected.exclusive||q.options!.some(opt=>opt.id===input.value&&opt.exclusive)))input.checked=false;if(selected.exclusive&&custom)custom.value='';}
  const choices=[...root.querySelectorAll<HTMLInputElement>('[data-guided-choice]:checked')].map(i=>i.value);updateDraft(qid,custom?.value?{choices,custom:custom.value}:choices);
 },{signal:controller.signal});
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu){menu=false;render();root.querySelector<HTMLElement>('[data-action=rg-menu]')?.focus();event.preventDefault();}},{signal:controller.signal});
 window.addEventListener('popstate',event=>{if(disposed)return;if(event.state?.umGuided===tag){routeStack.pop();void navigate(event.state.route,false).catch(draftError);}else void leave().catch(draftError);},{signal:controller.signal});
 window.addEventListener('online',()=>{if(!busy&&!disposed)void (route.referenceId?loadReference():route.view==='history'?loadList():Promise.resolve()).then(()=>render()).catch(()=>status('Conecte-se para sincronizar suas respostas.'));},{signal:controller.signal});
 window.addEventListener('um-sync-complete',event=>{if((event as CustomEvent).detail?.profileId!==o.profileId||busy||disposed)return;void (route.referenceId?loadReference():route.view==='history'?loadList():readPending()).then(()=>render()).catch(()=>status('Conecte-se para conferir suas respostas.'));},{signal:controller.signal});
 window.addEventListener('um-memory-invalidated',event=>{if((event as CustomEvent).detail?.profileId!==o.profileId||busy||disposed)return;workspace.needsReconciliation=true;void (route.referenceId?loadReference():loadList()).then(()=>saveWorkspace()).then(()=>render()).catch(()=>status('As referências mudaram. Confira seu rascunho antes de confirmar.'));},{signal:controller.signal});
 window.addEventListener('um-flush',()=>void saveWorkspace().catch(draftError),{signal:controller.signal});
 try{epoch=Number((await o.api('memory_epoch_get',{profileId:o.profileId})).epoch);if(route.referenceId)await loadReference();if(route.view==='history'||route.view==='themes')await loadList();render();}catch(e){error=(e as Error).message;render();}
 return()=>{disposed=true;controller.abort();legacyDispose?.();};
}
