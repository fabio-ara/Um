create or replace function um.author_memory_context(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; result jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'revision',m.revision,'kind',m.kind,'state',m.semantic_state,'value',m.value,'provenance',m.provenance) order by m.id),'[]'::jsonb)
 into result from um.memory_items m join um.memory_grants g on g.item_id=m.id and g.preparation_id=p.id
 where g.active and not m.private_only and m.question_key<>'QFP-15' and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and g.item_revision=m.revision and m.semantic_state='answered' and um.guided_memory_eligible(m.id) and um.memory_plan_context_allowed(p.id,coalesce(m.provenance->'contextDependencies','[]'::jsonb));
 return result;
end $$;

-- Labels of explicit linked references are dependencies, never automatic grants.
create function um.withdraw_linked_memory() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare linked uuid; begin
 if old.revision is distinct from new.revision or old.private_only is distinct from new.private_only or old.guided_active is distinct from new.guided_active then
  for linked in select m.id from um.memory_items m where m.profile_id=old.profile_id and m.id<>old.id and m.provenance->'contextDependencies' @> jsonb_build_array(jsonb_build_object('itemId',old.id)) loop
   perform um.withdraw_memory_derivatives(linked);
  end loop;
 end if;return new;
end $$;
revoke all on function um.withdraw_linked_memory() from public,anon,authenticated;
create trigger linked_memory_withdrawal after update on um.memory_items for each row execute function um.withdraw_linked_memory();
create index memory_items_natural_links on um.memory_items((value->>'referenceId')) where provenance ? 'naturalVersion';
