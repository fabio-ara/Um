-- Guided identity is assigned on INSERT, never by reclassifying a saved QFP answer.
-- Keep legacy edits unchanged and retain the existing history/deletion behavior.
create or replace function um.guided_memory_history() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.guided_reference_id is distinct from old.guided_reference_id then raise exception 'GUIDED_IDENTITY_IMMUTABLE';end if;
 if old.guided_reference_id is null then return new;end if;
 if new.profile_id<>old.profile_id or new.question_key<>old.question_key then raise exception 'GUIDED_IDENTITY_IMMUTABLE';end if;
 if new.semantic_state='deleted' then delete from um.guided_answer_history where item_id=old.id;
 elsif new.revision<>old.revision then
  insert into um.guided_answer_history(item_id,profile_id,revision,state,value,provenance) values(old.id,old.profile_id,old.revision,old.semantic_state,old.value,old.provenance) on conflict do nothing;
 end if;
 return new;
end $$;
