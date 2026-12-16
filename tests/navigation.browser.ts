import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {navigationFixture} from './navigation-fixture.ts';
import {randomUUID as uuid} from 'node:crypto';

const dir='.local/navigation-proof';
async function idle(page:Page){await expect(page.locator('main')).not.toHaveAttribute('aria-busy','true');}
async function action(page:Page,name:string){if(['c-review','c-marks'].includes(name)&&!await page.locator(`[data-action=${name}]`).isVisible()){await page.locator('[data-action=c-index]').click();await idle(page);}await page.locator(`[data-action="${name}"]`).click();await idle(page);}
async function jump(page:Page,value:string,enter=true){await page.getByRole('textbox',{name:'Página',exact:true}).fill(value);if(enter)await page.keyboard.press('Enter');else await action(page,'c-jump');await idle(page);await expect(page.getByRole('textbox',{name:'Página',exact:true})).toHaveValue(value);}
async function route(page:Page){await page.getByRole('button',{name:/^Abrir Banco de Dados — /}).click();await expect(page.getByRole('tab',{name:'Índice',exact:true})).toHaveAttribute('aria-selected','true');}
async function enter(page:Page,code:string){await page.goto('/');await page.locator('[data-action=use-code]').click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.locator('[data-action=code-submit]').click();await expect(page.locator('.study-home')).toBeVisible();}
const geometry=(page:Page)=>page.evaluate(()=>Object.fromEntries(['.course-header','.course-tabbar','.course-footer'].map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return [s,{x:r.x,y:r.y,width:r.width,height:r.height}];})));

test('navegação: áreas, instâncias, paginação estrita, progresso, persistência e geometria',async({page,context})=>{
 test.setTimeout(240000);const ctx=await localContext({closePool:false}),f=await navigationFixture(await ctx.account(),true);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));let next=0;await page.route('**/api/**',async route=>{const at=Math.max(Date.now(),next);next=at+260;await new Promise(r=>setTimeout(r,Math.max(0,at-Date.now())));await route.continue();});
 try{
  await mkdir(dir,{recursive:true});await page.setViewportSize({width:390,height:844});await enter(page,f.code);
  await expect(page.locator('.study-home h1')).toHaveText('O que você quer estudar?');
  await expect(page.locator('.primary-tabs button')).toHaveCount(1);
  await expect(page.locator('.primary-tabs [data-action=studies]')).toHaveText('Estudar');
  await expect(page.locator('.primary-tabs [data-action=repertoire]')).toHaveCount(0);
  await expect(page.locator('.study-areas')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/^Abrir Banco de Dados — /})).toBeVisible();
  await page.screenshot({path:dir+'/home-390.png'});
  for(const width of [320,360,390,480,1280,1920]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.locator('.study-home h1')).toBeInViewport();await expect(page.locator('.primary-tabs')).toBeInViewport();await page.screenshot({path:`${dir}/home-${width}.png`});}
  await page.setViewportSize({width:390,height:844});await route(page);await expect(page.locator('[data-action="c-add"]')).toHaveCount(0);
  await page.locator('[data-action="c-topic"]').first().click();await idle(page);await expect(page.getByRole('button',{name:'Tela anterior',exact:true})).toBeDisabled();
  const baseline=await geometry(page);await jump(page,'3');await action(page,'c-index');await page.locator('[data-action="c-topic"]').first().click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('3');await jump(page,'5',false);
  await expect(page.getByRole('tab')).toHaveCount(3);const topicTabs=page.locator('[data-action="c-tab"]');await expect(topicTabs.nth(0)).toContainText('p. 3');await expect(topicTabs.nth(1)).toContainText('p. 5');expect(await topicTabs.nth(0).getAttribute('aria-label')).not.toBe(await topicTabs.nth(1).getAttribute('aria-label'));
  await page.locator('#course-page').fill('9');await topicTabs.nth(0).click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('3');await topicTabs.nth(1).click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('5');
  // Merely consulting an older instance changes only the next instance's resume point.
  await topicTabs.nth(0).click();await idle(page);await action(page,'c-index');await page.locator('[data-action="c-topic"]').first().click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('3');await expect(topicTabs.nth(1)).toContainText('p. 5');
  await page.locator('[data-action="c-close"]').last().click();await idle(page);await expect(page.getByRole('tab',{name:'Índice',exact:true})).toHaveAttribute('aria-selected','true');await topicTabs.nth(1).click();await idle(page);
  // Inactive close preserves the active instance and its page; active close returns to index.
  await page.locator('[data-action="c-close"]').first().click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('5');await action(page,'c-index');await page.locator('[data-action="c-topic"]').first().click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('5');
  for(const raw of ['', '0','14','-1','1.5','1,5','1e1','+2',' 2','abc']){await page.locator('#course-page').fill(raw);await expect(page.locator('#course-page')).toHaveAttribute('aria-invalid','true');await expect(page.getByRole('button',{name:'Ir para a página'})).toBeDisabled();await page.keyboard.press('Enter');await expect(page.locator('.course-content h1')).toContainText('Página 5');}
  await jump(page,'13');await expect(page.getByRole('button',{name:'Próxima tela',exact:true})).toBeDisabled();await expect.poll(async()=>Object.keys((await f.call('course_study_get',{courseId:f.courseId})).data.visited)).toContain(`${f.screens[12].id}:${(await f.call('course_get',{courseId:f.courseId})).package.screenHashes[f.screens[12].id]}`);
  const state=(await f.call('course_study_get',{courseId:f.courseId})).data;expect(Object.keys(state.visited)).toHaveLength(4); // Only 1, 3, 5, 13 were displayed, no intermediate pages.
  await page.locator('#course-page').fill('bad');await action(page,'c-prev');await expect(page.locator('#course-page')).toHaveValue('12');await expect(page.locator('#course-page')).not.toHaveAttribute('aria-invalid','true');
  expect(await geometry(page)).toEqual(baseline);await page.reload();await expect(page.locator('.study-home')).toBeVisible();await route(page);await expect(page.getByRole('tab')).toHaveCount(3);await expect(topicTabs.nth(0)).toContainText('p. 5');await expect(topicTabs.nth(1)).toContainText('p. 12');await topicTabs.nth(1).click();await idle(page);
  await jump(page,'2');const long=await geometry(page);await expect.poll(()=>page.locator('.course-reading').evaluate(e=>e.scrollHeight>e.clientHeight)).toBe(true);expect(await geometry(page)).toEqual(long);await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});
  await jump(page,'4',false);await expect(page.getByRole('table')).toBeVisible();await expect(page.getByRole('math')).toHaveAttribute('aria-label','Dois elevado a três é igual a oito');await expect(page.locator('.course-content script')).toHaveCount(0);
  for(let n=0;n<6;n++){await action(page,'c-index');await page.locator('[data-action="c-topic"]').first().click();await idle(page);}
  await expect(topicTabs).toHaveCount(8);
  const measures=[];for(const width of [320,360,390,480,1280,1920]){
   await page.setViewportSize({width,height:844});const before=await geometry(page);await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeInViewport();await expect(page.getByRole('tab',{selected:true})).toBeInViewport();
   await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});expect(await geometry(page)).toEqual(before);await page.screenshot({path:`${dir}/reader-${width}.png`});measures.push({width,geometry:before});
  }
  await page.setViewportSize({width:320,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='200%');await expect(page.getByRole('button',{name:'Ir para a página'})).toBeInViewport();await expect(page.getByRole('button',{name:'Próxima tela',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:dir+'/font200-320.png'});await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.getByRole('tab',{selected:true}).focus();await page.keyboard.press('Home');await expect(page.getByRole('tab',{name:'Índice',exact:true})).toBeFocused();await page.keyboard.press('Enter');await idle(page);
  while(await topicTabs.count()){await page.locator('[data-action="c-close"]').last().click();await idle(page);}await expect(page.getByRole('tab')).toHaveCount(1);await expect(page.locator('.course-index')).toBeVisible();
  await writeFile(dir+'/geometry.json',JSON.stringify(measures,null,2));expect(errors).toEqual([]);
 }finally{await context.setOffline(false);await ctx.close();}
});

test('perfis e concursos reais, duas pendências distintas e reconciliação de edição',async({page,context})=>{
 test.setTimeout(240000);const ctx=await localContext({closePool:false}),owner=await ctx.accountSession(),f=await navigationFixture(owner.identity,true);
 let next=0;await page.route('**/api/**',async route=>{const at=Math.max(Date.now(),next);next=at+260;await new Promise(r=>setTimeout(r,Math.max(0,at-Date.now())));await route.continue();});
 try{
  const draftProfile=(await f.call('profile_create',{operationId:uuid(),self:false,fields:{name:'Perfil em preparação'}})).result.profileId;
  const empty=(await f.call('profile_create',{operationId:uuid(),self:false,fields:{name:'Perfil sem cursos'}})).result.profileId;
  const second=(await f.call('course_create',{operationId:uuid(),profileId:f.profileId,title:'Outra disciplina',metadata:{contest:'Outro concurso',role:'Outro cargo',discipline:'Outra disciplina',notice:'Edital sintético',noticeVersion:'1',sourceIds:[f.sourceId]}})).result.courseId;
  const draft=(await f.call('course_draft_create',{operationId:uuid(),courseId:second,expectedPublishedRevision:0,nextStep:'Preparar ensaio isolado'})).result.draftId;
  await f.call('course_draft_save',{operationId:uuid(),draftId:draft,expectedRevision:1,plan:f.plan,screens:f.screens,nextStep:'Conferir'});await f.publish(2,draft);
  await f.call('course_create',{operationId:uuid(),profileId:draftProfile,title:'Disciplina em preparação',metadata:{contest:'Concurso em preparação',role:'Cargo',discipline:'Disciplina em preparação',notice:'Edital sintético',noticeVersion:'1',sourceIds:[f.sourceId]}});
  await page.setViewportSize({width:360,height:844});await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill(owner.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(owner.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.locator('.study-home')).toBeVisible();
  await expect(page.getByLabel('Perfil em uso',{exact:true})).toHaveAttribute('id','profile');
  await page.locator('#profile').selectOption(empty);await expect(page.locator('[data-action=open-course]')).toHaveCount(0);
  await page.locator('#profile').selectOption(draftProfile);await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false',{timeout:15000});await expect(page.locator('#studies')).toContainText('Disciplina em preparação');await expect(page.locator('[data-action=open-course]')).toHaveCount(0);
  await page.locator('#profile').selectOption(f.profileId);await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false',{timeout:20000});await expect(page.locator('[data-action=open-course]')).toHaveCount(2);await page.screenshot({path:dir+'/studies.png'});for(const width of [320,360,390,480,1280,1920]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${dir}/studies-${width}.png`});}
  await page.setViewportSize({width:360,height:844});await page.getByRole('button',{name:/^Abrir Banco de Dados — /}).click();await expect(page.locator('.course-index')).toBeVisible();await page.screenshot({path:dir+'/index.png'});
  await page.locator('[data-action=c-topic]').last().click();await idle(page);await expect(page.locator('.course-content')).not.toContainText('✓');await expect(page.locator('.course-content')).not.toContainText('SELECT escolhe');
  await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await action(page,'c-next');await page.getByLabel('FROM',{exact:true}).check();await action(page,'c-answer');await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});await page.screenshot({path:dir+'/feedback.png'});
  await action(page,'c-review');await expect(page.locator('[data-action=c-review-screen]')).toHaveCount(2);await page.getByRole('button',{name:'Atividade de filtragem',exact:true}).click();await idle(page);await page.getByLabel('WHERE',{exact:true}).check();await action(page,'c-answer');await page.getByRole('button',{name:'Voltar à revisão',exact:true}).click();await idle(page);await expect(page.locator('[data-action=c-review-screen]')).toHaveCount(1);await expect(page.locator('[data-action=c-review-screen]')).toHaveText('Atividade de ordenação');
  await action(page,'c-index');await page.locator('[data-action=c-topic]').first().click();await idle(page);await jump(page,'13');await action(page,'c-bookmark');await action(page,'c-back');await page.getByRole('button',{name:/^Abrir Outra disciplina — /}).click();await expect(page.locator('[data-action=c-tab]')).toHaveCount(3,{timeout:20000});await page.locator('[data-action=c-topic]').first().click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('1');await expect(page.locator('[data-action=c-tab]')).toHaveCount(4);
  await page.locator('[data-action=c-tab]').nth(2).click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('13');await action(page,'c-sync');await expect(page.getByRole('dialog')).toContainText('Conectado');await page.getByRole('button',{name:'Fechar conexão'}).click();await action(page,'c-home');
  await page.locator('#profile').selectOption(empty);await expect(page.locator('[data-action=open-course]')).toHaveCount(0);await page.locator('#profile').selectOption(f.profileId);await expect(page.locator('#studies')).toHaveAttribute('aria-busy','false',{timeout:20000});await expect(page.locator('[data-action=open-course]')).toHaveCount(2);
  // Update only the isolated fixture, while closed. An obsolete last page falls
  // back to a valid page without marking that replacement as already visited.
  const prior=(await f.call('course_study_get',{courseId:f.courseId})).data,removed=f.screens[12].id;
  f.screens.splice(12,1);f.plan.topics[0].screenIds=f.plan.topics[0].screenIds.filter(id=>id!==removed);f.plan.requirements[0].screenIds=f.plan.requirements[0].screenIds.filter(id=>id!==removed);f.report.requirements[0].screens=f.report.requirements[0].screens.filter(s=>s.screenId!==removed);
  const revised=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Retirar uma página da fixture'})).result.draftId;
  await f.call('course_draft_save',{operationId:uuid(),draftId:revised,expectedRevision:1,plan:f.plan,screens:f.screens,remove:[removed],nextStep:'Conferir'});await f.publish(2,revised);
  await page.getByRole('button',{name:/^Abrir Banco de Dados — /}).click();await expect(page.locator('[data-action=c-tab]')).toHaveCount(4,{timeout:20000});await expect(page.locator('[data-action=c-tab]').nth(2)).toContainText('p. 12');
  expect((await f.call('course_study_get',{courseId:f.courseId})).data.visited).toEqual(prior.visited);await action(page,'c-marks');await expect(page.locator('.course-content')).toContainText('tela indisponível nesta versão');await action(page,'c-review');await expect(page.locator('[data-action=c-review-screen]')).toHaveCount(1);
  await page.locator('[data-action=c-tab]').nth(2).click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('12');await expect(page.getByRole('button',{name:'Próxima tela',exact:true})).toBeDisabled();
  await context.setOffline(true);await action(page,'c-bookmark');await action(page,'c-sync');await expect(page.getByRole('dialog')).toContainText('Sem conexão');await page.getByRole('button',{name:'Fechar conexão'}).click();await context.setOffline(false);await expect.poll(async()=>Boolean((await f.call('course_study_get',{courseId:f.courseId})).data.bookmarks[f.screens[11].id])).toBe(true);
  // A new pedagogical edition is different from the technical correction above:
  // existing instances retain edition 1, while edition 2 starts its own progress.
  await action(page,'c-home');
  const nextEdition=await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:2,changeKind:'new_edition',changeReason:'Edição sintética para verificar isolamento de abas e progresso.',editionTitle:'Edição de aprofundamento',nextStep:'Conferir a segunda edição isolada'});
  await f.call('course_draft_save',{operationId:uuid(),draftId:nextEdition.result.draftId,expectedRevision:1,plan:f.plan,screens:f.screens,nextStep:'Conferir'});await f.publish(2,nextEdition.result.draftId);
  const editionId=nextEdition.result.editionId;
  expect((await f.call('course_study_get',{courseId:f.courseId,editionId})).data).toEqual({});
  await page.reload();await expect(page.locator('.study-home')).toBeVisible();await page.locator('#profile').selectOption(f.profileId);await page.getByRole('button',{name:'Abrir Banco de Dados — Edição de aprofundamento',exact:true}).click();
  await expect(page.locator('[data-action=c-tab]')).toHaveCount(4,{timeout:20000});await expect(page.locator('[data-action=c-tab]').nth(2)).toContainText('Edição 1 · p. 12');
  await page.locator('[data-action=c-topic]').first().click();await idle(page);await expect(page.locator('[data-action=c-tab]').last()).toContainText('Edição 2 · p. 1');
  await page.locator('[data-action=c-tab]').nth(2).click();await idle(page);await expect(page.locator('#course-page')).toHaveValue('12');await expect(page.getByRole('tab',{selected:true})).toContainText('Edição 1');
 }finally{await context.setOffline(false);await ctx.close();}
});
