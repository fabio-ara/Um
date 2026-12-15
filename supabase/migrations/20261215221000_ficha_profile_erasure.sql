-- During profile erasure all derivatives are removed by their own profile FKs.
-- Do not recreate/revoke children after their parent has already disappeared.
create or replace function um.withdraw_ficha_source(p uuid,k text,target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item uuid; begin
 if not exists(select 1 from um.profiles where id=p) then return;end if;
 for item in select s.item_id from um.repertoire_ficha_excerpt_sources s join um.memory_items m on m.id=s.item_id
  where s.profile_id=p and s.source_kind=k and s.source_id=target and not m.private_only loop
  perform um.withdraw_memory_derivatives(item);
  update um.memory_items set private_only=true,revision=revision+1,updated_at=now() where id=item;
 end loop;
end $$;
