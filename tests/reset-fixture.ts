import assert from 'node:assert/strict';
import {randomUUID as uuid,createHash} from 'node:crypto';
import type {localContext} from './local-context.ts';
const proof={candidateSha:'a'.repeat(40),web:'isolated-test',backend:'isolated-test',android:'synthetic gate fixture; not APK proof',acceptance:'transactional erasure test only'};
const quoted=(name:string)=>{assert.match(name,/^[a-z_]+$/);return '"'+name+'"';};
const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export async function sealSyntheticReset(ctx:Awaited<ReturnType<typeof localContext>>,ownerId:string,profileId:string){
 const columns=(await ctx.admin.query(`select c.relname table_name,jsonb_agg(a.attname order by a.attnum) columns
  from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
  where n.nspname='um' and c.relkind='r' group by c.relname`)).rows;
 const fks=(await ctx.admin.query(`select parent.relname parent,child.relname child,
  array_agg(pa.attname::text order by k.ord) parents,array_agg(ca.attname::text order by k.ord) children
  from pg_constraint c join pg_class parent on parent.oid=c.confrelid join pg_class child on child.oid=c.conrelid
  join pg_namespace n on n.oid=child.relnamespace cross join lateral unnest(c.conkey,c.confkey) with ordinality k(ca,pa,ord)
  join pg_attribute pa on pa.attrelid=parent.oid and pa.attnum=k.pa join pg_attribute ca on ca.attrelid=child.oid and ca.attnum=k.ca
  where c.contype='f' and n.nspname='um' group by c.oid,parent.relname,child.relname`)).rows;
 const targets:any[]=[],seen=new Set<string>(),queue=[{table:'profiles',row:(await ctx.admin.query('select to_jsonb(t) r from um.profiles t where id=$1',[profileId])).rows[0].r}];
 while(queue.length){const {table,row}=queue.shift()!;
  const key=(await ctx.admin.query('select um.reset_row_key($1,$2) k',[table,row])).rows[0].k,mark=table+JSON.stringify(key);
  if(seen.has(mark))continue;seen.add(mark);
  if(['operations','study_operations'].includes(table))continue;
  const hash=(await ctx.admin.query('select md5($1::jsonb::text) h',[JSON.stringify(row)])).rows[0].h;
  targets.push({entity_type:table,identity:key,row_hash_without_biography:hash,operation:table==='profiles'?'clear_personal_fields_preserve_identity':'delete_exact_row'});
  for(const fk of fks.filter(f=>f.parent===table)){
   const values=fk.parents.map((name:string)=>row[name]);if(values.some((v:any)=>v===null||v===undefined))continue;
   const rows=(await ctx.admin.query(`select to_jsonb(t) r from um.${quoted(fk.child)} t where ${fk.children.map((name:string,i:number)=>quoted(name)+'=$'+(i+1)).join(' and ')}`,values)).rows;
   for(const {r} of rows)queue.push({table:fk.child,row:r});
  }
 }
 const payload={campaign_id:'synthetic-reset-'+uuid(),resolved_target:{owner_id:ownerId,profile_ids:[profileId]},cutoff_utc:new Date().toISOString(),targets};
 const serialized=JSON.stringify(canonical(payload)),hash=createHash('sha256').update(serialized).digest('hex');
 const result=(await ctx.admin.query('select um.seal_reset_campaign($1,$2,$3) r',[serialized,hash,JSON.stringify(columns)])).rows[0].r;
 assert.equal(result.state,'sealed');
 return {id:payload.campaign_id,hash,payload,serialized,columns,run:async()=>(await ctx.admin.query('select um.run_reset_campaign($1,$2,$3) r',[payload.campaign_id,hash,proof])).rows[0].r};
}
