-- A legacy answer keeps its public identity; its richer context is added only
-- on deliberate editing. No historical narrative is imported or inferred.
alter table um.repertoire_answers add column legacy_memory_id uuid;
alter table um.repertoire_answers add constraint ficha_legacy_memory_profile foreign key(profile_id,legacy_memory_id) references um.memory_items(profile_id,id) on delete cascade;
create unique index ficha_legacy_memory_once on um.repertoire_answers(profile_id,legacy_memory_id) where legacy_memory_id is not null;
alter table um.repertoire_ficha_excerpt_sources add constraint ficha_excerpt_item_profile foreign key(profile_id,item_id) references um.memory_items(profile_id,id) on delete cascade;
alter table um.repertoire_ficha_excerpt_sources add constraint ficha_excerpt_preparation_profile foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade;
revoke insert,update,delete on um.repertoire_ficha_history from authenticated;

create function um.ficha_legacy_memory_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.revision<>old.revision and coalesce(old.provenance->>'purpose','') not in ('chosen_excerpt','explanation_preferences') then
  insert into um.repertoire_ficha_history(profile_id,kind,record_id,revision,snapshot)
  values(old.profile_id,'memory',old.id,old.revision,to_jsonb(old)) on conflict do nothing;
  update um.repertoire_answers set value=new.value,
   state=case new.semantic_state when 'answered' then 'answered' when 'skipped' then 'skipped' when 'dont_know' then 'unknown' when 'dont_remember' then 'unknown' else 'unanswered' end,
   deleted_at=case when new.semantic_state='deleted' then now() else deleted_at end,
   revision=greatest(revision+1,new.revision),updated_at=now()
  where profile_id=new.profile_id and legacy_memory_id=new.id and
   (value is distinct from new.value or new.semantic_state='deleted' and deleted_at is null);
 end if;return new;
end $$;
create trigger ficha_legacy_memory after update on um.memory_items for each row execute function um.ficha_legacy_memory_change();
revoke all on function um.ficha_legacy_memory_change() from public,anon,authenticated;

create function um.ficha_deleted_source() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform um.withdraw_ficha_source(old.profile_id,tg_argv[0],old.id);
 return old;
end $$;
create trigger ficha_delete_source before delete on um.repertoire_answers for each row execute function um.ficha_deleted_source('answer');
create trigger ficha_delete_source before delete on um.repertoire_occasions for each row execute function um.ficha_deleted_source('occasion');
create trigger ficha_delete_source before delete on um.repertoire_questions for each row execute function um.ficha_deleted_source('question');
create trigger ficha_delete_source before delete on um.repertoire_stories for each row execute function um.ficha_deleted_source('story');
create trigger ficha_delete_source before delete on um.guided_references for each row execute function um.ficha_deleted_source('reference');
create trigger ficha_delete_source before delete on um.memory_items for each row execute function um.ficha_deleted_source('memory');
revoke all on function um.ficha_deleted_source() from public,anon,authenticated;

-- Direct participation edits must also withdraw dependent excerpts. The normal
-- atomic answer mutation already updates its revision in the same transaction.
create function um.ficha_participation_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='DELETE' then perform um.withdraw_ficha_source(old.profile_id,'answer',old.answer_id);return old;end if;
 if tg_op='UPDATE' and (new.id<>old.id or new.profile_id<>old.profile_id or new.answer_id<>old.answer_id) then raise exception 'FICHA_LINK_ORIGIN_IMMUTABLE';end if;
 perform um.withdraw_ficha_source(new.profile_id,'answer',new.answer_id);return new;
end $$;
create trigger ficha_participation_change after insert or update or delete on um.repertoire_participations for each row execute function um.ficha_participation_change();
revoke all on function um.ficha_participation_change() from public,anon,authenticated;

create or replace function um.withdraw_ficha_source(p uuid,k text,target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item uuid; begin
 for item in select s.item_id from um.repertoire_ficha_excerpt_sources s join um.memory_items m on m.id=s.item_id
  where s.profile_id=p and s.source_kind=k and s.source_id=target and not m.private_only loop
  perform um.withdraw_memory_derivatives(item);
  update um.memory_items set private_only=true,revision=revision+1,updated_at=now() where id=item;
 end loop;
end $$;
