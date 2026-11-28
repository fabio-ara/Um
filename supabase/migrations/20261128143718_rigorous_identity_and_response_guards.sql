-- Keep receipt identity/history, remove previously retained invitation secrets.
update um.operations set result=result-'token'-'inviteUrl'
where task='invite_create' and (result ? 'token' or result ? 'inviteUrl');

-- Every response serializes with profile transfer/deletion and publication.
-- The locked form, not a client-supplied version, decides whether it is current.
create function um.guard_questionnaire_response() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare q um.questionnaires; study uuid; respondent uuid; begin
 perform 1 from um.profiles where id=new.profile_id for update;
 select * into q from um.questionnaires where id=new.questionnaire_id for share;
 if not found or q.profile_id<>new.profile_id or not q.published or q.revision<>new.form_revision
 then raise exception 'QUESTIONNAIRE_CHANGED'; end if;
 if not um.questionnaire_access(q.id) then raise exception 'FORBIDDEN'; end if;
 study=um.study_profile();
 if tg_table_name='questionnaire_answers' then
  if study is not null then
   respondent=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid;
   if study<>new.profile_id or new.origin<>'study_session' or new.respondent_id<>respondent
   then raise exception 'RESPONDENT'; end if;
  elsif new.respondent_id is distinct from auth.uid() or not um.session_valid()
    or not (new.origin='administrator_report' and um.profile_admin(new.profile_id)
      or new.origin in ('holder_chat','account_app') and um.profile_holder(new.profile_id))
  then raise exception 'RESPONDENT'; end if;
 elsif not coalesce(study=new.profile_id or um.profile_holder(new.profile_id),false) then
  raise exception 'RESPONDENT';
 end if;
 return new;
end $$;
revoke all on function um.guard_questionnaire_response() from public,anon,authenticated;
create trigger questionnaire_answers_guard before insert on um.questionnaire_answers
for each row execute function um.guard_questionnaire_response();

-- Old receipts have no edition identity; revision 0 is explicitly unverified.
alter table um.course_reads add column revision integer not null default 0;
alter table um.course_reads drop constraint course_reads_pkey;
alter table um.course_reads add primary key(draft_id,item_id,hash,reader_id,revision);
create trigger questionnaire_drafts_guard before insert or update on um.questionnaire_drafts
for each row execute function um.guard_questionnaire_response();
