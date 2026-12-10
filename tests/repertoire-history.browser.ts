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
  await expect(page.locator('.study-areas')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();
  const visibleActions=()=>page.locator('.concrete-repertoire button:visible').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')||e.textContent));
  await expect(page.locator('.guided-themes')).toBeVisible();const before=await visibleActions();
  // Local fixture of retained records; this is not a public student submission.
  await ctx.admin.query(`insert into um.memory_items(profile_id,question_key,kind,semantic_state,value,private_only,provenance)
   select $1,case when i=199 then 'QFP-12' else 'historico-sintetico-'||i end,'context','answered',to_jsonb('Registro sintético conservado '||i),true,'{"origin":"synthetic_fixture"}'::jsonb
   from generate_series(0,199) i`,[profileId]);
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Recuperar rascunhos anteriores',exact:true}).click();
  await expect(page.locator('.guided-themes')).toBeVisible();expect(await visibleActions()).toEqual(before);
  await expect(page.locator('.repertoire-view article')).toHaveCount(0);
  await expect(page.getByText('Registro sintético conservado 199',{exact:true})).toHaveCount(0);
  expect(await page.locator('.concrete-repertoire').ariaSnapshot()).not.toContain('Registro sintético conservado');
  await repertoireHistory(page);await page.getByLabel('Buscar em meus registros',{exact:true}).fill('Registro sintético conservado 199');
  await expect(page.getByText('Registro sintético conservado 199',{exact:true})).toBeVisible();
  const remove=page.getByRole('button',{name:'Excluir este registro e seus derivados',exact:true});await remove.click();
  await expect(page.getByRole('dialog',{name:'Confirmar exclusão'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Cancelar',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(remove).toBeFocused();
  expect((await ctx.admin.query("select semantic_state from um.memory_items where profile_id=$1 and question_key='QFP-12'",[profileId])).rows[0].semantic_state).toBe('answered');
  await remove.click();await page.getByRole('button',{name:'Excluir definitivamente',exact:true}).click();
  await expect.poll(async()=>(await ctx.admin.query("select semantic_state from um.memory_items where profile_id=$1 and question_key='QFP-12'",[profileId])).rows[0].semantic_state).toBe('deleted');
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.locator('.guided-themes')).toBeVisible();
  await expect(page.locator('.repertoire-view h1')).toBeFocused();
 }finally{await ctx.close();}
});
