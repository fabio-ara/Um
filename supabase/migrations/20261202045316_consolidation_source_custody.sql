-- Grant revocation on transfer ends external authorship, not the student's
-- access to unchanged historical material. Explicit memory withdrawal erases it.
create or replace function um.source_context_valid(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s where s.id=target and not s.withdrawn and
  not exists(select 1 from jsonb_array_elements(s.memory_context) m where not exists(
   select 1 from um.memory_items i where i.id=(m->>'id')::uuid and i.revision=(m->>'revision')::integer and i.semantic_state='answered' and not i.private_only)))
$$;
create function um.source_author_context_valid(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s where s.id=target and um.preparation_author(s.preparation_id) and um.source_context_valid(s.id)
  and not exists(select 1 from jsonb_array_elements(s.memory_context) m where not exists(
   select 1 from um.memory_grants g where g.preparation_id=s.preparation_id and g.item_id=(m->>'id')::uuid and g.item_revision=(m->>'revision')::integer and g.active)))
$$;
create or replace function um.source_access(target uuid) returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
declare source um.sources; profile uuid; link record;begin
 select * into source from um.sources where id=target;
 if not found or not um.source_context_valid(target) then return false;end if;
 if source.preparation_id is not null then
  select profile_id into profile from um.preparations where id=source.preparation_id;
  if um.student_memory_access(profile) or um.source_author_context_valid(target) then return true;end if;
  for link in select course_id from um.course_sources where source_id=target loop
   if um.course_student(link.course_id) then return true;end if;
  end loop;
  return false;
 end if;
 if um.session_valid() and source.owner_id=auth.uid() then return true;end if;
 if source.metadata->'rights'->>'status' is null or source.metadata->'rights'->>'status'='private-use' then return false;end if;
 for link in select project_id from um.project_sources where source_id=target loop
  if um.project_access(link.project_id) then return true;end if;
 end loop;
 for link in select course_id from um.course_sources where source_id=target loop
  if um.course_access(link.course_id) then return true;end if;
 end loop;
 return false;
end $$;
create function um.source_mutation_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s where s.id=target and not s.withdrawn and
  (s.preparation_id is null and s.owner_id=auth.uid() and um.session_valid() or s.preparation_id is not null and
   (um.source_author_context_valid(s.id) or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
    and exists(select 1 from um.preparations p where p.id=s.preparation_id and um.profile_holder(p.profile_id)))))
$$;
revoke all on function um.source_mutation_access(uuid),um.source_author_context_valid(uuid) from public,anon;
grant execute on function um.source_mutation_access(uuid),um.source_author_context_valid(uuid) to authenticated;
create policy source_current_update on um.sources as restrictive for update to authenticated using(um.source_mutation_access(id)) with check(um.source_mutation_access(id));
create policy source_current_delete on um.sources as restrictive for delete to authenticated using(um.source_mutation_access(id));
create policy source_personal_update on um.sources for update to authenticated using(preparation_id is not null and um.source_mutation_access(id)) with check(preparation_id is not null and um.source_mutation_access(id));
create policy source_personal_delete on um.sources for delete to authenticated using(preparation_id is not null and um.source_mutation_access(id));
create policy source_revision_current on um.source_revisions as restrictive for insert to authenticated with check(um.source_mutation_access(source_id));
create policy source_revision_personal on um.source_revisions for insert to authenticated with check(um.source_mutation_access(source_id));
create policy source_pages_current on um.source_pages as restrictive for insert to authenticated with check(um.source_mutation_access(source_id));
create policy source_pages_personal on um.source_pages for insert to authenticated with check(um.source_mutation_access(source_id));
create policy source_index_current on um.source_block_index as restrictive for insert to authenticated with check(um.source_mutation_access(source_id));
create policy source_index_personal on um.source_block_index for insert to authenticated with check(um.source_mutation_access(source_id));
create policy files_source_update on um.files as restrictive for update to authenticated using(source_id is null or um.source_mutation_access(source_id)) with check(source_id is null or um.source_mutation_access(source_id));
create policy files_source_delete on um.files as restrictive for delete to authenticated using(source_id is null or um.source_mutation_access(source_id));
create policy files_source_insert on um.files as restrictive for insert to authenticated with check(source_id is null or um.source_mutation_access(source_id));
create policy files_personal_insert on um.files for insert to authenticated with check(owner_id=auth.uid() and um.session_valid() and source_id is not null and um.source_mutation_access(source_id) and project_id is null and profile_id is null);

-- A transfer moves future authoring responsibility, retaining creator provenance
-- and exact publication snapshots. No external permission is carried over.
create or replace function um.guard_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE';end if;
 if new.author_id<>old.author_id and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed and not new.study_evidence_allowed) then raise exception 'PREPARATION_SCOPE_IMMUTABLE';end if;
 if (new.author_allowed<>old.author_allowed or new.discourse_allowed<>old.discourse_allowed or new.study_evidence_allowed<>old.study_evidence_allowed) and not um.student_memory_access(old.profile_id)
 and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed and not new.study_evidence_allowed)
 and not um.restore_operator_active() then raise exception 'STUDENT_AUTHORIZATION_REQUIRED';end if;
 if (new.discourse_allowed or new.study_evidence_allowed) and not new.author_allowed then raise exception 'AUTHOR_AUTHORIZATION_REQUIRED';end if;
 return new;
end $$;
create or replace function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id and new.holder_id is not null and (old.holder_id is not null or exists(select 1 from um.memory_items where profile_id=old.id) or exists(select 1 from um.preparations where profile_id=old.id)) then
  update um.memory_grants set active=false,author_id=new.holder_id where profile_id=new.id;
  update um.preparations set author_id=new.holder_id,author_allowed=false,discourse_allowed=false,study_evidence_allowed=false,revision=revision+1 where profile_id=new.id;
  update um.courses set author_id=new.holder_id where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
 end if;
 return new;
end $$;
