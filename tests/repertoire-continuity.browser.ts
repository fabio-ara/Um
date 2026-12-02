import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';

test('F05: três temas permanecem independentes após estudo e correção direta da segunda resposta',async({page})=>{
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),f=await courseFixture(owner,true);
 try{
  await f.publish();const before=(await f.call('course_get',{courseId:f.courseId})).package;
  const code=await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[],repertoireAccess:true});
  await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();
  await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();
  await page.getByRole('button',{name:'Seu repertório e privacidade',exact:true}).click();
  const themes=page.locator('#q-QFP-00');
  for(const name of ['Cozinha e comida','Música','Livros e histórias'])await themes.getByRole('checkbox',{name,exact:true}).check();
  await themes.getByRole('button',{name:'Confirmar resposta',exact:true}).click();await expect(themes).toContainText('Respondido');
  const values=['Preparo arroz: lembro a sequência de etapas.','Reconheço o título da música fictícia Aurora.','Lembro uma história fictícia sobre uma biblioteca.'];
  for(let i=0;i<3;i++){const question=page.locator('#q-QFP-0'+(i+1));await question.getByRole('textbox').fill(values[i]);await question.getByRole('button',{name:'Confirmar resposta',exact:true}).click();await expect(question).toContainText('Respondido');}
  const prior=(await f.call('memory_list',{profileId:f.profileId})).items;
  await page.locator('.repertoire-view').getByRole('button',{name:'Voltar',exact:true}).click();
  await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
  await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Escolher cursos por instituição',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Início',exact:true}).click();
  await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();
  await page.getByRole('button',{name:'Seu repertório e privacidade',exact:true}).click();
  const changed='Correção: da música fictícia Aurora reconheço apenas o nome, não lembro a melodia.';
  const second=page.locator('#q-QFP-02');await second.getByRole('textbox').fill(changed);await second.getByRole('button',{name:'Confirmar resposta',exact:true}).click();await expect(second).toContainText('Respondido');
  await page.reload();await page.getByRole('button',{name:'Meus estudos, repertório e preparações',exact:true}).click();await page.getByRole('button',{name:'Seu repertório e privacidade',exact:true}).click();
  for(let i=0;i<3;i++)await expect(page.locator('#q-QFP-0'+(i+1)).getByRole('textbox')).toHaveValue(i===1?changed:values[i]);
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
