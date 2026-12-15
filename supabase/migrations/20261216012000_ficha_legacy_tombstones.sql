-- The previous contract clears a withdrawn value. The new recoverable answer
-- retains its last value, original and history behind its tombstone.
create or replace function um.ficha_legacy_memory_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare next_state text; begin
 if new.revision<>old.revision and coalesce(old.provenance->>'purpose','') not in ('chosen_excerpt','explanation_preferences') then
  insert into um.repertoire_ficha_history(profile_id,kind,record_id,revision,snapshot)
  values(old.profile_id,'memory',old.id,old.revision,to_jsonb(old)) on conflict do nothing;
  next_state=case new.semantic_state when 'answered' then 'answered' when 'skipped' then 'skipped' when 'dont_know' then 'unknown' when 'dont_remember' then 'unknown' else 'unanswered' end;
  update um.repertoire_answers set
   value=case when new.semantic_state='deleted' then value else new.value end,
   state=case when new.semantic_state='deleted' then state else next_state end,
   deleted_at=case when new.semantic_state='deleted' then coalesce(deleted_at,now()) else deleted_at end,
   revision=greatest(revision+1,new.revision),updated_at=now()
  where profile_id=new.profile_id and legacy_memory_id=new.id and
   (new.semantic_state='deleted' and deleted_at is null or new.semantic_state<>'deleted' and (value is distinct from new.value or state<>next_state));
 end if;return new;
end $$;
