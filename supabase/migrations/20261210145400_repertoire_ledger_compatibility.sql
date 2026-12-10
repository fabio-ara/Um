-- Preserve the existing frozen erasure/restore ledger contract for canonical
-- mappings. This migration does NOT seal, run or resume any erasure campaign.
-- Resolve an omitted composite key from the immutable row fingerprint.
-- No change to frozen payload, cutoff, target count or execution guards.
create or replace function um.seal_reset_campaign(canonical text,expected_hash text,columns_at_cutoff jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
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
  if not(t=any(array['profiles','preparations','memory_items','memory_grants','memory_derivations','memory_references',
   'courses','course_sources','course_drafts','course_items','course_reads','course_inspections','course_publications',
   'course_editions','course_edition_progress','course_progress','course_attempts','course_study_events',
   'questionnaires','questionnaire_versions','questionnaire_answers','questionnaire_drafts',
   'invites','profile_transfers','study_codes','study_sessions','study_operations',
   'discourse_responses','discourse_evaluations','discourse_settings','study_group_members','study_group_positions',
   'reader_records','attempts','submissions','personalizations','authoring_drafts','authoring_items','authoring_reads',
   'file_deletions','repertoire_entries','repertoire_sources','repertoire_fragments','repertoire_moves'] )) then raise exception 'RESET_TABLE_NOT_ALLOWED: %',t;end if;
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
end $$;

-- New tables participate in the same immutable-cutoff guard as original rows.
-- A source or mapping added/changed after a sealed manifest remains protected.
do $$ declare t text; begin
 foreach t in array array['repertoire_entries','repertoire_sources','repertoire_fragments','repertoire_moves'] loop
  execute format('create trigger aaa_reset_guard before insert or update or delete on um.%I for each row execute function um.guard_reset_mutation()',t);
 end loop;
end $$;
