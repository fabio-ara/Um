import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {exitRepertoire} from './navigation-helpers.ts';
test.use({actionTimeout:15000});
const openPrevious=async(page:any)=>{await page.locator('.ficha-view > details > summary').click();await page.getByRole('button',{name:'Histórico e privacidade',exact:true}).click();await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();};
test('pedido, edição histórica e autorizações partem de Estudar e retornam à origem',async({page})=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),owner=await ctx.account();
 const call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa sintética de navegação'}})).result.profileId;
  // Existing QFP answers are edited through history; new entries use the natural repertoire.
  await call('memory_save',{operationId:uuid(),profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:0,questionKey:'QFP-01',kind:'repertoire',state:'answered',value:'Registro anterior sintético de preparos.'});
  const code=(await call('study_code_create',{operationId:uuid(),profileId,courseIds:[],questionnaireIds:[],repertoireAccess:true})).code;
  await page.goto('/');await page.getByRole('button',{name:'Usar código',exact:true}).click();await page.getByLabel('Código de acesso',{exact:true}).fill(code);await page.getByRole('button',{name:'Abrir meu estudo',exact:true}).click();
  await expect(page.locator('.study-area')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Estudar',exact:true})).toBeVisible();await expect(page.locator('main')).toContainText('Nenhum estudo disponível ainda.');
  await page.getByRole('button',{name:'Preparar um estudo',exact:true}).click();
  await expect(page.getByRole('textbox',{name:/Nome para/})).toHaveCount(0);
  await page.getByLabel('Concurso',{exact:true}).fill('Concurso sintético');await page.getByLabel('Cargo',{exact:true}).fill('Cargo sintético');await page.getByLabel('Disciplina',{exact:true}).fill('Informática');
  await page.getByRole('button',{name:'Salvar preparação',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Informática',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();await page.getByRole('button',{name:'Abrir meu repertório',exact:true}).click();await openPrevious(page);
  await expect(page.locator('.repertoire-view article')).toHaveCount(1);await expect(page.locator('input:checked')).toHaveCount(0);
  await page.getByRole('button',{name:'Consultar ou editar resposta',exact:true}).click();await expect(page.locator('#q-QFP-01')).toBeVisible();
  const answer='Uso um caderno sintético de preparos. Ordenar os nomes conserva todas as receitas. Também uso uma lista de compras e reconheço só o nome Bolo da Lua.';
  await page.getByRole('textbox',{name:'Sua resposta (opcional)',exact:true}).fill(answer);await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();
  await exitRepertoire(page);await expect(page.getByRole('heading',{name:'Informática',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();
  await expect(page.locator('.preparation-author')).toContainText('@example.test');
  await expect(page.locator('.preparation-author')).not.toContainText(owner.id);
  const referenceDetails=page.locator('.reference-choice details').last();
  await referenceDetails.locator('summary').focus();await page.keyboard.press('Enter');
  await expect(referenceDetails.locator('.memory-answer')).toBeVisible();
  await page.keyboard.press('Enter');await expect(referenceDetails.locator('summary')).toBeFocused();
  await expect(referenceDetails.locator('.memory-answer')).not.toBeVisible();
  await expect(page.locator('input:checked')).toHaveCount(0);
  await page.getByRole('checkbox',{name:'Permitir que este autor prepare o estudo',exact:true}).check();
  await expect(page.getByRole('checkbox',{name:'Permitir que este autor prepare o estudo',exact:true})).toBeFocused();
  await page.locator('input[data-reference]').last().check();await page.getByRole('button',{name:'Ver texto que chegará ao autor',exact:true}).click();await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.locator('.preparation-status')).toHaveText('Autorização salva para esta preparação.');
  const before=(await ctx.admin.query('select to_jsonb(p) as row from um.preparations p where profile_id=$1',[profileId])).rows;
  await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.locator('.preparation-status')).toHaveText('Suas autorizações já estão salvas.');
  expect((await ctx.admin.query('select to_jsonb(p) as row from um.preparations p where profile_id=$1',[profileId])).rows).toEqual(before);
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.getByRole('heading',{name:'Informática',exact:true})).toBeVisible();
  await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();await expect(page.getByRole('heading',{name:'Estudar',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Informática',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Abrir preparação e respostas',exact:true}).click();await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();await page.getByRole('button',{name:'Abrir meu repertório',exact:true}).click();await openPrevious(page);await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();
  await page.getByText('Consultar respostas e controlar o uso',{exact:true}).click();await page.getByRole('button',{name:'Consultar minhas respostas',exact:true}).click();await expect(page.getByText(answer,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Separar referências deste relato',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'Conferi cada referência acima e confirmo esta separação',exact:true})).not.toBeChecked();
  await page.getByLabel('Nome',{exact:true}).fill('Caderno sintético de receitas');await page.getByLabel('O que você quer registrar sobre ela (opcional)',{exact:true}).fill('Ordeno nomes conservando as receitas.');
  await page.getByRole('button',{name:'Confirmar referências separadas',exact:true}).click();await expect(page.getByText('Confira e confirme as referências antes de salvar.',{exact:true})).toBeVisible();
  expect((await ctx.admin.query('select count(*)::int n from um.memory_references where profile_id=$1',[profileId])).rows[0].n).toBe(0);
  await page.getByText('Mais referências',{exact:true}).click();
  for(const [index,name] of ['Lista de compras','Bolo da Lua'].entries()){
   await page.getByRole('button',{name:'Acrescentar outra referência',exact:true}).click();
   await expect(page.locator(`[data-split-name="${index+1}"]`)).toBeFocused();
   await page.locator(`[data-split-name="${index+1}"]`).fill(name);
   await expect(page.getByRole('button',{name:'Acrescentar outra referência',exact:true})).toBeVisible();
  }
  // The actual write succeeds, but the subsequent list cannot be refreshed.
  // A retry must not create another set of references under a new operation ID.
  await page.route('**/api/memory_list',route=>route.abort('connectionfailed'));
  await page.getByRole('checkbox',{name:'Conferi cada referência acima e confirmo esta separação',exact:true}).check();await page.getByRole('button',{name:'Confirmar referências separadas',exact:true}).click();
  await expect(page.getByText('Referências salvas. Não foi possível atualizar a lista; reabra quando a conexão voltar.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Separar referências deste relato',exact:true})).toHaveCount(0);
  await page.unroute('**/api/memory_list');
  await exitRepertoire(page);
  await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();await page.getByRole('button',{name:'Abrir meu repertório',exact:true}).click();await openPrevious(page);
  await page.getByText('Consultar respostas e controlar o uso',{exact:true}).click();await page.getByRole('button',{name:'Consultar minhas respostas',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Minhas respostas',exact:true})).toBeVisible();await expect(page.getByText(answer,{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Caderno sintético de receitas',exact:true})).toBeVisible();
  expect((await ctx.admin.query('select count(*)::int n from um.memory_references where profile_id=$1',[profileId])).rows[0].n).toBe(3);
  await expect(page.getByRole('button',{name:'Separar referências deste relato',exact:true})).toHaveCount(0);
  // Familiarity must identify the actual individual reference, even after editing invalidates its old declaration.
  const first=(await ctx.admin.query("select m.id from um.memory_items m where m.profile_id=$1 and m.question_key like 'reference:%' and m.value->>'name'='Caderno sintético de receitas'",[profileId])).rows[0];
  const refs=await ctx.admin.query("select id,value->>'name' as name from um.memory_items where profile_id=$1 and question_key like 'reference:%' order by question_key,id",[profileId]);
  // Retained familiarity declarations are fixtures, not a new mandatory interview.
  for(const ref of refs.rows)await call('memory_save',{operationId:uuid(),profileId,itemId:uuid(),expectedRevision:0,expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,questionKey:'QFP-14:'+ref.id,kind:'repertoire',state:'answered',value:{referenceId:ref.id,level:ref.name==='Bolo da Lua'?'apenas_nome':'consigo_explicar'}});
  await exitRepertoire(page);await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();await page.getByRole('button',{name:'Abrir meu repertório',exact:true}).click();await openPrevious(page);
  // Individual IDs are unordered; find the reference across history pages.
  await page.getByLabel('Buscar em meus registros',{exact:true}).fill('Caderno sintético de receitas');
  const card=page.locator('article').filter({has:page.getByRole('heading',{name:'Caderno sintético de receitas',exact:true})});await card.getByRole('button',{name:'Consultar ou editar resposta',exact:true}).click();
  await page.getByLabel('O que você quer registrar sobre ela',{exact:true}).fill('Comparo ingredientes e mantenho todos os preparos.');await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();
  const famCard=page.locator('article').filter({has:page.getByRole('heading',{name:'Familiaridade — Caderno sintético de receitas',exact:true})});await expect(famCard).toContainText('Resposta excluída');
  await famCard.getByRole('button',{name:'Consultar ou editar resposta',exact:true}).click();await expect(page.locator('.repertoire-view article')).toContainText('Caderno sintético de receitas');await expect(page.locator('input:checked')).toHaveCount(0);
  await page.getByRole('radio',{name:'Consigo explicar uma situação, ideia ou funcionamento',exact:true}).check();await page.getByRole('button',{name:'Confirmar resposta e continuar',exact:true}).click();
  await expect.poll(async()=>(await ctx.admin.query("select value from um.memory_items where profile_id=$1 and question_key=$2",[profileId,'QFP-14:'+first.id])).rows[0].value).toEqual({referenceId:first.id,level:'consigo_explicar'});
  await expect(page.locator('[data-repertoire-detail]')).toHaveAttribute('aria-busy','false');
  for(const width of [320,360,390,480,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 }finally{await ctx.close();}
});
