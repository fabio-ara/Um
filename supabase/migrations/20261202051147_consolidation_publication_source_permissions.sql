-- Rights can be checked without exposing the original personal source. The
-- course API returns only sourceDocuments captured in the reviewed publication.
create function um.course_source_permissions(target uuid) returns table(id uuid,offline_allowed boolean)
language sql stable security definer set search_path=pg_catalog as $$
 select s.id,coalesce((s.metadata->'rights'->>'offlineAllowed')::boolean,false)
 from um.courses c join um.course_sources cs on cs.course_id=c.id join um.sources s on s.id=cs.source_id
 where c.id=target and um.course_access(c.id) and
 (um.source_access(s.id) or s.preparation_id=c.preparation_id and um.course_student(c.id) and um.source_context_valid(s.id))
$$;
revoke all on function um.course_source_permissions(uuid) from public,anon;
grant execute on function um.course_source_permissions(uuid) to authenticated;
