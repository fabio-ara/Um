-- Older responses remain available to the student, without becoming an MCP grant.
-- Recovery is idempotent and never replaces a tombstone or newer memory revision.
create function um.recover_prior_memory(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.student_memory_access(target) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(target,true);
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select p.id,'profile_field:'||f.key,'legacy/profile',case when p.field_evidence->f.key->>'kind'='declared_knowledge' then 'declared_knowledge' else 'context' end,
 case when length(btrim(f.value#>>'{}'))>0 then 'answered' else 'draft' end,f.value,
 jsonb_build_object('origin',coalesce(p.field_evidence->f.key->>'origin','legacy_unknown'),'profileField',f.key,'profileRevision',p.revision,'questionPrompt',f.key,'originalEvidence',p.field_evidence->f.key,'meaning','recorded_not_mastery')
 from um.profiles p cross join lateral jsonb_each(p.fields) f where p.id=target and f.key not in ('name','nome')
 on conflict(profile_id,question_key) do nothing;
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select a.profile_id,'questionnaire:'||a.questionnaire_id||':'||f.key,'questionnaire/'||a.form_revision,'diagnostic','answered',f.value,
 jsonb_build_object('origin',a.origin,'questionnaireId',a.questionnaire_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (questionnaire_id) * from um.questionnaire_answers where profile_id=target order by questionnaire_id,created_at desc,id desc) a
 cross join lateral jsonb_each(a.answers) f
 left join um.questionnaire_versions v on v.questionnaire_id=a.questionnaire_id and v.revision=a.form_revision
 left join lateral (select elem->>'prompt' as prompt from jsonb_array_elements(v.definition->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select a.profile_id,'legacy_form:'||a.form_id||':'||f.key,'legacy/form/'||a.form_revision,'diagnostic','answered',f.value,
 jsonb_build_object('origin','holder_legacy_form','legacyFormId',a.form_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (form_id) * from um.submissions where profile_id=target order by form_id,revision desc) a
 cross join lateral jsonb_each(a.answers) f
 left join lateral (select elem->>'prompt' as prompt from jsonb_array_elements(a.form_snapshot->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
end $$;
revoke all on function um.recover_prior_memory(uuid) from public,anon;
grant execute on function um.recover_prior_memory(uuid) to authenticated;

-- Old broad profile grants do not authorize raw responses through MCP.
-- These are restrictive so an older FOR ALL policy cannot reopen SELECT access.
create policy submission_channel on um.submissions as restrictive for all to authenticated
 using(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app')
 with check(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app');
create policy reasons_channel on um.personalization_reasons as restrictive for all to authenticated
 using(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app')
 with check(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app');
create policy reader_channel on um.reader_records as restrictive for all to authenticated
 using(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app')
 with check(coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','app')='app');

create or replace function um.erase_memory_origin(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item um.memory_items; q uuid; key text; begin
 select * into item from um.memory_items where id=target;
 if item.id is null or not um.student_memory_access(item.profile_id) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(item.profile_id,true);
 if item.provenance->>'profileField' is not null then
  key=item.provenance->>'profileField';update um.profiles set fields=fields-key,field_evidence=field_evidence-key,revision=revision+1 where id=item.profile_id;
 end if;
 if item.provenance->>'questionnaireId' is not null then
  q=(item.provenance->>'questionnaireId')::uuid;key=item.provenance->>'questionId';
  update um.questionnaire_answers set answers=answers-key where questionnaire_id=q and profile_id=item.profile_id;
  update um.questionnaire_drafts set answers=answers-key,revision=revision+1 where questionnaire_id=q;
 end if;
 if item.provenance->>'legacyFormId' is not null then
  q=(item.provenance->>'legacyFormId')::uuid;key=item.provenance->>'questionId';
  update um.submissions set answers=answers-key where form_id=q and profile_id=item.profile_id;
  update um.reader_records set data=jsonb_set(data,'{answers}',(data->'answers')-key),revision=revision+1 where id=q and profile_id=item.profile_id and kind='draft';
 end if;
 if item.provenance->>'responseId' is not null then
  update um.discourse_responses set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1 where id=(item.provenance->>'responseId')::uuid and profile_id=item.profile_id;
  delete from um.discourse_evaluations where response_id=(item.provenance->>'responseId')::uuid;
 end if;
end $$;
