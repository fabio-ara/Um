import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {openStudies} from './navigation-helpers.ts';

test('F06 combinado: resposta enviada, correção offline, reabertura e recibo recuperado',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Questionário offline sintético'}})).result.profileId,questionnaireId=uuid();
  await call('questionnaire_save',{operationId:uuid(),profileId,questionnaireId,courseId:null,expectedRevision:0,questions:[{id:'first',type:'text',prompt:'Qual é a primeira explicação?',required:false},{id:'second',type:'text',prompt:'Qual é a segunda explicação?',required:false}],purposeByQuestion:{first:'Escolher o exemplo inicial',second:'Escolher o segundo exemplo'},planningReference:'Fixture F06 combinada, sem dados reais.'});
  await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
  await page.goto('/');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Responder questionário'}).click();await expect(page.getByRole('textbox',{name:/primeira explicação/i})).toBeVisible();
  await page.getByRole('textbox').fill('Primeira resposta enviada.');await page.getByRole('button',{name:'Próxima pergunta',exact:true}).click();await expect(page.getByRole('textbox',{name:/segunda explicação/i})).toBeVisible();await page.getByRole('textbox',{name:/segunda explicação/i}).fill('Segunda resposta enviada.');await page.getByRole('button',{name:'Enviar respostas',exact:true}).click();await expect(page.locator('.statusline')).toContainText('Respostas enviadas');
  await expect.poll(async()=>Number((await ctx.admin.query('select count(*)::int n from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2',[profileId,questionnaireId])).rows[0].n)).toBe(1);
  const initialRow=(await ctx.admin.query('select answers from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2 order by created_at desc limit 1',[profileId,questionnaireId])).rows[0];expect(initialRow.answers).toEqual({first:'Primeira resposta enviada.',second:'Segunda resposta enviada.'});
  await page.getByRole('button',{name:'Corrigir respostas enviadas',exact:true}).click();
  await context.setOffline(true);
  await page.getByRole('textbox').fill('Correção offline da primeira resposta.');await page.getByRole('button',{name:'Próxima pergunta',exact:true}).click();await expect(page.getByRole('textbox',{name:/segunda explicação/i})).toHaveValue('Segunda resposta enviada.');await page.getByRole('textbox',{name:/segunda explicação/i}).fill('Correção offline da segunda resposta.');await page.getByRole('button',{name:'Enviar respostas',exact:true}).click();
  await expect(page.locator('.statusline')).toContainText('Respostas salvas neste dispositivo');
  expect((await ctx.admin.query('select id from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2',[profileId,questionnaireId])).rowCount).toBe(1);
  const queued=await page.evaluate(async()=>new Promise<any[]>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('operations').objectStore('operations').getAll();read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const rows=read.result;db.close();resolve(rows);};};}));
  const submit=queued.find(row=>row.task==='questionnaire_submit'&&row.arguments.answers.first==='Correção offline da primeira resposta.');expect(submit).toBeTruthy();expect(submit.arguments.answers).toEqual({first:'Correção offline da primeira resposta.',second:'Correção offline da segunda resposta.'});expect(['local','pending','uncertain']).toContain(submit.state);
  await page.getByRole('button',{name:'Voltar aos estudos',exact:true}).click();await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();await expect(page.getByRole('heading',{name:/^(Meus estudos|Estudos e repertório)$/})).toBeVisible();await page.getByRole('button',{name:/Consultar ou corrigir respostas|Responder questionário/}).click();
  await expect(page.locator('.statusline')).toContainText(/envio pendente/i);await expect(page.getByRole('textbox')).toHaveValue('Correção offline da segunda resposta.');
  let lost=false;const lostOperation=submit.id;
  await page.route('**/api/questionnaire_submit',async route=>{const response=await route.fetch();if(!lost){lost=true;await route.abort('failed');}else await route.fulfill({response});});
  await context.setOffline(false);
  await expect.poll(async()=>Number((await ctx.admin.query('select count(*)::int n from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2',[profileId,questionnaireId])).rows[0].n),{timeout:12000}).toBe(2);
  expect(lost).toBe(true);await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(()=>page.evaluate(async id=>new Promise<string>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('operations').objectStore('operations').getAll();read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const state=read.result.find((row:any)=>row.id===id)?.state;db.close();resolve(state);};};}),lostOperation)).toBe('confirmed');
  const answers=(await ctx.admin.query('select answers from um.questionnaire_answers where profile_id=$1 and questionnaire_id=$2 order by created_at,id',[profileId,questionnaireId])).rows;expect(answers).toHaveLength(2);expect(answers.at(-1).answers).toEqual({first:'Correção offline da primeira resposta.',second:'Correção offline da segunda resposta.'});
  await page.reload();await openStudies(page);await page.getByRole('button',{name:/Consultar ou corrigir respostas/}).click();await expect(page.getByRole('textbox',{name:/primeira explicação/i})).toHaveValue('Correção offline da primeira resposta.');await page.getByRole('button',{name:'Próxima pergunta',exact:true}).click();await expect(page.getByRole('textbox',{name:/segunda explicação/i})).toHaveValue('Correção offline da segunda resposta.');
 }finally{await context.setOffline(false);await ctx.close();}
});

test('epoch invalidado remove definição e submissão do questionário sem repovoamento',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Revogação de questionário sintético'}})).result.profileId,questionnaireId=uuid();
  await call('questionnaire_save',{operationId:uuid(),profileId,questionnaireId,courseId:null,expectedRevision:0,questions:[{id:'context',type:'text',prompt:'Qual contexto deve ser revogado?',required:false}],purposeByQuestion:{context:'Comprovar remoção do cache após epoch.'},planningReference:'Revogação sintética proporcional.'});
  await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
  await page.goto('/');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Responder questionário'}).click();await expect(page.getByRole('textbox',{name:/contexto deve ser revogado/i})).toBeVisible();
  const itemId=uuid();await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Referência sintética removida.'});
  await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:1,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),questionKey:'QFP-06',kind:'repertoire',state:'deleted',value:null});
  expect(Number((await call('memory_epoch_get',{profileId})).epoch)).toBeGreaterThanOrEqual(1);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(()=>page.evaluate(async()=>new Promise<boolean>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('records').objectStore('records').getAll();read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const retained=read.result.some((row:any)=>String(row.id).includes('course-cache:questionnaire_get:')&&row.value?.definition);db.close();resolve(retained);};};}),{timeout:12000})).toBe(false);
  await expect(page.getByRole('textbox',{name:/contexto deve ser revogado/i})).toHaveCount(0);await expect(page.getByText('Qual contexto deve ser revogado?',{exact:true})).toHaveCount(0);
 }finally{await context.setOffline(false);await ctx.close();}
});

test('questionnaire_get em voo não repovoa o cache quando o epoch muda',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Corrida de epoch sintética'}})).result.profileId,questionnaireId=uuid();
  await call('questionnaire_save',{operationId:uuid(),profileId,questionnaireId,courseId:null,expectedRevision:0,questions:[{id:'first',type:'text',prompt:'Primeiro texto da corrida?',required:false},{id:'second',type:'text',prompt:'Segundo texto da corrida?',required:false}],purposeByQuestion:{first:'Texto inicial',second:'Texto final'},planningReference:'Resposta retida durante mudança de epoch.'});
  await call('questionnaire_publish',{operationId:uuid(),questionnaireId,expectedRevision:1});
  await page.goto('/');await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('button',{name:'Concursos',exact:true})).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Responder questionário'}).click();
  await page.getByRole('textbox').fill('Primeira resposta da corrida.');await page.getByRole('button',{name:'Próxima pergunta',exact:true}).click();await page.getByRole('textbox',{name:/segundo texto da corrida/i}).fill('Segunda resposta da corrida.');
  let held=false,release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/questionnaire_get',async route=>{const response=await route.fetch();if(!held){held=true;await gate;}await route.fulfill({response});});
  const submitting=page.getByRole('button',{name:'Enviar respostas',exact:true}).click();
  await expect.poll(()=>held,{timeout:10000}).toBe(true);
  const itemId=uuid();await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:0,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),questionKey:'QFP-06',kind:'repertoire',state:'answered',value:'Mudança sintética de epoch.'});
  await call('memory_save',{operationId:uuid(),profileId,itemId,expectedRevision:1,expectedEpoch:Number((await call('memory_epoch_get',{profileId})).epoch),questionKey:'QFP-06',kind:'repertoire',state:'deleted',value:null});
  release();await submitting;
  expect(Number((await call('memory_epoch_get',{profileId})).epoch)).toBeGreaterThanOrEqual(1);
  await expect.poll(()=>page.evaluate(async()=>new Promise<boolean>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('records').objectStore('records').getAll();read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const retained=read.result.some((row:any)=>String(row.id).includes('course-cache:questionnaire_get:')&&row.value?.definition);db.close();resolve(retained);};};}),{timeout:12000})).toBe(false);
 }finally{await context.setOffline(false);await ctx.close();}
});
