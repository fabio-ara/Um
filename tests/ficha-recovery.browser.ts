import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {repertoireType} from '../src/repertoire-question-bank.ts';

test.setTimeout(120000);test.use({actionTimeout:15000});
async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),account=await ctx.accountSession(),call=(t:any,a:any)=>execute(t,a,account.identity,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Ensaio guiado de recuperação'}})).result.profileId;
 const op=async(t:any,a:any)=>call(t,{profileId,operationId:uuid(),expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,...a});
 const login=async()=>{await page.addInitScript(s=>localStorage.setItem('um-auth-v1',JSON.stringify(s)),account.session);await page.goto('/');await page.getByRole('button',{name:'Meu repertório',exact:true}).click();};
 const read=async()=>{const rows=await call('repertoire_collection_list',{profileId});return call('ficha_get',{profileId,fichaId:rows.items.find((i:any)=>i.typeId==='comida')?.id??rows.items[0].id});};
 return {ctx,call,op,profileId,account,login,read};
}
const save=async(page:Page)=>{await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');await expect(page.locator('.ficha-root')).toHaveAttribute('aria-busy','false');};

test('uma pergunta reutilizável, duas ocasiões pela tela e exclusão somente da segunda resposta',async({page})=>{
 const f=await fixture(page);try{
  await f.login();await page.getByRole('heading',{name:'Minha coleção',exact:true}).waitFor();await page.getByRole('button',{name:'Adicionar',exact:true}).click();await page.getByRole('button',{name:/Gostos e interesses/}).click();await page.locator('[data-action=type][data-id=comida]').click();await page.locator('[data-field=value]').fill('Pão de milho fictício');await save(page);
  await page.getByRole('button',{name:'Criar minha pergunta',exact:true}).click();await page.getByLabel('Sua pergunta',{exact:true}).fill('Qual era a cor do cenário?');await page.getByText('Opções da pergunta',{exact:true}).click();await page.getByLabel('Onde oferecer esta pergunta',{exact:true}).selectOption('ficha');await page.getByRole('button',{name:'Salvar pergunta',exact:true}).click();
  for(const [color,label]of [['Azul','Primeiro ensaio'],['Verde','Segundo ensaio']]){
   await page.getByRole('button',{name:'Outra ocasião',exact:true}).click();await page.getByRole('button',{name:'Qual era a cor do cenário?',exact:true}).click();await page.locator('[data-field=value]').fill(color!);
   const details=page.locator('details').filter({has:page.locator('summary').filter({hasText:'Ocasião e contexto'})});if(!await page.getByLabel('Nome opcional da ocasião',{exact:true}).isVisible())await details.locator('summary').first().click();await page.getByLabel('Nome opcional da ocasião',{exact:true}).fill(label!);await save(page);
  }
  const before=await f.read(),answers=before.answers.filter((a:any)=>a.prompt==='Qual era a cor do cenário?');expect(answers.map((a:any)=>a.value)).toEqual(['Azul','Verde']);expect(new Set(answers.map((a:any)=>a.questionId)).size).toBe(1);expect(new Set(answers.map((a:any)=>a.occasionId)).size).toBe(2);
  await page.reload();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByLabel('Buscar em todo o repertório',{exact:true}).fill('Verde');await expect(page.locator('.ficha-collection .ui-list-item')).toHaveCount(1);await page.locator('.ficha-collection .ui-list-item').click();await expect(page.locator(`[data-action=select-occasion][data-id="${answers[1].occasionId}"]`)).toHaveAttribute('aria-pressed','true');await expect(page.locator(`[data-answer="${answers[1].id}"]`)).toBeFocused();
  await page.locator('[data-answer]').filter({hasText:'Verde'}).getByRole('button',{name:/^Mais opções da resposta:/}).click();await page.getByRole('button',{name:'Retirar resposta',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Retirar',exact:true}).click();await expect(page.locator('.ficha-root')).toHaveAttribute('aria-busy','false');
  const after=await f.read();expect(after.answers.filter((a:any)=>a.questionId===answers[0].questionId).map((a:any)=>a.value)).toEqual(['Azul']);expect(after.occasions).toHaveLength(2);
  const rows=await f.ctx.admin.query('select value,deleted_at from um.repertoire_answers where profile_id=$1 and question_id=$2 order by created_at',[f.profileId,answers[0].questionId]);expect(rows.rows.map(r=>r.value)).toEqual(['Azul','Verde']);expect(rows.rows[0].deleted_at).toBeNull();expect(rows.rows[1].deleted_at).not.toBeNull();
 }finally{await f.ctx.close();}
});

test('comparar aparelhos preserva texto local, vínculos remotos e cancela a exclusão rejeitada',async({page})=>{
 const f=await fixture(page);try{
  const fichaId=uuid(),answerId=uuid(),referenceId=uuid(),linkId=uuid(),t=repertoireType('comida');
  await f.op('ficha_answer_save',{fichaId,typeId:'comida',answerId,expectedRevision:0,questionId:t.initial.id,questionVersion:1,value:'Prato de ensaio',newSubject:{id:fichaId,label:'Prato de ensaio',kind:t.kind,collectionId:t.collectionId},references:[{id:referenceId,label:'Pessoa fictícia',kind:'pessoa',collectionId:'pessoas.pessoa'}],links:{upsert:[{id:linkId,referenceId,role:'preparou',time:{expression:'na infância'}}]}});
  await f.login();await page.locator('.ficha-collection .ui-list-item').filter({hasText:'Prato de ensaio'}).click();await page.getByRole('button',{name:'Corrigir identificação',exact:true}).click();await page.locator('[data-field=value]').fill('Texto corrigido no aparelho A');await page.locator('.ficha-link summary').click();await page.getByRole('button',{name:'Desvincular',exact:true}).click();
  await f.op('ficha_answer_save',{fichaId,answerId,expectedRevision:1,questionId:t.initial.id,questionVersion:1,value:'Texto do aparelho B',links:{upsert:[{id:linkId,referenceId,expectedRevision:1,role:'ensinou',time:{expression:'depois da mudança'}}]}});
  await page.getByRole('button',{name:'Salvar',exact:true}).click();await page.getByRole('button',{name:'Comparar versões',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('ensinou');await expect(page.getByRole('dialog')).toContainText('depois da mudança');
  await page.getByRole('dialog').getByLabel('Resposta',{exact:true}).selectOption('local');await page.getByRole('dialog').getByLabel('Papéis e vínculos',{exact:true}).selectOption('remote');await page.getByRole('button',{name:'Revisar escolhas',exact:true}).click();await save(page);
  const saved=await f.call('ficha_get',{profileId:f.profileId,fichaId});expect(saved.answers[0].value).toBe('Texto corrigido no aparelho A');expect(saved.answers[0].links).toHaveLength(1);expect(saved.answers[0].links[0].role).toBe('ensinou');expect(saved.answers[0].links[0].time.expression).toBe('depois da mudança');expect(saved.answers[0].original).toBe('Prato de ensaio');
 }finally{await f.ctx.close();}
});

test('sem rede e recibo perdido conservam intenção e efeito único depois de reabrir',async({page,context})=>{
 const f=await fixture(page);try{
  await f.login();await page.getByRole('heading',{name:'Minha coleção',exact:true}).waitFor();await page.getByRole('button',{name:'Adicionar',exact:true}).click();await page.getByRole('button',{name:/Gostos e interesses/}).click();await page.locator('[data-action=type][data-id=comida]').click();await page.locator('[data-field=value]').fill('Comida fictícia offline');await context.setOffline(true);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Envio pendente');expect((await f.call('repertoire_collection_list',{profileId:f.profileId})).total).toBe(0);
  await context.setOffline(false);await page.reload();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');
  const before=await f.read();expect(before.answers).toHaveLength(1);await page.getByRole('button',{name:'Corrigir identificação',exact:true}).click();await page.locator('[data-field=value]').fill('Comida fictícia revisada');
  let lost=false;await page.route('**/api/ficha_answer_save',async route=>{if(!lost){lost=true;await route.fetch();await route.abort('failed');}else await route.continue();});await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect.poll(async()=>(await f.read()).answers[0].value).toBe('Comida fictícia revisada');
  await page.reload();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();if(await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).isVisible()){await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await page.getByRole('button',{name:'Conferir envio pendente',exact:true}).click();await expect(page.locator('[data-ficha-status]')).toContainText('Gravação confirmada');}
  const final=await f.read();expect(final.answers).toHaveLength(1);expect(final.answers[0].id).toBe(before.answers[0].id);expect(final.answers[0].revision).toBe(2);expect(final.answers[0].original).toBe('Comida fictícia offline');
 }finally{await context.setOffline(false);await f.ctx.close();}
});
