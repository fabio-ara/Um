-- Export is an administrative, metadata-only recovery artifact. Keep it outside
-- the database backup and replay before reopening a restored service.
alter table um.reset_campaigns add column restored_from jsonb;
create function um.export_reset_ledger(campaign text) returns jsonb language plpgsql set search_path=pg_catalog as $$
declare c um.reset_campaigns;begin
 select * into c from um.reset_campaigns where id=campaign;
 if not found or c.state<>'completed' then raise exception 'RESET_LEDGER_REQUIRES_COMPLETION';end if;
 return jsonb_build_object('format','um-reset-ledger/1','campaignId',c.id,'manifestHash',c.manifest_hash,
  'canonicalPayload',c.canonical_payload,'originalColumns',c.original_columns,'releaseEvidence',c.release_evidence,'receipt',c.receipt,
  'targets',(select jsonb_agg(jsonb_build_object('table',table_name,'key',row_key,'state',state) order by table_name,row_key) from um.reset_targets where campaign_id=c.id),
  'epochs',(select coalesce(jsonb_agg(jsonb_build_object('scope',scope,'subject',subject_id,'epoch',epoch)),'[]') from um.reset_epochs where campaign_id=c.id));
end $$;

create function um.restore_reset_ledger(ledger jsonb) returns jsonb language plpgsql set search_path=pg_catalog as $$
declare campaign text=ledger->>'campaignId'; c um.reset_campaigns; item jsonb; target um.reset_targets; r jsonb; cols jsonb; outcome jsonb;
begin
 if ledger->>'format'<>'um-reset-ledger/1' or ledger#>>'{receipt,completedAt}' is null or
  ledger->>'manifestHash' is distinct from encode(sha256(convert_to(ledger->>'canonicalPayload','UTF8')),'hex') or
  (ledger->>'canonicalPayload')::jsonb->>'campaign_id' is distinct from campaign then raise exception 'RESET_LEDGER_INVALID';end if;
 select * into c from um.reset_campaigns where id=campaign for update;
 if found then
  if c.manifest_hash<>ledger->>'manifestHash' then raise exception 'RESET_MANIFEST_IMMUTABLE';end if;
  -- A completed campaign is never run again. A selective restoration that
  -- contradicts its durable receipt must stop for recovery, not silently reopen.
  if c.state='completed' then
   for target in select * from um.reset_targets where campaign_id=campaign and state in ('removed','cleared') loop
    execute format('select to_jsonb(t) from um.%I t where to_jsonb(t) @> $1',target.table_name) into r using target.row_key;
    select v->'columns' into cols from jsonb_array_elements(c.original_columns) v where v->>'table_name'=target.table_name;
    if r is not null and um.reset_fingerprint(r,cols)=target.expected_hash then raise exception 'RESET_RESTORE_CONTRADICTS_RECEIPT';end if;
   end loop;
  end if;
  return jsonb_build_object('campaignId',c.id,'state',c.state,'receipt',c.receipt);
 end if;
 perform um.seal_reset_campaign(ledger->>'canonicalPayload',ledger->>'manifestHash',ledger->'originalColumns');
 if jsonb_array_length(ledger->'targets')<>(select count(*) from um.reset_targets where campaign_id=campaign) then raise exception 'RESET_LEDGER_TARGETS';end if;
 for item in select value from jsonb_array_elements(ledger->'targets') loop
  select * into target from um.reset_targets where campaign_id=campaign and table_name=item->>'table' and row_key=item->'key';
  if not found or item->>'state' not in ('removed','cleared','absent','protected','file_completed') then raise exception 'RESET_LEDGER_TARGETS';end if;
  if item->>'state'='protected' then update um.reset_targets set state='protected',reason='Exception retained from completed original campaign.'
   where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;end if;
 end loop;
 update um.reset_campaigns set restored_from=ledger->'receipt' where id=campaign;
 outcome=um.run_reset_campaign(campaign,ledger->>'manifestHash',ledger->'releaseEvidence');
 for item in select value from jsonb_array_elements(ledger->'epochs') loop
  if item->>'scope' not in ('account','profile') or (item->>'epoch')::bigint<1 or
   not exists(select 1 from um.reset_epochs where campaign_id=campaign and scope=item->>'scope' and subject_id=(item->>'subject')::uuid) then raise exception 'RESET_LEDGER_EPOCH';end if;
  update um.reset_epochs set epoch=greatest(epoch,(item->>'epoch')::bigint)
   where campaign_id=campaign and scope=item->>'scope' and subject_id=(item->>'subject')::uuid;
 end loop;
 return outcome;
end $$;
revoke all on function um.export_reset_ledger(text),um.restore_reset_ledger(jsonb) from public,anon,authenticated;
