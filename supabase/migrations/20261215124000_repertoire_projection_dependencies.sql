-- Remove ineligible nodes until every projected dependency is itself projected.
-- The finite candidate set handles cycles without recursive expansion.
create or replace function um.project_selected_memory(target uuid,selection jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare selected_ids uuid[]; next_ids uuid[]; begin
 select coalesce(array_agg(m.id),'{}'::uuid[]) into selected_ids
 from um.preparations p join um.memory_items m on m.profile_id=p.profile_id
 where p.id=target
 and exists(select 1 from jsonb_array_elements(selection) s where s->>'itemId'=m.id::text and s->>'revision'=m.revision::text)
 and not m.private_only and m.question_key<>'QFP-15' and m.semantic_state='answered' and um.guided_memory_eligible(m.id)
 and (coalesce(m.provenance->>'purpose','') not in ('explanation_preferences','chosen_excerpt') or m.provenance->>'preparationId'=p.id::text);
 loop
  select coalesce(array_agg(m.id),'{}'::uuid[]) into next_ids from um.memory_items m where m.id=any(selected_ids)
  and not exists(select 1 from jsonb_array_elements(coalesce(m.provenance->'contextDependencies','[]')) d
   where not exists(select 1 from um.memory_items dependency where dependency.id=any(selected_ids) and dependency.id::text=d->>'itemId' and dependency.revision::text=d->>'revision'));
  exit when cardinality(next_ids)=cardinality(selected_ids);
  selected_ids:=next_ids;
 end loop;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'revision',m.revision,'kind',m.kind,'state',m.semantic_state,'value',m.value,'provenance',m.provenance) order by m.id),'[]'::jsonb) from um.memory_items m where m.id=any(selected_ids));
end $$;
revoke all on function um.project_selected_memory(uuid,jsonb) from public,anon,authenticated;
