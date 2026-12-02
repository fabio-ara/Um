-- Responses remain private to the respondent. The MCP receives selected,
-- versioned memory through author_memory_context, never this raw history.
create function um.questionnaire_student(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
 and exists(select 1 from um.questionnaires q where q.id=target and
 (um.profile_holder(q.profile_id) or q.profile_id=um.study_profile() and um.study_allows(q.id,'questionnaire')))
$$;
create or replace function um.questionnaire_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.questionnaires q where q.id=target and
 (um.profile_admin(q.profile_id) or um.preparation_author(q.preparation_id) or q.published and um.questionnaire_student(q.id)))
$$;
drop policy questionnaire_answers_read on um.questionnaire_answers;
drop policy questionnaire_answers_write on um.questionnaire_answers;
drop policy questionnaire_drafts_access on um.questionnaire_drafts;
create policy questionnaire_answers_read on um.questionnaire_answers for select to authenticated using(um.questionnaire_student(questionnaire_id));
create policy questionnaire_answers_write on um.questionnaire_answers for insert to authenticated with check(um.questionnaire_student(questionnaire_id));
create policy questionnaire_drafts_access on um.questionnaire_drafts for all to authenticated using(um.questionnaire_student(questionnaire_id)) with check(um.questionnaire_student(questionnaire_id));

create table um.questionnaire_memory_derivations (
 item_id uuid not null references um.memory_items(id) on delete cascade,
 item_revision integer not null,
 questionnaire_id uuid not null references um.questionnaires(id) on delete cascade,
 questionnaire_revision integer not null,
 primary key(item_id,questionnaire_id,questionnaire_revision)
);
alter table um.questionnaire_memory_derivations enable row level security;
revoke all on um.questionnaire_memory_derivations from public,anon,authenticated;
grant select,insert on um.questionnaire_memory_derivations to authenticated;
create policy questionnaire_derivation_read on um.questionnaire_memory_derivations for select to authenticated using(um.questionnaire_access(questionnaire_id));
create function um.questionnaire_derivation_allowed(item uuid,item_version integer,form uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.questionnaires q join um.preparations p on p.id=q.preparation_id join um.memory_grants g on g.preparation_id=p.id join um.memory_items m on m.id=g.item_id
 where q.id=form and m.id=item and m.revision=item_version and g.active and g.item_revision=m.revision and not m.private_only and m.semantic_state='answered' and um.preparation_author(p.id))
$$;
create policy questionnaire_derivation_write on um.questionnaire_memory_derivations for insert to authenticated with check(um.questionnaire_derivation_allowed(item_id,item_revision,questionnaire_id));

create or replace function um.withdraw_memory_derivatives(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare owner_profile uuid; affected uuid[]; affected_editions uuid[]; forms uuid[]; child uuid; begin
 select profile_id into owner_profile from um.memory_items where id=target;
 if owner_profile is null or not um.student_memory_access(owner_profile) then raise exception 'MEMORY_FORBIDDEN'; end if;
 perform id from um.profiles where id=owner_profile for update;
 select coalesce(array_agg(m.draft_id),'{}'::uuid[]) into affected from um.memory_derivations m join um.course_drafts d on d.id=m.draft_id join um.courses c on c.id=d.course_id where m.item_id=target and (preparation is null or c.preparation_id=preparation);
 select coalesce(array_agg(distinct d.edition_id),'{}'::uuid[]) into affected_editions from um.course_drafts d where d.id=any(affected);
 select coalesce(array_agg(distinct q.id),'{}'::uuid[]) into forms from um.questionnaire_memory_derivations m join um.questionnaires q on q.id=m.questionnaire_id where m.item_id=target and (preparation is null or q.preparation_id=preparation);
 update um.memory_grants set active=false where item_id=target and (preparation is null or preparation_id=preparation);
 update um.course_publications p set withdrawn=true,package='{"withdrawn":true}',prompts='{}' where p.inspection_id in(select i.id from um.course_inspections i where i.draft_id=any(affected));
 update um.course_attempts a set snapshot='{}' where a.profile_id=owner_profile and exists(select 1 from um.course_publications p where p.course_id=a.course_id and p.revision=a.publication_revision and p.withdrawn);
 -- Position/credit IDs remain useful; labels and responses may repeat private text.
 update um.course_edition_progress set data=data-'bookmarks'-'responses'-'review',revision=revision+1 where edition_id=any(affected_editions);
 update um.course_progress p set data=e.data,revision=greatest(p.revision,e.revision)+1 from um.course_edition_progress e where p.course_id=e.edition_id and p.course_id=any(affected_editions);
 update um.course_editions set title='Edição '||ordinal,scope_description='' where id=any(affected_editions);
 delete from um.course_items where draft_id=any(affected);
 update um.course_inspections set report='{"withdrawn":true}' where draft_id=any(affected);
 update um.course_drafts set status='abandoned',plan=null,prompts='{}',inputs='{}',revision=revision+1,next_step='Referência retirada. Prepare uma revisão sem os dados revogados.' where id=any(affected);
 -- Questions can themselves repeat a withdrawn reference. Retain opaque receipt
 -- identity while removing every controlled version and any derived answer.
 update um.questionnaires set published=false,definition='{"withdrawn":true}',revision=revision+1 where id=any(forms);
 update um.questionnaire_versions set definition='{"withdrawn":true}' where questionnaire_id=any(forms);
 update um.questionnaire_answers set answers='{}' where questionnaire_id=any(forms);
 delete from um.questionnaire_drafts where questionnaire_id=any(forms);
 for child in select id from um.memory_items where profile_id=owner_profile and semantic_state<>'deleted' and (provenance->>'questionnaireId')::uuid=any(forms) loop
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1 where id=child;
  perform um.withdraw_memory_derivatives(child);
 end loop;
 update um.profiles set memory_epoch=memory_epoch+1 where id=owner_profile;
end $$;
revoke all on function um.questionnaire_student(uuid),um.questionnaire_derivation_allowed(uuid,integer,uuid) from public,anon;
grant execute on function um.questionnaire_student(uuid),um.questionnaire_derivation_allowed(uuid,integer,uuid) to authenticated;
