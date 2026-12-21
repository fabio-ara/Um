-- A edição e o apoio recebido em cada tentativa são informados pelo serviço.
drop trigger default_attempt_edition on um.course_attempts;
drop trigger default_draft_edition on um.course_drafts;
drop trigger default_publication_edition on um.course_publications;
drop function um.default_course_edition();

update um.course_attempts set option_ids=jsonb_build_array(option_id)
 where option_id is not null and option_ids='[]'::jsonb;
do $$ begin
 if exists(select 1 from um.course_attempts where option_id is not null and not (option_ids ? option_id))
 then raise exception 'Escolhas divergentes na mesma tentativa.'; end if;
end $$;
alter table um.course_attempts
 drop column option_id,
 alter column option_ids drop default,
 alter column support drop default,
 drop constraint course_attempts_support_check,
 add constraint course_attempts_support_check check (support in ('independent','feedback_exposed','explanation_available'));

-- A informação declarada por um administrador pertence ao perfil.
alter table um.questionnaire_answers
 drop constraint questionnaire_answers_origin_check,
 add constraint questionnaire_answers_origin_check check (origin in ('account_app','study_session'));

CREATE OR REPLACE FUNCTION um.guard_questionnaire_response() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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
    or new.origin<>'account_app' or not coalesce(um.profile_holder(new.profile_id),false)
  then raise exception 'RESPONDENT'; end if;
 elsif not coalesce(study=new.profile_id or um.profile_holder(new.profile_id),false) then
  raise exception 'RESPONDENT';
 end if;
 return new;
end $$;

-- Nenhuma nova revisão pode vir de uma importação sem recibo. Versões históricas
-- de outros titulares continuam sujeitas à autorização de cada um para remoção.
alter table um.entry_versions add constraint entry_versions_operation_required
 check (operation_id is not null) not valid;
