import {randomUUID as uuid} from 'node:crypto';
import {execute} from '../src/service.ts';
import {courseScreenSchema,type CoursePlan} from '../src/course-contracts.ts';
import {contentHash} from '../src/db.ts';
import {sourceView} from '../src/sources.ts';
import type {Identity} from '../src/contracts.ts';
/** Keep each participant's persisted plan aligned with a shared synthetic curriculum. */
export async function alignFixtureTargets(call:(task:any,args:any)=>Promise<any>,preparationId:string,targets:{id:string;exactTarget:string;meaning:string}[]){
 const head=await call('memory_plan_get',{preparationId});
 const matrix=await call('memory_plan_matrix',{preparationId,expectedRevision:head.revision});
 const records=await call('memory_plan_records',{preparationId,expectedRevision:head.revision,kind:'target'});
 const base=matrix.items[0],template=records.items[0].body;
 await call('memory_plan_save',{operationId:uuid(),preparationId,expectedRevision:head.revision,plan:{...head.plan,matrix:targets.map(t=>({...base,id:'sql:'+t.id,objective:t.meaning,programItem:t.meaning}))}});
 const desired=targets.map(t=>{const old=records.items.find((r:any)=>r.id===t.id);const {sourceSnapshot,...body}=template;return {...body,...t,programItemId:'sql:'+t.id,expectedRevision:old?.revision??0,changeKind:'factual',status:'detailed'};});
 const retired=records.items.filter((r:any)=>!targets.some(t=>t.id===r.id)).map((r:any)=>{const {sourceSnapshot,...body}=r.body;return {...body,expectedRevision:r.revision,status:'superseded'};});
 await call('memory_plan_batch_save',{operationId:uuid(),preparationId,expectedRevision:head.revision+1,targets:[...desired,...retired],associations:[],nextStep:'Redigir o recorte comum com apoios individuais.'});
}
export async function courseFixture(owner:Identity,self=true,context?:{profileId:string;preparationId:string;contextIds:string[];sourceId?:string;noticeVersion?:string;contest?:string}){
 const call=(name:any,args:any,actor=owner)=>execute(name,args,actor) as Promise<any>;
 const profileId=context?.profileId??(await call('profile_create',{operationId:uuid(),self,fields:{name:'Estudante sintético',repertoire:'Organiza uma lista de cursos; está começando SQL.'}})).result.profileId;
 const sourceId=context?.sourceId??(await call('source_import',{operationId:uuid(),format:'text',text:'SQL permite consultar tabelas. SELECT escolhe colunas. FROM indica a tabela. WHERE filtra linhas. ORDER BY ordena o resultado.',metadata:{title:'Fonte sintética de SQL',language:'pt',nature:'original',extent:'fragment',authors:[],rights:{status:'permission',statement:'Conteúdo sintético autorizado para testes.',evidence:'Autoria da fixture.',offlineAllowed:true},provenance:'Fixture técnica; não é edital ou questão oficial.'}})).result.sourceId;
 const source=await sourceView(owner,sourceId),anchor={sourceId,sourceRevision:1,elementId:source.blocks[0].id,start:0,end:3,exact:'SQL',prefix:'',suffix:''};
 const courseId=(await call('course_create',{operationId:uuid(),profileId,...(context?{preparationId:context.preparationId}:{}),title:'Banco de Dados',metadata:{contest:context?.contest??'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:context?.noticeVersion??'1',sourceIds:[sourceId]}})).result.courseId;
 let knowledgeId=uuid();
 if(context?.preparationId){
  const p=(await call('preparation_get',{preparationId:context.preparationId})).preparation;
  if(p.purpose==='contest'&&p.memory_planning_required){
   let head:any=null;try{head=await call('memory_plan_get',{preparationId:p.id});}catch(e){if((e as any).code!=='NOT_FOUND')throw e;}
   if(head){const targets=await call('memory_plan_records',{preparationId:p.id,expectedRevision:head.revision,kind:'target'});knowledgeId=targets.items[0].id;}
   else{
    await call('memory_plan_save',{operationId:uuid(),preparationId:p.id,expectedRevision:0,plan:{purpose:'contest',discipline:'Banco de Dados',strategy:{id:'contest-memory',version:1},scope:'Fixture sintética de filtragem SQL; não representa disciplina completa.',notice:'Corpus técnico sintético',sources:[{id:'synthetic-sql',title:'Fonte sintética de SQL',url:'https://example.test/sql',version:'1',verifiedAt:'fixture',state:'verified'}],matrix:[{id:'sql-condition',programItem:'Filtragem sintética',objective:'Distinguir a cláusula que filtra linhas',blockId:'sql',operations:['distinguish','exact_recall'],sourceIds:['synthetic-sql'],status:'planned',gaps:[],verification:'Comparação estrutural com a fixture'}],boardEvidence:[],limitations:['Sem análise de banca ou eficácia pedagógica'],nextStep:'Detalhar o alvo',context:[]}});
    await call('memory_plan_batch_save',{operationId:uuid(),preparationId:p.id,expectedRevision:1,targets:[{id:knowledgeId,expectedRevision:0,programItemId:'sql-condition',blockId:'sql',meaning:'WHERE filtra linhas conforme uma condição',exactTarget:'WHERE',conditions:'Consulta SQL',exceptions:'Não ordenar ou escolher colunas',operations:['distinguish','exact_recall'],sourceIds:['synthetic-sql'],sourceVersion:'1',changeKind:'factual',reason:'Corpus de engenharia',supportReason:'Explicação autossuficiente',sufficiency:'self_contained',context:[],activityIds:[],status:'detailed'}],associations:[],nextStep:'Produzir telas sintéticas'});
   }
  }
 }
 const topicId=uuid(),screenId=uuid(),recallId=uuid(),activityId=uuid();
 const activity={id:activityId,revision:1,knowledgeId,kind:'recall',prompt:'Qual cláusula filtra registros?',options:[{id:'select',text:'SELECT',feedback:'SELECT escolhe as colunas devolvidas.'},{id:'where',text:'WHERE',feedback:'WHERE mantém apenas as linhas que atendem à condição.'},{id:'from',text:'FROM',feedback:'FROM indica de qual tabela vêm os dados.'},{id:'order',text:'ORDER BY',feedback:'ORDER BY ordena o resultado.'}],correctOptionId:'where'};
 const screens=courseScreenSchema.array().parse([{id:screenId,topicId,title:'Escolher cursos por instituição',blocks:[{type:'text',text:'Uma tabela organiza **linhas e colunas**. Cada linha da tabela `cursos` descreve um curso. Para consultar apenas os cursos de uma instituição, aplicamos uma condição com `WHERE`.'},{type:'code',language:'sql',code:"SELECT nome FROM cursos WHERE instituicao = 'Instituto Horizonte';"}],knowledgeIds:[knowledgeId],references:[anchor]},{id:recallId,topicId,title:'Filtrar registros',blocks:[],knowledgeIds:[knowledgeId],references:[anchor],activity}]);
 const plan:CoursePlan={topics:[{id:topicId,title:'Consultas SQL',screenIds:[screenId,recallId]}],requirements:[{id:uuid(),description:'Seleção, origem, filtragem e ordenação de dados.',screenIds:[screenId,recallId]}],prerequisites:[]};
 const draftId=(await call('course_draft_create',{operationId:uuid(),courseId,...(context?{contextIds:context.contextIds}:{}),expectedPublishedRevision:0,nextStep:'Produzir consultas.'})).result.draftId;
 await call('course_draft_save',{operationId:uuid(),draftId,expectedRevision:1,plan,screens,nextStep:'Conferir o conteúdo.'});
 const report={dimensions:Object.fromEntries(['curricular','conceptual','pedagogical','editorial','activities','representation','sources_privacy'].map(k=>[k,'Parecer sintético do teste de contrato, sem alegação de revisão pedagógica real.'])),screens:screens.map(s=>({screenId:s.id,hash:contentHash(courseScreenSchema.parse(s)),assessment:'Verificação sintética de transporte e identidade da tela '+s.title,evidence:s.blocks[0]?.type==='text'?s.blocks[0].text:activity.prompt})),requirements:plan.requirements.map(r=>({requirementId:r.id,screens:r.screenIds.map(screenId=>({screenId,relationship:'Vínculo estrutural sintético, sem certificação curricular.',evidence:'Fixture de consultas SQL.'}))})),sources:[{sourceId,revision:1,evidence:'Texto sintético da fonte com SELECT, FROM, WHERE e ORDER BY.'}],findings:[] as any[],globalConsistency:'Fixture de duas telas; enunciado sem gabarito e alternativas com retorno.'};
 async function reportFor(revision=2,draft=draftId){const loaded=await call('course_items',{draftId:draft,expectedRevision:revision});return {...report,screens:loaded.items.map((r:any)=>({screenId:r.id,hash:r.hash,assessment:'Parecer técnico sintético para '+r.body.title,evidence:r.body.blocks[0]?.text??r.body.activity?.prompt??r.body.title}))};}
 async function publish(revision=2,draft=draftId,findings:any[]=[]){await call('course_production_complete',{operationId:uuid(),draftId:draft,expectedRevision:revision});await call('course_review_read',{operationId:uuid(),draftId:draft,expectedRevision:revision});await call('course_inspect',{operationId:uuid(),draftId:draft,expectedRevision:revision,report:{...await reportFor(revision,draft),findings}});return call('course_publish',{operationId:uuid(),draftId:draft,expectedRevision:revision});}
 return {call,profileId,sourceId,courseId,topicId,screenId,recallId,activityId,knowledgeId,draftId,screens,plan,report,reportFor,publish};
}
