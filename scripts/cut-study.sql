-- Executed inside the cut transaction with old writers stopped. A shared course or a
-- file with no unambiguous personal destination needs a reviewed mapping first.
do $$
begin
 if exists(select from um.bundles) or exists(select from um.authoring_drafts)
 or exists(select from um.reader_records where kind<>'draft')
 or exists(select from um.files where project_id is not null)
 or exists(select from um.projects p where not exists(select from um.forms where project_id=p.id))
 or exists(select from um.reader_records r where not exists(select from um.forms f where f.id=r.id and f.profile_id=r.profile_id))
 or exists(select from um.comments) or exists(select from um.observations)
 or exists(select from um.catalog) or exists(select from um.account_parameters) then
   raise exception 'UM_UNRESOLVED_PROJECT_DATA';
 end if;
end $$;
update um.questionnaires set definition=definition-'projectId' where definition ? 'projectId';
update um.questionnaire_versions set definition=definition-'projectId' where definition ? 'projectId';
insert into um.questionnaires(id,profile_id,revision,definition,published)
 select id,profile_id,revision,definition-'projectId',published from um.forms;
insert into um.questionnaire_versions select form_id,revision,definition-'projectId' from um.form_revisions;
insert into um.questionnaire_versions select id,revision,definition-'projectId' from um.forms on conflict do nothing;
alter table um.questionnaire_answers disable trigger questionnaire_answers_guard;
insert into um.questionnaire_answers(id,questionnaire_id,profile_id,form_revision,origin,respondent_id,answers,created_at)
 select s.id,s.form_id,s.profile_id,s.form_revision,
 case when s.respondent_id=p.holder_id then 'account_app' else 'administrator_report' end,
 s.respondent_id,s.answers,s.submitted_at from um.submissions s join um.profiles p on p.id=s.profile_id;
alter table um.questionnaire_answers enable trigger questionnaire_answers_guard;
alter table um.questionnaire_drafts disable trigger questionnaire_drafts_guard;
insert into um.questionnaire_drafts(questionnaire_id,profile_id,revision,form_revision,answers)
 select id,profile_id,revision,(data->>'formRevision')::integer,data->'answers' from um.reader_records where kind='draft';
alter table um.questionnaire_drafts enable trigger questionnaire_drafts_guard;

drop policy authoring_file_holder on um.files;
drop policy files_read on um.files;
drop policy files_write on um.files;
drop policy files_personal_insert on um.files;
alter table um.files drop column project_id;
create policy files_write on um.files for all to authenticated
 using(owner_id=auth.uid() and um.session_valid() and (profile_id is null or um.profile_access(profile_id))
  and (source_id is null or um.source_mutation_access(source_id)))
 with check(owner_id=auth.uid() and um.session_valid() and (profile_id is null or um.profile_access(profile_id))
  and (source_id is null or um.source_mutation_access(source_id)));
create policy files_read on um.files for select to authenticated using(um.session_valid() and (
 (owner_id=auth.uid() and (profile_id is null or um.profile_access(profile_id)) and (source_id is null or um.source_access(source_id)))
 or (state='published' and profile_id is not null and um.profile_holder(profile_id))
 or (state='published' and source_id is not null and um.source_access(source_id))));
create policy files_personal_insert on um.files as restrictive for insert to authenticated
 with check(owner_id=auth.uid() and um.session_valid() and (source_id is null or (profile_id is null and um.source_mutation_access(source_id))));
create or replace function um.source_revision_dependents() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.metadata->'rights' is distinct from old.metadata->'rights' then
  update um.files set offline_allowed=coalesce((new.metadata->'rights'->>'offlineAllowed')::boolean,false) where source_id=new.id;
 end if;
 return null;
end $$;
create or replace function um.student_memory_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select current_setting('request.jwt.claims',true)::jsonb->>'um_channel'='app' and um.profile_holder(target)
$$;
alter table um.study_codes drop column repertoire_access;
drop trigger erase_profile_contributions on um.profiles;
drop table um.comments,um.observations,um.personalization_reasons,um.reader_records,um.submissions,um.form_revisions,um.forms,
 um.authoring_items,um.authoring_drafts,um.bundle_sources,um.bundles,um.project_sources,um.participations,um.unit_parameters,
 um.account_parameters,um.projects,um.catalog;
drop function um.erase_profile_contributions(),um.project_owner(uuid),um.project_access(uuid),um.record_submission(),
 um.save_form_history(),um.immutable_reader_attempt(),um.guard_shared_origin(),um.authoring_file_retire(),um.record_bundle_sources(),
 um.invalidate_parameter_inspection(),um.source_link_published(uuid,uuid),um.preserve_published_source_link();

CREATE OR REPLACE FUNCTION um.guard_personal_source_link()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare source um.sources;begin
 select * into source from um.sources where id=new.source_id;
 if not um.source_access(new.source_id) then raise exception 'SOURCE_FORBIDDEN';end if;
 if source.preparation_id is not null then
  if not exists(select 1 from um.courses c where c.id=new.course_id and c.preparation_id=source.preparation_id) then raise exception 'PERSONAL_SOURCE_SCOPE';end if;
 end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION um.reset_profile_for_row(t text, r jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare result uuid;begin
 if t='profiles' then return (r->>'id')::uuid;end if;
 if r->>'profile_id' is not null then return (r->>'profile_id')::uuid;end if;
 if r->>'course_id' is not null then select profile_id into result from um.courses where id=(r->>'course_id')::uuid;return result;end if;
 if r->>'draft_id' is not null then
  select c.profile_id into result from um.course_drafts d join um.courses c on c.id=d.course_id where d.id=(r->>'draft_id')::uuid;
  return result;
 end if;
 if r->>'questionnaire_id' is not null then select profile_id into result from um.questionnaires where id=(r->>'questionnaire_id')::uuid;return result;end if;
 if r->>'preparation_id' is not null then select profile_id into result from um.preparations where id=(r->>'preparation_id')::uuid;return result;end if;
 if r->>'member_id' is not null then select profile_id into result from um.study_group_members where id=(r->>'member_id')::uuid;return result;end if;
 if r->>'response_id' is not null then select profile_id into result from um.discourse_responses where id=(r->>'response_id')::uuid;return result;end if;
 if r->>'code_id' is not null then select profile_id into result from um.study_codes where id=(r->>'code_id')::uuid;return result;end if;
 return null;
end $function$
;
CREATE OR REPLACE FUNCTION um.source_access(target uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare source um.sources; profile uuid; link record;begin
 select * into source from um.sources where id=target;
 if not found or not um.source_context_valid(target) then return false;end if;
 if source.preparation_id is not null then
  select profile_id into profile from um.preparations where id=source.preparation_id;
  if um.student_memory_access(profile) or um.source_author_context_valid(target) then return true;end if;
  return false;
 end if;
 if um.session_valid() and source.owner_id=auth.uid() then return true;end if;
 if source.metadata->'rights'->>'status' is null or source.metadata->'rights'->>'status'='private-use' then return false;end if;
 for link in select course_id from um.course_sources where source_id=target loop
  if um.course_access(link.course_id) then return true;end if;
 end loop;
 return false;
end $function$
;

drop function if exists um.recover_prior_memory(uuid);

drop trigger if exists sync_profile_memory on um.profiles;
drop function if exists um.sync_profile_memory(), um.erase_memory_origin(uuid);
-- The first edition already received a copy when editions were introduced.
-- A missing or older progress row must be reconciled before taking the bridge out.
do $$ begin
 if exists(select from um.course_progress p left join um.course_edition_progress e
 on p.course_id=e.edition_id and p.profile_id=e.profile_id
 where e.edition_id is null or e.revision<p.revision or (p.revision=e.revision and p.data is distinct from e.data))
 then raise exception 'UM_UNRESOLVED_PROGRESS'; end if;
end $$;
drop table um.course_progress;
drop function um.bridge_legacy_course_progress();
