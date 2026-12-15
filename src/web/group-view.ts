import {renderUiIcon as commandIcon} from './icons.js';
import {escapeHtml as esc,type StudyApi} from './dom.ts';
import type {CoursePackage} from '../course-contracts.ts';
export type GroupClockAnchor={serverMs:number;monoMs:number};
// Map a database timestamp to a receipt-local monotonic anchor. Transit time
// before receipt is intentionally omitted, keeping observations conservative.
export function groupObservedAt(anchor:GroupClockAnchor,monotonicNow=performance.now()){
 return new Date(anchor.serverMs+Math.max(0,monotonicNow-anchor.monoMs)).toISOString();
}
export function studyGroups(api:StudyApi,signal:AbortSignal,update:(text:string)=>void){
 type Lease={id:string;epoch:number;sequence:number}&GroupClockAnchor;
 const courses=new Map<string,{items:any[];preparationId?:string}>(),details=new Map<string,any>(),invitations=new Map<string,{token:string;id:string}>(),leases=new Map<string,Lease>(),expanded=new Set<string>();
 let current:{pkg:CoursePackage;screenId:string;tabId:string}|null=null,activeKey='',generation=0,lost=false,running=false,nextTick:boolean|null=null;
 async function load(courseId:string,preparationId?:string){try{const r=await api('group_list',{courseId});courses.set(courseId,{items:r.items,preparationId});for(const group of r.items)details.set(group.id,await api('group_get',{groupId:group.id}));}catch(e){if(navigator.onLine)throw e;courses.set(courseId,{items:[],preparationId});}}
 function panel(courseId:string,compatible:boolean){const data=courses.get(courseId);if(!compatible)return '<p class="muted">Este curso ainda não tem uma estrutura de blocos identificada para estudo conjunto.</p>';
  return `<details class="study-groups"${expanded.has(courseId)?' open':''}><summary>Estudo conjunto por blocos</summary><p>Cada pessoa avança no próprio ritmo. Colegas veem somente o nome escolhido e a posição por bloco; não recebem suas respostas ou referências. A associação permanece até você sair.</p><label class="field">Como deseja aparecer no grupo?<input id="group-name" maxlength="100" autocomplete="off"></label><label class="field">Nome de um novo grupo<input id="group-title" maxlength="100"></label><button type="button" data-action="c-group-create" aria-label="Criar grupo" class="icon-button">${commandIcon('plus')}</button><label class="field">Código de convite<input id="group-token" autocomplete="off" spellcheck="false"></label><button type="button" data-action="c-group-join" aria-label="Entrar no grupo" class="icon-button">${commandIcon('arrow-right')}</button>${(data?.items??[]).map(g=>{const view=details.get(g.id),invite=invitations.get(g.id);return `<article class="card"><h2>${esc(g.title)}</h2><ul>${(view?.participants??[]).map((p:any)=>`<li>${esc(p.name)}: ${p.position?`${p.position.completedScreens} de ${p.position.totalScreens} telas no bloco · ${navigator.onLine&&p.position.online?'posição recente':'última posição conhecida'}`:'ainda não compartilhou posição'}</li>`).join('')}</ul>${g.role==='owner'?`<button type="button" data-action="c-group-invite" data-group="${g.id}" aria-label="Criar convite válido por sete dias" class="icon-button">${commandIcon('plus')}</button>`:''}${invite?`<label class="field">Código para compartilhar<input readonly value="${esc(invite.token)}"></label><button type="button" data-action="c-group-revoke" data-group="${g.id}" data-invite="${invite.id}" aria-label="Revogar este convite" class="icon-button">${commandIcon('key')}</button>`:''}${g.role==='owner'?`<ul>${(view?.invitations??[]).filter((i:any)=>!i.revoked&&Date.parse(i.expiresAt)>Date.now()&&i.id!==invite?.id).map((i:any)=>`<li>Convite válido até ${esc(new Date(i.expiresAt).toLocaleDateString('pt-BR'))} <button type="button" data-action="c-group-revoke" data-group="${g.id}" data-invite="${i.id}" aria-label="Revogar convite ${esc(i.id.slice(0,8))}" class="icon-button">${commandIcon('key')}</button></li>`).join('')}</ul>`:''}${data?.preparationId?`<label class="option"><input type="checkbox" data-joint="${g.member_id}" ${g.joint_preparation_id?'checked':''}>Permitir que o autor desta preparação inclua meu curso numa reelaboração conjunta, com uma edição própria para mim</label><button type="button" data-action="c-group-authorize" data-member="${g.member_id}" aria-label="Salvar autorização conjunta" class="icon-button">${commandIcon('ready-state')}</button>`:''}<button type="button" data-action="c-group-leave" data-member="${g.member_id}" aria-label="Sair do grupo" class="icon-button">${commandIcon('close')}</button></article>`;}).join('')}<p>Estar no mesmo número de página não significa estar no mesmo bloco. Uma posição offline ou antiga não indica presença atual.</p></details>`;
 }
 async function handle(target:HTMLElement,root:HTMLElement,courseId:string){
  const panel=root.querySelector<HTMLDetailsElement>('details.study-groups');if(panel){if(panel.open)expanded.add(courseId);else expanded.delete(courseId);}
  const action=target.dataset.action;if(!action?.startsWith('c-group-'))return false;
  if(!navigator.onLine)throw Error('Conecte-se para alterar o compartilhamento. Seu estudo individual continua disponível.');
  const args:any={operationId:crypto.randomUUID()},value=(id:string)=>(root.querySelector<HTMLInputElement>('#'+id)?.value??'').trim();let task='';
  if(action==='c-group-create'){task='group_create';Object.assign(args,{courseId,title:value('group-title'),displayName:value('group-name')});}
  if(action==='c-group-join'){task='group_join';Object.assign(args,{courseId,token:value('group-token'),displayName:value('group-name')});}
  if(action==='c-group-invite'){task='group_invite';args.groupId=target.dataset.group;}
  if(action==='c-group-revoke'){task='group_invite_revoke';args.inviteId=target.dataset.invite;}
  if(action==='c-group-leave'){task='group_leave';args.memberId=target.dataset.member;}
  if(action==='c-group-authorize'){task='group_authorize';const data=courses.get(courseId)!,member=data.items.find(g=>g.member_id===target.dataset.member);Object.assign(args,{memberId:member.member_id,expectedRevision:member.revision,preparationId:root.querySelector<HTMLInputElement>(`[data-joint="${member.member_id}"]`)!.checked?data.preparationId:null});}
  if(!task)return false;const result=await api(task,args);
  if(task==='group_invite'&&result.token)invitations.set(args.groupId,{token:result.token,id:result.result.inviteId});
  if(task==='group_invite_revoke')invitations.delete(target.dataset.group!);
  await load(courseId,courses.get(courseId)?.preparationId);generation++;leases.clear();lost=false;return true;
 }
 function summary(){if(!current)return '';const ownBlock=current.pkg.plan.learningBlocks?.find(b=>b.screenIds.includes(current!.screenId));if(!ownBlock)return '';if(!navigator.onLine&&courses.get(current.pkg.courseId)?.items.length)return 'Sem conexão: o grupo verá a última posição conhecida.';
  const rows:string[]=[];for(const g of courses.get(current.pkg.courseId)?.items??[]){for(const peer of details.get(g.id)?.participants??[]){if(peer.memberId===g.member_id)continue;const p=peer.position;rows.push(!p?`${peer.name}: sem posição`:p.curriculumVersionId!==current.pkg.plan.curriculumVersionId?`${peer.name}: versão curricular diferente`:!p.online?`${peer.name}: última posição conhecida`:p.learningBlockId===ownBlock.id?`${peer.name}: mesmo bloco (${p.completedScreens}/${p.totalScreens})`:`${peer.name}: outro bloco (${p.completedScreens}/${p.totalScreens})`);}}
  return rows.join(' · ')||((courses.get(current.pkg.courseId)?.items.length??0)?'Grupo associado; aguardando outra posição.':'');
 }
 async function tick(online=true){if(signal.aborted||!current||!navigator.onLine||lost)return;if(running){nextTick=online;return;}running=true;const captured=current,key=activeKey,startedAt=generation,currentContext=()=>!signal.aborted&&key===activeKey&&startedAt===generation;
  try{const block=captured.pkg.plan.learningBlocks?.find(b=>b.screenIds.includes(captured.screenId));if(!block)return;
   for(const g of courses.get(captured.pkg.courseId)?.items??[]){if(!currentContext())return;let lease=leases.get(g.member_id);
    if(!lease){if(!online)return;const id=crypto.randomUUID(),r=await api('group_position_claim',{operationId:crypto.randomUUID(),memberId:g.member_id,leaseId:id});if(!currentContext())return;const serverMs=Date.parse(r.result.serverNow);if(!Number.isFinite(serverMs))throw Error('O servidor não informou um relógio válido.');lease={id,epoch:r.result.leaseEpoch,sequence:0,serverMs,monoMs:performance.now()};leases.set(g.member_id,lease);}
    if(!currentContext())return;
    const sharedOnline=online&&document.visibilityState==='visible'&&document.hasFocus();
    await api('group_position',{memberId:g.member_id,leaseId:lease.id,leaseEpoch:lease.epoch,editionId:captured.pkg.editionId,curriculumVersionId:captured.pkg.plan.curriculumVersionId,learningBlockId:block.id,sequence:++lease.sequence,observedAt:groupObservedAt(lease),online:sharedOnline});
    if(!currentContext())return;
    const detail=await api('group_get',{groupId:g.id});if(!currentContext())return;details.set(g.id,detail);
   }if(!currentContext())return;update(summary());
  }catch(e){if(!currentContext())return;if((e as any).status===409){lost=true;generation++;leases.clear();update('Outra aba ou dispositivo compartilha sua posição.');}else update(navigator.onLine?'Não foi possível atualizar o grupo.':'Sem conexão: o grupo verá a última posição conhecida.');}finally{running=false;const queued=nextTick;nextTick=null;if(queued!==null)void tick(queued);}
 }
 function focus(){generation++;leases.clear();lost=false;void tick(document.visibilityState==='visible'&&document.hasFocus());}
 window.addEventListener('focus',focus,{signal});window.addEventListener('blur',()=>void tick(false),{signal});window.addEventListener('offline',()=>update('Sem conexão: o grupo verá a última posição conhecida.'),{signal});window.addEventListener('online',focus,{signal});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')focus();else void tick(false);},{signal});
 const timer=setInterval(()=>{if(document.visibilityState==='visible'&&document.hasFocus())void tick();},20000);signal.addEventListener('abort',()=>clearInterval(timer),{once:true});
 return {load,panel,handle,active(pkg:CoursePackage|null,screenId?:string,tabId?:string){const key=pkg&&screenId&&tabId?pkg.courseId+':'+tabId:'';if(key!==activeKey){void tick(false);generation++;leases.clear();lost=false;activeKey=key;}current=pkg&&screenId&&tabId?{pkg,screenId,tabId}:null;update(summary());if(current&&document.visibilityState==='visible'&&document.hasFocus())void tick();}};
}
