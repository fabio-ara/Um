-- Explicit deletion of a source answer removes every controlled answer version.
create function um.erase_memory_origin(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item um.memory_items; q uuid; key text; begin
 select * into item from um.memory_items where id=target;
 if item.id is null or not um.student_memory_access(item.profile_id) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(item.profile_id,true);
 if item.provenance->>'questionnaireId' is not null then
  q=(item.provenance->>'questionnaireId')::uuid; key=item.provenance->>'questionId';
  update um.questionnaire_answers set answers=answers-key where questionnaire_id=q and profile_id=item.profile_id;
  update um.questionnaire_drafts set answers=answers-key,revision=revision+1 where questionnaire_id=q;
 end if;
 if item.provenance->>'responseId' is not null then
  update um.discourse_responses set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1 where id=(item.provenance->>'responseId')::uuid and profile_id=item.profile_id;
  delete from um.discourse_evaluations where response_id=(item.provenance->>'responseId')::uuid;
 end if;
end $$;
revoke all on function um.erase_memory_origin(uuid) from public,anon;grant execute on function um.erase_memory_origin(uuid) to authenticated;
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
 -- Answers and evaluations can quote the withdrawn edition. Sanitize both and
 -- recursively revoke any memory/edition derived from those answers.
 update um.discourse_responses set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1 where edition_id=any(affected_editions);
 delete from um.discourse_evaluations where response_id in(select id from um.discourse_responses where edition_id=any(affected_editions));
 for child in select m.id from um.memory_items m join um.discourse_responses r on r.memory_item_id=m.id where r.edition_id=any(affected_editions) and m.semantic_state<>'deleted' loop
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1 where id=child;
  perform um.withdraw_memory_derivatives(child);
 end loop;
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
create or replace function um.group_positions(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare result jsonb;begin
 if not um.group_access(target) then raise exception 'GROUP_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('memberId',m.id,'name',m.display_name,'position',case when p.data is null then null else jsonb_build_object('curriculumVersionId',p.data->'curriculumVersionId','learningBlockId',p.data->'learningBlockId','observedAt',p.data->'observedAt','receivedAt',p.data->'receivedAt','online',coalesce((p.data->>'online')::boolean,false) and (p.data->>'observedAt')::timestamptz>now()-interval '60 seconds','completedScreens',p.data->'completedScreens','totalScreens',p.data->'totalScreens') end) order by m.id),'[]'::jsonb) into result
 from um.study_group_members m left join um.study_group_positions p on p.member_id=m.id where m.group_id=target and m.active;
 return result;
end $$;
