import {iconButton} from './dom.ts';

type Area='studies'|'repertoire'|'account';

export function selectArea(app:HTMLElement,area:Area,back:boolean){
 const bar=app.querySelector<HTMLElement>('.back-actions');
 if(bar){
  if(back&&!bar.firstChild)bar.innerHTML=iconButton('arrow-left','Voltar','back','',{iconOnly:true});
  if(!back)bar.replaceChildren();
 }
 for(const button of app.querySelectorAll<HTMLButtonElement>('.primary-tabs button,.top-actions button')){
  button.setAttribute('aria-current',button.dataset.action===area?'page':'false');
 }
}

export function openShell(app:HTMLElement,screen:string,access:'account'|'code'|'public'){
 const signed=access!=='public';
 let shell=app.querySelector<HTMLElement>('.shell');
 if(!shell||shell.dataset.access!==access){
  app.innerHTML=`<div class="shell" data-access="${access}">
   <header class="topbar">
    <div class="back-actions"></div>
    <div class="brand">Um</div>
    <div class="top-actions">${signed?iconButton('account','Conta','account','',{iconOnly:true}):''}</div>
   </header>
   ${signed?`<nav class="primary-tabs" aria-label="Áreas do Um">
    ${iconButton('book-open','Estudar','studies')}
    ${access==='account'?iconButton('book-text','Meu repertório','repertoire'):''}
   </nav>`:''}
   <div id="connection-status" role="status"></div>
   <main></main>
  </div>`;
  shell=app.querySelector<HTMLElement>('.shell')!;
 }
 selectArea(app,screen==='account'||screen==='repertoire'?screen:'studies',signed&&!['home','repertoire'].includes(screen));
 shell.querySelector('#connection-status')!.innerHTML=(!navigator.onLine?
  iconButton('offline','Sem conexão','sync','aria-expanded="false" aria-controls="connection-details"')+
  '<p>As alterações ficam neste aparelho até o envio.</p>':'')+'<div id="connection-details"></div>';
 const root=document.createElement('main');
 root.id='main';
 root.tabIndex=-1;
 shell.querySelector('main')!.replaceWith(root);
 shell.scrollTop=0;
 return root;
}
