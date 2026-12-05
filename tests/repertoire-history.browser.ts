import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {openStudies,repertoireHistory} from './navigation-helpers.ts';

test('UX-11: duzentos registros ficam consultáveis sem invadir a pergunta corrente',async({page})=>{
 test.setTimeout(120000);
 const ctx=await localContext({closePool:false}),owner=await ctx.account();
 const call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Histórico sintético extenso'}})).result.profileId;
  const code=(await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true})).code;
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Seu repertório e privacidade',exact:true}).click();
  const visibleActions=()=>page.locator('.repertoire-view button:visible').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')||e.textContent));
  await expect(page.locator('#q-QFP-00')).toBeVisible();const before=await visibleActions();
  // Local fixture of retained records; this is not a public student submission.
  await ctx.admin.query(`insert into um.memory_items(profile_id,question_key,kind,semantic_state,value,private_only,provenance)
   select $1,'historico-sintetico-'||i,'context','answered',to_jsonb('Registro sintético conservado '||i),true,'{"origin":"synthetic_fixture"}'::jsonb
   from generate_series(0,199) i`,[profileId]);
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Seu repertório e privacidade',exact:true}).click();
  await expect(page.locator('#q-QFP-00')).toBeVisible();expect(await visibleActions()).toEqual(before);
  await expect(page.locator('.repertoire-view article')).toHaveCount(1);
  await expect(page.getByText('Registro sintético conservado 199',{exact:true})).toHaveCount(0);
  expect(await page.locator('.repertoire-view').ariaSnapshot()).not.toContain('Registro sintético conservado');
  await repertoireHistory(page);await page.getByLabel('Buscar em meus registros',{exact:true}).fill('Registro sintético conservado 199');
  await expect(page.getByText('Registro sintético conservado 199',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar às perguntas',exact:true}).click();await expect(page.locator('#q-QFP-00')).toBeVisible();
 }finally{await ctx.close();}
});
