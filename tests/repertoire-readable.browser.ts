import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {guidedBank,presentedQuestion} from '../src/guided-bank.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {naturalViewBank,naturalBank} from '../src/natural-bank.ts';
import {fixture,save,add,edit,list,themes,more} from './repertoire-browser-fixture.ts';
test.setTimeout(120000);test.use({actionTimeout:15000});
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

test('três pratos e três músicas: só dois relatos, nomes identificáveis, editar e retomar',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await add(page,['Arroz com ervilhas','Sopa','Bolo']);await expect(page.locator('.natural-saved-card')).toHaveCount(3);
  await page.getByRole('button',{name:'Arroz com ervilhas',exact:true}).click();await edit(page);await page.locator('[data-entry-field="comida.detail"]').fill('Uso ervilhas e levo ao forno por vinte minutos.');await save(page);await edit(page);await page.locator('[data-entry-field="comida.detail"]').fill('Uso ervilhas e levo ao forno por quinze minutos.');await save(page);
  await themes(page);await page.getByRole('button',{name:'Música',exact:true}).click();await add(page,['Horizonte','Caminho de casa','Noite clara']);await page.getByRole('button',{name:'Horizonte',exact:true}).click();await edit(page);await page.locator('[data-entry-field="musica.detail"]').fill('Lembro uma tarde ouvindo esta música.');await save(page);await themes(page);
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.getByRole('button',{name:'Arroz com ervilhas',exact:true})).toContainText('quinze minutos');await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.locator('.natural-saved-card')).toHaveCount(3);
  expect((await f.ctx.admin.query('select count(*)::int n from um.guided_references where profile_id=$1',[f.profileId])).rows[0].n).toBe(6);expect((await f.ctx.admin.query("select count(*)::int n from um.memory_items where profile_id=$1 and provenance->>'fieldId' in ('comida.detail','musica.detail') and guided_active",[f.profileId])).rows[0].n).toBe(2);
 }finally{await f.ctx.close();}
});
for(const theme of [...naturalViewBank.themes,{id:'common',label:'Outras coisas'}])test('tema '+theme.id+': nome basta; acrescentar memória não abre uma entrevista',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:theme.label,exact:true}).click();const name='Exemplo sintético — '+theme.label;await add(page,[name]);await page.getByRole('button',{name,exact:true}).click();await expect(page.locator('h1')).toBeFocused();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Editar',exact:true})).toBeFocused();await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Acrescentar lembrança',exact:true})).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('input,textarea,select')).toHaveCount(1);await page.locator('[data-new-memory]').fill('Relato sintético com acentos, “aspas” e &.');await save(page);await expect(page.locator('.natural-story')).toHaveText('Relato sintético com acentos, “aspas” e &.');await list(page);await expect(page.getByRole('button',{name,exact:true})).toBeFocused();
 }finally{await f.ctx.close();}
});

test('dois aparelhos: conflito mantém nome, relato e versão anterior até a decisão',async({page,browser})=>{
 const f=await fixture(page),context=await browser.newContext(),p2=await context.newPage();try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await add(page,['Prato entre aparelhos']);await page.getByRole('button',{name:'Prato entre aparelhos',exact:true}).click();await edit(page);await page.locator('[data-entry-field="comida.detail"]').fill('Primeira versão');await save(page);
  await f.login(p2);await f.open(p2);await p2.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await p2.getByRole('button',{name:'Prato entre aparelhos',exact:true}).click();await edit(page);await page.locator('[data-entry-field="comida.detail"]').fill('Rascunho do primeiro');await edit(p2);await p2.locator('[data-entry-field="comida.detail"]').fill('Confirmado no segundo');await save(p2);await page.getByRole('button',{name:'Salvar',exact:true}).click();await expect(page.locator('[data-concrete-error]')).not.toBeEmpty();
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.locator('main')).toContainText('Confirmado no segundo');await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveValue('Rascunho do primeiro');await page.locator('[data-concrete="reconcile"]').click();await save(page);await expect(page.locator('.natural-story')).toHaveText('Rascunho do primeiro');await more(page,'Histórico');await expect(page.locator('main')).toContainText('Primeira versão');await expect(page.locator('main')).toContainText('Confirmado no segundo');
 }finally{await context.close();await f.ctx.close();}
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

test('frase antiga e registro novo: ficha única, editar literal e histórico recuperável',async({page})=>{
 const f=await fixture(page);try{
  const old=uuid(),itemId=uuid(),dish=uuid();await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId:old,itemId,expectedRevision:0,expectedEpoch:await f.epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],old).variantId,state:'answered',value:'Gosto de arroz de forno, que leva ervilhas.',privateOnly:true});
  await f.call('concrete_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:concreteBank.bank_id,bankVersion:2,collectionId:'coz_pratos',rows:[{id:dish,label:'Arroz de forno',expectedRevision:0}]});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('.natural-saved-card')).toHaveCount(1);await page.getByRole('button',{name:'Arroz de forno',exact:true}).click();await expect(page.locator('.natural-story')).toHaveText('Gosto de arroz de forno, que leva ervilhas.');await edit(page);await page.locator(`[data-legacy="${itemId}"]`).fill('Gosto de arroz de forno, que leva ervilhas e cenoura.');await save(page);
  expect((await f.ctx.admin.query('select value,revision,private_only from um.memory_items where id=$1',[itemId])).rows[0]).toEqual({value:'Gosto de arroz de forno, que leva ervilhas e cenoura.',revision:2,private_only:true});await more(page,'Histórico');await expect(page.locator('main')).toContainText('Gosto de arroz de forno, que leva ervilhas.');
 }finally{await f.ctx.close();}
});

test('relato antigo: confirmação offline mantém uma edição posterior ao envio',async({page,context})=>{
 const f=await fixture(page);try{
  const id=uuid(),itemId=uuid();await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId:id,itemId,expectedRevision:0,expectedEpoch:await f.epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],id).variantId,state:'answered',value:'Gosto de sopa, que leva cenoura.',privateOnly:true});
  await page.getByRole('button',{name:'Outros relatos salvos',exact:true}).click();await page.locator('[data-concrete="open-response"]').click();await edit(page);await expect(page.getByLabel('Como registrei este item',{exact:true})).toBeVisible();await context.setOffline(true);await page.getByLabel('Como registrei este item',{exact:true}).fill('Gosto de sopa, que leva ervilhas.');await save(page);await edit(page);await page.getByLabel('Como registrei este item',{exact:true}).fill('Gosto de sopa, que leva ervilhas e cenoura.');await context.setOffline(false);
  await expect.poll(async()=>(await f.ctx.admin.query('select revision from um.memory_items where id=$1',[itemId])).rows[0].revision,{timeout:30000}).toBe(2);await expect(page.getByLabel('Como registrei este item',{exact:true})).toHaveValue('Gosto de sopa, que leva ervilhas e cenoura.');await save(page);await expect(page.locator('.natural-story')).toHaveText('Gosto de sopa, que leva ervilhas e cenoura.');
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('associação explícita: um formulário edita a fonte preservando privacidade e identidade',async({page})=>{
 const f=await fixture(page);try{
  const sourceId=uuid(),targetId=uuid();await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',rows:[{id:sourceId,label:'Nome alternativo',expectedRevision:0,details:{selected:[],fields:{'comida.detail':'Uma parte que já estava salva'},common:{}},privateFields:['comida.detail']},{id:targetId,label:'Prato principal',expectedRevision:0}]});
  const source=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:sourceId}),target=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:targetId}),label=source.items.find((i:any)=>i.provenance.questionId==='identity.label');await f.call('natural_presentation_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),sourceItemId:label.id,sourceRevision:label.revision,targetReferenceId:targetId,targetLabelRevision:target.items[0].revision,expectedRevision:0,decision:'together'});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Prato principal',exact:true}).click();await edit(page);const original=source.items.find((i:any)=>i.provenance.fieldId==='comida.detail');await page.locator(`[data-legacy="${original.id}"]`).fill('Somente esta parte foi corrigida');await save(page);await expect(page.getByRole('heading',{name:'Prato principal',exact:true})).toBeVisible();await expect(page.locator('.natural-story').last()).toHaveText('Somente esta parte foi corrigida');
  const after=(await f.call('natural_reference_get',{profileId:f.profileId,referenceId:sourceId})).originals.find((i:any)=>i.id===original.id);expect(after.private_only).toBe(true);expect(after.revision).toBe(2);
 }finally{await f.ctx.close();}
});

test('atualização: dois cadastros antigos reaparecem como rascunhos separados e só o escolhido é salvo',async({page})=>{
 const f=await fixture(page);try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Voltar aos temas',exact:true}).click();await page.getByRole('button',{name:'Conta',exact:true}).click();const ids=[uuid(),uuid()];
  await page.evaluate(async({profileId,ids})=>{
   const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('um-offline-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   await new Promise<void>((resolve,reject)=>{const tx=db.transaction('records','readwrite'),store=tx.objectStore('records'),r=store.getAll();r.onsuccess=()=>{const record=r.result.find((v:any)=>String(v.key).includes('/p/'+encodeURIComponent(profileId)+'/')&&v.id==='natural-workspace:1');if(!record){reject(Error('Workspace da fixture ausente'));return;}record.value.route={view:'list',collectionId:'cozinha.comida'};record.value.inventories['cozinha.comida']=ids.map((id,index)=>({id,label:'Cadastro antigo '+(index+1),expectedRevision:0}));store.put(record);};tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});db.close();
  },{profileId:f.profileId,ids});
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();await expect(page.locator('input,textarea')).toHaveCount(0);await page.getByText('Rascunhos neste aparelho (2)',{exact:true}).click();await page.getByRole('button',{name:'Continuar: Cadastro antigo 2',exact:true}).click();await expect(page.locator('[data-row]')).toHaveValue('Cadastro antigo 2');await expect(page.locator('[data-row]')).toHaveCount(1);await save(page);
  const first=await f.call('natural_reference_list',{profileId:f.profileId});expect(first.items.map((i:any)=>i.label)).toEqual(['Cadastro antigo 2']);await page.getByText('Rascunhos neste aparelho (1)',{exact:true}).click();await page.getByRole('button',{name:'Continuar: Cadastro antigo 1',exact:true}).click();await save(page);expect((await f.call('natural_reference_list',{profileId:f.profileId})).total).toBe(2);
 }finally{await f.ctx.close();}
});

test('atualização: rascunho de fonte antiga conserva texto quando o item é consolidado',async({page})=>{
 const f=await fixture(page);try{
  const sourceId=uuid(),itemId=uuid(),targetId=uuid();await f.call('guided_answer_save',{operationId:uuid(),profileId:f.profileId,referenceId:sourceId,itemId,expectedRevision:0,expectedEpoch:await f.epoch(),bankId:guidedBank.bank_id,bankVersion:1,questionId:'RGC-001',questionVersion:1,themeId:'cozinha',variantId:presentedQuestion('RGC-001','cozinha',[],sourceId).variantId,state:'answered',value:'Gosto de sopa, que leva cenoura.',privateOnly:true});
  await page.getByRole('button',{name:'Outros relatos salvos',exact:true}).click();await page.locator('[data-concrete="open-response"]').click();await edit(page);await page.getByLabel('Como registrei este item',{exact:true}).fill('Gosto de sopa, que leva cenoura e ervilhas.');await page.getByRole('button',{name:'Conta',exact:true}).click();
  await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',rows:[{id:targetId,label:'Sopa',expectedRevision:0}]});
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await f.open();await expect(page.getByLabel('Como registrei este item',{exact:true})).toHaveValue('Gosto de sopa, que leva cenoura e ervilhas.');await save(page);await expect(page.getByRole('heading',{name:'Sopa',exact:true})).toBeVisible();await expect(page.locator('.natural-story')).toHaveText('Gosto de sopa, que leva cenoura e ervilhas.');const data=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:targetId});expect(data.label).toBe('Sopa');expect(data.originals.find((i:any)=>i.id===itemId).private_only).toBe(true);
 }finally{await f.ctx.close();}
});

test('lista em cache não abre edição vazia de uma ficha nunca baixada',async({page,context})=>{
 const f=await fixture(page);try{
  const id=uuid();await f.call('natural_inventory_save',{operationId:uuid(),profileId:f.profileId,expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',rows:[{id,label:'Item ainda não aberto',expectedRevision:0,details:{selected:[],fields:{'comida.detail':'O texto está salvo no servidor.'},common:{}}}]});
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.getByRole('button',{name:'Item ainda não aberto',exact:true})).toBeVisible();await context.setOffline(true);await page.getByRole('button',{name:'Item ainda não aberto',exact:true}).click();await expect(page.getByRole('button',{name:'Editar',exact:true})).toHaveCount(0);await expect(page.locator('main')).toContainText('Conecte-se');await context.setOffline(false);await expect(page.locator('.natural-story')).toHaveText('O texto está salvo no servidor.');await edit(page);await expect(page.locator('[data-entry-field="comida.detail"]')).toHaveValue('O texto está salvo no servidor.');
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('privacidade alterada enquanto o recibo chega permanece como rascunho posterior',async({page})=>{
 const f=await fixture(page);let release!:()=>void;const gate=new Promise<void>(r=>release=r);let committed=false;
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await add(page,['Privacidade sintética']);await page.getByRole('button',{name:'Privacidade sintética',exact:true}).click();await more(page,'Privacidade');await page.getByRole('checkbox').check();
  await page.route('**/api/natural_entry_privacy',async route=>{const response=await route.fetch();committed=true;await gate;await route.fulfill({response});});await page.getByRole('button',{name:'Salvar privacidade',exact:true}).click();await expect.poll(()=>committed).toBe(true);await page.getByRole('checkbox').uncheck();release();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');await page.unroute('**/api/natural_entry_privacy');
  expect((await f.ctx.admin.query('select private_only from um.memory_items where profile_id=$1',[f.profileId])).rows[0].private_only).toBe(true);await more(page,'Privacidade');await expect(page.getByRole('checkbox')).not.toBeChecked();await page.getByRole('button',{name:'Salvar privacidade',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');expect((await f.ctx.admin.query('select private_only from um.memory_items where profile_id=$1',[f.profileId])).rows[0].private_only).toBe(false);
 }finally{release();await f.ctx.close();}
});
