-- Administrative, exact-manifest erasure. Never exposed as a public/MCP task.
-- All ordinary callers lose privileges; the migration operator seals and runs
-- a campaign only after the release gates. No Auth/configuration table is a target.
create table um.reset_campaigns (
 id text primary key, owner_id uuid not null, cutoff timestamptz not null,
 manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 canonical_payload text not null, original_columns jsonb not null,
 state text not null default 'sealed' check(state in ('sealed','running','awaiting_files','completed')),
 created_at timestamptz not null default now(), completed_at timestamptz,
 release_evidence jsonb, receipt jsonb
);
create table um.reset_targets (
 campaign_id text references um.reset_campaigns(id), table_name text not null,
 row_key jsonb not null, expected_hash text not null, action text not null,
 state text not null default 'pending' check(state in ('pending','touched','removed','cleared','absent','protected','file_pending','file_completed')),
 reason text, primary key(campaign_id,table_name,row_key)
);
create table um.reset_epochs (
 scope text not null check(scope in ('account','profile')), subject_id uuid not null,
 epoch bigint not null default 0, campaign_id text references um.reset_campaigns(id),
 primary key(scope,subject_id)
);
do $$ declare t text;begin
 foreach t in array array['reset_campaigns','reset_targets','reset_epochs'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
 end loop;
end $$;

create function um.reset_row_key(t text,r jsonb) returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_object_agg(a.attname,r->a.attname) from pg_constraint c
 join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey)
 where c.conrelid=to_regclass(format('um.%I',t)) and c.contype='p'
$$;
create function um.reset_fingerprint(r jsonb,cols jsonb) returns text language sql immutable set search_path=pg_catalog as $$
 select md5(jsonb_object_agg(k,r->k)::text) from jsonb_array_elements_text(cols) k
$$;

create function um.seal_reset_campaign(canonical text,expected_hash text,columns_at_cutoff jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare p jsonb=canonical::jsonb; c um.reset_campaigns; entry jsonb; k jsonb; t text; cols jsonb; target_owner uuid;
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
   'file_deletions'] )) then raise exception 'RESET_TABLE_NOT_ALLOWED: %',t;end if;
  k=um.reset_row_key(t,entry->'identity');
  select value->'columns' into cols from jsonb_array_elements(columns_at_cutoff) where value->>'table_name'=t;
  if k is null or jsonb_path_exists(k,'$.* ? (@ == null)') or cols is null then raise exception 'RESET_KEY_OR_SCHEMA_MISSING: %',t;end if;
  if entry->>'operation' not in ('delete_exact_row','clear_personal_fields_preserve_identity','finish_existing_storage_deletion') then raise exception 'RESET_ACTION_INVALID';end if;
  if (t='profiles')<>(entry->>'operation'='clear_personal_fields_preserve_identity') or
     (t='file_deletions')<>(entry->>'operation'='finish_existing_storage_deletion') then raise exception 'RESET_ACTION_SCOPE';end if;
  insert into um.reset_targets(campaign_id,table_name,row_key,expected_hash,action)
   values(p->>'campaign_id',t,k,entry->>'row_hash_without_biography',entry->>'operation');
 end loop;
 return jsonb_build_object('campaignId',p->>'campaign_id','state','sealed','manifestHash',expected_hash);
end $$;

-- A transaction-local campaign guard also sees cascades and trigger side effects.
-- Any changed/unlisted row aborts that root's subtransaction, including an FK
-- SET NULL or a newly added table that was not present in the original snapshot.
create function um.guard_reset_mutation() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare campaign text=nullif(current_setting('um.reset_campaign',true),''); k jsonb; target um.reset_targets; cols jsonb;
begin
 if campaign is null then if tg_op='DELETE' then return old;else return new;end if;end if;
 if not exists(select 1 from um.reset_campaigns where id=campaign and state='running') then raise exception 'RESET_NOT_RUNNING';end if;
 if tg_op='INSERT' then raise exception 'RESET_NEW_ROW_PROTECTED';end if;
 k=um.reset_row_key(tg_table_name,to_jsonb(old));
 select * into target from um.reset_targets where campaign_id=campaign and table_name=tg_table_name and row_key=k;
 if not found or target.state='protected' then raise exception 'RESET_ROW_PROTECTED';end if;
 if target.state='pending' then
  select v->'columns' into cols from um.reset_campaigns c,jsonb_array_elements(c.original_columns) v where c.id=campaign and v->>'table_name'=tg_table_name;
  if um.reset_fingerprint(to_jsonb(old),cols)<>target.expected_hash then raise exception 'RESET_CHANGED_ROW_PROTECTED';end if;
 end if;
 update um.reset_targets set state=case when tg_op='DELETE' then 'removed' else 'touched' end
  where campaign_id=campaign and table_name=tg_table_name and row_key=k;
 if tg_op='DELETE' then return old;else return new;end if;
end $$;

-- Protect an entire dependent subtree when its root cannot be safely removed.
-- This never expands deletion authority: it only reduces executable targets.
create function um.protect_reset_descendants(campaign text,t text,r jsonb,seen text[] default '{}') returns void
language plpgsql set search_path=pg_catalog as $$
declare mark text=t||':'||um.reset_row_key(t,r)::text; fk record; child jsonb; predicate text;
begin
 if mark=any(seen) then return;end if;
 if cardinality(seen)>100 then raise exception 'RESET_DEPENDENCY_DEPTH';end if;
 update um.reset_targets set state='protected',reason='Changed, new or retained dependency; root and descendants preserved.'
  where campaign_id=campaign and table_name=t and row_key=um.reset_row_key(t,r);
 for fk in select c.oid,c.conrelid,cl.relname from pg_constraint c join pg_class cl on cl.oid=c.conrelid
  join pg_namespace ns on ns.oid=cl.relnamespace where c.contype='f' and c.confrelid=to_regclass(format('um.%I',t)) and ns.nspname='um' loop
  select string_agg(format('to_jsonb(child)->%L = $1->%L',a.attname,b.attname),' and ' order by x.ord) into predicate
   from pg_constraint c cross join lateral unnest(c.conkey,c.confkey) with ordinality x(a,b,ord)
   join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=x.a
   join pg_attribute b on b.attrelid=to_regclass(format('um.%I',t)) and b.attnum=x.b where c.oid=fk.oid;
  for child in execute format('select to_jsonb(child) from um.%I child where %s',fk.relname,predicate) using r loop
   perform um.protect_reset_descendants(campaign,fk.relname,child,array_append(seen,mark));
  end loop;
 end loop;
end $$;

create function um.run_reset_campaign(campaign text,expected_hash text,release_proof jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare c um.reset_campaigns; target um.reset_targets; r jsonb; t record; profiles uuid[]; profile uuid; v_receipt jsonb; reason text;
begin
 select * into c from um.reset_campaigns where id=campaign for update;
 if not found or c.manifest_hash<>expected_hash then raise exception 'RESET_CAMPAIGN_MISMATCH';end if;
 if c.state<>'sealed' then return jsonb_build_object('campaignId',c.id,'state',c.state,'manifestHash',c.manifest_hash,'receipt',c.receipt);end if;
 if release_proof is null or not(release_proof ? 'candidateSha') or release_proof->>'candidateSha' !~ '^[a-f0-9]{40}$' or not(release_proof ?& array['web','backend','android','acceptance']) then raise exception 'RESET_RELEASE_EVIDENCE_REQUIRED';end if;
 select array_agg(value::uuid) into profiles from jsonb_array_elements_text(c.canonical_payload::jsonb#>'{resolved_target,profile_ids}');
 if exists(select 1 from um.profiles where id=any(profiles) and holder_id is distinct from c.owner_id) then raise exception 'RESET_HOLDER_CHANGED';end if;
 -- Short, atomic maintenance window. Locks serialize every cascade with writes
 -- on Um only; no lock or mutation of shared Auth or other product schemas.
 for t in select tablename from pg_tables where schemaname='um' and tablename not like 'reset_%' order by tablename loop
  execute format('lock table um.%I in share row exclusive mode',t.tablename);
 end loop;
 perform set_config('TimeZone','UTC',true);
 update um.reset_campaigns set state='running',release_evidence=release_proof where id=campaign;
 perform set_config('um.reset_campaign',campaign,true);
 for target in select * from um.reset_targets where campaign_id=campaign order by
  case table_name when 'courses' then 0 when 'preparations' then 1 when 'questionnaires' then 2 when 'memory_items' then 3 when 'profiles' then 99 else 50 end,table_name,row_key loop
  if (select state from um.reset_targets where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key)<>'pending' then continue;end if;
  execute format('select to_jsonb(t) from um.%I t where to_jsonb(t) @> $1',target.table_name) into r using target.row_key;
  if r is null then update um.reset_targets set state='absent' where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;continue;end if;
  begin
   if target.action='finish_existing_storage_deletion' then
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
 perform set_config('um.reset_campaign','',true);
 insert into um.reset_epochs(scope,subject_id,epoch,campaign_id) values('account',c.owner_id,1,campaign)
  on conflict(scope,subject_id) do update set epoch=um.reset_epochs.epoch+1,campaign_id=excluded.campaign_id;
 foreach profile in array profiles loop
  insert into um.reset_epochs(scope,subject_id,epoch,campaign_id) values('profile',profile,1,campaign)
   on conflict(scope,subject_id) do update set epoch=um.reset_epochs.epoch+1,campaign_id=excluded.campaign_id;
  update um.profiles set memory_epoch=memory_epoch+1 where id=profile;
 end loop;
 select jsonb_build_object('counts',coalesce(jsonb_object_agg(state,n),'{}'),'manifestHash',expected_hash,'cutoff',c.cutoff)
 into v_receipt from(select state,count(*) n from um.reset_targets where campaign_id=campaign group by state) s;
 update um.reset_campaigns set state='awaiting_files',receipt=v_receipt where id=campaign;
 return jsonb_build_object('campaignId',campaign,'state','awaiting_files','receipt',v_receipt);
end $$;

create function um.complete_reset_campaign(campaign text,expected_hash text) returns jsonb language plpgsql set search_path=pg_catalog as $$
declare c um.reset_campaigns; v_receipt jsonb;begin
 select * into c from um.reset_campaigns where id=campaign for update;
 if not found or c.manifest_hash<>expected_hash then raise exception 'RESET_CAMPAIGN_MISMATCH';end if;
 if c.state='completed' then return c.receipt;end if;
 if c.state<>'awaiting_files' then raise exception 'RESET_NOT_EXECUTED';end if;
 if exists(select 1 from um.reset_targets t where t.campaign_id=campaign and t.state='file_pending'
  and not exists(select 1 from um.file_deletions f where f.path=t.row_key->>'path' and f.completed_at is not null)) then raise exception 'RESET_FILES_PENDING';end if;
 update um.reset_targets set state='file_completed' where campaign_id=campaign and state='file_pending';
 select jsonb_build_object('campaignId',campaign,'manifestHash',expected_hash,'cutoff',c.cutoff,'completedAt',now(),
  'counts',coalesce(jsonb_object_agg(state,n),'{}')) into v_receipt from(select state,count(*) n from um.reset_targets where campaign_id=campaign group by state) s;
 update um.reset_campaigns set state='completed',completed_at=now(),receipt=v_receipt where id=campaign;
 return v_receipt;
end $$;

do $$ declare t record;f record;begin
 for t in select tablename from pg_tables where schemaname='um' and tablename not like 'reset_%'
  and tablename not in ('schema_migrations','erasure_journal','file_deletions','operations','study_operations') loop
  execute format('create trigger aaa_reset_guard before insert or update or delete on um.%I for each row execute function um.guard_reset_mutation()',t.tablename);
 end loop;
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='um'
  and p.proname in ('reset_row_key','reset_fingerprint','seal_reset_campaign','guard_reset_mutation','protect_reset_descendants','run_reset_campaign','complete_reset_campaign') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 end loop;
end $$;
