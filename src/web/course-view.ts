import './course-view.css';
import './course-renderer.css';
import {escapeHtml as esc,iconButton,announce,type StudyApi} from './dom.ts';
import {renderCourseBlocks,renderCourseMarkdown} from './course-renderer.ts';
import type {CoursePackage,CourseScreen,CourseActivity} from '../course-contracts.ts';
import type {OfflineStore} from './offline.ts';
type Tab={id:string;kind:'topic'|'source';courseId:string;topicId?:string;screenId?:string;sourceId?:string;sourceOffset?:number;revision:number;title:string;scroll:number;review?:boolean;feedback?:Record<string,{optionId:string;correct:boolean}>};
export async function mountCourseWorkspace(root:HTMLElement,options:{courseId:string;profileId:string;api:StudyApi;store:OfflineStore;onExit:()=>void}){
 const {api,store}=options,controller=new AbortController(),{signal}=controller;
 let tabs=(await store.record('course-tabs') as Tab[]|null)??[],active:string|null=null,courseId=options.courseId,mode:'index'|'reader'|'picker'|'review'|'marks'='index',disposed=false,busy=false;
 const packages=new Map<string,CoursePackage>(),progress=new Map<string,any>();
 async function load(id:string){const r=await api('course_get',{courseId:id});if(!r.package)throw Error('Este curso ainda está em preparação.');packages.set(id,r.package);progress.set(id,(await api('course_study_get',{courseId:id})).data);return r.package as CoursePackage;}
 await load(courseId);
 // Revalidate every restored tab; an inaccessible tab is never restored from cache online.
 const restored:Tab[]=[];for(const t of tabs){try{if(!packages.has(t.courseId))await load(t.courseId);restored.push(t);}catch{}}
 tabs=restored;await store.putRecord('course-tabs',tabs);
 root.classList.add('course-main');
 root.innerHTML=`<section class="course-workspace"><header class="course-header" aria-label="Estudo">${iconButton('home','Biblioteca','c-home')}${iconButton('book-open','Índice do curso','c-index')}${iconButton('reset','Revisar erros','c-review')}${iconButton('bookmark','Marcações','c-marks')}<span class="course-course-name"></span></header><div class="course-tabbar"><div class="course-tabs" role="tablist" aria-label="Assuntos e fontes"></div>${iconButton('plus','Abrir outro assunto ou curso','c-add')}</div><div class="course-reading" tabindex="-1"><div class="course-content"></div></div><footer class="course-footer">${iconButton('arrow-left','Tela anterior','c-prev')}<span class="course-position" aria-live="polite"></span>${iconButton('bookmark','Marcar tela','c-bookmark')}${iconButton('arrow-right','Próxima tela','c-next')}</footer><p class="course-status sr-only" role="status"></p></section>`;
 const reading=root.querySelector<HTMLElement>('.course-reading')!,content=root.querySelector<HTMLElement>('.course-content')!,tabstrip=root.querySelector<HTMLElement>('.course-tabs')!;
 const current=()=>tabs.find(t=>t.id===active);
 const button=(action:string)=>root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
 const save=async()=>{const t=current();if(t&&mode==='reader')t.scroll=reading.scrollTop;await store.putRecord('course-tabs',tabs);};
 const screenFor=(tab:Tab)=>packages.get(tab.courseId)?.screens.find(s=>s.id===tab.screenId);
 const percent=(pkg:CoursePackage,ids:string[])=>{const data=progress.get(pkg.courseId)||{};return Math.round(ids.filter(id=>data.visited?.[`${id}:${pkg.screenHashes[id]}`]).length/Math.max(1,ids.length)*100);};
 async function event(kind:any,screen:CourseScreen,extra={}){const pkg=packages.get(courseId)!;const result=await api('course_study_event',{operationId:crypto.randomUUID(),courseId,publicationRevision:pkg.revision,event:{kind,screenId:screen.id,...extra}});progress.set(courseId,(await api('course_study_get',{courseId})).data);return result;}
 function tabLabel(t:Tab){const peers=tabs.filter(x=>x.courseId===t.courseId&&x.kind===t.kind&&x.title===t.title);return (peers.length>1?(peers.indexOf(t)+1)+' · ':'')+t.title;}
 function tabTitle(t:Tab){return `${tabLabel(t)} · ${packages.get(t.courseId)?.title??'Curso'}`;}
 function revealActiveTab(){tabstrip.querySelector<HTMLElement>('[aria-selected=true]')?.closest('.course-tab')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function drawTabs(){tabstrip.innerHTML=tabs.map(t=>{const title=tabTitle(t);return `<div class="course-tab"><button type="button" role="tab" aria-selected="${active===t.id&&mode==='reader'}" aria-label="${esc(title)}" title="${esc(title)}" data-action="c-tab" data-id="${t.id}"><span class="course-tab-name">${esc(tabLabel(t))}</span><small>${esc(packages.get(t.courseId)?.title??'Curso')}</small></button>${iconButton('close','Fechar '+title,'c-close',`data-id="${t.id}"`)}</div>`;}).join('');revealActiveTab();}
 function feedbackKey(q:CourseActivity,t:Tab){return `${t.screenId}:${packages.get(t.courseId)!.screenHashes[t.screenId!]}:${q.id}`;}
 function activity(q:CourseActivity,t:Tab){const key=feedbackKey(q,t),feedback=t.feedback?.[key]??(!t.review?progress.get(t.courseId)?.responses?.[key]:undefined);return `<form class="course-activity"><fieldset><legend>${esc(q.prompt)}</legend>${q.options.map(o=>`<label class="option"><input type="radio" name="answer" value="${esc(o.id)}" ${feedback?.optionId===o.id?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</fieldset><div class="submit-row">${iconButton('ready-state','Responder atividade','c-answer')}</div>${feedback?`<section class="course-feedback" aria-label="Retorno da atividade"><h3>${feedback.correct?'Resposta correta':'Confira as alternativas'}</h3>${q.options.map(o=>`<p><strong>${esc(o.text)}${o.id===q.correctOptionId?' ✓':''}</strong> — ${esc(o.feedback)}</p>`).join('')}</section>`:''}</form>`;}
 async function draw(focus=false){
  if(disposed)return;if(focus)announce('');drawTabs();const t=current(),pkg=packages.get(courseId)!;
  root.querySelector('.course-course-name')!.textContent=pkg?.title||'Meus cursos';
  for(const a of ['c-prev','c-next','c-bookmark']){button(a).disabled=true;button(a).style.visibility=mode==='reader'&&(t?.kind==='topic'||t?.kind==='source'&&a!=='c-bookmark')?'visible':'hidden';}
  root.querySelector('.course-position')!.textContent='';
  if(mode==='index')content.innerHTML=`<p class="muted">${esc(pkg.metadata.contest)} · ${esc(pkg.metadata.role)}</p><h1>${esc(pkg.title)}</h1><p>${percent(pkg,pkg.screens.map(s=>s.id))}% percorrido</p><ol class="course-index">${pkg.plan.topics.map(topic=>`<li><button data-action="c-topic" data-topic="${topic.id}" type="button"><span>${esc(topic.title)}</span><small>${percent(pkg,topic.screenIds)}%</small></button></li>`).join('')}</ol>`;
  if(mode==='picker'){
   const all:any[]=[];for(let offset=0;;offset+=50){const r=await api('course_list',{profileId:options.profileId,offset,limit:50});all.push(...r.items.filter((c:any)=>c.active_revision));if(r.items.length<50)break;}
   if(disposed)return;content.innerHTML=`<h1>Abrir assunto</h1>${all.map(c=>`<article class="card"><p class="muted">${esc(c.metadata.contest)} · ${esc(c.metadata.role)}</p><button type="button" class="course-course-pick" data-action="c-course" data-course="${c.id}">${esc(c.title)}</button></article>`).join('')}`;
  }
  if(mode==='marks'){
   const entries=Object.entries(progress.get(courseId)?.bookmarks??{}).filter(([,v])=>v);
   content.innerHTML=`<h1>Marcações</h1>${entries.length?entries.map(([id,v]:[string,any])=>`<article class="card">${pkg.screens.some(s=>s.id===id)?`<button type="button" class="course-course-pick" data-action="c-screen" data-screen="${id}">${esc(v.title)}</button><p class="muted">${esc(pkg.plan.topics.find(t=>t.id===v.topicId)?.title||'')}</p>`:`<p>${esc(v.title)} — tela indisponível nesta versão.</p>`}</article>`).join(''):'<p>Nenhuma tela marcada.</p>'}`;
  }
  if(mode==='review'){
   const entries=Object.values(progress.get(courseId)?.review??{}) as any[];
   content.innerHTML=`<h1>Revisar erros</h1>${entries.length?entries.map(v=>{const s=pkg.screens.find(s=>s.id===v.screenId);return s?`<button type="button" class="course-review-item" data-action="c-review-screen" data-screen="${s.id}">${esc(s.title)}</button>`:'<p>Atividade de uma revisão anterior indisponível; histórico preservado.</p>';}).join(''):'<p>Nenhum erro pendente de revisão.</p>'}`;
  }
  if(mode==='reader'&&t){
   if(t.kind==='source'){const offset=t.sourceOffset??0,source=await api('course_source_get',{courseId:t.courseId,publicationRevision:t.revision,sourceId:t.sourceId,offset,limit:50});if(disposed||current()?.id!==t.id)return;content.innerHTML=`<h1>${esc(source.title)}</h1>${source.blocks.map((b:any)=>`<section>${b.locator?`<p class="muted">${esc(b.locator)}</p>`:''}${renderCourseMarkdown(b.text)}</section>`).join('')}`;button('c-prev').disabled=offset===0;button('c-next').disabled=offset+50>=source.total;button('c-prev').setAttribute('aria-label','Passagens anteriores da fonte');button('c-next').setAttribute('aria-label','Próximas passagens da fonte');root.querySelector('.course-position')!.textContent=`${offset+1}–${Math.min(offset+50,source.total)} / ${source.total}`;}
   else {const s=screenFor(t);if(!s)content.innerHTML='<h1>Tela indisponível</h1><p>O curso foi atualizado. Consulte o índice; seu histórico foi preservado.</p>';else{
    const topic=pkg.plan.topics.find(x=>x.id===s.topicId)!,index=topic.screenIds.indexOf(s.id),q=t.review?(s.reviewActivity??s.activity):s.activity;
    content.innerHTML=`<h1>${esc(s.title)}</h1>${t.review?'':renderCourseBlocks(s.blocks)}${q?activity(q,t):''}${s.references.length?`<nav class="course-citations" aria-label="Fontes">${s.references.map((a,i)=>`<button type="button" data-action="c-source" data-source="${a.sourceId}" data-element="${a.elementId}">Fonte ${i+1}${a.locator?' · '+esc(a.locator):''}</button>`).join('')}</nav>`:''}`;
    button('c-prev').disabled=index===0||!!t.review;button('c-prev').setAttribute('aria-label','Tela anterior');button('c-next').disabled=false;button('c-next').setAttribute('aria-label',t.review?'Voltar à revisão':index===topic.screenIds.length-1?'Concluir assunto':'Próxima tela');
    button('c-bookmark').disabled=false;button('c-bookmark').setAttribute('aria-pressed',String(!!progress.get(courseId)?.bookmarks?.[s.id]));button('c-bookmark').setAttribute('aria-label',progress.get(courseId)?.bookmarks?.[s.id]?'Desmarcar tela':'Marcar tela');
    root.querySelector('.course-position')!.textContent=t.review?'Revisão':`${index+1} / ${topic.screenIds.length}`;
   }}
  }
  reading.scrollTop=mode==='reader'?(t?.scroll??0):0;if(focus)reading.focus();
 }
 async function openScreen(screenId:string,review=false){const pkg=packages.get(courseId)!,s=pkg.screens.find(s=>s.id===screenId);if(!s)throw Error('Tela indisponível.');const topic=pkg.plan.topics.find(t=>t.id===s.topicId)!;await save();const t:Tab={id:crypto.randomUUID(),kind:'topic',courseId,topicId:topic.id,screenId,revision:pkg.revision,title:review?'Revisão · '+topic.title:topic.title,scroll:0,review};tabs.push(t);active=t.id;mode='reader';if(!review)await event('position',s);await save();await draw(true);}
 async function act(target:HTMLElement){
  const action=target.dataset.action,t=current();
  if(action==='c-home'){await save();options.onExit();return;}
  if(['c-index','c-add','c-review','c-marks'].includes(action!)){await save();mode=({'c-index':'index','c-add':'picker','c-review':'review','c-marks':'marks'} as const)[action as 'c-index'];await draw(true);return;}
  if(action==='c-course'){await save();courseId=target.dataset.course!;if(!packages.has(courseId))await load(courseId);mode='index';await draw(true);return;}
  if(action==='c-topic'){const pkg=packages.get(courseId)!,topic=pkg.plan.topics.find(t=>t.id===target.dataset.topic)!;const previous=progress.get(courseId)?.positions?.[topic.id]?.screenId;await openScreen(topic.screenIds.includes(previous)?previous:topic.screenIds[0]);return;}
  if(action==='c-screen'||action==='c-review-screen'){await openScreen(target.dataset.screen!,action==='c-review-screen');return;}
  if(action==='c-tab'){await save();active=target.dataset.id!;courseId=current()!.courseId;mode='reader';await draw(true);return;}
  if(action==='c-close'){await save();tabs=tabs.filter(t=>t.id!==target.dataset.id);if(active===target.dataset.id){active=tabs.at(-1)?.id??null;if(active){courseId=current()!.courseId;mode='reader';}else mode='index';}await store.putRecord('course-tabs',tabs);await draw();const focus=tabstrip.querySelector<HTMLButtonElement>('[aria-selected="true"]')??button('c-add');focus.focus({preventScroll:true});return;}
  if(!t)return;const screen=screenFor(t);
  if(action==='c-source'){await save();let offset=0,found:any;for(;;offset+=50){found=await api('course_source_get',{courseId,publicationRevision:packages.get(courseId)!.revision,sourceId:target.dataset.source!,offset,limit:50});if(found.blocks.some((b:any)=>b.id===target.dataset.element)||offset+50>=found.total)break;}const source:Tab={id:crypto.randomUUID(),kind:'source',courseId,sourceId:target.dataset.source!,sourceOffset:offset,revision:packages.get(courseId)!.revision,title:found.title,scroll:0};tabs.push(source);active=source.id;mode='reader';await save();await draw(true);return;}
  if(t.kind==='source'&&(action==='c-prev'||action==='c-next')){t.sourceOffset=Math.max(0,(t.sourceOffset??0)+(action==='c-next'?50:-50));t.scroll=0;await store.putRecord('course-tabs',tabs);await draw(true);return;}
  if(!screen)return;
  if(action==='c-bookmark'){await save();await event('bookmark',screen,{selected:!progress.get(courseId)?.bookmarks?.[screen.id]});await draw();return;}
  if(action==='c-answer'){const selected=content.querySelector<HTMLInputElement>('input[name="answer"]:checked');if(!selected){announce('Escolha uma alternativa.');return;}const q=t.review?(screen.reviewActivity??screen.activity):screen.activity;const result=await event('attempt',screen,{activityId:q!.id,optionId:selected.value,review:!!t.review});t.feedback??={};t.feedback[feedbackKey(q!,t)]={optionId:selected.value,correct:result.feedback?.correct??selected.value===q!.correctOptionId};await save();await draw();button('c-answer').focus({preventScroll:true});announce(t.feedback[feedbackKey(q!,t)].correct?'Resposta correta. Retorno disponível.':'Resposta registrada. Confira o retorno.');return;}
  if(action==='c-prev'||action==='c-next'){
   if(t.review){mode='review';await draw(true);return;}
   const topic=packages.get(courseId)!.plan.topics.find(x=>x.id===screen.topicId)!,index=topic.screenIds.indexOf(screen.id);if(action==='c-next')await event('visited',screen);
   const next=index+(action==='c-next'?1:-1);if(next>=topic.screenIds.length){mode='index';await draw(true);return;}
   t.screenId=topic.screenIds[next];t.scroll=0;await event('position',screenFor(t)!);await store.putRecord('course-tabs',tabs);await draw(true);
  }
 }
 root.addEventListener('submit',e=>e.preventDefault(),{signal});
 root.addEventListener('click',e=>{const target=(e.target as Element).closest<HTMLElement>('[data-action^="c-"]');if(!target||busy)return;busy=true;root.setAttribute('aria-busy','true');void act(target).catch(e=>{announce(e.message);content.insertAdjacentHTML('afterbegin',`<p role="alert" class="error">${esc(e.message)}</p>`);}).finally(()=>{busy=false;root.setAttribute('aria-busy','false');});},{signal});
 tabstrip.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;const all=[...tabstrip.querySelectorAll<HTMLButtonElement>('[role=tab]')],i=all.indexOf(document.activeElement as HTMLButtonElement);if(i<0)return;e.preventDefault();all[(i+(e.key==='ArrowRight'?1:all.length-1))%all.length]?.focus();},{signal});
 const tabsObserver=new ResizeObserver(revealActiveTab);tabsObserver.observe(tabstrip);
 for(const name of ['pagehide','um-flush'])window.addEventListener(name,()=>void save(),{signal});
 // Session cleanup removes this partition; do not enqueue a new tab write while
 // it is being cleared. Ordinary navigation still persists the reading position.
 await draw();return (discard=false)=>{if(disposed)return;disposed=true;if(!discard)void save();tabsObserver.disconnect();controller.abort();root.classList.remove('course-main');};
}
