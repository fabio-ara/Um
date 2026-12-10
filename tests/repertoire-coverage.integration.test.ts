import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {localContext} from './local-context.ts';
import {execute} from '../src/service.ts';
import {naturalBank} from '../src/natural-bank.ts';
import {semanticFixture} from './repertoire-semantic-fixture.ts';
import {isOrdinaryFragment} from '../src/repertoire-semantics.ts';
const ctx=await localContext();after(ctx.close);

test('persisted coverage preserves originals and rights, accepts old queued edits and revives the source after a dependency changes',async()=>{
 const owner=await ctx.account(),call=(task:any,args:any)=>execute(task,args,owner,'app') as Promise<any>;
 const profileId=(await call('profile_create',{operationId:uuid(),self:true,fields:{name:'Pessoa fictícia'}})).result.profileId;
 const epoch=async()=>Number((await call('memory_epoch_get',{profileId})).epoch),ids=await semanticFixture({profileId,call,epoch});
 const get=()=>call('natural_reference_get',{profileId,referenceId:ids.food});
 const initial=await get(),source=initial.originals.find((i:any)=>i.id===ids.oldLabel);
 const targets=initial.originals.filter((i:any)=>i.guided_reference_id===ids.food&&(i.provenance.questionId==='identity.label'||i.provenance.fieldId==='coz_pratos.componentes.nomes'));
 assert.equal(targets.length,2);assert.ok(source.private_only);
 const snapshot=async()=>JSON.stringify((await ctx.admin.query('select * from um.memory_items where profile_id=$1 order by id',[profileId])).rows);
 const before=await snapshot(),proof={version:1,sourceRevision:source.revision,method:'reviewed_overlap',by:targets.map((i:any)=>({itemId:i.id,revision:i.revision}))};
 const cover=()=>ctx.admin.query('update um.repertoire_fragments set coverage=$2 where item_id=$1',[source.id,proof]);await cover();
 assert.equal(await snapshot(),before);
 const covered=await get();assert.equal(covered.storyFragments.find((i:any)=>i.id===source.id).readingCovered,true);
 assert.ok(!covered.storyFragments.filter(isOrdinaryFragment).some((i:any)=>i.id===source.id));
 assert.deepEqual(covered.originals.find((i:any)=>i.id===source.id).value,source.value);
 assert.equal(covered.originals.find((i:any)=>i.id===source.id).private_only,true);
 const grants=await ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[profileId]);assert.equal(grants.rows[0].n,0);
 const stranger=await ctx.account();await assert.rejects(execute('natural_reference_get',{profileId,referenceId:ids.food},stranger,'app'));
 // A former offline editor still submits the same original ID and revision.
 await call('natural_entry_save',{profileId,referenceId:ids.food,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:covered.reference.reference_revision,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',label:covered.label,details:covered.details,fragmentEdits:[{itemId:source.id,itemRevision:source.revision,value:'Gosto da sopa inventada. Uma oficina me apresentou essa receita.'}]});
 const changed=await get();assert.ok(changed.storyFragments.filter(isOrdinaryFragment).some((i:any)=>i.id===source.id));
 assert.ok(changed.history.some((h:any)=>h.item_id===source.id&&h.value===source.value));
 assert.equal(changed.originals.find((i:any)=>i.id===source.id).private_only,true);
 // Refresh the proof for this synthetic test, then change only a covering value.
 const currentSource=changed.originals.find((i:any)=>i.id===source.id);proof.sourceRevision=currentSource.revision;await cover();
 const target=targets.find((i:any)=>i.provenance.fieldId);const current=await get();
 await call('natural_entry_save',{profileId,referenceId:ids.food,operationId:uuid(),expectedEpoch:await epoch(),expectedRevision:current.reference.reference_revision,bankId:naturalBank.bank_id,bankVersion:1,collectionId:'cozinha.comida',label:current.label,details:current.details,fragmentEdits:[{itemId:target.id,itemRevision:target.revision,value:['Ervilhas']} ]});
 assert.ok((await get()).storyFragments.filter(isOrdinaryFragment).some((i:any)=>i.id===source.id));
 assert.equal((await ctx.admin.query('select count(*)::int n from um.memory_grants where profile_id=$1',[profileId])).rows[0].n,0);
});
