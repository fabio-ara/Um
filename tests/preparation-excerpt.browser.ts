import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
test.setTimeout(120000);
test('trecho escolhido, prévia exata, autorização por curso e revogação',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(n:any,a:any)=>execute(n,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Exemplos sintéticos'}})).result.profileId;
 try{
  await call('story_save',{profileId,operationId:uuid(),storyId:uuid(),expectedEpoch:0,expectedRevision:0,body:'Eu trocava figurinhas com a vizinha no pátio',links:[]});
  const prep=(await call('preparation_request',{profileId,operationId:uuid(),title:'Números distintos',objective:{purpose:'contest',contest:'Ensaio',role:'Estudo',discipline:'SQL',noticeUrl:'',goal:'Distinguir valores e registros'}})).result.preparationId;
  await page.addInitScript(session=>localStorage.setItem('um-auth-v1',JSON.stringify(session)),account.session);await page.goto('/');
  await page.getByRole('button',{name:'Abrir preparação e respostas',exact:true}).click();await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();
  await page.getByRole('button',{name:'Escolher ou adaptar um trecho',exact:true}).click();await page.getByRole('button',{name:'Escolher respostas',exact:true}).click();
  await page.getByRole('checkbox',{name:'O que aconteceu?',exact:true}).check();await expect(page.getByLabel('Texto que chegará ao autor',{exact:true})).toHaveValue('');await page.getByLabel('Texto que chegará ao autor',{exact:true}).fill('Eu trocava figurinhas');
  await page.getByRole('button',{name:'Guardar versão',exact:true}).click();await expect(page.getByRole('button',{name:'Ver texto que chegará ao autor',exact:true})).toBeVisible();
  expect((await call('preparation_get',{preparationId:prep})).preparation.author_allowed).toBe(false);
  await page.getByRole('checkbox',{name:'Permitir que este autor prepare o estudo',exact:true}).check();
  await page.getByRole('button',{name:'Ver texto que chegará ao autor',exact:true}).click();
  await expect(page.locator('.authorization-preview')).toContainText('Eu trocava figurinhas');await expect(page.locator('.authorization-preview')).not.toContainText('vizinha');await expect(page.locator('.authorization-preview')).not.toContainText('pátio');
  await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.locator('.preparation-status')).toContainText('Autorização salva');
  const context=await execute('preparation_context',{preparationId:prep},account.identity,'mcp') as any;expect(context.items.map((i:any)=>i.value)).toEqual(['Eu trocava figurinhas']);
  await page.getByRole('button',{name:'Retirar autorização',exact:true}).click();await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.locator('.preparation-status')).toContainText('Autorização salva');
  await expect(execute('preparation_context',{preparationId:prep},account.identity,'mcp')).rejects.toThrow();
 }finally{await ctx.close();}
});
