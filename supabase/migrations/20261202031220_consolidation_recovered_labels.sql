-- Recovered choice values retain their original readable option labels.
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
 jsonb_build_object('origin',a.origin,'questionnaireId',a.questionnaire_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'questionOptions',coalesce(q.options,'[]'::jsonb),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (questionnaire_id) * from um.questionnaire_answers where profile_id=target order by questionnaire_id,created_at desc,id desc) a
 cross join lateral jsonb_each(a.answers) f
 left join um.questionnaire_versions v on v.questionnaire_id=a.questionnaire_id and v.revision=a.form_revision
 left join lateral (select elem->>'prompt' as prompt,elem->'options' as options from jsonb_array_elements(v.definition->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
 insert into um.memory_items(profile_id,question_key,bank_version,kind,semantic_state,value,provenance)
 select a.profile_id,'legacy_form:'||a.form_id||':'||f.key,'legacy/form/'||a.form_revision,'diagnostic',case when um.memory_has_answer(f.value) then 'answered' else 'draft' end,f.value,
 jsonb_build_object('origin','holder_legacy_form','legacyFormId',a.form_id,'formRevision',a.form_revision,'submissionId',a.id,'questionId',f.key,'questionPrompt',coalesce(q.prompt,f.key),'questionOptions',coalesce(q.options,'[]'::jsonb),'meaning','recorded_response_not_mastery','recovered',true)
 from (select distinct on (form_id) * from um.submissions where profile_id=target order by form_id,revision desc) a
 cross join lateral jsonb_each(a.answers) f
 left join lateral (select elem->>'prompt' as prompt,elem->'options' as options from jsonb_array_elements(a.form_snapshot->'questions') elem where elem->>'id'=f.key) q on true
 on conflict(profile_id,question_key) do nothing;
end $$;
revoke all on function um.recover_prior_memory(uuid) from public,anon;
grant execute on function um.recover_prior_memory(uuid) to authenticated;

