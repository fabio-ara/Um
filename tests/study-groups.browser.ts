import {test,expect,type Page,type BrowserContext} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
import {execute} from '../src/service.ts';

async function shiftHostClock(context:BrowserContext,offsetMs:number){
 await context.addInitScript(({offsetMs})=>{
  const NativeDate=Date;
  const ShiftedDate:any=function(this:any,...args:any[]){
   return args.length?new (NativeDate as any)(...args):new NativeDate(NativeDate.now()+offsetMs);
  };
  ShiftedDate.now=()=>NativeDate.now()+offsetMs;
  ShiftedDate.prototype=NativeDate.prototype;
  Object.setPrototypeOf(ShiftedDate,NativeDate);
  (window as any).Date=ShiftedDate;
 },{offsetMs});
}

async function openSavedCourse(page:Page,courseId:string){
 await page.getByRole('button',{name:'Concursos',exact:true}).click();
 await page.locator('[data-action="contest"]').click();await page.locator('[data-action=discipline][data-discipline="Banco de Dados"]').click();await page.locator(`[data-action="open-course"][data-course="${courseId}"]`).click();
 await expect(page.locator('.course-index')).toBeVisible();
}
async function login(page:Page,credentials:{email:string;password:string},courseId:string){
 await page.goto('/');await page.getByRole('button',{name:'Conta',exact:true}).click();
 await page.getByLabel('E-mail',{exact:true}).fill(credentials.email);await page.getByLabel('Senha',{exact:true}).fill(credentials.password);
 await page.getByRole('button',{name:'Entrar',exact:true}).click();await openSavedCourse(page,courseId);
}
async function panel(page:Page){
 const details=page.locator('details.study-groups');await expect(details).toBeVisible();
 if(!await details.evaluate(el=>(el as HTMLDetailsElement).open))await details.locator('summary').click();
 return details;
}
test('três estudantes compartilham bloco, com extensões próprias, entrada tardia, reabertura, offline e saída',async({browser})=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),a=await ctx.accountSession(),b=await ctx.accountSession(),c=await ctx.accountSession();
 const f=await courseFixture(a.identity),g=await courseFixture(b.identity),h=await courseFixture(c.identity);
 const contextA=await browser.newContext(),contextB=await browser.newContext(),contextC=await browser.newContext();
 await Promise.all([shiftHostClock(contextA,120000),shiftHostClock(contextB,-120000)]);
 const call=(actor:any,name:any,args:any)=>execute(name,args,actor) as Promise<any>;
 let curriculum:string|undefined,groupId:string|undefined;
 try{
  const blockId=uuid(),sourceUrl='https://example.org/synthetic-group-scope';
  curriculum=(await call(a.identity,'curriculum_register',{operationId:uuid(),objective:{contest:'Concurso sintético',role:'Analista de Sistemas',discipline:'Banco de Dados',notice:'Edital sintético',noticeVersion:'1',curriculumVersion:uuid()},sources:[{url:sourceUrl,title:'Escopo sintético',version:'1',sha256:'f'.repeat(64)}],blocks:[{id:blockId,title:'Consultas',topicId:f.topicId,topicTitle:'Consultas SQL',objective:'Distinguir filtragem.',knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[],sourceUrls:[sourceUrl]}],publicStructureOnly:true})).result.curriculumVersionId;
  async function prepare(c:typeof f,extra:boolean){
   const screens=c.screens.map(s=>({...s,topicId:f.topicId,knowledgeIds:[f.knowledgeId],...(s.activity?{activity:{...s.activity,knowledgeId:f.knowledgeId}}:{})}));
   if(extra)screens.push({...screens[0],id:uuid(),title:'Outra comparação sintética'});
   const screenIds=screens.map(s=>s.id),plan={...c.plan,topics:[{...c.plan.topics[0],id:f.topicId,screenIds}],curriculumVersionId:curriculum,learningBlocks:[{id:blockId,title:'Consultas',topicId:f.topicId,screenIds,knowledgeIds:[f.knowledgeId],prerequisiteBlockIds:[]}]};
   await c.call('course_draft_save',{operationId:uuid(),draftId:c.draftId,expectedRevision:2,plan,screens,nextStep:'Revisar fixture técnica do estudo conjunto.'});await c.publish(3);
  }
  await prepare(f,false);
  const pageA=await contextA.newPage(),pageB=await contextB.newPage();await login(pageA,a.credentials,f.courseId);
  await panel(pageA);await pageA.locator('#group-name').fill('Pessoa A');await pageA.locator('#group-title').fill('Grupo sintético UI');
  const created=pageA.waitForResponse(r=>r.url().endsWith('/api/group_create')&&r.request().method()==='POST');await pageA.locator('[data-action="c-group-create"]').click();
  groupId=(await(await created).json()).data.result.groupId;expect(groupId).toBeTruthy();
  await expect(pageA.locator('details.study-groups')).toContainText('Grupo sintético UI');await panel(pageA);
  await pageA.locator('[data-action="c-group-invite"]').click();await panel(pageA);
  const tokenInput=pageA.getByLabel('Código para compartilhar',{exact:true});await expect(tokenInput).toBeVisible();const token=await tokenInput.inputValue();expect(token).toHaveLength(48);
 let claimHeld=false,releaseClaim=()=>{};
 await pageA.route('**/api/group_position_claim',async route=>{
  if(claimHeld){await route.continue();return;}
  claimHeld=true;const response=await route.fetch();
  await new Promise<void>(resolve=>{releaseClaim=resolve;});
  await route.fulfill({response}).catch(()=>{});
 });
  await pageA.locator('[data-action="c-topic"]').click();await pageA.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('2');
 await expect.poll(()=>claimHeld).toBe(true);
 await pageA.evaluate(()=>{
  (window as any).__nativeHasFocus=document.hasFocus.bind(document);
  Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false});
  window.dispatchEvent(new Event('blur'));
 });
 await expect.poll(()=>pageA.evaluate(()=>document.hasFocus())).toBe(false);
 releaseClaim();await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants[0].position?.online;}).toBe(false);
 await pageA.evaluate(()=>{
  Object.defineProperty(document,'hasFocus',{configurable:true,value:(window as any).__nativeHasFocus});
  window.dispatchEvent(new Event('focus'));
 });await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants[0].position?.online;}).toBe(true);await pageA.unroute('**/api/group_position_claim');
 const memberA=(await call(a.identity,'group_get',{groupId})).participants[0].memberId;
 await call(a.identity,'group_position_claim',{operationId:uuid(),memberId:memberA,leaseId:uuid()});
 await pageA.getByRole('button',{name:'Tela anterior',exact:true}).click();await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('1');
 await expect(pageA.locator('.course-group-status')).toContainText('Outra aba ou dispositivo compartilha sua posição.');
 await pageA.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants[0].position?.online;}).toBe(true);
 await pageA.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('2');
  // O segundo autor prepara e publica depois que o primeiro já começou.
  await prepare(g,true);await login(pageB,b.credentials,g.courseId);await panel(pageB);
  await pageB.locator('#group-name').fill('Pessoa B');await pageB.locator('#group-token').fill(token);await pageB.locator('[data-action="c-group-join"]').click();
  await expect(pageB.locator('details.study-groups')).toContainText('Grupo sintético UI');await pageB.locator('[data-action="c-topic"]').click();
  await expect(pageB.getByLabel('Página',{exact:true})).toHaveValue('1');
  await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants.filter((p:any)=>p.position?.learningBlockId===blockId).length;}).toBe(2);
  const shared=await call(a.identity,'group_get',{groupId});expect(shared.participants.map((p:any)=>p.position.totalScreens).sort()).toEqual([2,3]);
  expect(JSON.stringify(shared.participants)).not.toContain(g.profileId);expect(JSON.stringify(shared.participants)).not.toContain(g.courseId);expect(JSON.stringify(shared.participants)).not.toContain('correctOptionId');
  await expect(pageB.locator('.course-group-status')).toContainText('mesmo bloco');
  await pageA.getByRole('button',{name:'Tela anterior',exact:true}).click();await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('1');
  await prepare(h,false);let pageC=await contextC.newPage();await login(pageC,c.credentials,h.courseId);await panel(pageC);
  await pageC.locator('#group-name').fill('Pessoa C');await pageC.locator('#group-token').fill(token);await pageC.locator('[data-action="c-group-join"]').click();
  await expect(pageC.locator('details.study-groups')).toContainText('Grupo sintético UI');await pageC.locator('[data-action="c-topic"]').click();
  await expect(pageC.getByLabel('Página',{exact:true})).toHaveValue('1');
  await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants.filter((p:any)=>p.position?.learningBlockId===blockId).length;}).toBe(3);
  const sharedWithThird=await call(a.identity,'group_get',{groupId});expect(sharedWithThird.participants.map((p:any)=>p.position.totalScreens).sort()).toEqual([2,2,3]);
  await expect(pageC.locator('.course-group-status')).toContainText('mesmo bloco');
  await pageC.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(pageC.getByLabel('Página',{exact:true})).toHaveValue('2');
  await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('1');
  await pageC.close();pageC=await contextC.newPage();await pageC.goto('/');await openSavedCourse(pageC,h.courseId);await panel(pageC);
  await expect(pageC.locator('details.study-groups')).toContainText('Grupo sintético UI');await pageC.locator('[data-action="c-topic"]').click();
  await expect(pageC.getByLabel('Página',{exact:true})).toHaveValue('2');
  const beforeThirdLeave=(await h.call('course_study_get',{courseId:h.courseId})).data;
  await pageC.getByRole('tab',{name:'Índice',exact:true}).click();await panel(pageC);await pageC.locator('[data-action="c-group-leave"]').click();
  await expect(pageC.locator('details.study-groups')).not.toContainText('Grupo sintético UI');
  expect((await call(a.identity,'group_get',{groupId})).participants).toHaveLength(2);
  expect((await h.call('course_get',{courseId:h.courseId})).package.screens).toHaveLength(2);
  expect((await h.call('course_study_get',{courseId:h.courseId})).data).toEqual(beforeThirdLeave);
  await pageC.locator('[data-action="c-topic"]').click();await expect(pageC.getByLabel('Página',{exact:true})).toHaveValue('2');
  await contextA.setOffline(true);await expect(pageA.locator('.course-group-status')).toContainText('última posição conhecida');
  // O estudo individual permanece navegável; avançar não espera o grupo.
  await pageA.getByRole('button',{name:'Próxima tela',exact:true}).click();await expect(pageA.getByLabel('Página',{exact:true})).toHaveValue('2');
  const before=(await g.call('course_study_get',{courseId:g.courseId})).data;
  await pageB.getByRole('tab',{name:'Índice',exact:true}).click();
  await expect.poll(async()=>{const s=await call(a.identity,'group_get',{groupId});return s.participants.find((p:any)=>p.name==='Pessoa B')?.position?.online;}).toBe(false);
  await panel(pageB);await pageB.locator('[data-action="c-group-leave"]').click();
  await expect(pageB.locator('details.study-groups')).not.toContainText('Grupo sintético UI');expect((await call(a.identity,'group_get',{groupId})).participants).toHaveLength(1);
  expect((await g.call('course_get',{courseId:g.courseId})).package.screens).toHaveLength(3);expect((await g.call('course_study_get',{courseId:g.courseId})).data).toEqual(before);
  await pageB.locator('[data-action="c-topic"]').click();await expect(pageB.getByLabel('Página',{exact:true})).toHaveValue('1');
 }finally{
  await contextA.close();await contextB.close();await contextC.close();
  try{if(curriculum){await ctx.admin.query('delete from um.study_groups where curriculum_version_id=$1',[curriculum]);await ctx.admin.query('delete from um.curriculum_versions where id=$1',[curriculum]);}}finally{await ctx.close();}
 }
});
