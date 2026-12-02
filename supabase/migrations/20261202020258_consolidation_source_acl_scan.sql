-- Match the source first, then evaluate only its links. The SQL OR/EXISTS plan
-- could repeatedly evaluate unrelated course ACLs for each indexed source block.
-- Ownership, current rights, project ACL and course ACL remain unchanged.
create index if not exists course_sources_by_source on um.course_sources(source_id,course_id);
create index if not exists project_sources_by_source on um.project_sources(source_id,project_id);
create or replace function um.source_access(target uuid) returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
declare source um.sources; link record;begin
 select * into source from um.sources where id=target;
 if not found then return false;end if;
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
