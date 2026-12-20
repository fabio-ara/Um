import {test,expect,type Page} from '@playwright/test';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';

test('evento mínimo reaparece em outra sessão, inclusive após uma edição offline',async({browser})=>{
 test.setTimeout(95000);
 const ctx=await localContext({closePool:false});
 const {credentials,identity}=await ctx.accountSession();
 const first=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
 const second=await browser.newContext({viewport:{width:320,height:760},hasTouch:true});
 async function open(page:Page){
  await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.locator('.study-home')).toBeVisible({timeout:12000});
  await page.getByRole('button',{name:'Meu repertório',exact:true}).tap();
  await expect(page.getByRole('button',{name:'Meus registros'})).toBeVisible({timeout:10000});
 }
 try{
  const a=await first.newPage(),b=await second.newPage();await open(a);
  const profileId=(await execute('profile_list',{},identity) as any).items[0].id;
  const records=async()=>(await execute('repertoire_list',{profileId,kind:'evento'},identity) as any).items.map((r:any)=>r.body?.titulo);
  const title='Estação inventada';
  await a.getByLabel('Título',{exact:true}).fill(title);
  await a.getByLabel('O que aconteceu?',{exact:true}).fill('O trem parou no jardim de papel.');
  await a.getByRole('button',{name:'Salvar evento'}).tap();
  await expect.poll(records,{timeout:12000}).toEqual([title]);
  await open(b);
  await b.getByRole('button',{name:'Meus registros'}).tap();
  await expect(b.getByRole('button',{name:/Estação inventada/})).toBeVisible();
  await b.getByRole('button',{name:'Novo evento',exact:true}).first().click();
  await second.setOffline(true);
  const another='Viagem em papel';
  await b.getByLabel('Título',{exact:true}).fill(another);
  await b.getByLabel('O que aconteceu?',{exact:true}).fill('Voltei à estação.');
  await b.getByRole('button',{name:'Salvar evento'}).tap();
  await expect(b.getByText(/guardado neste aparelho|aguardando confirmação/i).first()).toBeVisible();
  expect(await records()).toEqual([title]);
  await second.setOffline(false);
  await expect.poll(async()=>(await records()).sort(),{timeout:20000}).toEqual([title,another]);
 }finally{await first.close();await second.close();await ctx.close();}
});
