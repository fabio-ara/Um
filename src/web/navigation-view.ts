import {escapeHtml as esc} from './dom.ts';
import {renderUiIcon as icon} from './icons.js';

export const studyAreas=[
 ['clipboard-list','Concursos'],['landmark','Humanidades e sociedade'],
 ['languages','Idiomas'],['palette','Artes'],
 ['atom','Ciências naturais e aplicações'],['sigma','Matemática e computação'],
] as const;
export function areaGrid(){return `<div class="study-areas" aria-label="Áreas de estudo">${studyAreas.map(([symbol,name],i)=>`<button type="button" class="study-area" ${i?'disabled':'data-action="contests"'}><span class="area-icon">${icon(symbol)}</span><span>${esc(name)}</span></button>`).join('')}</div>`;}
export type ContestCourse={id:string;title:string;active_revision:number|null;metadata:{contest:string;role:string;discipline:string}};
export function contestGroups(courses:ContestCourse[]){
 const groups=new Map<string,{key:string;title:string;role:string;courses:ContestCourse[]}>();
 for(const course of courses){const {contest,role}=course.metadata,key=JSON.stringify([contest,role]);let group=groups.get(key);if(!group){group={key,title:contest,role,courses:[]};groups.set(key,group);}group.courses.push(course);}
 return [...groups.values()].sort((a,b)=>(a.title+a.role).localeCompare(b.title+b.role,'pt-BR'));
}
export type ContestPreparation={id:string;course_id?:string|null;title:string;status:string;purpose:string;objective:{contest?:string;role?:string;discipline?:string}};
export function contestTree(courses:ContestCourse[],preparations:ContestPreparation[]){
 const groups=new Map<string,{key:string;title:string;role:string;disciplines:Map<string,{key:string;title:string;courses:ContestCourse[];preparations:ContestPreparation[]}>}>();
 const discipline=(contest:string,role:string,name:string)=>{
  const key=JSON.stringify([contest,role]);let group=groups.get(key);
  if(!group){group={key,title:contest||'Concurso a definir',role,disciplines:new Map()};groups.set(key,group);}
  let result=group.disciplines.get(name);
  if(!result){result={key:name,title:name||'Disciplina a definir',courses:[],preparations:[]};group.disciplines.set(name,result);}
  return result;
 };
 for(const course of courses)discipline(course.metadata.contest,course.metadata.role,course.metadata.discipline).courses.push(course);
 for(const p of preparations){
  if(p.purpose!=='contest')continue;
  // A linked preparation follows its course even when the request used an earlier name.
  const course=courses.find(c=>c.id===p.course_id),scope=course?.metadata??p.objective;
  discipline(scope.contest??'',scope.role??'',scope.discipline??'').preparations.push(p);
 }
 return [...groups.values()].map(g=>({...g,disciplines:[...g.disciplines.values()].sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'))})).sort((a,b)=>(a.title+a.role).localeCompare(b.title+b.role,'pt-BR'));
}
export function contestDisciplineCard(d:ReturnType<typeof contestTree>[number]['disciplines'][number]){
 const editions=d.courses.some(c=>c.active_revision);
 return `<button type="button" class="navigation-card" data-action="discipline" data-discipline="${esc(d.key)}">${icon('book-open')}<span><strong>${esc(d.title)}</strong><small>${editions?'Edições para estudar':'Preparação em andamento'}</small></span>${icon('arrow-right')}</button>`;
}
export function contestCard(group:{key:string;title:string;role:string}){return `<button type="button" class="navigation-card" data-action="contest" data-group="${esc(group.key)}">${icon('clipboard-list')}<span><strong>${esc(group.title)}</strong>${group.role?`<small>${esc(group.role)}</small>`:''}</span>${icon('arrow-right')}</button>`;}
export function disciplineCard(course:ContestCourse,percent:number){return `<button type="button" class="navigation-card" data-action="open-course" data-course="${esc(course.id)}" aria-label="${esc('Abrir '+course.metadata.discipline)}">${icon('book-open')}<span><strong>${esc(course.metadata.discipline||course.title)}</strong><small>${percent}% percorrido</small><span class="study-progress" aria-hidden="true"><span style="width:${percent}%"></span></span></span>${icon('arrow-right')}</button>`;}
export function editionCard(course:ContestCourse,edition:{id:string;title:string;scope:string;scope_description?:string},done:number,total:number,lastUsed=false){
 const percent=Math.round(done/Math.max(1,total)*100),label=`${edition.title}: ${done} de ${total} telas percorridas (${percent}%)`;
  return `<article class="card edition-card"><h3>${esc(edition.title)}</h3>${lastUsed?'<p>Última edição aberta neste dispositivo</p>':''}${edition.scope==='focused'?`<p>Revisão focal: ${esc(edition.scope_description||'Recorte informado no índice')}</p>`:''}<p>${esc(label)}</p><progress value="${done}" max="${Math.max(1,total)}" aria-label="${esc(label)}"></progress><button type="button" class="navigation-card" data-action="open-course" data-course="${esc(course.id)}" data-edition="${esc(edition.id)}" aria-label="${esc('Abrir '+course.title+' — '+edition.title)}">${icon('book-open')}<span>${lastUsed?'Retomar pelo índice':'Abrir índice'}</span>${icon('arrow-right')}</button></article>`;
}
