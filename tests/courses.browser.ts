import {proofRoot} from './output.ts';
import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
test('curso por código: índice, abas entre cursos, feedback, revisão, marcas, fontes e offline',async({page,context})=>{
 test.setTimeout(120000);
 const pageErrors:string[]=[];page.on('pageerror',error=>pageErrors.push(error.message));
 const ctx=await localContext({closePool:false}),account=await ctx.account(),f=await courseFixture(account,false);
 try{
  await f.publish();
  // Observe storage as the isolated harness; the author has no student's evidence consent.
  const storedProgress=async()=>(await ctx.admin.query('select p.data from um.course_edition_progress p join um.course_editions e on e.id=p.edition_id where e.course_id=$1',[f.courseId])).rows[0]?.data??{};
  const second=(await f.call('course_create',{operationId:uuid(),profileId:f.profileId,title:'Outra disciplina com um título bastante longo para testar a estabilidade',metadata:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Outra disciplina',notice:'Edital sintético',noticeVersion:'1',sourceIds:[f.sourceId]}})).result.courseId;
  const d=(await f.call('course_draft_create',{operationId:uuid(),courseId:second,expectedPublishedRevision:0,nextStep:'Segundo curso'})).result.draftId;await f.call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,plan:f.plan,screens:f.screens,nextStep:'Conferir'});await f.publish(2,d);
  const code=(await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId,second],questionnaireIds:[]})).code;
  await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.getByRole('button',{name:'Estudar',exact:true})).toBeVisible();await page.getByRole('button',{name:'Estudar',exact:true}).click();await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Banco de Dados',exact:true})).toBeVisible();await expect(page.locator('.course-index')).toBeVisible();
  await mkdir(`${proofRoot}/web/courses`,{recursive:true});await page.screenshot({path:`${proofRoot}/web/courses/index-mobile.png`});
  await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();await expect(page.getByRole('heading',{name:'Escolher cursos por instituição'})).toBeVisible();await expect(page.locator('strong').filter({hasText:'linhas e colunas'})).toBeVisible();
  const geometry=async()=>page.locator('.course-footer').boundingBox();const before=await geometry();
  await page.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(page.getByRole('heading',{name:'Recuperação de memória',exact:true})).toBeVisible();await expect(page.locator('.course-feedback')).toHaveCount(0);
  await page.getByLabel('FROM',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:'Confira as alternativas'})).toBeVisible();await expect(page.getByRole('button',{name:'Responder atividade'})).toBeFocused();await expect(page.getByRole('status').filter({hasText:'Resposta registrada. Confira o retorno.'})).toBeAttached();expect((await geometry())?.y).toBe(before?.y);
  await page.getByRole('button',{name:'Marcar tela',exact:true}).click();await expect(page.getByRole('button',{name:'Desmarcar tela'})).toBeVisible();await page.screenshot({path:`${proofRoot}/web/courses/feedback-mobile.png`});
  await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});await expect.poll(async()=>Object.keys((await storedProgress()).visited??{}).length).toBe(2);await page.getByRole('tab',{name:'Índice',exact:true}).click();await expect(page.getByText('100% percorrido',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Revisar erros',exact:true}).click();await page.getByRole('button',{name:'Filtrar registros',exact:true}).click();await page.getByLabel('WHERE',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();await expect(page.getByRole('button',{name:'Responder atividade'})).toBeFocused();await page.getByRole('button',{name:'Voltar à revisão',exact:true}).click();await expect(page.getByText('Nenhum erro pendente de revisão.')).toBeVisible();
  await page.getByRole('tab',{name:'Índice',exact:true}).click();await page.getByRole('button',{name:'Marcações',exact:true}).click();await page.getByRole('button',{name:'Filtrar registros',exact:true}).click();await page.getByRole('button',{name:'Fonte 1',exact:true}).click();await expect(page.getByRole('heading',{name:'Fonte sintética de SQL'})).toBeVisible();
  await page.locator('.course-header').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:/^Abrir Outra disciplina/}).click();await page.getByRole('button',{name:'Consultas SQL 0%',exact:true}).click();
  await expect(page.getByRole('tab')).toHaveCount(6);expect((await geometry())?.y).toBe(before?.y);
  const activeTabName=await page.getByRole('tab',{selected:true}).getAttribute('aria-label');await page.locator('[data-action="c-close"]').first().focus();await page.keyboard.press('Enter');await expect(page.getByRole('tab')).toHaveCount(5);await expect(page.getByRole('tab',{selected:true})).toHaveAttribute('aria-label',activeTabName!);await expect(page.getByRole('tab',{selected:true})).toBeFocused();
  const visibleTab=async()=>page.evaluate(()=>{const strip=document.querySelector('.course-tabs')!.getBoundingClientRect(),tab=document.querySelector('.course-tab:has([aria-selected=true])')!.getBoundingClientRect(),subtitle=document.querySelector('.course-tab:has([aria-selected=true]) small')!.getBoundingClientRect();return tab.left>=strip.left-1&&tab.right<=strip.right+1&&subtitle.bottom<=strip.bottom+1;});
  for(const width of [320,360,390,480,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect.poll(visibleTab).toBe(true);await page.screenshot({path:`${proofRoot}/web/courses/tabs-${width}.png`});}
  await page.setViewportSize({width:320,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect.poll(visibleTab).toBe(true);await page.screenshot({path:`${proofRoot}/web/courses/font200-320.png`});await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.setViewportSize({width:390,height:844});await page.getByRole('tab',{name:'Fonte sintética de SQL · Banco de Dados · Edição 1',exact:true}).click();await expect(page.getByRole('heading',{name:'Fonte sintética de SQL'})).toBeVisible();await page.getByRole('button',{name:'Fechar Fonte sintética de SQL · Banco de Dados · Edição 1',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();
  while(await page.locator('[data-action="c-close"]').count()){const count=await page.getByRole('tab').count();await page.locator('[data-action="c-close"]').last().focus();await page.keyboard.press('Enter');await expect(page.getByRole('tab')).toHaveCount(count-1);if(count>1)await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();}
  await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();await expect(page.locator('.course-index')).toBeVisible();
  await page.locator('.course-header').getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();await expect(page.locator('.course-index')).toBeVisible();
  await context.setOffline(true);await page.getByRole('button',{name:'Consultas SQL 100%',exact:true}).click();await expect(page.getByRole('heading',{name:'Filtrar registros',exact:true})).toBeVisible();await page.getByRole('button',{name:'Desmarcar tela'}).click();await context.setOffline(false);
  await expect.poll(async()=>Object.values((await storedProgress()).bookmarks??{}).filter(Boolean).length).toBe(0);
  // Transport failure while navigator.onLine stays true is not revocation.
  await page.route('**/api/**',route=>route.abort('failed'));await page.reload();await expect(page.getByRole('button',{name:'Estudar',exact:true})).toBeVisible();await page.getByRole('button',{name:'Estudar',exact:true}).click();
  expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).not.toBeNull();await page.getByRole('button',{name:'Abrir Banco de Dados — Edição 1',exact:true}).click();await expect(page.locator('.course-index')).toBeVisible();await page.unroute('**/api/**');
  const codeMeta=(await f.call('study_code_list',{profileId:f.profileId})).items[0];await f.call('study_code_update',{operationId:uuid(),profileId:f.profileId,codeId:codeMeta.id,expectedRevision:1,courseIds:[],questionnaireIds:[],revoked:true});
  await context.setOffline(true);await context.setOffline(false);await expect(page.getByRole('button',{name:'Usar código'})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('um-study-session-v2'))).toBeNull();
  await page.waitForTimeout(100);expect(pageErrors).toEqual([]);
 }finally{await context.setOffline(false);await ctx.close();}
});
