import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton,type StudyApi} from './dom.ts';

type SavedStoryExcerpt={receipt:any;itemId:string;revision?:number;storyId:string;title:string;text:string};

export async function mountPreparationExcerpt(root:HTMLElement,options:{profileId:string;preparationId:string;api:StudyApi;store:OfflineStore;onBack:()=>void;onSaved?:(saved:SavedStoryExcerpt)=>void|Promise<void>}){
 const controller=new AbortController();
 let disposed=false,busy=false,items:any[]=[],next:number|null=null,query='',caret=0,request=0,loading=true;
 let current:{id:string;title:string;body:string;revision:any;epoch:any}|null=null,draft='',status='';
 const workspace=await options.store.record('story-workspace:1') as any??{drafts:{}};
 let intent:any=workspace.excerptIntents?.[options.preparationId]??null,receipt:any=null,listEpoch:number|undefined;
 const drafts:Record<string,string>=workspace.excerptDrafts?.[options.preparationId]??{};
 let writing=Promise.resolve();
 const persist=(nextIntent=intent)=>{const snapshot=structuredClone(nextIntent),texts={...drafts};writing=writing.catch(()=>{}).then(async()=>{const latest=await options.store.record('story-workspace:1') as any??{drafts:{}};latest.excerptIntents??={};latest.excerptDrafts??={};latest.excerptIntents[options.preparationId]=snapshot;latest.excerptDrafts[options.preparationId]=texts;await options.store.putRecord('story-workspace:1',latest);});return writing;};
 const clearStatus=()=>{status='';const node=root.querySelector('.preparation-status');if(node)node.textContent='';};

 const render=()=>{
  if(disposed)return;
  let content:string;
  if(current){
   const story=current;
   content=`<article class="card study-card"><h2>História selecionada</h2><h3>${esc(story.title)}</h3><p>A história completa fica visível somente neste aplicativo. O autor não a recebe.</p><p class="memory-answer">${esc(story.body)}</p></article><label class="field">Trecho adaptado para este curso<textarea data-story-excerpt rows="7" placeholder="Selecione um trecho da história acima e adapte-o para este curso.">${esc(draft)}</textarea></label><p>O campo começa vazio. Escreva apenas o trecho que deseja usar, com apenas os detalhes que você deseja compartilhar.</p><div class="submit-row">${iconButton('arrow-left','Escolher outra história','prep-story-list')}${iconButton('ready-state','Guardar versão','prep-excerpt-save')}${iconButton('arrow-left','Voltar','prep-back')}</div>`;
  }else{
   const cards=items.map((s:any)=>`<article class="card study-card"><h2>${esc(s.title||'História sem título')}</h2><p>${esc(s.preview||'')}</p>${iconButton('edit','Ver história e adaptar trecho','prep-story-open',`data-story-id="${esc(String(s.id))}"`)}</article>`).join('');
   const list=loading?'<p>Carregando histórias…</p>':items.length?cards:status?'':'<p>Nenhuma história encontrada nesta busca.</p>';
   const more=next!==null?`<div class="toolbar">${iconButton('arrow-right','Carregar mais histórias','prep-more',`data-offset="${next}"`)}</div>`:'';
   content=`<label class="field">Buscar história<input type="search" data-story-search value="${esc(query)}" placeholder="Busque por título ou conteúdo"></label>${list}${more}<div class="submit-row">${iconButton('arrow-left','Voltar','prep-back')}</div>`;
  }
  root.innerHTML=`<section class="preparation-view"><h1>Usar exemplos do meu repertório</h1><p>Escolha uma história privada e adapte um trecho para este curso antes de selecionar ou autorizar.</p>${content}<p role="status" class="preparation-status">${esc(status)}</p></section>`;root.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=busy);
 };

 const load=async(offset:number,replace:boolean,focusSearch:boolean)=>{
  const seq=++request;loading=true;
  try{
   const result=await options.api('story_list',{profileId:options.profileId,search:query.trim(),offset,limit:30,...(offset&&listEpoch!==undefined?{epoch:listEpoch}:{})});
   if(disposed||seq!==request)return;
   const list:any[]=Array.isArray(result?.items)?result.items:[];
   listEpoch=result.epoch;items=[...new Map((replace?list:[...items,...list]).map(s=>[s.id,s])).values()];
   const raw=result?.nextOffset;
   if(raw===null||raw===undefined)next=null;
   else{const n=Number(raw);next=Number.isFinite(n)&&n>offset?n:null;}
   if(!current)status='';
  }catch(e:any){
   if(disposed||seq!==request)return;if(e.code==='COLLECTION_CHANGED'){listEpoch=undefined;await load(0,true,focusSearch);return;}
   if(replace)items=[];next=null;
   status=(e as Error)?.message||'Não foi possível carregar as histórias privadas.';
  }finally{
   if(!disposed&&seq===request){
    loading=false;
    if(!current){
     render();
     if(focusSearch){const input=root.querySelector<HTMLInputElement>('[data-story-search]');if(input){input.focus();const pos=Math.min(caret,input.value.length);try{input.setSelectionRange(pos,pos);}catch{}}}
    }
   }
  }
 };

 root.addEventListener('click',async event=>{
  const button=(event.target as Element).closest<HTMLButtonElement>('button');if(!button||busy)return;
  const action=button.dataset.action;
  if(action==='prep-back'){options.onBack();return;}
  if(action==='prep-story-list'){current=null;draft='';status='';render();return;}
  busy=true;root.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=true);
  try{
   if(action==='prep-more'){
    const offset=Number(button.dataset.offset);
    if(Number.isFinite(offset))await load(offset,false,false);
   }
   if(action==='prep-story-open'){
    const id=button.dataset.storyId;if(!id)throw Error('História não informada.');
    request++;loading=false;
    const result=await options.api('story_get',{profileId:options.profileId,storyId:id});
    if(disposed)return;
    const story=result?.story,summary=items.find(s=>s.id===id);
    if(!story||typeof story.body!=='string')throw Error('Não foi possível carregar a história selecionada.');
    current={id:typeof story.id==='string'?story.id:id,title:typeof story.title==='string'&&story.title?story.title:(summary?.title||'História privada'),body:story.body,revision:story.revision??summary?.revision??0,epoch:result.epoch};
    draft=intent?.storyId===id?intent.text:drafts[id]??'';status=intent?'Confira a confirmação pendente em Guardar versão.':'';render();
   }
   if(action==='prep-excerpt-save'){
    const story=current;if(!story)throw Error('Escolha uma história antes de guardar.');
    const field=root.querySelector<HTMLTextAreaElement>('[data-story-excerpt]');if(field)draft=field.value;
    const text=draft.trim();
    if(!text)throw Error('Selecione um trecho da história e adapte-o para este curso antes de guardar.');

    if(intent&&(intent.text!==text||intent.storyId!==story.id))throw Error('Confira primeiro a confirmação da versão anterior antes de trocar o texto.');
    if(!intent)intent={profileId:options.profileId,operationId:crypto.randomUUID(),expectedEpoch:story.epoch,storyId:story.id,storyRevision:story.revision,preparationId:options.preparationId,itemId:crypto.randomUUID(),expectedRevision:0,text};
    await persist();if(disposed)return;
    if(!intent.dataEpochs){intent.dataEpochs=await options.api('data_epoch_get',{});if(disposed)return;await persist();if(disposed)return;}
    const itemId=intent.itemId;
    try{receipt??=await options.api('story_excerpt_save',intent);}catch(e:any){if(e.status===409){await persist(null);intent=null;}throw e;}
    if(disposed)return;if(receipt.status!=='confirmed')throw Error('A versão aguarda confirmação. Reabra esta história para conferir.');
    delete drafts[story.id];await persist(null);intent=null;
    if(disposed)return;
    const savedId=receipt?.itemId??receipt?.item_id??receipt?.item?.id??receipt?.result?.itemId??receipt?.result?.item?.id??itemId;
    const revision=receipt?.revision??receipt?.item?.revision??receipt?.result?.revision??receipt?.result?.item?.revision;
    status='Versão guardada para este curso. Ela ainda não foi autorizada nem compartilhada.';
    render();
    await options.onSaved?.({receipt,itemId:String(savedId),revision,storyId:story.id,title:story.title,text});
   }
  }catch(e){if(!disposed){status=(e as Error)?.message||'Não foi possível concluir a ação.';render();}}
  finally{busy=false;if(!disposed)root.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=false);}
 },{signal:controller.signal});

 root.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement;
  if(input.matches('[data-story-excerpt]')){draft=input.value;if(current){drafts[current.id]=draft;void persist().catch(()=>{status='Não foi possível guardar o rascunho neste aparelho. Mantenha esta tela aberta.';const n=root.querySelector('.preparation-status');if(n)n.textContent=status;});}clearStatus();return;}
  if(!input.matches('[data-story-search]'))return;
  query=input.value;caret=input.selectionStart??input.value.length;clearStatus();
  request++;loading=false;void load(0,true,true);
 },{signal:controller.signal});

 render();
 void load(0,true,false);
 return()=>{disposed=true;request++;controller.abort();current=null;items=[];};
}
