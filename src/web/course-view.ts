import './course-view.css';
import './course-renderer.css';
import {escapeHtml as esc,iconButton,announce,type StudyApi} from './dom.ts';
import {renderCourseBlocks,renderCourseMarkdown} from './course-renderer.ts';
import {parsePageInput,reconcileTab,type ReaderTab as Tab} from './course-navigation.ts';
import type {CoursePackage,CourseScreen,CourseActivity} from '../course-contracts.ts';
import type {OfflineStore} from './offline.ts';

export async function mountCourseWorkspace(root:HTMLElement,options:{courseId:string;profileId:string;api:StudyApi;store:OfflineStore;onExit:(metadata?:{contest:string;role:string})=>void;onHome?:()=>void;onAccount?:()=>void;onSync?:()=>Promise<string>}){
 const {api,store}=options,controller=new AbortController(),{signal}=controller;
 let tabs=(await store.record('course-tabs') as Tab[]|null)??[],active:string|null=null,courseId=options.courseId,mode:'index'|'reader'|'review'|'marks'='index',disposed=false,busy=false;
 let pendingEvents:Promise<unknown>=Promise.resolve();
 const packages=new Map<string,CoursePackage>(),progress=new Map<string,any>(),visiting=new Set<string>();
 async function load(id:string){const r=await api('course_get',{courseId:id});if(!r.package)throw Error('Este curso ainda está em preparação.');packages.set(id,r.package);progress.set(id,(await api('course_study_get',{courseId:id})).data);return r.package as CoursePackage;}
 await load(courseId);
 // Restore instances, not copies of learning records. Sources retain their historical edition.
 const restored:Tab[]=[],deferred:Tab[]=[];
 for(const t of tabs){try{const pkg=packages.get(t.courseId)??await load(t.courseId),valid=reconcileTab(t,pkg);if(valid)restored.push(valid);}catch(e){if(![401,403,404].includes((e as any).status))deferred.push(t);}}
 tabs=restored;
 const persistTabs=()=>disposed?Promise.resolve():store.putRecord('course-tabs',[...tabs,...deferred]);
 await persistTabs();
 root.classList.add('course-main');
 root.innerHTML=`<section class="course-workspace"><header class="course-header" aria-label="Estudo"><div class="course-header-controls">${iconButton('arrow-left','Voltar às disciplinas','c-back')}${iconButton('home','Início','c-home')}<span class="course-course-name"></span>${iconButton('reset','Revisar erros','c-review')}${iconButton('bookmark','Marcações','c-marks')}${iconButton('cloud','Sincronizar','c-sync')}${iconButton('account','Conta e perfis','c-account')}</div></header><div class="course-tabbar" role="tablist" aria-label="Índice, assuntos e fontes"><div class="course-tabbar-controls" role="presentation"><button type="button" role="tab" class="course-index-tab" data-action="c-index" aria-controls="course-panel">Índice</button><div class="course-tabs" role="presentation"></div></div></div><div id="course-panel" class="course-reading" role="tabpanel" tabindex="-1"><div class="course-content"></div></div><footer class="course-footer"><div class="course-footer-controls">${iconButton('arrow-left','Tela anterior','c-prev')}<div class="course-position"></div>${iconButton('bookmark','Marcar tela','c-bookmark')}${iconButton('arrow-right','Próxima tela','c-next')}</div></footer><dialog class="course-sync"><h2>Conexão e dados locais</h2><p class="course-sync-message" role="status"></p>${iconButton('close','Fechar conexão','c-sync-close')}</dialog><p class="course-status sr-only" role="status"></p></section>`;
 const reading=root.querySelector<HTMLElement>('.course-reading')!,content=root.querySelector<HTMLElement>('.course-content')!,tabstrip=root.querySelector<HTMLElement>('.course-tabs')!,tabbar=root.querySelector<HTMLElement>('.course-tabbar')!,position=root.querySelector<HTMLElement>('.course-position')!;
 const current=()=>tabs.find(t=>t.id===active);
 const button=(action:string)=>root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
 const save=async()=>{const t=current();if(t&&mode==='reader')t.scroll=reading.scrollTop;await persistTabs();};
 const screenFor=(tab:Tab)=>packages.get(tab.courseId)?.screens.find(s=>s.id===tab.screenId);
 const percent=(pkg:CoursePackage,ids:string[])=>{const data=progress.get(pkg.courseId)||{};return Math.round(ids.filter(id=>data.visited?.[`${id}:${pkg.screenHashes[id]}`]).length/Math.max(1,ids.length)*100);};
 function event(kind:'position'|'visited'|'bookmark'|'attempt',t:Tab,screen:CourseScreen,extra={}){const id=t.courseId,pkg=packages.get(id)!;const operation={operationId:crypto.randomUUID(),courseId:id,publicationRevision:pkg.revision,event:{kind,screenId:screen.id,...extra}};const result=pendingEvents.then(async()=>{if(disposed)throw Error('Este estudo foi fechado.');const result=await api('course_study_event',operation);try{const state=await api('course_study_get',{courseId:id});if(!disposed)progress.set(id,state.data);}catch{if(!disposed)announce('Alteração registrada. Conecte-se para atualizar o acompanhamento.');}return result;});pendingEvents=result.catch(()=>{});return result;}

 function pageOf(t:Tab){const ids=packages.get(t.courseId)?.plan.topics.find(x=>x.id===t.topicId)?.screenIds??[];return {index:ids.indexOf(t.screenId??''),ids};}
 function tabTitle(t:Tab){const peers=tabs.filter(x=>x.courseId===t.courseId&&x.kind===t.kind&&x.title===t.title);return `${t.title}${t.kind==='topic'?' · p. '+(pageOf(t).index+1):''} · ${packages.get(t.courseId)?.title??'Curso'}${peers.length>1?' · aba '+(peers.indexOf(t)+1):''}`;}
 function revealActiveTab(){tabstrip.querySelector<HTMLElement>('[aria-selected=true]')?.closest('.course-tab')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function drawTabs(){
  const isIndex=mode==='index';button('c-index').setAttribute('aria-selected',String(isIndex));button('c-index').tabIndex=isIndex?0:-1;
  tabstrip.innerHTML=tabs.map(t=>{const title=tabTitle(t),selected=active===t.id&&mode==='reader';return `<div class="course-tab" role="presentation"><button type="button" role="tab" aria-selected="${selected}" tabindex="${selected?0:-1}" aria-controls="course-panel" aria-label="${esc(title)}" title="${esc(title)}" data-action="c-tab" data-id="${t.id}"><span class="course-tab-name">${esc(t.title)}</span><small>${t.kind==='topic'?'p. '+(pageOf(t).index+1)+' · ':''}${esc(packages.get(t.courseId)?.title??'Curso')}</small></button>${iconButton('close','Fechar '+title,'c-close',`data-id="${t.id}"`)}</div>`;}).join('');revealActiveTab();
  reading.setAttribute('role',mode==='reader'||mode==='index'?'tabpanel':'region');
  reading.setAttribute('aria-label',mode==='reader'&&current()?tabTitle(current()!):mode==='review'?'Revisar erros':mode==='marks'?'Marcações':'Índice do curso');
 }
 function feedbackKey(q:CourseActivity,t:Tab){return `${t.screenId}:${packages.get(t.courseId)!.screenHashes[t.screenId!]}:${q.id}`;}
 function activity(q:CourseActivity,t:Tab){const key=feedbackKey(q,t),feedback=t.review?t.feedback?.[key]:progress.get(t.courseId)?.responses?.[key];return `<form class="course-activity"><fieldset><legend>${esc(q.prompt)}</legend>${q.options.map(o=>`<label class="option"><input type="radio" name="answer" value="${esc(o.id)}" ${feedback?.optionId===o.id?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</fieldset><div class="submit-row">${iconButton('ready-state','Responder atividade','c-answer')}</div>${feedback?`<section class="course-feedback" aria-label="Retorno da atividade"><h3>${feedback.correct?'Resposta correta':'Confira as alternativas'}</h3>${q.options.map(o=>`<p><strong>${esc(o.text)}${o.id===q.correctOptionId?' ✓':''}</strong> — ${esc(o.feedback)}</p>`).join('')}</section>`:''}</form>`;}
 // Count only the displayed page whose end reaches the viewport. A jump never
 // traverses intervening screens; the final page needs no artificial next page.
 const endObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting||entry.intersectionRatio<1||document.visibilityState!=='visible')continue;const t=current();if(mode!=='reader'||!t||t.kind!=='topic'||t.review||entry.target.getAttribute('data-screen')!==t.screenId)continue;const s=screenFor(t)!,key=`${s.id}:${packages.get(t.courseId)!.screenHashes[s.id]}`;if(progress.get(t.courseId)?.visited?.[key]||visiting.has(t.courseId+':'+key))continue;visiting.add(t.courseId+':'+key);void event('visited',t,s).catch(e=>announce('Não foi possível salvar esta leitura. '+e.message)).finally(()=>visiting.delete(t.courseId+':'+key));}},{root:reading,threshold:1});
 function pager(t:Tab){const {index,ids}=pageOf(t);position.innerHTML=`<form class="course-pager"><label class="sr-only" for="course-page">Página</label><input id="course-page" name="page" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" value="${index+1}" aria-describedby="course-page-total course-page-error"><span id="course-page-total">/ ${ids.length}</span>${iconButton('ready-state','Ir para a página','c-jump')}<span id="course-page-error" class="sr-only"></span></form>`;}
 function validatePage(){const input=position.querySelector<HTMLInputElement>('input'),t=current();if(!input||!t)return null;const total=pageOf(t).ids.length,index=parsePageInput(input.value,total);input.setAttribute('aria-invalid',String(index===null));button('c-jump').disabled=index===null;position.querySelector('#course-page-error')!.textContent=index===null?`Digite um número inteiro de 1 a ${total}.`:'';return index;}
 async function draw(focus=false){
  if(disposed)return;endObserver.disconnect();if(focus)announce('');drawTabs();const t=current(),pkg=packages.get(courseId)!;
  root.querySelector('.course-course-name')!.textContent=pkg.title;
  for(const a of ['c-prev','c-next','c-bookmark']){button(a).disabled=true;button(a).style.visibility=mode==='reader'&&(t?.kind==='topic'||t?.kind==='source'&&a!=='c-bookmark')?'visible':'hidden';}
  position.innerHTML='';
  if(mode==='index')content.innerHTML=`<p class="muted">${esc(pkg.metadata.contest)} · ${esc(pkg.metadata.role)}</p><h1>${esc(pkg.title)}</h1><p>${percent(pkg,pkg.screens.map(s=>s.id))}% percorrido</p><ol class="course-index">${pkg.plan.topics.map(topic=>`<li><button data-action="c-topic" data-topic="${topic.id}" type="button"><span>${esc(topic.title)}</span><small>${percent(pkg,topic.screenIds)}%</small></button></li>`).join('')}</ol>`;
  if(mode==='marks'){
   const entries=Object.entries(progress.get(courseId)?.bookmarks??{}).filter(([,v])=>v);
   content.innerHTML=`<h1>Marcações</h1>${entries.length?entries.map(([id,v]:[string,any])=>`<article class="card">${pkg.screens.some(s=>s.id===id)?`<button type="button" class="course-course-pick" data-action="c-screen" data-screen="${id}">${esc(v.title)}</button><p class="muted">${esc(pkg.plan.topics.find(t=>t.id===v.topicId)?.title||'')}</p>`:`<p>${esc(v.title)} — tela indisponível nesta versão.</p>`}</article>`).join(''):'<p>Nenhuma tela marcada.</p>'}`;
  }
  if(mode==='review'){
   const entries=Object.values(progress.get(courseId)?.review??{}) as any[];
   content.innerHTML=`<h1>Revisar erros</h1>${entries.length?entries.map(v=>{const s=pkg.screens.find(s=>s.id===v.screenId);return s?`<button type="button" class="course-review-item" data-action="c-review-screen" data-screen="${s.id}">${esc(s.title)}</button>`:'<p>Atividade de uma revisão anterior indisponível; histórico preservado.</p>';}).join(''):'<p>Nenhum erro pendente de revisão.</p>'}`;
  }
  if(mode==='reader'&&t){
   if(t.kind==='source'){
    const offset=t.sourceOffset??0,source=await api('course_source_get',{courseId:t.courseId,publicationRevision:t.revision,sourceId:t.sourceId,offset,limit:50});if(disposed||current()?.id!==t.id)return;
    content.innerHTML=`<h1>${esc(source.title)}</h1>${source.blocks.map((b:any)=>`<section>${b.locator?`<p class="muted">${esc(b.locator)}</p>`:''}${renderCourseMarkdown(b.text)}</section>`).join('')}`;
    button('c-prev').disabled=offset===0;button('c-next').disabled=offset+50>=source.total;button('c-prev').setAttribute('aria-label','Passagens anteriores da fonte');button('c-next').setAttribute('aria-label','Próximas passagens da fonte');position.textContent=`${offset+1}–${Math.min(offset+50,source.total)} / ${source.total}`;
   }else{
    const s=screenFor(t);if(!s)content.innerHTML='<h1>Tela indisponível</h1><p>O curso foi atualizado. Consulte o índice; seu histórico foi preservado.</p>';else{
     const {index,ids}=pageOf(t),q=t.review?(s.reviewActivity??s.activity):s.activity;
     content.innerHTML=`<h1>${esc(s.title)}</h1>${t.review?'':renderCourseBlocks(s.blocks)}${q?activity(q,t):''}${s.references.length?`<nav class="course-citations" aria-label="Fontes">${s.references.map((a,i)=>`<button type="button" data-action="c-source" data-source="${a.sourceId}" data-element="${a.elementId}">Fonte ${i+1}${a.locator?' · '+esc(a.locator):''}</button>`).join('')}</nav>`:''}${t.review?'<button type="button" class="course-course-pick" data-action="c-review">Voltar à revisão</button>':`<div class="course-reading-end" data-screen="${s.id}" aria-hidden="true"></div>`}`;
     button('c-prev').disabled=index===0||!!t.review;button('c-prev').setAttribute('aria-label','Tela anterior');button('c-next').disabled=index===ids.length-1||!!t.review;button('c-next').setAttribute('aria-label','Próxima tela');
     button('c-bookmark').disabled=false;button('c-bookmark').setAttribute('aria-pressed',String(!!progress.get(courseId)?.bookmarks?.[s.id]));button('c-bookmark').setAttribute('aria-label',progress.get(courseId)?.bookmarks?.[s.id]?'Desmarcar tela':'Marcar tela');
     if(t.review)position.textContent='Revisão';else pager(t);
    }
   }
  }
  reading.scrollTop=mode==='reader'?(t?.scroll??0):0;if(focus)reading.focus();const end=content.querySelector('.course-reading-end');if(end)endObserver.observe(end);
 }
 async function remember(t:Tab){if(t.kind==='topic'&&!t.review){const s=screenFor(t);if(s){t.pageIndex=pageOf(t).index;await event('position',t,s);}}}
 async function openScreen(screenId:string,review=false){const pkg=packages.get(courseId)!,s=pkg.screens.find(s=>s.id===screenId);if(!s)throw Error('Tela indisponível.');const topic=pkg.plan.topics.find(t=>t.id===s.topicId)!;await save();const t:Tab={id:crypto.randomUUID(),kind:'topic',courseId,topicId:topic.id,screenId,revision:pkg.revision,title:review?'Revisão · '+topic.title:topic.title,scroll:0,review};tabs.push(t);active=t.id;mode='reader';await remember(t);await persistTabs();await draw(true);}
 async function navigate(t:Tab,index:number){const {ids}=pageOf(t);if(index<0||index>=ids.length)return;t.screenId=ids[index];t.scroll=0;await remember(t);await persistTabs();await draw(true);}
 async function act(target:HTMLElement){
  if(disposed)return;const action=target.dataset.action,t=current();
  if(action==='c-back'||action==='c-home'||action==='c-account'){await save();if(disposed)return;if(action==='c-back')options.onExit(packages.get(courseId)!.metadata);else (action==='c-home'?options.onHome??options.onExit:options.onAccount??options.onExit)();return;}
  if(action==='c-sync'){const message=await options.onSync?.();if(disposed)return;root.querySelector('.course-sync-message')!.textContent=message??'Conectado';root.querySelector<HTMLDialogElement>('.course-sync')!.showModal();return;}
  if(action==='c-sync-close'){root.querySelector<HTMLDialogElement>('.course-sync')!.close();button('c-sync').focus();return;}
  if(action==='c-index'||action==='c-review'||action==='c-marks'){await save();mode=action==='c-index'?'index':action==='c-review'?'review':'marks';await draw(true);return;}
  if(action==='c-topic'){const pkg=packages.get(courseId)!,topic=pkg.plan.topics.find(t=>t.id===target.dataset.topic)!;const previous=progress.get(courseId)?.positions?.[topic.id]?.screenId;await openScreen(topic.screenIds.includes(previous)?previous:topic.screenIds[0]);return;}
  if(action==='c-screen'||action==='c-review-screen'){await openScreen(target.dataset.screen!,action==='c-review-screen');return;}
  if(action==='c-tab'){await save();active=target.dataset.id!;courseId=current()!.courseId;mode='reader';await remember(current()!);await persistTabs();await draw(true);return;}
  if(action==='c-close'){await save();tabs=tabs.filter(t=>t.id!==target.dataset.id);if(active===target.dataset.id){active=null;mode='index';}await persistTabs();await draw();(mode==='reader'?tabstrip.querySelector<HTMLButtonElement>('[aria-selected="true"]')??button('c-index'):button('c-index')).focus({preventScroll:true});return;}
  if(!t)return;const screen=screenFor(t);
  if(action==='c-source'){await save();let offset=0,found:any;for(;;offset+=50){found=await api('course_source_get',{courseId,publicationRevision:t.revision,sourceId:target.dataset.source!,offset,limit:50});if(disposed)return;if(found.blocks.some((b:any)=>b.id===target.dataset.element)||offset+50>=found.total)break;}const source:Tab={id:crypto.randomUUID(),kind:'source',courseId,sourceId:target.dataset.source!,sourceOffset:offset,revision:t.revision,title:found.title,scroll:0};tabs.push(source);active=source.id;mode='reader';await persistTabs();await draw(true);return;}
  if(t.kind==='source'&&(action==='c-prev'||action==='c-next')){t.sourceOffset=Math.max(0,(t.sourceOffset??0)+(action==='c-next'?50:-50));t.scroll=0;await persistTabs();await draw(true);return;}
  if(!screen)return;
  if(action==='c-bookmark'){await save();await event('bookmark',t,screen,{selected:!progress.get(courseId)?.bookmarks?.[screen.id]});await draw();return;}
  if(action==='c-answer'){const selected=content.querySelector<HTMLInputElement>('input[name="answer"]:checked');if(!selected){announce('Escolha uma alternativa.');return;}const q=t.review?(screen.reviewActivity??screen.activity):screen.activity;const result=await event('attempt',t,screen,{activityId:q!.id,optionId:selected.value,review:!!t.review});t.feedback??={};t.feedback[feedbackKey(q!,t)]={optionId:selected.value,correct:result.feedback?.correct??selected.value===q!.correctOptionId};await save();await draw();button('c-answer').focus({preventScroll:true});announce(t.feedback[feedbackKey(q!,t)].correct?'Resposta correta. Retorno disponível.':'Resposta registrada. Confira o retorno.');return;}
  if(action==='c-jump'){const index=validatePage();if(index!==null){position.querySelector('input')?.blur();await navigate(t,index);}return;}
  if(action==='c-prev'||action==='c-next'){if(!t.review)await navigate(t,pageOf(t).index+(action==='c-next'?1:-1));}
 }
 function run(target:HTMLElement){
  if(disposed||busy||(target instanceof HTMLButtonElement&&target.disabled))return;
  const before=structuredClone({tabs,active,courseId,mode});busy=true;root.setAttribute('aria-busy','true');
  void pendingEvents.then(()=>act(target)).catch(async e=>{if(disposed)return;({tabs,active,courseId,mode}=before);try{await persistTabs();await draw();}catch{}announce(e.message);content.insertAdjacentHTML('afterbegin',`<p role="alert" class="error">${esc(e.message)}</p>`);}).finally(()=>{busy=false;if(!disposed)root.setAttribute('aria-busy','false');});
 }

 root.addEventListener('keydown',e=>{if((e.target as HTMLElement).id==='course-page'&&e.key==='Enter'){e.preventDefault();if(validatePage()!==null)run(button('c-jump'));}},{signal});
 root.addEventListener('input',e=>{if((e.target as HTMLElement).id==='course-page')validatePage();},{signal});
 root.addEventListener('submit',e=>{e.preventDefault();if((e.target as HTMLElement).classList.contains('course-pager')){if(validatePage()!==null)run(button('c-jump'));}else run(button('c-answer'));},{signal});
 root.addEventListener('click',e=>{const target=(e.target as Element).closest<HTMLElement>('[data-action^="c-"]');if(target)run(target);},{signal});
 tabbar.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const all=[...tabbar.querySelectorAll<HTMLButtonElement>('[role=tab]')],i=all.indexOf(document.activeElement as HTMLButtonElement);if(i<0)return;e.preventDefault();all[e.key==='Home'?0:e.key==='End'?all.length-1:(i+(e.key==='ArrowRight'?1:all.length-1))%all.length]?.focus();},{signal});
 const tabsObserver=new ResizeObserver(revealActiveTab);tabsObserver.observe(tabstrip);
 for(const name of ['pagehide','um-flush'])window.addEventListener(name,()=>void save().catch(()=>{}),{signal});
 await draw();return (discard=false)=>{if(disposed)return;if(!discard)void save().catch(()=>{});disposed=true;tabsObserver.disconnect();endObserver.disconnect();controller.abort();root.classList.remove('course-main');};
}
