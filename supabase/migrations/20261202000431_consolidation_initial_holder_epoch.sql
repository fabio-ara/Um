create or replace function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id and
 (old.holder_id is not null or exists(select 1 from um.memory_items where profile_id=old.id)
 or exists(select 1 from um.preparations where profile_id=old.id)) then
  update um.memory_grants set active=false where profile_id=new.id;
  update um.preparations set author_allowed=false,revision=revision+1 where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
 end if;
 return new;
end $$;
