import {openContestEditions} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';

async function setupCachedCodeStudy(page:import('@playwright/test').Page){
 const ctx=await localContext({closePool:false});
 try{
  const owner=await ctx.account(),fixture=await courseFixture(owner,false);
  await fixture.publish();
  const issued=await fixture.call('study_code_create',{
   operationId:uuid(),profileId:fixture.profileId,courseIds:[fixture.courseId],
   questionnaireIds:[],repertoireAccess:true,
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);
  await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Verificando acesso ao código',exact:true})).toHaveCount(0);
  await expect(page.locator('main')).not.toBeEmpty();
  await openContestEditions(page);
  const open=page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true});
  await expect(open).toBeVisible();
  await open.click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Início',exact:true}).click();
  await expect(page.locator('.study-areas')).toBeVisible();
  return {ctx,fixture,issued};
 }catch(error){
  await ctx.close();
  throw error;
 }
}

test('código com validação pendente mostra carregamento e preserva conteúdo salvo até a revogação responder',async({page})=>{
 test.setTimeout(45000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx,fixture,issued}=setup;
  // Both checks can discover revocation. Delay both, so this scenario really
  // represents an unanswered validation rather than a confirmed denial.
  const validation=/\/api\/(study_session_get|data_epoch_get)$/;
  await page.route(validation,()=>new Promise<void>(()=>{}));
  await fixture.call('study_code_update',{
   operationId:uuid(),profileId:fixture.profileId,codeId:issued.result.codeId,
   expectedRevision:1,courseIds:[fixture.courseId],questionnaireIds:[],repertoireAccess:true,revoked:true,
  });
  await page.reload();
  await expect(page.getByRole('heading',{name:'Verificando acesso ao código',exact:true})).toBeVisible();
  await expect(page.getByText('Não foi possível confirmar o acesso a tempo. O conteúdo salvo neste dispositivo continua disponível.',{exact:true})).toBeVisible({timeout:12000});
  await expect(page.locator('main')).not.toBeEmpty();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).not.toBeNull();
  await page.unroute(validation);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('button',{name:'Usar código de acesso',exact:true})).toBeVisible({timeout:5000});
  await expect(page.getByText('O acesso por código não está mais disponível.',{exact:false})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
 }finally{await setup.ctx.close();}
});

test('retorno 403 limpa sessão e cache sem deixar a área principal vazia',async({page})=>{
 test.setTimeout(30000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx,fixture,issued}=setup;
  await fixture.call('study_code_update',{
   operationId:uuid(),profileId:fixture.profileId,codeId:issued.result.codeId,
   expectedRevision:1,courseIds:[fixture.courseId],questionnaireIds:[],repertoireAccess:true,revoked:true,
  });
  await page.reload();
  await expect(page.getByRole('button',{name:'Usar código de acesso',exact:true})).toBeVisible({timeout:10000});
  await expect(page.getByText('O acesso por código não está mais disponível.',{exact:false})).toBeVisible();
  await expect(page.locator('main')).not.toBeEmpty();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
  const counts=await page.evaluate(async()=>{
   const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('um-offline-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   try{return await Promise.all(['packages','heads','operations','records'].map(name=>new Promise<number>((resolve,reject)=>{const r=db.transaction(name).objectStore(name).count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);})))}finally{db.close();}
  });
  expect(counts).toEqual([0,0,0,0]);
 }finally{await setup.ctx.close();}
});

test('falha de API com conteúdo salvo abre a biblioteca e o curso sem limpar a sessão',async({page})=>{
 test.setTimeout(30000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx}=setup;
  await page.route('**/api/**',route=>route.abort('failed'));
  await page.reload();
  await expect(page.getByText('Sem conexão. O conteúdo salvo neste dispositivo continua disponível.',{exact:true})).toBeVisible({timeout:10000});
  await expect(page.locator('main')).not.toBeEmpty();
  await openContestEditions(page);
  const open=page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true});
  await expect(open).toBeVisible();
  await open.click();
  await expect(page.getByRole('tabpanel',{name:'Índice do curso',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).not.toBeNull();
 }finally{await setup.ctx.close();}
});

test('resposta tardia do código anterior não encerra o novo acesso',async({page})=>{
 test.setTimeout(45000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx,fixture}=setup;
  const second=await fixture.call('study_code_create',{
   operationId:uuid(),profileId:fixture.profileId,courseIds:[fixture.courseId],
   questionnaireIds:[],repertoireAccess:true,
  });
  let held=false,release=()=>{};
  await page.route('**/api/study_session_get',async route=>{
   if(held){await route.continue();return;}
   held=true;
   const response=await route.fetch();
   await new Promise<void>(resolve=>{release=resolve;});
   await route.fulfill({response}).catch(()=>{});
  });
  await page.reload();
  await expect.poll(()=>held).toBe(true);
  await page.getByRole('button',{name:'Conta',exact:true}).click();
  await page.getByRole('button',{name:'Sair do acesso por código',exact:true}).click();
  await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(second.code);
  await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();
  const current=await page.evaluate(()=>JSON.parse(localStorage.getItem('um-study-session-v2')||'null')?.sessionId);
  expect(current).toBeTruthy();
  release();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('um-study-session-v2')||'null')?.sessionId)).toBe(current);
  await expect(page.getByRole('button',{name:'Usar código de acesso',exact:true})).toHaveCount(0);
 }finally{await setup.ctx.close();}
});

test('revogação atrasada disparada por online não encerra o novo acesso',async({page})=>{
 test.setTimeout(45000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx,fixture}=setup;
  const second=await fixture.call('study_code_create',{
   operationId:uuid(),profileId:fixture.profileId,courseIds:[fixture.courseId],
   questionnaireIds:[],repertoireAccess:true,
  });
  let held=false,release=()=>{};
  await page.route('**/api/study_session_get',async route=>{
   if(held){await route.continue();return;}
   held=true;
   const response=await route.fetch();
   await new Promise<void>(resolve=>{release=resolve;});
   await route.fulfill({response}).catch(()=>{});
  });
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(()=>held).toBe(true);
  await page.getByRole('button',{name:'Conta',exact:true}).click();
  await page.getByRole('button',{name:'Sair do acesso por código',exact:true}).click();
  await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(second.code);
  await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();
  const current=await page.evaluate(()=>JSON.parse(localStorage.getItem('um-study-session-v2')||'null')?.sessionId);
  release();
  await page.waitForTimeout(1000);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('um-study-session-v2')||'null')?.sessionId)).toBe(current);
  await expect(page.getByRole('button',{name:'Usar código de acesso',exact:true})).toHaveCount(0);
 }finally{await setup.ctx.close();}
});

test('timeout após commit recupera o recibo da escrita sem repetir a mutação',async({page})=>{
 test.setTimeout(60000);
 const setup=await setupCachedCodeStudy(page);
 try{
  const {ctx}=setup;
  await openContestEditions(page);
  await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
  await page.locator('[data-action="c-topic"]').first().click();
  await expect(page.getByLabel('Página',{exact:true})).toBeVisible();
  let committed=false,committedAt=0,release=()=>{},operationId='',duplicates=0,receiptReads=0;
  await page.route('**/api/course_study_event',async route=>{
   const body=route.request().postDataJSON() as any;
   if(body.event?.kind!=='bookmark'){await route.continue();return;}
   if(committed){duplicates++;await route.continue();return;}
   operationId=body.operationId;
   const response=await route.fetch();committed=true;committedAt=Date.now();
   await new Promise<void>(resolve=>{release=resolve;});
   await route.fulfill({response}).catch(()=>{});
  });
  await page.route('**/api/operation_get',async route=>{
   const body=route.request().postDataJSON() as any;
   if(body?.operationId===operationId)receiptReads++;
   await route.continue();
  });
  const operationState=()=>page.evaluate(async id=>new Promise<string|null>((resolve,reject)=>{
   const request=indexedDB.open('um-offline-v1');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result,read=db.transaction('operations').objectStore('operations').getAll();
    read.onerror=()=>{db.close();reject(read.error);};
    read.onsuccess=()=>{const row=(read.result as any[]).find(item=>item.id===id);db.close();resolve(row?.state??null);};
   };
  }),operationId);
  await page.getByRole('button',{name:'Marcar tela',exact:true}).click();
  await expect.poll(()=>committed,{timeout:5000}).toBe(true);
  // Keep the original response held past the 8 s transport timeout. Recovery
  // must use operation_get and confirm the already committed write without
  // sending course_study_event again.
  await expect.poll(operationState,{timeout:20000}).toBe('confirmed');
  expect(Date.now()-committedAt).toBeGreaterThanOrEqual(7500);
  expect(receiptReads).toBeGreaterThan(0);
  expect(duplicates).toBe(0);
  const stored=await ctx.admin.query('select count(*)::integer as n from um.study_operations where id=$1',[operationId]);
  expect(stored.rows[0].n).toBe(1);
  release();
  await page.waitForTimeout(250);
  expect(duplicates).toBe(0);
  await page.unroute('**/api/course_study_event');
  await page.unroute('**/api/operation_get');
 }finally{await setup.ctx.close();}
});
