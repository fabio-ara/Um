import {remote} from './api.ts';
import {profileName} from './profile-view.ts';
import {escapeHtml as esc,announce,confirmRemoval,iconButton} from './dom.ts';
import {renderUiIcon} from './icons.js';
import type {Profile} from '../contracts.ts';
import type {Entry} from '../entries.ts';

type Client={client_id:string;name:string;permission:string;active:boolean};
type Grant={client_id:string;permission:string;source_id?:string;expires_at:string};
type Permissions={profile:Profile;grants:Grant[];previews:{client_id:string;seal:string;plan:unknown}[]};
const labels:Record<string,string>={relato:'Relato',evento:'Evento',ficha:'Ficha',marca:'Marcação',nota:'Nota',ligacao:'Ligação',rascunho:'Rascunho',
 titulo:'Título',texto:'Texto',perspectiva:'Ponto de vista',significado:'Significado',fontes:'Origem',alvos:'Alvos',papel:'Papel',obra:'Obra',
 trecho:'Passagem',de:'De',ate:'Até',nome:'Nome',id:'Ficha',para:'Para',rel:'Relação',alvoId:'Alvo',preferencia:'Preferência',recorte:'Trecho'};
function describe(value:any,names:Map<string,string>):string{
 if(value==null)return 'Sem trecho';
 if(typeof value!=='object')return esc(names.get(value)??String(value));
 if(Array.isArray(value))return value.map(v=>'<p>'+describe(v,names)+'</p>').join('');
 return Object.entries(value).map(([key,v])=>'<div><strong>'+esc(labels[key]??key)+'</strong> '+describe(v,names)+'</div>').join('');
}
function review(plan:any){
 const names=new Map<string,string>();
 for(const c of [...plan.before,...plan.changes])names.set(c.id,c.body?.titulo??c.body?.nome??labels[c.kind]);
 return plan.changes.map((change:any)=>{
  const before=plan.before.find((r:Entry)=>r.id===change.id);
  return '<details><summary>'+esc((change.body?before?'Editar ':'Criar ':'Excluir ')+labels[change.kind])+'</summary>'+
   (before?'<h4>Antes</h4>'+describe(before.body,names):'')+
   (change.body?'<h4>Depois</h4>'+describe(change.body,names):'<p>Exclusão definitiva, incluindo versões.</p>')+'</details>';
 }).join('');
}

function accessLabel(grant?:Grant){
 if(!grant)return 'Sem acesso ao repertório';
 const mode=grant.source_id?'Leitura de um relato':grant.permission==='write'?'Leitura e edição':'Somente leitura';
 return mode+' até '+new Date(grant.expires_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
}

export function showAccess(root:HTMLElement,owner:string,signal:AbortSignal){
 const call=(name:string,args={})=>remote(name,args,owner);
 let profiles:Profile[]=[];
 let sequence=0;
 const active=()=>root.isConnected&&!signal.aborted;
 const notice=document.createElement('p');
 notice.setAttribute('role','status');
 notice.className='muted access-status';

 function action(parent:HTMLElement,name:string,label:string,task:string,run:(button:HTMLButtonElement)=>Promise<void>){
  parent.insertAdjacentHTML('beforeend',iconButton(name,label,task));
  const button=parent.lastElementChild as HTMLButtonElement;
  button.onclick=async()=>{
   if(!active()||root.ariaBusy==='true')return;
   root.ariaBusy='true';
   notice.textContent='';
   button.disabled=true;
   try{await run(button);}
   catch(e){notice.textContent=(e as Error).message;announce(notice.textContent);}
   finally{
    root.ariaBusy='false';button.disabled=false;
    if(button.isConnected&&document.activeElement===document.body)button.focus({preventScroll:true});
   }
  };
  return button;
 }

 function permission(panel:HTMLElement,client:Client,profile:Profile,g?:Grant){
  const field=document.createElement('div'),profileId=profile.id;
  field.className='access-field';
  const value=g?.source_id?'source':g?.permission??'revoke';
  field.innerHTML=`<label class="field">${profiles.length>1?'Repertório de '+esc(profileName(profile,owner)):'Acesso ao repertório'}
    <select>
     <option value="revoke">Sem acesso</option>
     <option value="source">Ler um relato</option>
     <option value="read">Somente leitura</option>
     ${client.permission==='write'?'<option value="write">Leitura e edição</option>':''}
    </select></label>
    <div class="source-picker"></div>
    <p class="muted">${g?esc(accessLabel(g))+'. ':''}Cada autorização do repertório vale por 24 horas.</p>`;
  panel.append(field);
  const select=field.querySelector('select')!;
  select.value=value;
  const picker=field.querySelector<HTMLElement>('.source-picker')!;
  let source:Entry|undefined;
  const save=action(field,'ready-state','Salvar acesso','access-save',async trigger=>{
   const mode=select.value;
   if(mode==='source'&&!source)return;
   if(mode==='revoke'&&!await confirmRemoval(
    `O aplicativo ${client.name} continuará conectado ao Um, mas perderá o acesso ao repertório de ${profileName(profile,owner)}.`,
    trigger,signal,'Retirar acesso','Retirar acesso ao repertório?'))return;
   await call('repertoire_grant',{profileId,clientId:client.client_id,operationId:crypto.randomUUID(),
    permission:mode==='source'?'read':mode,sourceId:source?.id,sourceRevision:source?.revision});
   await refresh(client.client_id);
   notice.textContent=mode==='revoke'?'Acesso ao repertório retirado.':'Acesso ao repertório atualizado.';
  });
  function updateSave(){
   const renew=select.value===value&&!!g;
   const label=renew?'Renovar por 24 horas':'Salvar acesso';
   save.setAttribute('aria-label',label);save.title=label;
   save.querySelector('.icon-button__label')!.textContent=label;
   save.disabled=select.value==='source'?!source:select.value==='revoke'&&!g;
  }
  function chooseSource(){
   const entries=new Map<string,Entry>();
   picker.innerHTML='<label class="field">Relato<select><option value="">Escolha um relato</option></select></label>';
   const options=picker.querySelector('select')!;
   options.onchange=()=>{source=entries.get(options.value);updateSave();};
   const load=async(cursor?:string)=>{
    const result=await call('repertoire_list',{profileId,kind:'relato',limit:20,cursor});
    if(!options.isConnected)return;
    for(const item of result.items){
     entries.set(item.id,item);
     options.add(new Option(item.body.titulo+' · versão '+item.revision,item.id));
    }
    if(!entries.size)options.options[0].text='Nenhum relato salvo';
    if(result.nextCursor)action(picker,'plus','Ver mais relatos','access-more',async button=>{
     await load(result.nextCursor);button.remove();options.focus();
    });
   };
   void load().catch(()=>{if(options.isConnected)notice.textContent='Não foi possível consultar os relatos.';});
  }
  select.onchange=()=>{
   source=undefined;picker.replaceChildren();updateSave();
   if(select.value==='source')chooseSource();
  };
  updateSave();
  if(value==='source')action(picker,'book-text','Escolher um relato','access-source',async()=>chooseSource());
 }

 function application(client:Client,items:Permissions[]){
  const card=document.createElement('details');
  const own=items.map(item=>item.grants.find(g=>g.client_id===client.client_id));
  const name=client.name||'Aplicativo conectado';
  const scope=client.permission==='write'?'Leitura e edição':'Somente leitura';
  const summary=own.length===1?'Repertório · '+accessLabel(own[0]):'Conta · '+scope;
  card.className='card access-card';
  card.innerHTML=`<summary><span class="access-symbol">${renderUiIcon('link')}</span>
   <span><strong>${esc(name)}</strong><small>${esc(summary)}</small></span></summary>
   <p class="muted">${client.active?'Permissão da conta · '+scope:'Sem sessão ativa'}.</p>`;
  items.forEach((item,i)=>permission(card,client,item.profile,own[i]));
  action(card,'sign-out','Desconectar '+name,'access-disconnect',async trigger=>{
   if(!await confirmRemoval(`O aplicativo ${name} perderá o acesso à sua conta e aos repertórios. Para usá-lo de novo, será preciso autorizar outra conexão.`,
    trigger,signal,'Desconectar','Desconectar aplicativo?'))return;
   await call('account_grant_set',{operationId:crypto.randomUUID(),clientId:client.client_id,permission:'revoke'});
   await refresh();
   notice.textContent='Aplicativo desconectado.';
   notice.tabIndex=-1;notice.focus();
  });
  return card;
 }

 async function refresh(focusId?:string){
  const current=++sequence;
  try{
   const {items:clients}:{items:Client[]}=await call('account_grants');
   if(!active()||current!==sequence)return;
   const permissions:Permissions[]=clients.length?await Promise.all(profiles.map(async profile=>({
    profile,...await call('repertoire_permissions',{profileId:profile.id})
   }))):[];
   if(!active()||current!==sequence)return;
   root.replaceChildren(notice);
   if(!clients.length)root.insertAdjacentHTML('beforeend','<p class="muted">Nenhum aplicativo conectado.</p>');
   for(const client of clients){
    const card=application(client,permissions);
    root.append(card);
    if(client.client_id===focusId)card.querySelector('summary')!.focus({preventScroll:true});
   }
   for(const {profile,previews} of permissions)for(const preview of previews){
    const item=document.createElement('article');item.className='card access-proposal';
    const name=clients.find(c=>c.client_id===preview.client_id)?.name??'aplicativo conectado';
    item.innerHTML='<h3>Alterações propostas por '+esc(name)+'</h3><p class="muted">'+esc(profileName(profile,owner))+'</p>'+review(preview.plan);
    root.append(item);
    for(const [task,label,icon] of [['repertoire_confirm','Autorizar este conjunto','ready-state'],['repertoire_cancel','Descartar proposta','close']]){
     action(item,icon,label,task,async()=>{
      await call(task,{profileId:profile.id,operationId:crypto.randomUUID(),seal:preview.seal});
      await refresh(preview.client_id);
      notice.textContent=task==='repertoire_confirm'?'Autorizado. Volte à conversa para concluir.':'Proposta descartada.';
     });
    }
   }
  }catch{
   if(active()&&current===sequence)root.innerHTML='<p class="muted">Conecte-se para conferir as autorizações.</p>';
  }
 }
 return (list:Profile[])=>{
  profiles=list.filter(p=>p.holderId===owner);
  void refresh();
 };
}
