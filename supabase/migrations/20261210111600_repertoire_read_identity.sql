-- A choice is permanently owned by the original profile and answer.
create function um.keep_repertoire_read_identity() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.source_item_id<>old.source_item_id then
  raise exception 'Presentation identity is immutable' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function um.keep_repertoire_read_identity() from public;
create trigger repertoire_read_identity before update on um.repertoire_read_links
 for each row execute function um.keep_repertoire_read_identity();
