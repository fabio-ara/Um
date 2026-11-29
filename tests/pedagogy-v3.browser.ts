import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {localContext} from './local-context.ts';
import {courseFixture} from './course-fixture.ts';
const dir='.local/proofs/v3/pedagogy';
test('PED-F06–09/F16: aplicação e recuperação reais; mutante acessível é detectado',async({page})=>{
 test.setTimeout(60000);const ctx=await localContext({closePool:false}),f=await courseFixture(await ctx.account());
 const cases=JSON.parse(await readFile('docs/aceite-v3/casos-pedagogicos.json','utf8')).cases,sql=cases.find((c:any)=>c.id==='PED-F06').candidate,recall=cases.find((c:any)=>c.id==='PED-F07').candidate;
 try{
  const screens=[{...f.screens[0],title:sql.title,blocks:[{type:'table',headers:['nome','instituicao'],rows:sql.table.rows.map((r:any)=>[r.nome,r.instituicao])},{type:'code',language:'sql',code:sql.query}],activity:{...f.screens[1].activity!,id:uuid(),kind:'application',prompt:sql.prompt,correctOptionId:sql.correct_id,options:sql.options.map((o:any)=>({...o,feedback:({a:'Letras e Gestão são linhas excluídas: suas instituições não são IFSP.',b:'Redes e Sistemas pertencem a IFSP. SELECT pede nome; a ordem não foi especificada.',c:'IFSP é o valor de outra coluna: instituicao. O filtro usa essa coluna, mas SELECT pede nome.',d:'Os quatro cursos ignoram o filtro; somente as duas linhas de IFSP permanecem.'} as any)[o.id]}))}},
   {...f.screens[1],title:recall.visible_before_answer.title,activity:{...f.screens[1].activity!,prompt:recall.visible_before_answer.prompt,options:recall.visible_before_answer.options.map((o:any)=>({...o,feedback:({a:'SELECT define as colunas ou expressões devolvidas.',b:'FROM indica as tabelas ou relações de origem.',c:'WHERE mantém as linhas cuja condição é verdadeira.',d:'ORDER BY determina a ordem das linhas.'} as any)[o.id]})),correctOptionId:recall.correct_id}}];
  await f.call('course_draft_save',{operationId:uuid(),draftId:f.draftId,expectedRevision:2,screens,nextStep:'Conferir representações e estados antes/depois da resposta.'});await f.publish(3);
  const code=(await f.call('study_code_create',{operationId:uuid(),profileId:f.profileId,courseIds:[f.courseId],questionnaireIds:[]})).code;
  await page.setViewportSize({width:360,height:844});await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByLabel('Código de acesso',{exact:true}).press('Enter');await page.getByRole('button',{name:'Concursos',exact:true}).click();await page.getByRole('button',{name:/Concurso sintético/}).click();await page.getByRole('button',{name:'Abrir Banco de Dados',exact:true}).click();await page.locator('[data-action="c-topic"]').click();
  await expect(page.locator('.course-content h1')).toHaveText(sql.title);await expect(page.locator('table tbody tr')).toHaveCount(4);await expect(page.locator('.course-feedback')).toHaveCount(0);await mkdir(dir,{recursive:true});await page.screenshot({path:dir+'/application-before.png'});
  await page.getByLabel('Redes e Sistemas.',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).click();await expect(page.locator('.course-feedback')).toContainText('IFSP é o valor de outra coluna');await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();await page.screenshot({path:dir+'/application-correct.png'});
  await page.getByRole('button',{name:'Próxima tela'}).click();await expect(page.locator('.course-content h1')).toHaveText('Partes de uma consulta');await expect(page.locator('.course-feedback')).toHaveCount(0);
  const tree=await page.locator('body').ariaSnapshot();await expect(page.getByRole('radio',{name:'WHERE',exact:true})).toHaveCount(1);for(const line of tree.split('\n').filter(l=>l.includes('WHERE')))expect(line.trim()).toMatch(/^- (radio "WHERE"|text: WHERE)$/);expect(tree).not.toContain('WHERE filtra');expect(tree).not.toContain('Resposta correta');await page.screenshot({path:dir+'/recall-before.png'});
  // A deliberately defective DOM copy is inspected, never saved/published.
  const leaked=cases.find((c:any)=>c.id==='PED-F09').candidate.screen_reader_only_description;
  await page.locator('.course-content').evaluate((e,text)=>{const p=document.createElement('p');p.id='controlled-a11y-mutant';p.className='sr-only';p.textContent=text;e.prepend(p);},leaked);
  const mutantTree=await page.locator('.course-workspace').ariaSnapshot();expect(mutantTree).toContain(leaked);await page.locator('#controlled-a11y-mutant').evaluate(e=>e.remove());expect(await page.locator('.course-workspace').ariaSnapshot()).not.toContain(leaked);
  await page.getByLabel('WHERE',{exact:true}).check();await page.getByRole('button',{name:'Responder atividade'}).click();await expect(page.getByRole('heading',{name:'Resposta correta'})).toBeVisible();
  for(const text of ['SELECT define','FROM indica','WHERE mantém','ORDER BY determina'])await expect(page.locator('.course-feedback')).toContainText(text);await page.screenshot({path:dir+'/recall-correct.png'});
  await page.locator('.course-tab:has([aria-selected="true"]) [data-action="c-close"]').click();await expect(page.locator('.course-index')).toBeVisible();await page.locator('[data-action="c-topic"]').click();await expect(page.locator('.course-content h1')).toHaveText('Partes de uma consulta');await expect(page.locator('.course-feedback')).toContainText('FROM indica');
  const d=(await f.call('course_draft_create',{operationId:uuid(),courseId:f.courseId,expectedPublishedRevision:1,nextStep:'Introduzir defeito controlado só no rascunho de teste.'})).result.draftId;
  await f.call('course_draft_save',{operationId:uuid(),draftId:d,expectedRevision:1,screens:[{...screens[1],title:'WHERE filtra as linhas'}],nextStep:'Revisar associação antecipada.'});
  await f.call('course_production_complete',{operationId:uuid(),draftId:d,expectedRevision:2});await f.call('course_review_read',{operationId:uuid(),draftId:d,expectedRevision:2});
  const finding={findingId:uuid(),screenId:f.recallId,blocking:true,status:'open',evidence:'O título WHERE filtra as linhas fornece a associação solicitada antes da recuperação.',correction:'Retomar título informativo neutro e conferir a árvore acessível.'};
  await f.call('course_inspect',{operationId:uuid(),draftId:d,expectedRevision:2,report:{...await f.reportFor(2,d),findings:[finding]}});
  await expect(f.call('course_publish',{operationId:uuid(),draftId:d,expectedRevision:2})).rejects.toMatchObject({code:'REVIEW_REQUIRED'});
  expect((await f.call('course_get',{courseId:f.courseId})).package.revision).toBe(1);
  await writeFile(dir+'/proof.json',JSON.stringify({at:new Date().toISOString(),caseIds:['PED-F06','PED-F07','PED-F08','PED-F09','PED-F16'],beforeTree:tree,controlledMutantTree:mutantTree,defectiveTitlePublication:'rejected',previousEditionRemainedActive:true,limits:'A detecção semântica do título é o parecer escrito pelo coordenador; não é um classificador automático de pedagogia. Árvore acessível real; áudio não gravado.'},null,2));
 }finally{await ctx.close();}
});
