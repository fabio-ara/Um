-- Profile cascades already remove every memory item. An AFTER DELETE trigger
-- avoids modifying rows scheduled for deletion by that same cascade.
drop trigger separated_references_changed on um.memory_items;
create trigger separated_references_changed before update on um.memory_items for each row execute function um.invalidate_separated_references();
create function um.erase_separated_references() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare child uuid;begin
 if not exists(select 1 from um.profiles where id=old.profile_id) then return old;end if;
 for child in select id from um.memory_items where profile_id=old.profile_id and question_key='reference:'||id and provenance->>'parentId'=old.id::text loop
  perform um.withdraw_memory_derivatives_internal(child);
  delete from um.memory_items where id=child;
 end loop;
 return old;
end $$;
create trigger separated_references_erased after delete on um.memory_items for each row execute function um.erase_separated_references();
revoke all on function um.erase_separated_references() from public,anon,authenticated;
