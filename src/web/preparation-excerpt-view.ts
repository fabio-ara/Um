import type {OfflineStore} from './offline.ts';
import {escapeHtml as esc,iconButton as button,type StudyApi} from './dom.ts';
import type {FichaSource} from '../repertoire-ficha-types.ts';

type Chosen=FichaSource&{displayText?:string;prompt:string;value?:unknown;fichaId:string;occasionId?:string|null};
type Saved={receipt:any;itemId:string;revision?:number;storyId:string;title:string;text:string};
const plain=(v:any):string=>typeof v==='string'?v:v==null?'':Array.isArray(v)?v.map(plain).join(' · '):typeof v==='object'?Object.entries(v).filter(([k])=>k!=='id').map(([k,v])=>`${k}: ${plain(v)}`).join(' · '):String(v);
const sourceKey=(s:{kind:string;id:string})=>s.kind+':'+s.id;
const subjectOf=(i:any)=>({fichaId:i.referenceId??i.id,origin:i.target==='story'?'story':i.target==='response'?'memory':i.target==='ficha'?i.origin:'reference',...(i.typeId?{typeId:i.typeId}:{})});

/** Only chosen text becomes an authoring item. Source snapshots remain local. */
export async function mountPreparationExcerpt(root:HTMLElement,o:{profileId:string;preparationId:string;api:StudyApi;store:OfflineStore;onBack:()=>void;onSaved?:(saved:Saved)=>void|Promise<void>}){
 const controller=new AbortController(),signal=controller.signal,scope={profileId:o.profileId},wsKey='story-workspace:1';
 const workspace=await o.store.record(wsKey) as any??{};
 const local=workspace.fichaExcerptDrafts?.[o.preparationId]??{};
 let disposed=false,busy=false,loading=false,seq=0,query='',notice='',items:any[]=[],next:number|null=null,listEpoch:number|undefined;
 let current:any=null,currentItem:any=null,selected:Chosen[]=local.sources??[],text:string=local.text??'',intent:any=workspace.excerptIntents?.[o.preparationId]??null;
 let blocked=local.blocked??false,writing=Promise.resolve();
 if(intent)text=intent.text;
 const persist=()=>{const nextIntent=structuredClone(intent),draft={text,sources:structuredClone(selected),blocked};writing=writing.catch(()=>{}).then(async()=>{const latest=await o.store.record(wsKey) as any??{drafts:{}};latest.excerptIntents??={};latest.fichaExcerptDrafts??={};latest.excerptIntents[o.preparationId]=nextIntent;latest.fichaExcerptDrafts[o.preparationId]=draft;await o.store.putRecord(wsKey,latest);});return writing;};
 const status=(s:string)=>{notice=s;const node=root.querySelector('[data-excerpt-status]');if(node)node.textContent=s;};
 const isChosen=(s:Chosen)=>selected.some(v=>sourceKey(v)===sourceKey(s));
 const setChosen=(s:Chosen,on:boolean)=>{selected=selected.filter(v=>sourceKey(v)!==sourceKey(s));if(on)selected.push(s);};
 const sources=():Chosen[]=>(current?.items??[]).map((s:any)=>({...s,fichaId:current.fichaId}));
 const render=()=>{
  if(disposed)return;
  const list=current?`<section><h2>${esc(current.label)}</h2><p>Estas respostas ficam neste aplicativo. Escolha as origens da versão que deseja preparar.</p>${sources().map((s,i)=>`<article class="card"><label class="option"><input type="checkbox" data-source="${i}" ${isChosen(s)?'checked':''} ${intent?'disabled':''}>${esc(s.prompt)}</label><p class="memory-answer">${esc(s.displayText??plain(s.value))}</p></article>`).join('')}${(current.occasions??[]).map((c:any,i:number)=>`<label class="option"><input type="checkbox" data-occasion="${i}" ${selected.some(s=>s.kind==='occasion'&&s.id===c.id)?'checked':''} ${intent?'disabled':''}>Ocasião inteira: ${esc(c.label||c.time.expression||'Sem nome')}</label>`).join('')}${button('arrow-left','Escolher outra ficha','excerpt-list')}</section>`:`<label class="field">Buscar no repertório<input data-excerpt-search type="search" value="${esc(query)}"></label>${button('search','Buscar','excerpt-search')}${loading?'<p>Carregando coleção…</p>':items.map((i,n)=>`<article class="card"><h2>${esc(i.label)}</h2>${i.preview?`<p>${esc(i.preview)}</p>`:''}${button('edit','Escolher respostas','excerpt-open',`data-index="${n}"`)}</article>`).join('')||'<p>Nenhum registro nesta busca. Você pode seguir sem repertório.</p>'}${next!==null?button('plus','Carregar mais','excerpt-more'):''}`;
  root.innerHTML=`<section class="preparation-view"><h1>Usar exemplos do meu repertório</h1><p>Escolha uma resposta, uma ocasião ou partes de diferentes fichas. Escreva somente o que deseja usar neste curso.</p>${list}<section><h2>Origens escolhidas</h2>${selected.map((s,i)=>`<div><p>${esc(s.prompt)}</p>${button('close','Retirar origem','excerpt-remove',`data-index="${i}" ${intent?'disabled':''}`)}</div>`).join('')||'<p>Nenhuma origem escolhida.</p>'}<label for="ficha-excerpt-text" class="field">Texto que chegará ao autor</label><textarea id="ficha-excerpt-text" data-excerpt-text rows="6" ${intent?'readonly':''}>${esc(text)}</textarea><p>O campo começa vazio. Você pode adaptar ou resumir as respostas escolhidas. Somente este texto irá para a prévia do curso.</p><p>Guardar esta versão ainda não autoriza o envio. A confirmação de acesso é feita na próxima tela.</p><div class="toolbar">${button('save',intent?'Conferir versão pendente':'Guardar versão','excerpt-save',blocked?'disabled':'')}${blocked?button('preview','Rever origens','excerpt-review'):''}${button('arrow-left','Voltar','excerpt-back')}</div></section><p role="status" data-excerpt-status>${esc(notice)}</p></section>`;
  root.querySelectorAll<HTMLButtonElement>('button').forEach(b=>{if(busy)b.disabled=true;});
 };
 const load=async(offset=0):Promise<void>=>{const s=++seq;loading=true;if(!offset)listEpoch=undefined;
  try{const result=await o.api('repertoire_collection_list',{...scope,search:query,filter:'all',offset,limit:30,...(listEpoch!==undefined?{epoch:listEpoch}:{})});if(disposed||s!==seq)return;listEpoch=result.epoch;items=offset?[...new Map([...items,...result.items].map(i=>[i.key,i])).values()]:result.items;next=result.nextOffset;}
  catch(e:any){if(e.code==='COLLECTION_CHANGED')return load();throw e;}finally{if(s===seq){loading=false;render();}}
 };
 const open=async(item:any)=>{const s=++seq,result=await o.api('ficha_sources',{...scope,...subjectOf(item)});if(disposed||s!==seq)return;current=result;currentItem=item;if(!text&&item.target==='story')text=workspace.excerptDrafts?.[o.preparationId]?.[item.id]??'';render();};
 const save=async()=>{
  if(blocked)throw Error('Reveja as origens antes de continuar.');
  if(!intent){if(!text.trim())throw Error('Escreva a versão que deseja usar neste curso.');if(!selected.length)throw Error('Escolha ao menos uma resposta ou ocasião.');const epoch=await o.api('memory_epoch_get',scope),dataEpochs=await o.api('data_epoch_get',{});intent={...scope,operationId:crypto.randomUUID(),expectedEpoch:epoch.epoch,dataEpochs,preparationId:o.preparationId,itemId:crypto.randomUUID(),expectedRevision:0,text:text.trim(),sources:selected.map(({kind,id,revision})=>({kind,id,revision}))};await persist();}
  const sent=structuredClone(intent);let receipt:any;
  try{try{receipt=await o.api('operation_get',{operationId:sent.operationId});}catch(e:any){if(e.code==='DATA_EPOCH_CHANGED')throw e;}if(receipt?.status!=='confirmed')receipt=await o.api(sent.storyId?'story_excerpt_save':'ficha_excerpt_save',sent);}
  catch(e:any){if(e.status===409){blocked=true;if(e.code!=='DATA_EPOCH_CHANGED')intent=null;await persist();status(e.code==='DATA_EPOCH_CHANGED'?'Este perfil foi invalidado. A versão antiga não será reenviada.':'Uma origem mudou. Seu texto foi preservado; escolha novamente as origens.');}throw e;}
  if(disposed)return;if(receipt?.status!=='confirmed'){status('Envio pendente. Confira a mesma versão quando a conexão voltar.');return;}
  intent=null;text='';selected=[];await persist();status('Versão guardada. Confira a prévia e a autorização para este curso.');
  await o.onSaved?.({receipt,itemId:receipt.result?.itemId??sent.itemId,revision:receipt.result?.revision,storyId:sent.storyId??'',title:current?.label??'',text:sent.text});
 };
 root.addEventListener('input',event=>{const el=event.target as HTMLInputElement;if(el.matches('[data-excerpt-search]'))query=el.value;else if(el.matches('[data-excerpt-text]')&&!intent){text=el.value;void persist().catch(()=>status('Não foi possível guardar o rascunho. Mantenha esta tela aberta.'));}},{signal});
 root.addEventListener('change',event=>{const el=event.target as HTMLInputElement;if(intent||busy)return;
  if(el.hasAttribute('data-source')){const s=sources()[Number(el.dataset.source)]!;setChosen(s,el.checked);if(!el.checked&&s.occasionId)selected=selected.filter(v=>v.kind!=='occasion'||v.id!==s.occasionId);}
  else if(el.hasAttribute('data-occasion')){const c=current.occasions[Number(el.dataset.occasion)];const s:Chosen={kind:'occasion',id:c.id,revision:c.revision,prompt:c.label||c.time.expression||'Ocasião inteira',fichaId:current.fichaId};setChosen(s,el.checked);for(const a of sources().filter(s=>s.occasionId===c.id))setChosen(a,el.checked);}
  else return;void persist().catch(e=>status(e.message));render();
 },{signal});
 root.addEventListener('click',event=>{const el=(event.target as Element).closest<HTMLElement>('[data-action]');if(!el||busy)return;const a=el.dataset.action;
  if(a==='excerpt-back'){o.onBack();return;}busy=true;render();void(async()=>{try{
   if(a==='excerpt-search'){await load();}
   if(a==='excerpt-more'&&next!==null)await load(next);
   if(a==='excerpt-open')await open(items[Number(el.dataset.index)]);
   if(a==='excerpt-list'){current=null;currentItem=null;await load();}
   if(a==='excerpt-remove'&&!intent){const s=selected[Number(el.dataset.index)]!;selected=selected.filter(v=>sourceKey(v)!==sourceKey(s));if(s.occasionId)selected=selected.filter(v=>v.kind!=='occasion'||v.id!==s.occasionId);await persist();}
   if(a==='excerpt-review'){if(intent)throw Error('Uma versão de dados invalidados não pode ser reenviada. Volte e abra o perfil atual.');selected=[];blocked=false;await persist();if(currentItem)await open(currentItem);}
   if(a==='excerpt-save')await save();
  }catch(e:any){if(!disposed)status(e.message??'Não foi possível concluir. O texto foi preservado.');}finally{busy=false;render();}})();
 },{signal});
 render();void load().catch(e=>status(e.message));
 return()=>{disposed=true;seq++;controller.abort();};
}
