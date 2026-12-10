-- Authorization replacement temporarily disables even retained grants. Evaluate
-- the final grant at commit so an unchanged authorization is not a withdrawal.
drop trigger memory_plan_grant_withdrawal on um.memory_grants;
create or replace function um.withdraw_memory_plan_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare linked uuid;
begin
 if old.active and old.recipient='chatgpt' and not exists(select 1 from um.memory_grants g where g.preparation_id=old.preparation_id and g.item_id=old.item_id and g.active and g.item_revision=old.item_revision and g.profile_id=old.profile_id and g.author_id=old.author_id and g.purpose=old.purpose and g.recipient=old.recipient) then
  update um.memory_plans set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_records set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_record_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  for linked in select m.id from um.memory_items m where m.profile_id=old.profile_id and m.id<>old.item_id and m.provenance->'contextDependencies' @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision)) loop
   perform um.withdraw_memory_derivatives(linked,old.preparation_id);
  end loop;
 end if;
 return new;
end $$;
create constraint trigger memory_plan_grant_withdrawal after update or delete on um.memory_grants deferrable initially deferred for each row execute function um.withdraw_memory_plan_grant();

-- A relationship grant cannot bypass its exact, separately authorized label.
create or replace function um.memory_derivation_allowed(item uuid,draft uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.course_drafts d join um.courses c on c.id=d.course_id join um.preparations p on p.id=c.preparation_id join um.memory_grants g on g.preparation_id=p.id join um.memory_items m on m.id=g.item_id
 where d.id=draft and g.item_id=item and g.active and g.item_revision=m.revision and g.profile_id=c.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and um.preparation_author(p.id) and m.semantic_state='answered' and not m.private_only and um.guided_memory_eligible(m.id) and um.memory_plan_context_allowed(p.id,coalesce(m.provenance->'contextDependencies','[]'::jsonb)))
$$;
