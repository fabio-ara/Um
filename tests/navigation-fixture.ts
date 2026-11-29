import {randomUUID as uuid} from 'node:crypto';
import {courseFixture} from './course-fixture.ts';
import type {Identity} from '../src/contracts.ts';
import type {CourseScreen} from '../src/course-contracts.ts';

// Isolated, explicitly synthetic transport/layout material, not a course for a user.
export async function navigationFixture(owner:Identity,self=false){
 const f=await courseFixture(owner,self),topic2=uuid(),knowledge2=uuid();
 const template=f.screens[0],screens:CourseScreen[]=Array.from({length:13},(_,i)=>({
  ...template,id:i===0?template.id:uuid(),learningRevision:1,title:`Página ${i+1} — relações e exemplos`,
  blocks:[{type:'text',text:`Esta é a página ${i+1} da sequência sintética usada para verificar a navegação.`}],
 }));
 screens[1].blocks=[{type:'text',text:Array.from({length:20},(_,i)=>`Parágrafo ${i+1}. Uma explicação longa permanece inteira na área de leitura. Cabeçalho, abas e rodapé continuam disponíveis enquanto o estudante percorre o texto.`).join('\n\n')}];
 screens[3].blocks=[{type:'list',items:['Primeiro registro','Segundo registro'],ordered:true},{type:'table',headers:['Valor','Significado'],rows:[['0','Não devolvido'],['1','Devolvido']],caption:'Registros sintéticos'},{type:'code',language:'sql',code:'SELECT nome FROM cursos WHERE ativo = true;'},{type:'math',expression:'2³ = 8',description:'Dois elevado a três é igual a oito'},{type:'text',text:'<script>throw Error("unsafe")</script>'}];
 screens.push({...f.screens[1],learningRevision:1,topicId:topic2,title:'Atividade de filtragem'}, {...f.screens[1],learningRevision:1,id:uuid(),topicId:topic2,title:'Atividade de ordenação',knowledgeIds:[knowledge2],activity:{...f.screens[1].activity!,id:uuid(),knowledgeId:knowledge2,prompt:'Qual cláusula ordena os registros?',correctOptionId:'order'}});
 f.screens.splice(0,f.screens.length,...screens);
 f.plan.topics.splice(0,f.plan.topics.length,{id:f.topicId,title:'Fundamentos de informática com um título extenso para conferir a leitura das abas',screenIds:screens.slice(0,13).map(s=>s.id)},{id:topic2,title:'Atividades SQL',screenIds:screens.slice(13).map(s=>s.id)});
 f.plan.requirements[0].screenIds=screens.map(s=>s.id);
 f.report.requirements=f.plan.requirements.map(r=>({requirementId:r.id,screens:r.screenIds.map(screenId=>({screenId,relationship:'Vínculo estrutural sintético para ensaio de navegação.',evidence:'Material sintético, sem homologação pedagógica.'}))}));
 await f.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,plan:f.plan,screens,nextStep:'Conferir navegação sintética.'});
 await f.publish(3);
 const code=(await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[]})).code;
 return {...f,code,topic2,screens};
}
