import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mcpHandler} from '../src/mcp.ts';
import {configurationSchema} from '../src/parameters.ts';
import {guidance} from '../src/guidance.ts';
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
 for(const name of ['project_create','project_update','bundle_publish','authoring_save','parameter_save','course_create','course_draft_save','course_inspect','course_publish','questionnaire_save','preparation_context','discourse_batch','study_code_create','transfer_request'])assert.ok(tools.some((t:any)=>t.name===name),name);
 assert.ok(!tools.some((t:any)=>['form_draft','form_submit','questionnaire_draft','questionnaire_submit','memory_save','preparation_authorize','discourse_save','account_grant_set','transfer_accept','study_session_get'].includes(t.name)));
 assert.ok(tools.some((t:any)=>t.name==='data_epoch_get'));
 assert.ok(tools.some((t:any)=>t.name==='guided_bank'&&t.annotations.readOnlyHint));
 assert.ok(!tools.some((t:any)=>['guided_reference_list','guided_reference_get','guided_answer_save','guided_reference_delete','guided_reference_privacy'].includes(t.name)),'respostas guiadas e controles de privacidade pertencem ao app');
 for(const tool of tools.filter((t:any)=>!t.annotations.readOnlyHint))assert.ok(tool.inputSchema.properties.dataEpochs,tool.name+' must preserve the original write generation');
 assert.match(guidance,/questionnaire_submit, memory_save e\npreparation_authorize são exclusivos do app/);
 assert.match(guidance,/não atualize a geração de um corpo\nantigo/);
});

test('parâmetros conservam nomes Unicode, JSON arbitrário e rejeitam nomes reservados ou inválidos',()=>{
 const configuration=(key:string,value:unknown=true)=>({editorial:{[key]:value},instructional:{}});
 for(const key of ['tom','nível','日本語','𐐀'.repeat(80),'a_1-b'])assert.equal(configurationSchema.safeParse(configuration(key)).success,true,key);
 for(const key of ['', ' ', 'a.b','a/b','💡','a'.repeat(81),'𐐀'.repeat(81),'constructor','prototype'])assert.equal(configurationSchema.safeParse(configuration(key)).success,false,key);
 // Zod discards __proto__ before validating record keys; it must never persist.
 assert.equal(Object.hasOwn(configurationSchema.parse(configuration('__proto__')).editorial,'__proto__'),false);
 const nested=configuration('nível',{lista:[1,null,false,{texto:'útil'}]});
 assert.deepEqual(configurationSchema.parse(nested),nested);
 assert.equal(configurationSchema.safeParse({editorial:{válido:undefined},instructional:{}}).success,false);
 assert.equal(configurationSchema.safeParse(configuration('válido','x'.repeat(16001))).success,false);
});
