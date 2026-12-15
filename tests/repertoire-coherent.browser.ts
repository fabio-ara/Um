import {test,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID as uuid} from 'node:crypto';
import {semanticFixture} from './repertoire-semantic-fixture.ts';
import {fixture,save,edit,more,list} from './repertoire-browser-fixture.ts';
import {concreteBank} from '../src/concrete-bank.ts';
import {semanticField} from '../src/repertoire-semantics.ts';
test.use({viewport:{width:390,height:844}});test.setTimeout(120000);

test('redundant introduction stays in history; editing its covering value restores it',async({page})=>{
 const f=await fixture(page);try{
  const ids=await semanticFixture(f),detail=await f.call('natural_reference_get',{profileId:f.profileId,referenceId:ids.food});
  const source=detail.originals.find((i:any)=>i.id===ids.oldLabel),targets=detail.originals.filter((i:any)=>i.guided_reference_id===ids.food&&(i.provenance.questionId==='identity.label'||i.provenance.fieldId==='coz_pratos.componentes.nomes'));
  await f.ctx.admin.query('update um.repertoire_fragments set coverage=$2 where item_id=$1',[source.id,{version:1,sourceRevision:source.revision,method:'reviewed_overlap',by:targets.map((i:any)=>({itemId:i.id,revision:i.revision}))}]);
  await page.getByRole('button',{name:'Cozinha e comida',exact:true}).click();await page.getByRole('button',{name:'Sopa da vila fictícia',exact:true}).click();
  await expect(page.getByText(source.value,{exact:true})).toHaveCount(0);await edit(page);
  await expect(page.getByText('Como você registrou',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('O que você contou',{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Ingredientes e componentes',{exact:true})).toHaveValue('Abóbora\nErvilhas');
  await expect(page.getByLabel('Culinária ou modo de cozinhar (opcional)',{exact:true})).toHaveAttribute('placeholder','Ex.: Italiana');
  await mkdir('.local/coherent-proof',{recursive:true});await writeFile('.local/coherent-proof/food-390.png',await page.screenshot({fullPage:true}));
  await more(page,'Histórico');
  await expect(page.getByText(source.value,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar à edição',exact:true}).click();await edit(page);
  await page.getByLabel('Ingredientes e componentes',{exact:true}).fill('Ervilhas');await save(page);
  await expect(page.getByLabel('O que você contou',{exact:true})).toHaveValue(source.value);
 }finally{await f.ctx.close();}
});

const themeCases=[['coz_pratos','coz_pratos.preparo.ordem'],['mus_faixas','mus_faixas.voz.situacao'],['liv_obras','liv_obras.leitura.contexto'],['fil_obras','fil_obras.experiencia.contexto'],['jog_jogos','jog_jogos.elementos.funcao'],['ide_textos','ide_textos.termo.sentido'],['ati_rotinas','ati_rotinas.espera.dependencia'],['lug_lugares','lug_lugares.partes.partes'],['pes_pessoas','pes_pessoas.contato.contexto'],['est_assuntos','est_assuntos.explicacao.explicacao'],['livre_referencias','livre_referencias.pessoas.contexto']];
for(const [collectionId,fieldId]of themeCases)test('theme '+collectionId+': saved subjects survive editing and navigation',async({page})=>{
 const f=await fixture(page);try{
   const c=concreteBank.collections.find(c=>c.id===collectionId)!,a=c.aspects.find(a=>a.fields.some(v=>v.id===fieldId))!,id=uuid(),name='Exemplo fictício '+c.theme_id;
   await f.call('concrete_inventory_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),bankId:concreteBank.bank_id,bankVersion:concreteBank.version,collectionId,rows:[{id,label:name,expectedRevision:0}]});
   await f.call('concrete_details_save',{profileId:f.profileId,referenceId:id,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:1,bankId:concreteBank.bank_id,bankVersion:concreteBank.version,collectionId,details:{selected:[a.id],fields:{[fieldId]:'Resposta inteiramente fictícia para este teste.'},common:{}},privateFields:[]});
   const theme=concreteBank.themes.find(t=>t.id===c.theme_id),label=semanticField({provenance:{fieldId}}).label;
   await f.open();const openItem=()=>page.locator('.repertoire-collection .story-card').filter({hasText:name}).getByRole('button',{name:'Abrir',exact:true}).click();await openItem();await edit(page);
   await expect(page.getByLabel(label,{exact:true})).toHaveValue('Resposta inteiramente fictícia para este teste.');
   if(collectionId==='mus_faixas')await expect(page.getByLabel(label,{exact:true}).locator('xpath=ancestor::section[1]').getByRole('heading',{name:'O que conheço',exact:true})).toBeVisible();
   if(collectionId==='pes_pessoas')await expect(page.locator('[data-entry-field="pessoa.facet.contato"]')).toHaveCount(0);
   await expect(page.getByLabel('Seu relato',{exact:true})).toHaveCount(0);await expect(page.getByText('Como você registrou',{exact:true})).toHaveCount(0);
   await expect(page.locator('.natural-reading details')).toHaveCount(0);
   await page.getByLabel(label,{exact:true}).fill('Resposta fictícia revisada.');await save(page);await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
   await openItem();await expect(page.getByLabel(label,{exact:true})).toHaveValue('Resposta fictícia revisada.');await edit(page);
   await mkdir('.local/coherent-proof',{recursive:true});await writeFile('.local/coherent-proof/'+c.theme_id+'-390.png',await page.screenshot({fullPage:true}));
   await page.locator('.topbar').getByRole('button',{name:'Voltar',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Meu repertório',exact:true})).toBeVisible();await expect(page.locator('.repertoire-collection')).toBeVisible();
 }finally{await f.ctx.close();}
});
