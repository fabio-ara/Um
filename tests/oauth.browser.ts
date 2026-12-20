import {proofRoot} from './output.ts';
import {expectCenteredBrand,openStudies} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
const origin=process.env.UM_PROOF_API_ORIGIN||'http://127.0.0.1:4417',resource=origin+'/mcp';
test('consentimento real mantém sessão do aplicativo, conecta MCP e revoga pelo Um',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();let clientId='';
 try{
  const visitor=await ctx.accountSession();
  await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill(visitor.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(visitor.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('button',{name:'Estudar',exact:true})).toBeVisible();await openStudies(page);
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('um-auth-v1')!).user.id);
  const registration=await fetch(origin+'/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Prova de conexão Um',redirect_uris:['https://client.example.test/callback'],token_endpoint_auth_method:'none'})});expect(registration.status).toBe(201);clientId=(await registration.json() as any).client_id;
  const verifier=randomBytes(32).toString('base64url'),params={client_id:clientId,redirect_uri:'https://client.example.test/callback',response_type:'code',code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',state:'synthetic-browser-state',resource,scope:'um.read um.write'};
  const flow=await fetch(origin+'/oauth/authorize?'+new URLSearchParams(params),{redirect:'manual'});expect(flow.status).toBe(302);
  await page.route('https://client.example.test/callback*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Callback sintético</title><p>Callback recebido</p>'}));
  await page.goto(flow.headers.get('location')!);await expect(page.getByRole('heading',{name:'Prova de conexão Um'})).toBeVisible();await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar para autorizar'}).click();await expect(page.getByRole('button',{name:'Autorizar conexão'})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('um-auth-v1')!).user.id)).toBe(before);expect(await page.evaluate(()=>localStorage.getItem('um-consent-transient'))).toBe(null);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await mkdir(`${proofRoot}/web`,{recursive:true});await page.screenshot({path:`${proofRoot}/web/oauth-consent-390.png`});
  await page.getByRole('button',{name:'Autorizar conexão'}).click();await page.waitForURL('https://client.example.test/callback*');const callback=new URL(page.url());expect(callback.searchParams.get('state')).toBe(params.state);
  const tokenResponse=await fetch(origin+'/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,code:callback.searchParams.get('code')!,code_verifier:verifier,redirect_uri:params.redirect_uri,resource})});expect(tokenResponse.status).toBe(200);const token=(await tokenResponse.json() as any).access_token;
  const rpc=async(method:string,params:any)=>{const r=await fetch(resource,{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json',Accept:'application/json, text/event-stream','mcp-protocol-version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});expect(r.status).toBe(200);const text=await r.text();return JSON.parse(r.headers.get('content-type')?.includes('text/event-stream')?text.split('\n').find(l=>l.startsWith('data:'))!.slice(5):text);};
  const initialized=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Um focal HTTP',version:'1'}});expect(initialized.result.serverInfo.name).toBe('Um');
  const listed=await rpc('tools/list',{});expect(listed.result.tools.find((t:any)=>t.name==='source_import')._meta['openai/fileParams']).toEqual(['file']);
  expect(listed.result.tools.find((t:any)=>t.name==='repertoire_apply').inputSchema.properties.changes).toBeTruthy();
  expect(listed.result.tools.some((t:any)=>['form_draft','form_submit','account_grant_set'].includes(t.name))).toBe(false);
  expect(listed.result.tools.some((t:any)=>t.name==='profile_create')).toBe(true);
  const refused=await rpc('tools/call',{name:'repertoire_list',arguments:{profileId:crypto.randomUUID()}});expect(refused.result.isError).toBe(true);expect(refused.result.structuredContent.error.code).toBe('FORBIDDEN');
  const called=await rpc('tools/call',{name:'capabilities',arguments:{}});expect(called.result.structuredContent.data.version).toBe('0.0.1');
  expect(called.result.structuredContent.data.tasks.sort()).toEqual(listed.result.tools.map((t:any)=>t.name).sort());
  // Use a fresh browser session for the consenting user. The visitor's session stays untouched.
  const signed=await page.context().browser()!.newPage({viewport:{width:390,height:844}});
  try{
   await signed.goto(process.env.UM_PROOF_APP_ORIGIN||'http://127.0.0.1:4419');
   await signed.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);
   await signed.getByLabel('Senha',{exact:true}).fill(account.credentials.password);
   await signed.locator('[data-action=signin]').click();
   await expect(signed.locator('#studies')).toHaveAttribute('aria-busy','false');
   await signed.locator('[data-action=account]').click();
   const app=signed.locator('.access-card');
   const expand=()=>app.locator('summary').click();
   const access=app.getByLabel('Acesso ao repertório');
   const save=app.locator('[data-action=access-save]');
   const dialog=signed.getByRole('dialog');
   const click=(name:string)=>dialog.locator('[data-confirm='+name+']').click();
   await expect(app).toHaveCount(1);
   await expand();
   await access.selectOption('write');await save.click();
   await expect(app.locator('summary')).toContainText('Leitura e edição até');
   for(const width of [320,390,1280]){
    await signed.setViewportSize({width,height:860});
    await expectCenteredBrand(signed);
    await signed.screenshot({path:proofRoot+'/web/autorizacoes-'+width+'.png'});
   }
   await expand();
   await signed.setViewportSize({width:320,height:480});
   await access.selectOption('source');
   await expect(app.locator('.source-picker')).toContainText('Nenhum relato salvo');
   await expect(save).toBeDisabled();
   await access.selectOption('read');await save.click();
   await expect(app.locator('summary')).toContainText('Somente leitura até');
   await expand();
   await access.selectOption('revoke');await save.click();
   await click('cancel');await expect(app.locator('summary')).toContainText('Somente leitura até');
   await save.click();await click('remove');
   await expect(app.locator('summary')).toContainText('Sem acesso ao repertório');
   await signed.reload();await signed.locator('[data-action=account]').click();
   await expect(app.locator('summary')).toContainText('Sem acesso ao repertório');
   await expand();await expect(save).toBeDisabled();
   const disconnect=app.locator('[data-action=access-disconnect]');
   await disconnect.click();await click('cancel');await expect(disconnect).toBeVisible();
   expect((await rpc('tools/call',{name:'capabilities',arguments:{}})).result.structuredContent.ok).toBe(true);
   await disconnect.click();await click('remove');
   await expect(signed.locator('#grants')).toContainText('Nenhum aplicativo conectado.');
  }finally{await signed.close();}
  const denied=await fetch(resource,{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list'})});expect(denied.status).toBe(401);
 }finally{await page.close();if(clientId)await ctx.admin.query('delete from um.oauth_clients where id=$1',[clientId]);await ctx.close();}
});

test('pedido vencido encerra a conexão antes da senha, na aprovação e ao reabrir o link',async({page})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 const redirect='https://client.example.test/'+('x'.repeat(130));
 const clientName='Conexão '+('A'.repeat(105));
 let clientId='',logins=0;
 page.on('request',r=>{if(r.url().includes('/token?grant_type=password'))logins++;});
 async function open(){
  const params={client_id:clientId,redirect_uri:redirect,response_type:'code',
   code_challenge:createHash('sha256').update(randomBytes(32)).digest('base64url'),
   code_challenge_method:'S256',state:randomBytes(24).toString('base64url'),resource,scope:'um.read'};
  const result=await fetch(origin+'/oauth/authorize?'+new URLSearchParams(params),{redirect:'manual'});
  expect(result.status).toBe(302);
  await page.goto(result.headers.get('location')!);
  await expect(page.getByRole('heading',{name:clientName})).toBeVisible();
  await expect(page.getByText(/somente ler seus dados/)).toBeVisible();
 }
 async function expire(){
  const result=await ctx.admin.query("update um.oauth_requests set expires_at=now()-interval '1 second' where client_id=$1 and expires_at>now()",[clientId]);
  expect(result.rowCount).toBe(1);
 }
 async function ended(){
  await expect(page.getByRole('heading',{name:'Solicitação encerrada'})).toBeVisible();
  await expectCenteredBrand(page);
  await expect(page.locator('input,button[data-action^="consent-"]')).toHaveCount(0);
 }
 async function login(){
  await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);
  await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);
  await page.getByLabel('Senha',{exact:true}).press('Enter');
 }
 try{
  const reg=await fetch(origin+'/oauth/register',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({client_name:clientName,redirect_uris:[redirect],token_endpoint_auth_method:'none'})});
  expect(reg.status).toBe(201);clientId=(await reg.json() as any).client_id;
  await open();
  await page.locator('.consent-client summary').click();
  await expect(page.getByText(redirect,{exact:true})).toBeVisible();
  for(const [width,height] of [[320,480],[568,320],[390,844],[1024,720]]){
   await page.setViewportSize({width,height});
   await expectCenteredBrand(page);
   const fits=await page.locator('.shell').evaluate(shell=>{
    const rect=shell.getBoundingClientRect();
    return shell.scrollWidth<=shell.clientWidth&&Array.from(shell.querySelectorAll('button,input,summary,details,h2')).every(el=>{
     const box=el.getBoundingClientRect();
     return box.left>=rect.left+shell.clientLeft-.5&&box.right<=rect.left+shell.clientLeft+shell.clientWidth+.5&&el.scrollWidth<=el.clientWidth+1&&
      (!el.matches('button,input,summary')||box.height>=44);
    });
   });
   expect(fits,'Largura '+width).toBe(true);
  }
  await expire();await login();await ended();
  expect(logins).toBe(0);
  await page.reload();await ended();
  await open();await login();
  await expect(page.getByRole('button',{name:'Autorizar conexão'})).toBeVisible();
  await expectCenteredBrand(page);
  expect(logins).toBe(1);
  await expire();await page.getByRole('button',{name:'Autorizar conexão'}).click();await ended();
  expect((await ctx.admin.query('select 1 from um.oauth_grants where client_id=$1',[clientId])).rowCount).toBe(0);
 }finally{
  await page.close();
  if(clientId)await ctx.admin.query('delete from um.oauth_clients where id=$1',[clientId]);
  await ctx.close();
 }
});
