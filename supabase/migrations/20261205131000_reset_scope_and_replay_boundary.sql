create function um.reset_profile_for_row(t text,r jsonb) returns uuid language plpgsql stable security definer set search_path=pg_catalog as $$
declare result uuid;begin
 if t='profiles' then return (r->>'id')::uuid;end if;
 if r->>'profile_id' is not null then return (r->>'profile_id')::uuid;end if;
 if r->>'course_id' is not null then select profile_id into result from um.courses where id=(r->>'course_id')::uuid;return result;end if;
 if r->>'draft_id' is not null then
  if t like 'authoring_%' then select profile_id into result from um.authoring_drafts where id=(r->>'draft_id')::uuid;
  else select c.profile_id into result from um.course_drafts d join um.courses c on c.id=d.course_id where d.id=(r->>'draft_id')::uuid;end if;
  return result;
 end if;
 if r->>'questionnaire_id' is not null then select profile_id into result from um.questionnaires where id=(r->>'questionnaire_id')::uuid;return result;end if;
 if r->>'preparation_id' is not null then select profile_id into result from um.preparations where id=(r->>'preparation_id')::uuid;return result;end if;
 if r->>'member_id' is not null then select profile_id into result from um.study_group_members where id=(r->>'member_id')::uuid;return result;end if;
 if r->>'response_id' is not null then select profile_id into result from um.discourse_responses where id=(r->>'response_id')::uuid;return result;end if;
 if r->>'item_id' is not null then select profile_id into result from um.memory_items where id=(r->>'item_id')::uuid;return result;end if;
 if r->>'code_id' is not null then select profile_id into result from um.study_codes where id=(r->>'code_id')::uuid;return result;end if;
 return null;
end $$;

create function um.validate_reset_target() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare c um.reset_campaigns;r jsonb; p uuid;begin
 select * into c from um.reset_campaigns where id=new.campaign_id;
 if c.state<>'sealed' then raise exception 'RESET_TARGETS_IMMUTABLE';end if;
 execute format('select to_jsonb(t) from um.%I t where to_jsonb(t) @> $1',new.table_name) into r using new.row_key;
 if r is null then return new;end if; -- already absent; never authorize a replacement row
 if new.table_name='file_deletions' then
  if r->>'owner_id'<>c.owner_id::text then raise exception 'RESET_OWNER_MISMATCH';end if;
 else
  p=um.reset_profile_for_row(new.table_name,r);
  if p is null or not(c.canonical_payload::jsonb#>'{resolved_target,profile_ids}' @> to_jsonb(array[p::text])) then raise exception 'RESET_OWNER_MISMATCH';end if;
 end if;
 return new;
end $$;
create trigger validate_reset_target before insert on um.reset_targets for each row execute function um.validate_reset_target();

-- Clients must retain the generation present when a write was authored. Merely
-- changing operationId, refreshing Auth, or opening another tab cannot restore
-- a pre-reset payload. Epoch zero preserves compatibility before any reset.
create function um.data_epochs() returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare account uuid=auth.uid(); p uuid=um.study_profile(); result jsonb;begin
 if account is null then select holder_id into account from um.profiles where id=p;end if;
 if account is null and p is null or auth.uid() is not null and not um.session_valid() then raise exception 'RESET_IDENTITY_REQUIRED';end if;
 select jsonb_build_object('account',coalesce((select epoch from um.reset_epochs where scope='account' and subject_id=account),0),
  'profiles',coalesce((select jsonb_object_agg(subject_id,epoch) from um.reset_epochs where scope='profile' and
    (subject_id=p or um.profile_access(subject_id) or um.profile_admin(subject_id))),'{}'::jsonb)) into result;
 return result;
end $$;
create function um.guard_data_epoch() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare claims jsonb=nullif(current_setting('request.jwt.claims',true),'')::jsonb; account uuid=auth.uid();
 p uuid; required bigint; supplied jsonb=claims->'um_data_epochs';r jsonb;
begin
 if account is null and claims->>'study_session_id' is null then if tg_op='DELETE' then return old;else return new;end if;end if;
 if not exists(select 1 from um.reset_epochs) then if tg_op='DELETE' then return old;else return new;end if;end if;
 if account is null then select holder_id into account from um.profiles where id=um.study_profile();end if;
 select epoch into required from um.reset_epochs where scope='account' and subject_id=account;
 if coalesce((supplied->>'account')::bigint,0)<>coalesce(required,0) then raise exception 'DATA_EPOCH_CHANGED';end if;
 if tg_op='DELETE' then r=to_jsonb(old);else r=to_jsonb(new);end if;
 p=um.reset_profile_for_row(tg_table_name,r);
 select epoch into required from um.reset_epochs where scope='profile' and subject_id=p;
 if coalesce((supplied->'profiles'->>p::text)::bigint,0)<>coalesce(required,0) then raise exception 'DATA_EPOCH_CHANGED';end if;
 if tg_op='DELETE' then return old;else return new;end if;
end $$;

do $$ declare t record;begin
 for t in select tablename from pg_tables where schemaname='um' and tablename not like 'reset_%'
  and tablename not in ('schema_migrations','erasure_journal','file_deletions','operations','study_operations',
   'oauth_clients','oauth_codes','oauth_refresh_tokens','client_grants','rate_limits','study_exchange_budgets') loop
  execute format('create trigger aab_data_epoch_guard before insert or update or delete on um.%I for each row execute function um.guard_data_epoch()',t.tablename);
 end loop;
end $$;
revoke all on function um.reset_profile_for_row(text,jsonb),um.validate_reset_target(),um.data_epochs(),um.guard_data_epoch() from public,anon,authenticated;
grant execute on function um.data_epochs() to authenticated;
