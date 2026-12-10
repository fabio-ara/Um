import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {exchangeStudyCode,studyIdentity} from '../src/study-access.ts';
import {openStudies} from './navigation-helpers.ts';

test.setTimeout(120000);
async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),owner=await ctx.account();
 const call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Pessoa sintética guiada'}})).result.profileId;
 const code=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
 await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();
 await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();
 const rows=async()=> (await ctx.admin.query('select * from um.memory_items where profile_id=$1 order by created_at,id',[profileId])).rows;
 return {ctx,owner,profileId,rows,code:code.code};
}
const confirm=async(page:Page,next:string)=>{await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.getByRole('heading',{name:next,exact:true})).toBeVisible();};
const skip=async(page:Page,next:string)=>{await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Pular esta pergunta',exact:true}).click();await expect(page.getByRole('heading',{name:next,exact:true})).toBeVisible();};

test('tema é navegação; core de cinco etapas, múltiplas escolhas, complemento concreto e retorno',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Música',exact:true}).click();expect(await f.rows()).toHaveLength(0);
  await page.getByRole('checkbox',{name:'Ouvir',exact:true}).check();await page.getByRole('checkbox',{name:'Organizar playlists',exact:true}).check();expect(await f.rows()).toHaveLength(0);
  await confirm(page,'Qual música, artista, álbum ou playlist vem à sua lembrança?');
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Músicas do trajeto');await confirm(page,'O que você consegue lembrar desta referência agora?');
  await page.getByRole('checkbox',{name:'Uma sequência de acontecimentos ou etapas',exact:true}).check();await page.getByRole('checkbox',{name:'Uma relação entre coisas ou pessoas',exact:true}).check();
  await page.getByRole('checkbox',{name:'Só o nome',exact:true}).check();await expect(page.locator('[data-guided-choice]:checked')).toHaveCount(1);
  await page.getByRole('checkbox',{name:'Uma sequência de acontecimentos ou etapas',exact:true}).check();await expect(page.getByRole('checkbox',{name:'Só o nome',exact:true})).not.toBeChecked();
  await confirm(page,'O que esta referência representa para você?');await page.getByRole('checkbox',{name:'Algo de que gosto',exact:true}).check();await page.getByRole('checkbox',{name:'Uma parte conhecida do meu cotidiano',exact:true}).check();await confirm(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');
  await expect(page.locator('input:checked')).toHaveCount(0);await page.getByRole('radio',{name:'Sim',exact:true}).check();await confirm(page,'Músicas do trajeto');
  await page.getByRole('button',{name:'Acrescentar esta parte',exact:true}).click();await expect(page.getByRole('heading',{name:'Nessa sequência, o que acontece antes de quê?',exact:true})).toBeVisible();
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Reúno as músicas do mesmo álbum e depois escolho a ordem.');await confirm(page,'Músicas do trajeto');
  const rows=await f.rows();expect(rows).toHaveLength(6);expect(new Set(rows.map(r=>r.guided_reference_id)).size).toBe(1);expect(rows.find(r=>r.provenance.questionId==='RGC-008').provenance.variantId).toBe('sequencia');
  await page.getByRole('button',{name:'Concluir',exact:true}).click();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Música',exact:true}).click();await expect(page.getByRole('heading',{name:'Qual música, artista, álbum ou playlist vem à sua lembrança?',exact:true})).toBeVisible();await expect(page.getByText('Música · Etapa 1 de 4 desta sessão',{exact:true})).toBeVisible();
  await page.goBack();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();expect(await f.rows()).toHaveLength(6);
 }finally{await f.ctx.close();}
});

test('rascunho durável, pausa, reload, foco e geometrias sem corte',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Um apelido que ainda estou conferindo');
  await expect(page.locator('[data-guided-status]')).toHaveText('Rascunho guardado neste aparelho.');expect(await f.rows()).toHaveLength(0);
  for(const width of [320,360,390,430,1440]){
   await page.setViewportSize({width,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await expect(page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeEnabled();
   const buttons=await page.locator('.guided-repertoire button').evaluateAll(es=>es.map(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));expect(buttons.every(b=>b.w>=44&&b.h>=44)).toBe(true);
  }
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.setViewportSize({width:320,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Outras opções desta pergunta',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Pausar e voltar aos temas',exact:true}).click();await expect(page.getByRole('button',{name:'Retomar minha sessão',exact:true})).toBeVisible();
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Retomar minha sessão',exact:true}).click();await expect(page.getByLabel('Sua resposta (opcional)',{exact:true})).toHaveValue('Um apelido que ainda estou conferindo');expect(await f.rows()).toHaveLength(0);
  await confirm(page,'O que você consegue lembrar desta referência agora?');expect(await f.rows()).toHaveLength(1);
 }finally{await f.ctx.close();}
});

test('três respostas offline na mesma referência avançam e sincronizam uma vez',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await context.setOffline(true);
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência offline');await confirm(page,'O que você consegue lembrar desta referência agora?');await expect(page.locator('[data-guided-status]')).toContainText('aguardando sincronização');
  await page.getByRole('checkbox',{name:'Só o nome',exact:true}).check();await confirm(page,'O que esta referência representa para você?');
  await page.getByRole('checkbox',{name:'Algo de que gosto',exact:true}).check();await confirm(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');expect(await f.rows()).toHaveLength(0);
  await context.setOffline(false);await expect.poll(async()=> (await f.rows()).length).toBe(3);
  await expect(page.locator('[data-guided-status]')).toHaveText('Respostas sincronizadas.');
  const rows=await f.rows();expect(new Set(rows.map(r=>r.id)).size).toBe(3);expect(rows.every(r=>r.revision===1)).toBe(true);
 }finally{await context.setOffline(false);await f.ctx.close();}
});

async function openExisting(page:Page,code:string){
 await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();
}
async function openFirstReference(page:Page){
 await page.getByRole('button',{name:'Consultar minhas referências',exact:true}).click();await page.getByRole('button',{name:/^Abrir referência 1:/}).click();await page.getByRole('button',{name:'Consultar respostas e outras opções',exact:true}).click();await page.getByRole('button',{name:'Consultar ou editar',exact:true}).first().click();
}

test('dois clientes conservam rascunho em conflito; gravação local falha sem avanço falso',async({page,browser})=>{
 const f=await fixture(page),second=await browser.newContext(),other=await second.newPage();
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Nome inicial');await confirm(page,'O que você consegue lembrar desta referência agora?');
  await skip(page,'O que esta referência representa para você?');await skip(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');await skip(page,'Nome inicial');await page.getByRole('button',{name:'Concluir',exact:true}).click();
  await openFirstReference(page);await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Rascunho do primeiro cliente');
  await openExisting(other,f.code);await openFirstReference(other);await other.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Correção do segundo cliente');await confirm(other,'Correção do segundo cliente');
  await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.getByRole('button',{name:'Conferi; usar meu rascunho nesta versão',exact:true})).toBeVisible();
  await expect(page.getByLabel('Sua resposta (opcional)',{exact:true})).toHaveValue('Rascunho do primeiro cliente');expect((await f.rows()).find(r=>r.provenance.questionId==='RGC-001').value).toBe('Correção do segundo cliente');
  await page.getByRole('button',{name:'Conferi; usar meu rascunho nesta versão',exact:true}).click();await confirm(page,'Rascunho do primeiro cliente');
  expect((await f.rows()).find(r=>r.provenance.questionId==='RGC-001').revision).toBe(3);
  await page.getByRole('button',{name:'Acrescentar outra referência',exact:true}).click();
  await page.evaluate(()=>{const prototype=IDBObjectStore.prototype;const original=prototype.put;(window as any).restoreGuidedStorage=()=>prototype.put=original;prototype.put=function(value:any,...args:any[]){if(this.name==='records'&&String(value?.key).includes('guided-workspace'))throw new DOMException('Synthetic quota exhausted','QuotaExceededError');return original.call(this,value,...args);};});
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Texto preservado apesar da falha');await expect(page.locator('[data-guided-error]')).toContainText('Não foi possível guardar');
  await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.getByLabel('Sua resposta (opcional)',{exact:true})).toHaveValue('Texto preservado apesar da falha');expect((await f.rows()).filter(r=>r.provenance.questionId==='RGC-001')).toHaveLength(1);
  // Wait for this failed confirmation to finish before removing the injected
  // quota failure. The earlier draft error does not acknowledge this operation.
  await expect(page.locator('[data-guided-error]')).toHaveText('Synthetic quota exhausted');
  await page.evaluate(()=>(window as any).restoreGuidedStorage());await confirm(page,'O que você consegue lembrar desta referência agora?');expect((await f.rows()).filter(r=>r.provenance.questionId==='RGC-001')).toHaveLength(2);
 }finally{await second.close();await f.ctx.close();}
});

test('fila offline sobrevive ao reinício e recupera recibo perdido sem duplicar',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await context.setOffline(true);
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Intenção offline');await confirm(page,'O que você consegue lembrar desta referência agora?');await page.getByRole('checkbox',{name:'Só o nome',exact:true}).check();await confirm(page,'O que esta referência representa para você?');await page.getByRole('checkbox',{name:'Algo de que gosto',exact:true}).check();await confirm(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');
  // Restart the view while its three immutable intentions remain offline.
  await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Voltar ao estudo',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();await expect(page.getByRole('heading',{name:'Você gostaria de encontrar esta referência em exemplos de estudo?',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Pausar e voltar aos temas',exact:true}).click();await page.getByRole('button',{name:'Outra referência',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Outra intenção offline');await confirm(page,'O que você consegue lembrar desta referência agora?');
  let lost=false,lostId='';await page.route('**/api/guided_answer_save',async route=>{const response=await route.fetch();if(!lost){lost=true;lostId=route.request().postDataJSON().operationId;await route.abort('failed');}else await route.fulfill({response});});
  await context.setOffline(false);await expect.poll(async()=> (await f.rows()).length).toBeGreaterThanOrEqual(1);
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();await expect.poll(async()=> (await f.rows()).length).toBe(4);
  expect(lost).toBe(true);expect((await f.rows()).every(r=>r.revision===1)).toBe(true);
  const receipt=(await f.ctx.admin.query('select id,result from um.study_operations where id=$1 and profile_id=$2',[lostId,f.profileId])).rows;expect(receipt).toHaveLength(1);expect(receipt[0].result.revision).toBe(1);
 }finally{await context.setOffline(false);await f.ctx.close();}
});


test('150 referências: paginação, busca estável, duplicatas e retorno da edição ao filtro',async({page})=>{
 const f=await fixture(page);
 try{
  // Local synthetic seeding, never a fabricated submission to the public API.
  for(let n=0;n<150;n++){
   const ref=uuid(),theme=n%2?'musica':'cozinha',label=n<2?'Mesmo nome sintético':`Referência sintética ${n}`;
   await f.ctx.admin.query('insert into um.guided_references(id,profile_id,theme_id,bank_id,bank_version) values($1,$2,$3,$4,1)',[ref,f.profileId,theme,'UM-REPERTORIO-GUIADO-20261207']);
   await f.ctx.admin.query(`insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance,guided_reference_id) values($1,$2,'1','repertoire','answered',$3,$4,$5)`,[f.profileId,`RG:${ref}:RGC-001:1`,JSON.stringify(label),JSON.stringify({origin:'synthetic_fixture',themeId:theme,questionId:'RGC-001',questionVersion:1,variantId:theme,questionPrompt:'Identificação sintética de referência'}),ref]);
  }
  await expect(page.locator('.guided-themes button')).toHaveCount(11);await expect(page.locator('.guided-repertoire article')).toHaveCount(0);
  await page.getByRole('button',{name:'Consultar minhas referências',exact:true}).click();await expect(page.locator('[data-guided-results] article')).toHaveCount(10);
  await page.getByRole('button',{name:'Mais referências',exact:true}).click();await expect(page.getByText('Página 2',{exact:true})).toBeVisible();
  await page.getByLabel('Tema',{exact:true}).selectOption('musica');await expect(page.getByText('Página 1',{exact:true})).toBeVisible();
  const search=page.getByLabel('Buscar referência',{exact:true});await search.focus();await page.evaluate(()=>(window as any).guidedSearchNode=document.activeElement);
  await search.fill('Referência sintética 149');await expect(page.locator('[data-guided-results] article')).toHaveCount(1);expect(await page.evaluate(()=>document.activeElement===(window as any).guidedSearchNode)).toBe(true);
  await page.getByRole('button',{name:/^Abrir referência 1:/}).click();await page.getByRole('button',{name:'Consultar respostas e outras opções',exact:true}).click();await page.getByRole('button',{name:'Consultar ou editar',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência sintética 149 corrigida');await confirm(page,'Referência sintética 149 corrigida');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(search).toHaveValue('Referência sintética 149');await expect(page.getByLabel('Tema',{exact:true})).toHaveValue('musica');await expect(page.locator('[data-guided-results] article')).toHaveCount(1);
  await page.getByLabel('Tema',{exact:true}).selectOption('');await search.fill('Mesmo nome sintético');await expect(page.locator('[data-guided-results] article')).toHaveCount(2);
  const ids=await page.locator('[data-guided-results] button').evaluateAll(es=>es.map(e=>e.getAttribute('data-ref')));expect(new Set(ids).size).toBe(2);expect(await page.locator('[data-guided-results] button').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')))).toEqual(['Abrir referência 1: Mesmo nome sintético','Abrir referência 2: Mesmo nome sintético']);
  expect(await f.rows()).toHaveLength(150);
 }finally{await f.ctx.close();}
});

test('voltar após concluir deixa os temas; nova variante concreta não reutiliza a antiga',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência com relações');await confirm(page,'O que você consegue lembrar desta referência agora?');
  await page.getByRole('checkbox',{name:'Uma sequência de acontecimentos ou etapas',exact:true}).check();await confirm(page,'O que esta referência representa para você?');
  await skip(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');await skip(page,'Referência com relações');
  await page.getByRole('button',{name:'Acrescentar esta parte',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Antes separo; depois ordeno.');await confirm(page,'Referência com relações');
  await page.getByRole('button',{name:'Consultar respostas e outras opções',exact:true}).click();await page.getByRole('button',{name:'Consultar ou editar',exact:true}).nth(1).click();
  await page.getByRole('checkbox',{name:'Uma sequência de acontecimentos ou etapas',exact:true}).uncheck();await page.getByRole('checkbox',{name:'Uma relação entre coisas ou pessoas',exact:true}).check();await confirm(page,'Referência com relações');
  await expect(page.getByRole('button',{name:'Acrescentar esta parte',exact:true})).toBeVisible();
  const old=(await f.rows()).find(r=>r.provenance.questionId==='RGC-008');expect(old.guided_active).toBe(false);expect(old.provenance.variantId).toBe('sequencia');
  await page.getByRole('button',{name:'Acrescentar esta parte',exact:true}).click();await expect(page.getByRole('heading',{name:'Nessa sequência, o que acontece antes de quê?',exact:true})).not.toBeVisible();
  await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Prefiro não informar',exact:true}).click();await expect(page.getByRole('heading',{name:'Referência com relações',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Acrescentar esta parte',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Concluir',exact:true}).click();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Meu repertório',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});

test('falha de sessão preserva texto visível e a retentativa não duplica resposta',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Rascunho durante expiração');
  await expect(page.locator('[data-guided-status]')).toContainText('Rascunho guardado');
  await page.route('**/api/data_epoch_get',r=>r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'UNAUTHENTICATED',message:'Sessão expirada. Entre novamente para confirmar.'}})}));
  await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.locator('[data-guided-error]')).toContainText('Sessão expirada');await expect(page.getByLabel('Sua resposta (opcional)',{exact:true})).toHaveValue('Rascunho durante expiração');expect(await f.rows()).toHaveLength(0);
  await page.unroute('**/api/data_epoch_get');
  await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).evaluate((el:HTMLButtonElement)=>{el.click();el.click();});
  await expect(page.getByRole('heading',{name:'O que você consegue lembrar desta referência agora?',exact:true})).toBeVisible();
  const rows=await f.rows();expect(rows).toHaveLength(1);expect(rows[0].revision).toBe(1);expect(rows[0].value).toBe('Rascunho durante expiração');
 }finally{await f.ctx.close();}
});

test('fila de banco incompatível conserva o rascunho para nova confirmação explícita',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await context.setOffline(true);
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência da versão antiga');await confirm(page,'O que você consegue lembrar desta referência agora?');
  const queuedId=await page.evaluate(()=>new Promise<string>((resolve,reject)=>{
   const request=indexedDB.open('um-offline-v1');request.onsuccess=()=>{const db=request.result,tx=db.transaction('operations','readwrite'),cursor=tx.objectStore('operations').openCursor();let id='';cursor.onsuccess=()=>{const c=cursor.result;if(c){const row=c.value;if(row.task==='guided_answer_save'){row.arguments.bankVersion=999;id=row.id;c.update(row);}c.continue();}};tx.oncomplete=()=>{db.close();resolve(id);};tx.onerror=()=>reject(tx.error);};request.onerror=()=>reject(request.error);
  }));expect(queuedId).toBeTruthy();
  await context.setOffline(false);
  await expect.poll(()=>page.evaluate(id=>new Promise<string>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onsuccess=()=>{const db=request.result,r=db.transaction('operations').objectStore('operations').getAll();r.onsuccess=()=>{db.close();resolve(r.result.find(x=>x.id===id)?.state);};r.onerror=()=>reject(r.error);};}),queuedId)).toBe('conflict');
  expect(await f.rows()).toHaveLength(0);
  await expect(page.locator('[data-guided-status]')).not.toHaveText('Respostas sincronizadas.');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.getByLabel('Sua resposta (opcional)',{exact:true})).toHaveValue('Referência da versão antiga');
  await confirm(page,'O que você consegue lembrar desta referência agora?');expect(await f.rows()).toHaveLength(1);expect((await f.rows())[0].bank_version).toBe('1');
  expect((await f.ctx.admin.query('select id from um.study_operations where id=$1',[queuedId])).rows).toHaveLength(0);
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('exclusão remota retira rascunho local da referência e impede sua ressurreição',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência a retirar');await confirm(page,'O que você consegue lembrar desta referência agora?');
  const row=(await f.rows())[0];await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Rascunho privado antigo');await expect(page.locator('[data-guided-status]')).toContainText('Rascunho guardado');await context.setOffline(true);
  const epoch=(await execute('memory_epoch_get',{profileId:f.profileId},f.owner,'app') as any).epoch;
  const secondSession=await exchangeStudyCode({code:f.code}),student=studyIdentity('Bearer '+secondSession.token)!;
  await execute('guided_reference_delete',{operationId:uuid(),profileId:f.profileId,referenceId:row.guided_reference_id,expectedEpoch:epoch},student,'app');
  await context.setOffline(false);await expect(page.getByRole('heading',{name:'Minhas referências',exact:true})).toBeVisible();
  const retained=await page.evaluate(ref=>new Promise<boolean>((resolve,reject)=>{const r=indexedDB.open('um-offline-v1');r.onsuccess=()=>{const db=r.result,q=db.transaction('records').objectStore('records').getAll();q.onsuccess=()=>{db.close();resolve(q.result.some(v=>String(v.key).endsWith('guided-workspace')&&Object.keys(v.value?.drafts??{}).some(k=>k.startsWith(ref+':'))));};q.onerror=()=>reject(q.error);};}),row.guided_reference_id);expect(retained).toBe(false);
  expect((await f.rows())[0].value).toBeNull();await page.reload();await expect(page.locator('.study-areas')).toBeVisible();expect((await f.rows())[0].value).toBeNull();
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('rede inacessível com navigator online mantém criação e confirmação locais',async({page})=>{
 const f=await fixture(page);
 try{
  await page.route('**/api/**',route=>route.abort('failed'));
  expect(await page.evaluate(()=>navigator.onLine)).toBe(true);
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await expect(page.locator('[data-guided-error]')).toBeEmpty();
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Referência sem transporte');await confirm(page,'O que você consegue lembrar desta referência agora?');
  await expect(page.locator('[data-guided-status]')).toContainText('aguardando sincronização');expect(await f.rows()).toHaveLength(0);
  await page.unroute('**/api/**');await page.getByRole('button',{name:'Conexão e sincronização',exact:true}).click();
  await expect.poll(async()=> (await f.rows()).length).toBe(1);
  await expect(page.locator('[data-guided-status]')).toHaveText('Respostas sincronizadas.');
  await expect(page.getByRole('heading',{name:'O que você consegue lembrar desta referência agora?',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});

test('três temas mantêm tarefas curtas; relato incerto e significado passado não viram preferência atual',async({page})=>{
 const f=await fixture(page);
 try{
  for(const [theme,heading] of [['Música','O que faz parte do seu contato com música?'],['Cozinha e comida','O que faz parte do seu contato com comida?']]){
   await page.getByRole('button',{name:theme,exact:true}).click();await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
   await expect(page.locator('.guided-repertoire h1')).toHaveCount(1);await expect(page.locator('input:checked')).toHaveCount(0);
   await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Pausar e voltar aos temas',exact:true}).click();
  }
  expect(await f.rows()).toHaveLength(0);
  await page.getByRole('button',{name:'Pessoas e experiências',exact:true}).click();await expect(page.getByRole('heading',{name:'Por onde você quer começar agora?',exact:true})).toBeVisible();
  await expect(page.locator('input:checked')).toHaveCount(0);await page.getByRole('radio',{name:'Uma pessoa',exact:true}).check();await confirm(page,'Que pessoa ou situação compartilhada vem à sua lembrança?');
  await page.getByLabel('Sua resposta (opcional)',{exact:true}).fill('Acho que era Nô; conheço só pelo relato.');await confirm(page,'O que você consegue lembrar desta referência agora?');
  await expect(page.getByRole('heading',{level:1})).toBeFocused();await page.getByRole('button',{name:'Outras opções desta pergunta',exact:true}).click();await page.getByRole('button',{name:'Não lembro',exact:true}).click();
  await expect(page.getByRole('heading',{name:'O que esta referência representa para você?',exact:true})).toBeVisible();await page.getByRole('checkbox',{name:'Algo que já foi importante para mim',exact:true}).check();
  await expect(page.getByRole('checkbox',{name:'Algo que já foi importante para mim',exact:true})).toBeFocused();await confirm(page,'Você gostaria de encontrar esta referência em exemplos de estudo?');
  await page.getByRole('radio',{name:'Não',exact:true}).check();await confirm(page,'Acho que era Nô; conheço só pelo relato.');
  await expect(page.getByRole('button',{name:'Acrescentar esta parte',exact:true})).toHaveCount(0);
  const rows=await f.rows();expect(rows).toHaveLength(5);expect(rows.find(r=>r.provenance.questionId==='RPE-001').value).toBe('pessoa');
  expect(rows.find(r=>r.provenance.questionId==='RGC-001').value).toBe('Acho que era Nô; conheço só pelo relato.');
  expect(rows.find(r=>r.provenance.questionId==='RGC-007').semantic_state).toBe('dont_remember');expect(rows.find(r=>r.provenance.questionId==='RGC-007').value).toBeNull();
  expect(rows.find(r=>r.provenance.questionId==='RGC-005').value).toEqual(['interesse_passado']);expect(rows.find(r=>r.provenance.questionId==='RGC-006').value).toBe('nao');
  expect(rows.every(r=>r.provenance.origin==='holder_code'&&r.provenance.meaning==='self_report_not_verified_biography_or_mastery')).toBe(true);
  expect((await f.ctx.admin.query('select item_id from um.memory_grants where profile_id=$1',[f.profileId])).rows).toHaveLength(0);
  await page.getByRole('button',{name:'Concluir',exact:true}).click();await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});
