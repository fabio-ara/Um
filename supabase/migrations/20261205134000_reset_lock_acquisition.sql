create or replace function um.run_reset_campaign(campaign text,expected_hash text,release_proof jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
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
  case table_name when 'courses' then 0 when 'preparations' then 1 when 'questionnaires' then 2 when 'memory_items' then 3 when 'profiles' then 99 else 50 end,table_name,row_key loop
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
end $$;
