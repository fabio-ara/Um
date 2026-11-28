import {iconButton} from './dom.ts';

export function gettingStarted(createProfile=false){
 if(!createProfile)return '';
 return `<section class="card"><h2>Seu perfil</h2><p>Crie um perfil para reunir seus estudos.</p><div class="submit-row">${iconButton('account-add','Criar meu perfil','create-self')}</div></section>`;
}

export async function allPages(api:(task:string,args:Record<string,unknown>)=>Promise<any>,task:string,args:Record<string,unknown>={}){
 const items:any[]=[];
 for(let offset=0;;offset+=50){const page=await api(task,{...args,offset,limit:50});items.push(...page.items);if(page.items.length<50)return items;}
}
