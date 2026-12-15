-- Retirement must also withdraw uses made through the earlier contracts.
-- Restoration never silently grants access again. Original content stays intact.
create or replace function um.ficha_origin_retired() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare item uuid; begin
 if new.deleted_at is distinct from old.deleted_at and new.deleted_at is not null and old.origin<>'self' then
  perform um.withdraw_ficha_source(old.profile_id,old.origin,old.source_id);
  for item in select m.id from um.memory_items m where m.profile_id=old.profile_id and
   (old.origin='memory' and m.id=old.source_id or old.origin='reference' and m.guided_reference_id=old.source_id or
    old.origin='story' and exists(select 1 from um.repertoire_excerpt_sources s where s.item_id=m.id and s.story_id=old.source_id)) loop
   perform um.withdraw_memory_derivatives(item);
   update um.memory_items set private_only=true,revision=revision+1,updated_at=now() where id=item and not private_only;
  end loop;
 end if;return new;
end $$;
