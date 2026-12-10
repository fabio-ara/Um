-- A natural memory is tagged after its original insert. Keep the persisted
-- slot aligned when source metadata changes, without touching the declaration.
create or replace function um.repertoire_semantic_refresh() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.repertoire_may_write(new.profile_id) then raise exception 'Repertoire scope forbidden';end if;
 update um.repertoire_fragments set semantic=um.repertoire_semantic_field(new.provenance,new.question_key)
 where item_id=new.id and profile_id=new.profile_id and semantic is distinct from um.repertoire_semantic_field(new.provenance,new.question_key);
 return new;
end $$;
revoke all on function um.repertoire_semantic_refresh() from public,anon,authenticated;
drop trigger if exists repertoire_semantic_refresh on um.memory_items;
create trigger repertoire_semantic_refresh after update of provenance,question_key on um.memory_items for each row execute function um.repertoire_semantic_refresh();
