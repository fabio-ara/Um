import {escapeHtml as esc,iconButton,type StudyApi} from './dom.ts';
export async function mountPreparationRequest(root:HTMLElement,options:{profileId:string;api:StudyApi;onExit:()=>void;onCreated:(id:string)=>void;context?:{contest?:string;role?:string;discipline?:string};purpose?:'contest'|'personal_integration'}){
 const controller=new AbortController();let busy=false;
 const purpose=options.purpose??'contest',context=options.context??{};
 root.innerHTML=`<section class="preparation-view"><h1>${purpose==='contest'?'Preparar uma disciplina':'Integração pessoal facultativa'}</h1><p>${purpose==='contest'?'Informe o que deseja estudar. Pode deixar em branco o que ainda não sabe.':'Registre o que deseja relacionar entre referências que já conhece. Isso não é necessário para estudar um concurso.'}</p><form id="preparation-request">${purpose==='contest'?`<label class="field">Concurso<input name="contest" maxlength="500" value="${esc(context.contest??'')}"></label><label class="field">Cargo<input name="role" maxlength="500" value="${esc(context.role??'')}"></label><label class="field">Disciplina<input name="discipline" maxlength="500" value="${esc(context.discipline??'')}"></label><details><summary>Acrescentar objetivo ou edital (opcional)</summary><label class="field">Link do edital<input name="notice" type="url" maxlength="2000"></label><label class="field">O que deseja preparar?<textarea name="goal" maxlength="12000"></textarea></label></details>`:'<label class="field">O que deseja relacionar?<textarea name="goal" maxlength="12000" required></textarea></label>'}<p>Suas respostas e referências só são compartilhadas quando você autoriza.</p><div class="submit-row">${iconButton('arrow-left','Voltar sem criar preparação','request-back')}${iconButton('ready-state','Salvar preparação','request-save')}</div><p id="request-status" role="status"></p></form></section>`;
 const save=async()=>{
  if(busy)return;const form=root.querySelector<HTMLFormElement>('form')!;if(!form.reportValidity())return;
  busy=true;const button=root.querySelector<HTMLButtonElement>('[data-action=request-save]')!;button.disabled=true;
  try{
   if(!navigator.onLine)throw Error('Conecte-se para criar a preparação. O repertório já salvo pode ser retomado.');
   const data=new FormData(form),value=(name:string)=>String(data.get(name)??'').trim();
   const objective=purpose==='contest'?{purpose,contest:value('contest'),role:value('role'),discipline:value('discipline'),noticeUrl:value('notice'),goal:value('goal')}:{purpose,goal:value('goal')};
   const receipt=await options.api('preparation_request',{operationId:crypto.randomUUID(),profileId:options.profileId,objective});
   if(receipt.status!=='confirmed')throw Error('A preparação ainda não foi confirmada. Confira a conexão e tente novamente.');
   options.onCreated(receipt.result.preparationId);
  }catch(error){root.querySelector('#request-status')!.textContent=(error as Error).message;}
  finally{busy=false;button.disabled=false;}
 };
 root.querySelector('form')!.addEventListener('submit',event=>{event.preventDefault();void save();},{signal:controller.signal});
 root.addEventListener('click',event=>{const action=(event.target as Element).closest<HTMLButtonElement>('[data-action]')?.dataset.action;if(action==='request-back')options.onExit();if(action==='request-save')void save();},{signal:controller.signal});
 return()=>controller.abort();
}
