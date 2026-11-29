import {openStudies} from './navigation-helpers.ts';
import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {SignJWT,importJWK} from 'jose';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {personalStudyFixture} from './personal-study-fixture.ts';

// Build-independent acceptance. The source-level SDK event tests remain intact
// in first-access.browser.ts. These cases exercise actual links and persisted
// browser data without requiring Vite's /src module endpoints.
async function record(page:Page,accountId:string,write=false){
 return page.evaluate(({accountId,write})=>new Promise<any>((resolve,reject)=>{
  const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onupgradeneeded=()=>reject(Error('O app ainda não abriu o banco offline.'));
  request.onsuccess=()=>{const db=request.result,tx=db.transaction('records',write?'readwrite':'readonly'),store=tx.objectStore('records'),key=`a/${encodeURIComponent(accountId)}/p/account/r/recovery-preservation`;
   let result:any;const query=write?store.put({key,id:'recovery-preservation',value:{note:'Nota local ainda não sincronizada'}}):store.get(key);query.onsuccess=()=>{result=query.result;};tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};};
 }),{accountId,write});
}

test('build: recuperação por dois links reais preserva registro local e permite nova senha',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 try{
  await personalStudyFixture(account.identity);
  const jwk=JSON.parse(process.env.LOCAL_JWT_KEYS!)[0],key=await importJWK({...jwk,key_ops:['sign']},jwk.alg),admin=await new SignJWT({role:'service_role'}).setProtectedHeader({alg:jwk.alg,kid:jwk.kid}).setIssuer('http://127.0.0.1:4417/auth/v1').setAudience('authenticated').setIssuedAt().setExpirationTime('5m').sign(key);
  const link=async()=>{const r=await fetch('http://127.0.0.1:4418/admin/generate_link?'+new URLSearchParams({redirect_to:'http://127.0.0.1:4419/?recovery=1'}),{method:'POST',headers:{authorization:'Bearer '+admin,'content-type':'application/json'},body:JSON.stringify({type:'recovery',email:account.credentials.email})});expect(r.status).toBe(200);return (await r.json() as any).action_link;};
  await page.goto(await link());await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toBeVisible();const password=uuid()+'-Aa1';await page.getByLabel('Nova senha',{exact:true}).fill(password);await page.getByLabel('Confirmar nova senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toHaveCount(0);
  await openStudies(page);await expect(page.locator('.study-card')).not.toHaveCount(0);await record(page,account.identity.id,true);
  await page.goto(await link());await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toBeVisible();expect((await record(page,account.identity.id)).value).toEqual({note:'Nota local ainda não sincronizada'});
  const login=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:account.credentials.email,password})});expect(login.status).toBe(200);
  await mkdir('.local/proofs/v3/built-account',{recursive:true});await page.screenshot({path:'.local/proofs/v3/built-account/recovery.png'});await writeFile('.local/proofs/v3/built-account/recovery.json',JSON.stringify({at:new Date().toISOString(),realAuthLinks:2,localRecordPreserved:true,newPasswordLogin:200,sourceModuleImports:0}));
 }finally{await ctx.close();}
});

test('build: envio pendente conserva uma operação no IndexedDB após recarregar e recupera o recibo',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 try{
  const f=await personalStudyFixture(account.identity);await page.goto('/#form='+f.formId);await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByLabel('Exemplos concretos',{exact:true})).toBeChecked();await page.getByLabel('Comparações',{exact:true}).check();
  await page.route('**/api/form_submit',route=>route.abort('failed'));await page.getByRole('button',{name:'Enviar respostas',exact:true}).click();await expect(page.locator('.statusline')).toContainText('Envio pendente');await expect(page.getByLabel('Comparações',{exact:true})).toBeDisabled();await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await page.reload();await expect(page.getByRole('button',{name:'Conferir envio pendente',exact:true})).toBeVisible();await expect(page.getByLabel('Comparações',{exact:true})).toBeDisabled();
  const queued=await page.evaluate(({accountId,profileId})=>new Promise<number>((resolve,reject)=>{const request=indexedDB.open('um-offline-v1');request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('operations'),q=tx.objectStore('operations').getAll();q.onsuccess=()=>{resolve(q.result.filter((x:any)=>x.accountId===accountId&&x.profileId===profileId&&x.task==='form_submit').length);db.close();};q.onerror=()=>reject(q.error);};}),{accountId:account.identity.id,profileId:f.profileId});expect(queued).toBe(1);expect((await f.call('submission_list',{projectId:f.projectId,profileId:f.profileId})).items).toHaveLength(1);
  await page.unroute('**/api/form_submit');await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await expect(page.locator('.statusline')).toContainText('Respostas enviadas');const sent=(await f.call('submission_list',{projectId:f.projectId,profileId:f.profileId})).items;expect(sent).toHaveLength(2);expect(sent[0].answers.support).toBe('Comparações');await mkdir('.local/proofs/v3/built-account',{recursive:true});await writeFile('.local/proofs/v3/built-account/pending.json',JSON.stringify({at:new Date().toISOString(),queuedAfterReload:queued,submissionsBefore:1,submissionsAfter:2,sourceModuleImports:0}));
 }finally{await ctx.close();}
});
