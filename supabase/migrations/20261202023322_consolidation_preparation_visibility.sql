-- A profile administrator is not the authorized recipient of a student's
-- preparation objective or private next step on the MCP channel.
create or replace function um.preparation_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.preparations p where p.id=target and
 (um.preparation_author(p.id) or um.student_memory_access(p.profile_id) or
 coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(p.profile_id)))
$$;
alter policy preparation_read on um.preparations using(
 um.student_memory_access(profile_id) or um.session_valid() and author_id=auth.uid() and author_allowed or
 coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(profile_id));
alter policy preparation_update on um.preparations using(um.preparation_access(id)) with check(um.preparation_access(id));

-- Creation returns only an opaque receipt. It does not make subsequently saved
-- student context visible to the initiating author before consent.
create function um.new_preparation(profile uuid,title text,objective jsonb,next_step text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid;begin
 if not um.profile_admin(profile) then raise exception 'PROFILE_FORBIDDEN';end if;
 if objective->>'purpose' not in ('contest','personal_integration') or length(title) not between 1 and 500 or length(next_step) not between 1 and 12000 then raise exception 'INVALID_PREPARATION';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(profile,auth.uid(),auth.uid(),objective->>'purpose',title,objective,next_step,um.student_memory_access(profile)) returning id into result;
 return result;
end $$;
revoke all on function um.new_preparation(uuid,text,jsonb,text) from public,anon;
grant execute on function um.new_preparation(uuid,text,jsonb,text) to authenticated;
