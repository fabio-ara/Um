import {openShell,selectArea} from './shell.ts';
import {showAccess} from './entry-access.ts';
import {renderUiIcon as commandIcon} from './icons.js';
import {mountResetRecovery} from './reset-recovery-view.ts';
import {mountPreparationRequest} from './preparation-request-view.ts';
import './style.css';
import {auth,remote,mcpUrl,recoveryLink,requireAccount} from './api.ts';
import {gettingStarted,allPages} from './getting-started.ts';
import {mountAuth} from './auth-view.ts';
import {escapeHtml as esc,iconButton,announce,fitSheet} from './dom.ts';
import {mountPreparation,preparationStatus} from './preparation-view.ts';
import {mountForm} from './form-view.ts';
import {mountProfiles,profileName} from './profile-view.ts';

import {mountConsent} from './oauth-view.ts';
import {studyClient} from './study-api.ts';
import {clearAccount} from './offline.ts';
import {courseClient} from './course-client.ts';
import {mountCourseWorkspace} from './course-view.ts';
import {getCodeSession,clearCodeSession,enterCode,codeRemote} from './code-session.ts';
import {contestTree,contestDisciplineCard,contestCard,editionCard} from './navigation-view.ts';
import {installIconHints} from './icon-hints.ts';
import type {Session} from '@supabase/supabase-js';
installIconHints();
window.addEventListener('resize',()=>{
 document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(fitSheet);
});

const app=document.getElementById('app')!;let session:Session|null=null,profileId:string|null=null,dispose:((discard?:boolean)=>void)|undefined,screen='home';
const clients=new Map<string,Awaited<ReturnType<typeof studyClient>>>();
let activeCourseClient:Awaited<ReturnType<typeof courseClient>>|null=null,selectedContest:string|null=null,selectedDiscipline:string|null=null;
let subviewBack:(()=>void)|null=null;let repertoireIntent=0;let repertoireExit:(()=>void)|null=null;
const courseClients=new Map<string,Awaited<ReturnType<typeof courseClient>>>();
window.addEventListener('um-memory-invalidated',event=>{const detail=(event as CustomEvent).detail;if(detail.profileId!==profileId)return;if(screen==='repertoire'||repertoireExit!==null||app.querySelector('.repertoire-loading')){if(detail.reason==='reset'){const target=app.querySelector<HTMLElement>('main');if(target)void openRepertoire(target,repertoireExit??(()=>void show('account'))).catch(e=>error(target,e));}return;}if(detail.reason==='local-form-change'&&app.querySelector('#preparation'))return;dispose?.(true);dispose=undefined;void show('home').then(()=>announce('As referências ou autorizações mudaram. As cópias antigas foram retiradas deste dispositivo.'));});
async function coursesClient(profile:string){const guest=getCodeSession(),account=guest?.sessionId||session?.user.id;if(!account)throw Error('Entre na conta ou use seu código.');const key=account+':'+profile;let c=courseClients.get(key);if(!c){c=await courseClient(account,profile,(task,args)=>guest?codeRemote(task,args):remote(task,args,account));courseClients.set(key,c);}return c;}
let accountEpoch=0,accountCleanup:Promise<void>=Promise.resolve(),recoveryPending=recoveryLink,creatingProfile=false;
async function client(profile='account'){const accountId=session?.user.id,epoch=accountEpoch;if(!accountId)throw Error('Entre na conta.');await accountCleanup;if(epoch!==accountEpoch)throw Error('A conta mudou. Reabra o estudo.');const key=[accountId,profile].join(':');let value=clients.get(key);if(!value){value=await studyClient(accountId,profile);if(epoch!==accountEpoch){value.close();throw Error('A conta mudou. Reabra o estudo.');}clients.set(key,value);}return value;}
async function api(task:string,args:Record<string,unknown>){return (await client()).api(task,args);}
const themeNames={system:'Sistema',light:'Claro',dark:'Escuro'};
const storedTheme=localStorage.getItem('um-theme');
let theme:keyof typeof themeNames=storedTheme==='light'||storedTheme==='dark'?storedTheme:'system';
function setTheme(){const dark=theme==='dark'||theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.colorMode=dark?'dark':'light';}setTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',setTheme);
let beforeLeave:(()=>Promise<void>)|null=null;
let accountOrigin:'home'|'repertoire'='home';
let leaving=false;
function setSubviewBack(back:()=>void){
 subviewBack=back;
 selectArea(app,repertoireExit?'repertoire':'studies',true);
 app.querySelector('.shell')?.scrollTo(0,0);
}
function shell(){
 repertoireIntent++;
 dispose?.();
 dispose=undefined;
 repertoireExit=null;
 beforeLeave=null;
 subviewBack=null;
 return openShell(app,screen,screen==='authorize'?'public':session?'account':getCodeSession()?'code':'public');
}
async function leaveView(root:HTMLElement){
 if(leaving)return false;
 if(!beforeLeave)return true;
 leaving=true;
 root.inert=true;
 try{
  await beforeLeave();
  return root.isConnected;
 }finally{
  root.inert=false;
  leaving=false;
 }
}

function connectionUnavailable(e:unknown){const problem=e as any;return ['OFFLINE','OFFLINE_MISSING'].includes(problem?.code)||problem?.status>=500||e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);}
function error(root:HTMLElement,e:unknown){root.insertAdjacentHTML('beforeend',`<p class="error" role="alert">${esc(connectionUnavailable(e)?'Não foi possível conectar. Reabra este conteúdo quando a conexão voltar.':(e as Error).message)}</p>`);}
async function show(name:string){
 if(name==='account'&&screen!=='account')accountOrigin=repertoireExit&&session?'repertoire':'home';
 screen=name;activeCourseClient=null;const root=shell();try{if(name==='course'){if(!session&&!getCodeSession()){await account(root);root.insertAdjacentHTML('afterbegin',`<p>Entre para abrir o curso recebido, ou use seu código de acesso.</p><button data-action=use-code aria-label="Usar código de acesso" class="icon-button icon-button--labeled">${commandIcon('key')}<span class="icon-button__label">Usar código de acesso</span></button>`);}else{const target=new URLSearchParams(location.hash.slice(1)).get('course')!;const loaded=getCodeSession()?await codeRemote('course_get',{courseId:target,editionId:new URLSearchParams(location.hash.slice(1)).get('edition')??undefined}):await remote('course_get',{courseId:target,editionId:new URLSearchParams(location.hash.slice(1)).get('edition')??undefined},session!.user.id);if(root.isConnected){profileId=loaded.course.profile_id;await openCourse(root,target,new URLSearchParams(location.hash.slice(1)).get('edition')??undefined);}}}else if(name==='signup'){root.innerHTML='<h1>Criar conta</h1>';dispose=mountAuth(root,'signup',()=>void show('home'));root.querySelector<HTMLInputElement>('input[name=email]')?.focus();}else if(name==='code')codeEntry(root);else if(name==='authorize')dispose=mountConsent(root,new URLSearchParams(location.hash.slice(1)).get('authorize')||'');else if(getCodeSession()&&name!=='account')await codeHome(root,name);else if(name==='recover'||name==='password'){root.innerHTML='<h1>Conta</h1>';dispose=mountAuth(root,name,()=>{recoveryPending=false;const url=new URL(location.href);url.searchParams.delete('recovery');url.hash='';history.replaceState(null,'',url);void show('account');},session?.user.id);}else if(name==='account')await account(root);else if(!session)welcome(root);else if(name==='repertoire')await openRepertoire(root,returnHome);else await home(root,name);}catch(e){error(root,e);}}
function welcome(root:HTMLElement){root.innerHTML='<section class="entry-card"><h1>Entrar no Um</h1><div id="entry-form"></div></section>';dispose=mountAuth(root.querySelector<HTMLElement>('#entry-form')!,'login',()=>void show(initialScreen()));}
function codeEntry(root:HTMLElement){root.innerHTML=`<section class="card"><h1>Usar código de acesso</h1><p>Cole o código recebido de quem preparou seu estudo.</p><label class="field">Código de acesso<input id="study-code" autocomplete="off" autocapitalize="none" spellcheck="false" required></label><div class="submit-row">${iconButton('sign-in','Abrir meu estudo','code-submit')}</div></section>`;}
async function codeHome(root:HTMLElement,name='home'){
 const guest=getCodeSession()!;profileId=guest.profileId;
 root.innerHTML='<section class="card code-session-check"><h1>Verificando acesso ao código</h1><p role="status">Conferindo se este acesso continua válido. O conteúdo salvo neste dispositivo permanece disponível.</p></section>';
 const current=()=>root.isConnected&&getCodeSession()?.sessionId===guest.sessionId;
 const c=await coursesClient(profileId);let warning='';
 if(!current())return;
 if(navigator.onLine){
  try{await codeRemote('study_session_get',{});}
  catch(e){
   if(!current())return;
   if([401,403,404].includes((e as any).status)){
    let cleanupFailed=false;
    try{await c.store.clear();}catch{cleanupFailed=true;}
    c.close();
    if(!current())return;
    courseClients.clear();clearCodeSession();
    try{await clearAccount(guest.sessionId);}catch{cleanupFailed=true;}
    if(!root.isConnected||getCodeSession())return;
    welcome(root);
    root.insertAdjacentHTML('afterbegin',cleanupFailed
     ?'<p class="error" role="alert">O acesso por código não está mais disponível. A limpeza local não terminou; reabra o aplicativo e tente novamente.</p>'
     :'<p class="error" role="alert">O acesso por código não está mais disponível. Peça um novo código a quem preparou seu estudo.</p>');
    return;
   }
   warning=(e as any)?.code==='TRANSPORT'
    ?'Não foi possível confirmar o acesso a tempo. O conteúdo salvo neste dispositivo continua disponível.'
    :'Sem conexão. O conteúdo salvo neste dispositivo continua disponível.';
  }
 }else warning='Sem conexão. O conteúdo salvo neste dispositivo continua disponível.';
 if(!current())return;

 if(name==='repertoire'){await openRepertoire(root,returnHome);return;}
 root.querySelector('.code-session-check')?.remove();
 if(warning)root.insertAdjacentHTML('beforeend',`<p class="muted code-session-warning" role="status">${esc(warning)}</p>`);
 await navigation(root,name,'<p class="muted">Perfil do acesso recebido</p>');

}
async function navigation(root:HTMLElement,name:string,profile=''){
 if(name==='home'){await studyHome(root,profile);return;}
 root.insertAdjacentHTML('afterbegin',profile);
 root.insertAdjacentHTML('beforeend','<div class="navigation-list"></div>');const target=root.querySelector<HTMLElement>('.navigation-list')!;
 target.setAttribute('aria-busy','true');
 try{
 if(!profileId){target.innerHTML='<h1>Concursos</h1><p>Nenhum concurso.</p>'+gettingStarted(true);return;}
 const c=await coursesClient(profileId),courses=await allPages(c.api,'course_list',{profileId});
 let preparations:any[]=[],html='',warning='';
 try{preparations=await allPages(c.api,'preparation_list',{profileId});}catch(e){if(!connectionUnavailable(e))throw e;warning='<p>Conecte-se para consultar preparações ainda não salvas neste dispositivo.</p>';}
 const groups=contestTree(courses.filter((c:any)=>c.metadata.purpose!=='personal_integration'),preparations);
 if(!root.isConnected)return;
 if(name==='contest'||name==='discipline'){
  const group=groups.find(g=>g.key===selectedContest);html=group?`<h1>${esc(group.title)}</h1>${group.role?`<p>${esc(group.role)}</p>`:''}`:'<h1>Concurso</h1>';
  if(name==='discipline'){
   const discipline=group?.disciplines.find(d=>d.key===selectedDiscipline);
   if(!discipline){target.innerHTML=html+'<p>Esta disciplina não está disponível neste perfil.</p>';return;}
   html+=`<h2>${esc(discipline.title)}</h2>`;
   for(const course of discipline.courses.filter(c=>c.active_revision)){html+=`<section class="course-editions" aria-label="${esc(course.title)}">${await editionCards(c,course)}</section>`;if(!target.isConnected)return;}
   for(const p of discipline.preparations)html+=`<article class="card study-card"><div><h3>${p.course_id?'Perguntas e referências':'Preparação'}</h3><p>${esc(preparationStatus(p.status))}</p></div>${iconButton('edit','Abrir perguntas e preparação de '+discipline.title,'preparation',`data-preparation="${esc(p.id)}"`)}</article>`;
   if(!discipline.preparations.length&&!discipline.courses.some(c=>c.active_revision))html+='<p>Nenhum curso publicado ainda. A edição completa ficará disponível aqui.</p>';
  }else html+=group?.disciplines.map(contestDisciplineCard).join('')||'<p>Nenhuma disciplina preparada ainda.</p>';
 }else{html='<h1>Concursos</h1>'+(groups.length?groups.map(contestCard).join(''):'<p>Nenhum concurso publicado.</p>');}
 if(name!=='discipline'&&(!getCodeSession()))html+=`<div class="submit-row">${iconButton('plus',name==='contest'?'Preparar outra disciplina':'Preparar uma disciplina','preparation-request','data-purpose="contest"')}</div>`;
 // Expose the complete destination together, so its headings and controls
 // are available in the same visual and accessibility update.
 if(target.isConnected)target.innerHTML=html+warning;
 }finally{
 target.setAttribute('aria-busy','false');
  // Announce the completed destination, including cards inserted after reads.
  // Do not leave keyboard/accessibility focus on a removed navigation button.
  if(target.isConnected)root.focus({preventScroll:true});
 }
}
async function openCourse(root:HTMLElement,courseId:string,editionId?:string){
 const owner=profileId!;
 const client=await coursesClient(owner);
 if(!root.isConnected)return;
 dispose?.();dispose=undefined;
 screen='course';
 activeCourseClient=client;
 selectArea(app,'studies',true);
 root.closest('.shell')!.scrollTop=0;
 const workspace=await mountCourseWorkspace(root,{
  courseId,editionId,profileId:owner,api:client.api,store:client.store,onSync:courseConnection
 });
 if(!root.isConnected){workspace.dispose(true);return;}
 dispose=workspace.dispose;
 beforeLeave=workspace.beforeLeave;
}
async function courseConnection(){const current=activeCourseClient;if(!current)return 'Nenhum estudo aberto.';let failure='';try{await current.sync();}catch(e){failure=` Não foi possível confirmar a sincronização. ${(e as Error).message} Feche esta janela e tente sincronizar novamente.`;}const ops=await current.store.operations();return `${navigator.onLine?'Conectado':'Sem conexão'}. ${ops.filter(o=>o.state!=='confirmed').length} operações aguardam confirmação ou revisão.${failure}`;}

async function editionCards(client:Awaited<ReturnType<typeof courseClient>>,course:any){
 let html='';for(const edition of course.editions??[]){
  if(!edition.latest_revision)continue;
  try{
   const loaded=await client.api('course_get',{courseId:course.id,editionId:edition.id}),state=await client.api('course_study_get',{courseId:course.id,editionId:edition.id}),pkg=loaded.package;
   if(!pkg)continue;const done=pkg.screens.filter((s:any)=>state.data.visited?.[s.id+':'+pkg.screenHashes[s.id]]).length;
   html+=editionCard(course,edition,done,pkg.screens.length,await client.store.record('course-last-edition:'+course.id)===edition.id);
  }catch(e){
   if((e as any).code==='CONTEXT_REVOKED')html+=`<article class="card edition-card"><h3>${esc(edition.title)}</h3><p>Esta edição foi retirada após uma mudança nas referências autorizadas. Uma nova revisão precisa ser preparada.</p></article>`;
   else if(connectionUnavailable(e))html+=`<article class="card edition-card"><h3>${esc(edition.title)}</h3><p>Esta edição ainda precisa ser carregada com conexão neste dispositivo.</p><button type="button" class="navigation-card icon-button icon-button--labeled" data-action="open-course" data-course="${esc(course.id)}" data-edition="${esc(edition.id)}" aria-label="Carregar esta edição com conexão">${commandIcon('cloud')}<span class="icon-button__label">Carregar esta edição com conexão</span></button></article>`;
   else throw e;
  }
 }return html;
}
async function renderPreparations(target:HTMLElement,profile:string,contest?:string|null,contestOnly=false){
 const c=await coursesClient(profile);let preparations:any[];
 try{preparations=await allPages(c.api,'preparation_list',{profileId:profile});}catch(e){if(!connectionUnavailable(e))throw e;target.insertAdjacentHTML('beforeend','<p>Conecte-se para conferir as preparações ainda não carregadas neste dispositivo.</p>');preparations=[];}
 // codeHome already revalidates the session and records its current scope. A
 // second unguarded request here must not prevent opening cached studies when
 // the network is unavailable despite navigator.onLine reporting true.
 const guest=getCodeSession();
 let count=0;
 for(const p of preparations){if(contestOnly&&p.purpose!=='contest'||contest&&JSON.stringify([p.objective.contest,p.objective.role])!==contest)continue;
 target.insertAdjacentHTML('beforeend',`<article class="card"><h2>${esc(p.title)}</h2><p>${esc(preparationStatus(p.status))}</p><button type="button" data-action="preparation" data-preparation="${esc(p.id)}" aria-label="Abrir preparação e respostas" class="icon-button icon-button--labeled">${commandIcon('edit')}<span class="icon-button__label">Abrir preparação e respostas</span></button></article>`);count++;}
 return count;
}
async function openCourseQuestionnaire(root:HTMLElement,id:string,onExit=returnHome){
 setSubviewBack(onExit);
 dispose?.();const c=await coursesClient(profileId!),guest=getCodeSession();dispose=await mountForm(root,id,(name,args)=>c.api(name,name==='questionnaire_submit'?{...args,origin:guest?'study_session':'account_app'}:args),onExit,true,back=>setSubviewBack(back));
}

async function openRepertoire(root:HTMLElement,onExit:()=>void){
 repertoireExit=onExit;const intention=++repertoireIntent,owner=session?.user.id,guest=getCodeSession();
 dispose?.();dispose=undefined;beforeLeave=null;
 subviewBack=onExit;selectArea(app,'repertoire',screen!=='repertoire');
 root.innerHTML='<section class="repertoire-loading" aria-busy="true"><h1>Meu repertório</h1><p role="status">Abrindo seu repertório…</p></section>';
 if(guest)throw Error('Entre na conta titular para abrir o repertório.');
 else {
  if(!owner)throw Error('Entre na conta para abrir seu repertório.');
  const profiles=(await allPages(api,'profile_list')).filter((p:any)=>p.holderId===owner);
  if(!profiles.length){await createSelfProfile(owner);profiles.push(await api('profile_get',{profileId}));}
  if(intention!==repertoireIntent||!root.isConnected||session?.user.id!==owner)return;
  if(!profiles.some((p:any)=>p.id===profileId))profileId=profiles.length===1?profiles[0].id:null;
  if(!profileId){
   root.innerHTML='<section class="repertoire-loading"><h1>Meu repertório</h1>'+(profiles.length?'<label class="field">Qual perfil deseja abrir?<select id="repertoire-profile"><option value="">Escolha um perfil</option>'+profiles.map((p:any)=>`<option value="${esc(p.id)}">${esc(profileName(p,owner))}</option>`).join('')+'</select></label>':'<p>Crie seu perfil na Conta para guardar lembranças.</p>')+'</section>';
   root.querySelector('#repertoire-profile')?.addEventListener('change',e=>{profileId=(e.target as HTMLSelectElement).value;void openRepertoire(root,onExit).catch(e=>error(root,e));},{once:true});return;
  }
 }

 // The first read can synchronize a changed memory epoch. Keep that refresh
 // within the repertoire while it opens; reset still leaves this screen.
 root.innerHTML='<section class="repertoire-loading" aria-busy="true"><p role="status">Abrindo seu repertório…</p></section>';
 const [c,{mountRepertoire}]=await Promise.all([coursesClient(profileId),import('./records.ts')]);if(!root.isConnected||intention!==repertoireIntent)return;
 const editor=mountRepertoire(root,{profileId,api:c.api,onExit,onBackChange:(back,internal)=>{
  if(!root.isConnected||!back)return;
  subviewBack=back;
  selectArea(app,'repertoire',Boolean(internal)||screen!=='repertoire');
 }});
 beforeLeave=editor.beforeLeave;
 dispose=editor.dispose;
}
async function openPreparation(root:HTMLElement,id:string,onExit:()=>void){
 dispose?.();beforeLeave=null;repertoireExit=null;setSubviewBack(onExit);const c=await coursesClient(profileId!);
 const reopen=()=>void openPreparation(root,id,onExit).catch(e=>error(root,e));
 dispose=await mountPreparation(root,{canChoosePrivateStories:!getCodeSession(),preparationId:id,profileId:profileId!,api:c.api,store:c.store,onExit,onBackChange:back=>{setSubviewBack(back);},onRepertoire:()=>void openRepertoire(root,reopen).catch(e=>error(root,e)),onQuestionnaire:qid=>void openCourseQuestionnaire(root,qid,reopen).catch(e=>error(root,e))});
}

async function renderCourses(target:HTMLElement,profile:string){
 const c=await coursesClient(profile),courses=await allPages(c.api,'course_list',{profileId:profile});let count=await renderPreparations(target,profile),group='';
 for(const course of courses.filter((c:any)=>!c.active_revision&&!c.preparation_id)){target.insertAdjacentHTML('beforeend',`<article class="card"><h2>${esc(course.title)}</h2><p>Curso em preparação. A edição completa aparecerá aqui quando estiver pronta.</p></article>`);count++;}
 for(const course of courses.filter((c:any)=>c.active_revision).sort((a:any,b:any)=>(a.metadata.contest+a.metadata.role+a.title).localeCompare(b.metadata.contest+b.metadata.role+b.title))){const title=course.metadata.purpose==='personal_integration'?'Integração pessoal':course.metadata.contest+' — '+course.metadata.role;if(group!==title){target.insertAdjacentHTML('beforeend',`<h2>${esc(title)}</h2>`);group=title;}target.insertAdjacentHTML('beforeend',`<section class="course-editions" aria-label="${esc(course.title)}"><h2>${esc(course.title)}</h2>${await editionCards(c,course)}</section>`);count++;}
 let forms:any[];try{forms=await allPages(c.api,'questionnaire_list',{profileId:profile});}catch(e){if(!connectionUnavailable(e))throw e;target.insertAdjacentHTML('beforeend','<p>Conecte-se para conferir os questionários ainda não carregados neste dispositivo.</p>');forms=[];count++;}
 for(const form of forms.filter((f:any)=>f.published&&!f.preparation_id&&!f.course_id)){
  try{const loaded=await c.api('questionnaire_get',{questionnaireId:form.id}),answered=loaded.submission?.formRevision===form.revision;target.insertAdjacentHTML('beforeend',`<article class="card study-card"><div><h3>${esc(form.title||'Questionário')}</h3><p class="muted">${loaded.definition.questions.length} perguntas${answered?' · respostas enviadas':''}</p></div>${iconButton('edit',answered?'Consultar ou corrigir respostas':'Responder questionário','course-questionnaire',`data-form="${form.id}"`)}</article>`);}
  catch(e){if(!connectionUnavailable(e))throw e;target.insertAdjacentHTML('beforeend',`<article class="card"><h3>${esc(form.title||'Questionário')}</h3><p>Este questionário ainda precisa ser carregado com conexão neste dispositivo.</p>${iconButton('edit','Carregar questionário com conexão','course-questionnaire',`data-form="${form.id}"`)}</article>`);}count++;
 }
 if(!count&&getCodeSession())target.innerHTML='<p>Nenhum curso ou questionário disponível neste código de acesso ainda.</p>';return count;
}

function returnHome(){history.replaceState(null,'',location.pathname+location.search);void show('home');}

async function home(root:HTMLElement,name='home'){
 const viewIntent=repertoireIntent;const accountId=session!.user.id,profiles=(await allPages(api,'profile_list')).filter((p:any)=>p.holderId===accountId||!p.holderId&&p.creatorId===accountId);
 if(!root.isConnected||viewIntent!==repertoireIntent)return;
 if(!profileId||!profiles.some((p:any)=>p.id===profileId))profileId=profiles.length===1?profiles[0].id:null;
 if(!profiles.length){await createSelfProfile(accountId);if(!root.isConnected||viewIntent!==repertoireIntent)return;profiles.push(await api('profile_get',{profileId}));}
 const choice=profiles.length>1?`<div class="field profile-choice"><label for="profile">Perfil em uso</label><select id="profile"><option value="">Escolha um perfil</option>${profiles.map((p:any)=>`<option value="${p.id}" ${p.id===profileId?'selected':''}>${esc(profileName(p,accountId))}</option>`).join('')}</select></div>`:profiles.length&&profileName(profiles[0],accountId)!=='Meu perfil'?`<p class="profile-in-use muted">${esc(profileName(profiles[0],accountId))}</p>`:'';
 const loading=navigation(root,name,choice);
 root.querySelector('#profile')?.addEventListener('change',e=>{profileId=(e.target as HTMLSelectElement).value;selectedContest=null;selectedDiscipline=null;void show(['contest','discipline'].includes(name)?'contests':name);});
 await loading;
}
async function studyHome(root:HTMLElement,profile:string){
 root.insertAdjacentHTML('beforeend',`<section class="study-home"><div class="section-title"><h1>O que você quer estudar?</h1></div>${profile}<div id="studies" aria-busy="true"></div></section>`);
 const target=root.querySelector<HTMLElement>('#studies')!;
 if(!profileId){target.innerHTML='<p>Escolha o perfil para abrir seus estudos.</p>';target.setAttribute('aria-busy','false');return;}
 let count=await renderCourses(target,profileId);
 if(!root.isConnected)return;
 if((await coursesClient(profileId)).savedLibrary)target.insertAdjacentHTML('afterbegin','<p role="status">Conecte-se para conferir estudos ainda não carregados neste aparelho.</p>');

 if(!count)target.innerHTML='<p class="muted">Nenhum estudo disponível ainda.</p>'+(!getCodeSession()?'':'<p>Este código mostra somente os estudos e questionários que foram liberados para você.</p>');
 if(!getCodeSession())target.insertAdjacentHTML('beforeend',`<div class="prepare-options">${iconButton('plus','Estudar para concurso','preparation-request','data-purpose="contest"')}${iconButton('link','Relacionar assuntos','preparation-request','data-purpose="personal_integration"')}</div>`);

 target.setAttribute('aria-busy','false');
}

function themeAction(){
 return iconButton('theme-'+theme,'Tema '+themeNames[theme],'theme','',{visibleLabel:themeNames[theme]});
}

async function account(root:HTMLElement){
 const accountId=session?.user.id;
 const privacy='<a href="https://github.com/fabio-ara/Um/blob/main/docs/privacidade.md" target="_blank" rel="noopener">Privacidade e pedidos sobre dados</a>';
 root.innerHTML=`<div class="section-title"><h1>Conta</h1>${themeAction()}</div>`;
 if(getCodeSession()){
  root.insertAdjacentHTML('beforeend',`<div class="account-footer">${privacy}${iconButton('sign-out','Sair do acesso por código','code-logout')}</div>`);
  return;
 }
 if(!session||!accountId){dispose=mountAuth(root,'login',()=>void show('home'));return;}
 const invite=new URLSearchParams(location.hash.slice(1)).get('invite');
 root.insertAdjacentHTML('beforeend',`<div class="account-view">
  <p class="account-email">${esc(session.user.email||'Conta autenticada')}</p>
  <div id="transfers"></div>
  <div id="first-access"></div>
  <div id="profiles"></div>
  <section><h2>Autorizações</h2><div id="grants" aria-live="polite"><p class="muted">Conferindo autorizações…</p></div></section>
  <details class="card account-invite" ${invite?'open':''}>
   <summary>${commandIcon('key')}Aceitar convite</summary>
   <label class="field">Código do convite<input id="invite" autocomplete="off" value="${esc(invite)}"></label>
   ${iconButton('ready-state','Aceitar convite nesta conta','accept-invite')}
  </details>
  <section class="card" id="file-removal" hidden><h2>Remoção de arquivos</h2><p id="data-status" role="status"></p>${iconButton('reset','Retomar remoção de arquivos','data-cleanup')}</section>
  <div class="account-footer">${privacy}${iconButton('sign-out','Sair e limpar dados locais da conta','logout')}</div>
 </div>`);
 const current=()=>root.isConnected&&session?.user.id===accountId;
 const grants=root.querySelector<HTMLElement>('#grants')!;
 const help=root.querySelector<HTMLElement>('#first-access')!;
 const controller=new AbortController();
 const access=showAccess(grants,accountId,controller.signal);
 dispose=()=>controller.abort();
 void refreshDeletionStatus(root);
 void showTransfers(root.querySelector<HTMLElement>('#transfers')!,accountId);
 const close=await mountProfiles(root.querySelector<HTMLElement>('#profiles')!,{
  accountId,api:(task,args)=>remote(task,args,accountId),
  onProfiles:profiles=>{
   if(!current())return;
   help.innerHTML=gettingStarted(!root.querySelector('.profile-load-error')&&!profiles.some(p=>p.holderId===accountId||!p.holderId&&p.creatorId===accountId));
   access(profiles);
  },
  onInvalidated:async id=>{
   let deleted=false;
   try{await remote('profile_get',{profileId:id},accountId);}catch(e){if((e as any)?.status===404)deleted=true;else throw e;}
   await (await client()).store.clear();
   if(deleted){
    for(const [key,c]of clients)if(key.split(':')[1]===id){await c.store.clear();c.close();clients.delete(key);}
    if(profileId===id)profileId=null;
    await cleanupData();
    await refreshDeletionStatus(root);
   }
  }
 });
 if(!current()){controller.abort();close();return;}
 dispose=()=>{controller.abort();close();};
}

async function showTransfers(target:HTMLElement,accountId:string){
 try{
  const transfers=await remote('transfer_list',{},accountId);
  if(!target.isConnected)return;
  const pending=transfers.items.filter((t:any)=>t.to_id===accountId&&t.status==='pending');
  if(pending.length)target.innerHTML=`<section class="card"><h2>Transferências de perfil</h2>
   <p>Ao aceitar, você assume a administração do perfil existente. Cursos e histórico serão preservados. O administrador anterior perderá acesso.</p>
   ${pending.map((t:any)=>`<p>${esc(t.profile_label)}</p><div class="submit-row">
    ${iconButton('close','Recusar','transfer-decline',`data-transfer="${esc(t.id)}"`)}
    ${iconButton('ready-state','Aceitar transferência','transfer-accept',`data-transfer="${esc(t.id)}"`)}
   </div>`).join('')}</section>`;
 }catch{target.innerHTML='<p class="muted">Conecte-se para conferir as transferências de perfil.</p>';}
}
let profileCreation:Promise<void>|null=null;
async function createSelfProfile(accountId:string){
 if(profileCreation)return profileCreation;profileCreation=doCreateSelfProfile(accountId).finally(()=>{profileCreation=null;});return profileCreation;
}
async function doCreateSelfProfile(accountId:string){
 const c=await client(),key='intent:create-self';let intent=await c.store.record(key) as any;
 if(!intent){const own=(await allPages((task,args)=>remote(task,args,accountId),'profile_list')).find(p=>p.holderId===accountId);if(own){profileId=own.id;return;}intent={operationId:crypto.randomUUID(),fields:{name:'Meu perfil'},self:true};await c.store.putRecord(key,intent);}
 const receipt=await remote('operation_get',{operationId:intent.operationId},accountId)||await remote('profile_create',intent,accountId);
 if(receipt.status!=='confirmed'||!receipt.result?.profileId)throw Error('A criação ainda não foi confirmada. Tente novamente para recuperar o resultado.');
 await requireAccount(accountId);await c.store.putRecord(key,null);profileId=receipt.result.profileId;announce('Seu perfil foi criado.');
}
let cleanupRunning:Promise<void>|null=null;
const cleanupCursor=new Map<string,string>();
async function cleanupData(){
 if(cleanupRunning)return cleanupRunning;const owner=session?.user.id;if(!owner)return;
 cleanupRunning=(async()=>{
  // Bounded discovery advances by path, so removed files cannot shift a cursor.
  for(let page=0;page<10&&session?.user.id===owner;page++){
   const response=await remote('data_orphan_scan',{operationId:crypto.randomUUID(),after:cleanupCursor.get(owner)||'',limit:100},owner) as any;
   if(response.status!=='confirmed')return;
   cleanupCursor.set(owner,response.result.next||'');if(!response.result.next)break;
  }
  while(session?.user.id===owner){const response=await remote('data_cleanup',{operationId:crypto.randomUUID(),limit:100},owner) as any;if(response.status!=='confirmed'||!response.result.pending||!response.result.removed)break;}
 })().finally(()=>{cleanupRunning=null;});return cleanupRunning;
}
async function refreshDeletionStatus(root:HTMLElement){
 const panel=root.querySelector<HTMLElement>('#file-removal');
 if(!panel)return;
 const message=panel.querySelector('#data-status')!;
 try{
  const status=await remote('data_status',{},session?.user.id);
  panel.hidden=!status.pending;
  message.textContent=status.pending?`${status.pending} arquivos aguardam remoção. O acesso a eles já foi retirado.`:'';
 }catch{panel.hidden=false;message.textContent='Conecte-se para conferir a remoção dos arquivos.';}
}
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target as HTMLElement).id==='study-code'){e.preventDefault();app.querySelector<HTMLButtonElement>('[data-action=code-submit]')?.click();}});
app.addEventListener('click',async e=>{const button=(e.target as Element).closest<HTMLButtonElement>('[data-action]');if(!button||button.disabled)return;const accountId=session?.user.id,action=button.dataset.action,root=app.querySelector<HTMLElement>('main')!;try{
 if(action==='use-code'){await show('code');return;}
 if(action==='create-account'){await show('signup');return;}
 if(action==='code-submit'){const code=(root.querySelector('#study-code') as HTMLInputElement).value.trim();if(!code){root.querySelector<HTMLInputElement>('#study-code')!.reportValidity();return;}button.disabled=true;try{await enterCode(code);}finally{button.disabled=false;}await show('home');return;}
 if(action==='code-logout'){const guest=getCodeSession();clearCodeSession();dispose?.(true);dispose=undefined;for(const c of courseClients.values())c.close();courseClients.clear();if(guest)await clearAccount(guest.sessionId);await show('home');return;}
 if(action==='open-course'){await openCourse(root,button.dataset.course!,button.dataset.edition);return;}
 if(action==='course-questionnaire'){await openCourseQuestionnaire(root,button.dataset.form!);return;}
 if(action==='repertoire'||action==='studies'||action==='account'){
  if(action==='repertoire'&&repertoireExit||action==='account'&&screen==='account'||action==='studies'&&screen==='home'&&!subviewBack&&root.querySelector('#studies[aria-busy=false]')&&!root.querySelector('[role=alert]'))return;
  if(!await leaveView(root)||!root.isConnected)return;
  if(screen==='course')history.replaceState(null,'',location.pathname+location.search);
  if(action==='studies')returnHome();
  else await show(action);
  return;
 }
 if(action==='preparation-request'){
  const origin=screen,onExit=()=>void show(origin);dispose?.();setSubviewBack(onExit);const c=await coursesClient(profileId!);
  const [contest,role]=selectedContest&&origin==='contest'?JSON.parse(selectedContest):['',''];
  dispose=await mountPreparationRequest(root,{profileId:profileId!,api:c.api,onExit,context:{contest,role},purpose:button.dataset.purpose==='personal_integration'?'personal_integration':'contest',onCreated:id=>{void(async()=>{
   const p=(await c.api('preparation_get',{preparationId:id})).preparation;
   if(p.purpose==='contest'&&origin!=='home'){selectedContest=JSON.stringify([p.objective.contest??'',p.objective.role??'']);selectedDiscipline=p.objective.discipline??'';screen='discipline';}
   await openPreparation(root,id,()=>void show(origin==='home'?'home':p.purpose==='contest'?'discipline':origin));
  })().catch(e=>error(root,e));}});return;
 }
 if(action==='preparation'){const origin=screen;await openPreparation(root,button.dataset.preparation!,()=>void show(origin));return;}
 if(action==='transfer-accept'||action==='transfer-decline'){await remote('transfer_accept',{operationId:crypto.randomUUID(),transferId:button.dataset.transfer,accept:action==='transfer-accept'},accountId);await show('account');return;}
 if(action==='back'){if(leaving)return;if(screen==='course'){if(await leaveView(root))returnHome();return;}if(screen==='account'){await show(accountOrigin);return;}if(subviewBack){subviewBack();return;}await show(screen==='discipline'?'contest':screen==='contest'?'contests':'home');return;}
 if(action==='contest'){selectedContest=button.dataset.group!;selectedDiscipline=null;await show('contest');return;}
 if(action==='discipline'){selectedDiscipline=button.dataset.discipline!;await show('discipline');return;}
 if(action==='contests'||action==='recover')await show(action);
 if(action==='copy-mcp'){await navigator.clipboard.writeText(mcpUrl);announce('Endereço do Um copiado.');}
 if(action==='create-self'){if(creatingProfile)return;creatingProfile=true;button.disabled=true;try{await createSelfProfile(accountId!);returnHome();}finally{creatingProfile=false;button.disabled=false;}}
 if(action==='theme'){theme=theme==='system'?'light':theme==='light'?'dark':'system';localStorage.setItem('um-theme',theme);setTheme();button.outerHTML=themeAction();root.querySelector<HTMLElement>('[data-action=theme]')?.focus({preventScroll:true});}
 if(action==='accept-invite'){await remote('invite_accept',{operationId:crypto.randomUUID(),token:(root.querySelector('#invite') as HTMLInputElement).value.trim()},accountId);history.replaceState(null,'',location.pathname);announce('Convite aceito.');await show('home');}
 if(action==='data-cleanup'){button.disabled=true;try{await cleanupData();await refreshDeletionStatus(root);}finally{button.disabled=false;}}
 if(action==='logout'){dispose?.(true);dispose=undefined;for(const c of courseClients.values())c.close();courseClients.clear();const accountId=session!.user.id;profileId=null;for(const c of clients.values())c.close();clients.clear();const signedOut=await auth.signOut({scope:'local'});session=null;await accountCleanup;await clearAccount(accountId);await show('account');if(signedOut.error)announce('Dados locais removidos. A revogação da sessão no serviço ainda não foi confirmada.');}
 if(action==='sync'){const syncProfile=profileId,syncClient=activeCourseClient??(profileId?await coursesClient(profileId):null);const region=app.querySelector<HTMLElement>('#connection-details')!;if(region.hasChildNodes()){region.replaceChildren();button.setAttribute('aria-expanded','false');return;}if(syncClient)try{await syncClient.sync();window.dispatchEvent(new CustomEvent('um-sync-complete',{detail:{profileId:syncProfile}}));}catch(e){announce((e as Error).message);}const operations=syncClient?await syncClient.store.operations():[];button.setAttribute('aria-expanded','true');region.innerHTML=`<section class="card" id="sync-status"><h2>Conexão e dados locais</h2><p>${navigator.onLine?'Conectado':'Sem conexão'}</p><p class="muted">${operations.filter(o=>o.state!=='confirmed').length} operações aguardam confirmação ou revisão.</p>${operations.filter(o=>o.state!=='confirmed'&&!o.retainedAfterReset).map(o=>`<p>${esc(o.state==='conflict'?'Confira a alteração antes de reenviar':o.state==='error'?'Não foi possível salvar':o.state==='pending'?'Enviando alteração':'Aguardando confirmação')} · ${esc(o.error||'Aguardando conexão')}</p>`).join('')}</section>`;if(syncClient){const recovery=document.createElement('div');region.append(recovery);await mountResetRecovery(recovery,syncClient.store);}}

 }catch(errorValue){error(root,errorValue);}});
function initialScreen(){const hash=new URLSearchParams(location.hash.slice(1));return recoveryPending?'password':hash.has('authorize')?'authorize':hash.has('invite')?'account':hash.has('course')?'course':'home';}
auth.onAuthStateChange((event,next)=>{
 const previous=session?.user.id,changed=previous!==next?.user.id;session=next;if(next?.user.id&&getCodeSession()){const guest=getCodeSession()!;clearCodeSession();void clearAccount(guest.sessionId);}
 if(event==='PASSWORD_RECOVERY')recoveryPending=true;if(event==='SIGNED_OUT')recoveryPending=false;
 if(changed||event==='SIGNED_OUT'||event==='PASSWORD_RECOVERY'){
  accountEpoch++;accountOrigin='home';repertoireExit=null;beforeLeave=null;const epoch=accountEpoch;dispose?.(changed||event==='SIGNED_OUT');dispose=undefined;if(changed){for(const c of courseClients.values())c.close();courseClients.clear();}profileId=null;selectedContest=null;selectedDiscipline=null;subviewBack=null;activeCourseClient=null;for(const c of clients.values())c.close();clients.clear();
  app.innerHTML='<main><p role="status">Conferindo a conta e os dados deste dispositivo…</p></main>';
  if(previous&&(changed||event==='SIGNED_OUT')){cleanupCursor.delete(previous);accountCleanup=accountCleanup.catch(()=>{}).then(()=>clearAccount(previous));}
  if(event!=='INITIAL_SESSION')setTimeout(()=>{void accountCleanup.then(()=>{if(epoch===accountEpoch)return show(initialScreen());}).catch(()=>{if(epoch===accountEpoch)app.innerHTML='<main><p role="alert">Não foi possível concluir a limpeza local. Reabra o aplicativo.</p></main>';});},0);
 }
});
window.addEventListener('hashchange',()=>{const hash=new URLSearchParams(location.hash.slice(1));if(['authorize','invite','course'].some(key=>hash.has(key)))void show(initialScreen());});
window.addEventListener('online',()=>{
 for(const c of courseClients.values())void c.sync().catch(()=>{});
 const onlineGuest=getCodeSession();
 const onlineAccount=session?.user.id??null;
 if(onlineGuest)void codeRemote('study_session_get',{}).catch(async(e)=>{
  if(![401,403,404].includes((e as any).status))return;
  if(getCodeSession()?.sessionId!==onlineGuest.sessionId)return;
  const staleClients=[...courseClients.values()],cleanupFailures:unknown[]=[];
  courseClients.clear();dispose?.(true);dispose=undefined;
  for(const c of staleClients){try{await c.store.clear();}catch(error){cleanupFailures.push(error);}finally{c.close();}}
  if(getCodeSession()?.sessionId!==onlineGuest.sessionId)return;
  clearCodeSession();
  try{await clearAccount(onlineGuest.sessionId);}catch(error){cleanupFailures.push(error);}
  if(getCodeSession()||(session?.user.id??null)!==onlineAccount)return;
  await show('home');
  app.querySelector('main')?.insertAdjacentHTML('afterbegin',cleanupFailures.length
   ?'<p class="error" role="alert">O acesso por código não está mais disponível. A limpeza local não terminou; reabra o aplicativo e tente novamente.</p>'
   :'<p class="error" role="alert">O acesso por código não está mais disponível. Peça um novo código a quem preparou seu estudo.</p>');
 });
 if(session)void cleanupData().catch(()=>{});

});
(window as any).UmAndroid={flush:()=>{window.dispatchEvent(new Event('um-flush'));},back:()=>{if(leaving)return true;if(screen==='account'&&session){void show(accountOrigin);return true;}if(subviewBack){subviewBack();return true;}if(screen==='course'){app.querySelector<HTMLButtonElement>('.topbar [data-action=back]')?.click();return true;}if(screen!=='home'){void show(screen==='discipline'?'contest':screen==='contest'?'contests':screen==='contests'?'home':'home');return true;}return false;}};
session=(await auth.getSession()).data.session;await show(initialScreen());
if(import.meta.env.PROD&&location.hostname!=='appassets.androidplatform.net'&&'serviceWorker'in navigator)void navigator.serviceWorker.register(new URL('sw.js',document.baseURI)).catch(()=>announce('A aplicação ainda não está preparada para reabrir sem conexão.'));
