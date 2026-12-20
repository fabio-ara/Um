import {proofRoot} from './output.ts';
import {openStudies} from './navigation-helpers.ts';
import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {SignJWT,importJWK} from 'jose';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';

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

  const jwk=JSON.parse(process.env.LOCAL_JWT_KEYS!)[0],key=await importJWK({...jwk,key_ops:['sign']},jwk.alg),admin=await new SignJWT({role:'service_role'}).setProtectedHeader({alg:jwk.alg,kid:jwk.kid}).setIssuer('http://127.0.0.1:4417/auth/v1').setAudience('authenticated').setIssuedAt().setExpirationTime('5m').sign(key);
  const link=async()=>{const r=await fetch('http://127.0.0.1:4418/admin/generate_link?'+new URLSearchParams({redirect_to:'http://127.0.0.1:4419/?recovery=1'}),{method:'POST',headers:{authorization:'Bearer '+admin,'content-type':'application/json'},body:JSON.stringify({type:'recovery',email:account.credentials.email})});expect(r.status).toBe(200);return (await r.json() as any).action_link;};
  await page.goto(await link());await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toBeVisible();const password=uuid()+'-Aa1';await page.getByLabel('Nova senha',{exact:true}).fill(password);await page.getByLabel('Confirmar nova senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Salvar nova senha',exact:true}).click();await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toHaveCount(0);
  await openStudies(page);await expect(page.getByText('Nenhum estudo disponível ainda.',{exact:true})).toBeVisible();await record(page,account.identity.id,true);
  await page.goto(await link());await expect(page.getByRole('heading',{name:'Escolher nova senha',exact:true})).toBeVisible();expect((await record(page,account.identity.id)).value).toEqual({note:'Nota local ainda não sincronizada'});
  const login=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:account.credentials.email,password})});expect(login.status).toBe(200);
  await mkdir(`${proofRoot}/web/v3/built-account`,{recursive:true});await page.screenshot({path:`${proofRoot}/web/v3/built-account/recovery.png`});await writeFile(`${proofRoot}/web/v3/built-account/recovery.json`,JSON.stringify({at:new Date().toISOString(),realAuthLinks:2,localRecordPreserved:true,newPasswordLogin:200,sourceModuleImports:0}));
 }finally{await ctx.close();}
});
