-- A presentation choice cannot bridge profiles, even through direct SQL under RLS.
create function um.check_repertoire_read_link() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not exists(select 1 from um.memory_items m where m.id=new.source_item_id and m.profile_id=new.profile_id)
 or (new.decision='together' and not exists(
  select 1 from um.guided_references r join um.memory_items m on m.guided_reference_id=r.id
  where r.id=new.target_reference_id and r.profile_id=new.profile_id
   and m.id=new.target_label_id and m.profile_id=new.profile_id
   and m.provenance->>'questionId' in ('identity.label','RGC-001')
 )) then raise exception 'Presentation scope mismatch' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function um.check_repertoire_read_link() from public;
create trigger repertoire_read_scope before insert or update on um.repertoire_read_links
 for each row execute function um.check_repertoire_read_link();

-- Refresh student caches without changing answers, revisions, grants or courses.
create function um.repertoire_read_epoch() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 update um.profiles set memory_epoch=memory_epoch+1 where id=coalesce(new.profile_id,old.profile_id);
 return coalesce(new,old);
end $$;
revoke all on function um.repertoire_read_epoch() from public;
create trigger repertoire_read_epoch after insert or update or delete on um.repertoire_read_links
 for each row execute function um.repertoire_read_epoch();
