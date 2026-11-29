// Local synthetic accounts, real syllabus, ordinary MCP protocol. Never deploys.
import {randomUUID as uuid} from 'node:crypto';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {localContext} from '../tests/local-context.ts';
import {pool} from '../src/db.ts';
import {connectLocalMcp} from './local-mcp-client.ts';
import {logicLessons,logicRequirements,programmerOrder,programmerReplacements,sqlLessons,noticeUrl,correctionUrl,type Lesson,contestLessons} from '../fixtures/contest-lessons.ts';
import {compilePilot,lessonSourceText} from '../fixtures/contest-compilation.ts';
const path='.local/contest-v3.json',dir='.local/proofs/contest-v3',stage=process.argv[2]||'prepare';
assert.equal(process.env.APP_MODE,'local');await mkdir(dir,{recursive:true});
let transport:Awaited<ReturnType<typeof connectLocalMcp>>,call:(name:string,args?:any)=>Promise<any>;
const meta=(title:string,provenance:string,nature='original')=>({title,language:'pt',nature,extent:'full',authors:[],rights:{status:'permission',statement:'Material original sintético para demonstração local do Um.',evidence:'Autoria do assistente nesta execução; exemplos próprios, não questões oficiais.',offlineAllowed:true},provenance});
let state:any;
try{
 if(stage==='prepare'){
  try{await access(path);throw Error('Demonstração existente: use read, correct ou publish.');}catch(e){if((e as any).code!=='ENOENT')throw e;}
  const ctx=await localContext(),account=await ctx.accountSession();transport=await connectLocalMcp(account.session);call=transport.call;
  state={kind:'local-synthetic-contest-demonstration',candidate:'0.3.0',clientId:transport.proof.clientId,createdAt:new Date().toISOString(),credentials:account.credentials,profiles:[],courses:[]};await ctx.admin.end();
  const fields=[{name:'Lia · perfil sintético',education:'Ensino médio; retorno aos estudos após dez anos',repertoire:'Agenda de oficinas, planilhas simples, compras e trajetos',time:'20 minutos por dia',declaredKnowledge:'Ainda não estudei lógica formal; quero retomar porcentagens e leitura de enunciados'}, {name:'Rui · perfil sintético',education:'Graduação em Sistemas de Informação',repertoire:'Dois anos de programação JavaScript; testes de software e consultas SQL',time:'45 minutos por dia',declaredKnowledge:'Já escrevi condições em JavaScript; quero distinguir implicação lógica de execução e revisar orientação espacial'}];
  for(const f of fields){state.profiles.push((await call('profile_create',{operationId:uuid(),self:true,fields:f,fieldEvidence:{declaredKnowledge:{kind:'declared_knowledge',origin:'holder_declaration'}}})).result.profileId);}
  const syllabus=(await call('source_import',{operationId:uuid(),format:'text',text:`CETESB 01/2026 — Anexo III, p.40. Transcrição de tópicos para conferência: ${logicRequirements.join(' ')}\n\nSistemas, p.58–59: Bancos de Dados; SQL ANSI/ISO. A sequência SQL da demonstração cobre somente consulta básica, não todo esse conteúdo.\n\nEdital: ${noticeUrl}\nRetificação 03/2026: ${correctionUrl}. Conferida em 28/11/2026: altera o cronograma de isenção (Anexo VII), não a ementa.`,metadata:{...meta('CETESB 01/2026 · registro de conferência do edital',noticeUrl+'; '+correctionUrl,'commentary'),extent:'reference'}})).result.sourceId;
  for(let index=0;index<3;index++){
   const sql=index===2,profileId=state.profiles[index===1?1:0];
   const lessons=contestLessons(index);
   assert.equal(new Set(lessons.map(l=>l.key)).size,lessons.length);
   const references=sql?'https://www.postgresql.org/docs/19/tutorial-select.html ; https://www.postgresql.org/docs/19/functions-comparison.html':'https://openstax.org/books/contemporary-mathematics/pages/2-5-equivalent-statements ; https://openstax.org/books/contemporary-mathematics/pages/2-7-logical-arguments';
   const sourceId=(await call('source_import',{operationId:uuid(),format:'structured',blocks:lessons.map(l=>({kind:'paragraph',locator:'',text:lessonSourceText(l),meta:{lessonKey:l.key}})),metadata:meta(sql?'Notas originais · consultas SQL':`Notas originais · raciocínio lógico · ${index===0?'agenda e cotidiano':'programação'}`,references)})).result.sourceId;
   const sourceBlocks:any[]=[];for(let offset=0;;offset+=100){const page=await call('source_get',{sourceId,offset,limit:100});sourceBlocks.push(...page.blocks);if(page.blocks.length<100)break;}
   const courseId=(await call('course_create',{operationId:uuid(),profileId,title:sql?'Conhecimentos Específicos · consultas SQL':'Raciocínio Lógico',metadata:{contest:'CETESB 2026',role:'Analista de Tecnologia da Informação — Sistemas',discipline:sql?'Conhecimentos Específicos — Tecnologia da Informação (Sistemas)':'Raciocínio Lógico',notice:'Edital 01/2026',noticeVersion:'01/2026 + retificação 03/2026, conferidas em 28/11/2026',board:'FCC',sourceIds:[syllabus,sourceId]}})).result.courseId;
   const {screens,topics}=compilePilot(lessons,sourceId,1,sourceBlocks);
   const plan={topics,requirements:(sql?['Assunto: consulta básica de dados com projeção e filtragem, na disciplina Conhecimentos Específicos — Tecnologia da Informação (Sistemas).']:logicRequirements).map((description,i)=>({id:uuid(),description,screenIds:lessons.flatMap((l,j)=>l.requirements.includes(i)?[screens[j].id]:[])})),prerequisites:[{description:index===1?'Familiaridade declarada com programação; proposições, conectivos e implicação são ensinados no percurso, sem inferência de domínio lógico.':'Leitura de enunciados e operações aritméticas básicas retomadas no percurso.',evidence:fields[index===1?1:0].repertoire+'; declaração do perfil sintético, sem resultado diagnóstico inferido.'}]};
   const correct=structuredClone(screens);if(index===0){const wrong=screens.find((_,i)=>lessons[i].key==='percentage')!;wrong.activity!.correctOptionId='a';wrong.blocks[0].text+='\n\nO valor final é 200 porque os percentuais se anulam.';}
   const draftId=(await call('course_draft_create',{operationId:uuid(),courseId,expectedPublishedRevision:0,nextStep:'Escrever o percurso e relacionar cobertura.'})).result.draftId;
   let revision=1;for(let offset=0;offset<screens.length;offset+=10){await call('course_draft_save',{operationId:uuid(),draftId,expectedRevision:revision,plan,screens:screens.slice(offset,offset+10),nextStep:offset+10<screens.length?'Continuar pelo próximo lote.':'Concluir e reler todas as telas.'});revision++;await call('course_draft_get',{draftId});}
   await call('course_production_complete',{operationId:uuid(),draftId,expectedRevision:revision});
   state.courses.push({courseId,profileId,draftId,revision,keys:lessons.map(l=>l.key),correct,plan,index});await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});
  }
 }else{
  state=JSON.parse(await readFile(path,'utf8'));assert.equal(state.kind,'local-synthetic-contest-demonstration');const response=await fetch('http://127.0.0.1:4418/token?grant_type=password',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(state.credentials)});assert.ok(response.ok);transport=await connectLocalMcp(await response.json() as any,state.clientId);call=transport.call;
 }
 if(stage==='refresh-prompts'){
  assert.equal(state.published,true);
  for(const c of state.courses){
   const old=await call('course_get',{courseId:c.courseId});c.previousPublicationRevision=old.package.revision;
   const draft=(await call('course_draft_create',{operationId:uuid(),courseId:c.courseId,expectedPublishedRevision:old.package.revision,useCurrentPrompts:true,nextStep:'Conferir par persistido com identidade corrigida; conteúdo pedagógico preservado.'})).result;
   c.previousDraftId=c.draftId;c.draftId=draft.draftId;c.revision=1;delete c.blockedInspectionId;
   await call('course_production_complete',{operationId:uuid(),draftId:c.draftId,expectedRevision:1});await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});
   assert.equal((await call('course_get',{courseId:c.courseId})).package.revision,c.previousPublicationRevision);
  }
 }
 if(stage==='read'){
  for(const c of state.courses){const draft=(await call('course_draft_get',{draftId:c.draftId})).draft,items:any[]=[];for(let offset=0;;offset+=10){const r=await call('course_review_read',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,offset,limit:10});items.push(...r.items);if(r.items.length<10)break;}await writeFile(`${dir}/read-${c.index}.json`,JSON.stringify({courseId:c.courseId,draftId:c.draftId,revision:c.revision,plan:draft.plan,inputs:draft.inputs,prompts:draft.prompts,items},null,2));
   for(const sourceId of Object.keys(draft.inputs.sourceRevisions)){const blocks:any[]=[];let source:any;for(let offset=0;;offset+=100){source=await call('source_get',{sourceId,offset,limit:100});blocks.push(...source.blocks);if(source.blocks.length<100)break;}await writeFile(`${dir}/source-${sourceId}.json`,JSON.stringify({...source,blocks},null,2));}
  }
 }
 if(stage==='inspect-blocked'){
  for(const c of state.courses){const report=JSON.parse(await readFile(`${dir}/inspection-blocked-${c.index}.json`,'utf8'));const r=await call('course_inspect',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,report});c.blockedInspectionId=r.result.inspectionId;await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});await assert.rejects(call('course_publish',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision}),(e:any)=>e.code==='REVIEW_REQUIRED');}
 }
 if(stage==='correct'){
  for(const c of state.courses){
   assert.ok(c.blockedInspectionId,'Registre os achados da leitura antes de corrigir.');
   const lessons=contestLessons(c.index),sourceId=c.correct[0].references[0].sourceId,sourceBlocks:any[]=[];let source:any;
   for(let offset=0;;offset+=100){source=await call('source_get',{sourceId,offset,limit:100});sourceBlocks.push(...source.blocks);if(source.blocks.length<100)break;}
   const revisedBlocks=lessons.map(l=>({id:sourceBlocks.find(b=>b.meta?.lessonKey===l.key||b.locator===l.key||b.text.split('\n')[0]===l.key)?.id??uuid(),kind:'paragraph',locator:'',text:lessonSourceText(l),meta:{lessonKey:l.key}}));
   const sourceRevision=(await call('source_revise',{operationId:uuid(),sourceId,expectedRevision:source.revision,blocks:revisedBlocks,reason:'Releitura integral: corrigir referências por prefixo, consolidar passagens completas e aprimorar aplicações/representações.'})).result.revision;
   const {screens,topics}=compilePilot(lessons,sourceId,sourceRevision,revisedBlocks,c);
   const plan={...c.plan,topics,requirements:c.plan.requirements.map((r:any,i:number)=>({...r,screenIds:lessons.flatMap((l,j)=>l.requirements.includes(i)?[screens[j].id]:[])}))};
   for(let offset=0;offset<screens.length;offset+=10){await call('course_draft_save',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,plan,screens:screens.slice(offset,offset+10),refreshInputs:true,nextStep:'Reler toda a revisão após corrigir conteúdo, ordem e fontes.'});c.revision++;await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});}
   c.keys=lessons.map(l=>l.key);c.correct=screens;c.plan=plan;await call('course_production_complete',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision});await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});
  }
 }
 if(stage==='publish'){
  for(const c of state.courses){const report=JSON.parse(await readFile(`.local/proofs/contest-v3/inspection-${c.index}.json`,'utf8'));await call('course_inspect',{operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision,report});const args={operationId:uuid(),draftId:c.draftId,expectedRevision:c.revision};const published=await call('course_publish',args);assert.equal((await call('course_publish',args)).result.revision,published.result.revision);c.url=published.result.courseUrl;}
  if(!state.code)state.code=(await call('study_code_create',{operationId:uuid(),profileId:state.profiles[0],courseIds:state.courses.filter((c:any)=>c.profileId===state.profiles[0]).map((c:any)=>c.courseId),questionnaireIds:[]})).code;state.published=true;
 }
 if(stage==='verify'){
  for(const c of state.courses){const r=await call('course_get',{courseId:c.courseId}),saved=JSON.parse(await readFile(`${dir}/read-${c.index}.json`,'utf8'));assert.deepEqual(r.package.plan,saved.plan);assert.deepEqual([...r.package.screens].sort((a:any,b:any)=>a.id.localeCompare(b.id)),saved.items.map((x:any)=>x.body).sort((a:any,b:any)=>a.id.localeCompare(b.id)));const study=await call('course_study_get',{courseId:c.courseId});assert.equal(r.package.screens.filter((s:any)=>study.data.visited?.[`${s.id}:${r.package.screenHashes[s.id]}`]).length,r.package.screens.length);await writeFile(`${dir}/published-${c.index}.json`,JSON.stringify({package:r.package,study,checkedAgainstDraftRevision:saved.revision},null,2));}
 }
 await writeFile(path,JSON.stringify(state,null,2),{mode:0o600});await writeFile(`.local/proofs/contest-v3/protocol-${stage}.json`,JSON.stringify({at:new Date().toISOString(),kind:'local-http-mcp-oauth-not-chatgpt-host',...transport!.proof},null,2));console.log(`Demonstração: ${stage}; ${state.courses.length} percursos; ${transport!.proof.calls.length} chamadas MCP. Credenciais somente em .local.`);
}finally{await pool.end();}
