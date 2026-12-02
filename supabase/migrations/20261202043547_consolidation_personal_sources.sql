-- Personal notes are derivatives, including their metadata, original file,
-- indexed pages and historical revisions. Public curricular sources remain reusable.
alter table um.sources add column preparation_id uuid references um.preparations(id) on delete cascade;
alter table um.sources add column memory_context jsonb not null default '[]' check(jsonb_typeof(memory_context)='array');
alter table um.sources add column withdrawn boolean not null default false;
alter table um.sources add constraint personal_source_context check((preparation_id is null and memory_context='[]') or (preparation_id is not null and jsonb_array_length(memory_context)>0));
create index personal_sources_by_preparation on um.sources(preparation_id) where preparation_id is not null;

create function um.source_context_valid(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s where s.id=target and not s.withdrawn and
  (s.preparation_id is null or not exists(select 1 from jsonb_array_elements(s.memory_context) m
   where not exists(select 1 from um.memory_grants g join um.memory_items i on i.id=g.item_id
    where g.preparation_id=s.preparation_id and g.item_id=(m->>'id')::uuid and g.active and g.item_revision=(m->>'revision')::integer
     and i.revision=g.item_revision and i.semantic_state='answered' and not i.private_only))))
$$;
alter function um.source_access(uuid) rename to source_access_without_personal_context;
create function um.source_access(target uuid) returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
declare source um.sources; profile uuid;begin
 select * into source from um.sources where id=target;
 if not found or not um.source_context_valid(target) then return false;end if;
 if source.preparation_id is null then return um.source_access_without_personal_context(target);end if;
 select profile_id into profile from um.preparations where id=source.preparation_id;
 return um.student_memory_access(profile) or um.preparation_author(source.preparation_id);
end $$;
revoke all on function um.source_access_without_personal_context(uuid) from public,anon,authenticated;
revoke all on function um.source_access(uuid),um.source_context_valid(uuid) from public,anon;
grant execute on function um.source_access(uuid),um.source_context_valid(uuid) to authenticated;
-- Restrictive policies close the old owner OR policies as well as direct reads.
create policy personal_source_read on um.sources as restrictive for select to authenticated using(um.source_access(id));
create policy personal_source_revision_read on um.source_revisions as restrictive for select to authenticated using(um.source_access(source_id));
create policy personal_source_file_read on um.files as restrictive for select to authenticated using(source_id is null or um.source_access(source_id));
-- Existing policies captured the previous function OID: replace their bindings.
alter policy source_pages_read on um.source_pages using(um.source_access(source_id));
alter policy source_blocks_read on um.source_block_index using(um.source_access(source_id));

create function um.guard_personal_source() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare item jsonb;begin
 if tg_op='UPDATE' then
  if new.preparation_id is distinct from old.preparation_id or new.memory_context<>old.memory_context or old.withdrawn and not new.withdrawn then raise exception 'SOURCE_CONTEXT_IMMUTABLE';end if;
  return new;
 end if;
 if new.preparation_id is not null then
  perform um.lock_authoring_memory(new.preparation_id);
  for item in select value from jsonb_array_elements(new.memory_context) loop
   if not exists(select 1 from um.memory_grants g join um.memory_items i on i.id=g.item_id where g.preparation_id=new.preparation_id and g.item_id=(item->>'id')::uuid and g.item_revision=(item->>'revision')::integer and g.active and i.revision=g.item_revision and i.semantic_state='answered' and not i.private_only) then raise exception 'CONTEXT_REVOKED';end if;
  end loop;
 end if;
 return new;
end $$;
create trigger guard_personal_source before insert or update on um.sources for each row execute function um.guard_personal_source();
create function um.guard_personal_source_link() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare source um.sources;begin
 select * into source from um.sources where id=new.source_id;
 if not um.source_access(new.source_id) then raise exception 'SOURCE_FORBIDDEN';end if;
 if source.preparation_id is not null then
  if tg_table_name='project_sources' then raise exception 'PERSONAL_SOURCE_SCOPE';end if;
  if not exists(select 1 from um.courses c where c.id=new.course_id and c.preparation_id=source.preparation_id) then raise exception 'PERSONAL_SOURCE_SCOPE';end if;
 end if;
 return new;
end $$;
create trigger guard_personal_course_source before insert or update on um.course_sources for each row execute function um.guard_personal_source_link();
create trigger guard_personal_project_source before insert or update on um.project_sources for each row execute function um.guard_personal_source_link();

alter function um.withdraw_memory_derivatives_internal(uuid,uuid) rename to withdraw_memory_derivatives_without_sources;
create function um.withdraw_memory_derivatives_internal(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare affected_sources uuid[]; affected_drafts uuid[]; profile uuid;begin
 select profile_id into profile from um.memory_items where id=target;
 select coalesce(array_agg(id),'{}'::uuid[]) into affected_sources from um.sources s where not s.withdrawn and (preparation is null or s.preparation_id=preparation) and exists(select 1 from jsonb_array_elements(s.memory_context) m where m->>'id'=target::text);
 -- Mark first so recursive discourse/memory withdrawal cannot revisit this source.
 update um.sources set withdrawn=true,metadata='{"withdrawn":true}' where id=any(affected_sources);
 select coalesce(array_agg(d.id),'{}'::uuid[]) into affected_drafts from um.course_drafts d where exists(select 1 from jsonb_object_keys(coalesce(d.inputs->'sourceRevisions','{}')) s where s::uuid=any(affected_sources));
 perform um.withdraw_course_drafts_internal(profile,affected_drafts);
 delete from um.source_pages where source_id=any(affected_sources);
 update um.source_revisions set metadata='{"withdrawn":true}',change_reason=null where source_id=any(affected_sources);
 delete from um.files where source_id=any(affected_sources);
 perform um.withdraw_memory_derivatives_without_sources(target,preparation);
end $$;
revoke all on function um.guard_personal_source(),um.guard_personal_source_link(),um.withdraw_memory_derivatives_internal(uuid,uuid),um.withdraw_memory_derivatives_without_sources(uuid,uuid) from public,anon,authenticated;
