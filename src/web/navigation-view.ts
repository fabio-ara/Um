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
export function contestCard(group:ReturnType<typeof contestGroups>[number]){return `<button type="button" class="navigation-card" data-action="contest" data-group="${esc(group.key)}">${icon('clipboard-list')}<span><strong>${esc(group.title)}</strong>${group.role?`<small>${esc(group.role)}</small>`:''}</span>${icon('arrow-right')}</button>`;}
export function disciplineCard(course:ContestCourse,percent:number){return `<button type="button" class="navigation-card" data-action="open-course" data-course="${esc(course.id)}" aria-label="${esc('Abrir '+course.metadata.discipline)}">${icon('book-open')}<span><strong>${esc(course.metadata.discipline||course.title)}</strong><small>${percent}% percorrido</small><span class="study-progress" aria-hidden="true"><span style="width:${percent}%"></span></span></span>${icon('arrow-right')}</button>`;}
