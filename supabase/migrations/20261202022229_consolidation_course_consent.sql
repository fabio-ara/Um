alter table um.preparations add column study_evidence_allowed boolean not null default false;

-- Existing courses remain available to students. Their former creator does not
-- receive implicit permission to export them or their study records to a chat.
insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,status,next_step,course_id)
select c.profile_id,c.author_id,c.author_id,coalesce(c.metadata->>'purpose','contest'),c.title,
 case when c.metadata->>'purpose'='personal_integration' then jsonb_build_object('purpose','personal_integration','goal',c.metadata->>'goal')
 else (c.metadata-'sourceIds'-'board')||jsonb_build_object('purpose','contest','sourceUrls','[]'::jsonb) end,
 case when c.active_revision is null then 'questions' else 'published' end,
 'Confira as permissões desta preparação no Um antes de retomar a autoria na conversa.',c.id
from um.courses c where c.preparation_id is null;
alter table um.courses disable trigger guard_course_preparation;
update um.courses c set preparation_id=p.id from um.preparations p where p.course_id=c.id and c.preparation_id is null;
alter table um.courses enable trigger guard_course_preparation;

create or replace function um.course_admin(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and
 (um.preparation_author(c.preparation_id) or
 coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(c.profile_id)))
$$;
create or replace function um.course_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and (um.course_admin(c.id) or um.course_student(c.id)))
$$;
drop policy courses_write on um.courses;
create policy courses_write on um.courses for all to authenticated
 using(um.preparation_author(preparation_id) or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(profile_id))
 with check((um.preparation_author(preparation_id) and exists(select 1 from um.preparations p where p.id=courses.preparation_id and p.profile_id=courses.profile_id)) or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(profile_id));

create function um.course_evidence_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.course_student(target) or exists(select 1 from um.courses c join um.preparations p on p.id=c.preparation_id where c.id=target and p.study_evidence_allowed and um.preparation_author(p.id))
$$;
revoke all on function um.course_evidence_access(uuid) from public,anon;
grant execute on function um.course_evidence_access(uuid) to authenticated;
drop policy course_progress_access on um.course_progress;
create policy course_progress_read on um.course_progress for select to authenticated using(um.course_evidence_access(course_id));
create policy course_progress_student on um.course_progress for all to authenticated using(um.course_student(course_id)) with check(um.course_student(course_id));
drop policy edition_progress_access on um.course_edition_progress;
create policy edition_progress_read on um.course_edition_progress for select to authenticated using(um.course_evidence_access(course_id));
create policy edition_progress_student on um.course_edition_progress for all to authenticated using(um.course_student(course_id)) with check(um.course_student(course_id) and exists(select 1 from um.courses c where c.id=course_edition_progress.course_id and c.profile_id=course_edition_progress.profile_id));
drop policy course_attempts_access on um.course_attempts;
create policy course_attempts_read on um.course_attempts for select to authenticated using(um.course_evidence_access(course_id));
create policy course_attempts_student on um.course_attempts for all to authenticated using(um.course_student(course_id)) with check(um.course_student(course_id));

create or replace function um.guard_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.author_id<>old.author_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if (new.author_allowed<>old.author_allowed or new.discourse_allowed<>old.discourse_allowed or new.study_evidence_allowed<>old.study_evidence_allowed) and not um.student_memory_access(old.profile_id)
 and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed and not new.study_evidence_allowed) then raise exception 'STUDENT_AUTHORIZATION_REQUIRED'; end if;
 if (new.discourse_allowed or new.study_evidence_allowed) and not new.author_allowed then raise exception 'AUTHOR_AUTHORIZATION_REQUIRED'; end if;
 return new;
end $$;
create or replace function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id and (old.holder_id is not null or exists(select 1 from um.memory_items where profile_id=old.id) or exists(select 1 from um.preparations where profile_id=old.id)) then
  update um.memory_grants set active=false where profile_id=new.id;
  update um.preparations set author_allowed=false,discourse_allowed=false,study_evidence_allowed=false,revision=revision+1 where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
 end if;
 return new;
end $$;
