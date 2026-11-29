import {openStudies} from './navigation-helpers.ts';
import {test,expect,type Page} from '@playwright/test';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
test.use({launchOptions:{args:['--disable-gpu']}});
const dir='.local/proofs/contest-v3/browser';
async function act(page:Page,action:string){await page.locator(`[data-action="${action}"]`).click();if(action==='c-home')await expect(page.locator('#profile')).toBeVisible();else await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.locator('.course-content [role="alert"]')).toHaveCount(0);}
const geometry=(page:Page)=>page.evaluate(()=>Object.fromEntries(['course-header','course-tabbar','course-footer'].map(c=>{const r=document.querySelector('.'+c)!.getBoundingClientRect();return [c,{x:r.x,y:r.y,width:r.width,height:r.height}];})));
function stable(a:any,b:any){for(const k of Object.keys(a))for(const n of ['x','y','width','height'])expect(Math.abs(a[k][n]-b[k][n]),`${k}.${n}`).toBeLessThanOrEqual(1);}

test('pilotos v3: leitura das 67 telas, dois perfis, retomada, fontes e geometria real',async({page,context})=>{
 test.setTimeout(600000);test.skip(process.env.UM_CONTEST_PROOF!=='1','Exige pilotos sintéticos locais publicados.');
 // Pace the real requests below the unchanged 240/minute account limit.
 // No response is intercepted or manufactured; every operation reaches the API.
 let nextRequest=0;await page.route('**/api/**',async route=>{const at=Math.max(Date.now(),nextRequest);nextRequest=at+300;await new Promise(r=>setTimeout(r,Math.max(0,at-Date.now())));await route.continue();});
 const demo=JSON.parse(await readFile('.local/contest-v3.json','utf8'));expect(demo.published).toBe(true);await mkdir(dir,{recursive:true});
 const reads=await Promise.all([0,1,2].map(async i=>JSON.parse(await readFile(`.local/proofs/contest-v3/read-${i}.json`,'utf8'))));
 const proof:any={at:new Date().toISOString(),kind:'Chrome real, pilotos sintéticos locais',screens:[],geometry:[],recall:[]};
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('heading',{name:'Entrar no Um'})).toBeVisible();await page.screenshot({path:dir+'/entry.png'});
 await page.getByRole('button',{name:'Entrar na conta',exact:true}).click();await page.getByLabel('E-mail',{exact:true}).fill(demo.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(demo.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
 await openStudies(page);await expect(page.locator('#profile')).toBeVisible();
 for(const i of [0,2,1]){
  const c=demo.courses[i],read=reads[i],byId=new Map<string,any>(read.items.map((x:any)=>[x.id,x.body]));
  await page.locator('#profile').selectOption(c.profileId);await page.locator(`[data-action="open-course"][data-course="${c.courseId}"]`).click();await expect(page.locator('.course-index')).toBeVisible();await page.screenshot({path:`${dir}/index-${i}.png`});
  for(const topic of read.plan.topics){
   await page.locator(`[data-action="c-topic"][data-topic="${topic.id}"]`).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
   // Re-running a proof resumes the persisted position; move backwards visibly.
   await expect(page.locator('.course-position')).toHaveText(new RegExp(`^\\d+ / ${topic.screenIds.length}$`));
   for(let back=0;back<topic.screenIds.length&&!(await page.locator('.course-position').innerText()).startsWith('1 /');back++)await act(page,'c-prev');
   await expect(page.locator('.course-position')).toHaveText(`1 / ${topic.screenIds.length}`);
   for(const [n,id] of topic.screenIds.entries()){
    const s=byId.get(id);await expect(page.locator('.course-content h1')).toHaveText(s.title);await expect(page.locator('.course-position')).toHaveText(`${n+1} / ${topic.screenIds.length}`);
    const before=await geometry(page);await page.locator('.course-reading').evaluate(e=>{e.scrollTop=e.scrollHeight;});stable(before,await geometry(page));
    if(s.activity){
     if(s.activity.kind==='recall'&&await page.locator('.course-feedback').count()===0){
      const ax=await page.locator('.course-content').ariaSnapshot();expect(ax).not.toContain('✓');expect(ax).not.toContain('Resposta correta');expect(ax).not.toContain(s.activity.options.find((o:any)=>o.id===s.activity.correctOptionId).feedback);proof.recall.push({course:i,screenId:id,title:s.title,treeBeforeAttempt:ax});
     }
     await page.locator(`input[name="answer"][value="${s.activity.correctOptionId}"]`).check();await act(page,'c-answer');await expect(page.getByRole('heading',{name:'Resposta correta',exact:true})).toBeVisible();
     for(const o of s.activity.options)await expect(page.locator('.course-feedback')).toContainText(o.feedback);stable(before,await geometry(page));
    }
    await page.locator('.course-reading').evaluate(e=>{e.scrollTop=0;});await page.screenshot({path:`${dir}/screen-${i}-${c.correct.findIndex((x:any)=>x.id===id)}.png`});
    proof.screens.push({course:i,screenId:id,hash:read.items.find((x:any)=>x.id===id).hash,title:s.title,feedback:s.activity?'all alternatives':'no activity'});await act(page,'c-next');
   }
   await expect(page.locator('.course-index')).toBeVisible();
  }
  await expect(page.getByText('100% percorrido',{exact:true})).toBeVisible();await page.screenshot({path:`${dir}/complete-${i}.png`});
  if(i===2){
   const topic=read.plan.topics[0];await page.locator(`[data-action="c-topic"][data-topic="${topic.id}"]`).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.locator('.course-content h1')).toHaveText('Retomar uma ideia');await expect(page.locator('.course-feedback')).toBeVisible();
   await act(page,'c-index');await page.locator(`[data-action="c-topic"][data-topic="${topic.id}"]`).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
   const names=await page.getByRole('tab').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));expect(new Set(names).size).toBe(names.length);
   await expect(page.locator('.course-tab-name').filter({hasText:/^[123] · Consultas SQL$/})).toHaveCount(3);
   for(const width of [320,360,390,480,1280]){
    await page.setViewportSize({width,height:844});const base=await geometry(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${dir}/tabs-${width}.png`});await act(page,'c-prev');stable(base,await geometry(page));
    await page.locator('[data-action="c-source"]').first().click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');stable(base,await geometry(page));
    await expect(page.locator('.course-content table')).toHaveCount(3);
    await expect(page.locator('.course-content pre code')).toContainText('SELECT nome, instituicao');
    await expect(page.locator('.course-content')).not.toContainText('"headers"');
    await expect(page.locator('.course-content')).not.toContainText('sql-table');
    proof.sourcePresentation={tables:3,sqlCode:true,technicalSerializationAbsent:true};
    await page.screenshot({path:`${dir}/source-${width}.png`});
    await page.locator('.course-tab:has([aria-selected="true"]) [data-action="c-close"]').click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.getByRole('button',{name:'Tela anterior',exact:true})).toBeVisible();
    const selected=page.locator('.course-tab:has([aria-selected="true"])');const close=await selected.locator('[data-action="c-close"]').boundingBox(),strip=await page.locator('.course-tabs').boundingBox();expect(close!.x).toBeGreaterThanOrEqual(strip!.x-1);expect(close!.x+close!.width).toBeLessThanOrEqual(strip!.x+strip!.width+1);proof.geometry.push({width,base,after:await geometry(page)});await act(page,'c-next');
   }
   await page.setViewportSize({width:320,height:844});await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:dir+'/font200-320.png'});const enlarged=await geometry(page);const subtitle=await page.locator('.course-tab:has([aria-selected="true"]) small').boundingBox();expect(subtitle!.y+subtitle!.height).toBeLessThanOrEqual(enlarged['course-tabbar'].y+enlarged['course-tabbar'].height);await act(page,'c-prev');stable(enlarged,await geometry(page));expect(enlarged['course-footer'].y+enlarged['course-footer'].height).toBeLessThanOrEqual(845);
   await page.getByRole('tab').first().focus();await page.keyboard.press('ArrowRight');await expect(page.getByRole('tab').nth(1)).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected','true');await page.evaluate(()=>document.documentElement.style.fontSize='');
   const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2});await page.screenshot({path:dir+'/zoom200.png'});expect(await page.evaluate(()=>visualViewport!.scale)).toBe(2);await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await cdp.detach();
   await page.setViewportSize({width:390,height:300});const keyboard=await geometry(page);expect(keyboard['course-footer'].y+keyboard['course-footer'].height).toBeLessThanOrEqual(301);await page.screenshot({path:dir+'/short-viewport.png'});await page.setViewportSize({width:390,height:844});
   while(await page.getByRole('tab').count()){await page.locator('[data-action="c-close"]').last().click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');}await expect(page.locator('.course-index')).toBeVisible();
  }
  await act(page,'c-home');await expect(page.locator('#profile')).toBeVisible();
 }
 expect(proof.screens).toHaveLength(67);await writeFile(dir+'/proof.json',JSON.stringify(proof,null,2)+'\n');
});
