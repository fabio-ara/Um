import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {naturalViewBank,naturalFields,naturalBank} from '../src/natural-bank.ts';
import {mkdir} from 'node:fs/promises';
test.setTimeout(120000);
test.use({actionTimeout:15000});
async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética — percurso legível'}})).result.profileId;
 const access=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch);
 const login=async(p=page)=>{await p.goto('/');await p.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await p.getByLabel('Código de acesso',{exact:true}).fill(access.code);await p.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(p.locator('.study-areas')).toBeVisible();};
 const open=async(p=page)=>{await p.getByRole('button',{name:'Conta',exact:true}).click();await p.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(p.locator('.natural-reading')).toBeVisible();};
 await login();await open();return {ctx,profileId,call,epoch,open,login};
}
async function save(page:Page){await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await expect(page.locator('[data-concrete-error]')).toBeEmpty();}
async function add(page:Page,labels:string[]){await page.getByRole('button',{name:'Adicionar',exact:true}).click();for(const [index,label] of labels.entries()){if(index)await page.getByRole('button',{name:'Adicionar outro nome',exact:true}).click();await page.locator('[data-row]').nth(index).fill(label);}await save(page);}

test('abrir repertório após mudança remota mantém a navegação e carrega a memória atual',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Conta',exact:true}).click();
  await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',rows:[{id:uuid(),label:'Prato acrescentado em outro aparelho',expectedRevision:0}]});
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await expect(page.locator('.natural-reading')).toBeVisible();
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();
  await expect(page.getByRole('button',{name:'Prato acrescentado em outro aparelho',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Concursos',exact:true})).toHaveCount(0);
 }finally{await f.ctx.close();}
});
test('descoberta: três pratos e três músicas, ler e alterar um detalhe sem entrevista ou manual',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('[data-row]')).toHaveCount(0);
  await add(page,['Arroz com ervilhas','Sopa','Bolo']);await expect(page.locator('[data-row]')).toHaveCount(0);await expect(page.locator('.natural-saved-card')).toHaveCount(3);
  await page.getByRole('button',{name:'Arroz com ervilhas',exact:true}).click();await expect(page.locator('textarea')).toHaveCount(0);
  await page.getByRole('button',{name:'Acrescentar relato',exact:true}).click();await page.locator('[data-concrete-field]').fill('Uso ervilhas e levo ao forno por vinte minutos.');await save(page);
  await expect(page.locator('.natural-story')).toContainText('vinte minutos');await page.getByRole('button',{name:'Editar / Acrescentar',exact:true}).click();await page.locator('[data-concrete-field]').fill('Uso ervilhas e levo ao forno por quinze minutos.');await save(page);
  await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await expect(page.getByRole('button',{name:'Arroz com ervilhas',exact:true})).toContainText('quinze minutos');
  await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();await page.getByRole('button',{name:'Música',exact:true}).click();await add(page,['Horizonte','Caminho de casa','Noite clara']);await expect(page.locator('.natural-saved-card')).toHaveCount(3);
  expect((await f.ctx.admin.query('select count(*)::int n from um.guided_references where profile_id=$1',[f.profileId])).rows[0].n).toBe(6);
 }finally{await f.ctx.close();}
});
for(const theme of [...naturalViewBank.themes,{id:'common',label:'Outras coisas'}])test('tema '+theme.id+': escrever, ler, teclado e 200% sem campos adicionais',async({page})=>{
 const f=await fixture(page);await mkdir('.local/readable-browser',{recursive:true});try{
   await page.getByRole('button',{name:theme.label,exact:true}).click();const name='Exemplo sintético — '+theme.label;await add(page,[name]);await page.getByRole('button',{name,exact:true}).click();await expect(page.locator('h1')).toBeFocused();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Acrescentar relato',exact:true})).toBeFocused();await page.keyboard.press('Enter');
   const collection=theme.id==='common'?'common.livre':naturalViewBank.primary_collection_by_theme[theme.id],field=naturalFields(collection)[0];await expect(page.locator('textarea')).toHaveCount(1);await page.locator('[data-concrete-field]').fill('Relato sintético com acentos, “aspas” e &.');await save(page);await expect(page.locator('.natural-story')).toHaveText('Relato sintético com acentos, “aspas” e &.');
   await page.setViewportSize({width:320,height:850});await page.evaluate(()=>document.documentElement.style.fontSize='200%');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByRole('button',{name:'Editar / Acrescentar',exact:true})).toHaveAccessibleName('Editar / Acrescentar');await page.screenshot({path:'.local/readable-browser/theme-'+theme.id+'.png',fullPage:true});await page.evaluate(()=>document.documentElement.style.fontSize='');
   await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await expect(page.getByRole('button',{name,exact:true})).toBeFocused();await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});
test('dois aparelhos: relato confirmado é retomado, e conflito mantém o rascunho do primeiro',async({page,browser})=>{
 const f=await fixture(page),second=await browser.newContext(),p2=await second.newPage();try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await add(page,['Prato entre aparelhos']);await page.getByRole('button',{name:'Prato entre aparelhos',exact:true}).click();await page.getByRole('button',{name:'Acrescentar relato',exact:true}).click();await page.locator('[data-concrete-field]').fill('Primeira versão');await save(page);
  await f.login(p2);await f.open(p2);await p2.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await p2.getByRole('button',{name:'Prato entre aparelhos',exact:true}).click();await expect(p2.locator('.natural-story')).toHaveText('Primeira versão');
  await page.locator('[data-concrete="edit-main"]').click();await page.locator('[data-concrete-field]').fill('Rascunho do primeiro');await p2.locator('[data-concrete="edit-main"]').click();await p2.locator('[data-concrete-field]').fill('Confirmado no segundo');await save(p2);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-concrete-error]')).not.toBeEmpty();
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.locator('main')).toContainText('Confirmado no segundo');await expect(page.locator('[data-concrete-field]')).toHaveValue('Rascunho do primeiro');await page.locator('[data-concrete="reconcile"]').click();await save(page);await expect(page.locator('.natural-story')).toHaveText('Rascunho do primeiro');
 }finally{await second.close();await f.ctx.close();}
});
test('QFP: rascunho volta intacto, edição offline, privacidade e associação escolhida sem grants',async({page,context})=>{
 const f=await fixture(page);try{
  const itemId=uuid();await f.call('memory_save',{operationId:uuid(),profileId:f.profileId,itemId,questionKey:'QFP-12',kind:'context',expectedRevision:0,expectedEpoch:await f.epoch(),state:'answered',value:'Lembrança sintética sem classificação',privateOnly:true});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await add(page,['Item para associação explícita']);await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();await page.getByRole('button',{name:'Outros relatos salvos',exact:true}).click();await page.locator('[data-concrete="open-response"]').click();await page.getByRole('button',{name:'Editar',exact:true}).click();await page.getByLabel('Seu relato',{exact:true}).fill('Rascunho ainda não confirmado');await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await page.locator('[data-concrete="open-response"]').click();await page.getByRole('button',{name:'Editar',exact:true}).click();await expect(page.getByLabel('Seu relato',{exact:true})).toHaveValue('Rascunho ainda não confirmado');
  await context.setOffline(true);await save(page);await expect(page.locator('main')).toContainText('Aguardando sincronização');await context.setOffline(false);await expect.poll(async()=>(await f.ctx.admin.query('select value from um.memory_items where id=$1',[itemId])).rows[0].value,{timeout:30000}).toBe('Rascunho ainda não confirmado');
  await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await page.locator('[data-concrete="open-response"]').click();await page.getByRole('button',{name:'Privacidade',exact:true}).click();await expect(page.getByRole('checkbox')).toBeChecked();await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await page.getByRole('button',{name:'Histórico',exact:true}).click();await page.getByRole('button',{name:'Organizar relato',exact:true}).click();await page.getByRole('button',{name:'Item para associação explícita',exact:true}).click();await expect(page.getByRole('heading',{name:'Outros relatos salvos',exact:true})).toBeVisible();
  expect((await f.ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[f.profileId])).rows[0].n).toBe(0);expect((await f.ctx.admin.query('select private_only from um.memory_items where id=$1',[itemId])).rows[0].private_only).toBe(true);
 }finally{await context.setOffline(false);await f.ctx.close();}
});
test('frase antiga aparece sob o prato; edição altera somente a resposta canônica',async({page})=>{
 const f=await fixture(page);try{
  const old=uuid(),itemId=uuid(),dish=uuid();
  await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId:old,itemId,expectedRevision:0,expectedEpoch:await f.epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],old).variantId,state:'answered',value:'Gosto de arroz de forno, que leva ervilhas.',privateOnly:true});
  await f.call('concrete_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:concreteBank.bank_id,bankVersion:2,collectionId:'coz_pratos',rows:[{id:dish,label:'Arroz de forno',expectedRevision:0}]});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('.natural-saved-card')).toHaveCount(1);await page.getByRole('button',{name:'Arroz de forno',exact:true}).click();await expect(page.locator('.natural-story')).toHaveText('Gosto de arroz de forno, que leva ervilhas.');
  await page.getByRole('button',{name:'Editar / Acrescentar',exact:true}).click();await page.getByLabel('Seu relato',{exact:true}).fill('Gosto de arroz de forno, que leva ervilhas e cenoura.');await save(page);await expect(page.locator('.natural-story')).toContainText('ervilhas e cenoura');
  const rows=(await f.ctx.admin.query('select id,value,revision,private_only from um.memory_items where profile_id=$1 order by id',[f.profileId])).rows;expect(rows).toHaveLength(2);expect(rows.find(r=>r.id===itemId)).toMatchObject({revision:2,private_only:true,value:'Gosto de arroz de forno, que leva ervilhas e cenoura.'});
  expect((await f.ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[f.profileId])).rows[0].n).toBe(0);
  await page.getByRole('button',{name:'Conta',exact:true}).click();
  // Resume the exact kind of source route saved by the previous client before
  // its card became grouped. This must read the statement, not an empty form.
  await page.evaluate(async({profileId,referenceId})=>{const offlineUrl='/src/web/offline.ts',sessionUrl='/src/web/code-session.ts';const {openOffline}=await import(offlineUrl),{getCodeSession}=await import(sessionUrl);const store=await openOffline(getCodeSession().sessionId,profileId);try{const workspace=await store.record('natural-workspace:1') as any;workspace.route={view:'detail',collectionId:'cozinha.comida',referenceId};await store.putRecord('natural-workspace:1',workspace);}finally{store.close();}},{profileId:f.profileId,referenceId:old});
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('.natural-story')).toHaveText('Gosto de arroz de forno, que leva ervilhas e cenoura.');await expect(page.getByRole('button',{name:'Editar / Acrescentar',exact:true})).toBeVisible();
 }finally{await f.ctx.close();}
});
test('relato antigo: confirmação offline não apaga uma edição posterior ao envio',async({page,context})=>{
 const f=await fixture(page);try{
  const referenceId=uuid(),itemId=uuid();await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId,itemId,expectedRevision:0,expectedEpoch:await f.epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],referenceId).variantId,state:'answered',value:'Gosto de sopa, que leva cenoura.',privateOnly:true});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Gosto de sopa, que leva cenoura.',exact:true}).click();await page.locator('[data-concrete="edit-main"]').click();await context.setOffline(true);await page.getByLabel('Seu relato',{exact:true}).fill('Gosto de sopa, que leva ervilhas.');await save(page);await page.getByLabel('Seu relato',{exact:true}).fill('Gosto de sopa, que leva ervilhas e cenoura.');await context.setOffline(false);
  await expect.poll(async()=>(await f.ctx.admin.query('select revision from um.memory_items where id=$1',[itemId])).rows[0].revision,{timeout:30000}).toBe(2);await page.getByRole('button',{name:'Voltar ao relato',exact:true}).click();await page.getByRole('button',{name:'Voltar à lista',exact:true}).click();await page.getByRole('button',{name:'Gosto de sopa, que leva ervilhas.',exact:true}).click();await page.locator('[data-concrete="edit-main"]').click();await expect(page.getByLabel('Seu relato',{exact:true})).toHaveValue('Gosto de sopa, que leva ervilhas e cenoura.');await save(page);await expect(page.locator('.natural-story')).toHaveText('Gosto de sopa, que leva ervilhas e cenoura.');expect((await f.ctx.admin.query('select revision from um.memory_items where id=$1',[itemId])).rows[0].revision).toBe(3);
 }finally{await context.setOffline(false);await f.ctx.close();}
});
test('associação escolhida: editar um campo natural mantém a fonte e a privacidade originais',async({page})=>{
 const f=await fixture(page);try{
  const sourceId=uuid(),targetId=uuid();await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',rows:[{id:sourceId,label:'Nome alternativo',expectedRevision:0},{id:targetId,label:'Prato principal',expectedRevision:0}]});
  await f.call('natural_details_save',{operationId:uuid(),profileId:f.profileId,referenceId:sourceId,expectedEpoch:await f.epoch(),expectedRevision:1,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',details:{selected:[],fields:{'comida.detail':'Uma parte que já estava salva'},common:{}},privateFields:['comida.detail']});
  const source=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:sourceId}),target=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:targetId});const label=source.items.find((i:any)=>i.provenance.questionId==='identity.label');await f.call('natural_presentation_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),sourceItemId:label.id,sourceRevision:label.revision,targetReferenceId:targetId,targetLabelRevision:target.items[0].revision,expectedRevision:0,decision:'together'});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Prato principal',exact:true}).click();await page.locator('[data-concrete="edit-main"]').click();const original=source.items.find((i:any)=>i.provenance.fieldId==='comida.detail');await page.locator(`[data-concrete="edit-piece"][data-item="${original.id}"]`).click();await page.locator('[data-concrete-field]').fill('Somente esta parte foi corrigida');await save(page);await expect(page.getByRole('heading',{name:'Prato principal',exact:true})).toBeVisible();await expect(page.locator('.natural-story').last()).toHaveText('Somente esta parte foi corrigida');
  const after=(await f.call('natural_reference_get',{profileId:f.profileId,referenceId:sourceId})).items.find((i:any)=>i.id===original.id);expect(after.private_only).toBe(true);expect(after.revision).toBe(2);expect((await f.call('natural_reference_get',{profileId:f.profileId,referenceId:targetId})).items).toHaveLength(1);
 }finally{await f.ctx.close();}
});
