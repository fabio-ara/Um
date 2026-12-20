-- Deleting a source cascades to files and revisions through independent
-- foreign keys. Check the page references after both cascades have finished.
alter table um.source_pages alter constraint source_pages_file_path_fkey deferrable initially deferred;

-- Evaluative submissions stay attached to their edition, with one body.
create or replace function um.discourse_author(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.discourse_responses r join um.courses c on c.id=r.course_id join um.preparations p on p.id=c.preparation_id
 where r.id=target and r.profile_id=p.profile_id and r.state='submitted' and r.status<>'withdrawn'
 and r.activity->>'kind'='evaluation' and p.discourse_allowed and um.preparation_author(p.id))
$$;
alter table um.discourse_responses drop column memory_item_id;
create function um.withdraw_discourse(target uuid,expected integer) returns table(profile_id uuid)
 language plpgsql security definer set search_path=pg_catalog as $$
declare p uuid;
begin
 update um.discourse_responses r set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1,updated_at=now()
 where r.id=target and r.revision=expected and r.status<>'withdrawn' and um.course_student(r.course_id)
 returning r.profile_id into p;
 if not found then return; end if;
 delete from um.discourse_evaluations where response_id=target;
 insert into um.erasure_journal(scope,profile_id,subject_id,through_revision,detail)
 values('memory',p,target,expected,jsonb_build_object('responseId',target));
 return query select p;
end $$;
revoke all on function um.withdraw_discourse(uuid,integer) from public,anon;
grant execute on function um.withdraw_discourse(uuid,integer) to authenticated;
CREATE OR REPLACE FUNCTION um.record_erasure()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare detail jsonb;begin
 if tg_table_name='profiles' then
  insert into um.erasure_journal(scope,profile_id,subject_id,through_revision) values('profile',old.id,old.id,old.revision);
 elsif tg_table_name='entries' then
  insert into um.erasure_journal(scope,profile_id,subject_id,through_revision,detail)
   values('memory',old.profile_id,old.id,old.revision,jsonb_build_object('entry',true));
 elsif tg_table_name='preparation_grants' then
  if old.active and (tg_op='DELETE' or not new.active) then
   insert into um.erasure_journal(scope,profile_id,subject_id,through_revision,detail) values('grant',old.profile_id,old.item_id,old.item_revision,jsonb_build_object('preparationId',old.preparation_id));
  end if;
 elsif tg_table_name='preparations' then
  if old.author_allowed and not new.author_allowed or old.discourse_allowed and not new.discourse_allowed or old.study_evidence_allowed and not new.study_evidence_allowed then
   insert into um.erasure_journal(scope,profile_id,subject_id,through_revision,detail) values('preparation',old.profile_id,old.id,old.revision,jsonb_build_object('author',not new.author_allowed,'discourse',not new.discourse_allowed,'evidence',not new.study_evidence_allowed));
  end if;
 elsif tg_table_name='files' then
  insert into um.erasure_journal(scope,profile_id,subject_id,detail) values('file',old.profile_id,old.owner_id,jsonb_build_object('path',old.path,'ownerId',old.owner_id,'sha256',old.sha256));
 end if;
 if tg_op='DELETE' then return old;else return new;end if;
end $function$;
CREATE OR REPLACE FUNCTION um.replay_erasure_journal(entries jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare entry jsonb; target uuid; profile uuid; detail jsonb; n integer=0;begin
 if not exists(select 1 from pg_roles where rolname=session_user and rolsuper) then raise exception 'RESTORE_OPERATOR_REQUIRED';end if;
 if jsonb_typeof(entries)<>'array' then raise exception 'INVALID_ERASURE_JOURNAL';end if;
 perform set_config('um.restore_replay','on',true);
 for entry in select value from jsonb_array_elements(entries) order by (value->>'recorded_at')::timestamptz,value->>'id' loop
  target=(entry->>'subject_id')::uuid;profile=(entry->>'profile_id')::uuid;detail=entry->'detail';
  if entry->>'scope'='profile' then
   delete from um.profiles where id=target;
  elsif entry->>'scope'='memory' and exists(select 1 from um.profiles where id=profile) then
   if detail ? 'entry' then
    delete from um.entries where profile_id=profile and id=target and revision<=(entry->>'through_revision')::integer;
   end if;
   if detail ? 'profileField' then
    update um.profiles set fields=fields-(detail->>'profileField'),field_evidence=field_evidence-(detail->>'profileField'),revision=revision+1 where id=profile;
   end if;
   if detail ? 'questionnaireId' then
    update um.questionnaire_answers set answers=answers-(detail->>'questionId') where profile_id=profile and questionnaire_id=(detail->>'questionnaireId')::uuid;
    update um.questionnaire_drafts set answers=answers-(detail->>'questionId'),revision=revision+1 where questionnaire_id=(detail->>'questionnaireId')::uuid and profile_id=profile;
   end if;
   if detail ? 'responseId' then
    update um.discourse_responses set body='',activity='{}',review_reason=null,status='withdrawn',revision=revision+1 where profile_id=profile and id=(detail->>'responseId')::uuid and revision<=(entry->>'through_revision')::integer;
    if found then delete from um.discourse_evaluations where response_id=(detail->>'responseId')::uuid; end if;
   end if;
   update um.profiles set memory_epoch=memory_epoch+1 where id=profile;
  elsif entry->>'scope'='grant' then
   if exists(select 1 from um.preparation_grants where profile_id=profile and item_id=target and preparation_id=(detail->>'preparationId')::uuid and granted_at<=(entry->>'recorded_at')::timestamptz) then
    update um.preparation_grants set active=false,revoked_at=now() where profile_id=profile and item_id=target and preparation_id=(detail->>'preparationId')::uuid;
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
end $function$
;
CREATE OR REPLACE FUNCTION um.seal_reset_campaign(canonical text, expected_hash text, columns_at_cutoff jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
declare p jsonb=canonical::jsonb; c um.reset_campaigns; entry jsonb; k jsonb; t text; cols jsonb; target_owner uuid; resolved_keys jsonb[];
begin
 if encode(sha256(convert_to(canonical,'UTF8')),'hex')<>expected_hash then raise exception 'RESET_HASH_MISMATCH';end if;
 select * into c from um.reset_campaigns where id=p->>'campaign_id' for update;
 if found then
  if c.manifest_hash<>expected_hash or c.canonical_payload<>canonical or c.original_columns<>columns_at_cutoff then raise exception 'RESET_MANIFEST_IMMUTABLE';end if;
  return jsonb_build_object('campaignId',c.id,'state',c.state,'manifestHash',c.manifest_hash,'receipt',c.receipt);
 end if;
 target_owner=(p#>>'{resolved_target,owner_id}')::uuid;
 if jsonb_array_length(p#>'{resolved_target,profile_ids}')=0 then raise exception 'RESET_OWNER_REQUIRED';end if;
 for entry in select value from jsonb_array_elements(p#>'{resolved_target,profile_ids}') loop
  if not exists(select 1 from um.profiles where id=(entry#>>'{}')::uuid and holder_id=target_owner) then raise exception 'RESET_HOLDER_MISMATCH';end if;
 end loop;
 insert into um.reset_campaigns(id,owner_id,cutoff,manifest_hash,canonical_payload,original_columns)
 values(p->>'campaign_id',target_owner,(p->>'cutoff_utc')::timestamptz,expected_hash,canonical,columns_at_cutoff);
 for entry in select value from jsonb_array_elements(p->'targets') loop
  t=entry->>'entity_type';
  -- Explicit personal-data allowlist: no credentials, clients, grants, catalog,
  -- general prompts, shared sources or migrations can be erased by this runner.
  if not(t=any(array['profiles','preparations','entries','entry_links','entry_versions','entry_previews','entry_grants','preparation_grants','memory_derivations','questionnaire_projection_derivations',
   'courses','course_sources','course_drafts','course_items','course_reads','course_inspections','course_publications',
   'course_editions','course_edition_progress','course_attempts','course_study_events',
   'questionnaires','questionnaire_versions','questionnaire_answers','questionnaire_drafts',
   'invites','profile_transfers','study_codes','study_sessions','study_operations',
   'discourse_responses','discourse_evaluations','course_discourse_settings','study_group_members','study_group_positions',
   'file_deletions'] )) then raise exception 'RESET_TABLE_NOT_ALLOWED: %',t;end if;
  k=um.reset_row_key(t,entry->'identity');
  select value->'columns' into cols from jsonb_array_elements(columns_at_cutoff) where value->>'table_name'=t;
  if cols is null then raise exception 'RESET_KEY_OR_SCHEMA_MISSING: %',t;end if;
  if t='course_reads' and jsonb_path_exists(k,'$.* ? (@ == null)') then
   -- The frozen inventory identified reads by draft/item/reader/revision but
   -- omitted the content hash from the composite primary key. Resolve only
   -- the ONE unchanged row whose full original fingerprint was frozen. Never
   -- recut, broaden a predicate, trust a title, or accept a changed row.
   if not(entry->'identity' ?& array['draft_id','item_id','reader_id','revision'])
      or not(cols @> '["hash"]'::jsonb) then raise exception 'RESET_KEY_OR_SCHEMA_MISSING: %',t;end if;
   select array_agg(um.reset_row_key(t,to_jsonb(r))) into resolved_keys
    from um.course_reads r where r.draft_id=(entry#>>'{identity,draft_id}')::uuid
     and r.item_id=(entry#>>'{identity,item_id}')::uuid
     and r.reader_id=(entry#>>'{identity,reader_id}')::uuid
     and r.revision=(entry#>>'{identity,revision}')::integer
     and to_jsonb(r) @> (entry->'identity')
     and um.reset_fingerprint(to_jsonb(r),cols)=entry->>'row_hash_without_biography';
   if coalesce(cardinality(resolved_keys),0)<>1 then raise exception 'RESET_COMPOSITE_KEY_NOT_EXACT: %',t;end if;
   k=resolved_keys[1];
  end if;
  if k is null or jsonb_path_exists(k,'$.* ? (@ == null)') then raise exception 'RESET_KEY_OR_SCHEMA_MISSING: %',t;end if;
  if entry->>'operation' not in ('delete_exact_row','clear_personal_fields_preserve_identity','finish_existing_storage_deletion') then raise exception 'RESET_ACTION_INVALID';end if;
  if (t='profiles')<>(entry->>'operation'='clear_personal_fields_preserve_identity') or
     (t='file_deletions')<>(entry->>'operation'='finish_existing_storage_deletion') then raise exception 'RESET_ACTION_SCOPE';end if;
  insert into um.reset_targets(campaign_id,table_name,row_key,expected_hash,action)
   values(p->>'campaign_id',t,k,entry->>'row_hash_without_biography',entry->>'operation');
 end loop;
 return jsonb_build_object('campaignId',p->>'campaign_id','state','sealed','manifestHash',expected_hash);
end $function$;
CREATE OR REPLACE FUNCTION um.run_reset_campaign(campaign text, expected_hash text, release_proof jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
declare c um.reset_campaigns; target um.reset_targets; r jsonb; t record; target_profiles uuid[]; profile uuid; v_receipt jsonb; reason text; locked boolean=false; attempt integer;
begin
 select * into c from um.reset_campaigns where id=campaign for update;
 if not found or c.manifest_hash<>expected_hash then raise exception 'RESET_CAMPAIGN_MISMATCH';end if;
 if c.state<>'sealed' then return jsonb_build_object('campaignId',c.id,'state',c.state,'manifestHash',c.manifest_hash,'receipt',c.receipt);end if;
 if release_proof is null or not(release_proof ? 'candidateSha') or release_proof->>'candidateSha' !~ '^[a-f0-9]{40}$' or not(release_proof ?& array['web','backend','android','acceptance']) then raise exception 'RESET_RELEASE_EVIDENCE_REQUIRED';end if;
 select array_agg(value::uuid) into target_profiles from jsonb_array_elements_text(c.canonical_payload::jsonb#>'{resolved_target,profile_ids}');
 if exists(select 1 from um.profiles where id=any(target_profiles) and holder_id is distinct from c.owner_id) then raise exception 'RESET_HOLDER_CHANGED';end if;
 -- Short, atomic maintenance window. Locks serialize every cascade with writes
 -- on Um only; no lock or mutation of shared Auth or other product schemas.
 -- NOWAIT + subtransaction releases every partial lock before retry. EXCLUSIVE
 -- also excludes SELECT FOR UPDATE (RowShare), avoiding a row/table lock cycle
 -- with an authoring request already in flight. Readers keep their snapshot.
 for attempt in 1..400 loop
  begin
   for t in select tablename from pg_tables where schemaname='um' and tablename not like 'reset_%' order by tablename loop
    execute format('lock table um.%I in exclusive mode nowait',t.tablename);
   end loop;
   locked=true;exit;
  exception when lock_not_available then perform pg_sleep(0.025);
  end;
 end loop;
 if not locked then raise exception 'RESET_BUSY_RETRY_SAME_CAMPAIGN';end if;
 perform set_config('TimeZone','UTC',true);
 update um.reset_campaigns set state='running',release_evidence=release_proof where id=campaign;
 perform set_config('um.reset_campaign',campaign,true);
 for target in select * from um.reset_targets where campaign_id=campaign order by
  case table_name when 'courses' then 0 when 'preparations' then 1 when 'questionnaires' then 2 when 'entries' then 3 when 'profiles' then 99 else 50 end,table_name,row_key loop
  if (select state from um.reset_targets where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key)not in ('pending','touched') then continue;end if;
  execute format('select to_jsonb(t) from um.%I t where to_jsonb(t) @> $1',target.table_name) into r using target.row_key;
  if r is null then update um.reset_targets set state='absent' where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;continue;end if;
  begin
   if target.action='finish_existing_storage_deletion' then
    if um.reset_fingerprint(r,(select v->'columns' from jsonb_array_elements(c.original_columns) v where v->>'table_name'=target.table_name))<>target.expected_hash then raise exception 'RESET_CHANGED_ROW_PROTECTED';end if;
    update um.reset_targets set state='file_pending' where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;
   elsif target.action='clear_personal_fields_preserve_identity' then
    -- Identity and Auth survive. The regular profile trigger checks dependencies.
    update um.profiles set fields='{}',field_evidence='{}',revision=revision+1 where id=(target.row_key->>'id')::uuid;
    update um.reset_targets set state='cleared' where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;
   else
    execute format('delete from um.%I t where to_jsonb(t) @> $1',target.table_name) using target.row_key;
   end if;
  exception when raise_exception or foreign_key_violation then
   get stacked diagnostics reason=message_text;
   if reason not like 'RESET_%' and SQLSTATE<>'23503' then raise;end if;
   perform um.protect_reset_descendants(campaign,target.table_name,r);
  end;
 end loop;
 if exists(select 1 from um.reset_targets where campaign_id=campaign and state in ('pending','touched')) then raise exception 'RESET_INCOMPLETE_TARGETS';end if;
 perform set_config('um.reset_campaign','',true);
 insert into um.reset_epochs(scope,subject_id,epoch,campaign_id) values('account',c.owner_id,1,campaign)
  on conflict(scope,subject_id) do update set epoch=um.reset_epochs.epoch+1,campaign_id=excluded.campaign_id;
 foreach profile in array target_profiles loop
  insert into um.reset_epochs(scope,subject_id,epoch,campaign_id) values('profile',profile,1,campaign)
   on conflict(scope,subject_id) do update set epoch=um.reset_epochs.epoch+1,campaign_id=excluded.campaign_id;
  update um.profiles set memory_epoch=memory_epoch+1 where id=profile;
 end loop;
 select jsonb_build_object('counts',coalesce(jsonb_object_agg(state,n),'{}'),'manifestHash',expected_hash,'cutoff',c.cutoff)
 into v_receipt from(select state,count(*) n from um.reset_targets where campaign_id=campaign group by state) s;
 update um.reset_campaigns set state='awaiting_files',receipt=v_receipt where id=campaign;
 return jsonb_build_object('campaignId',campaign,'state','awaiting_files','receipt',v_receipt);
end $function$;

create trigger record_entry_erasure after delete on um.entries for each row execute function um.record_erasure();
create trigger record_projection_erasure after update or delete on um.preparation_grants for each row execute function um.record_erasure();
do $$ declare t text; begin
 foreach t in array array['entries','entry_versions','entry_links','entry_grants','entry_previews','preparation_grants','questionnaire_projection_derivations'] loop
  execute format('create trigger aaa_reset_guard before insert or update or delete on um.%I for each row execute function um.guard_reset_mutation()',t);
  execute format('create trigger aab_data_epoch_guard before insert or update or delete on um.%I for each row execute function um.guard_data_epoch()',t);
 end loop;
end $$;

alter policy source_revision_read on um.source_revisions using(um.source_access(source_id));
alter policy source_read on um.sources using(um.session_valid() and (owner_id=auth.uid() or um.source_access(id)));
alter policy file_source_rights on um.files using(source_id is null or owner_id=auth.uid() or exists(
 select from um.sources s where s.id=files.source_id and um.source_access(s.id) and (s.original_file is distinct from files.path or files.offline_allowed)));
alter policy course_source_read on um.sources using(um.source_access(id));
alter policy course_source_revision_read on um.source_revisions using(um.source_access(source_id));
alter policy course_source_files_read on um.files using(source_id is not null and um.source_access(source_id) and state='published');
alter policy course_sources_write on um.course_sources with check(um.course_admin(course_id) and um.source_access(source_id));

-- Trigger functions detached when retiring the old stores.
drop function if exists um.guard_memory_reference(),um.guard_reference_grant(),um.invalidate_reference_familiarity(),
 um.invalidate_separated_references(),um.erase_separated_references(),um.withdraw_linked_memory(),
 um.withdraw_selected_style_sample(),um.withdraw_memory_plan_grant(),um.guard_excerpt_purpose(),
 um.source_access_without_personal_context(uuid),um.memory_has_answer(jsonb);
