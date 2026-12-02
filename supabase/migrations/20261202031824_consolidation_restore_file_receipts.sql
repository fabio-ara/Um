-- Replay preserves physical-removal receipts; do not forge a completion transition.
create or replace function um.replay_erasure_journal(entries jsonb) returns integer language plpgsql security definer set search_path=pg_catalog as $$
declare entry jsonb; target uuid; profile uuid; detail jsonb; item um.memory_items; n integer=0;begin
 if not exists(select 1 from pg_roles where rolname=session_user and rolsuper) then raise exception 'RESTORE_OPERATOR_REQUIRED';end if;
 if jsonb_typeof(entries)<>'array' then raise exception 'INVALID_ERASURE_JOURNAL';end if;
 perform set_config('um.restore_replay','on',true);
 for entry in select value from jsonb_array_elements(entries) order by (value->>'recorded_at')::timestamptz,value->>'id' loop
  target=(entry->>'subject_id')::uuid;profile=(entry->>'profile_id')::uuid;detail=entry->'detail';
  if entry->>'scope'='profile' then
   delete from um.profiles where id=target;
  elsif entry->>'scope'='memory' and exists(select 1 from um.profiles where id=profile) then
   select * into item from um.memory_items where id=target and profile_id=profile;
   -- A new, deliberate answer after the cutoff must not be removed by an old
   -- replay. In an old backup the row may not yet have been lazily recovered.
   if item.id is null then
    insert into um.memory_items(id,profile_id,question_key,kind,semantic_state,provenance,revision)
     values(target,profile,detail->>'questionKey',detail->>'kind','deleted',detail,(entry->>'through_revision')::integer+1) on conflict do nothing;
   elsif item.revision>(entry->>'through_revision')::integer then continue;
   else
    perform um.withdraw_memory_derivatives_internal(target);
    update um.memory_items set value=null,semantic_state='deleted',revision=greatest(revision+1,(entry->>'through_revision')::integer+1),updated_at=now() where id=target;
   end if;
   if detail ? 'profileField' then
    update um.profiles set fields=fields-(detail->>'profileField'),field_evidence=field_evidence-(detail->>'profileField'),revision=revision+1 where id=profile;
   end if;
   if detail ? 'questionnaireId' then
    update um.questionnaire_answers set answers=answers-(detail->>'questionId') where profile_id=profile and questionnaire_id=(detail->>'questionnaireId')::uuid;
    update um.questionnaire_drafts set answers=answers-(detail->>'questionId'),revision=revision+1 where questionnaire_id=(detail->>'questionnaireId')::uuid and profile_id=profile;
   end if;
   if detail ? 'legacyFormId' then
    update um.submissions set answers=answers-(detail->>'questionId') where profile_id=profile and form_id=(detail->>'legacyFormId')::uuid;
    update um.reader_records set data=jsonb_set(data,'{answers}',(data->'answers')-(detail->>'questionId')),revision=revision+1 where profile_id=profile and id=(detail->>'legacyFormId')::uuid and kind='draft';
   end if;
   if detail ? 'responseId' then
    update um.discourse_responses set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1 where profile_id=profile and id=(detail->>'responseId')::uuid;
    delete from um.discourse_evaluations where response_id=(detail->>'responseId')::uuid;
   end if;
   update um.profiles set memory_epoch=memory_epoch+1 where id=profile;
  elsif entry->>'scope'='grant' then
   if exists(select 1 from um.memory_grants where item_id=target and preparation_id=(detail->>'preparationId')::uuid and granted_at<=(entry->>'recorded_at')::timestamptz) then
    perform um.withdraw_memory_derivatives_internal(target,(detail->>'preparationId')::uuid);
   end if;
  elsif entry->>'scope'='preparation' then
   update um.preparations set author_allowed=author_allowed and not (detail->>'author')::boolean,
    discourse_allowed=discourse_allowed and not (detail->>'discourse')::boolean,
    study_evidence_allowed=study_evidence_allowed and not (detail->>'evidence')::boolean,revision=revision+1
    where id=target and profile_id=profile and revision<=(entry->>'through_revision')::integer;
  elsif entry->>'scope'='file' then
   delete from um.files where path=detail->>'path' and owner_id=(detail->>'ownerId')::uuid;
   insert into um.file_deletions(path,requested_by,owner_id,profile_id,sha256)
    values(detail->>'path',(detail->>'ownerId')::uuid,(detail->>'ownerId')::uuid,profile,detail->>'sha256') on conflict(path) do nothing;
  elsif entry->>'scope' not in ('memory','profile','grant','preparation','file') then raise exception 'INVALID_ERASURE_SCOPE';
  end if;
  insert into um.erasure_journal(id,recorded_at,scope,profile_id,subject_id,through_revision,detail)
   values((entry->>'id')::uuid,(entry->>'recorded_at')::timestamptz,entry->>'scope',profile,target,(entry->>'through_revision')::integer,detail) on conflict(id) do nothing;
  n=n+1;
 end loop;
 perform set_config('um.restore_replay','off',true);
 return n;
end $$;
revoke all on function um.replay_erasure_journal(jsonb) from public,anon,authenticated;

-- One durable preparation mirrors the actual authoring lifecycle. Status is
-- derived from saved drafts/publications rather than left at its initial value.
