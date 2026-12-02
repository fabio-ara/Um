-- Policies retain a function OID after rename. Both OIDs must enforce the new
-- rule: the former name is now only a compatibility forwarding function.
create or replace function um.source_access(target uuid) returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
declare source um.sources; profile uuid; link record;begin
 select * into source from um.sources where id=target;
 if not found or not um.source_context_valid(target) then return false;end if;
 if source.preparation_id is not null then
  select profile_id into profile from um.preparations where id=source.preparation_id;
  return um.student_memory_access(profile) or um.preparation_author(source.preparation_id);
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
create or replace function um.source_access_without_personal_context(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.source_access(target)
$$;
grant execute on function um.source_access_without_personal_context(uuid) to authenticated;
