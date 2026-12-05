import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {openStudies,editRepertoire,exitRepertoire} from './navigation-helpers.ts';

test('repertório por código retoma rascunho offline, sincroniza e recupera recibo perdido sem duplicar',async({page,context})=>{
 const ctx=await localContext({closePool:false}),actor=await ctx.account(),call=(n:any,a:any)=>execute(n,a,actor) as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Repertório offline sintético'}})).result.profileId;
  const authorStep='Ler productionGuide e appliedPrompts; conferir recibos internos.';
  const preparationId=(await call('preparation_create',{operationId:uuid(),profileId,title:'Preparação sintética persistente',objective:{purpose:'personal_integration',goal:'Relacionar referências facultativas.'},nextStep:authorStep})).result.preparationId;
  const issued=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(issued.code);await page.getByRole('button',{name:'Abrir meu estudo'}).click();await expect(page.locator('.study-areas')).toBeVisible();
  await openStudies(page);
  await expect(page.getByText('Perguntas em preparação',{exact:true})).toBeVisible();
  await expect(page.getByText(authorStep,{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Abrir preparação e respostas',exact:true}).click();
  await expect(page.getByText('Perguntas em preparação',{exact:true})).toBeVisible();
  await expect(page.getByText(authorStep,{exact:true})).toHaveCount(0);
  expect((await call('preparation_get',{preparationId})).preparation.next_step).toBe(authorStep);
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
  await page.getByRole('button',{name:'Seu repertório e privacidade'}).click();
  await page.getByRole('button',{name:'Pular esta pergunta e continuar',exact:true}).click();const question=page.locator('#q-QFP-11');await question.getByRole('button',{name:'Adicionar interesse'}).click();await question.getByRole('textbox',{name:'Interesse',exact:true}).fill('Astronomia sintética');await question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'}).fill('Resposta anterior: reconheço apenas o nome.');
  await question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.locator('#q-QFP-12')).toBeVisible();await page.getByRole('button',{name:'Pergunta anterior',exact:true}).click();await expect(question).toContainText('Respondido');
  await context.setOffline(true);await question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'}).fill('Reconheço nomes; não sei explicar.');await question.locator('summary').click();await question.getByRole('button',{name:'Salvar rascunho sem avançar',exact:true}).click();await expect(question).toContainText('aguardando sincronização');
  expect((await ctx.admin.query("select value from um.memory_items where profile_id=$1 and question_key='QFP-11'",[profileId])).rows[0].value[0].description).toBe('Resposta anterior: reconheço apenas o nome.');
  await page.getByRole('button',{name:'Continuar sem alterar a resposta salva',exact:true}).click();const otherQuestion=page.locator('#q-QFP-12');await otherQuestion.getByRole('textbox').fill('Rascunho sintético independente sobre uma biblioteca.');await otherQuestion.locator('summary').click();await otherQuestion.getByRole('button',{name:'Salvar rascunho sem avançar',exact:true}).click();await expect(otherQuestion).toContainText('aguardando sincronização');
  await exitRepertoire(page);await page.getByRole('button',{name:'Seu repertório e privacidade'}).click();
  await expect(question.getByRole('textbox',{name:'Interesse',exact:true})).toHaveValue('Astronomia sintética');await expect(question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeDisabled();
  await editRepertoire(page,'QFP-12');await expect(otherQuestion.getByRole('textbox')).toHaveValue('Rascunho sintético independente sobre uma biblioteca.');
  await context.setOffline(false);await expect(otherQuestion.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeEnabled();await editRepertoire(page,'QFP-11');await expect(question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeEnabled();await expect(question).toContainText('Rascunho');
  await editRepertoire(page,'QFP-12');await expect(otherQuestion.getByRole('textbox')).toHaveValue('Rascunho sintético independente sobre uma biblioteca.');
  expect((await ctx.admin.query("select semantic_state,value from um.memory_items where profile_id=$1 and question_key='QFP-12'",[profileId])).rows).toEqual([{semantic_state:'draft',value:'Rascunho sintético independente sobre uma biblioteca.'}]);
  await editRepertoire(page,'QFP-11');let lost=false,lostOperation='';await page.route('**/api/memory_save',async route=>{const response=await route.fetch();if(!lost){lost=true;lostOperation=route.request().postDataJSON().operationId;await route.abort('failed');}else await route.fulfill({response});});
  await question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect.poll(()=>ctx.admin.query("select semantic_state from um.memory_items where profile_id=$1 and question_key='QFP-11'",[profileId]).then(r=>r.rows[0]?.semantic_state)).toBe('answered');
  // A new page load must recover the same operation receipt rather than create a new submission.
  await page.reload();await openStudies(page);await page.getByRole('button',{name:'Seu repertório e privacidade'}).click();await editRepertoire(page,'QFP-11');await expect(question).toContainText('Respondido');await expect(question.getByRole('textbox',{name:'Interesse',exact:true})).toHaveValue('Astronomia sintética');
  const rows=(await ctx.admin.query("select revision,value from um.memory_items where profile_id=$1 and question_key='QFP-11'",[profileId])).rows;
  expect(lost).toBe(true);expect(rows).toHaveLength(1);expect(rows[0].revision).toBe(3);expect(rows[0].value).toEqual([{name:'Astronomia sintética',description:'Reconheço nomes; não sei explicar.'}]);
  const receiptState=()=>page.evaluate(async id=>new Promise<string>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,read=db.transaction('operations').objectStore('operations').getAll();read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{const state=read.result.find(o=>o.id===id)?.state;db.close();resolve(state);};};}),lostOperation);
  await expect.poll(receiptState).toBe('confirmed');
  await page.getByRole('button',{name:'Pergunta anterior',exact:true}).click();await page.getByRole('button',{name:'Voltar às perguntas',exact:true}).click();
  // Continue past the saved independent draft without replacing it by omission.
  await expect(otherQuestion).toBeVisible();await page.getByRole('button',{name:'Continuar sem alterar a resposta salva',exact:true}).click();await page.getByRole('button',{name:'Pular esta pergunta e continuar',exact:true}).click();
  const familiarity=page.locator('article[id^="q-QFP-14:"]'),familiarityKey=(await familiarity.getAttribute('id'))!.slice(2);
  await familiarity.getByRole('radio',{name:'Reconheço só o nome',exact:true}).check();await familiarity.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();
  await editRepertoire(page,familiarityKey);await expect(familiarity.getByRole('radio',{name:'Reconheço só o nome',exact:true})).toBeChecked();
  await editRepertoire(page,'QFP-11');await question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'}).fill('Lembro um exemplo, mas ainda não consigo explicar.');await question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();await editRepertoire(page,'QFP-11');
  await expect(question.getByRole('textbox',{name:'O que conhece ou gosta nele (opcional)'})).toHaveValue('Lembro um exemplo, mas ainda não consigo explicar.');await expect(question.getByRole('button',{name:'Confirmar resposta e continuar',exact:true})).toBeEnabled();
  expect((await ctx.admin.query("select revision from um.memory_items where profile_id=$1 and question_key='QFP-11'",[profileId])).rows[0].revision).toBe(4);
  await editRepertoire(page,'QFP-12');await expect(otherQuestion.getByRole('textbox')).toHaveValue('Rascunho sintético independente sobre uma biblioteca.');
  await editRepertoire(page,familiarityKey);await expect(familiarity.getByRole('radio',{name:'Reconheço só o nome',exact:true})).not.toBeChecked();

 }finally{await context.setOffline(false);await ctx.close();}
});
