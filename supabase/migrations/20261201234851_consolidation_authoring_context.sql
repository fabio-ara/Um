create or replace function um.course_admin(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and (um.profile_admin(c.profile_id) or um.preparation_author(c.preparation_id)))
$$;
create or replace function um.course_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and (um.course_admin(c.id) or c.profile_id=um.study_profile() and um.study_allows(c.id,'course')))
$$;
drop policy courses_write on um.courses;
create policy courses_write on um.courses for all to authenticated
 using(um.profile_admin(profile_id) or um.preparation_author(preparation_id))
 with check(um.profile_admin(profile_id) or um.preparation_author(preparation_id) and exists(select 1 from um.preparations p where p.id=courses.preparation_id and p.profile_id=courses.profile_id));
create function um.guard_course_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_op='UPDATE' and new.preparation_id is distinct from old.preparation_id then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if new.preparation_id is not null and not exists(select 1 from um.preparations p where p.id=new.preparation_id and p.profile_id=new.profile_id and p.author_id=new.author_id and p.purpose=coalesce(new.metadata->>'purpose','contest')) then raise exception 'PREPARATION_SCOPE_MISMATCH'; end if;
 return new;
end $$;
create trigger guard_course_preparation before insert or update on um.courses for each row execute function um.guard_course_preparation();
create function um.lock_authoring_memory(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare profile uuid; begin
 if not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select profile_id into profile from um.preparations where id=target;
 perform id from um.profiles where id=profile for share;
end $$;
-- Transfer keeps the student's memory but ends previously granted external authorship.
create function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id then
  update um.memory_grants set active=false where profile_id=new.id;
  -- The dedicated trigger below allows this only inside a genuine holder transfer.
  update um.preparations set author_allowed=false,revision=revision+1 where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
 end if;
 return new;
end $$;
create or replace function um.guard_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.author_id<>old.author_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if new.author_allowed<>old.author_allowed and not um.student_memory_access(old.profile_id) and not (pg_trigger_depth()>1 and not new.author_allowed) then raise exception 'STUDENT_AUTHORIZATION_REQUIRED'; end if;
 return new;
end $$;
create trigger transfer_memory_authority before update of holder_id on um.profiles for each row execute function um.transfer_memory_authority();
drop index um.course_identity;
create unique index course_identity on um.courses(profile_id,(coalesce(metadata->>'purpose','contest')),(metadata->>'contest'),(metadata->>'role'),(metadata->>'discipline'));
revoke all on function um.guard_course_preparation(),um.transfer_memory_authority() from public,anon,authenticated;
revoke all on function um.lock_authoring_memory(uuid) from public,anon;
grant execute on function um.lock_authoring_memory(uuid) to authenticated;
