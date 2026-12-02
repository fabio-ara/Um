-- Internal invalidation is callable only by owner functions/triggers, never clients.
create function um.withdraw_memory_derivatives_internal(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare owner_profile uuid; affected uuid[]; affected_editions uuid[]; forms uuid[]; child uuid; begin
 select profile_id into owner_profile from um.memory_items where id=target;
 if owner_profile is null then return; end if;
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
  perform um.withdraw_memory_derivatives_internal(child);
 end loop;
 -- Questions can themselves repeat a withdrawn reference. Retain opaque receipt
 -- identity while removing every controlled version and any derived answer.
 update um.questionnaires set published=false,definition='{"withdrawn":true}',revision=revision+1 where id=any(forms);
 update um.questionnaire_versions set definition='{"withdrawn":true}' where questionnaire_id=any(forms);
 update um.questionnaire_answers set answers='{}' where questionnaire_id=any(forms);
 delete from um.questionnaire_drafts where questionnaire_id=any(forms);
 for child in select id from um.memory_items where profile_id=owner_profile and semantic_state<>'deleted' and (provenance->>'questionnaireId')::uuid=any(forms) loop
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1 where id=child;
  perform um.withdraw_memory_derivatives_internal(child);
 end loop;
 update um.profiles set memory_epoch=memory_epoch+1 where id=owner_profile;
end $$;

revoke all on function um.withdraw_memory_derivatives_internal(uuid,uuid) from public,anon,authenticated;
create or replace function um.withdraw_memory_derivatives(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare profile uuid;begin
 select profile_id into profile from um.memory_items where id=target;
 if profile is null or not um.student_memory_access(profile) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.withdraw_memory_derivatives_internal(target,preparation);
end $$;

create function um.memory_has_answer(value jsonb) returns boolean language plpgsql immutable set search_path=pg_catalog as $$
declare child jsonb;begin
 if value is null or value='null'::jsonb then return false;end if;
 if jsonb_typeof(value)='string' then return length(btrim(value#>>'{}'))>0;end if;
 if jsonb_typeof(value)='array' then
  for child in select jsonb_array_elements(value) loop if um.memory_has_answer(child) then return true;end if;end loop;return false;
 end if;
 if jsonb_typeof(value)='object' then
  for child in select v from jsonb_each(value) as x(k,v) loop if um.memory_has_answer(child) then return true;end if;end loop;return false;
 end if;
 return true; -- numeric zero and boolean false are substantive responses.
end $$;
revoke all on function um.memory_has_answer(jsonb) from public,anon,authenticated;
-- Older responses remain available to the student, without becoming an MCP grant.
-- Recovery is idempotent and never replaces a tombstone or newer memory revision.
create or replace function um.recover_prior_memory(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.student_memory_access(target) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(target,true);
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select p.id,'profile_field:'||f.key,'legacy/profile',case when p.field_evidence->f.key->>'kind'='declared_knowledge' then 'declared_knowledge' else 'context' end,
 case when um.memory_has_answer(f.value) then 'answered' else 'draft' end,f.value,
 jsonb_build_object('origin',coalesce(p.field_evidence->f.key->>'origin','legacy_unknown'),'profileField',f.key,'profileRevision',p.revision,'questionPrompt',f.key,'originalEvidence',p.field_evidence->f.key,'meaning','recorded_not_mastery')
 from um.profiles p cross join lateral jsonb_each(p.fields) f where p.id=target and f.key not in ('name','nome')
 on conflict(profile_id,question_key) do nothing;
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select a.profile_id,'questionnaire:'||a.questionnaire_id||':'||f.key,'questionnaire/'||a.form_revision,'diagnostic',case when um.memory_has_answer(f.value) then 'answered' else 'draft' end,f.value,
 jsonb_build_object('origin',a.origin,'questionnaireId',a.questionnaire_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (questionnaire_id) * from um.questionnaire_answers where profile_id=target order by questionnaire_id,created_at desc,id desc) a
 cross join lateral jsonb_each(a.answers) f
 left join um.questionnaire_versions v on v.questionnaire_id=a.questionnaire_id and v.revision=a.form_revision
 left join lateral (select elem->>'prompt' as prompt from jsonb_array_elements(v.definition->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select a.profile_id,'legacy_form:'||a.form_id||':'||f.key,'legacy/form/'||a.form_revision,'diagnostic',case when um.memory_has_answer(f.value) then 'answered' else 'draft' end,f.value,
 jsonb_build_object('origin','holder_legacy_form','legacyFormId',a.form_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (form_id) * from um.submissions where profile_id=target order by form_id,revision desc) a
 cross join lateral jsonb_each(a.answers) f
 left join lateral (select elem->>'prompt' as prompt from jsonb_array_elements(a.form_snapshot->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
end $$;
revoke all on function um.recover_prior_memory(uuid) from public,anon;
grant execute on function um.recover_prior_memory(uuid) to authenticated;

create or replace function um.invalidate_reference_familiarity() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare child uuid; begin
 if new.value is not distinct from old.value and new.semantic_state=old.semantic_state and new.private_only=old.private_only then return new; end if;
 for child in select id from um.memory_items where profile_id=old.profile_id and question_key='QFP-14:'||old.id and semantic_state<>'deleted' loop
  perform um.withdraw_memory_derivatives_internal(child);
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1,updated_at=now() where id=child;
 end loop;
 return new;
end $$;

-- Only changed source fields invalidate their own versioned derivatives. A tombstone
-- is never resurrected by an old client or by lazy recovery of legacy fields.
create function um.sync_profile_memory() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare item um.memory_items; key text; next_value jsonb;begin
 if new.fields is not distinct from old.fields and new.field_evidence is not distinct from old.field_evidence then return new;end if;
 for item in select * from um.memory_items where profile_id=new.id and question_key like 'profile_field:%' and semantic_state<>'deleted' for update loop
  key=item.provenance->>'profileField';next_value=new.fields->key;
  if old.fields->key is not distinct from next_value and old.field_evidence->key is not distinct from new.field_evidence->key then continue;end if;
  perform um.withdraw_memory_derivatives_internal(item.id);
  update um.memory_items set value=next_value,
   semantic_state=case when not(new.fields ? key) then 'deleted' when um.memory_has_answer(next_value) then 'answered' else 'draft' end,
   kind=case when new.field_evidence->key->>'kind'='declared_knowledge' then 'declared_knowledge' else 'context' end,
   provenance=jsonb_build_object('origin',coalesce(new.field_evidence->key->>'origin','legacy_unknown'),'profileField',key,'profileRevision',new.revision,'questionPrompt',key,'originalEvidence',new.field_evidence->key,'meaning','recorded_not_mastery'),
   revision=revision+1,updated_at=now() where id=item.id;
 end loop;return new;
end $$;
revoke all on function um.sync_profile_memory() from public,anon,authenticated;
create trigger sync_profile_memory after update of fields,field_evidence on um.profiles for each row execute function um.sync_profile_memory();

-- Repair only recovered empty records; absence never becomes confirmed evidence.
do $$ declare item record;begin
 for item in select id from um.memory_items where semantic_state='answered'
  and (question_key like 'profile_field:%' or question_key like 'questionnaire:%' or question_key like 'legacy_form:%')
  and not um.memory_has_answer(value) loop
  perform um.withdraw_memory_derivatives_internal(item.id);
  update um.memory_items set semantic_state='draft',revision=revision+1 where id=item.id;
 end loop;
end $$;
