import {test,expect} from '@playwright/test';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {repertoireType} from '../src/repertoire-question-bank.ts';
import {connectLocalMcp} from '../scripts/local-mcp-client.ts';

test.use({actionTimeout:15000});

test('ficha guiada: entrada vazia, pergunta, referência atômica e retomada',async({page},testInfo)=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),account=await ctx.accountSession();
 const call=(task:any,args:any)=>execute(task,args,account.identity,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil fictício de ficha'}})).result.profileId;
  await page.setViewportSize({width:360,height:800});await page.goto('/');
  await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'O que você quer contar?',exact:true})).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('empty-360.png'),fullPage:false});
  await page.getByRole('button',{name:'Adicionar',exact:true}).click();
  await expect(page.getByRole('heading',{name:'O que você quer registrar?',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Gostos e interesses/}).click();
  await page.locator('[data-action="type"][data-id="comida"]').click();
  await page.locator('[data-field="value"]').fill('Pão de milho do ensaio');
  await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Pão de milho do ensaio',exact:true})).toBeVisible();
  await expect(page.getByText('Gravação confirmada',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Criar minha pergunta',exact:true}).click();
  await page.getByLabel('Sua pergunta',{exact:true}).fill('Qual cor você associa a este momento?');
  await page.getByRole('button',{name:'Salvar pergunta',exact:true}).click();
  await expect(page.getByLabel('Qual cor você associa a este momento?',{exact:true})).toBeVisible();
  await page.getByLabel('Qual cor você associa a este momento?',{exact:true}).fill('Azul');
  await page.getByRole('button',{name:'Vincular',exact:true}).click();
  await page.getByRole('button',{name:'Criar referência',exact:true}).click();
  await page.getByLabel('Nome ou descrição',{exact:true}).fill('Pessoa fictícia do ensaio');
  await page.getByRole('button',{name:'Criar e vincular',exact:true}).click();
  await expect(page.getByLabel('Qual cor você associa a este momento?',{exact:true})).toHaveValue('Azul');
  const linkDetails=page.locator('details').filter({has:page.locator('summary').filter({hasText:'Papel nesta resposta'})});if(!(await linkDetails.getAttribute('open')))await linkDetails.locator('summary').first().click();
  await page.getByLabel('Como participou?',{exact:true}).fill('preparou');
  await page.getByRole('button',{name:'Salvar',exact:true}).click();
  await expect(page.locator('[data-answer]').filter({hasText:'Azul'})).toBeVisible();
  const saved=await call('repertoire_collection_list',{profileId,search:'Pão de milho',offset:0,limit:20});expect(saved.items).toHaveLength(1);
  const ficha=await call('ficha_get',{profileId,fichaId:saved.items[0].referenceId,origin:'reference'});expect(ficha.answers.find((a:any)=>a.value==='Azul').links[0].role).toBe('preparou');
  await page.locator('[data-answer]').filter({hasText:'Azul'}).getByRole('button',{name:'Editar resposta: Qual cor você associa a este momento?',exact:true}).click();await page.getByRole('button',{name:'Corrigir resposta',exact:true}).click();
  await page.getByLabel('Qual cor você associa a este momento?',{exact:true}).fill('Azul, com uma nota ainda local');
  await page.getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Voltar',exact:true}).click();
  await expect(page.getByRole('button',{name:'Continuar rascunho',exact:true})).toBeVisible();
  await page.reload();await page.getByRole('button',{name:'Meu repertório',exact:true}).click();
  await page.getByRole('button',{name:'Continuar rascunho',exact:true}).click();
  await expect(page.getByLabel('Qual cor você associa a este momento?',{exact:true})).toHaveValue('Azul, com uma nota ainda local');
  await page.screenshot({path:testInfo.outputPath('draft-360.png'),fullPage:false});
 }finally{await ctx.close();}
});

test('escolha de duas respostas pela tela chega ao MCP como a prévia e pode ser revogada',async({page},testInfo)=>{
 test.setTimeout(120000);const ctx=await localContext({closePool:false}),account=await ctx.accountSession();let mcp:Awaited<ReturnType<typeof connectLocalMcp>>|undefined;
 const call=(task:any,args:any)=>execute(task,args,account.identity,'app') as Promise<any>;
 try{
  const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Perfil fictício de autoria'}})).result.profileId;
  const op=async(task:any,args:any)=>call(task,{profileId,operationId:uuid(),expectedEpoch:(await call('memory_epoch_get',{profileId})).epoch,...args});
  const ids:string[]=[];
  for(const label of ['Figurinhas fictícias','Outra ocasião fictícia']){const fichaId=uuid(),answerId=uuid();ids.push(fichaId);await op('ficha_answer_save',{fichaId,typeId:'experiencia',answerId,expectedRevision:0,questionId:'identity.label',questionVersion:1,value:label,newSubject:{id:fichaId,label,kind:'experiencia',collectionId:repertoireType('experiencia').collectionId}});await op('ficha_answer_save',{fichaId,answerId:uuid(),expectedRevision:0,questionId:'occasion.what',questionVersion:1,value:'Eu trocava figurinhas com a vizinha fictícia no pátio reservado.'});}
  const preparationId=(await call('preparation_request',{operationId:uuid(),profileId,title:'SELECT DISTINCT do ensaio',objective:{purpose:'personal_integration',goal:'Distinguir valores e registros.'}})).result.preparationId;
  await page.setViewportSize({width:1440,height:1000});await page.goto('/');await page.getByLabel('E-mail',{exact:true}).fill(account.credentials.email);await page.getByLabel('Senha',{exact:true}).fill(account.credentials.password);await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.locator(`[data-preparation="${preparationId}"]`).click();await page.getByRole('button',{name:'Usar exemplos do meu repertório',exact:true}).click();await page.getByRole('button',{name:'Escolher ou adaptar um trecho',exact:true}).click();
  await page.locator('[data-action=excerpt-open]').nth(1).click();
  await page.getByRole('checkbox',{name:'O que aconteceu?',exact:true}).check();await page.getByRole('button',{name:'Escolher outra ficha',exact:true}).click();
  await page.locator('[data-action=excerpt-open]').nth(0).click();await page.getByRole('checkbox',{name:'O que aconteceu?',exact:true}).check();
  await page.getByLabel('Texto que chegará ao autor',{exact:true}).fill('Eu trocava figurinhas');await page.screenshot({path:testInfo.outputPath('excerpt-1440.png'),fullPage:false});
  await page.getByRole('button',{name:'Guardar versão',exact:true}).click();await expect(page.getByText('Versão escolhida. Confira a prévia e confirme a autorização para este curso.',{exact:true})).toBeVisible();
  await page.getByRole('checkbox',{name:'Permitir que este autor prepare o estudo',exact:true}).check();await page.getByRole('button',{name:'Ver texto que chegará ao autor',exact:true}).click();
  await expect(page.locator('.authorization-preview')).toContainText('Eu trocava figurinhas');await expect(page.locator('.authorization-preview')).not.toContainText('vizinha');await expect(page.locator('.authorization-preview')).not.toContainText('pátio');
  await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.getByText('Autorização salva para esta preparação.',{exact:true})).toBeVisible();
  mcp=await connectLocalMcp(account.session);const actual=await mcp.call('preparation_context',{preparationId});expect(actual.items).toHaveLength(1);expect(actual.items[0].value).toBe('Eu trocava figurinhas');expect(JSON.stringify(actual)).not.toContain('pátio reservado');
  const deps=await ctx.admin.query('select count(*)::int n from um.repertoire_ficha_excerpt_sources where preparation_id=$1',[preparationId]);expect(deps.rows[0].n).toBe(2);
  await page.getByRole('button',{name:'Retirar autorização',exact:true}).click();await page.getByRole('button',{name:'Salvar autorização',exact:true}).click();await expect(page.getByText('Autorização salva para esta preparação.',{exact:true})).toBeVisible();await expect(mcp.call('preparation_context',{preparationId})).rejects.toThrow();
 }finally{await ctx.close();}
});
