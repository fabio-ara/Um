import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mcpHandler} from '../src/mcp.ts';
import {guidance} from '../src/guidance.ts';
import {descriptions} from '../src/service.ts';
import {readFileSync} from 'node:fs';

test('a identidade MCP corresponde à versão do aplicativo',async()=>{
 const response=await mcpHandler.fetch(new Request('http://127.0.0.1:4417/mcp',{
  method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Identity regression',version:'1'}}}),
 }),{authInfo:{token:'',clientId:'catalog-test',scopes:['um.read'],identity:{id:'00000000-0000-4000-8000-000000000001',permission:'read'}} as any});
 assert.equal(response.status,200);const raw=await response.text();
 const message=JSON.parse(response.headers.get('content-type')?.includes('text/event-stream')?raw.split('\n').find(l=>l.startsWith('data:'))!.slice(5):raw);
 assert.equal(message.result.serverInfo.version,JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version);
});

test('o catálogo MCP não exporta padrões dependentes de flags Unicode ausentes no JSON Schema',async()=>{
 const response=await mcpHandler.fetch(new Request('http://127.0.0.1:4417/mcp',{
  method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','mcp-protocol-version':'2025-11-25'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}}),
 }),{authInfo:{token:'',clientId:'catalog-test',scopes:['um.read'],identity:{id:'00000000-0000-4000-8000-000000000001',permission:'read'}} as any});
 assert.equal(response.status,200);
 const raw=await response.text();
 const message=JSON.parse(response.headers.get('content-type')?.includes('text/event-stream')?raw.split('\n').find(l=>l.startsWith('data:'))!.slice(5):raw);
 const tools=message.result.tools;
 function visit(value:any,path:string){
  if(!value||typeof value!=='object')return;
  if(typeof value.pattern==='string')assert.doesNotMatch(value.pattern,/\\[pP]\{/u,path);
  for(const [key,child] of Object.entries(value))visit(child,`${path}/${key}`);
 }
 for(const tool of tools)visit(tool.inputSchema,tool.name);
 for(const name of ['repertoire_preview','repertoire_apply','repertoire_get','repertoire_search','repertoire_read','repertoire_history','repertoire_undo','course_create','course_draft_save','course_inspect','course_publish','questionnaire_save','preparation_context','discourse_batch','study_code_create','transfer_request'])assert.ok(tools.some((t:any)=>t.name===name),name);
 assert.ok(!tools.some((t:any)=>['form_draft','form_submit','questionnaire_draft','questionnaire_submit','memory_save','preparation_authorize','discourse_save','account_grant_set','transfer_accept','study_session_get'].includes(t.name)));
 assert.ok(tools.some((t:any)=>t.name==='data_epoch_get'));
 assert.ok(!tools.some((t:any)=>['authoring_save','bundle_publish','natural_bank','guided_bank','repertoire_grant','repertoire_confirm'].includes(t.name)));
 assert.doesNotMatch(descriptions.profile_edit,/legado/i);
 assert.doesNotMatch(JSON.stringify(tools),/legacy_unknown|holder_chat/i);
 for(const tool of tools.filter((t:any)=>!t.annotations.readOnlyHint))assert.ok(tool.inputSchema.properties.dataEpochs,tool.name+' must preserve the original write generation');
 assert.match(guidance,/mesmo operationId e dataEpochs/);
});
