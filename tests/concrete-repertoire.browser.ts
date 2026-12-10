import {test,expect,type Page} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {exchangeStudyCode,studyIdentity} from '../src/study-access.ts';

test.setTimeout(180000);
test.use({actionTimeout:15000});
async function fixture(page:Page){
 const ctx=await localContext({closePool:false}),owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:false,fields:{name:'Pessoa fictícia — repertório concreto'}})).result.profileId;
 const code=await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true});
 await page.goto('/');await page.getByRole('button',{name:'Usar código de acesso',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code.code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();await expect(page.locator('.study-areas')).toBeVisible();
 await open(page);
 const refs=async()=> (await ctx.admin.query('select * from um.guided_references where profile_id=$1 order by created_at,id',[profileId])).rows;
 const items=async()=> (await ctx.admin.query('select * from um.memory_items where profile_id=$1 order by created_at,id',[profileId])).rows;
 return {ctx,profileId,call,refs,items,code:code.code};
}
async function open(page:Page){await page.getByRole('button',{name:'Conta',exact:true}).click();await page.getByRole('button',{name:'Meu repertório e privacidade',exact:true}).click();await expect(page.locator('.concrete-repertoire')).toBeVisible();await page.getByRole('button',{name:'Respostas e rascunhos anteriores',exact:true}).click();}
async function next(page:Page){await page.getByRole('button',{name:'Continuar',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');}
test('lista plural, última linha, campos inline, vazio, no-op, retorno e medidas de geometria',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('[data-row]')).toHaveCount(3);
  await page.locator('[data-row]').nth(0).fill('Bolo, com milho');await page.locator('[data-row]').nth(1).fill('Sopa');await page.locator('[data-row]').nth(2).fill('Sopa');await next(page);
  await expect(page.getByRole('heading',{name:'Pratos e comidas',exact:true})).toBeVisible();expect(await f.refs()).toHaveLength(3);expect((await f.items()).map(i=>i.value)).toContain('Bolo, com milho');
  await page.getByRole('button',{name:'Abrir referência 1: Bolo, com milho',exact:true}).click();await next(page);expect((await f.refs())[0].reference_revision).toBe(1);
  await page.getByRole('button',{name:'Abrir referência 1: Bolo, com milho',exact:true}).click();const check=page.getByRole('checkbox',{name:'Sei quais são os componentes do prato.',exact:true});await check.check();await expect(check).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('[data-concrete-field="coz_pratos.componentes.nomes"]')).toBeFocused();
  await page.locator('[data-concrete-field="coz_pratos.componentes.nomes"]').fill('milho\novos');await page.getByRole('checkbox',{name:'Sei como é preparado ou já acompanhei o preparo.',exact:true}).check();
  for(const width of [320,360,390,430,1440]){
   await page.setViewportSize({width,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const box=await page.getByRole('button',{name:'Continuar',exact:true}).boundingBox();expect(box!.height).toBeGreaterThanOrEqual(44);expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.setViewportSize({width:320,height:850});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await next(page);await expect(page.getByRole('heading',{name:'Pratos e comidas',exact:true})).toBeVisible();
  const before=await f.items();expect(before.find(i=>i.provenance.questionId==='coz_pratos.preparo').value).toBe('selected_without_detail');
  await page.getByRole('button',{name:'Abrir referência 1: Bolo, com milho',exact:true}).click();await next(page);expect(await f.items()).toEqual(before);
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await open(page);await page.getByRole('button',{name:'Abrir referência 1: Bolo, com milho',exact:true}).click();await expect(check).toBeChecked();await expect(page.locator('[data-concrete-field="coz_pratos.componentes.nomes"]')).toHaveValue('milho\novos');
  await check.uncheck();await page.getByRole('checkbox',{name:'Sei como é preparado ou já acompanhei o preparo.',exact:true}).uncheck();await next(page);expect((await f.items()).filter(i=>i.guided_active)).toHaveLength(3);
  await page.getByRole('button',{name:'Abrir referência 1: Bolo, com milho',exact:true}).click();await check.check();await expect(page.locator('[data-concrete-field="coz_pratos.componentes.nomes"]')).toHaveValue('milho\novos');
 }finally{await f.ctx.close();}
});

test('falhas locais e sessão expirada mantêm texto; recibo perdido não duplica o lote',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('[data-row]')).toHaveCount(3);
  await page.evaluate(()=>{const proto=IDBObjectStore.prototype,original=proto.put;(window as any).restoreConcreteStorage=()=>proto.put=original;proto.put=function(value:any,...args:any[]){if(this.name==='records'&&String(value?.key).includes('concrete-workspace'))throw new DOMException('Falha sintética de armazenamento','QuotaExceededError');return original.call(this,value,...args);};});
  await page.locator('[data-row]').first().fill('Rascunho preservado');await expect(page.locator('[data-concrete-error]')).toContainText('Não foi possível guardar');await next(page);await expect(page.locator('[data-row]').first()).toHaveValue('Rascunho preservado');expect(await f.refs()).toHaveLength(0);
  await page.evaluate(()=>(window as any).restoreConcreteStorage());
  await page.route('**/api/data_epoch_get',r=>r.fulfill({status:401,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'UNAUTHENTICATED',message:'Sessão expirada. Entre novamente para confirmar.'}})}));
  await next(page);await expect(page.locator('[data-concrete-error]')).toContainText('Sessão expirada');await expect(page.locator('[data-row]').first()).toHaveValue('Rascunho preservado');expect(await f.refs()).toHaveLength(0);await page.unroute('**/api/data_epoch_get');
  let lostId='';await page.route('**/api/concrete_inventory_save',async route=>{const response=await route.fetch();if(!lostId){lostId=route.request().postDataJSON().operationId;await route.abort('failed');}else await route.fulfill({response});});
  await next(page);await expect(page.getByRole('heading',{name:'Pratos e comidas',exact:true})).toBeVisible();await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await open(page);
  await expect(page.getByRole('button',{name:'Abrir referência 1: Rascunho preservado',exact:true})).toBeVisible();expect(await f.refs()).toHaveLength(1);expect(lostId).not.toBe('');expect((await f.ctx.admin.query('select id from um.study_operations where id=$1 and profile_id=$2',[lostId,f.profileId])).rows).toHaveLength(1);
 }finally{await f.ctx.close();}
});

test('radio pode voltar a vazio; renomear offline, voltar no navegador e retomar conservam a edição',async({page,context})=>{
 const f=await fixture(page);
 try{
  const col=concreteBank.collections.find(c=>c.id==='coz_pratos')!;
  await page.getByRole('button',{name:concreteBank.themes.find(t=>t.id===col.theme_id)!.label,exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
  if(concreteBank.primary_collection_by_theme[col.theme_id!]!==col.id){await page.getByText('Outro tipo neste tema',{exact:true}).click();await page.getByRole('button',{name:col.label,exact:true}).click();await expect(page.getByRole('heading',{name:col.inventory_prompt,exact:true})).toBeVisible();}
  await page.locator('[data-row]').first().fill('Nome antes');await next(page);await page.getByRole('button',{name:'Abrir referência 1: Nome antes',exact:true}).click();
  const field=concreteBank.common_optional.fields.find(f=>f.type==='single')!;await page.getByText('Interesse, história e uso (opcional)',{exact:true}).click();await page.locator(`[data-concrete-field="${field.id}"]`).first().check();await page.locator(`[data-concrete="clear-choice"][data-field="${field.id}"]`).click();await next(page);
  expect((await f.items()).some(i=>i.provenance.questionId===field.id&&i.guided_active)).toBe(false);
  await page.getByRole('button',{name:'Abrir referência 1: Nome antes',exact:true}).click();await page.getByText('Identificação, privacidade e histórico',{exact:true}).click();await page.locator('[data-name]').fill('Nome depois');await context.setOffline(true);await page.getByRole('button',{name:'Salvar identificação',exact:true}).click();await expect(page.locator('[data-concrete-status]')).toContainText('aguardando sincronização');await next(page);
  await page.goBack();await expect(page.getByRole('heading',{name:col.detail_prompt.replace('{name}','Nome antes'),exact:true})).toBeVisible();await context.setOffline(false);await expect.poll(async()=> (await f.items()).find(i=>i.provenance.questionId==='identity.label')?.value).toBe('Nome depois');await next(page);await expect(page.getByRole('button',{name:'Abrir referência 1: Nome depois',exact:true})).toBeVisible();expect(await f.refs()).toHaveLength(1);
 }finally{await context.setOffline(false);await f.ctx.close();}
});
for(const theme of concreteBank.themes)test(`percurso plural do tema ${theme.id}: todas as coleções e campos`,async({page})=>{
 const f=await fixture(page);
 try{
  {
   await page.getByRole('button',{name:theme.label,exact:true}).click();const primary=concreteBank.primary_collection_by_theme[theme.id];
   const collections=concreteBank.collections.filter(c=>c.theme_id===theme.id);
   for(const col of [concreteBank.collections.find(c=>c.id===primary)!,...collections.filter(c=>c.id!==primary)]){
    if(col.id!==primary){await page.getByText('Outro tipo neste tema',{exact:true}).click();await page.getByRole('button',{name:col.label,exact:true}).click();}
    await expect(page.getByRole('heading',{name:col.inventory_prompt,exact:true})).toBeVisible();await page.locator('[data-row]').nth(0).fill('Referência sintética '+col.id);if(col.id===primary)await page.locator('[data-row]').nth(1).fill('Outra referência '+col.id);await next(page);
    await page.getByRole('button',{name:new RegExp('^Abrir referência 1:')}).click();
    for(const a of col.aspects){await page.locator(`[data-aspect="${a.id}"]`).check();for(const field of a.fields)await expect(page.locator(`[data-concrete-field="${field.id}"]`).first()).toBeVisible();}
    await next(page);await page.getByRole('button',{name:'Acrescentar referências',exact:true}).click();await expect(page.getByRole('heading',{name:col.inventory_prompt,exact:true})).toBeVisible();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
   }
   await next(page);await next(page);await expect(page.getByRole('heading',{name:'Seu repertório',exact:true})).toBeVisible();
  }
  const count=concreteBank.collections.filter(c=>c.theme_id===theme.id).length;expect(await f.refs()).toHaveLength(count+1);expect(new Set((await f.refs()).map(r=>r.collection_id)).size).toBe(count);
 }finally{await f.ctx.close();}
});
test('lote e detalhes offline preservam IDs, edição posterior e confirmações imutáveis',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await context.setOffline(true);
  await page.locator('[data-row]').nth(0).fill('Prato offline');await page.locator('[data-row]').nth(1).fill('Outro prato offline');await next(page);await expect(page.getByRole('heading',{name:'Pratos e comidas',exact:true})).toBeVisible();expect(await f.refs()).toHaveLength(0);
  await page.getByRole('button',{name:'Abrir referência 1: Prato offline',exact:true}).click();await page.getByRole('checkbox',{name:'Lembro do sabor ou da textura.',exact:true}).check();await page.locator('[data-concrete-field="coz_pratos.sabor.descricao"]').fill('Crocante');await next(page);
  await page.getByRole('button',{name:'Abrir referência 1: Prato offline',exact:true}).click();await page.locator('[data-concrete-field="coz_pratos.sabor.descricao"]').fill('Rascunho posterior');await next(page);expect(await f.refs()).toHaveLength(0);
  await page.getByRole('button',{name:'Pausar e voltar ao estudo',exact:true}).click();await open(page);await expect(page.getByRole('heading',{name:'Pratos e comidas',exact:true})).toBeVisible();
  await context.setOffline(false);await page.getByRole('button',{name:'Abrir referência 1: Prato offline',exact:true}).click();await expect(page.locator('[data-concrete-field="coz_pratos.sabor.descricao"]')).toHaveValue('Rascunho posterior');
  await expect.poll(async()=> (await f.refs()).length).toBe(2);expect((await f.items()).find(i=>i.provenance.questionId==='coz_pratos.sabor.descricao').value).toBe('Crocante');
  await next(page);await expect.poll(async()=> (await f.items()).find(i=>i.provenance.questionId==='coz_pratos.sabor.descricao')?.value).toBe('Rascunho posterior');
 }finally{await context.setOffline(false);await f.ctx.close();}
});

test('lista vazia, coleção livre, nomes longos seguros, paginação e busca',async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();await next(page);expect(await f.refs()).toHaveLength(0);await next(page);
  await page.getByRole('button',{name:'Outra referência',exact:true}).click();
  for(let i=0;i<25;i++){
   if(i>=3)await page.getByRole('button',{name:'Adicionar outra linha',exact:true}).click();
   await page.locator('[data-row]').nth(i).fill(i===0?'<script>globalThis.concreteInjected=true</script>':'Referência livre '+i);
  }
  await next(page);await expect(page.locator('.concrete-list article')).toHaveCount(20);await page.getByRole('button',{name:'Próximas',exact:true}).click();await expect(page.locator('.concrete-list article')).toHaveCount(5);
  await page.getByLabel('Buscar nesta lista').fill('livre 24');await page.getByLabel('Buscar nesta lista').press('Tab');await expect(page.locator('.concrete-list article')).toHaveCount(1);await expect(page.getByRole('button',{name:'Abrir referência 1: Referência livre 24',exact:true})).toBeVisible();
  await page.getByLabel('Buscar nesta lista').fill('<script>');await page.getByLabel('Buscar nesta lista').press('Tab');await page.getByRole('button',{name:/^Abrir referência 1:/}).click();expect(await page.evaluate(()=>(globalThis as any).concreteInjected)).toBeUndefined();
  const col=concreteBank.collections.find(c=>c.id===concreteBank.other_collection_id)!;for(const a of col.aspects){await page.locator(`[data-aspect="${a.id}"]`).check();for(const field of a.fields)await expect(page.locator(`[data-concrete-field="${field.id}"]`).first()).toBeVisible();}await next(page);expect(await f.refs()).toHaveLength(25);
  await expect(page.getByLabel('Buscar nesta lista')).toHaveValue('<script>');await expect(page.locator('.concrete-list article')).toHaveCount(1);await expect(page.getByRole('button',{name:/^Abrir referência 1:/})).toBeFocused();
  await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await open(page);await expect(page.getByLabel('Buscar nesta lista')).toHaveValue('<script>');await expect(page.locator('.concrete-list article')).toHaveCount(1);
 }finally{await f.ctx.close();}
});

test('exclusão remota durante edição offline retira cache e impede replay antigo',async({page,context})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.locator('[data-row]').first().fill('Referência a excluir');await next(page);const ref=(await f.refs())[0];
  await page.getByRole('button',{name:'Abrir referência 1: Referência a excluir',exact:true}).click();await page.getByRole('checkbox',{name:'Lembro do sabor ou da textura.',exact:true}).check();await page.locator('[data-concrete-field="coz_pratos.sabor.descricao"]').fill('Detalhe confirmado');await next(page);
  await page.getByRole('button',{name:'Abrir referência 1: Referência a excluir',exact:true}).click();await context.setOffline(true);await page.locator('[data-concrete-field="coz_pratos.sabor.descricao"]').fill('Não ressuscitar este texto');await next(page);
  const session=await exchangeStudyCode({code:f.code}),student=studyIdentity('Bearer '+session.token)!;
  const epoch=await execute('memory_epoch_get',{profileId:f.profileId},student,'app') as any;await execute('guided_reference_delete',{operationId:uuid(),profileId:f.profileId,referenceId:ref.id,expectedEpoch:epoch.epoch},student,'app');
  let staleWrites=0;page.on('request',r=>{if(r.url().endsWith('/api/concrete_details_save'))staleWrites++;});await context.setOffline(false);await expect(page.locator('.concrete-list article')).toHaveCount(0);expect(staleWrites).toBe(0);expect((await f.items()).every(i=>i.value===null)).toBe(true);
  await next(page);await expect(page.getByRole('button',{name:'Retomar uma referência',exact:true})).toHaveCount(0);await page.reload();await expect(page.locator('.study-areas')).toBeVisible();await open(page);await expect(page.locator('main')).not.toContainText('Não ressuscitar');
 }finally{await context.setOffline(false);await f.ctx.close();}
});

for(const endpoint of ['memory_epoch_get','concrete_reference_list'])test(`falha em ${endpoint} não mostra referências da categoria anterior`,async({page})=>{
 const f=await fixture(page);
 try{
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
  await page.locator('[data-row]').first().fill('Prato da categoria anterior');await next(page);
  await expect(page.locator('.concrete-list')).toContainText('Prato da categoria anterior');await next(page);
  await page.getByRole('button',{name:'Música',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
  await page.route('**/api/'+endpoint,r=>r.fulfill({status:429,contentType:'application/json',body:JSON.stringify({ok:false,error:{code:'RATE_LIMIT',message:'Aguarde antes de enviar mais operações.'}})}));
  await page.getByRole('button',{name:'Consultar lista salva',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
  await expect(page.getByRole('heading',{name:'Músicas e faixas',exact:true})).toBeVisible();
  await expect(page.locator('[data-concrete-error]')).toContainText('Aguarde');
  await expect(page.locator('.concrete-list')).not.toContainText('Prato da categoria anterior');
  await expect(page.locator('.concrete-list')).toContainText('Não foi possível consultar');
  await expect(page.getByRole('button',{name:/^Abrir referência/})).toHaveCount(0);
  await page.unroute('**/api/'+endpoint);await page.getByRole('button',{name:'Consultar lista salva',exact:true}).click();await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
  await expect(page.locator('.concrete-list')).toContainText('Nenhuma referência');
  await next(page);await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Consultar lista salva',exact:true}).click();await expect(page.locator('.concrete-list')).toContainText('Prato da categoria anterior');
 }finally{await f.ctx.close();}
});
