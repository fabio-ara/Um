import {expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
export async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética — percurso legível'}})).result.profileId;
 const access=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const login=async(p=page)=>{await p.goto('/');await p.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await p.getByLabel('Código de acesso',{exact:true}).fill(access.code);await p.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(p.locator('.study-areas')).toBeVisible();};
 const open=async(p=page)=>{await p.getByRole('button',{name:'Conta',exact:true}).click();await p.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(p.locator('.natural-reading')).toBeVisible();};
 await login();await open();return {ctx,profileId,call,epoch,open,login};
}
export async function save(page:Page){await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.locator('[data-concrete-error]')).toBeEmpty();}
export async function add(page:Page,labels:string[]){for(const label of labels){await page.getByRole('button',{name:'Adicionar',exact:true}).click();await page.locator('[data-row]').fill(label);await save(page);}}
export async function edit(page:Page){await page.getByRole('button',{name:'Editar',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');}
export async function more(page:Page,label:string){await page.getByText('Mais opções',{exact:true}).click();await page.getByRole('button',{name:label,exact:true}).click();}
export async function list(page:Page){await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');}
export async function themes(page:Page){await list(page);await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();}
