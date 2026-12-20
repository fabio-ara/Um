import {remote} from './api.ts';
import {allPages} from './getting-started.ts';
import {escapeHtml as esc,announce} from './dom.ts';
import type {Entry} from '../entries.ts';

type Client={client_id:string;name:string;permission:string};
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

export async function showAccess(root:HTMLElement,owner:string,clients:Client[]){
 if(!clients.length)return;
 const list=await allPages((name,args)=>remote(name,args,owner),'profile_list');
 for(const profile of list.filter(p=>p.holderId===owner)){
  if(!root.isConnected)return;
  const part=document.createElement('section'),profileId=profile.id;
  root.append(part);
  const call=(name:string,args={})=>remote(name,{profileId,...args},owner);
  async function refresh(){
   const {grants,previews}=await call('repertoire_permissions');
   if(!part.isConnected)return;
   part.innerHTML='<h3>Repertório de '+esc(profile.fields.name||'Meu perfil')+'</h3><p>O acesso pessoal dura 24 horas. Para preparar um curso, compartilhe apenas os exemplos escolhidos na preparação.</p>';
   for(const c of clients){
    const g=grants.find((r:any)=>r.client_id===c.client_id);
    const card=document.createElement('div');part.append(card);
    card.innerHTML='<h4>'+esc(c.name)+'</h4><p>'+(!g?'Sem acesso ao repertório':(g.source_id?'Leitura de um relato':g.permission==='write'?'Leitura e edição':'Leitura')+' até '+new Date(g.expires_at).toLocaleString('pt-BR'))+'</p>';
    const permissions=[['read','Permitir leitura'],['source','Escolher um relato'],...c.permission==='write'?[['write','Permitir edição']]:[],...g?[['revoke','Revogar acesso']]:[]];
    for(const [permission,title] of permissions){
     button(card,title,async()=>{
      if(permission==='source'){
       const picker=document.createElement('div');card.append(picker);
       const load=async(cursor?:string)=>{
        const results=await call('repertoire_list',{kind:'relato',limit:20,cursor});
        if(!results.items.length)picker.textContent='Nenhum relato salvo.';
        for(const r of results.items)button(picker,r.body.titulo+' · versão '+r.revision,()=>change(c,'read',r));
        if(results.nextCursor)button(picker,'Ver mais',()=>load(results.nextCursor));
       };
       return load();
      }
      await change(c,permission);
     });
    }
   }
   for(const preview of previews){
    const item=document.createElement('article');part.append(item);
    item.innerHTML='<h4>Alterações propostas por '+esc(clients.find(c=>c.client_id===preview.client_id)?.name??'cliente conectado')+'</h4>'+review(preview.plan);
    for(const [task,label] of [['repertoire_confirm','Autorizar este conjunto'],['repertoire_cancel','Descartar proposta']]){
     button(item,label,async()=>{
      await call(task,{operationId:crypto.randomUUID(),seal:preview.seal});
      announce(task==='repertoire_confirm'?'Autorizado. Volte à conversa para concluir.':'Proposta descartada.');
      await refresh();
     });
    }
   }
  }
  function button(parent:HTMLElement,title:string,click:()=>Promise<void>){
   const button=document.createElement('button');button.type='button';button.textContent=title;parent.append(button);
   button.onclick=async()=>{button.disabled=true;try{await click();}catch(e){announce((e as Error).message);}finally{button.disabled=false;}};
  }
  async function change(c:Client,permission:string,source?:Entry){
   await call('repertoire_grant',{clientId:c.client_id,permission,operationId:crypto.randomUUID(),sourceId:source?.id,sourceRevision:source?.revision});
   await refresh();
  }
  await refresh();
 }
}
