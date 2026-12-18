import {renderUiIcon as commandIcon} from './icons.js';
import {mountResetRecovery} from './reset-recovery-view.ts';
import {mountPreparationRequest} from './preparation-request-view.ts';
import './style.css';
import {auth,remote,mcpUrl,recoveryLink,requireAccount} from './api.ts';
import {gettingStarted,allPages} from './getting-started.ts';
import {mountAuth} from './auth-view.ts';
import {escapeHtml as esc,iconButton,announce} from './dom.ts';
import {mountRepertoire} from './natural-repertoire-view.ts';
import {mountPreparation,preparationStatus} from './preparation-view.ts';
import {mountForm} from './form-view.ts';
import {mountProfiles} from './profile-view.ts';
import {mountExplore} from './explore-view.ts';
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
const app=document.getElementById('app')!;let session:Session|null=null,profileId:string|null=null,dispose:((discard?:boolean)=>void)|undefined,screen='home';
const clients=new Map<string,Awaited<ReturnType<typeof studyClient>>>();let activeClient:Awaited<ReturnType<typeof studyClient>>|null=null;
let activeCourseClient:Awaited<ReturnType<typeof courseClient>>|null=null,selectedContest:string|null=null,selectedDiscipline:string|null=null;
let subviewBack:(()=>void)|null=null;let repertoireIntent=0;let repertoireExit:(()=>void)|null=null;
const courseClients=new Map<string,Awaited<ReturnType<typeof courseClient>>>();
window.addEventListener('um-memory-invalidated',event=>{const detail=(event as CustomEvent).detail;if(detail.profileId!==profileId)return;if(screen==='repertoire'||repertoireExit!==null||app.querySelector('.guided-repertoire')){if(detail.reason==='reset'){const target=app.querySelector<HTMLElement>('main');if(target)void openRepertoire(target,repertoireExit??(()=>void show('account'))).catch(e=>error(target,e));}return;}if(detail.reason==='local-memory-change'&&app.querySelector('.repertoire-view')||detail.reason==='local-form-change'&&app.querySelector('#preparation'))return;dispose?.(true);dispose=undefined;void show('studies').then(()=>announce('As referências ou autorizações mudaram. As cópias antigas foram retiradas deste dispositivo.'));});
async function coursesClient(profile:string){const guest=getCodeSession(),account=guest?.sessionId||session?.user.id;if(!account)throw Error('Entre na conta ou use seu código.');const key=account+':'+profile;let c=courseClients.get(key);if(!c){c=await courseClient(account,profile,(task,args)=>guest?codeRemote(task,args):remote(task,args,account));courseClients.set(key,c);}return c;}
let accountEpoch=0,accountCleanup:Promise<void>=Promise.resolve(),recoveryPending=recoveryLink,creatingProfile=false;
async function client(profile='account',projectId?:string){const accountId=session?.user.id,epoch=accountEpoch;if(!accountId)throw Error('Entre na conta.');await accountCleanup;if(epoch!==accountEpoch)throw Error('A conta mudou. Reabra o estudo.');const key=[accountId,profile,projectId||''].join(':');let value=clients.get(key);if(!value){value=await studyClient(accountId,profile,projectId);if(epoch!==accountEpoch){value.close();throw Error('A conta mudou. Reabra o estudo.');}clients.set(key,value);}return value;}
async function api(task:string,args:Record<string,unknown>){return (await client()).api(task,args);}
let theme=localStorage.getItem('um-theme')||'system';function setTheme(){const dark=theme==='dark'||theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.colorMode=dark?'dark':'light';}setTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener('change',setTheme);
function setSubviewBack(back:()=>void){subviewBack=back;const bar=app.querySelector('.back-actions');if(bar)bar.innerHTML=iconButton('arrow-left','Voltar','back');}
function shell(){
 repertoireIntent++;repertoireExit=null;dispose?.();dispose=undefined;
 const signed=Boolean(session||getCodeSession()),repertoireAllowed=Boolean(session||getCodeSession()?.repertoireAccess),primary=['home','studies','repertoire','legacy'].includes(screen);
 app.innerHTML=`<div class="shell"><header class="topbar"><div class="back-actions">${signed&&!primary?iconButton('arrow-left','Voltar','back'):''}</div><div class="brand">Um</div><div class="top-actions">${signed&&screen!=='account'?iconButton('account','Conta','account'):''}</div></header>${signed?`<nav class="primary-tabs" aria-label="Áreas do Um">${iconButton('book-open','Estudar','studies',`aria-current="${screen==='home'?'page':'false'}"`)}${repertoireAllowed?iconButton('book-text','Meu repertório','repertoire',`aria-current="${screen==='repertoire'?'page':'false'}"`):''}</nav>`:''}<div id="connection-status" role="status">${!navigator.onLine?iconButton('offline','Sem conexão','sync','aria-expanded="false" aria-controls="connection-details"')+'<p>As alterações ficam neste aparelho até o envio.</p>':''}<div id="connection-details"></div></div><main id="main" tabindex="-1"></main></div>`;
 return app.querySelector<HTMLElement>('main')!;
}

function connectionUnavailable(e:unknown){const problem=e as any;return ['OFFLINE','OFFLINE_MISSING'].includes(problem?.code)||problem?.status>=500||e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);}
function error(root:HTMLElement,e:unknown){root.insertAdjacentHTML('beforeend',`<p class="error" role="alert">${esc(connectionUnavailable(e)?'Não foi possível conectar. Reabra este conteúdo quando a conexão voltar.':(e as Error).message)}</p>`);}
async function show(name:string){if(name==='studies'||name==='legacy')name='home';subviewBack=null;screen=name;activeClient=null;activeCourseClient=null;const root=shell();try{if(name==='course'){if(!session&&!getCodeSession()){await account(root);root.insertAdjacentHTML('afterbegin',`<p>Entre para abrir o curso recebido, ou use seu código de acesso.</p><button data-action=use-code aria-label="Usar código de acesso" class="icon-button icon-button--labeled">${commandIcon('key')}<span class="icon-button__label">Usar código de acesso</span></button>`);}else{const target=new URLSearchParams(location.hash.slice(1)).get('course')!;const loaded=getCodeSession()?await codeRemote('course_get',{courseId:target,editionId:new URLSearchParams(location.hash.slice(1)).get('edition')??undefined}):await remote('course_get',{courseId:target,editionId:new URLSearchParams(location.hash.slice(1)).get('edition')??undefined},session!.user.id);profileId=loaded.course.profile_id;const c=await coursesClient(profileId!);dispose=await mountCourseWorkspace(root,{courseId:target,editionId:new URLSearchParams(location.hash.slice(1)).get('edition')??undefined,profileId:profileId!,api:c.api,store:c.store,onExit:returnToContest,onHome:returnHome,onAccount:()=>void show('account'),onSync:courseConnection});activeCourseClient=c;}}else if(name==='signup'){root.innerHTML='<h1>Criar conta</h1>';dispose=mountAuth(root,'signup',()=>void show('home'));root.querySelector<HTMLInputElement>('input[name=email]')?.focus();}else if(name==='code')codeEntry(root);else if(getCodeSession()&&name!=='account')await codeHome(root,name);else if(name==='authorize')dispose=await mountConsent(root,new URLSearchParams(location.hash.slice(1)).get('authorize')||'');else if(name==='recover'||name==='password'){root.innerHTML='<h1>Conta</h1>';dispose=mountAuth(root,name,()=>{recoveryPending=false;const url=new URL(location.href);url.searchParams.delete('recovery');url.hash='';history.replaceState(null,'',url);void show('account');},session?.user.id);}else if(name==='account')await account(root);else if(name==='form'){if(!session){await account(root);root.querySelector('h1')!.insertAdjacentHTML('afterend','<p>Entre na conta que recebeu esta preparação. O formulário será aberto após o login.</p>');}else await openForm(root,new URLSearchParams(location.hash.slice(1)).get('form')||'');}else if(!session)welcome(root);else if(name==='explore')await explore(root);else if(name==='repertoire')await openRepertoire(root,returnHome);else await home(root,name);}catch(e){error(root,e);}}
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
 if(getCodeSession()?.repertoireAccess&&!app.querySelector('.primary-tabs [data-action=repertoire]'))app.querySelector('.primary-tabs')?.insertAdjacentHTML('beforeend',iconButton('book-text','Meu repertório','repertoire'));
 if(name==='repertoire'){await openRepertoire(root,returnHome);return;}
 root.querySelector('.code-session-check')?.remove();
 if(warning)root.insertAdjacentHTML('beforeend',`<p class="muted code-session-warning" role="status">${esc(warning)}</p>`);
 root.insertAdjacentHTML('afterbegin','<p class="profile-in-use">Perfil do acesso recebido</p>');await navigation(root,name);

}
async function navigation(root:HTMLElement,name:string){
 if(name==='home'){await studyHome(root);return;}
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
 if(name!=='discipline'&&(!getCodeSession()||getCodeSession()?.repertoireAccess))html+=`<div class="submit-row">${iconButton('plus',name==='contest'?'Preparar outra disciplina':'Preparar uma disciplina','preparation-request','data-purpose="contest"')}</div>`;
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
function returnToContest(){returnHome();}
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
 const guest=getCodeSession(),allowed=!guest||guest.repertoireAccess===true;
 let count=0;
 for(const p of preparations){if(contestOnly&&p.purpose!=='contest'||contest&&JSON.stringify([p.objective.contest,p.objective.role])!==contest)continue;
 target.insertAdjacentHTML('beforeend',`<article class="card"><h2>${esc(p.title)}</h2><p>${esc(preparationStatus(p.status))}</p><button type="button" data-action="preparation" data-preparation="${esc(p.id)}" aria-label="Abrir preparação e respostas" class="icon-button icon-button--labeled">${commandIcon('edit')}<span class="icon-button__label">Abrir preparação e respostas</span></button></article>`);count++;}
 return count;
}
async function openCourseQuestionnaire(root:HTMLElement,id:string,onExit=returnHome){
 setSubviewBack(onExit);
 dispose?.();const c=await coursesClient(profileId!),guest=getCodeSession();const adapter=async(task:string,args:Record<string,any>)=>{const {formId,...rest}=args;const name=task.replace('form_','questionnaire_');const result=await c.api(name,{...rest,questionnaireId:formId,...(task==='form_submit'?{origin:guest?'study_session':'account_app'}:{})});if(task==='form_get'&&result.pendingSubmission)result.pendingSubmission={...result.pendingSubmission,formId:result.pendingSubmission.questionnaireId};return result;};dispose=await mountForm(root,id,adapter,onExit,true,back=>{setSubviewBack(back);});
}

async function openRepertoire(root:HTMLElement,onExit:()=>void){
 repertoireExit=onExit;const intention=++repertoireIntent,owner=session?.user.id,guest=getCodeSession();
 dispose?.();dispose=undefined;setSubviewBack(onExit);
 root.innerHTML='<section class="guided-repertoire" aria-busy="true"><h1>Meu repertório</h1><p role="status">Abrindo seu repertório…</p></section>';
 if(guest){if(!guest.repertoireAccess)throw Error('Este código não permite abrir o repertório.');profileId=guest.profileId;}
 else {
  if(!owner)throw Error('Entre na conta para abrir seu repertório.');
  const profiles=(await allPages(api,'profile_list')).filter((p:any)=>p.holderId===owner);
  if(!profiles.length){await createSelfProfile(owner);profiles.push(await api('profile_get',{profileId}));}
  if(intention!==repertoireIntent||!root.isConnected||session?.user.id!==owner)return;
  if(!profiles.some((p:any)=>p.id===profileId))profileId=profiles.length===1?profiles[0].id:null;
  if(!profileId){
   root.innerHTML='<section class="guided-repertoire"><h1>Meu repertório</h1>'+(profiles.length?'<label class="field">Qual perfil deseja abrir?<select id="repertoire-profile"><option value="">Escolha um perfil</option>'+profiles.map((p:any)=>`<option value="${esc(p.id)}">${esc(p.fields.name||'Meu perfil')}</option>`).join('')+'</select></label>':'<p>Crie seu perfil na Conta para guardar lembranças.</p>')+'</section>';
   root.querySelector('#repertoire-profile')?.addEventListener('change',e=>{profileId=(e.target as HTMLSelectElement).value;void openRepertoire(root,onExit).catch(e=>error(root,e));},{once:true});return;
  }
 }

 // The first read can synchronize a changed memory epoch. Keep that refresh
 // within the repertoire while it opens; reset still leaves this screen.
 root.innerHTML='<section class="guided-repertoire" aria-busy="true"><p role="status">Abrindo seu repertório…</p></section>';
 const c=await coursesClient(profileId);if(!root.isConnected||intention!==repertoireIntent)return;
 const label=guest?'Perfil do acesso recebido':(await api('profile_get',{profileId})).fields?.name??'Meu perfil';if(!root.isConnected||intention!==repertoireIntent)return;
 const release=await mountRepertoire(root,{profileLabel:label,profileId,api:c.api,store:c.store,privateStories:!getCodeSession(),onExit,onBackChange:back=>{if(root.isConnected)setSubviewBack(back);}});
 if(root.isConnected&&intention===repertoireIntent)dispose=release;else release();
}
async function openPreparation(root:HTMLElement,id:string,onExit:()=>void){
 dispose?.();setSubviewBack(onExit);const c=await coursesClient(profileId!);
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
async function openForm(root:HTMLElement,formId:string){
 // Discover the form's profile before using its scoped cache. The account
 // store has no profile memory epoch and cannot safely cache personal answers.
 const accountId=session!.user.id,loaded=await remote('form_get',{formId},accountId),definition=loaded.definition;
 const profile=await api('profile_get',{profileId:definition.profileId});
 if(profile.holderId!==accountId)throw Error('Esta preparação deve ser respondida pela conta titular do perfil. Entre na conta que recebeu o convite.');
 await requireAccount(accountId);if(!root.isConnected)return;
 const formClient=await client(profile.id,definition.projectId);await requireAccount(accountId);if(!root.isConnected)return;
 profileId=profile.id;activeClient=formClient;const close=await mountForm(root,formId,formClient.api,returnHome,false,back=>{setSubviewBack(back);});if(!root.isConnected||session?.user.id!==accountId){close();return;}dispose=close;
}
async function home(root:HTMLElement,name='home'){
 const viewIntent=repertoireIntent;const accountId=session!.user.id,profiles=(await allPages(api,'profile_list')).filter((p:any)=>p.holderId===accountId||!p.holderId&&p.creatorId===accountId);
 if(!root.isConnected||viewIntent!==repertoireIntent)return;
 if(!profileId||!profiles.some((p:any)=>p.id===profileId))profileId=profiles.length===1?profiles[0].id:null;
 if(!profiles.length){await createSelfProfile(accountId);if(!root.isConnected||viewIntent!==repertoireIntent)return;profiles.push(await api('profile_get',{profileId}));}
 root.innerHTML=profiles.length>1?`<div class="field profile-choice"><label for="profile">Perfil em uso</label><select id="profile"><option value="">Escolha um perfil</option>${profiles.map((p:any)=>`<option value="${p.id}" ${p.id===profileId?'selected':''}>${esc(p.fields.name||'Meu perfil')}</option>`).join('')}</select></div>`:`<p class="profile-in-use">${esc(profiles[0]?.fields.name||'Meu perfil')}</p>`;
 root.querySelector('#profile')?.addEventListener('change',e=>{profileId=(e.target as HTMLSelectElement).value;selectedContest=null;selectedDiscipline=null;void show(['contest','discipline'].includes(name)?'contests':name);});
 await navigation(root,name);
}
async function studyHome(root:HTMLElement){
 root.insertAdjacentHTML('beforeend','<section class="study-home"><h1>O que você quer estudar?</h1><div id="studies" aria-busy="true"></div></section>');
 const target=root.querySelector<HTMLElement>('#studies')!;
 if(!profileId){target.innerHTML='<p>Escolha o perfil para abrir seus estudos.</p>';target.setAttribute('aria-busy','false');return;}
 let count=await renderCourses(target,profileId);
 if(!root.isConnected)return;
 if(!getCodeSession()){
  let projects:any[]=[];
  try{projects=await allPages(api,'project_list');}catch(e){if(!connectionUnavailable(e))throw e;target.insertAdjacentHTML('beforeend','<p>Conecte-se para conferir estudos ainda não carregados neste aparelho.</p>');}
  for(const project of projects){
   const detail=await api('project_get',{projectId:project.id});if(!root.isConnected)return;
   const part=detail.participations.find((x:any)=>x.profile_id===profileId);if(!part)continue;
   const needsForm=part.nextAction==='await_submission';count++;
   target.insertAdjacentHTML('beforeend',`<article class="card study-card"><div><h2>${esc(project.title)}</h2><p>${needsForm?'Preparação disponível':project.active_revision?'Estudo disponível':'Estudo em preparação'}</p></div><div class="actions">${needsForm?iconButton('edit','Responder','form',`data-form="${part.form_id}" data-project="${project.id}"`):''}${project.active_revision?iconButton('book-open','Estudar','reader',`data-project="${project.id}"`):''}</div></article>`);
  }
 }
 if(!count)target.innerHTML='<p>Nenhum estudo disponível ainda.</p>'+(!getCodeSession()||getCodeSession()?.repertoireAccess?'<p>Prepare o primeiro estudo. Depois, o conteúdo recebido aparece aqui.</p>':'<p>Este código mostra somente os estudos e questionários que foram liberados para você.</p>');
 if(!getCodeSession()||getCodeSession()?.repertoireAccess)target.insertAdjacentHTML('beforeend',`<div class="prepare-options">${iconButton('plus','Estudar para concurso','preparation-request','data-purpose="contest"')}${iconButton('link','Relacionar assuntos','preparation-request','data-purpose="personal_integration"')}</div>`);
 if(!getCodeSession())target.insertAdjacentHTML('beforeend',`<details class="study-library"><summary>Consultar materiais</summary><p>Consulte obras, autores, lugares e relações do acervo de estudo.</p>${iconButton('graph','Acervo','explore')}</details>`);
 target.setAttribute('aria-busy','false');
}
async function studies(root:HTMLElement){await home(root,'home');}

async function account(root:HTMLElement){
 const accountId=session?.user.id,viewIntent=repertoireIntent;const current=()=>root.isConnected&&viewIntent===repertoireIntent&&session?.user.id===accountId;
 root.innerHTML=`<div class="section-title"><h1>Conta</h1>${iconButton('theme-'+theme,'Tema: '+({system:'sistema',light:'claro',dark:'escuro'}[theme]||'sistema'),'theme')}</div>`;
 root.insertAdjacentHTML('beforeend','<p><a href="https://github.com/fabio-ara/Um/blob/main/docs/privacidade.md" target="_blank" rel="noopener">Privacidade e pedidos sobre dados</a></p>');
 if(getCodeSession()){root.insertAdjacentHTML('beforeend',`<div class="toolbar">${iconButton('sign-out','Sair do acesso por código','code-logout')}</div>`);return;}
 if(!session){dispose=mountAuth(root,'login',()=>void show('home'));return;}

 root.insertAdjacentHTML('beforeend',`<p>${esc(session.user.email||'Conta autenticada')}</p><section class="card"><h2>Aceitar convite</h2><label class="field">Código do convite<input id="invite" autocomplete="off" value="${esc(new URLSearchParams(location.hash.slice(1)).get('invite')||'')}"></label><div class="submit-row">${iconButton('ready-state','Aceitar convite nesta conta','accept-invite')}</div></section><section class="card"><h2>Autorizações</h2><div id="grants"></div></section><div class="submit-row">${iconButton('sign-out','Sair e limpar dados locais da conta','logout')}</div>`);
 const transfers=await remote('transfer_list',{},accountId);if(!current())return;const pending=transfers.items.filter((t:any)=>t.to_id===accountId&&t.status==='pending');if(pending.length){root.insertAdjacentHTML('beforeend',`<section class="card"><h2>Transferências de perfil</h2><p>Ao aceitar, você assume a administração do perfil existente. Cursos e histórico serão preservados; o administrador anterior perderá acesso.</p>${pending.map((t:any)=>`<p>${esc(t.profile_label)}</p><div class="submit-row"><button data-action="transfer-decline" data-transfer="${t.id}" aria-label="Recusar" class="icon-button icon-button--labeled">${commandIcon('close')}<span class="icon-button__label">Recusar</span></button><button data-action="transfer-accept" data-transfer="${t.id}" aria-label="Aceitar transferência" class="icon-button icon-button--labeled">${commandIcon('ready-state')}<span class="icon-button__label">Aceitar transferência</span></button></div>`).join('')}</section>`);}
 root.insertAdjacentHTML('beforeend','<div id=first-access></div>');
 const help=root.querySelector<HTMLElement>('#first-access')!;
 void allPages((task,args)=>remote(task,args,accountId),'profile_list').then(profiles=>{if(current()&&help.isConnected)help.innerHTML=gettingStarted(!profiles.some(p=>p.holderId===accountId||!p.holderId&&p.creatorId===accountId));}).catch(()=>{if(current()&&help.isConnected)help.innerHTML='<p class=muted>Conecte-se para conferir seus perfis e começar um estudo.</p>';});
 try{const grants=await remote('account_grants',{},accountId);if(!current())return;root.querySelector('#grants')!.innerHTML=grants.items.length?grants.items.map((g:any)=>`<div class="study-card"><p>${esc(g.name||'Cliente autorizado')}<br><span class="muted">${g.permission==='write'?'Pode consultar e alterar seus dados':'Pode consultar seus dados'}</span></p>${iconButton('trash','Revogar cliente','revoke',`data-client="${g.client_id}"`)}</div>`).join(''):'<p class="muted">Nenhum cliente autorizado.</p>';}catch{if(!current())return;root.querySelector('#grants')!.innerHTML='<p class="muted">Conecte-se para conferir autorizações.</p>';}
 root.insertAdjacentHTML('beforeend',`<section class="card"><h2>Remoção de arquivos</h2><p id="data-status" role="status">Conferindo remoções solicitadas…</p>${iconButton('reset','Retomar remoção de arquivos','data-cleanup')}</section>`);
 await refreshDeletionStatus(root);if(!current())return;
 const close=await mountProfiles(root,{accountId:accountId!,api:(task,args)=>remote(task,args,accountId),onInvalidated:async id=>{
  let deleted=false;try{await remote('profile_get',{profileId:id},accountId);}catch(e){if((e as any)?.status===404)deleted=true;else throw e;}
  await (await client()).store.clear();
  if(deleted){for(const [key,c]of clients)if(key.split(':')[1]===id){await c.store.clear();c.close();clients.delete(key);}if(profileId===id)profileId=null;await cleanupData();await refreshDeletionStatus(root);}
 }});
 if(!current()){close();return;}dispose=close;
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
async function refreshDeletionStatus(root:HTMLElement){const target=root.querySelector('#data-status');if(!target)return;try{const status=await remote('data_status',{},session?.user.id);target.textContent=status.pending?`${status.pending} arquivos aguardam remoção. O acesso a eles já foi retirado.`:'Nenhuma remoção de arquivo pendente nesta conta.';}catch{target.textContent='Conecte-se para conferir a remoção dos arquivos.';}}
async function explore(root:HTMLElement){root.innerHTML='<h1>Acervo de estudo</h1>';dispose=await mountExplore(root,api);}
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target as HTMLElement).id==='study-code'){e.preventDefault();app.querySelector<HTMLButtonElement>('[data-action=code-submit]')?.click();}});
app.addEventListener('click',async e=>{const button=(e.target as Element).closest<HTMLButtonElement>('[data-action]');if(!button||button.disabled)return;const accountId=session?.user.id,action=button.dataset.action,root=app.querySelector<HTMLElement>('main')!;try{
 if(action==='use-code'){await show('code');return;}
 if(action==='create-account'){await show('signup');return;}
 if(action==='code-submit'){const code=(root.querySelector('#study-code') as HTMLInputElement).value.trim();if(!code){root.querySelector<HTMLInputElement>('#study-code')!.reportValidity();return;}button.disabled=true;try{await enterCode(code);}finally{button.disabled=false;}await show('home');return;}
 if(action==='code-logout'){const guest=getCodeSession();clearCodeSession();dispose?.(true);dispose=undefined;for(const c of courseClients.values())c.close();courseClients.clear();if(guest)await clearAccount(guest.sessionId);await show('home');return;}
 if(action==='open-course'){dispose?.();screen='course';const c=await coursesClient(profileId!);activeCourseClient=c;dispose=await mountCourseWorkspace(root,{courseId:button.dataset.course!,editionId:button.dataset.edition,profileId:profileId!,api:c.api,store:c.store,onExit:returnToContest,onHome:returnHome,onAccount:()=>void show('account'),onSync:courseConnection});return;}
 if(action==='course-questionnaire'){await openCourseQuestionnaire(root,button.dataset.form!);return;}
 if(action==='repertoire'){await show('repertoire');return;}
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
 if(action==='back'){if(subviewBack){subviewBack();return;}await show(screen==='discipline'?'contest':screen==='contest'?'contests':screen==='contests'?'home':screen==='course'?(selectedContest?'contest':'contests'):'home');return;}
 if(action==='contest'){selectedContest=button.dataset.group!;selectedDiscipline=null;await show('contest');return;}
 if(action==='discipline'){selectedDiscipline=button.dataset.discipline!;await show('discipline');return;}
 if(['home','contests','studies','legacy','account','explore','recover'].includes(action!)){if(action==='home'||action==='explore')history.replaceState(null,'',location.pathname+location.search+(action==='explore'?'#explore':''));await show(action!);}
 if(action==='copy-mcp'){await navigator.clipboard.writeText(mcpUrl);announce('Endereço do Um copiado.');}
 if(action==='create-self'){if(creatingProfile)return;creatingProfile=true;button.disabled=true;try{await createSelfProfile(accountId!);returnHome();}finally{creatingProfile=false;button.disabled=false;}}
 if(action==='theme'){theme=theme==='system'?'light':theme==='light'?'dark':'system';localStorage.setItem('um-theme',theme);setTheme();await show('account');}
 if(action==='accept-invite'){await remote('invite_accept',{operationId:crypto.randomUUID(),token:(root.querySelector('#invite') as HTMLInputElement).value.trim()},accountId);history.replaceState(null,'',location.pathname);announce('Convite aceito.');await show('home');}
 if(action==='data-cleanup'){button.disabled=true;try{await cleanupData();await refreshDeletionStatus(root);}finally{button.disabled=false;}}
 if(action==='revoke'){await remote('account_grant_set',{operationId:crypto.randomUUID(),clientId:button.dataset.client,permission:'revoke'},accountId);await show('account');}
 if(action==='logout'){dispose?.(true);dispose=undefined;for(const c of courseClients.values())c.close();courseClients.clear();const accountId=session!.user.id;profileId=null;for(const c of clients.values())c.close();clients.clear();activeClient=null;const signedOut=await auth.signOut({scope:'local'});session=null;await accountCleanup;await clearAccount(accountId);await show('account');if(signedOut.error)announce('Dados locais removidos. A revogação da sessão no serviço ainda não foi confirmada.');}
 if(action==='sync'){const syncProfile=profileId,syncClient=activeClient??activeCourseClient??(profileId?await coursesClient(profileId):null);const region=app.querySelector<HTMLElement>('#connection-details')!;if(region.hasChildNodes()){region.replaceChildren();button.setAttribute('aria-expanded','false');return;}if(syncClient)try{await syncClient.sync();window.dispatchEvent(new CustomEvent('um-sync-complete',{detail:{profileId:syncProfile}}));}catch(e){announce((e as Error).message);}const operations=syncClient?await syncClient.store.operations():[];button.setAttribute('aria-expanded','true');region.innerHTML=`<section class="card" id="sync-status"><h2>Conexão e dados locais</h2><p>${navigator.onLine?'Conectado':'Sem conexão'}</p><p class="muted">${operations.filter(o=>o.state!=='confirmed').length} operações aguardam confirmação ou revisão.</p>${activeClient?iconButton('offline','Preparar este estudo para uso offline','prepare-offline'):''}${operations.filter(o=>o.state!=='confirmed'&&!o.retainedAfterReset).map(o=>`<p>${esc(o.state==='conflict'?'Confira a alteração antes de reenviar':o.state==='error'?'Não foi possível salvar':o.state==='pending'?'Enviando alteração':'Aguardando confirmação')} · ${esc(o.error||'Aguardando conexão')}</p>`).join('')}</section>`;if(syncClient){const recovery=document.createElement('div');region.append(recovery);await mountResetRecovery(recovery,syncClient.store);}}
 if(action==='prepare-offline'&&activeClient){button.disabled=true;try{const result=await activeClient.download();announce(result.downloaded?'Estudo preparado neste dispositivo.':'Os direitos registrados permitem apenas a consulta online deste estudo.');}finally{button.disabled=false;}}
 if(action==='form'){location.hash=new URLSearchParams({form:button.dataset.form!}).toString();}
 if(action==='reader'){if(!app.querySelector('[data-action=sync]'))app.querySelector('#connection-status')?.insertAdjacentHTML('afterbegin',iconButton('cloud','Sincronizar','sync','aria-expanded="false" aria-controls="connection-details"'));const {mountReader}=await import('./reader-view.ts');dispose?.();activeClient=await client(profileId!,button.dataset.project!);const readerClient=activeClient;if(navigator.onLine)try{await readerClient.sync();}catch(e){if((e as any)?.status&&((e as any).status<500))throw e;announce('Sem confirmação do serviço. Abrindo o conteúdo disponível neste dispositivo.');}const options={projectId:button.dataset.project!,profileId:profileId!,api:readerClient.api,onExit:()=>void show('home'),onUpdate:async()=>{const result=await readerClient.update();dispose?.();dispose=await mountReader(root,options);announce(result.needsReview?`Estudo atualizado. ${result.needsReview} passagem(ns) precisam de conferência; citações anteriores preservadas.`:'Estudo atualizado; suas respostas, notas e abas foram preservadas.');}};dispose=await mountReader(root,options);}
 }catch(errorValue){error(root,errorValue);}});
function initialScreen(){const hash=new URLSearchParams(location.hash.slice(1));return recoveryPending?'password':hash.has('authorize')?'authorize':hash.has('invite')?'account':hash.has('form')?'form':hash.has('course')?'course':hash.has('explore')?'explore':'home';}
auth.onAuthStateChange((event,next)=>{
 const previous=session?.user.id,changed=previous!==next?.user.id;session=next;if(next?.user.id&&getCodeSession()){const guest=getCodeSession()!;clearCodeSession();void clearAccount(guest.sessionId);}
 if(event==='PASSWORD_RECOVERY')recoveryPending=true;if(event==='SIGNED_OUT')recoveryPending=false;
 if(changed||event==='SIGNED_OUT'||event==='PASSWORD_RECOVERY'){
  accountEpoch++;const epoch=accountEpoch;dispose?.(changed||event==='SIGNED_OUT');dispose=undefined;if(changed){for(const c of courseClients.values())c.close();courseClients.clear();}profileId=null;selectedContest=null;selectedDiscipline=null;subviewBack=null;activeCourseClient=null;activeClient=null;for(const c of clients.values())c.close();clients.clear();
  app.innerHTML='<main><p role="status">Conferindo a conta e os dados deste dispositivo…</p></main>';
  if(previous&&(changed||event==='SIGNED_OUT')){cleanupCursor.delete(previous);accountCleanup=accountCleanup.catch(()=>{}).then(()=>clearAccount(previous));}
  if(event!=='INITIAL_SESSION')setTimeout(()=>{void accountCleanup.then(()=>{if(epoch===accountEpoch)return show(initialScreen());}).catch(()=>{if(epoch===accountEpoch)app.innerHTML='<main><p role="alert">Não foi possível concluir a limpeza local. Reabra o aplicativo.</p></main>';});},0);
 }
});
window.addEventListener('hashchange',()=>{const hash=new URLSearchParams(location.hash.slice(1));if(['authorize','invite','form','course','explore'].some(key=>hash.has(key)))void show(initialScreen());});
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
 for(const c of clients.values())void c.sync().catch(()=>{});
});
(window as any).UmAndroid={flush:()=>{window.dispatchEvent(new Event('um-flush'));},back:()=>{if(subviewBack){subviewBack();return true;}if(screen==='course'){app.querySelector<HTMLButtonElement>('[data-action=c-back]')?.click();return true;}if(screen!=='home'||activeClient){void show(screen==='discipline'?'contest':screen==='contest'?'contests':screen==='contests'?'home':'home');return true;}return false;}};
session=(await auth.getSession()).data.session;await show(initialScreen());
if(import.meta.env.PROD&&location.hostname!=='appassets.androidplatform.net'&&'serviceWorker'in navigator)void navigator.serviceWorker.register(new URL('sw.js',document.baseURI)).catch(()=>announce('A aplicação ainda não está preparada para reabrir sem conexão.'));
