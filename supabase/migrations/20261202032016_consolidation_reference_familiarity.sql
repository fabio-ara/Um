-- Separate declarations per reference in a list; editing the list invalidates all old indexed relations.
create or replace function um.invalidate_reference_familiarity() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare child uuid; begin
 if new.value is not distinct from old.value and new.semantic_state=old.semantic_state and new.private_only=old.private_only then return new; end if;
 for child in select id from um.memory_items where profile_id=old.profile_id and (question_key='QFP-14:'||old.id or question_key like 'QFP-14:'||old.id||':%') and semantic_state<>'deleted' loop
  perform um.withdraw_memory_derivatives_internal(child);
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1,updated_at=now() where id=child;
 end loop;
 return new;
end $$;

