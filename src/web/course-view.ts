import {entryKindLabel} from '../entry-labels.ts';
import {renderPreparationEntryBody} from './preparation-excerpt-view.ts';
import {renderUiIcon as commandIcon} from './icons.js';
import {mountResetRecovery} from './reset-recovery-view.ts';
import {correctOptions,gradeActivity,type ActivityAnswer} from '../activity-answer.ts';
import {studyGroups} from './group-view.ts';
import {discourseSettings,discourseQuestion} from './discourse-view.ts';
import {pendingRetrieval,retrievalVariants} from '../course-retrieval.ts';
import './course-view.css';
import './course-renderer.css';
import {escapeHtml as esc,iconButton,sheetHeader,showSheet,announce,confirmRemoval,type StudyApi} from './dom.ts';
import {renderCourseBlocks,renderCourseMarkdown} from './course-renderer.ts';
import {parsePageInput,reconcileTab,type ReaderTab as Tab} from './course-navigation.ts';
import type {CoursePackage,CourseScreen,CourseActivity} from '../course-contracts.ts';
import type {OfflineStore} from './offline.ts';

export async function mountCourseWorkspace(root:HTMLElement,options:{courseId:string;editionId?:string;profileId:string;api:StudyApi;store:OfflineStore;onSync?:()=>Promise<string>}){
 const {api,store}=options,controller=new AbortController(),{signal}=controller;
 let tabs=(await store.record('course-tabs') as Tab[]|null)??[],active:string|null=null,courseId=options.courseId,publicationRevision=0,mode:'index'|'reader'|'review'|'marks'='index',disposed=false,busy=false;
 let pendingEvents:Promise<unknown>=Promise.resolve();
 const discoursePreferences=new Map<string,any>(),discourseResponses=new Map<string,any[]>(),discourseIds=new Map<string,string>();
 const groups=studyGroups(api,signal,text=>{const node=root.querySelector<HTMLElement>('.course-group-status');if(node){node.textContent=text;node.title=text;}});
 const packages=new Map<string,CoursePackage>(),progress=new Map<string,any>(),visiting=new Set<string>();
 const packageKey=(id:string,revision:number)=>id+':'+revision;
 const packageFor=(t:Tab)=>packages.get(packageKey(t.courseId,t.revision))!;
 const selectedPackage=()=>packages.get(packageKey(courseId,publicationRevision))!;
 const progressKey=(pkg:CoursePackage)=>pkg.editionId??pkg.courseId;
 async function load(id:string,revision?:number,editionId?:string){const r=await api('course_get',{courseId:id,...(revision?{publicationRevision:revision}:{}),...(editionId?{editionId}:{})});if(!r.package)throw Error('Esta edição ainda está em preparação.');const pkg=r.package as CoursePackage;
  const [study,settings,responses]=await Promise.all([api('course_study_get',{courseId:id,...(pkg.editionId?{editionId:pkg.editionId}:{})}),api('discourse_settings_get',{courseId:id}),api('discourse_responses',{courseId:id,editionId:pkg.editionId}),groups.load(id,r.course?.preparation_id)]);
  packages.set(packageKey(id,pkg.revision),pkg);progress.set(progressKey(pkg),study.data);discoursePreferences.set(id,settings);discourseResponses.set(progressKey(pkg),responses.items);return pkg;}
 const rememberedEdition=await store.record('course-last-edition:'+courseId) as string|null;
 try{publicationRevision=(await load(courseId,undefined,options.editionId??rememberedEdition??undefined)).revision;}
 catch(e){if(options.editionId||!rememberedEdition||![403,404].includes((e as any).status))throw e;await store.putRecord('course-last-edition:'+courseId,null);publicationRevision=(await load(courseId)).revision;}
 // Restore each topic within its own edition, including that edition's latest
 // technical correction. Source tabs keep the exact publication they cited.
 const restored:Tab[]=[],deferred:Tab[]=[];
 const latestEditions=new Map<string,CoursePackage>([...packages.values()].map(p=>[p.courseId+':'+p.editionId,p]));
 for(const t of tabs){try{
  let pkg:CoursePackage;
  if(t.kind==='source')pkg=packages.get(packageKey(t.courseId,t.revision))??await load(t.courseId,t.revision,t.editionId);
  else{
   const editionId=t.editionId??(packages.get(packageKey(t.courseId,t.revision))??await load(t.courseId,t.revision)).editionId;
   const key=t.courseId+':'+editionId;pkg=latestEditions.get(key)??await load(t.courseId,undefined,editionId);latestEditions.set(key,pkg);
  }
  const valid=reconcileTab(t,pkg);if(valid)restored.push(valid);
 }catch(e){if(![401,403,404].includes((e as any).status))deferred.push(t);}}
 tabs=restored;
 const persistTabs=()=>disposed?Promise.resolve():store.putRecord('course-tabs',[...tabs,...deferred]);
 await persistTabs();
 root.classList.add('course-main');
 root.innerHTML=`<section class="course-workspace"><div class="course-tabbar"><div class="course-tabbar-controls">${iconButton('cloud','Sincronizar','c-sync','',{iconOnly:true})}<div class="course-tablist" role="tablist" aria-label="Índice, assuntos e fontes"><button type="button" role="tab" class="course-index-tab icon-button icon-button--labeled" data-action="c-index" aria-controls="course-panel" aria-label="Índice">${commandIcon('book-open')}<span class="icon-button__label">Índice</span></button><div class="course-tabs" role="presentation"></div></div></div></div><div id="course-panel" class="course-reading" role="tabpanel" tabindex="-1"><div class="course-content"></div></div><footer class="course-footer"><div class="course-footer-controls">${iconButton('arrow-left','Tela anterior','c-prev','',{visibleLabel:'Anterior'})}<div class="course-position"></div>${iconButton('bookmark','Marcar tela','c-bookmark','',{visibleLabel:'Marcar'})}${iconButton('arrow-right','Próxima tela','c-next','',{visibleLabel:'Próxima'})}<p class="course-group-status" aria-label="Posição compartilhada"></p></div></footer><dialog class="course-sync" aria-labelledby="sync-title">${sheetHeader('Conexão e dados locais','sync-title',iconButton('close','Fechar conexão','c-sync-close','',{iconOnly:true}))}<p class="course-sync-message" role="status"></p></dialog><dialog class="course-context" aria-labelledby="context-title">${sheetHeader('Contexto e orientações desta edição','context-title',iconButton('close','Fechar','c-context-close','',{iconOnly:true}))}<div class="context-body"></div></dialog><p class="course-status sr-only" role="status"></p></section>`;
 const reading=root.querySelector<HTMLElement>('.course-reading')!,content=root.querySelector<HTMLElement>('.course-content')!,tabstrip=root.querySelector<HTMLElement>('.course-tabs')!,tabbar=root.querySelector<HTMLElement>('.course-tablist')!,position=root.querySelector<HTMLElement>('.course-position')!;
 const current=()=>tabs.find(t=>t.id===active);
 const button=(action:string)=>root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
 const save=async()=>{const t=current();if(t&&mode==='reader')t.scroll=reading.scrollTop;await persistTabs();};
 const screenFor=(tab:Tab)=>packageFor(tab)?.screens.find(s=>s.id===tab.screenId);
 const percent=(pkg:CoursePackage,ids:string[])=>{const data=progress.get(progressKey(pkg))||{};return Math.round(ids.filter(id=>data.visited?.[`${id}:${pkg.screenHashes[id]}`]).length/Math.max(1,ids.length)*100);};
 function event(kind:'position'|'visited'|'bookmark'|'attempt'|'retrieval',t:Tab,screen:CourseScreen,extra={}){const id=t.courseId,pkg=packageFor(t);const operation={operationId:crypto.randomUUID(),courseId:id,publicationRevision:pkg.revision,event:{kind,screenId:screen.id,...extra}};const result=pendingEvents.then(async()=>{if(disposed)throw Error('Este estudo foi fechado.');const result=await api('course_study_event',operation);try{const state=await api('course_study_get',{courseId:id,...(pkg.editionId?{editionId:pkg.editionId}:{})});if(!disposed)progress.set(progressKey(pkg),state.data);}catch{if(!disposed)announce('Alteração registrada. Conecte-se para atualizar o acompanhamento.');}return result;});pendingEvents=result.catch(()=>{});return result;}

 function pageOf(t:Tab){const ids=packageFor(t)?.plan.topics.find(x=>x.id===t.topicId)?.screenIds??[];return {index:ids.indexOf(t.screenId??''),ids};}
 const retrievalFeedback=new Map<string,{variantId:string;condition:string;correct?:boolean}>();
 function offered(t:Tab){return t.kind==='topic'&&!t.review?pendingRetrieval(progress.get(progressKey(packageFor(t)))??{},packageFor(t),t.screenId!):[];}
 function retrievalPanel(t:Tab){const last=retrievalFeedback.get(t.id),q=last?retrievalVariants(packageFor(t)).find(v=>v.id===last.variantId):offered(t)[0];if(!q)return '';
  return `<section class="course-retrieval"><h1>Retomada</h1>${last?`<h2>${last.condition==='help'?'Ajuda solicitada':last.correct?'Resposta correta':'Confira as distinções'}</h2>${q.options.map(o=>`<p><strong>${esc(o.text)}${correctOptions(q).includes(o.id)?' ✓':''}</strong> — ${esc(o.feedback)}</p>`).join('')}<button type="button" data-action="c-retrieval-dismiss" aria-label="Continuar" class="icon-button icon-button--labeled">${commandIcon('arrow-right')}<span class="icon-button__label">Continuar</span></button>`:`<p>Tente lembrar antes de consultar a explicação. Você também pode pedir ajuda ou continuar.</p><form><fieldset><legend>${esc(q.prompt)}</legend>${q.selection==='multiple'?'<p>Marque todas as alternativas corretas. O conjunto deve estar completo e sem opções incorretas.</p>':''}${q.options.map(o=>`<label class="option"><input type="${q.selection==='multiple'?'checkbox':'radio'}" name="retrieval-answer" value="${esc(o.id)}">${esc(o.text)}</label>`).join('')}</fieldset><div class="submit-row"><button type="button" data-action="c-retrieval" data-choice="answer" data-variant="${q.id}" aria-label="Responder" class="icon-button icon-button--labeled">${commandIcon('ready-state')}<span class="icon-button__label">Responder</span></button><button type="button" data-action="c-retrieval" data-choice="help" data-variant="${q.id}" aria-label="Pedir ajuda" class="icon-button icon-button--labeled">${commandIcon('help')}<span class="icon-button__label">Pedir ajuda</span></button><button type="button" data-action="c-retrieval" data-choice="continue" data-variant="${q.id}" aria-label="Continuar sem responder" class="icon-button icon-button--labeled">${commandIcon('arrow-right')}<span class="icon-button__label">Continuar sem responder</span></button></div></form>`}</section>`;
 }
 function activityFor(t:Tab){const s=screenFor(t);return t.review?(retrievalVariants(packageFor(t)).find(v=>v.id===t.reviewActivityId)??s?.reviewActivity??s?.activity):s?.activity;}
 function concealedRecall(t:Tab){const q=activityFor(t);return !!q&&q.kind==='recall'&&!(t.review?t.feedback?.[feedbackKey(q,t)]:progress.get(progressKey(packageFor(t)))?.responses?.[feedbackKey(q,t)]);}
 function visibleTabTitle(t:Tab){return offered(t).length||retrievalFeedback.has(t.id)?'Retomada':t.kind==='topic'&&concealedRecall(t)?'Recuperação de memória':t.title;}
 function tabTitle(t:Tab){const peers=tabs.filter(x=>x.courseId===t.courseId&&x.kind===t.kind&&x.title===t.title);return `${visibleTabTitle(t)}${t.kind==='topic'?' · p. '+(pageOf(t).index+1):''} · ${packageFor(t)?.title??'Curso'} · ${packageFor(t)?.editionTitle??'Edição 1'}${peers.length>1?' · aba '+(peers.indexOf(t)+1):''}`;}
 function revealActiveTab(){tabstrip.querySelector<HTMLElement>('[aria-selected=true]')?.closest('.course-tab')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function drawTabs(){
  const isIndex=mode==='index';button('c-index').setAttribute('aria-selected',String(isIndex));button('c-index').tabIndex=isIndex?0:-1;
  tabstrip.innerHTML=tabs.map(t=>{const title=tabTitle(t),selected=active===t.id&&mode==='reader';return `<div class="course-tab" role="presentation"><button type="button" role="tab" aria-selected="${selected}" tabindex="${selected?0:-1}" aria-controls="course-panel" aria-label="${esc(title)}" title="${esc(title)}" data-action="c-tab" data-id="${t.id}"><span class="course-tab-name">${esc(visibleTabTitle(t))}</span><small>Edição ${packageFor(t)?.editionOrdinal??1} · ${t.kind==='topic'?'p. '+(pageOf(t).index+1)+' · ':''}${esc(packageFor(t)?.title??'Curso')}</small></button>${iconButton('close','Fechar '+title,'c-close',`data-id="${t.id}"`,{iconOnly:true})}</div>`;}).join('');revealActiveTab();
  reading.setAttribute('role',mode==='reader'||mode==='index'?'tabpanel':'region');
  reading.setAttribute('aria-label',mode==='reader'&&current()?tabTitle(current()!):mode==='review'?'Revisar erros':mode==='marks'?'Marcações':'Índice do curso');
 }
 function feedbackKey(q:CourseActivity,t:Tab){return `${t.screenId}:${packageFor(t)!.screenHashes[t.screenId!]}:${q.id}`;}
 function activity(q:CourseActivity,t:Tab){const key=feedbackKey(q,t),feedback=t.review?t.feedback?.[key]:progress.get(progressKey(packageFor(t)))?.responses?.[key];return `<form class="course-activity"><fieldset><legend>${esc(q.prompt)}</legend>${q.selection==='multiple'?'<p>Marque todas as alternativas corretas. O conjunto deve estar completo e sem opções incorretas.</p>':''}${q.options.map(o=>`<label class="option"><input type="${q.selection==='multiple'?'checkbox':'radio'}" name="answer" value="${esc(o.id)}" ${(feedback?.optionIds??[feedback?.optionId]).includes(o.id)?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</fieldset><div class="submit-row">${iconButton('ready-state','Responder atividade','c-answer')}</div>${feedback?`<section class="course-feedback" aria-label="Retorno da atividade"><h3>${feedback.correct?'Resposta correta':'Confira as alternativas'}</h3>${q.options.map(o=>`<p><strong>${esc(o.text)}${correctOptions(q).includes(o.id)?' ✓':''}</strong> — ${esc(o.feedback)}</p>`).join('')}</section>`:''}</form>`;}
 // Count only the displayed page whose end reaches the viewport. A jump never
 // traverses intervening screens; the final page needs no artificial next page.
 const endObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting||entry.intersectionRatio<1||document.visibilityState!=='visible')continue;const t=current();if(mode!=='reader'||!t||t.kind!=='topic'||t.review||entry.target.getAttribute('data-screen')!==t.screenId)continue;const s=screenFor(t)!,key=`${s.id}:${packageFor(t)!.screenHashes[s.id]}`;if(progress.get(progressKey(packageFor(t)))?.visited?.[key]||visiting.has(t.courseId+':'+key))continue;visiting.add(t.courseId+':'+key);void event('visited',t,s).catch(e=>announce('Não foi possível salvar esta leitura. '+e.message)).finally(()=>visiting.delete(t.courseId+':'+key));}},{root:reading,threshold:1});
 function pager(t:Tab){const {index,ids}=pageOf(t);position.innerHTML=`<form class="course-pager"><label class="sr-only" for="course-page">Página</label><input id="course-page" name="page" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" value="${index+1}" aria-describedby="course-page-total course-page-error"><span id="course-page-total">/ ${ids.length}</span>${iconButton('ready-state','Ir para a página','c-jump','',{visibleLabel:'Ir'})}<span id="course-page-error" class="sr-only"></span></form>`;}
 function validatePage(){const input=position.querySelector<HTMLInputElement>('input'),t=current();if(!input||!t)return null;const total=pageOf(t).ids.length,index=parsePageInput(input.value,total);input.setAttribute('aria-invalid',String(index===null));button('c-jump').disabled=index===null;position.querySelector('#course-page-error')!.textContent=index===null?`Digite um número inteiro de 1 a ${total}.`:'';return index;}
 async function draw(focus=false){
  if(disposed)return;endObserver.disconnect();if(focus)announce('');drawTabs();const t=current(),pkg=selectedPackage()!;
  for(const a of ['c-prev','c-next','c-bookmark']){button(a).disabled=true;button(a).style.visibility=mode==='reader'&&(t?.kind==='topic'||t?.kind==='source'&&a!=='c-bookmark')?'visible':'hidden';}
  position.innerHTML='';
  if(mode==='index')content.innerHTML=`<p class="muted">${pkg.metadata.purpose==='personal_integration'?'Integração pessoal facultativa':`${esc(pkg.metadata.contest)} · ${esc(pkg.metadata.role)}`}</p><h1>${esc(pkg.title)}</h1><p>${esc(pkg.editionTitle??'Edição 1')}</p><p>${percent(pkg,pkg.screens.map(s=>s.id))}% percorrido</p><div class="toolbar">${iconButton('reset','Revisar erros','c-review')}${iconButton('bookmark','Marcações','c-marks')}</div><ol class="course-index">${pkg.plan.topics.map(topic=>`<li><button data-action="c-topic" data-topic="${topic.id}" type="button"><span>${esc(topic.title)}</span><small>${percent(pkg,topic.screenIds)}%</small></button></li>`).join('')}</ol>${discourseSettings(discoursePreferences.get(pkg.courseId)??{})}${groups.panel(pkg.courseId,!!pkg.plan.curriculumVersionId)}<button type="button" class="course-course-pick icon-button icon-button--labeled" data-action="c-context" aria-label="Consultar contexto e orientações desta edição">${commandIcon('book-open')}<span class="icon-button__label">Consultar contexto e orientações desta edição</span></button>`;
  if(mode==='marks'){
   const entries=Object.entries(progress.get(progressKey(selectedPackage()))?.bookmarks??{}).filter(([,v])=>v);
   content.innerHTML=`<h1>Marcações</h1>${entries.length?entries.map(([id,v]:[string,any])=>`<article class="card">${pkg.screens.some(s=>s.id===id)?`<button type="button" class="course-course-pick" data-action="c-screen" data-screen="${id}">${esc(v.title)}</button><p class="muted">${esc(pkg.plan.topics.find(t=>t.id===v.topicId)?.title||'')}</p>`:`<p>${esc(v.title)} — tela indisponível nesta versão.</p>`}</article>`).join(''):'<p>Nenhuma tela marcada.</p>'}`;
  }
  if(mode==='review'){
   const entries=Object.values(progress.get(progressKey(selectedPackage()))?.review??{}) as any[];
   content.innerHTML=`<h1>Revisar erros</h1>${entries.length?entries.map(v=>{const s=pkg.screens.find(s=>s.id===v.screenId);return s?`<button type="button" class="course-review-item" data-action="c-review-screen" data-screen="${s.id}" data-activity="${v.activityId}">${esc(s.title)}</button>`:'<p>Atividade de uma revisão anterior indisponível; histórico preservado.</p>';}).join(''):'<p>Nenhum erro pendente de revisão.</p>'}`;
  }
  if(mode==='reader'&&t){
   if(t.kind==='source'){
    const offset=t.sourceOffset??0,source=await api('course_source_get',{courseId:t.courseId,publicationRevision:t.revision,sourceId:t.sourceId,offset,limit:50});if(disposed||current()?.id!==t.id)return;
    content.innerHTML=`<h1>${esc(source.title)}</h1>${source.blocks.map((b:any)=>`<section>${b.locator?`<p class="muted">${esc(b.locator)}</p>`:''}${renderCourseMarkdown(b.text)}</section>`).join('')}`;
    button('c-prev').disabled=offset===0;button('c-next').disabled=offset+50>=source.total;button('c-prev').setAttribute('aria-label','Passagens anteriores da fonte');button('c-next').setAttribute('aria-label','Próximas passagens da fonte');position.textContent=`${offset+1}–${Math.min(offset+50,source.total)} / ${source.total}`;
   }else{
    const s=screenFor(t);if(!s)content.innerHTML='<h1>Tela indisponível</h1><p>O curso foi atualizado. Consulte o índice; seu histórico foi preservado.</p>';else{
     const {index,ids}=pageOf(t),q=activityFor(t),retrieval=retrievalPanel(t);
     // Application reviews need their authored tables, code and context.
     // Only recall conceals the explanation until this attempt has feedback.
     content.innerHTML=retrieval||`<h1>${esc(concealedRecall(t)?'Recuperação de memória':s.title)}</h1>${concealedRecall(t)?'':renderCourseBlocks(s.blocks)}${q?activity(q,t):''}${s.discourse&&!concealedRecall(t)&&!t.review&&discoursePreferences.get(t.courseId)?.[s.discourse.kind==='reflection'?'reflection_enabled':'evaluation_enabled']?discourseQuestion(s.discourse,discourseResponses.get(progressKey(packageFor(t)))?.find(r=>r.screen_id===s.id&&r.activity_id===s.discourse!.id)):''}${s.references.length&&!concealedRecall(t)?`<nav class="course-citations" aria-label="Fontes">${s.references.map((a,i)=>`<button type="button" data-action="c-source" data-source="${a.sourceId}" data-element="${a.elementId}">Fonte ${i+1}${a.locator?' · '+esc(a.locator):''}</button>`).join('')}</nav>`:''}${t.review?`<button type="button" class="course-course-pick icon-button icon-button--labeled" data-action="c-review" aria-label="Voltar à revisão">${commandIcon('arrow-left')}<span class="icon-button__label">Voltar à revisão</span></button>`:`<div class="course-reading-end" data-screen="${s.id}" aria-hidden="true"></div>`}`;
     button('c-prev').disabled=index===0||!!t.review;button('c-prev').setAttribute('aria-label','Tela anterior');button('c-next').disabled=index===ids.length-1||!!t.review;button('c-next').setAttribute('aria-label','Próxima tela');
     button('c-bookmark').disabled=false;button('c-bookmark').setAttribute('aria-pressed',String(!!progress.get(progressKey(selectedPackage()))?.bookmarks?.[s.id]));button('c-bookmark').setAttribute('aria-label',progress.get(progressKey(selectedPackage()))?.bookmarks?.[s.id]?'Desmarcar tela':'Marcar tela');button('c-bookmark').querySelector('.icon-button__label')!.textContent=progress.get(progressKey(selectedPackage()))?.bookmarks?.[s.id]?'Desmarcar':'Marcar';
     if(t.review)position.textContent='Revisão';else pager(t);
    }
   }
  }
  groups.active(mode==='reader'&&t?.kind==='topic'&&!t.review?packageFor(t):null,t?.screenId,t?.id);
  await store.putRecord('course-last-edition:'+pkg.courseId,pkg.editionId??pkg.courseId);
  reading.scrollTop=mode==='reader'?(t?.scroll??0):0;if(focus)reading.focus();const end=content.querySelector('.course-reading-end');if(end)endObserver.observe(end);
 }
 async function remember(t:Tab){if(t.kind==='topic'&&!t.review){const s=screenFor(t);if(s){t.pageIndex=pageOf(t).index;await event('position',t,s);}}}
 async function openScreen(screenId:string,review=false,reviewActivityId?:string){const pkg=selectedPackage()!,s=pkg.screens.find(s=>s.id===screenId);if(!s)throw Error('Tela indisponível.');const topic=pkg.plan.topics.find(t=>t.id===s.topicId)!;await save();const t:Tab={id:crypto.randomUUID(),kind:'topic',courseId,editionId:pkg.editionId,topicId:topic.id,screenId,revision:pkg.revision,title:review?'Revisão · '+topic.title:topic.title,scroll:0,review,reviewActivityId};tabs.push(t);active=t.id;mode='reader';await remember(t);await persistTabs();await draw(true);}
 async function navigate(t:Tab,index:number){const {ids}=pageOf(t);if(index<0||index>=ids.length)return;for(const q of offered(t))await event('retrieval',t,screenFor(t)!,{variantId:q.id,action:'continue'});retrievalFeedback.delete(t.id);t.screenId=ids[index];t.scroll=0;await remember(t);await persistTabs();await draw(true);}
 async function act(target:HTMLElement){
  if(disposed)return;const action=target.dataset.action,t=current();
  if(await groups.handle(target,content,selectedPackage().courseId)){await draw();return;}
  if(action==='c-context-close'){root.querySelector<HTMLDialogElement>('.course-context')!.close();return;}
  if(action==='c-context'){const pkg=selectedPackage(),r=await api('course_context_get',{courseId:pkg.courseId,publicationRevision:pkg.revision});root.querySelector('.context-body')!.innerHTML=`<p>${esc(r.notice)}</p>${r.limitedContext?'<p>Este acesso não permite consultar todas as referências. O titular pode vê-las em seu repertório.</p>':''}${r.context.map((item:any)=>`<article><p>${esc(entryKindLabel(item.kind))}</p>${renderPreparationEntryBody(item.value)}</article>`).join('')}${['pedagogical','editorial'].map(kind=>`<details><summary>${kind==='pedagogical'?'Orientação pedagógica':'Orientação editorial'}</summary><pre>${esc(r.prompts[kind]?.text??'Orientação indisponível nesta edição.')}</pre></details>`).join('')}`;showSheet(root.querySelector<HTMLDialogElement>('.course-context')!);return;}
  if(action==='c-sync'){const message=await options.onSync?.();if(disposed)return;root.querySelector('.course-sync-message')!.textContent=message??'Conectado';const dialog=root.querySelector<HTMLDialogElement>('.course-sync')!;dialog.querySelector('[data-reset-recovery]')?.remove();const recovery=document.createElement('div');recovery.dataset.resetRecovery='';dialog.append(recovery);await mountResetRecovery(recovery,options.store);showSheet(dialog);return;}
  if(action==='c-sync-close'){root.querySelector<HTMLDialogElement>('.course-sync')!.close();button('c-sync').focus();return;}
  if(action==='c-index'||action==='c-review'||action==='c-marks'){await save();mode=action==='c-index'?'index':action==='c-review'?'review':'marks';await draw(true);return;}
  if(action==='c-discourse-settings'){const p=selectedPackage(),settings=discoursePreferences.get(p.courseId);await api('discourse_settings_save',{operationId:crypto.randomUUID(),courseId:p.courseId,expectedRevision:settings?.revision??0,reflectionEnabled:content.querySelector<HTMLInputElement>('#enable-reflection')!.checked,evaluationEnabled:content.querySelector<HTMLInputElement>('#enable-evaluation')!.checked});discoursePreferences.set(p.courseId,await api('discourse_settings_get',{courseId:p.courseId}));await draw();announce('Preferências de atividades salvas.');return;}
  if(action==='c-topic'){const pkg=selectedPackage()!,topic=pkg.plan.topics.find(t=>t.id===target.dataset.topic)!;const previous=progress.get(progressKey(selectedPackage()))?.positions?.[topic.id]?.screenId;await openScreen(topic.screenIds.includes(previous)?previous:topic.screenIds[0]);return;}
  if(action==='c-screen'||action==='c-review-screen'){await openScreen(target.dataset.screen!,action==='c-review-screen',target.dataset.activity);return;}
  if(action==='c-tab'){await save();active=target.dataset.id!;courseId=current()!.courseId;publicationRevision=current()!.revision;mode='reader';await remember(current()!);await persistTabs();await draw(true);return;}
  if(action==='c-close'){await save();tabs=tabs.filter(t=>t.id!==target.dataset.id);if(active===target.dataset.id){active=null;mode='index';}await persistTabs();await draw();(mode==='reader'?tabstrip.querySelector<HTMLButtonElement>('[aria-selected="true"]')??button('c-index'):button('c-index')).focus({preventScroll:true});return;}
  if(!t)return;const screen=screenFor(t);
  if(action==='c-source'){await save();let offset=0,found:any;for(;;offset+=50){found=await api('course_source_get',{courseId,publicationRevision:t.revision,sourceId:target.dataset.source!,offset,limit:50});if(disposed)return;if(found.blocks.some((b:any)=>b.id===target.dataset.element)||offset+50>=found.total)break;}const source:Tab={id:crypto.randomUUID(),kind:'source',courseId,editionId:t.editionId,sourceId:target.dataset.source!,sourceOffset:offset,revision:t.revision,title:found.title,scroll:0};tabs.push(source);active=source.id;mode='reader';await persistTabs();await draw(true);return;}
  if(t.kind==='source'&&(action==='c-prev'||action==='c-next')){t.sourceOffset=Math.max(0,(t.sourceOffset??0)+(action==='c-next'?50:-50));t.scroll=0;await persistTabs();await draw(true);return;}
  if(!screen)return;
  if(['c-discourse-save','c-discourse-submit','c-discourse-review','c-discourse-withdraw'].includes(action!)){
   const pkg=packageFor(t),existing=discourseResponses.get(progressKey(pkg))?.find(r=>r.screen_id===screen.id&&r.activity_id===screen.discourse?.id);
   if(action==='c-discourse-withdraw'){
    if(!existing||!await confirmRemoval('Excluir o texto e as avaliações desta resposta?',target))return;
    await api('discourse_withdraw',{operationId:crypto.randomUUID(),responseId:existing.id,expectedRevision:existing.revision});
   }else if(action==='c-discourse-review'){await api('discourse_review',{operationId:crypto.randomUUID(),responseId:existing.id,expectedRevision:existing.revision,reason:content.querySelector<HTMLTextAreaElement>('#discourse-review-reason')!.value});}
   else{const key=pkg.editionId+':'+screen.id,body=content.querySelector<HTMLTextAreaElement>('#discourse-answer')!.value;let responseId=existing?.id??discourseIds.get(key);if(!responseId){responseId=crypto.randomUUID();discourseIds.set(key,responseId);}await api('discourse_save',{operationId:crypto.randomUUID(),responseId,courseId:t.courseId,publicationRevision:t.revision,screenId:screen.id,activityId:screen.discourse!.id,expectedRevision:existing?.revision??0,expectedEpoch:Number(await store.record('memory-epoch')??0),body,state:action==='c-discourse-submit'?'submitted':'draft'});}
   discourseResponses.set(progressKey(pkg),(await api('discourse_responses',{courseId:t.courseId,editionId:pkg.editionId})).items);await save();await draw();announce(action==='c-discourse-withdraw'?'Resposta excluída.':'Resposta registrada. Você pode continuar estudando.');return;
  }
  if(action==='c-bookmark'){await save();await event('bookmark',t,screen,{selected:!progress.get(progressKey(selectedPackage()))?.bookmarks?.[screen.id]});await draw();return;}
  if(action==='c-retrieval-dismiss'){retrievalFeedback.delete(t.id);await draw(true);return;}
  if(action==='c-retrieval'){const action=target.dataset.choice!,variantId=target.dataset.variant!,q=retrievalVariants(packageFor(t)).find(v=>v.id===variantId)!;const selected=[...content.querySelectorAll<HTMLInputElement>('input[name="retrieval-answer"]:checked')].map(i=>i.value);if(action==='answer'&&!selected.length){announce('Escolha as alternativas solicitadas.');return;}const answer:ActivityAnswer=q.selection==='multiple'?{optionIds:selected}:{optionId:selected[0]};const result=await event('retrieval',t,screen,{variantId,action,...(action==='answer'?answer:{})});if(action!=='continue')retrievalFeedback.set(t.id,{variantId,condition:action,correct:result.feedback?.correct});await draw(true);return;}
  if(action==='c-answer'){const selected=[...content.querySelectorAll<HTMLInputElement>('input[name="answer"]:checked')].map(i=>i.value);if(!selected.length){announce('Escolha as alternativas solicitadas.');return;}const q=activityFor(t)!,key=feedbackKey(q,t),answer:ActivityAnswer=q.selection==='multiple'?{optionIds:selected}:{optionId:selected[0]},prior=t.review?t.feedback?.[key]:progress.get(progressKey(packageFor(t)))?.responses?.[key];const support=prior?'feedback_exposed':q.kind==='application'?'explanation_available':'independent';const result=await event('attempt',t,screen,{activityId:q.id,...answer,review:!!t.review,support});t.feedback??={};t.feedback[key]={...answer,support,correct:result.feedback?.correct??gradeActivity(q,answer).correct};await save();await draw();button('c-answer').focus({preventScroll:true});announce(t.feedback[key].correct?'Resposta correta. Retorno disponível.':'Resposta registrada. Confira o retorno.');return;}
  if(action==='c-jump'){const index=validatePage();if(index!==null){position.querySelector('input')?.blur();await navigate(t,index);}return;}
  if(action==='c-prev'||action==='c-next'){if(!t.review)await navigate(t,pageOf(t).index+(action==='c-next'?1:-1));}
 }
 let command=Promise.resolve();
 function run(target:HTMLElement){
  if(disposed||busy||(target instanceof HTMLButtonElement&&target.disabled))return;
  const before=structuredClone({tabs,active,courseId,publicationRevision,mode});busy=true;root.setAttribute('aria-busy','true');
  command=pendingEvents.then(()=>act(target)).catch(async e=>{if(disposed)return;({tabs,active,courseId,publicationRevision,mode}=before);try{await persistTabs();await draw();}catch{}announce(e.message);content.insertAdjacentHTML('afterbegin',`<p role="alert" class="error">${esc(e.message)}</p>`);}).finally(()=>{busy=false;if(!disposed)root.setAttribute('aria-busy','false');});
 }

 root.addEventListener('keydown',e=>{if((e.target as HTMLElement).id==='course-page'&&e.key==='Enter'){e.preventDefault();if(validatePage()!==null)run(button('c-jump'));}},{signal});
 root.addEventListener('input',e=>{if((e.target as HTMLElement).id==='course-page')validatePage();},{signal});
 root.addEventListener('submit',e=>{e.preventDefault();if((e.target as HTMLElement).classList.contains('course-pager')){if(validatePage()!==null)run(button('c-jump'));}else run(button('c-answer'));},{signal});
 root.addEventListener('click',e=>{const target=(e.target as Element).closest<HTMLElement>('[data-action^="c-"]');if(target)run(target);},{signal});
 tabbar.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const all=[...tabbar.querySelectorAll<HTMLButtonElement>('[role=tab]')],i=all.indexOf(document.activeElement as HTMLButtonElement);if(i<0)return;e.preventDefault();all[e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:all.length-1))%all.length]?.focus();},{signal});
 const tabsObserver=new ResizeObserver(revealActiveTab);tabsObserver.observe(tabstrip);
 for(const name of ['pagehide','um-flush'])window.addEventListener(name,()=>void save().catch(()=>{}),{signal});
 await draw();
 return {
  async beforeLeave(){
   await command;
   await pendingEvents;
   if(!disposed)await save();
  },
  dispose(discard=false){if(disposed)return;if(!discard)void save().catch(()=>{});disposed=true;tabsObserver.disconnect();endObserver.disconnect();controller.abort();root.classList.remove('course-main');}
 };
}
