import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {transaction} from '../src/db.ts';
import {naturalBank} from '../src/natural-bank.ts';
import {guidedBank, presentedQuestion} from '../src/guided-bank.ts';

const ctx = await localContext();
after(ctx.close);
const empty = {selected: [], fields: {}, common: {}};
const COLLECTION = 'cozinha.comida';

function foodDetails() {
  return {
    ...empty,
    fields: {
      'comida.facet.culinarias': [{id: uuid(), text: 'Italiana'}],
      'comida.detail': 'Relato sintético'
    }
  };
}

function one(rows: readonly any[], test: (row: any) => boolean, message: string): any {
  const found = rows.filter(test);
  assert.equal(found.length, 1, message);
  return found[0]!;
}

async function snapshot(profileId: string) {
  const read = async (table: string, column = 'id') =>
    (await ctx.admin.query(
      `select * from um.${table} where profile_id=$1 order by ${column}`,
      [profileId]
    )).rows;
  return {
    items: await read('memory_items'),
    references: await read('guided_references'),
    entries: await read('repertoire_entries'),
    sources: await read('repertoire_sources', 'source_reference_id'),
    fragments: await read('repertoire_fragments', 'item_id'),
    moves: await read('repertoire_moves')
  };
}

async function fixture() {
  const owner = await ctx.account();
  const call = (task: any, args: any, channel: 'app' | 'mcp' = 'app') =>
    execute(task, args, owner, channel) as Promise<any>;
  const profileId = (await call('profile_create', {
    operationId: uuid(),
    self: true,
    fields: {name: 'Repertório sintético'}
  })).result.profileId;
  const epoch = async () => Number((await call('memory_epoch_get', {profileId})).epoch);
  const get = (referenceId: string) =>
    call('natural_reference_get', {profileId, referenceId});
  const inventory = async (label: string, details = foodDetails()) => {
    const id = uuid();
    await call('natural_inventory_save', {
      profileId,
      operationId: uuid(),
      expectedEpoch: await epoch(),
      bankId: naturalBank.bank_id,
      bankVersion: 1,
      collectionId: COLLECTION,
      rows: [{id, label, expectedRevision: 0, details}]
    });
    return id;
  };
  const old = async (value: string) => {
    const id = uuid(), itemId = uuid();
    await call('guided_answer_save', {
      operationId: uuid(), profileId, referenceId: id, itemId,
      expectedRevision: 0, expectedEpoch: await epoch(),
      bankId: guidedBank.bank_id, bankVersion: 1,
      questionId: 'RGC-001', questionVersion: 1, themeId: 'cozinha',
      variantId: presentedQuestion('RGC-001', 'cozinha', [], id).variantId,
      state: 'answered', value, privateOnly: true
    });
    return {id, itemId};
  };
  const present = async (source: any, target: any) => {
    const label = target.items.find(
      (item: any) => item.provenance.questionId === 'identity.label'
    );
    return {
      profileId, operationId: uuid(), expectedEpoch: await epoch(),
      sourceItemId: source.id, sourceRevision: source.revision,
      targetReferenceId: target.reference.id,
      targetLabelRevision: label?.revision ?? null,
      expectedRevision: 0, decision: 'together'
    };
  };
  return {owner, profileId, call, epoch, get, inventory, old, present};
}

async function scoped(f: any, referenceId: string, current: any, extra: any = {}) {
  return {
    profileId: f.profileId, referenceId, operationId: uuid(),
    expectedEpoch: await f.epoch(),
    expectedRevision: current.reference.reference_revision,
    ...extra
  };
}

async function saveArgs(
  f: any, referenceId: string, current: any, label: string, details: any,
  fragmentEdits: any[] = [], newMemory?: string
) {
  return {
    ...(await scoped(f, referenceId, current)),
    bankId: naturalBank.bank_id, bankVersion: 1, collectionId: COLLECTION,
    label, details, fragmentEdits,
    ...(newMemory === undefined ? {} : {newMemory})
  };
}

test('salvar e editar preserva culinária, história, originais e replay idêntico', async () => {
  const f = await fixture();
  const originalDetails = foodDetails();
  const referenceId = await f.inventory('Risoto sintético', originalDetails);
  const before = await f.get(referenceId);
  const details = {
    ...originalDetails,
    fields: {...originalDetails.fields, 'comida.detail': 'Relato sintético editado'}
  };
  const args = await saveArgs(
    f, referenceId, before, 'Risoto da família sintética', details, [],
    'A receita sintética usava cogumelos secos.'
  );
  const first = await f.call('natural_entry_save', args);
  const after = await f.get(referenceId);

  assert.equal(after.reference.id, referenceId);
  assert.equal(after.reference.label, 'Risoto da família sintética');
  assert.deepEqual(after.details, details);
  assert.deepEqual(
    after.details.fields['comida.facet.culinarias'],
    originalDetails.fields['comida.facet.culinarias']
  );
  assert.equal(after.reference.reference_revision, first.result.revision);
  assert.equal(after.storyFragments.filter(
    (item: any) => item.value === 'A receita sintética usava cogumelos secos.'
  ).length, 1);
  assert.deepEqual(
    after.history.slice(0, before.history.length),
    before.history
  );
  for (const original of before.originals) {
    assert.ok(after.originals.some((item: any) => item.id === original.id));
  }

  assert.ok(after.history.some((h:any)=>h.value==='Relato sintético'));assert.ok(after.history.some((h:any)=>h.value==='Risoto sintético'));
  const physical = await snapshot(f.profileId);
  assert.deepEqual(
    (await f.call('natural_entry_save', args)).result,
    first.result
  );
  assert.deepEqual(await snapshot(f.profileId), physical);
  assert.deepEqual(await f.get(referenceId), after);
});

test('edição de fragmento com revisão inválida falha atomicamente, inclusive nome', async () => {
  const f = await fixture();
  const details = foodDetails();
  const referenceId = await f.inventory('Massa sintética', details);
  await f.call('natural_entry_save', await saveArgs(
    f, referenceId, await f.get(referenceId), 'Massa sintética', details, [],
    'Primeira lembrança sintética.'
  ));
  const before = await f.get(referenceId);
  const fragment = one(
    before.storyFragments,
    (item: any) => item.value === 'Primeira lembrança sintética.',
    'fragmento sintético'
  );
  const physical = await snapshot(f.profileId);
  const args = await saveArgs(
    f, referenceId, before, 'Nome que não pode persistir', details,
    [{
      itemId: fragment.id,
      itemRevision: fragment.revision + 1,
      value: 'Valor que não pode persistir'
    }],
    'Memória que não pode persistir.'
  );

  await assert.rejects(f.call('natural_entry_save', args), {code: 'CONFLICT'});
  assert.equal((await f.get(referenceId)).reference.label, 'Massa sintética');
  assert.deepEqual(await f.get(referenceId), before);
  assert.deepEqual(await snapshot(f.profileId), physical);
});

test('consolidação revisa fragmento RG preservando provenance e não cria grants', async () => {
  const f = await fixture();
  const source = await f.old('Relato RG sintético.');
  const sourceDetail = await f.get(source.id);
  const sourceItem = one(
    sourceDetail.items, (item: any) => item.id === source.itemId, 'item RG'
  );
  const targetDetails = foodDetails();
  const targetId = await f.inventory('Risoto consolidado sintético', targetDetails);
  await f.call('natural_presentation_save', await f.present(
    sourceItem, await f.get(targetId)
  ));

  const entries = (await ctx.admin.query(
    'select * from um.repertoire_entries where profile_id=$1 order by id',
    [f.profileId]
  )).rows;
  const destination = one(
    entries,
    (entry: any) => entry.primary_reference_id === targetId,
    'entrada de destino'
  );
  const sourceRows = (await ctx.admin.query(
    'select * from um.repertoire_sources where profile_id=$1 order by source_reference_id',
    [f.profileId]
  )).rows;
  const sourceRow = one(
    sourceRows, (row: any) => row.source_reference_id === source.id, 'fonte RG'
  );
  assert.equal(sourceRow.entry_id, destination.id);

  const fragmentRows = (await ctx.admin.query(
    'select * from um.repertoire_fragments where profile_id=$1 order by item_id',
    [f.profileId]
  )).rows;
  const fragment = one(
    fragmentRows, (row: any) => row.item_id === source.itemId, 'fragmento RG'
  );
  assert.equal(fragment.entry_id, destination.id);
  assert.equal(fragment.original_entry_id, source.id);
  assert.equal(fragment.original_reference_id, source.id);

  const moves = (await ctx.admin.query(
    'select * from um.repertoire_moves where profile_id=$1 and source_reference_id=$2 order by id',
    [f.profileId, source.id]
  )).rows;
  assert.ok(moves.length > 0);
  assert.ok(moves.every((move: any) => move.item_id === null));

  const linked = await f.get(targetId);
  const linkedFragment = one(
    linked.storyFragments, (item: any) => item.id === source.itemId, 'fragmento associado'
  );
  assert.equal(linkedFragment.private_only, true);
  await f.call('natural_entry_save', await saveArgs(
    f, targetId, linked, 'Risoto consolidado sintético', targetDetails,
    [{
      itemId: linkedFragment.id,
      itemRevision: linkedFragment.revision,
      value: 'Relato RG sintético revisado.'
    }]
  ));

  const revised = await f.get(targetId);
  const revisedFragment = one(
    revised.storyFragments, (item: any) => item.id === source.itemId, 'fragmento revisado'
  );
  assert.equal(revisedFragment.private_only, true);
  const mappings = (await ctx.admin.query(
    'select * from um.repertoire_fragments where profile_id=$1 order by item_id',
    [f.profileId]
  )).rows;
  assert.deepEqual(mappings, fragmentRows);assert.deepEqual(revisedFragment.provenance,sourceItem.provenance);assert.equal(revisedFragment.value,'Relato RG sintético revisado.');assert.equal((await ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[f.profileId])).rows[0].n,0);

  const other = await fixture();
  await assert.rejects(
    other.call('natural_reference_get', {profileId: f.profileId, referenceId: targetId}),
    {code: 'FORBIDDEN'}
  );
});

test('isola contas e MCP, mantém privacidade por fragmento e tombstone na exclusão', async () => {
  const f = await fixture();
  const details = foodDetails();
  const referenceId = await f.inventory('Repertório privado sintético', details);
  await f.call('natural_entry_save', await saveArgs(
    f, referenceId, await f.get(referenceId), 'Repertório privado sintético',
    details, [], 'Relato privado sintético.'
  ));
  await f.call('natural_entry_save', await saveArgs(
    f, referenceId, await f.get(referenceId), 'Repertório privado sintético',
    details, [], 'Relato público sintético.'
  ));

  let current = await f.get(referenceId);
  const privateItem = one(
    current.storyFragments, (item: any) => item.value === 'Relato privado sintético.',
    'relato privado'
  );
  const publicItem = one(
    current.storyFragments, (item: any) => item.value === 'Relato público sintético.',
    'relato público'
  );
  const privacy = await scoped(f, referenceId, current, {items: [
    {itemId: privateItem.id, itemRevision: privateItem.revision, privateOnly: true},
    {itemId: publicItem.id, itemRevision: publicItem.revision, privateOnly: false}
  ]});
  await f.call('natural_entry_privacy', privacy);
  current = await f.get(referenceId);
  assert.equal(
    one(current.storyFragments, (i: any) => i.id === privateItem.id, 'privado').private_only,
    true
  );
  assert.equal(
    one(current.storyFragments, (i: any) => i.id === publicItem.id, 'público').private_only,
    false
  );

  const other = await fixture();
  await assert.rejects(
    other.call('natural_reference_get', {profileId: f.profileId, referenceId}),
    {code: 'FORBIDDEN'}
  );
  for (const [task, args] of [
    ['natural_reference_list', {profileId: f.profileId}],
    ['natural_reference_get', {profileId: f.profileId, referenceId}],
    ['natural_inventory_save', {
      profileId: f.profileId, operationId: uuid(), expectedEpoch: await f.epoch(),
      bankId: naturalBank.bank_id, bankVersion: 1, collectionId: COLLECTION,
      rows: [{id: uuid(), label: 'MCP sintético', expectedRevision: 0, details}]
    }],
    ['natural_entry_save', await saveArgs(
      f, referenceId, current, 'Repertório privado sintético', details
    )],
    ['natural_entry_privacy', await scoped(f, referenceId, current, {items: [
      {itemId: privateItem.id, itemRevision: current.storyFragments.find(
        (i: any) => i.id === privateItem.id
      ).revision, privateOnly: true}
    ]})],
    ['natural_entry_delete', await scoped(f, referenceId, current)]
  ]) {
    await assert.rejects(f.call(task, args, 'mcp'), {code: 'FORBIDDEN'});
  }

  const allItems = [...current.items, ...current.storyFragments];
  const itemIds = [...new Set(allItems.map((item: any) => item.id))];
  const beforeDelete = (await ctx.admin.query(
    'select id from um.memory_items where profile_id=$1 order by id',
    [f.profileId]
  )).rows;
  await f.call('natural_entry_delete', await scoped(f, referenceId, current));

  const deleted=await f.get(referenceId);assert.ok(deleted.reference.deleted_at);assert.ok(deleted.items.every((i:any)=>i.value===null&&i.semantic_state==='deleted'));assert.equal(deleted.history.length,0);
  await assert.rejects(
    other.call('natural_reference_get', {profileId: other.profileId, referenceId}),
    {code: 'NOT_FOUND'}
  );
  const afterIds = new Set((await ctx.admin.query(
    'select id from um.memory_items where profile_id=$1 order by id',
    [f.profileId]
  )).rows.map((row: any) => row.id));
  for (const itemId of itemIds) {
    assert.ok(afterIds.has(itemId), `item ${itemId} deve permanecer tombstoned`);
  }
  assert.ok(beforeDelete.length >= itemIds.length);const erased=(await ctx.admin.query('select value,semantic_state,guided_active from um.memory_items where profile_id=$1',[f.profileId])).rows;assert.ok(erased.every(i=>i.value===null&&i.semantic_state==='deleted'&&!i.guided_active));
});


test('modelo físico: ambiguidade, separação reversível, repetição e isolamento SQL',async()=>{
 const f=await fixture(),source=await f.old('Gosto de sopa de legumes, que leva cenoura.'),names=[uuid(),uuid()];
 await f.call('natural_inventory_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:COLLECTION,rows:names.map(id=>({id,label:'Sopa de legumes',expectedRevision:0}))});
 assert.equal((await f.call('natural_reference_list',{profileId:f.profileId})).total,2);
 assert.ok((await f.call('natural_earlier_list',{profileId:f.profileId})).items.some((i:any)=>i.id===source.itemId));
 const original=(await f.get(source.id)).items.find((i:any)=>i.id===source.itemId),target=await f.get(names[0]);
 await f.call('natural_presentation_save',await f.present(original,target));
 assert.equal((await f.get(names[0])).storyFragments[0].id,source.itemId);
 await f.call('natural_presentation_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),sourceItemId:source.itemId,sourceRevision:original.revision,targetReferenceId:null,targetLabelRevision:null,expectedRevision:1,decision:'separate'});
 const before=await snapshot(f.profileId);
 await transaction(f.owner,async db=>{await db.query('select um.reconcile_repertoire_entries($1)',[f.profileId]);await db.query('select um.reconcile_repertoire_entries($1)',[f.profileId]);});
 assert.deepEqual(await snapshot(f.profileId),before);
 const sourceMap=before.sources.find((r:any)=>r.source_reference_id===source.id);assert.equal(sourceMap.entry_id,source.id);
 assert.deepEqual((await f.get(source.id)).items.find((i:any)=>i.id===source.itemId),original);
 for(const table of ['repertoire_sources','repertoire_entries','repertoire_fragments','repertoire_moves']){
  await assert.rejects(transaction(f.owner,db=>db.query(`delete from um.${table} where profile_id=$1`,[f.profileId])),{code:'42501'});
 }
 const other=await fixture();await assert.rejects(transaction(other.owner,db=>db.query('select um.reconcile_repertoire_entries($1)',[f.profileId])),{code:'P0001'});
 await assert.rejects(transaction({...f.owner,channel:'mcp'},db=>db.query('select um.reconcile_repertoire_entries($1)',[f.profileId])),{code:'P0001'});
 const hidden=await transaction({...f.owner,channel:'mcp'},db=>db.query('select id from um.repertoire_entries where profile_id=$1',[f.profileId]));assert.equal(hidden.rowCount,0);
 assert.deepEqual(await snapshot(f.profileId),before);
});

test('memória anterior conserva recusa, vazio original e histórico depois de edição',async()=>{
 const f=await fixture(),itemId=uuid();await f.call('memory_save',{profileId:f.profileId,operationId:uuid(),itemId,questionKey:'QFP-12',kind:'context',expectedRevision:0,expectedEpoch:await f.epoch(),state:'skipped',value:null,privateOnly:true});
 await f.call('memory_save',{profileId:f.profileId,operationId:uuid(),itemId,questionKey:'QFP-12',kind:'context',expectedRevision:1,expectedEpoch:await f.epoch(),state:'answered',value:'Texto sintético inteiro. Outra frase permanece no mesmo relato.',privateOnly:true});
 const saved=await f.call('natural_earlier_get',{profileId:f.profileId,itemId});assert.equal(saved.history.length,1);assert.equal(saved.history[0].state,'skipped');assert.equal(saved.history[0].value,null);
 const targetId=await f.inventory('Item escolhido pelo estudante'),target=await f.get(targetId);await f.call('natural_presentation_save',await f.present(saved.item,target));
 const shown=await f.get(targetId);assert.equal(shown.storyFragments.filter((i:any)=>i.id===itemId).length,1);assert.ok(shown.history.some((h:any)=>h.item_id===itemId&&h.state==='skipped'&&h.value===null));
});

test('regra semântica SQL rejeita frases compostas e nomes isolados; UUIDs independentes não colidem',async()=>{
 for(const [input,expected]of [['Gosto de tonkatsu kare, que é arroz, kare e tonkatsu.','tonkatsu kare'],['  Eu gosto de Sopa.  ','sopa'],['Sopa',null],['Não gosto de sopa',null],['Gosto de sopa e arroz',null],['Talvez eu goste de sopa',null],['Gosto de sopa, e também de arroz',null],['Gosto de sopa\nOutro prato',null]])assert.equal((await ctx.admin.query('select um.repertoire_food_name($1) value',[input])).rows[0].value,expected,input!);
 const f=await fixture(),id=await f.inventory('Identidade sintética');await ctx.admin.query("insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,value,provenance) values($1,$2,'synthetic:collision','context','answered','\"\"'::jsonb,'{}')",[id,f.profileId]);
 const mapped=(await ctx.admin.query('select * from um.repertoire_fragments where item_id=$1',[id])).rows[0];assert.notEqual(mapped.entry_id,id);assert.equal(mapped.entry_id,mapped.original_entry_id);assert.equal(mapped.original_reference_id,null);assert.equal((await ctx.admin.query('select value from um.memory_items where id=$1',[id])).rows[0].value,'');
});

test('privacidade enviada sem detalhes não é descartada; reativação conserva a restrição original',async()=>{
 const f=await fixture(),id=uuid();await f.call('natural_inventory_save',{profileId:f.profileId,operationId:uuid(),expectedEpoch:await f.epoch(),bankId:naturalBank.bank_id,bankVersion:1,collectionId:COLLECTION,rows:[{id,label:'Nome privado sintético',expectedRevision:0,privateFields:['identity.label']}]});
 const named=await f.get(id);assert.equal(named.items[0].private_only,true);
 const details=foodDetails();await f.call('natural_details_save',{profileId:f.profileId,referenceId:id,operationId:uuid(),expectedEpoch:await f.epoch(),expectedRevision:named.reference.reference_revision,bankId:naturalBank.bank_id,bankVersion:1,collectionId:COLLECTION,details,privateFields:['identity.label','comida.facet.culinarias']});
 await f.call('natural_entry_save',await saveArgs(f,id,await f.get(id),'Nome privado sintético',empty));
 await f.call('natural_entry_save',await saveArgs(f,id,await f.get(id),'Nome privado sintético',details));
 const restored=await f.get(id);assert.equal(restored.items.find((i:any)=>i.provenance.fieldId==='comida.facet.culinarias').private_only,true);assert.equal((await ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[f.profileId])).rows[0].n,0);
});
