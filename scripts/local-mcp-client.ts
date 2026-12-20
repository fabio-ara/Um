// Real HTTP/OAuth client for isolated local evidence. Never connects to production.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
const origin='http://127.0.0.1:4417',resource=origin+'/mcp',redirect='https://um-local-proof.example.test/callback';
export async function connectLocalMcp(session:{access_token:string;refresh_token:string},clientId?:string){
 assert.equal(process.env.APP_MODE,'local');
 async function json(path:string,body?:any,bearer?:string,form=false){
  const response=await fetch(origin+path,{method:body?'POST':'GET',redirect:'manual',headers:{...(body?{'content-type':form?'application/x-www-form-urlencoded':'application/json'}:{}),...(bearer?{authorization:'Bearer '+bearer}:{})},body:body?(form?new URLSearchParams(body).toString():JSON.stringify(body)):undefined});
  assert.ok([200,201,302].includes(response.status),`OAuth local ${path.split('?')[0]}: ${response.status}`);return response;
 }
 if(!clientId)clientId=(await (await json('/oauth/register',{client_name:'Um · prova local',redirect_uris:[redirect],token_endpoint_auth_method:'none'})).json() as any).client_id;
 const verifier=randomBytes(32).toString('base64url'),state=randomBytes(24).toString('base64url');
 const auth=await json('/oauth/authorize?'+new URLSearchParams({client_id:clientId!,redirect_uri:redirect,response_type:'code',code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',state,resource,scope:'um.write'}));
 const request=new URLSearchParams(new URL(auth.headers.get('location')!).hash.slice(1)).get('authorize')!;
 const accepted=await (await json('/oauth/consent',{request,decision:'allow',refresh_token:session.refresh_token},session.access_token)).json() as any;
 const callback=new URL(accepted.redirectUri);assert.equal(callback.searchParams.get('state'),state);
 const tokens=await (await json('/oauth/token',{grant_type:'authorization_code',client_id:clientId,code:callback.searchParams.get('code'),code_verifier:verifier,redirect_uri:redirect,resource},undefined,true)).json() as any;
 let sequence=0;const calls:{name:string;ok:boolean;code?:string}[]=[];
 async function rpc(method:string,params:any){
  const response=await fetch(resource,{method:'POST',headers:{authorization:'Bearer '+tokens.access_token,'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id:++sequence,method,params})});
  assert.equal(response.status,200,`MCP ${method}: ${response.status}`);const raw=await response.text();
  const message=JSON.parse(response.headers.get('content-type')?.includes('text/event-stream')?raw.split('\n').find(l=>l.startsWith('data:'))!.slice(5):raw);
  assert.equal(message.error,undefined,`MCP ${method}: erro de protocolo`);return message.result;
 }
 const initialized=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Um-local-evidence',version:'0.0.1'}});
 assert.equal(initialized.serverInfo.name,'Um');assert.equal(initialized.serverInfo.version,'0.0.1');
 const notification=await fetch(resource,{method:'POST',headers:{authorization:'Bearer '+tokens.access_token,'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':initialized.protocolVersion},redirect:'error',body:JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized',params:{}})});
 assert.ok(notification.ok,'O MCP recusou a notificação de inicialização.');
 await notification.text();
 const catalog=await rpc('tools/list',{});
 const proof={clientId,endpoint:resource,transport:'HTTP com OAuth/PKCE; cliente local, não Chat/Work',protocolVersion:initialized.protocolVersion,serverInfo:initialized.serverInfo,catalogSha256:createHash('sha256').update(JSON.stringify(catalog)).digest('hex'),tools:catalog.tools,calls};
 async function call(name:string,args:any={}){const result=await rpc('tools/call',{name,arguments:args}),out=result.structuredContent;assert.ok(out,'Resposta MCP estruturada obrigatória.');calls.push({name,ok:out.ok,...(out.error?.code?{code:out.error.code}:{})});if(!out.ok)throw Object.assign(Error(out.error.message),{code:out.error.code});return out.data;}
 return {call,proof};
}
