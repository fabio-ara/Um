-- Authorization replacement temporarily disables even retained grants. Evaluate
-- the final grant at commit so an unchanged authorization is not a withdrawal.
drop trigger memory_plan_grant_withdrawal on um.memory_grants;
create or replace function um.withdraw_memory_plan_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.active and not exists(select 1 from um.memory_grants g where g.preparation_id=old.preparation_id and g.item_id=old.item_id and g.active and g.item_revision=old.item_revision) then
  update um.memory_plans set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_records set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
  update um.memory_plan_record_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id,'revision',old.item_revision));
 end if;
 return new;
end $$;
create constraint trigger memory_plan_grant_withdrawal after update on um.memory_grants deferrable initially deferred for each row execute function um.withdraw_memory_plan_grant();
