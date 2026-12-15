import {openStudies,editRepertoire,exitRepertoire} from './navigation-helpers.ts';
import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';
import {profileBank} from '../src/profile-bank.ts';

test('F02: duas pessoas conservam temas históricos, respostas curtas e longas sem reinterpretar cartões',async({browser})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account();
 const call=(name:any,args:any)=>execute(name,args,owner) as Promise<any>;
 const contexts=[];
 const samples=[{theme:'Cozinha e comida',key:'QFP-01',value:'Arroz.'},{theme:'Música',key:'QFP-02',value:'Lembro uma melodia fictícia que começa devagar e depois acelera. '+ 'Reconheço a mudança de ritmo, mas não sei os nomes técnicos dos acordes. '.repeat(14)}];
 const profiles:string[]=[];
 try{
  for(const [index,sample] of samples.entries()){
   const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Pessoa sintética F02 '+index}})).result.profileId;profiles.push(profileId);
   const code=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
   const context=await browser.newContext();contexts.push(context);const page=await context.newPage();
   await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-home')).toBeVisible();
   await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();await expect(page.locator('.repertoire-collection')).toBeVisible();
   const themeId=profileBank.themes.find(t=>t.label===sample.theme)!.id;
   for(const [key,value] of [['QFP-00',[themeId]],[sample.key,sample.value]] as const)await ctx.admin.query(`insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance) values($1,$2,$3,'repertoire','answered',$4,$5)`,[profileId,key,profileBank.version,JSON.stringify(value),JSON.stringify({origin:'synthetic_fixture',questionId:key})]);
   await expect(page.locator('.repertoire-details')).toBeVisible();await expect(page.locator('#q-QFP-00')).toHaveCount(0);
   await page.locator('.repertoire-details summary').click();await page.getByRole('button',{name:sample.theme,exact:true}).click();await expect(page.locator('.natural-saved-list:visible')).toBeVisible();
   await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();await expect(page.locator('.repertoire-collection')).toBeVisible();
   const themes=page.locator('#q-QFP-00'),question=page.locator('#q-'+sample.key);
   await exitRepertoire(page);await expect(page.locator('.study-home')).toBeVisible();await page.reload();await expect(page.locator('.study-home')).toBeVisible();
   await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.repertoire-collection')).toBeVisible();
   await editRepertoire(page,sample.key);await expect(question.getByRole('textbox')).toHaveValue(sample.value);await editRepertoire(page,'QFP-00');await expect(themes.locator('input:checked')).toHaveCount(1);await expect(themes.getByRole('checkbox',{name:sample.theme,exact:true})).toBeChecked();
   const items=(await ctx.admin.query('select * from um.memory_items where profile_id=$1',[profileId])).rows;
   expect(items.filter((item:any)=>item.semantic_state==='answered')).toHaveLength(2);
   expect(items.find((item:any)=>item.question_key===sample.key)).toMatchObject({value:sample.value,bank_version:profileBank.version});
   expect(items.some((item:any)=>item.question_key===samples[1-index].key)).toBe(false);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.screenshot({path:'.local/consolidation-F02-persona-'+index+'.png',fullPage:false});
  }
  expect(new Set(profiles).size).toBe(2);
 }finally{for(const context of contexts)await context.close();await ctx.close();}
});

test('F05: três temas permanecem independentes após estudo e correção direta da segunda resposta',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,true);
 try{
  await f.publish();const before=(await f.call('course_get',{courseId:f.courseId})).package;
  const code=await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-home')).toBeVisible();
  await openStudies(page);
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();await expect(page.locator('.repertoire-collection')).toBeVisible();
  const values=['Preparo arroz: lembro a sequência de etapas.','Reconheço o título da música fictícia Aurora.','Lembro uma história fictícia sobre uma biblioteca.'];
  for(let i=0;i<3;i++)await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:(await f.call('memory_epoch_get',{profileId:f.profileId})).epoch,questionKey:'QFP-0'+(i+1),kind:'repertoire',state:'answered',value:values[i]});
  const prior=(await f.call('memory_list',{profileId:f.profileId})).items;
  await exitRepertoire(page);
  await expect(page.locator('.study-home')).toBeVisible();await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
  await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Escolher cursos por instituição',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Início',exact:true}).click();await expect(page.locator('.study-home')).toBeVisible();
  await openStudies(page);
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.repertoire-collection')).toBeVisible();
  const changed='Correção: da música fictícia Aurora reconheço apenas o nome, não lembro a melodia.';
  const second=await editRepertoire(page,'QFP-02');await second.getByRole('textbox').fill(changed);await second.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();
  await page.reload();await expect(page.locator('.study-home')).toBeVisible();await openStudies(page);await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.repertoire-collection')).toBeVisible();
  for(let i=0;i<3;i++){const question=await editRepertoire(page,'QFP-0'+(i+1));await expect(question.getByRole('textbox')).toHaveValue(i===1?changed:values[i]);}
  const after=(await f.call('memory_list',{profileId:f.profileId})).items;
  for(const key of ['QFP-01','QFP-03'])expect(after.find((x:any)=>x.question_key===key)).toEqual(prior.find((x:any)=>x.question_key===key));
  const old=prior.find((x:any)=>x.question_key==='QFP-02'),current=after.find((x:any)=>x.question_key==='QFP-02');
  expect(current.id).toBe(old.id);expect(current.revision).toBe(old.revision+1);expect(current.provenance.origin).toBe('holder_code');expect(current.provenance.meaning).toBe('declared_not_mastery');
  expect((await f.call('course_get',{courseId:f.courseId})).package).toEqual(before);
  const progress=(await f.call('course_study_get',{courseId:f.courseId,editionId:before.editionId})).data;
  expect(Object.keys(progress.visited)).toHaveLength(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }finally{await ctx.close();}
});
