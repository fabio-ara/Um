import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
test('curso por código: índice, abas entre cursos, feedback, revisão, marcas, fontes e offline',async({page,context})=>{
 const ctx=await localContext({closePool:false}),account=await ctx.account(),f=await courseFixture(account,false);
 try{
  await f.publish();
  const second=(await f.call('course_create',{operationId:uuid(),profileId:f.profileId,title:'Outra disciplina com um título bastante longo para testar a estabilidade',metadata:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Outra disciplina',notice:'Edital sintético',noticeVersion:'1',sourceIds:[f.sourceId]}})).result.courseId;
  const d=(await f.call('course_draft_create',{operationId:uuid(),courseId:second,expectedPublishedRevision:0,nextStep:'Segundo curso'})).result.draftId;await f.call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,plan:f.plan,screens:f.screens,nextStep:'Conferir'});await f.publish(2,d);
  const code=(await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId,second],questionnaireIds:[]})).code;
  await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meus cursos',exact:true})).toBeVisible();await page.getByRole('button',{name:'Abrir Banco de Dados',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Banco de Dados',exact:true})).toBeVisible();await expect(page.locator('.course-index')).toBeVisible();
  await mkdir('.local/proofs/courses',{recursive:true});await page.screenshot({path:'.local/proofs/courses/index-mobile.png'});
  await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();await expect(page.getByRole('heading',{name:'Escolher cursos por instituição'})).toBeVisible();await expect(page.locator('strong').filter({hasText:'linhas e colunas'})).toBeVisible();
  const geometry=async()=>page.locator('.course-footer').boundingBox();const before=await geometry();
  await page.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(page.getByRole('heading',{name:'Filtrar registros',exact:true})).toBeVisible();await expect(page.locator('.course-feedback')).toHaveCount(0);
  await page.getByLabel('FROM',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).click();await expect(page.getByRole('heading',{name:'Confira as alternativas'})).toBeVisible();expect((await geometry())?.y).toBe(before?.y);
  await page.getByRole('button',{name:'Marcar tela',exact:true}).click();await expect(page.getByRole('button',{name:'Desmarcar tela'})).toBeVisible();await page.screenshot({path:'.local/proofs/courses/feedback-mobile.png'});
  await page.getByRole('button',{name:'Concluir assunto',exact:true}).click();await expect(page.getByText('100% percorrido',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Revisar erros',exact:true}).click();await page.getByRole('button',{name:'Filtrar registros',exact:true}).click();await page.getByLabel('WHERE',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).click();await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();await page.getByRole('button',{name:'Voltar à revisão',exact:true}).click();await expect(page.getByText('Nenhum erro pendente de revisão.')).toBeVisible();
  await page.getByRole('button',{name:'Marcações',exact:true}).click();await page.getByRole('button',{name:'Filtrar registros',exact:true}).click();await page.getByRole('button',{name:'Fonte 1',exact:true}).click();await expect(page.getByRole('heading',{name:'Fonte sintética de SQL'})).toBeVisible();
  await page.getByRole('button',{name:'Abrir outro assunto ou curso'}).click();await page.getByRole('button',{name:'Outra disciplina com um título bastante longo para testar a estabilidade',exact:true}).click();await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();
  await expect(page.getByRole('tab')).toHaveCount(5);expect((await geometry())?.y).toBe(before?.y);
  const visibleTab=async()=>page.evaluate(()=>{const strip=document.querySelector('.course-tabs')!.getBoundingClientRect(),tab=document.querySelector('.course-tab:has([aria-selected=true])')!.getBoundingClientRect(),subtitle=document.querySelector('.course-tab:has([aria-selected=true]) small')!.getBoundingClientRect();return tab.left>=strip.left-1&&tab.right<=strip.right+1&&subtitle.bottom<=strip.bottom+1;});
  for(const width of [320,360,390,480,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect.poll(visibleTab).toBe(true);await page.screenshot({path:`.local/proofs/courses/tabs-${width}.png`});}
  await page.setViewportSize({width:320,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect.poll(visibleTab).toBe(true);await page.screenshot({path:'.local/proofs/courses/font200-320.png'});await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.setViewportSize({width:390,height:844});await page.getByRole('tab',{name:'Fonte sintética de SQL · Banco de Dados',exact:true}).click();await expect(page.getByRole('heading',{name:'Fonte sintética de SQL'})).toBeVisible();await page.getByRole('button',{name:'Fechar Fonte sintética de SQL · Banco de Dados',exact:true}).click();
  await page.getByRole('button',{name:'Biblioteca',exact:true}).click();await page.getByRole('button',{name:'Abrir Banco de Dados',exact:true}).click();await expect(page.locator('.course-index')).toBeVisible();
  await context.setOffline(true);await page.getByRole('button',{name:'Consultas SQL 100%',exact:true}).click();await expect(page.getByRole('heading',{name:'Filtrar registros',exact:true})).toBeVisible();await page.getByRole('button',{name:'Desmarcar tela'}).click();await context.setOffline(false);
  await expect.poll(async()=>Object.values((await f.call('course_study_get',{courseId:f.courseId})).data.bookmarks).filter(Boolean).length).toBe(0);
  // Transport failure while navigator.onLine stays true is not revocation.
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();await expect(page.getByRole('heading',{name:'Meus cursos',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).not.toBeNull();await page.getByRole('button',{name:'Abrir Banco de Dados',exact:true}).click();await expect(page.locator('.course-index')).toBeVisible();await page.unroute('**/api/**');
  const codeMeta=(await f.call('study_code_list',{profileId:f.profileId})).items[0];await f.call('study_code_update',{operationId:uuid(),profileId:f.profileId,codeId:codeMeta.id,expectedRevision:1,courseIds:[],questionnaireIds:[],revoked:true});
  await context.setOffline(true);await context.setOffline(false);await expect(page.getByRole('button',{name:'Usar código de acesso'})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
 }finally{await context.setOffline(false);await ctx.close();}
});
