import {randomUUID as uuid} from 'node:crypto';
import assert from 'node:assert/strict';
import type {Lesson} from './contest-lessons.ts';
export const lessonSourceText=(l:Lesson)=>`${l.key}\n${l.title}\n${l.text||'Atividade de recuperação, sem explicação prévia.'}${l.table?'\n'+JSON.stringify(l.table):''}${l.math?'\n'+l.math.expression:''}${l.question?'\nPergunta: '+l.question.prompt+'\n'+l.question.options.map(([id,text,feedback])=>id+': '+text+' — '+feedback).join('\n')+'\nGabarito: '+l.question.answer:''}`;
export function compilePilot(lessons:Lesson[],sourceId:string,sourceRevision:number,sourceBlocks:any[],previous?:any){
 const old=new Map<string,any>(previous?.keys.map((k:string,i:number)=>[k,previous.correct[i]])??[]),topics:{id:string;title:string;screenIds:string[]}[]=[],counts:Record<string,number>={};let previousTopic='';
 const screens=lessons.map(l=>{
  // A topic is a contiguous part of the path. Regrouping all equal titles
  // silently moved quantifiers ahead of their prerequisites in the first pilot.
  if(l.topic!==previousTopic){previousTopic=l.topic;const n=counts[l.topic]=(counts[l.topic]??0)+1,title=l.topic+(n>1?' · parte '+n:'');topics.push({id:previous?.plan.topics.find((t:any)=>t.title===title)?.id??uuid(),title,screenIds:[]});}
  const prior=old.get(l.key),topic=topics.at(-1)!,id=prior?.id??uuid(),knowledgeId=prior?.knowledgeIds[0]??uuid();topic.screenIds.push(id);
  const block=sourceBlocks.find(b=>b.locator===l.key||b.text.split('\n')[0]===l.key);assert.ok(block,'Passagem exata ausente: '+l.key);
  const anchor={sourceId,sourceRevision,elementId:block.id,start:0,end:Array.from(block.text).length,exact:block.text,prefix:'',suffix:'',locator:l.title};
  const blocks:any[]=[];if(l.text)blocks.push({type:'text',text:l.text});if(l.table)blocks.push({type:'table',...l.table});if(l.math)blocks.push({type:'math',...l.math});if(l.key==='sql-table')blocks.push({type:'code',language:'SQL',code:'SELECT nome, instituicao\nFROM cursos;'});
  return {id,topicId:topic.id,title:l.title,learningRevision:prior?.learningRevision??1,blocks,knowledgeIds:[knowledgeId],references:[anchor],...(l.question?{activity:{id:prior?.activity?.id??uuid(),revision:prior?.activity?.revision??1,knowledgeId,kind:l.question.kind,prompt:l.question.prompt,options:l.question.options.map(([id,text,feedback])=>({id,text,feedback})),correctOptionId:l.question.answer}}:{})};
 });
 return {screens,topics};
}
