import type {Transaction} from './db.ts';
import type {Entry} from './entries.ts';
import {ensure} from './errors.ts';

const accentMarks=Array.from({length:112},(_,i)=>String.fromCodePoint(0x300+i)).join('');

export async function findEntries(db:Transaction,a:any){
 const limit=a.limit??40;
 const paged=(items:Entry[])=>({items:items.slice(0,limit),nextCursor:items.length>limit?items[limit-1].id:null});
 const args=[a.profileId,a.cursor??null,limit+1];
 if(!a.query&&a.kind==='evento'&&a.text){
  // Expand references once per search. Names and preferences stay on their
  // own targets, so a note on another record cannot make this event match.
  const term=String(a.text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/gu,' ').trim();
  return paged((await db.query(`with
   nodes as materialized (select id,kind,body from um.entries where profile_id=$1 and kind in ('nota','marca','ficha')),
   words as (
    select id,concat_ws(' ',body->>'titulo',body->>'texto',body->>'significado',
      case body->>'perspectiva' when 'relato' then 'Relato de outra pessoa' else body->>'perspectiva' end) as value
      from um.entries where profile_id=$1 and kind='evento'
    union all
    select (body->>'em')::uuid,body->>'texto' from nodes where kind='nota'
    union all
    select (m.body->>'evento')::uuid,concat_ws(' ',a->>'papel',a->>'forma',a->>'pontoDeVista',
      case a->'preferencia'->>'tipo' when 'interesse' then 'Tenho interesse' else a->'preferencia'->>'tipo' end,
      a->'preferencia'->>'nota',f.body->>'nome',f.body->>'pista',f.body->>'nomes')
    from nodes m cross join lateral jsonb_array_elements(m.body->'alvos') a
    join nodes f on f.id=(a->>'id')::uuid and f.kind='ficha' where m.kind='marca'
   )
   select e.id,e.kind,e.revision,e.body from um.entries e where e.profile_id=$1 and e.kind='evento'
   and ($2::uuid is null or e.id>$2)
   and ($6::uuid is null or exists(select from um.entry_links l where l.profile_id=$1
    and ((l.source_id=e.id and l.target_id=$6) or (l.target_id=e.id and l.source_id=$6))))
   and e.id in (select id from words where strpos(lower(regexp_replace(
     translate(normalize(value,NFD),$5,''),'[[:space:]]+',' ','g')),$4)>0)
   order by e.id limit $3`,[...args,term,accentMarks,a.relatedId])).rows);
 }
 if(!a.query){
  return paged((await db.query(`select id,kind,revision,body from um.entries e
   where profile_id=$1 and ($2::uuid is null or id>$2)
   and ($4::text is null or kind=$4)
   and ($5::uuid is null or exists(select 1 from um.entry_links l where l.profile_id=$1
    and ((l.source_id=e.id and l.target_id=$5) or (l.target_id=e.id and l.source_id=$5))))
   and ($6::text is null or to_tsvector('simple',body) @@ plainto_tsquery('simple',$6)
    or strpos(lower(concat_ws(' ',body->>'nome',body->>'titulo',body->>'texto',body->>'nomes')),lower($6))>0)
   order by id limit $3`,[...args,a.kind,a.relatedId,a.text])).rows);
 }
 const q=a.query;
 const match=!!(q.ficha||q.nome||q.papel||q.obra||q.eixo||q.pontoDeVista);
 // All predicates on a participant must hold on one target of one occurrence.
 if(q.ficha&&!q.herdar&&!q.descendentes&&!q.contidos&&!q.nome&&!q.rel&&!q.estado&&!q.eixo){
  const rows=await db.query(`select e.id,e.kind,e.revision,e.body from um.entries e where e.profile_id=$1 and e.kind='evento'
    and ($2::uuid is null or e.id>$2) and ($9::text is null or strpos(lower(e.body->>'texto'),lower($9))>0)
    and ($10::text is null or e.body->>'perspectiva'=$10)
    and exists(select 1 from um.entry_links l join um.entries m on m.profile_id=l.profile_id and m.id=l.source_id
      where l.profile_id=$1 and l.target_id=e.id and l.role='evento' and m.kind='marca'
      and ($5 or m.body->>'modo'='conjunto') and exists(
       select 1 from jsonb_array_elements(m.body->'alvos') t where t->>'id'=$4
       and ($6::text is null or t->>'papel'=$6) and ($7::text is null or t->>'obra'=$7) and ($8::text is null or t->>'pontoDeVista'=$8)))
    order by e.id limit $3`,[...args,q.ficha,!!q.incertas,q.papel,q.obra,q.pontoDeVista,q.texto,q.perspectiva]);
  return paged(rows.rows);
 }
 const rows=await db.query(`with recursive
 edge as (select id,body->>'rel' rel,(body->>'de')::uuid child,(body->>'para')::uuid parent
    from um.entries where profile_id=$1 and kind='ligacao'
    and coalesce(body->>'estado','afirmado') in ('afirmado','confirmado','afirmacao')),
 refs(id) as (
   select id from um.entries e where profile_id=$1 and kind='ficha' and ($4::uuid is null or id=$4)
   and ($5::text is null or lower(body->>'nome')=lower($5) or exists(
    select 1 from jsonb_array_elements_text(body->'nomes') n where lower(n)=lower($5)))
   and ($6::text is null or body->>'eixo'=$6)
   union select child from edge join refs on parent=refs.id where rel=any($7::text[])),
 hit(id,ficha) as (
   select (m.body->>'evento')::uuid,r.id from um.entries m
    cross join lateral jsonb_array_elements(m.body->'alvos') t
    join refs r on r.id=(t->>'id')::uuid
    where $8 and m.profile_id=$1 and m.kind='marca' and ($9 or m.body->>'modo'='conjunto')
    and ($10::text is null or t->>'papel'=$10) and ($11::text is null or t->>'obra'=$11)
    and ($12::text is null or t->>'pontoDeVista'=$12)
   union select child,h.ficha from edge join hit h on parent=h.id where $13 and rel='parte')
 select e.id,e.kind,e.revision,e.body from um.entries e where e.profile_id=$1 and e.kind='evento'
 and ($2::uuid is null or e.id>$2) and (not $8 or e.id in(select id from hit))
 and ($14::text is null or strpos(lower(e.body->>'texto'),lower($14))>0)
 and ($15::text is null or e.body->>'perspectiva'=$15)
 and ($16::text is null and $17::text is null or exists(select 1 from um.entries l where l.profile_id=$1 and l.kind='ligacao'
  and ($16 is null or l.body->>'rel'=$16) and ($17 is null or l.body->>'estado'=$17)
  and e.id::text in (l.body->>'de',l.body->>'para',l.body->>'escopo')))
 order by e.id limit $3`,[...args,q.ficha,q.nome,q.eixo,[...q.descendentes?['exemplar','subtipo']:[],...q.contidos?['dentro']:[]],
   match,!!q.incertas,q.papel,q.obra,q.pontoDeVista,!!q.herdar,q.texto,q.perspectiva,q.rel,q.estado]);
 return paged(rows.rows);
}

export async function getEntry(db:Transaction,task:string,a:any,sourceGrant=false){
 const args=[a.profileId,a.id];
 if(task==='repertoire_history'){
  const items=(await db.query('select id,kind,revision,body,updated_at from um.entry_versions where profile_id=$1 and id=$2 and revision<$3 order by revision desc limit 21',[...args,a.before??2147483647])).rows;
  return {items:items.slice(0,20),nextBefore:items.length>20?items[19].revision:null};
 }
 if(task==='repertoire_read'){
  const row=(await db.query(`select id,revision,substring(body->>'texto' from $4::integer for $5::integer) as texto,length(body->>'texto') as total
   from ${sourceGrant?'um.entries':'um.entry_versions'} where profile_id=$1 and id=$2 and revision=$3 and kind='relato'`,[...args,a.revision,a.offset+1,a.limit??4000])).rows[0];
  ensure(row&&a.offset<=row.total,'NOT_FOUND','Passagem indisponível.',404);
  const end=a.offset+Array.from(row.texto).length;
  return {...row,offset:a.offset,nextOffset:end===row.total?null:end};
 }
 const row=(await db.query(a.revision?'select id,kind,revision,body from um.entry_versions where profile_id=$1 and id=$2 and revision=$3':
  'select id,kind,revision,body from um.entries where profile_id=$1 and id=$2',a.revision?[...args,a.revision]:args)).rows[0];
 ensure(row,'NOT_FOUND','Registro indisponível.',404);return row;
}
