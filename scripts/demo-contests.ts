// Local synthetic accounts, real syllabus, ordinary MCP protocol. Never deploys.
import {randomUUID as uuid} from 'node:crypto';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {localContext} from '../tests/local-context.ts';
import {authenticate} from '../src/auth.ts';
import {pool} from '../src/db.ts';
import {mcpHandler} from '../src/mcp.ts';
import {logicLessons,logicRequirements,programmerOrder,programmerChanges,sqlLessons,noticeUrl,correctionUrl,type Lesson} from '../fixtures/contest-lessons.ts';
const path='.local/contest-demo.json',stage=process.argv[2]||'prepare';
assert.equal(process.env.APP_MODE,'local');await mkdir('.local/proofs/contest',{recursive:true});
let actor:any,serial=0,log:any[]=[];
async function call(name:string,args:any={}){
 const response=await mcpHandler.fetch(new Request('http://127.0.0.1:4417/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','mcp-protocol-version':'2025-11-25'},body:JSON.stringify({jsonrpc:'2.0',id:++serial,method:'tools/call',params:{name,arguments:args}})}),{authInfo:{token:'',clientId:'local-contest-proof',scopes:['um.read','um.write'],identity:actor}} as any);
 assert.equal(response.status,200);const raw=await response.text(),message=JSON.parse(response.headers.get('content-type')?.includes('text/event-stream')?raw.split('\n').find(l=>l.startsWith('data:'))!.slice(5):raw);
 const out=message.result.structuredContent;log.push({name,ok:out.ok,code:out.error?.code});if(!out.ok)throw Error(JSON.stringify(out.error));return out.data;
}
const meta=(title:string,provenance:string,nature='original')=>({title,language:'pt',nature,extent:'full',authors:[],rights:{status:'permission',statement:'Material original sintético para demonstração local do Um.',evidence:'Autoria do assistente nesta execução; exemplos próprios, não questões oficiais.',offlineAllowed:true},provenance});
let state:any;
try{
 if(stage==='prepare'){
  try{await access(path);throw Error('Demonstração existente: use read, correct ou publish.');}catch(e){if((e as any).code!=='ENOENT')throw e;}
  const ctx=await localContext(),account=await ctx.accountSession();actor=account.identity;
  state={kind:'local-synthetic-contest-demonstration',createdAt:new Date().toISOString(),credentials:account.credentials,profiles:[],courses:[]};await ctx.admin.end();
  const fields=[{name:'Lia · perfil sintético',education:'Ensino médio; retorno aos estudos após dez anos',repertoire:'Agenda de oficinas, planilhas simples, compras e trajetos',time:'20 minutos por dia',diagnosis:'Distingue maior e menor; confunde porcentagens sucessivas; sem lógica formal'}, {name:'Rui · perfil sintético',education:'Graduação em Sistemas de Informação',repertoire:'Dois anos de programação JavaScript; testes de software e consultas SQL',time:'45 minutos por dia',diagnosis:'Conhece operadores booleanos; confunde condicional material com execução de if; precisa revisar orientação espacial'}];
  for(const f of fields){state.profiles.push((await call('profile_create',{operationId:uuid(),self:true,fields:f})).result.profileId);}
  const syllabus=(await call('source_import',{operationId:uuid(),format:'text',text:`CETESB 01/2026 — Anexo III, p.40. Transcrição de tópicos para conferência: ${logicRequirements.join(' ')}\n\nSistemas, p.58–59: Bancos de Dados; SQL ANSI/ISO. A sequência SQL da demonstração cobre somente consulta básica, não todo esse conteúdo.\n\nEdital: ${noticeUrl}\nRetificação 03/2026: ${correctionUrl}. Conferida em 27/11/2026: altera o cronograma de isenção (Anexo VII), não a ementa.`,metadata:{...meta('CETESB 01/2026 · registro de conferência do edital',noticeUrl+'; '+correctionUrl,'commentary'),extent:'reference'}})).result.sourceId;
  for(let index=0;index<3;index++){
   const sql=index===2,profileId=state.profiles[index===1?1:0];
   const lessons:Lesson[]=sql?sqlLessons:index===1?programmerOrder.map(k=>{const l=logicLessons.find(x=>x.key===k)!;return {...l,text:programmerChanges[k]??l.text};}):logicLessons;
   assert.equal(new Set(lessons.map(l=>l.key)).size,lessons.length);
   const notes=lessons.map(l=>`${l.key}\n${l.title}\n${l.text||'Atividade de recuperação, sem explicação prévia.'}${l.table?'\n'+JSON.stringify(l.table):''}${l.math?'\n'+l.math.expression:''}${l.question?'\n'+l.question.options.map(o=>o[1]+': '+o[2]).join('\n'):''}`).join('\n\n');
   const references=sql?'https://www.postgresql.org/docs/19/tutorial-select.html ; https://www.postgresql.org/docs/19/functions-comparison.html':'https://openstax.org/books/contemporary-mathematics/pages/2-5-equivalent-statements ; https://openstax.org/books/contemporary-mathematics/pages/2-7-logical-arguments';
   const sourceId=(await call('source_import',{operationId:uuid(),format:'text',text:notes+'\n\nReferências de conferência conceitual: '+references,metadata:meta(sql?'Notas originais · consultas SQL':`Notas originais · raciocínio lógico · ${index===0?'agenda e cotidiano':'programação'}`,references)})).result.sourceId;
   const sourceBlocks:any[]=[];for(let offset=0;;offset+=100){const page=await call('source_get',{sourceId,offset,limit:100});sourceBlocks.push(...page.blocks);if(page.blocks.length<100)break;}
   const courseId=(await call('course_create',{operationId:uuid(),profileId,title:sql?'Banco de Dados · sequência de consultas SQL':'Raciocínio Lógico',metadata:{contest:'CETESB 2026',role:'Analista de Tecnologia da Informação — Sistemas',discipline:sql?'Bancos de Dados':'Raciocínio Lógico',notice:'Edital 01/2026',noticeVersion:'01/2026 + retificação 03/2026, conferidas em 27/11/2026',board:'FCC',sourceIds:[syllabus,sourceId]}})).result.courseId;
   const topicNames=[...new Set(lessons.map(l=>l.topic))],topics=topicNames.map(title=>({id:uuid(),title,screenIds:[] as string[]}));
   const screens=lessons.map(l=>{const topic=topics.find(t=>t.title===l.topic)!,id=uuid(),knowledgeId=uuid();topic.screenIds.push(id);const block=sourceBlocks.find(b=>b.text.startsWith(l.key));assert.ok(block,l.key);const anchor={sourceId,sourceRevision:1,elementId:block.id,start:0,end:l.key.length,exact:l.key,prefix:'',suffix:''};const blocks:any[]=[];if(l.text)blocks.push({type:'text',text:l.text});if(l.table)blocks.push({type:'table',...l.table});if(l.math)blocks.push({type:'math',...l.math});if(l.key==='sql-table')blocks.push({type:'code',language:'SQL',code:'SELECT nome, instituicao\nFROM cursos;'});return {id,topicId:topic.id,title:l.title,learningRevision:1,blocks,knowledgeIds:[knowledgeId],references:[anchor],...(l.question?{activity:{id:uuid(),revision:1,knowledgeId,kind:l.question.kind,prompt:l.question.prompt,options:l.question.options.map(([id,text,feedback])=>({id,text,feedback})),correctOptionId:l.question.answer}}:{})};});
   const plan={topics,requirements:(sql?['Sequência demonstrativa parcial: consultas SELECT/FROM/WHERE/ORDER BY; não substitui o curso integral de Bancos de Dados.']:logicRequirements).map((description,i)=>({id:uuid(),description,screenIds:lessons.flatMap((l,j)=>l.requirements.includes(i)?[screens[j].id]:[])})),prerequisites:[{description:index===1?'Operadores booleanos e programação; diferenciar semântica lógica de execução.':'Leitura de enunciados e operações aritméticas básicas retomadas no percurso.',evidence:fields[index===1?1:0].repertoire+'; diagnóstico sintético declarado.'}]};
   const correct=structuredClone(screens);if(index===0){const wrong=screens.find((_,i)=>lessons[i].key==='percentage')!;wrong.activity!.correctOptionId='a';wrong.blocks[0].text+='\n\nO valor final é 200 porque os percentuais se anulam.';}
   const draftId=(await call('course_draft_create',{operationId:uuid(),courseId,expectedPublishedRevision:0,nextStep:'Escrever o percurso e relacionar cobertura.'})).result.draftId;
   let revision=1;for(let offset=0;offset<screens.length;offset+=10){await call('course_draft_save',{operationId:uuid(),draftId,expectedRevision:revision,plan,screens:screens.slice(offset,offset+10),nextStep:offset+10<screens.length?'Continuar pelo próximo lote.':'Concluir e reler todas as telas.'});revision++;await call('course_draft_get',{draftId});}
   await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:revision});
   state.courses.push({courseId,profileId,draftId,revision,keys:lessons.map(l=>l.key),correct,plan,index});
  }
 }else{
  state=JSON.parse(await readFile(path,'utf8'));assert.equal(state.kind,'local-synthetic-contest-demonstration');const response=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state.credentials)});assert.ok(response.ok);actor=await authenticate('Bearer '+(await response.json() as any).access_token);
 }
 if(stage==='read'){
  for(const c of state.courses){const items:any[]=[];for(let offset=0;;offset+=10){const r=await call('course_review_read',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,offset,limit:10});items.push(...r.items);if(r.items.length<10)break;}await writeFile(`.local/proofs/contest/read-${c.index}.json`,JSON.stringify({courseId:c.courseId,revision:c.revision,plan:c.plan,items},null,2));}
 }
 if(stage==='correct'){
  const c=state.courses[0],review=JSON.parse(await readFile('.local/proofs/contest/inspection-blocked.json','utf8'));await call('course_inspect',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,report:review});
  await assert.rejects(call('course_publish',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision}),/REVIEW_REQUIRED/);
  const screen=c.correct[c.keys.indexOf('percentage')];await call('course_draft_save',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,screens:[screen],nextStep:'Reler porcentagens corrigidas e reinspecionar o percurso.'});c.revision++;await call('course_production_complete',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision});
 }
 if(stage==='publish'){
  for(const c of state.courses){const report=JSON.parse(await readFile(`.local/proofs/contest/inspection-${c.index}.json`,'utf8'));await call('course_inspect',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,report});const args={operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision};const published=await call('course_publish',args);assert.equal((await call('course_publish',args)).result.revision,published.result.revision);c.url=published.result.courseUrl;}
  state.code=(await call('study_code_create',{operationId:uuid(),profileId:state.profiles[0],courseIds:state.courses.filter((c:any)=>c.profileId===state.profiles[0]).map((c:any)=>c.courseId),questionnaireIds:[]})).code;state.published=true;
 }
 if(stage==='correct-profile'){
  const c=state.courses[1],report=JSON.parse(await readFile('.local/proofs/contest/inspection-blocked-1.json','utf8'));
  c.correct[c.keys.indexOf('conditional')].blocks.find((b:any)=>b.type==='table').headers=['Validação aprovada (p)','Transação confirmada (q)','p → q'];
  const constraints=c.correct[c.keys.indexOf('constraints')].blocks[0];constraints.text=constraints.text.replace('um contraexemplo à hipótese testada','uma contradição com as restrições');
  await call('course_inspect',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,report});
  await assert.rejects(call('course_publish',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision}),/REVIEW_REQUIRED/);
  const sourceId=c.correct[0].references[0].sourceId,blocks:any[]=[];
  for(let offset=0;;offset+=100){const r=await call('source_get',{sourceId,offset,limit:100});blocks.push(...r.blocks);if(r.blocks.length<100)break;}
  for(const b of blocks)b.text=b.text.replaceAll('Produção concluída (p)','Validação aprovada (p)').replaceAll('Publicado (q)','Transação confirmada (q)').replaceAll('um contraexemplo à hipótese testada','uma contradição com as restrições');
  await call('source_revise',{operationId:uuid(),sourceId,expectedRevision:1,blocks,reason:'Inspeção: alinhar tabela ao contexto do perfil e distinguir contradição de contraexemplo.'});
  for(const s of c.correct)for(const a of s.references)if(a.sourceId===sourceId)a.sourceRevision=2;
  for(let offset=0;offset<c.correct.length;offset+=10){await call('course_draft_save',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,screens:c.correct.slice(offset,offset+10),refreshInputs:true,nextStep:'Reler após correção conceitual e de representação.'});c.revision++;}
  await call('course_production_complete',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision});
 }
 await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});await writeFile(`.local/proofs/contest/protocol-${stage}.json`,JSON.stringify({at:new Date().toISOString(),kind:'local-mcp-protocol-not-chatgpt-host',calls:log},null,2));console.log(`Demonstração: ${stage}; ${state.courses.length} percursos; ${log.length} chamadas MCP. Credenciais somente em .local.`);
}finally{await pool.end();}
