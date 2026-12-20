-- Um 0.0.1. Empty schema. Authentication and Storage belong to the platform.
do $$ begin
 if not exists(select from pg_roles where rolname='um_oauth_server') then
  create role um_oauth_server nologin nosuperuser nobypassrls noinherit;
 elsif exists(select from pg_roles where rolname='um_oauth_server' and (rolcanlogin or rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolinherit)) then
  raise exception 'Unsafe OAuth role';
 end if;
 if exists(select from pg_roles where rolname='um_app') then grant um_oauth_server to um_app; end if;
 if exists(select from pg_roles where rolname='postgres') then grant um_oauth_server to postgres; end if;
end $$;
set local check_function_bodies=false;
CREATE SCHEMA um;

CREATE FUNCTION um.accept_invite(digest text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare inv um.invites; target uuid; begin
 if not um.session_valid() then raise exception 'UNAUTHENTICATED'; end if;
 select * into inv from um.invites where token_hash=digest and not revoked and used_by is null and expires_at>now() for update;
 if not found then raise exception 'INVALID_INVITE'; end if;
 update um.profiles set holder_id=auth.uid(),revision=revision+1 where id=inv.profile_id and holder_id is null and creator_access returning id into target;
 if target is null then raise exception 'INVALID_INVITE'; end if;
 update um.invites set used_by=auth.uid() where id=inv.id;
 update um.invites set revoked=true where profile_id=target and id<>inv.id;
 return target;
end $$;

CREATE FUNCTION um.accept_profile_transfer(target uuid, accept boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare t um.profile_transfers; p um.profiles; profile uuid; begin
 if not um.session_valid() then raise exception 'UNAUTHENTICATED'; end if;
 select profile_id into profile from um.profile_transfers where id=target and to_id=auth.uid();
 if not found then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 select * into p from um.profiles where id=profile for update;
 if not found then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 select * into t from um.profile_transfers where id=target and to_id=auth.uid() for update;
 if not found or t.status<>'pending' or t.expires_at<=now() then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 if p.revision<>t.profile_revision or coalesce(p.holder_id,p.creator_id)<>t.from_id then raise exception 'TRANSFER_CONFLICT'; end if;
 if accept then
  update um.profiles set holder_id=auth.uid(),creator_access=false,revision=revision+1 where id=p.id;
  update um.invites set revoked=true where profile_id=p.id;
  update um.study_codes set revoked=true,revision=revision+1 where profile_id=p.id;
  update um.profile_transfers set status='accepted' where id=t.id;
 else update um.profile_transfers set status='declined' where id=t.id; end if;
 return p.id;
end $$;

CREATE FUNCTION um.advance_entry_epoch(p uuid) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result bigint;
begin
 if not coalesce(um.entries_allowed(p,true),false) then raise exception 'ACCESS_DENIED'; end if;
 update um.profiles set memory_epoch=memory_epoch+1 where id=p returning memory_epoch into result;
 return result;
end $$;

CREATE FUNCTION um.author_memory_context(target uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare p um.preparations; result jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not (um.preparation_author(target)
  or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.student_memory_access(p.profile_id)
  or exists(select 1 from um.courses c join um.course_publications pub on pub.course_id=c.id and pub.revision=c.active_revision
   where c.preparation_id=p.id and not pub.withdrawn and um.course_student(c.id))) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select coalesce(jsonb_agg(um.projection_item(g.item_id,e.kind,g.item_revision,g.excerpt) order by g.item_id),'[]'::jsonb) into result
 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
 where g.preparation_id=p.id and g.active and g.recipient='chatgpt' and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
  and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'';
 return result;
end $$;

CREATE FUNCTION um.authorize_joint_revision(target uuid, expected integer, preparation uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare member um.study_group_members;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform um.memory_epoch(m.profile_id,true) from um.study_group_members m where m.id=target;
 select * into member from um.study_group_members where id=target for update;
 if member.revision<>expected then raise exception 'GROUP_CHANGED';end if;
 if preparation is not null and not exists(select 1 from um.preparations p join um.courses c on c.preparation_id=p.id where p.id=preparation and c.id=member.course_id and p.profile_id=member.profile_id and p.author_allowed) then raise exception 'GROUP_AUTHOR_UNAVAILABLE';end if;
 update um.study_group_members set joint_preparation_id=preparation,revision=revision+1 where id=target;
end $$;

CREATE FUNCTION um.claim_group_position(target uuid, lease uuid) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result bigint;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target and active for share;
 insert into um.study_group_positions(member_id,lease_id,lease_epoch) values(target,lease,1)
 on conflict(member_id) do update set lease_id=excluded.lease_id,lease_epoch=um.study_group_positions.lease_epoch+1,data=jsonb_set(um.study_group_positions.data,'{online}','false') returning lease_epoch into result;
 return result;
end $$;

CREATE FUNCTION um.complete_reset_campaign(campaign text, expected_hash text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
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

CREATE FUNCTION um.confirm_file_absence() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
declare present boolean;
begin
 if new.completed_at is null or old.completed_at is not null then raise exception 'INVALID_COMPLETION'; end if;
 if to_regclass('storage.objects') is not null then
  execute 'select exists(select 1 from storage.objects where bucket_id=''um-private'' and name=$1)' into present using old.path;
  if present then raise exception 'FILE_REMOVAL_PENDING'; end if;
 end if;
 return new;
end $_$;

CREATE FUNCTION um.consume_study_exchange_attempt(source_hash text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
declare b bigint; n integer; begin
 if source_hash is null or source_hash !~ '^[a-f0-9]{64}$' then return false; end if;
 b=floor(extract(epoch from clock_timestamp())/60);
 if exists(select 1 from um.study_exchange_source_limits l where l.bucket=b and l.source_hash=consume_study_exchange_attempt.source_hash and l.attempts>=61) then return false; end if;
 insert into um.study_exchange_source_limits(bucket,source_hash,attempts) values(b,source_hash,1)
 on conflict on constraint study_exchange_source_limits_pkey
 do update set attempts=um.study_exchange_source_limits.attempts+1
 where um.study_exchange_source_limits.attempts<61
 returning attempts into n;
 if n=1 then delete from um.study_exchange_source_limits where bucket<b-2; end if;
 return coalesce(n<=60,false);
end $_$;

CREATE FUNCTION um.course_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.courses c where c.id=target and (um.course_admin(c.id) or um.course_student(c.id)))
$$;

CREATE FUNCTION um.course_admin(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.courses c where c.id=target and
 (um.preparation_author(c.preparation_id) or
 coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(c.profile_id)))
$$;

CREATE FUNCTION um.course_evidence_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.course_student(target) or exists(select 1 from um.courses c join um.preparations p on p.id=c.preparation_id where c.id=target and p.study_evidence_allowed and um.preparation_author(p.id))
$$;

CREATE FUNCTION um.course_preparation_lifecycle() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if tg_op='DELETE' then perform um.refresh_preparation_lifecycle(old.course_id);return old;end if;
 perform um.refresh_preparation_lifecycle(new.course_id);return new;
end $$;

CREATE FUNCTION um.course_source_permissions(target uuid) RETURNS TABLE(id uuid, offline_allowed boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select s.id,coalesce((s.metadata->'rights'->>'offlineAllowed')::boolean,false)
 from um.courses c join um.course_sources cs on cs.course_id=c.id join um.sources s on s.id=cs.source_id
 where c.id=target and um.course_access(c.id) and
 (um.source_access(s.id) or s.preparation_id=c.preparation_id and um.course_student(c.id) and um.source_context_valid(s.id))
$$;

CREATE FUNCTION um.course_student(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and
 exists(select 1 from um.courses c where c.id=target and (um.profile_holder(c.profile_id) or c.profile_id=um.study_profile() and um.study_allows(c.id,'course')))
$$;

CREATE FUNCTION um.create_study_group(course uuid, title text, display text, curriculum uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid; member uuid; profile uuid;begin
 if not um.course_student(course) then raise exception 'GROUP_FORBIDDEN';end if;
 select profile_id into profile from um.courses where id=course;
 if not exists(select 1 from um.course_publications p join um.courses c on c.id=p.course_id and c.active_revision=p.revision where c.id=course and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=curriculum::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 insert into um.study_groups(title,curriculum_version_id) values(title,curriculum) returning id into result;
 insert into um.study_group_members(group_id,profile_id,course_id,display_name,role) values(result,profile,course,display,'owner') returning id into member;
 return jsonb_build_object('groupId',result,'memberId',member,'profileId',profile);
end $$;

CREATE FUNCTION um.data_epochs() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare account uuid=auth.uid(); p uuid=um.study_profile(); result jsonb;begin
 if account is null then select holder_id into account from um.profiles where id=p;end if;
 if account is null and p is null or auth.uid() is not null and not um.session_valid() then raise exception 'RESET_IDENTITY_REQUIRED';end if;
 select jsonb_build_object('account',coalesce((select epoch from um.reset_epochs where scope='account' and subject_id=account),0),
  'profiles',coalesce((select jsonb_object_agg(subject_id,epoch) from um.reset_epochs where scope='profile' and
    (subject_id=p or um.profile_access(subject_id) or um.profile_admin(subject_id))),'{}'::jsonb)) into result;
 result=result||jsonb_build_object('resetCutoffs',coalesce((select jsonb_object_agg(e.subject_id,c.cutoff) from um.reset_epochs e join um.reset_campaigns c on c.id=e.campaign_id where e.scope='profile' and (e.subject_id=p or um.profile_access(e.subject_id) or um.profile_admin(e.subject_id))),'{}'::jsonb));
 return result;
end $$;

CREATE FUNCTION um.default_course_edition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
begin new.edition_id=coalesce(new.edition_id,new.course_id); return new; end $$;

CREATE FUNCTION um.discourse_author(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.discourse_responses r join um.courses c on c.id=r.course_id join um.preparations p on p.id=c.preparation_id
 where r.id=target and r.profile_id=p.profile_id and r.state='submitted' and r.status<>'withdrawn'
 and r.activity->>'kind'='evaluation' and p.discourse_allowed and um.preparation_author(p.id))
$$;

CREATE FUNCTION um.enqueue_file_deletion() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 insert into um.file_deletions(path,requested_by,owner_id,profile_id,sha256)
 values(old.path,coalesce(auth.uid(),old.owner_id),old.owner_id,old.profile_id,old.sha256) on conflict(path) do nothing;
 return old;
end $$;

CREATE FUNCTION um.enqueue_orphan_file(object_path text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
begin
 if not um.session_valid() or split_part(object_path,'/',1)<>auth.uid()::text or object_path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}$' then raise exception 'FORBIDDEN'; end if;
 perform pg_advisory_xact_lock(hashtextextended('um-file:'||object_path,0));
 if exists(select 1 from um.files where path=object_path) then return false; end if;
 -- Empty digest explicitly means unregistered bytes, not a fabricated hash.
 insert into um.file_deletions(path,requested_by,owner_id,sha256,reason) values(object_path,auth.uid(),auth.uid(),'','abandoned_upload') on conflict do nothing;
 return found;
end $_$;

CREATE FUNCTION um.entries_allowed(p uuid, writing boolean) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.profile_holder(p) and case claims->>'um_channel'
 when 'app' then true when 'mcp' then exists (
   select 1 from um.entry_grants g join um.client_grants c using(account_id,client_id)
   where g.profile_id=p and g.account_id=auth.uid() and g.client_id=(claims->>'client_id')::uuid
   and g.source_id is null and g.expires_at>now()
   and (not writing or (g.permission='write' and c.permission='write' and claims->>'um_permission'='write')))
 else false end from (select current_setting('request.jwt.claims',true)::jsonb claims) s
$$;

CREATE FUNCTION um.entry_authority_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if new.holder_id is distinct from old.holder_id then
  delete from um.entry_grants where profile_id=old.id;
  delete from um.entry_previews where profile_id=old.id;
 end if;
 return new;
end $$;

CREATE FUNCTION um.entry_projection_invalidation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare dependent uuid;
begin
 if tg_op='DELETE' or new.revision is distinct from old.revision then
  for dependent in select distinct g.item_id from um.preparation_grants g
   join um.entries n on n.profile_id=g.profile_id and n.id=g.item_id and n.kind='nota'
   where g.profile_id=old.profile_id and g.active and n.body->>'em'=old.id::text
  loop perform um.withdraw_memory_derivatives_internal(old.profile_id,dependent,null); end loop;
 end if;
 if tg_op='DELETE' then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null); return old; end if;
 if new.revision is distinct from old.revision then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null); end if;
 return new;
end $$;

CREATE FUNCTION um.entry_projection_label(kind text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select case kind when 'relato' then 'Relato aprovado' when 'evento' then 'Evento aprovado' when 'ficha' then 'Ficha aprovada'
  when 'marca' then 'Marcação aprovada' when 'ligacao' then 'Ligação aprovada' when 'nota' then 'Nota aprovada' else 'Entrada aprovada' end
$$;

CREATE FUNCTION um.entry_projection_text(kind text, body jsonb) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'pg_catalog'
    AS $$
declare t text; lines text[]:='{}'; target jsonb; parts text[]; pref jsonb; ptype text; note text; begin
 if body is null or jsonb_typeof(body)<>'object' then return ''; end if;
 if kind in ('relato','evento','nota') then t:=coalesce(body->>'texto','');
 elsif kind='ficha' then t:=coalesce(body->>'nome','');
 elsif kind='marca' then
  for target in select value from jsonb_array_elements(coalesce(body->'alvos','[]'::jsonb)) loop
   if jsonb_typeof(target)<>'object' then continue; end if;
   parts:=array_remove(array[
    nullif(btrim(coalesce(target->>'papel','')),''),
    nullif(btrim(coalesce(target->>'forma','')),''),
    nullif(btrim(coalesce(target->>'pontoDeVista','')),'')
   ],null);
   pref:=target->'preferencia';
   if pref is not null and jsonb_typeof(pref)='object' then
    ptype:=case pref->>'tipo' when 'gosto' then 'Gosto' when 'interesse' then 'Interesse' when 'evito' then 'Evito' else btrim(coalesce(pref->>'tipo','')) end;
    note:=btrim(coalesce(pref->>'nota',''));
    if ptype<>'' and note<>'' then parts:=array_append(parts,ptype||': '||note);
    elsif ptype<>'' then parts:=array_append(parts,ptype);
    elsif note<>'' then parts:=array_append(parts,note); end if;
   end if;
   if coalesce(array_length(parts,1),0)>0 then lines:=array_append(lines,array_to_string(parts,' · ')); end if;
  end loop;
  t:=array_to_string(lines,chr(10));
 elsif kind='ligacao' then
  parts:=array_remove(array[
   nullif(btrim(coalesce(body->>'rel','')),''),
   nullif(btrim(coalesce(body->>'qualificador','')),''),
   nullif(btrim(coalesce(body->>'estado','')),''),
   nullif(btrim(coalesce(body->>'autor','')),''),
   nullif(btrim(coalesce(body->>'fonte','')),'')
  ],null);
  t:=array_to_string(parts,' · ');
 else t:='';
 end if;
 return substring(coalesce(t,'') from 1 for 500);
end $$;

CREATE FUNCTION um.entry_version_projection_invalidation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null);
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;

CREATE FUNCTION um.exchange_study_code(code_hash text, session_id uuid, session_hash text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare c um.study_codes; n integer; b bigint; begin
 select * into c from um.study_codes where token_hash=code_hash and not revoked and expires_at>now() for share;
 if not found then return null; end if;
 b=floor(extract(epoch from clock_timestamp())/60);
 insert into um.study_exchange_limits(bucket,attempts,code_id) values(b,1,c.id)
 on conflict(bucket,code_id) do update set attempts=um.study_exchange_limits.attempts+1 returning attempts into n;
 delete from um.study_exchange_limits where bucket<b-2;
 if n>60 then return null; end if;
 insert into um.study_sessions values(session_id,c.id,session_hash,least(c.expires_at,now()+interval '30 days'));
 return c.profile_id;
end $$;

CREATE FUNCTION um.export_reset_ledger(campaign text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
declare c um.reset_campaigns;begin
 select * into c from um.reset_campaigns where id=campaign;
 if not found or c.state<>'completed' then raise exception 'RESET_LEDGER_REQUIRES_COMPLETION';end if;
 return jsonb_build_object('format','um-reset-ledger/1','campaignId',c.id,'manifestHash',c.manifest_hash,
  'canonicalPayload',c.canonical_payload,'originalColumns',c.original_columns,'releaseEvidence',c.release_evidence,'receipt',c.receipt,
  'targets',(select jsonb_agg(jsonb_build_object('table',table_name,'key',row_key,'state',state) order by table_name,row_key) from um.reset_targets where campaign_id=c.id),
  'epochs',(select coalesce(jsonb_agg(jsonb_build_object('scope',scope,'subject',subject_id,'epoch',epoch)),'[]') from um.reset_epochs where campaign_id=c.id));
end $$;

CREATE FUNCTION um.file_deletion_access(object_path text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.session_valid() and exists(select 1 from um.file_deletions d where d.path=object_path and d.requested_by=auth.uid() and d.completed_at is null)
$$;

CREATE FUNCTION um.file_upload_access(object_path text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
begin
 if not um.session_valid() or split_part(object_path,'/',1)<>auth.uid()::text or object_path !~ '^[a-f0-9-]{36}/[a-f0-9-]{36}$' then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended('um-file:'||object_path,0));
 return not exists(select 1 from um.files where path=object_path) and not exists(select 1 from um.file_deletions where path=object_path);
end $_$;

CREATE FUNCTION um.group_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.study_group_members m where m.group_id=target and m.active and um.course_student(m.course_id))
$$;

CREATE FUNCTION um.group_invitation_list(target uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'expiresAt',i.expires_at,'revoked',i.revoked) order by i.expires_at,i.id),'[]'::jsonb)
 from um.study_group_invites i where i.group_id=target and exists(select 1 from um.study_group_members m where m.group_id=target and m.active and m.role='owner' and um.group_member_own(m.id))
$$;

CREATE FUNCTION um.group_joint_author(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.study_group_members m where m.group_id=target and m.active and um.preparation_author(m.joint_preparation_id))
$$;

CREATE FUNCTION um.group_member_own(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.study_group_members m where m.id=target and m.active and um.course_student(m.course_id))
$$;

CREATE FUNCTION um.group_positions(target uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result jsonb;begin
 if not um.group_access(target) then raise exception 'GROUP_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('memberId',m.id,'name',m.display_name,'position',case when p.data is null then null else jsonb_build_object('curriculumVersionId',p.data->'curriculumVersionId','learningBlockId',p.data->'learningBlockId','observedAt',p.data->'observedAt','receivedAt',p.data->'receivedAt','online',coalesce((p.data->>'online')::boolean,false) and (p.data->>'observedAt')::timestamptz>now()-interval '60 seconds','completedScreens',p.data->'completedScreens','totalScreens',p.data->'totalScreens') end) order by m.id),'[]'::jsonb) into result
 from um.study_group_members m left join um.study_group_positions p on p.member_id=m.id where m.group_id=target and m.active;
 return result;
end $$;

CREATE FUNCTION um.guard_comment_revision() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if new.revision<>old.revision+1 then raise exception 'COMMENT_REVISION_REQUIRED'; end if;
 return new;
end $$;

CREATE FUNCTION um.guard_course_preparation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if tg_op='UPDATE' and new.preparation_id is distinct from old.preparation_id then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if new.preparation_id is not null and not exists(select 1 from um.preparations p where p.id=new.preparation_id and p.profile_id=new.profile_id and p.author_id=new.author_id and p.purpose=coalesce(new.metadata->>'purpose','contest')) then raise exception 'PREPARATION_SCOPE_MISMATCH'; end if;
 return new;
end $$;

CREATE FUNCTION um.guard_data_epoch() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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

CREATE FUNCTION um.guard_file_registration() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 perform pg_advisory_xact_lock(hashtextextended('um-file:'||new.path,0));
 if exists(select 1 from um.file_deletions where path=new.path) then raise exception 'FILE_REMOVAL_PENDING'; end if;
 return new;
end $$;

CREATE FUNCTION um.guard_joint_participant() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare expected uuid; member um.study_group_members;begin
 select curriculum_version_id into expected from um.joint_revision_plans where id=new.plan_id;
 select * into member from um.study_group_members where id=new.member_id;
 if not member.active or member.joint_preparation_id is distinct from new.preparation_id then raise exception 'GROUP_CHANGED';end if;
 if not exists(select 1 from um.courses c join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where c.id=member.course_id and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=expected::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 if new.draft_id is not null and not exists(select 1 from um.course_drafts d where d.id=new.draft_id and d.course_id=member.course_id and d.plan->>'curriculumVersionId'=expected::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 return new;
end $$;

CREATE FUNCTION um.guard_personal_source() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare item jsonb; begin
 if tg_op='UPDATE' then
  if new.preparation_id is distinct from old.preparation_id or new.memory_context<>old.memory_context or old.withdrawn and not new.withdrawn then raise exception 'SOURCE_CONTEXT_IMMUTABLE'; end if;
  return new;
 end if;
 if new.preparation_id is not null then
  perform um.lock_authoring_memory(new.preparation_id);
  for item in select value from jsonb_array_elements(new.memory_context) loop
   if not exists(select 1 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
    where g.preparation_id=new.preparation_id and g.item_id=(item->>'id')::uuid and g.item_revision=(item->>'revision')::integer and g.active and g.recipient='chatgpt'
     and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'') then raise exception 'CONTEXT_REVOKED'; end if;
  end loop;
 end if;
 return new;
end $$;

CREATE FUNCTION um.guard_personal_source_link() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare source um.sources;begin
 select * into source from um.sources where id=new.source_id;
 if not um.source_access(new.source_id) then raise exception 'SOURCE_FORBIDDEN';end if;
 if source.preparation_id is not null then
  if not exists(select 1 from um.courses c where c.id=new.course_id and c.preparation_id=source.preparation_id) then raise exception 'PERSONAL_SOURCE_SCOPE';end if;
 end if;
 return new;
end $$;

CREATE FUNCTION um.guard_preparation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE';end if;
 if new.author_id<>old.author_id and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed and not new.study_evidence_allowed) then raise exception 'PREPARATION_SCOPE_IMMUTABLE';end if;
 if (new.author_allowed<>old.author_allowed or new.discourse_allowed<>old.discourse_allowed or new.study_evidence_allowed<>old.study_evidence_allowed) and not um.student_memory_access(old.profile_id)
 and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed and not new.study_evidence_allowed)
 and not um.restore_operator_active() then raise exception 'STUDENT_AUTHORIZATION_REQUIRED';end if;
 if (new.discourse_allowed or new.study_evidence_allowed) and not new.author_allowed then raise exception 'AUTHOR_AUTHORIZATION_REQUIRED';end if;
 return new;
end $$;

CREATE FUNCTION um.guard_questionnaire_response() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare q um.questionnaires; study uuid; respondent uuid; begin
 perform 1 from um.profiles where id=new.profile_id for update;
 select * into q from um.questionnaires where id=new.questionnaire_id for share;
 if not found or q.profile_id<>new.profile_id or not q.published or q.revision<>new.form_revision
 then raise exception 'QUESTIONNAIRE_CHANGED'; end if;
 if not um.questionnaire_access(q.id) then raise exception 'FORBIDDEN'; end if;
 study=um.study_profile();
 if tg_table_name='questionnaire_answers' then
  if study is not null then
   respondent=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid;
   if study<>new.profile_id or new.origin<>'study_session' or new.respondent_id<>respondent
   then raise exception 'RESPONDENT'; end if;
  elsif new.respondent_id is distinct from auth.uid() or not um.session_valid()
    or not (new.origin='administrator_report' and um.profile_admin(new.profile_id)
      or new.origin in ('holder_chat','account_app') and um.profile_holder(new.profile_id))
  then raise exception 'RESPONDENT'; end if;
 elsif not coalesce(study=new.profile_id or um.profile_holder(new.profile_id),false) then
  raise exception 'RESPONDENT';
 end if;
 return new;
end $$;

CREATE FUNCTION um.guard_reset_mutation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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

CREATE FUNCTION um.initialize_course_edition() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 insert into um.course_editions(id,course_id,ordinal,title) values(new.id,new.id,1,'Edição 1');
 return new;
end $$;

CREATE FUNCTION um.invite_study_group(target uuid, hash text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid;begin
 if not exists(select 1 from um.study_group_members m where m.group_id=target and m.active and m.role='owner' and um.course_student(m.course_id)) then raise exception 'GROUP_FORBIDDEN';end if;
 insert into um.study_group_invites(group_id,token_hash,expires_at) values(target,hash,now()+interval '7 days') returning id into result;return result;
end $$;

CREATE FUNCTION um.join_study_group(hash text, course uuid, display text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare invitation um.study_group_invites; profile uuid; member uuid;begin
 if not um.course_student(course) then raise exception 'GROUP_FORBIDDEN';end if;
 select * into invitation from um.study_group_invites where token_hash=hash and not revoked and expires_at>now() for share;
 if not found then raise exception 'GROUP_INVITE_UNAVAILABLE';end if;
 if not exists(select 1 from um.study_groups g join um.courses c on c.id=course join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where g.id=invitation.group_id and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=g.curriculum_version_id::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 perform pg_advisory_xact_lock(hashtextextended('group:'||invitation.group_id,0));
 select profile_id into profile from um.courses where id=course;
 if (select count(*) from um.study_group_members where group_id=invitation.group_id and active)>=100 then raise exception 'GROUP_LIMIT';end if;
 insert into um.study_group_members(group_id,profile_id,course_id,display_name) values(invitation.group_id,profile,course,display)
 on conflict(group_id,profile_id) do update set active=true,display_name=excluded.display_name,course_id=excluded.course_id,joint_preparation_id=null,revision=um.study_group_members.revision+1 returning id into member;
 delete from um.study_group_positions where member_id=member;
 return jsonb_build_object('groupId',invitation.group_id,'memberId',member,'profileId',profile);
end $$;

CREATE FUNCTION um.leave_study_group(target uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target for update;
 update um.study_group_members set active=false,joint_preparation_id=null,revision=revision+1 where id=target;
 delete from um.study_group_positions where member_id=target;
end $$;

CREATE FUNCTION um.lock_authoring_memory(target uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare profile uuid; begin
 if not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select profile_id into profile from um.preparations where id=target;
 perform id from um.profiles where id=profile for share;
end $$;

CREATE FUNCTION um.lock_source(target uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare version integer;
begin
 if not um.source_access(target) then return null; end if;
 select revision into version from um.sources where id=target for share;
 return version;
end $$;

CREATE FUNCTION um.memory_derivation_allowed(item uuid, draft uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.course_drafts d join um.courses c on c.id=d.course_id join um.preparations p on p.id=c.preparation_id
  join um.preparation_grants g on g.preparation_id=p.id join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
  where d.id=draft and g.item_id=item and g.active and g.recipient='chatgpt' and g.item_revision=e.revision
   and g.profile_id=c.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
   and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'' and um.preparation_author(p.id))
$$;

CREATE FUNCTION um.memory_epoch(target uuid, lock_row boolean DEFAULT false) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result bigint; begin
 if not (um.student_memory_access(target) or um.profile_admin(target) or target=um.study_profile()) then raise exception 'MEMORY_FORBIDDEN'; end if;
 if lock_row then select memory_epoch into result from um.profiles where id=target for update;
 else select memory_epoch into result from um.profiles where id=target; end if;
 return result;
end $$;

CREATE FUNCTION um.memory_plan_context_allowed(preparation uuid, dependencies jsonb) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select (um.preparation_author(preparation) or exists(select 1 from um.preparations p where p.id=preparation and um.student_memory_access(p.profile_id)))
  and not exists(select 1 from jsonb_array_elements(dependencies) d where not exists(
   select 1 from um.preparation_grants g join um.preparations p on p.id=g.preparation_id
    join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
   where g.preparation_id=preparation and g.item_id=(d->>'itemId')::uuid and g.item_revision=(d->>'revision')::integer
    and g.active and g.recipient='chatgpt' and g.profile_id=p.profile_id and e.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
    and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>''))
$$;

CREATE FUNCTION um.new_preparation(profile uuid, title text, objective jsonb, next_step text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid;begin
 if not um.profile_admin(profile) then raise exception 'PROFILE_FORBIDDEN';end if;
 if objective->>'purpose' not in ('contest','personal_integration') or length(title) not between 1 and 500 or length(next_step) not between 1 and 12000 then raise exception 'INVALID_PREPARATION';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(profile,auth.uid(),auth.uid(),objective->>'purpose',title,objective,next_step,um.entries_allowed(profile,false)) returning id into result;
 return result;
end $$;

CREATE FUNCTION um.oauth_session_active(account uuid, session uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from auth.sessions s where s.user_id=account and s.id=session and (s.not_after is null or s.not_after>now()))
$$;

CREATE FUNCTION um.orphan_candidates(after_path text, batch_size integer) RETURNS TABLE(path text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
begin
 if not um.session_valid() then raise exception 'FORBIDDEN'; end if;
 if batch_size<1 or batch_size>100 then raise exception 'INVALID_LIMIT'; end if;
 return query execute 'select o.name from storage.objects o where o.bucket_id=''um-private'' and split_part(o.name,''/'',1)=$1 and o.name>$2 and o.updated_at<now()-interval ''24 hours'' and not exists(select 1 from um.files f where f.path=o.name) and not exists(select 1 from um.file_deletions d where d.path=o.name) order by o.name limit $3' using auth.uid()::text,after_path,batch_size;
end $_$;

CREATE FUNCTION um.preparation_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.preparations p where p.id=target and
  (um.preparation_author(p.id) or um.student_memory_access(p.profile_id) or
   coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(p.profile_id)))
$$;

CREATE FUNCTION um.preparation_author(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.session_valid() and exists(select 1 from um.preparations p where p.id=target and p.author_id=auth.uid() and p.author_allowed)
$$;

CREATE FUNCTION um.preparation_author_identity(target uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select jsonb_build_object('label',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email),'email',u.email)
 from um.preparations p join auth.users u on u.id=p.author_id
 where p.id=target and coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.preparation_access(target)
$$;

CREATE FUNCTION um.preparation_grant_withdrawal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if coalesce(current_setting('um.projection_internal',true),'')='on' then return coalesce(new,old); end if;
 if tg_op='DELETE' then
  if old.active then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.item_id,old.preparation_id); end if;
  return old;
 end if;
 if old.active and (not new.active or new.item_revision<>old.item_revision or new.excerpt<>old.excerpt or new.author_id<>old.author_id or new.purpose<>old.purpose) then
  perform um.withdraw_memory_derivatives_internal(old.profile_id,old.item_id,old.preparation_id);
 end if;
 return new;
end $$;

CREATE FUNCTION um.preparation_memory_preview(target uuid, selection jsonb) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare p um.preparations; begin
 select * into p from um.preparations where id=target;
 if not found or not um.entries_allowed(p.profile_id,false) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 if jsonb_typeof(selection)<>'array' or jsonb_array_length(selection)>100 then raise exception 'TOO_MANY_REFERENCES'; end if;
 return um.project_selected_memory(target,selection);
end $$;

CREATE FUNCTION um.preparation_selection_preview(target uuid, selection jsonb) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare p um.preparations; items jsonb; omitted jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.entries_allowed(p.profile_id,false) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 if jsonb_typeof(selection)<>'array' or jsonb_array_length(selection)>100 then raise exception 'TOO_MANY_REFERENCES'; end if;
 items:=um.project_selected_memory(target,selection);
 select coalesce(jsonb_agg(x->>'itemId' order by x->>'itemId'),'[]'::jsonb) into omitted
 from jsonb_array_elements(selection) x
 where not exists(select 1 from jsonb_array_elements(items) i where i->>'id'=x->>'itemId' and (i->>'revision')=(x->>'revision'));
 return jsonb_build_object('items',items,'omitted',omitted);
end $$;

CREATE FUNCTION um.profile_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.session_valid() and exists(select 1 from um.profiles p where p.id=target and
 (p.holder_id=auth.uid() or p.creator_id=auth.uid() and p.creator_access))
$$;

CREATE FUNCTION um.profile_admin(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.session_valid() and exists(select 1 from um.profiles where id=target and coalesce(holder_id,creator_id)=auth.uid())
$$;

CREATE FUNCTION um.profile_control(target uuid, action text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if not um.profile_holder(target) and not (um.session_valid() and exists(select 1 from um.profiles where id=target and holder_id is null and creator_id=auth.uid())) then raise exception 'FORBIDDEN'; end if;
 if action='revoke_creator' then
  if not um.profile_holder(target) then raise exception 'FORBIDDEN'; end if;
  update um.profiles set creator_access=false,revision=revision+1 where id=target;
  update um.invites set revoked=true where profile_id=target;
 elsif action='publish' then update um.profiles set visibility='public',revision=revision+1 where id=target;
 elsif action='private' then update um.profiles set visibility='private',revision=revision+1 where id=target;
 elsif action='delete' then delete from um.profiles where id=target;
 else raise exception 'INVALID_ACTION'; end if;
end $$;

CREATE FUNCTION um.profile_holder(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select um.session_valid() and exists(select 1 from um.profiles p where p.id=target and p.holder_id=auth.uid())
$$;

CREATE FUNCTION um.project_selected_memory(target uuid, selection jsonb) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 with p as (select id,profile_id from um.preparations where id=target),
 req as (select (x->>'itemId')::uuid item_id,(x->>'revision')::integer item_revision from jsonb_array_elements(selection) x),
 found as (
  select distinct on (e.id) e.id,e.kind,e.revision,um.entry_projection_text(e.kind,v.body) excerpt
  from p join req r on true
  join um.entries e on e.profile_id=p.profile_id and e.id=r.item_id and e.revision=r.item_revision
  join um.entry_versions v on v.profile_id=e.profile_id and v.id=e.id and v.revision=e.revision
  where um.projection_item_allowed_kind(e.kind)
  order by e.id
 )
 select coalesce(jsonb_agg(um.projection_item(id,kind,revision,excerpt) order by id),'[]'::jsonb)
 from found where btrim(excerpt)<>''
$$;

CREATE FUNCTION um.projection_item(id uuid, kind text, revision integer, excerpt text) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select jsonb_build_object('id',id,'kind',kind,'revision',revision,'value',excerpt,'provenance',jsonb_build_object(
  'origin','entry','meaning','declared_not_mastery','confirmedByStudent',true,
  'questionPrompt',um.entry_projection_label(kind),'entryKind',kind,'entryRevision',revision))
$$;

CREATE FUNCTION um.projection_item_allowed_kind(kind text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select kind in ('relato','evento','ficha','marca','ligacao','nota')
$$;

CREATE FUNCTION um.protect_reset_descendants(campaign text, t text, r jsonb, seen text[] DEFAULT '{}'::text[]) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $_$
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
end $_$;

CREATE FUNCTION um.questionnaire_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.questionnaires q where q.id=target and
 (um.profile_admin(q.profile_id) or um.preparation_author(q.preparation_id) or q.published and um.questionnaire_student(q.id)))
$$;

CREATE FUNCTION um.questionnaire_derivation_allowed(item uuid, item_version integer, form uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.questionnaires q join um.preparations p on p.id=q.preparation_id
  join um.preparation_grants g on g.preparation_id=p.id join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
  where q.id=form and g.item_id=item and g.item_revision=item_version and g.active and g.recipient='chatgpt'
   and g.profile_id=q.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
   and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>''
   and (um.preparation_author(p.id) or um.student_memory_access(q.profile_id)))
$$;

CREATE FUNCTION um.questionnaire_student(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
 and exists(select 1 from um.questionnaires q where q.id=target and
 (um.profile_holder(q.profile_id) or q.profile_id=um.study_profile() and um.study_allows(q.id,'questionnaire')))
$$;

CREATE FUNCTION um.record_discourse_evaluation(target uuid, expected integer, report jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid; prep uuid; begin
 select c.preparation_id into prep from um.discourse_responses r join um.courses c on c.id=r.course_id where r.id=target;
 perform um.lock_authoring_memory(prep);
 if not um.discourse_author(target) then raise exception 'DISCOURSE_FORBIDDEN'; end if;
 perform id from um.discourse_responses where id=target and revision=expected and state='submitted' and status in('pending','review_requested') for update;
 if not found then raise exception 'DISCOURSE_CHANGED'; end if;
 insert into um.discourse_evaluations(response_id,response_revision,evaluator_id,report) values(target,expected,auth.uid(),report) returning id into result;
 update um.discourse_responses set status='evaluated',updated_at=now() where id=target;
 return result;
end $$;

CREATE FUNCTION um.record_erasure() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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
end $$;

CREATE FUNCTION um.refresh_preparation_lifecycle(target uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare prep uuid; draft um.course_drafts; published boolean; state text; next_action text;begin
 select preparation_id into prep from um.courses where id=target;
 if prep is null then return;end if;
 select * into draft from um.course_drafts where course_id=target order by (status in ('writing','reviewing')) desc,created_at desc,id desc limit 1;
 select exists(select 1 from um.course_publications where course_id=target and not withdrawn) into published;
 state=case when draft.status in ('writing','reviewing') then draft.status when published then 'published' else 'paused' end;
 next_action=case when draft.status in ('writing','reviewing') then draft.next_step when published then 'Edição disponível no índice do curso.' else 'Preparação pausada. Retome a autoria com as referências autorizadas.' end;
 update um.preparations set status=state,next_step=next_action,revision=revision+1,updated_at=now() where id=prep and (status is distinct from state or next_step is distinct from next_action);
end $$;

CREATE FUNCTION um.replay_erasure_journal(entries jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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
end $$;

CREATE FUNCTION um.request_preparation(target uuid, title text, objective jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid; author uuid;begin
 if not um.entries_allowed(target,false) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(target,true);
 select case when um.study_profile()=target then coalesce(holder_id,creator_id) else auth.uid() end into author from um.profiles where id=target;
 if author is null or objective->>'purpose' not in ('contest','personal_integration') then raise exception 'PREPARATION_SCOPE_MISMATCH';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(target,author,author,objective->>'purpose',title,objective||jsonb_build_object('scopeState','requested'),'Conferir o objetivo e as autorizações antes de preparar perguntas pertinentes no aplicativo.',false) returning id into result;
 return jsonb_build_object('preparationId',result,'profileId',target,'revision',1);
end $$;

CREATE FUNCTION um.request_profile_transfer(target uuid, destination text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare recipient uuid; result uuid; p um.profiles; begin
 select * into p from um.profiles where id=target for update;
 if not found or not um.profile_admin(target) then raise exception 'FORBIDDEN'; end if;
 select id into recipient from auth.users where lower(email)=lower(destination) and email_confirmed_at is not null;
 if recipient is null or recipient=auth.uid() then raise exception 'DESTINATION_UNAVAILABLE'; end if;
 update um.profile_transfers set status='cancelled'
 where profile_id=target and status='pending' and expires_at<=now();
 insert into um.profile_transfers(profile_id,from_id,to_id,profile_revision,profile_label)
 values(target,auth.uid(),recipient,p.revision,coalesce(nullif(left(p.fields->>'name',200),''),'Perfil de estudo')) returning id into result;
 return result;
end $$;

CREATE FUNCTION um.reset_fingerprint(r jsonb, cols jsonb) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select md5(jsonb_object_agg(k,r->k)::text) from jsonb_array_elements_text(cols) k
$$;

CREATE FUNCTION um.reset_profile_for_row(t text, r jsonb) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare result uuid;begin
 if t='profiles' then return (r->>'id')::uuid;end if;
 if r->>'profile_id' is not null then return (r->>'profile_id')::uuid;end if;
 if r->>'course_id' is not null then select profile_id into result from um.courses where id=(r->>'course_id')::uuid;return result;end if;
 if r->>'draft_id' is not null then
  select c.profile_id into result from um.course_drafts d join um.courses c on c.id=d.course_id where d.id=(r->>'draft_id')::uuid;
  return result;
 end if;
 if r->>'questionnaire_id' is not null then select profile_id into result from um.questionnaires where id=(r->>'questionnaire_id')::uuid;return result;end if;
 if r->>'preparation_id' is not null then select profile_id into result from um.preparations where id=(r->>'preparation_id')::uuid;return result;end if;
 if r->>'member_id' is not null then select profile_id into result from um.study_group_members where id=(r->>'member_id')::uuid;return result;end if;
 if r->>'response_id' is not null then select profile_id into result from um.discourse_responses where id=(r->>'response_id')::uuid;return result;end if;
 if r->>'code_id' is not null then select profile_id into result from um.study_codes where id=(r->>'code_id')::uuid;return result;end if;
 return null;
end $$;

CREATE FUNCTION um.reset_row_key(t text, r jsonb) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select jsonb_object_agg(a.attname,r->a.attname) from pg_constraint c
 join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey)
 where c.conrelid=to_regclass(format('um.%I',t)) and c.contype='p'
$$;

CREATE FUNCTION um.restore_operator_active() RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'pg_catalog'
    AS $$
 select current_setting('um.restore_replay',true)='on' and exists(select 1 from pg_roles where rolname=session_user and rolsuper)
$$;

CREATE FUNCTION um.restore_reset_ledger(ledger jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $_$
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
 if jsonb_typeof(ledger->'targets')<>'array' or
  (select count(distinct jsonb_build_array(value->'table',value->'key')) from jsonb_array_elements(ledger->'targets'))<>jsonb_array_length(ledger->'targets') or
  jsonb_array_length(ledger->'targets')<>(select count(*) from um.reset_targets where campaign_id=campaign) then raise exception 'RESET_LEDGER_TARGETS';end if;
 for item in select value from jsonb_array_elements(ledger->'targets') loop
  select * into target from um.reset_targets where campaign_id=campaign and table_name=item->>'table' and row_key=item->'key';
  if not found or item->>'state' not in ('removed','cleared','absent','protected','file_completed') then raise exception 'RESET_LEDGER_TARGETS';end if;
  if item->>'state'='protected' then update um.reset_targets set state='protected',reason='Exception retained from completed original campaign.'
   where campaign_id=campaign and table_name=target.table_name and row_key=target.row_key;end if;
 end loop;
 update um.reset_campaigns set restored_from=ledger->'receipt' where id=campaign;
 outcome=um.run_reset_campaign(campaign,ledger->>'manifestHash',ledger->'releaseEvidence');
 if jsonb_typeof(ledger->'epochs')<>'array' or
  (select count(distinct jsonb_build_array(value->'scope',value->'subject')) from jsonb_array_elements(ledger->'epochs'))<>(select count(*) from um.reset_epochs where campaign_id=campaign) or
  jsonb_array_length(ledger->'epochs')<>(select count(*) from um.reset_epochs where campaign_id=campaign) then raise exception 'RESET_LEDGER_EPOCH';end if;
 for item in select value from jsonb_array_elements(ledger->'epochs') loop
  if item->>'scope' not in ('account','profile') or (item->>'epoch')::bigint<1 or
   not exists(select 1 from um.reset_epochs where campaign_id=campaign and scope=item->>'scope' and subject_id=(item->>'subject')::uuid) then raise exception 'RESET_LEDGER_EPOCH';end if;
  update um.reset_epochs set epoch=greatest(epoch,(item->>'epoch')::bigint)
   where campaign_id=campaign and scope=item->>'scope' and subject_id=(item->>'subject')::uuid;
 end loop;
 return outcome;
end $_$;

CREATE FUNCTION um.revoke_group_invite(target uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 update um.study_group_invites i set revoked=true where i.id=target and exists(select 1 from um.study_group_members m where m.group_id=i.group_id and m.active and m.role='owner' and um.course_student(m.course_id));
 if not found then raise exception 'GROUP_FORBIDDEN';end if;
end $$;

CREATE FUNCTION um.revoke_oauth_grants() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 update um.oauth_grants set revoked_at=now(),session_cipher='' where account_id=old.account_id and client_id=old.client_id and revoked_at is null;
 return old;
end $$;

CREATE FUNCTION um.run_reset_campaign(campaign text, expected_hash text, release_proof jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $_$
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
end $_$;

CREATE FUNCTION um.save_group_position(target uuid, lease uuid, epoch bigint, payload jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare pkg jsonb; block jsonb; completed integer; safe jsonb;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target and active for share;
 select p.package into pkg from um.study_group_members m join um.course_editions e on e.course_id=m.course_id join um.course_publications p on p.course_id=e.course_id and p.revision=e.latest_revision where m.id=target and e.id=(payload->>'editionId')::uuid and not p.withdrawn;
 if pkg is null or pkg->'plan'->>'curriculumVersionId' is distinct from payload->>'curriculumVersionId' then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 select b into block from jsonb_array_elements(pkg->'plan'->'learningBlocks') b where b->>'id'=payload->>'learningBlockId';
 if block is null then raise exception 'GROUP_BLOCK_UNAVAILABLE';end if;
 select count(*)::integer into completed from jsonb_array_elements_text(block->'screenIds') s join um.course_edition_progress p on p.edition_id=(payload->>'editionId')::uuid where coalesce((p.data->'visited'->>(s||':'||(pkg->'screenHashes'->>s)))::boolean,false);
 safe=jsonb_build_object('curriculumVersionId',payload->'curriculumVersionId','learningBlockId',payload->'learningBlockId','editionId',payload->'editionId','sequence',(payload->>'sequence')::bigint,'observedAt',payload->'observedAt','receivedAt',clock_timestamp(),'online',coalesce((payload->>'online')::boolean,false) and (payload->>'observedAt')::timestamptz between clock_timestamp()-interval '60 seconds' and clock_timestamp()+interval '5 seconds','completedScreens',completed,'totalScreens',jsonb_array_length(block->'screenIds'));
 update um.study_group_positions set data=safe,position_epoch=epoch where member_id=target and lease_id=lease and lease_epoch=epoch and (position_epoch<>epoch or data is null or (data->>'sequence')::bigint<(payload->>'sequence')::bigint) and (data is null or (data->>'observedAt')::timestamptz>clock_timestamp()+interval '5 seconds' or (data->>'observedAt')::timestamptz<=(payload->>'observedAt')::timestamptz);
 if not found then raise exception 'GROUP_LEASE_CHANGED';end if;
end $$;

CREATE FUNCTION um.seal_reset_campaign(canonical text, expected_hash text, columns_at_cutoff jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $_$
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
end $_$;

CREATE FUNCTION um.session_valid() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from auth.sessions s
 where s.user_id=auth.uid()
 and s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')::uuid
 and (s.not_after is null or s.not_after>now()))
$$;

CREATE FUNCTION um.source_access(target uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare source um.sources; profile uuid; link record;begin
 select * into source from um.sources where id=target;
 if not found or not um.source_context_valid(target) then return false;end if;
 if source.preparation_id is not null then
  select profile_id into profile from um.preparations where id=source.preparation_id;
  if um.student_memory_access(profile) or um.source_author_context_valid(target) then return true;end if;
  return false;
 end if;
 if um.session_valid() and source.owner_id=auth.uid() then return true;end if;
 if source.metadata->'rights'->>'status' is null or source.metadata->'rights'->>'status'='private-use' then return false;end if;
 for link in select course_id from um.course_sources where source_id=target loop
  if um.course_access(link.course_id) then return true;end if;
 end loop;
 return false;
end $$;

CREATE FUNCTION um.source_author_context_valid(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.sources s join um.preparations p on p.id=s.preparation_id where s.id=target and s.preparation_id is not null and um.preparation_author(s.preparation_id) and um.source_context_valid(s.id)
  and not exists(select 1 from jsonb_array_elements(s.memory_context) m where not exists(
   select 1 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
   where g.preparation_id=s.preparation_id and g.profile_id=p.profile_id and g.item_id=(m->>'id')::uuid and g.item_revision=(m->>'revision')::integer and g.active and g.recipient='chatgpt'
    and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'')))
$$;

CREATE FUNCTION um.source_context_valid(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.sources s left join um.preparations p on p.id=s.preparation_id where s.id=target and not s.withdrawn and
  (s.preparation_id is null or not exists(
   select 1 from jsonb_array_elements(s.memory_context) m where not exists(
    select 1 from um.entries e join um.entry_versions v on v.profile_id=e.profile_id and v.id=e.id and v.revision=e.revision
    where e.profile_id=p.profile_id and e.id=(m->>'id')::uuid and e.revision=(m->>'revision')::integer
     and um.projection_item_allowed_kind(e.kind) and btrim(um.entry_projection_text(e.kind,v.body))<>''))))
$$;

CREATE FUNCTION um.source_mutation_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.sources s where s.id=target and not s.withdrawn and
  (s.preparation_id is null and s.owner_id=auth.uid() and um.session_valid() or s.preparation_id is not null and
   (um.source_author_context_valid(s.id) or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
    and exists(select 1 from um.preparations p where p.id=s.preparation_id and um.profile_holder(p.profile_id)))))
$$;

CREATE FUNCTION um.source_revision_dependents() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if new.metadata->'rights' is distinct from old.metadata->'rights' then
  update um.files set offline_allowed=coalesce((new.metadata->'rights'->>'offlineAllowed')::boolean,false) where source_id=new.id;
 end if;
 return null;
end $$;

CREATE FUNCTION um.student_memory_access(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select current_setting('request.jwt.claims',true)::jsonb->>'um_channel'='app' and um.profile_holder(target)
$$;

CREATE FUNCTION um.study_allows(target uuid, kind text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select exists(select 1 from um.study_sessions s join um.study_codes c on c.id=s.code_id
 where c.profile_id=um.study_profile() and s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid
 and case when kind='course' then target=any(c.course_ids) when kind='questionnaire' then target=any(c.questionnaire_ids) else false end)
$$;

CREATE FUNCTION um.study_profile() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
 select c.profile_id from um.study_sessions s join um.study_codes c on c.id=s.code_id
 where s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid
 and s.token_hash=nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_hash'
 and s.expires_at>now() and c.expires_at>now() and not c.revoked
$$;

CREATE FUNCTION um.track_edition_publication() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 update um.course_editions set latest_revision=greatest(coalesce(latest_revision,0),new.revision) where id=new.edition_id and course_id=new.course_id;
 return new;
end $$;

CREATE FUNCTION um.transfer_memory_authority() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
begin
 if new.holder_id is distinct from old.holder_id and new.holder_id is not null and (old.holder_id is not null or exists(select 1 from um.entries where profile_id=old.id) or exists(select 1 from um.preparations where profile_id=old.id)) then
  perform set_config('um.projection_internal','on',true);
  update um.preparation_grants set active=false,revoked_at=coalesce(revoked_at,now()),author_id=new.holder_id where profile_id=new.id and active;
  update um.preparation_grants set author_id=new.holder_id where profile_id=new.id;
  update um.preparations set author_id=new.holder_id,author_allowed=false,discourse_allowed=false,study_evidence_allowed=false,revision=revision+1 where profile_id=new.id;
  update um.courses set author_id=new.holder_id where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
  perform set_config('um.projection_internal','off',true);
 end if;
 return new;
end $$;

CREATE FUNCTION um.validate_reset_target() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $_$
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
end $_$;

CREATE FUNCTION um.withdraw_course_drafts_internal(owner_profile uuid, affected uuid[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare affected_editions uuid[]; begin
 if affected is null or coalesce(array_length(affected,1),0)=0 then return; end if;
 select coalesce(array_agg(distinct d.edition_id),'{}'::uuid[]) into affected_editions from um.course_drafts d where d.id=any(affected);
 update um.course_publications p set withdrawn=true,package='{"withdrawn":true}'::jsonb,prompts='{}'::jsonb
  where p.inspection_id in(select i.id from um.course_inspections i where i.draft_id=any(affected));
 update um.course_attempts a set snapshot='{}'::jsonb
  where a.profile_id=owner_profile and exists(select 1 from um.course_publications p where p.course_id=a.course_id and p.revision=a.publication_revision and p.withdrawn);
 if coalesce(array_length(affected_editions,1),0)>0 then
  update um.course_edition_progress set data=data-'bookmarks'-'responses'-'review',revision=revision+1 where edition_id=any(affected_editions);
  update um.course_editions set title='Edição '||ordinal,scope_description='' where id=any(affected_editions);
  update um.discourse_responses set body='',activity='{}'::jsonb,review_reason=null,status='withdrawn',revision=revision+1 where edition_id=any(affected_editions);
  delete from um.discourse_evaluations where response_id in(select id from um.discourse_responses where edition_id=any(affected_editions));
 end if;
 delete from um.course_items where draft_id=any(affected);
 update um.course_inspections set report='{"withdrawn":true}'::jsonb where draft_id=any(affected);
 update um.course_drafts set status='abandoned',plan=null,prompts='{}'::jsonb,inputs='{}'::jsonb,revision=revision+1,next_step='Referência retirada. Prepare uma revisão sem os dados revogados.' where id=any(affected);
 update um.courses set title='Curso com referência retirada' where id in(select course_id from um.course_drafts where id=any(affected));
end $$;

CREATE FUNCTION um.withdraw_discourse(target uuid, expected integer) RETURNS TABLE(profile_id uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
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

CREATE FUNCTION um.withdraw_memory_derivatives(target uuid, preparation uuid DEFAULT NULL::uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare owner_profile uuid; matches integer; begin
 if preparation is not null then
  select profile_id into owner_profile from um.preparations where id=preparation;
 else
  select count(distinct profile_id)::integer into matches from um.entries where id=target;
  if matches>1 then raise exception 'MEMORY_SCOPE_REQUIRED'; end if;
  if matches=1 then select profile_id into owner_profile from um.entries where id=target limit 1; end if;
  if owner_profile is null then
   select count(distinct profile_id)::integer into matches from um.preparation_grants where item_id=target;
   if matches<>1 then raise exception 'MEMORY_SCOPE_REQUIRED'; end if;
   select profile_id into owner_profile from um.preparation_grants where item_id=target limit 1;
  end if;
 end if;
 if owner_profile is null or not um.entries_allowed(owner_profile,false) then raise exception 'MEMORY_FORBIDDEN'; end if;
 perform um.withdraw_memory_derivatives_internal(owner_profile,target,preparation);
end $$;

CREATE FUNCTION um.withdraw_memory_derivatives_internal(target_profile uuid, target uuid, preparation uuid DEFAULT NULL::uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare previous_setting text; owner_profile uuid; affected_preps uuid[]; affected_sources uuid[]; affected uuid[]; forms uuid[]; begin
 previous_setting:=coalesce(current_setting('um.projection_internal',true),'');
 perform set_config('um.projection_internal','on',true);
 if target_profile is null then perform set_config('um.projection_internal',previous_setting,true); return; end if;
 owner_profile:=target_profile;
 select coalesce(array_agg(distinct g.preparation_id),'{}'::uuid[]) into affected_preps
  from um.preparation_grants g where g.profile_id=owner_profile and g.item_id=target and (preparation is null or g.preparation_id=preparation);
 if preparation is not null and not preparation=any(affected_preps) and exists(select 1 from um.preparations where id=preparation and profile_id=owner_profile) then
  affected_preps:=array_append(affected_preps,preparation);
 end if;
 perform 1 from um.profiles where id=owner_profile for update;
 update um.preparation_grants set active=false,revoked_at=coalesce(revoked_at,now()) where profile_id=owner_profile and item_id=target and (preparation is null or preparation_id=preparation) and active;
 select coalesce(array_agg(distinct s.id),'{}'::uuid[]) into affected_sources from um.sources s join um.preparations p on p.id=s.preparation_id
  where p.profile_id=owner_profile and not s.withdrawn and (preparation is null or s.preparation_id=preparation)
   and exists(select 1 from jsonb_array_elements(s.memory_context) m where m->>'id'=target::text);
 if coalesce(array_length(affected_sources,1),0)>0 then
  update um.sources set withdrawn=true,metadata='{"withdrawn":true}'::jsonb where id=any(affected_sources);
  delete from um.source_pages where source_id=any(affected_sources);
  update um.source_revisions set metadata='{"withdrawn":true}'::jsonb,change_reason=null where source_id=any(affected_sources);
  delete from um.files where source_id=any(affected_sources);
 end if;
 select coalesce(array_agg(distinct x.id),'{}'::uuid[]) into affected from (
  select m.draft_id id from um.memory_derivations m join um.course_drafts d on d.id=m.draft_id join um.courses c on c.id=d.course_id
   where m.item_id=target and c.profile_id=owner_profile and (preparation is null or c.preparation_id=preparation)
  union
  select d.id from um.course_drafts d join um.courses c on c.id=d.course_id where c.profile_id=owner_profile
   and coalesce(array_length(affected_sources,1),0)>0
   and exists(select 1 from jsonb_object_keys(coalesce(d.inputs->'sourceRevisions','{}'::jsonb)) k where k::uuid=any(affected_sources))
 ) x;
 perform um.withdraw_course_drafts_internal(owner_profile,affected);
 select coalesce(array_agg(distinct q.id),'{}'::uuid[]) into forms from um.questionnaire_projection_derivations m join um.questionnaires q on q.id=m.questionnaire_id
  where m.item_id=target and q.profile_id=owner_profile and (preparation is null or q.preparation_id=preparation);
 if coalesce(array_length(forms,1),0)>0 then
  update um.questionnaires set published=false,definition='{"withdrawn":true}'::jsonb,revision=revision+1 where id=any(forms);
  update um.questionnaire_versions set definition='{"withdrawn":true}'::jsonb where questionnaire_id=any(forms);
  update um.questionnaire_answers set answers='{}'::jsonb where questionnaire_id=any(forms);
  delete from um.questionnaire_drafts where questionnaire_id=any(forms);
 end if;
 if coalesce(array_length(affected_preps,1),0)>0 then
  update um.memory_plans set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_history set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_records set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_record_history set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
 end if;
 update um.profiles set memory_epoch=memory_epoch+1 where id=owner_profile;
 perform set_config('um.projection_internal',previous_setting,true);
end $$;

CREATE FUNCTION um.withdraw_study_evidence_derivatives() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
declare affected uuid[];begin
 if old.study_evidence_allowed and not new.study_evidence_allowed then
  perform id from um.profiles where id=new.profile_id for update;
  select coalesce(array_agg(d.id),'{}'::uuid[]) into affected from um.course_drafts d join um.courses c on c.id=d.course_id where c.preparation_id=new.id and d.inputs->'studyEvidence'='true'::jsonb;
  perform um.withdraw_course_drafts_internal(new.profile_id,affected);
  update um.profiles set memory_epoch=memory_epoch+1 where id=new.profile_id;
 end if;
 return new;
end $$;

CREATE TABLE um.client_grants (
    account_id uuid NOT NULL,
    client_id uuid NOT NULL,
    permission text NOT NULL,
    CONSTRAINT client_grants_permission_check CHECK ((permission = ANY (ARRAY['read'::text, 'write'::text])))
);

CREATE TABLE um.course_attempts (
    id uuid NOT NULL,
    course_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    publication_revision integer NOT NULL,
    screen_id uuid NOT NULL,
    knowledge_id uuid NOT NULL,
    activity_id uuid NOT NULL,
    activity_revision integer NOT NULL,
    option_id text,
    correct boolean NOT NULL,
    review boolean NOT NULL,
    snapshot jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    edition_id uuid NOT NULL,
    option_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    support text DEFAULT 'legacy_unknown'::text NOT NULL,
    CONSTRAINT course_attempts_option_ids_check CHECK ((jsonb_typeof(option_ids) = 'array'::text)),
    CONSTRAINT course_attempts_support_check CHECK ((support = ANY (ARRAY['legacy_unknown'::text, 'independent'::text, 'feedback_exposed'::text, 'explanation_available'::text])))
);

CREATE TABLE um.course_discourse_settings (
    course_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    reflection_enabled boolean DEFAULT false NOT NULL,
    evaluation_enabled boolean DEFAULT false NOT NULL
);

CREATE TABLE um.course_drafts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    base_revision integer NOT NULL,
    plan jsonb,
    prompts jsonb NOT NULL,
    inputs jsonb NOT NULL,
    next_step text NOT NULL,
    status text DEFAULT 'writing'::text NOT NULL,
    completed_revision integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    edition_id uuid NOT NULL,
    change_kind text DEFAULT 'conceptual'::text NOT NULL,
    change_reason text DEFAULT ''::text NOT NULL,
    CONSTRAINT course_drafts_change_kind_check CHECK ((change_kind = ANY (ARRAY['new_edition'::text, 'editorial'::text, 'conceptual'::text]))),
    CONSTRAINT course_drafts_status_check CHECK ((status = ANY (ARRAY['writing'::text, 'reviewing'::text, 'published'::text, 'abandoned'::text])))
);

CREATE TABLE um.course_edition_progress (
    edition_id uuid NOT NULL,
    course_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT course_edition_progress_revision_check CHECK ((revision > 0))
);

CREATE TABLE um.course_editions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    ordinal integer NOT NULL,
    title text NOT NULL,
    scope text DEFAULT 'complete'::text NOT NULL,
    scope_description text DEFAULT ''::text NOT NULL,
    latest_revision integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT course_editions_ordinal_check CHECK ((ordinal > 0)),
    CONSTRAINT course_editions_scope_check CHECK ((scope = ANY (ARRAY['complete'::text, 'focused'::text]))),
    CONSTRAINT course_editions_title_check CHECK (((length(title) >= 1) AND (length(title) <= 500)))
);

CREATE TABLE um.course_inspections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    draft_id uuid NOT NULL,
    revision integer NOT NULL,
    content_hash text NOT NULL,
    report jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE um.course_items (
    draft_id uuid NOT NULL,
    id uuid NOT NULL,
    body jsonb NOT NULL,
    hash text NOT NULL
);

CREATE TABLE um.course_prompt_templates (
    kind text NOT NULL,
    revision integer NOT NULL,
    body text NOT NULL,
    sha256 text NOT NULL,
    CONSTRAINT course_prompt_templates_kind_check CHECK ((kind = ANY (ARRAY['pedagogical'::text, 'editorial'::text]))),
    CONSTRAINT course_prompt_templates_revision_check CHECK ((revision > 0)),
    CONSTRAINT prompt_template_identity CHECK ((sha256 = encode(sha256(convert_to(body, 'UTF8'::name)), 'hex'::text)))
);

CREATE TABLE um.course_prompts (
    account_id uuid NOT NULL,
    kind text NOT NULL,
    revision integer NOT NULL,
    body text NOT NULL,
    CONSTRAINT course_prompts_kind_check CHECK ((kind = ANY (ARRAY['pedagogical'::text, 'editorial'::text])))
);

CREATE TABLE um.course_publications (
    course_id uuid NOT NULL,
    revision integer NOT NULL,
    package jsonb NOT NULL,
    prompts jsonb NOT NULL,
    inspection_id uuid NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    edition_id uuid NOT NULL,
    change_kind text DEFAULT 'conceptual'::text NOT NULL,
    withdrawn boolean DEFAULT false NOT NULL,
    CONSTRAINT course_publications_change_kind_check CHECK ((change_kind = ANY (ARRAY['new_edition'::text, 'editorial'::text, 'conceptual'::text])))
);

CREATE TABLE um.course_reads (
    draft_id uuid NOT NULL,
    item_id uuid NOT NULL,
    hash text NOT NULL,
    reader_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    revision integer DEFAULT 0 NOT NULL
);

CREATE TABLE um.course_sources (
    course_id uuid NOT NULL,
    source_id uuid NOT NULL
);

CREATE TABLE um.courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    author_id uuid NOT NULL,
    title text NOT NULL,
    metadata jsonb NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    active_revision integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    preparation_id uuid
);

CREATE TABLE um.curriculum_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identity_hash text NOT NULL,
    definition_hash text NOT NULL,
    objective jsonb NOT NULL,
    sources jsonb NOT NULL,
    blocks jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT curriculum_versions_definition_hash_check CHECK ((definition_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT curriculum_versions_identity_hash_check CHECK ((identity_hash ~ '^[a-f0-9]{64}$'::text))
);

CREATE TABLE um.discourse_evaluations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    response_id uuid NOT NULL,
    response_revision integer NOT NULL,
    evaluator_id uuid NOT NULL,
    report jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE um.discourse_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    edition_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    publication_revision integer NOT NULL,
    screen_id uuid NOT NULL,
    activity_id uuid NOT NULL,
    activity jsonb NOT NULL,
    rubric_hash text NOT NULL,
    body text NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    state text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    review_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT discourse_responses_state_check CHECK ((state = ANY (ARRAY['draft'::text, 'submitted'::text]))),
    CONSTRAINT discourse_responses_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'evaluated'::text, 'review_requested'::text, 'withdrawn'::text])))
);

CREATE TABLE um.entries (
    profile_id uuid NOT NULL,
    id uuid NOT NULL,
    kind text NOT NULL,
    revision integer NOT NULL,
    body jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT entries_body_check CHECK ((jsonb_typeof(body) = 'object'::text)),
    CONSTRAINT entries_kind_check CHECK ((kind = ANY (ARRAY['relato'::text, 'evento'::text, 'ficha'::text, 'marca'::text, 'ligacao'::text, 'nota'::text, 'rascunho'::text]))),
    CONSTRAINT entries_revision_check CHECK ((revision > 0))
);

CREATE TABLE um.entry_grants (
    profile_id uuid NOT NULL,
    account_id uuid NOT NULL,
    client_id uuid NOT NULL,
    permission text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    source_id uuid,
    source_revision integer,
    CONSTRAINT entry_grants_check CHECK (((source_id IS NULL) = (source_revision IS NULL))),
    CONSTRAINT entry_grants_permission_check CHECK ((permission = ANY (ARRAY['read'::text, 'write'::text])))
);

CREATE TABLE um.entry_links (
    profile_id uuid NOT NULL,
    source_id uuid NOT NULL,
    target_id uuid NOT NULL,
    role text NOT NULL,
    CONSTRAINT entry_links_check CHECK ((source_id <> target_id))
);

CREATE TABLE um.entry_previews (
    profile_id uuid NOT NULL,
    account_id uuid NOT NULL,
    client_id uuid,
    session_id uuid NOT NULL,
    seal text NOT NULL,
    plan jsonb NOT NULL,
    epoch bigint NOT NULL,
    approved boolean DEFAULT false NOT NULL,
    expires_at timestamp with time zone NOT NULL
);

CREATE TABLE um.entry_versions (
    profile_id uuid NOT NULL,
    id uuid NOT NULL,
    kind text NOT NULL,
    revision integer NOT NULL,
    body jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    author_id uuid DEFAULT auth.uid(),
    operation_id uuid
);

CREATE TABLE um.erasure_journal (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recorded_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    scope text NOT NULL,
    profile_id uuid,
    subject_id uuid NOT NULL,
    through_revision integer,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT erasure_journal_scope_check CHECK ((scope = ANY (ARRAY['profile'::text, 'memory'::text, 'grant'::text, 'preparation'::text, 'file'::text])))
);

CREATE TABLE um.file_deletions (
    path text NOT NULL,
    requested_by uuid NOT NULL,
    owner_id uuid NOT NULL,
    profile_id uuid,
    sha256 text NOT NULL,
    requested_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    reason text DEFAULT 'deleted'::text NOT NULL,
    CONSTRAINT file_deletions_reason_check CHECK ((reason = ANY (ARRAY['deleted'::text, 'abandoned_upload'::text])))
);

CREATE TABLE um.files (
    path text NOT NULL,
    owner_id uuid NOT NULL,
    source_id uuid,
    profile_id uuid,
    sha256 text NOT NULL,
    bytes bigint NOT NULL,
    media_type text NOT NULL,
    offline_allowed boolean NOT NULL,
    state text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT files_state_check CHECK ((state = ANY (ARRAY['prepared'::text, 'published'::text])))
);

CREATE TABLE um.invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked boolean DEFAULT false NOT NULL,
    used_by uuid,
    created_by uuid NOT NULL
);

CREATE TABLE um.joint_revision_participants (
    plan_id uuid NOT NULL,
    member_id uuid NOT NULL,
    preparation_id uuid NOT NULL,
    draft_id uuid
);

CREATE TABLE um.joint_revision_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    author_id uuid NOT NULL,
    curriculum_version_id uuid NOT NULL,
    knowledge_ids uuid[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE um.memory_derivations (
    item_id uuid NOT NULL,
    item_revision integer NOT NULL,
    draft_id uuid NOT NULL
);

CREATE TABLE um.memory_plan_history (
    preparation_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    revision integer NOT NULL,
    body jsonb NOT NULL,
    context jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT memory_plan_history_revision_check CHECK ((revision > 0))
);

CREATE TABLE um.memory_plan_record_history (
    preparation_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    kind text NOT NULL,
    id uuid NOT NULL,
    revision integer NOT NULL,
    plan_revision integer NOT NULL,
    body jsonb NOT NULL,
    context jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT memory_plan_record_history_kind_check CHECK ((kind = ANY (ARRAY['target'::text, 'association'::text])))
);

CREATE TABLE um.memory_plan_records (
    preparation_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    kind text NOT NULL,
    id uuid NOT NULL,
    revision integer NOT NULL,
    plan_revision integer NOT NULL,
    body jsonb NOT NULL,
    context jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT memory_plan_records_context_check CHECK ((jsonb_typeof(context) = 'array'::text)),
    CONSTRAINT memory_plan_records_kind_check CHECK ((kind = ANY (ARRAY['target'::text, 'association'::text]))),
    CONSTRAINT memory_plan_records_revision_check CHECK ((revision > 0))
);

CREATE TABLE um.memory_plans (
    preparation_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    body jsonb NOT NULL,
    context jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT memory_plans_context_check CHECK ((jsonb_typeof(context) = 'array'::text)),
    CONSTRAINT memory_plans_revision_check CHECK ((revision > 0))
);

CREATE TABLE um.oauth_clients (
    id uuid NOT NULL,
    name text NOT NULL,
    redirect_uris jsonb NOT NULL,
    auth_method text NOT NULL,
    secret_hash text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT oauth_clients_auth_method_check CHECK ((auth_method = ANY (ARRAY['none'::text, 'client_secret_post'::text, 'client_secret_basic'::text])))
);

CREATE TABLE um.oauth_grants (
    id uuid NOT NULL,
    client_id uuid NOT NULL,
    account_id uuid NOT NULL,
    session_id uuid NOT NULL,
    permission text NOT NULL,
    resource text NOT NULL,
    session_cipher text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT oauth_grants_permission_check CHECK ((permission = ANY (ARRAY['read'::text, 'write'::text])))
);

CREATE TABLE um.oauth_requests (
    id_hash text NOT NULL,
    client_id uuid NOT NULL,
    request jsonb NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone
);

CREATE TABLE um.oauth_tokens (
    hash text NOT NULL,
    grant_id uuid NOT NULL,
    kind text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    binding jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT oauth_tokens_kind_check CHECK ((kind = ANY (ARRAY['code'::text, 'access'::text, 'refresh'::text])))
);

CREATE TABLE um.operations (
    account_id uuid NOT NULL,
    id uuid NOT NULL,
    task text NOT NULL,
    intent text NOT NULL,
    result jsonb NOT NULL,
    committed_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE um.preparation_grants (
    preparation_id uuid NOT NULL,
    item_id uuid NOT NULL,
    item_revision integer NOT NULL,
    profile_id uuid NOT NULL,
    author_id uuid NOT NULL,
    purpose text NOT NULL,
    recipient text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    excerpt text NOT NULL,
    CONSTRAINT preparation_grants_excerpt_check CHECK (((length(excerpt) >= 1) AND (length(excerpt) <= 500) AND (btrim(excerpt) <> ''::text))),
    CONSTRAINT preparation_grants_item_revision_check CHECK ((item_revision > 0)),
    CONSTRAINT preparation_grants_purpose_check CHECK ((purpose = ANY (ARRAY['contest'::text, 'personal_integration'::text]))),
    CONSTRAINT preparation_grants_recipient_check CHECK ((recipient = 'chatgpt'::text))
);

CREATE TABLE um.preparations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    creator_id uuid NOT NULL,
    author_id uuid NOT NULL,
    purpose text NOT NULL,
    title text NOT NULL,
    objective jsonb NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'questions'::text NOT NULL,
    next_step text NOT NULL,
    author_allowed boolean DEFAULT false NOT NULL,
    course_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    discourse_allowed boolean DEFAULT false NOT NULL,
    study_evidence_allowed boolean DEFAULT false NOT NULL,
    memory_planning_required boolean DEFAULT true NOT NULL,
    CONSTRAINT preparations_purpose_check CHECK ((purpose = ANY (ARRAY['contest'::text, 'personal_integration'::text]))),
    CONSTRAINT preparations_status_check CHECK ((status = ANY (ARRAY['questions'::text, 'ready'::text, 'writing'::text, 'reviewing'::text, 'published'::text, 'paused'::text]))),
    CONSTRAINT preparations_title_check CHECK (((length(title) >= 1) AND (length(title) <= 500)))
);

CREATE TABLE um.profile_transfers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    from_id uuid NOT NULL,
    to_id uuid NOT NULL,
    profile_revision integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL,
    profile_label text DEFAULT 'Perfil de estudo'::text NOT NULL,
    CONSTRAINT profile_transfers_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'cancelled'::text])))
);

CREATE TABLE um.profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    creator_id uuid NOT NULL,
    holder_id uuid,
    creator_access boolean DEFAULT true NOT NULL,
    visibility text DEFAULT 'private'::text NOT NULL,
    fields jsonb DEFAULT '{}'::jsonb NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    field_evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    memory_epoch bigint DEFAULT 0 NOT NULL,
    CONSTRAINT profiles_field_evidence_check CHECK ((jsonb_typeof(field_evidence) = 'object'::text)),
    CONSTRAINT profiles_fields_check CHECK ((jsonb_typeof(fields) = 'object'::text)),
    CONSTRAINT profiles_revision_check CHECK ((revision > 0)),
    CONSTRAINT profiles_visibility_check CHECK ((visibility = ANY (ARRAY['private'::text, 'public'::text])))
);

CREATE TABLE um.questionnaire_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    questionnaire_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    form_revision integer NOT NULL,
    origin text NOT NULL,
    respondent_id uuid NOT NULL,
    answers jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT questionnaire_answers_origin_check CHECK ((origin = ANY (ARRAY['holder_chat'::text, 'administrator_report'::text, 'account_app'::text, 'study_session'::text])))
);

CREATE TABLE um.questionnaire_drafts (
    questionnaire_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    form_revision integer NOT NULL,
    answers jsonb NOT NULL
);

CREATE TABLE um.questionnaire_projection_derivations (
    item_id uuid NOT NULL,
    item_revision integer NOT NULL,
    questionnaire_id uuid NOT NULL,
    questionnaire_revision integer NOT NULL,
    CONSTRAINT questionnaire_projection_derivatio_questionnaire_revision_check CHECK ((questionnaire_revision > 0)),
    CONSTRAINT questionnaire_projection_derivations_item_revision_check CHECK ((item_revision > 0))
);

CREATE TABLE um.questionnaire_versions (
    questionnaire_id uuid NOT NULL,
    revision integer NOT NULL,
    definition jsonb NOT NULL
);

CREATE TABLE um.questionnaires (
    id uuid NOT NULL,
    profile_id uuid NOT NULL,
    course_id uuid,
    revision integer NOT NULL,
    definition jsonb NOT NULL,
    published boolean DEFAULT false NOT NULL,
    preparation_id uuid
);

CREATE TABLE um.reset_campaigns (
    id text NOT NULL,
    owner_id uuid NOT NULL,
    cutoff timestamp with time zone NOT NULL,
    manifest_hash text NOT NULL,
    canonical_payload text NOT NULL,
    original_columns jsonb NOT NULL,
    state text DEFAULT 'sealed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    release_evidence jsonb,
    receipt jsonb,
    restored_from jsonb,
    CONSTRAINT reset_campaigns_manifest_hash_check CHECK ((manifest_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT reset_campaigns_state_check CHECK ((state = ANY (ARRAY['sealed'::text, 'running'::text, 'awaiting_files'::text, 'completed'::text])))
);

CREATE TABLE um.reset_epochs (
    scope text NOT NULL,
    subject_id uuid NOT NULL,
    epoch bigint DEFAULT 0 NOT NULL,
    campaign_id text,
    CONSTRAINT reset_epochs_scope_check CHECK ((scope = ANY (ARRAY['account'::text, 'profile'::text])))
);

CREATE TABLE um.reset_targets (
    campaign_id text NOT NULL,
    table_name text NOT NULL,
    row_key jsonb NOT NULL,
    expected_hash text NOT NULL,
    action text NOT NULL,
    state text DEFAULT 'pending'::text NOT NULL,
    reason text,
    CONSTRAINT reset_targets_state_check CHECK ((state = ANY (ARRAY['pending'::text, 'touched'::text, 'removed'::text, 'cleared'::text, 'absent'::text, 'protected'::text, 'file_pending'::text, 'file_completed'::text])))
);

CREATE TABLE um.schema_migrations (
    name text NOT NULL,
    sha256 text NOT NULL
);

CREATE TABLE um.source_block_index (
    source_id uuid NOT NULL,
    revision integer NOT NULL,
    block_id text NOT NULL,
    "position" integer NOT NULL,
    page_number integer NOT NULL,
    locator text,
    CONSTRAINT source_block_index_position_check CHECK (("position" >= 0))
);

CREATE TABLE um.source_pages (
    source_id uuid NOT NULL,
    revision integer NOT NULL,
    page_number integer NOT NULL,
    first_position integer NOT NULL,
    block_count integer NOT NULL,
    file_path text NOT NULL,
    CONSTRAINT source_pages_block_count_check CHECK (((block_count >= 1) AND (block_count <= 100))),
    CONSTRAINT source_pages_first_position_check CHECK ((first_position >= 0)),
    CONSTRAINT source_pages_page_number_check CHECK ((page_number >= 0))
);

CREATE TABLE um.source_revisions (
    source_id uuid NOT NULL,
    revision integer NOT NULL,
    body_file text NOT NULL,
    sha256 text NOT NULL,
    metadata jsonb NOT NULL,
    change_reason text
);

CREATE TABLE um.sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    sha256 text NOT NULL,
    metadata jsonb NOT NULL,
    body_file text NOT NULL,
    original_file text,
    preparation_id uuid,
    memory_context jsonb DEFAULT '[]'::jsonb NOT NULL,
    withdrawn boolean DEFAULT false NOT NULL,
    CONSTRAINT personal_source_context CHECK ((((preparation_id IS NULL) AND (memory_context = '[]'::jsonb)) OR ((preparation_id IS NOT NULL) AND (jsonb_array_length(memory_context) > 0)))),
    CONSTRAINT sources_memory_context_check CHECK ((jsonb_typeof(memory_context) = 'array'::text))
);

CREATE TABLE um.study_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    token_hash text NOT NULL,
    course_ids uuid[] NOT NULL,
    questionnaire_ids uuid[] NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked boolean DEFAULT false NOT NULL,
    revision integer DEFAULT 1 NOT NULL
);

CREATE TABLE um.study_exchange_limits (
    bucket bigint NOT NULL,
    attempts integer NOT NULL,
    code_id uuid DEFAULT '00000000-0000-0000-0000-000000000000'::uuid NOT NULL
);

CREATE TABLE um.study_exchange_source_limits (
    bucket bigint NOT NULL,
    source_hash text NOT NULL,
    attempts integer NOT NULL,
    CONSTRAINT study_exchange_source_limits_attempts_check CHECK (((attempts >= 1) AND (attempts <= 61))),
    CONSTRAINT study_exchange_source_limits_source_hash_check CHECK ((source_hash ~ '^[a-f0-9]{64}$'::text))
);

CREATE TABLE um.study_group_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked boolean DEFAULT false NOT NULL
);

CREATE TABLE um.study_group_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    course_id uuid NOT NULL,
    display_name text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    joint_preparation_id uuid,
    revision integer DEFAULT 1 NOT NULL,
    CONSTRAINT study_group_members_display_name_check CHECK (((length(display_name) >= 1) AND (length(display_name) <= 100))),
    CONSTRAINT study_group_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'member'::text])))
);

CREATE TABLE um.study_group_positions (
    member_id uuid NOT NULL,
    lease_id uuid,
    lease_epoch bigint DEFAULT 0 NOT NULL,
    position_epoch bigint DEFAULT 0 NOT NULL,
    data jsonb
);

CREATE TABLE um.study_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    curriculum_version_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT study_groups_title_check CHECK (((length(title) >= 1) AND (length(title) <= 300)))
);

CREATE TABLE um.study_operations (
    identity_id uuid NOT NULL,
    profile_id uuid NOT NULL,
    id uuid NOT NULL,
    task text NOT NULL,
    intent text NOT NULL,
    result jsonb NOT NULL,
    committed_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE um.study_sessions (
    id uuid NOT NULL,
    code_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL
);

ALTER TABLE ONLY um.client_grants
    ADD CONSTRAINT client_grants_pkey PRIMARY KEY (account_id, client_id);

ALTER TABLE ONLY um.course_attempts
    ADD CONSTRAINT course_attempts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.course_discourse_settings
    ADD CONSTRAINT course_discourse_settings_pkey PRIMARY KEY (course_id);

ALTER TABLE ONLY um.course_drafts
    ADD CONSTRAINT course_drafts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.course_edition_progress
    ADD CONSTRAINT course_edition_progress_pkey PRIMARY KEY (edition_id);

ALTER TABLE ONLY um.course_editions
    ADD CONSTRAINT course_editions_course_id_id_key UNIQUE (course_id, id);

ALTER TABLE ONLY um.course_editions
    ADD CONSTRAINT course_editions_course_id_ordinal_key UNIQUE (course_id, ordinal);

ALTER TABLE ONLY um.course_editions
    ADD CONSTRAINT course_editions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.course_inspections
    ADD CONSTRAINT course_inspections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.course_items
    ADD CONSTRAINT course_items_pkey PRIMARY KEY (draft_id, id);

ALTER TABLE ONLY um.course_prompt_templates
    ADD CONSTRAINT course_prompt_templates_pkey PRIMARY KEY (kind, revision);

ALTER TABLE ONLY um.course_prompts
    ADD CONSTRAINT course_prompts_pkey PRIMARY KEY (account_id, kind, revision);

ALTER TABLE ONLY um.course_publications
    ADD CONSTRAINT course_publications_pkey PRIMARY KEY (course_id, revision);

ALTER TABLE ONLY um.course_reads
    ADD CONSTRAINT course_reads_pkey PRIMARY KEY (draft_id, item_id, hash, reader_id, revision);

ALTER TABLE ONLY um.course_sources
    ADD CONSTRAINT course_sources_pkey PRIMARY KEY (course_id, source_id);

ALTER TABLE ONLY um.courses
    ADD CONSTRAINT courses_id_profile_id_key UNIQUE (id, profile_id);

ALTER TABLE ONLY um.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.curriculum_versions
    ADD CONSTRAINT curriculum_versions_identity_hash_key UNIQUE (identity_hash);

ALTER TABLE ONLY um.curriculum_versions
    ADD CONSTRAINT curriculum_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.discourse_evaluations
    ADD CONSTRAINT discourse_evaluations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_edition_id_screen_id_activity_id_key UNIQUE (edition_id, screen_id, activity_id);

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.entries
    ADD CONSTRAINT entries_pkey PRIMARY KEY (profile_id, id);

ALTER TABLE ONLY um.entry_grants
    ADD CONSTRAINT entry_grants_pkey PRIMARY KEY (profile_id, account_id, client_id);

ALTER TABLE ONLY um.entry_links
    ADD CONSTRAINT entry_links_pkey PRIMARY KEY (profile_id, source_id, target_id, role);

ALTER TABLE ONLY um.entry_previews
    ADD CONSTRAINT entry_previews_pkey PRIMARY KEY (seal);

ALTER TABLE ONLY um.entry_versions
    ADD CONSTRAINT entry_versions_pkey PRIMARY KEY (profile_id, id, revision);

ALTER TABLE ONLY um.erasure_journal
    ADD CONSTRAINT erasure_journal_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.file_deletions
    ADD CONSTRAINT file_deletions_pkey PRIMARY KEY (path);

ALTER TABLE um.files
    ADD CONSTRAINT files_owner_path CHECK (((split_part(path, '/'::text, 1) = (owner_id)::text) AND (path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}$'::text))) NOT VALID;

ALTER TABLE ONLY um.files
    ADD CONSTRAINT files_pkey PRIMARY KEY (path);

ALTER TABLE ONLY um.invites
    ADD CONSTRAINT invites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.invites
    ADD CONSTRAINT invites_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY um.joint_revision_participants
    ADD CONSTRAINT joint_revision_participants_pkey PRIMARY KEY (plan_id, member_id);

ALTER TABLE ONLY um.joint_revision_plans
    ADD CONSTRAINT joint_revision_plans_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.memory_derivations
    ADD CONSTRAINT memory_derivations_pkey PRIMARY KEY (item_id, draft_id);

ALTER TABLE ONLY um.memory_plan_history
    ADD CONSTRAINT memory_plan_history_pkey PRIMARY KEY (preparation_id, revision);

ALTER TABLE ONLY um.memory_plan_record_history
    ADD CONSTRAINT memory_plan_record_history_pkey PRIMARY KEY (preparation_id, kind, id, revision);

ALTER TABLE ONLY um.memory_plan_records
    ADD CONSTRAINT memory_plan_records_pkey PRIMARY KEY (preparation_id, kind, id);

ALTER TABLE ONLY um.memory_plans
    ADD CONSTRAINT memory_plans_pkey PRIMARY KEY (preparation_id);

ALTER TABLE ONLY um.oauth_clients
    ADD CONSTRAINT oauth_clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.oauth_grants
    ADD CONSTRAINT oauth_grants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.oauth_requests
    ADD CONSTRAINT oauth_requests_pkey PRIMARY KEY (id_hash);

ALTER TABLE ONLY um.oauth_tokens
    ADD CONSTRAINT oauth_tokens_pkey PRIMARY KEY (hash);

ALTER TABLE ONLY um.operations
    ADD CONSTRAINT operations_pkey PRIMARY KEY (account_id, id);

ALTER TABLE ONLY um.preparation_grants
    ADD CONSTRAINT preparation_grants_pkey PRIMARY KEY (preparation_id, item_id);

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_profile_id_id_key UNIQUE (profile_id, id);

ALTER TABLE ONLY um.profile_transfers
    ADD CONSTRAINT profile_transfers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.questionnaire_answers
    ADD CONSTRAINT questionnaire_answers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.questionnaire_drafts
    ADD CONSTRAINT questionnaire_drafts_pkey PRIMARY KEY (questionnaire_id);

ALTER TABLE ONLY um.questionnaire_projection_derivations
    ADD CONSTRAINT questionnaire_projection_derivations_pkey PRIMARY KEY (item_id, questionnaire_id, questionnaire_revision);

ALTER TABLE ONLY um.questionnaire_versions
    ADD CONSTRAINT questionnaire_versions_pkey PRIMARY KEY (questionnaire_id, revision);

ALTER TABLE ONLY um.questionnaires
    ADD CONSTRAINT questionnaires_id_profile_id_key UNIQUE (id, profile_id);

ALTER TABLE ONLY um.questionnaires
    ADD CONSTRAINT questionnaires_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.reset_campaigns
    ADD CONSTRAINT reset_campaigns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.reset_epochs
    ADD CONSTRAINT reset_epochs_pkey PRIMARY KEY (scope, subject_id);

ALTER TABLE ONLY um.reset_targets
    ADD CONSTRAINT reset_targets_pkey PRIMARY KEY (campaign_id, table_name, row_key);

ALTER TABLE ONLY um.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (name);

ALTER TABLE ONLY um.source_block_index
    ADD CONSTRAINT source_block_index_pkey PRIMARY KEY (source_id, revision, block_id);

ALTER TABLE ONLY um.source_block_index
    ADD CONSTRAINT source_block_index_source_id_revision_position_key UNIQUE (source_id, revision, "position");

ALTER TABLE ONLY um.source_pages
    ADD CONSTRAINT source_pages_pkey PRIMARY KEY (source_id, revision, page_number);

ALTER TABLE ONLY um.source_revisions
    ADD CONSTRAINT source_revisions_pkey PRIMARY KEY (source_id, revision);

ALTER TABLE ONLY um.sources
    ADD CONSTRAINT sources_owner_id_sha256_key UNIQUE (owner_id, sha256);

ALTER TABLE ONLY um.sources
    ADD CONSTRAINT sources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_codes
    ADD CONSTRAINT study_codes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_codes
    ADD CONSTRAINT study_codes_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY um.study_exchange_limits
    ADD CONSTRAINT study_exchange_limits_pkey PRIMARY KEY (bucket, code_id);

ALTER TABLE ONLY um.study_exchange_source_limits
    ADD CONSTRAINT study_exchange_source_limits_pkey PRIMARY KEY (bucket, source_hash);

ALTER TABLE ONLY um.study_group_invites
    ADD CONSTRAINT study_group_invites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_group_invites
    ADD CONSTRAINT study_group_invites_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_group_id_profile_id_key UNIQUE (group_id, profile_id);

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_group_positions
    ADD CONSTRAINT study_group_positions_pkey PRIMARY KEY (member_id);

ALTER TABLE ONLY um.study_groups
    ADD CONSTRAINT study_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_operations
    ADD CONSTRAINT study_operations_pkey PRIMARY KEY (identity_id, id);

ALTER TABLE ONLY um.study_sessions
    ADD CONSTRAINT study_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY um.study_sessions
    ADD CONSTRAINT study_sessions_token_hash_key UNIQUE (token_hash);

CREATE INDEX course_attempt_edition_idx ON um.course_attempts USING btree (edition_id, created_at);

CREATE INDEX course_attempt_history_idx ON um.course_attempts USING btree (profile_id, course_id, created_at);

CREATE INDEX course_edition_progress_course_idx ON um.course_edition_progress USING btree (course_id);

CREATE UNIQUE INDEX course_identity ON um.courses USING btree (profile_id, COALESCE((metadata ->> 'purpose'::text), 'contest'::text), ((metadata ->> 'contest'::text)), ((metadata ->> 'role'::text)), ((metadata ->> 'discipline'::text)));

CREATE UNIQUE INDEX course_open_draft ON um.course_drafts USING btree (course_id) WHERE (status = ANY (ARRAY['writing'::text, 'reviewing'::text]));

CREATE INDEX course_profile_idx ON um.courses USING btree (profile_id);

CREATE INDEX course_publication_edition_idx ON um.course_publications USING btree (edition_id, revision);

CREATE INDEX course_source_idx ON um.course_sources USING btree (source_id);

CREATE INDEX course_sources_by_source ON um.course_sources USING btree (source_id, course_id);

CREATE INDEX discourse_evaluations_response_idx ON um.discourse_evaluations USING btree (response_id, created_at);

CREATE INDEX discourse_responses_course_idx ON um.discourse_responses USING btree (course_id, updated_at);

CREATE INDEX entries_kind ON um.entries USING btree (profile_id, kind, id);

CREATE UNIQUE INDEX entries_self ON um.entries USING btree (profile_id) WHERE ((kind = 'ficha'::text) AND ((body ->> 'eu'::text) = 'true'::text));

CREATE INDEX entries_text ON um.entries USING gin (to_tsvector('simple'::regconfig, body));

CREATE INDEX entries_title ON um.entries USING btree (profile_id, lower(COALESCE((body ->> 'nome'::text), (body ->> 'titulo'::text))));

CREATE INDEX entry_batches ON um.entry_versions USING btree (profile_id, author_id, operation_id);

CREATE INDEX entry_previews_owner ON um.entry_previews USING btree (profile_id, account_id, expires_at);

CREATE INDEX entry_reverse ON um.entry_links USING btree (profile_id, target_id, role, source_id);

CREATE INDEX erasure_journal_recorded ON um.erasure_journal USING btree (recorded_at, id);

CREATE INDEX file_deletions_pending ON um.file_deletions USING btree (requested_by, requested_at) WHERE (completed_at IS NULL);

CREATE INDEX files_owner_idx ON um.files USING btree (owner_id);

CREATE INDEX joint_revision_participants_preparation_idx ON um.joint_revision_participants USING btree (preparation_id);

CREATE INDEX joint_revision_plans_group_idx ON um.joint_revision_plans USING btree (group_id);

CREATE INDEX memory_derivations_draft_idx ON um.memory_derivations USING btree (draft_id);

CREATE INDEX memory_plan_history_profile_id_idx ON um.memory_plan_history USING btree (profile_id);

CREATE INDEX memory_plan_record_history_profile_id_idx ON um.memory_plan_record_history USING btree (profile_id);

CREATE INDEX memory_plan_records_profile_id_idx ON um.memory_plan_records USING btree (profile_id);

CREATE INDEX memory_plans_profile_id_idx ON um.memory_plans USING btree (profile_id);

CREATE INDEX oauth_grants_client_account_idx ON um.oauth_grants USING btree (client_id, account_id);

CREATE INDEX oauth_tokens_grant_idx ON um.oauth_tokens USING btree (grant_id);

CREATE UNIQUE INDEX one_profile_transfer ON um.profile_transfers USING btree (profile_id) WHERE (status = 'pending'::text);

CREATE INDEX personal_sources_by_preparation ON um.sources USING btree (preparation_id) WHERE (preparation_id IS NOT NULL);

CREATE INDEX preparation_grants_item_idx ON um.preparation_grants USING btree (item_id, preparation_id);

CREATE INDEX preparation_grants_profile_idx ON um.preparation_grants USING btree (profile_id);

CREATE INDEX preparation_grants_profile_item_idx ON um.preparation_grants USING btree (profile_id, item_id);

CREATE INDEX preparations_profile_idx ON um.preparations USING btree (profile_id);

CREATE INDEX questionnaire_profile_idx ON um.questionnaires USING btree (profile_id);

CREATE INDEX questionnaire_projection_derivation_idx ON um.questionnaire_projection_derivations USING btree (questionnaire_id);

CREATE INDEX study_group_invites_group_idx ON um.study_group_invites USING btree (group_id);

CREATE INDEX study_group_members_course_idx ON um.study_group_members USING btree (course_id);

CREATE INDEX study_group_members_preparation_idx ON um.study_group_members USING btree (joint_preparation_id);

CREATE INDEX study_group_members_profile_idx ON um.study_group_members USING btree (profile_id);

CREATE INDEX study_sessions_code_idx ON um.study_sessions USING btree (code_id);

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.client_grants FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_attempts FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_discourse_settings FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_drafts FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_edition_progress FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_editions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_inspections FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_items FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_prompt_templates FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_prompts FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_publications FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_reads FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_sources FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.courses FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.curriculum_versions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.discourse_evaluations FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.discourse_responses FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entries FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_grants FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_links FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_previews FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_versions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.files FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.invites FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.joint_revision_participants FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.joint_revision_plans FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.memory_derivations FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_clients FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_grants FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_requests FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_tokens FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.preparation_grants FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.preparations FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.profile_transfers FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.profiles FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_answers FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_drafts FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_projection_derivations FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_versions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaires FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_block_index FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_pages FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_revisions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.sources FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_codes FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_exchange_limits FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_exchange_source_limits FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_invites FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_members FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_positions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_groups FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_operations FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aaa_reset_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_sessions FOR EACH ROW EXECUTE FUNCTION um.guard_reset_mutation();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_attempts FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_discourse_settings FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_drafts FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_edition_progress FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_editions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_inspections FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_items FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_prompt_templates FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_prompts FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_publications FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_reads FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.course_sources FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.courses FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.curriculum_versions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.discourse_evaluations FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.discourse_responses FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entries FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_grants FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_links FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_previews FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.entry_versions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.files FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.invites FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.joint_revision_participants FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.joint_revision_plans FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.memory_derivations FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_grants FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_requests FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.oauth_tokens FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.preparation_grants FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.preparations FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.profile_transfers FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.profiles FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_answers FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_drafts FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_projection_derivations FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaire_versions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.questionnaires FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_block_index FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_pages FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.source_revisions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.sources FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_codes FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_exchange_limits FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_exchange_source_limits FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_invites FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_members FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_group_positions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_groups FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER aab_data_epoch_guard BEFORE INSERT OR DELETE OR UPDATE ON um.study_sessions FOR EACH ROW EXECUTE FUNCTION um.guard_data_epoch();

CREATE TRIGGER confirm_file_absence BEFORE UPDATE ON um.file_deletions FOR EACH ROW EXECUTE FUNCTION um.confirm_file_absence();

CREATE TRIGGER course_preparation_lifecycle AFTER INSERT OR DELETE OR UPDATE OF status, next_step ON um.course_drafts FOR EACH ROW EXECUTE FUNCTION um.course_preparation_lifecycle();

CREATE TRIGGER default_attempt_edition BEFORE INSERT ON um.course_attempts FOR EACH ROW EXECUTE FUNCTION um.default_course_edition();

CREATE TRIGGER default_draft_edition BEFORE INSERT ON um.course_drafts FOR EACH ROW EXECUTE FUNCTION um.default_course_edition();

CREATE TRIGGER default_publication_edition BEFORE INSERT ON um.course_publications FOR EACH ROW EXECUTE FUNCTION um.default_course_edition();

CREATE TRIGGER enqueue_file_deletion BEFORE DELETE ON um.files FOR EACH ROW EXECUTE FUNCTION um.enqueue_file_deletion();

CREATE TRIGGER entry_authority AFTER UPDATE OF holder_id ON um.profiles FOR EACH ROW EXECUTE FUNCTION um.entry_authority_change();

CREATE TRIGGER entry_projection_invalidation AFTER DELETE OR UPDATE OF revision ON um.entries FOR EACH ROW EXECUTE FUNCTION um.entry_projection_invalidation();

CREATE TRIGGER entry_version_projection_invalidation AFTER DELETE OR UPDATE OF body ON um.entry_versions FOR EACH ROW EXECUTE FUNCTION um.entry_version_projection_invalidation();

CREATE TRIGGER guard_course_preparation BEFORE INSERT OR UPDATE ON um.courses FOR EACH ROW EXECUTE FUNCTION um.guard_course_preparation();

CREATE TRIGGER guard_file_registration BEFORE INSERT ON um.files FOR EACH ROW EXECUTE FUNCTION um.guard_file_registration();

CREATE TRIGGER guard_joint_participant BEFORE INSERT OR UPDATE ON um.joint_revision_participants FOR EACH ROW EXECUTE FUNCTION um.guard_joint_participant();

CREATE TRIGGER guard_personal_course_source BEFORE INSERT OR UPDATE ON um.course_sources FOR EACH ROW EXECUTE FUNCTION um.guard_personal_source_link();

CREATE TRIGGER guard_personal_source BEFORE INSERT OR UPDATE ON um.sources FOR EACH ROW EXECUTE FUNCTION um.guard_personal_source();

CREATE TRIGGER guard_preparation BEFORE UPDATE ON um.preparations FOR EACH ROW EXECUTE FUNCTION um.guard_preparation();

CREATE TRIGGER initialize_course_edition AFTER INSERT ON um.courses FOR EACH ROW EXECUTE FUNCTION um.initialize_course_edition();

CREATE TRIGGER preparation_grant_withdrawal AFTER DELETE OR UPDATE ON um.preparation_grants FOR EACH ROW EXECUTE FUNCTION um.preparation_grant_withdrawal();

CREATE TRIGGER questionnaire_answers_guard BEFORE INSERT ON um.questionnaire_answers FOR EACH ROW EXECUTE FUNCTION um.guard_questionnaire_response();

CREATE TRIGGER questionnaire_drafts_guard BEFORE INSERT OR UPDATE ON um.questionnaire_drafts FOR EACH ROW EXECUTE FUNCTION um.guard_questionnaire_response();

CREATE TRIGGER record_entry_erasure AFTER DELETE ON um.entries FOR EACH ROW EXECUTE FUNCTION um.record_erasure();

CREATE TRIGGER record_file_erasure BEFORE DELETE ON um.files FOR EACH ROW EXECUTE FUNCTION um.record_erasure();

CREATE TRIGGER record_preparation_erasure BEFORE UPDATE OF author_allowed, discourse_allowed, study_evidence_allowed ON um.preparations FOR EACH ROW EXECUTE FUNCTION um.record_erasure();

CREATE TRIGGER record_profile_erasure BEFORE DELETE ON um.profiles FOR EACH ROW EXECUTE FUNCTION um.record_erasure();

CREATE TRIGGER record_projection_erasure AFTER DELETE OR UPDATE ON um.preparation_grants FOR EACH ROW EXECUTE FUNCTION um.record_erasure();

CREATE TRIGGER revoke_oauth_grants AFTER DELETE ON um.client_grants FOR EACH ROW EXECUTE FUNCTION um.revoke_oauth_grants();

CREATE TRIGGER source_revision_dependents AFTER UPDATE OF revision ON um.sources FOR EACH ROW EXECUTE FUNCTION um.source_revision_dependents();

CREATE TRIGGER track_edition_publication AFTER INSERT ON um.course_publications FOR EACH ROW EXECUTE FUNCTION um.track_edition_publication();

CREATE TRIGGER transfer_memory_authority BEFORE UPDATE OF holder_id ON um.profiles FOR EACH ROW EXECUTE FUNCTION um.transfer_memory_authority();

CREATE TRIGGER validate_reset_target BEFORE INSERT ON um.reset_targets FOR EACH ROW EXECUTE FUNCTION um.validate_reset_target();

CREATE TRIGGER withdraw_study_evidence_derivatives AFTER UPDATE OF study_evidence_allowed ON um.preparations FOR EACH ROW EXECUTE FUNCTION um.withdraw_study_evidence_derivatives();

ALTER TABLE ONLY um.client_grants
    ADD CONSTRAINT client_grants_account_id_fkey FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.client_grants
    ADD CONSTRAINT client_grants_client_id_fkey FOREIGN KEY (client_id) REFERENCES um.oauth_clients(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_attempts
    ADD CONSTRAINT course_attempts_course_id_edition_id_fkey FOREIGN KEY (course_id, edition_id) REFERENCES um.course_editions(course_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_attempts
    ADD CONSTRAINT course_attempts_course_id_profile_id_fkey FOREIGN KEY (course_id, profile_id) REFERENCES um.courses(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_discourse_settings
    ADD CONSTRAINT course_discourse_settings_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_drafts
    ADD CONSTRAINT course_drafts_course_id_edition_id_fkey FOREIGN KEY (course_id, edition_id) REFERENCES um.course_editions(course_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_drafts
    ADD CONSTRAINT course_drafts_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_edition_progress
    ADD CONSTRAINT course_edition_progress_course_id_edition_id_fkey FOREIGN KEY (course_id, edition_id) REFERENCES um.course_editions(course_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_edition_progress
    ADD CONSTRAINT course_edition_progress_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_edition_progress
    ADD CONSTRAINT course_edition_progress_edition_id_fkey FOREIGN KEY (edition_id) REFERENCES um.course_editions(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_edition_progress
    ADD CONSTRAINT course_edition_progress_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_editions
    ADD CONSTRAINT course_editions_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_inspections
    ADD CONSTRAINT course_inspections_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES um.course_drafts(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_items
    ADD CONSTRAINT course_items_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES um.course_drafts(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_prompts
    ADD CONSTRAINT course_prompts_account_id_fkey FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_publications
    ADD CONSTRAINT course_publications_course_id_edition_id_fkey FOREIGN KEY (course_id, edition_id) REFERENCES um.course_editions(course_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_publications
    ADD CONSTRAINT course_publications_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_publications
    ADD CONSTRAINT course_publications_inspection_id_fkey FOREIGN KEY (inspection_id) REFERENCES um.course_inspections(id);

ALTER TABLE ONLY um.course_reads
    ADD CONSTRAINT course_reads_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES um.course_drafts(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_reads
    ADD CONSTRAINT course_reads_reader_id_fkey FOREIGN KEY (reader_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.course_sources
    ADD CONSTRAINT course_sources_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.course_sources
    ADD CONSTRAINT course_sources_source_id_fkey FOREIGN KEY (source_id) REFERENCES um.sources(id);

ALTER TABLE ONLY um.courses
    ADD CONSTRAINT courses_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.courses
    ADD CONSTRAINT courses_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.preparations(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.courses
    ADD CONSTRAINT courses_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.curriculum_versions
    ADD CONSTRAINT curriculum_versions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.discourse_evaluations
    ADD CONSTRAINT discourse_evaluations_evaluator_id_fkey FOREIGN KEY (evaluator_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.discourse_evaluations
    ADD CONSTRAINT discourse_evaluations_response_id_fkey FOREIGN KEY (response_id) REFERENCES um.discourse_responses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_course_id_edition_id_fkey FOREIGN KEY (course_id, edition_id) REFERENCES um.course_editions(course_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_course_id_profile_id_fkey FOREIGN KEY (course_id, profile_id) REFERENCES um.courses(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.discourse_responses
    ADD CONSTRAINT discourse_responses_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entries
    ADD CONSTRAINT entries_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_grants
    ADD CONSTRAINT entry_grants_account_id_client_id_fkey FOREIGN KEY (account_id, client_id) REFERENCES um.client_grants(account_id, client_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_grants
    ADD CONSTRAINT entry_grants_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_grants
    ADD CONSTRAINT entry_grants_profile_id_source_id_source_revision_fkey FOREIGN KEY (profile_id, source_id, source_revision) REFERENCES um.entry_versions(profile_id, id, revision) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_links
    ADD CONSTRAINT entry_links_profile_id_source_id_fkey FOREIGN KEY (profile_id, source_id) REFERENCES um.entries(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_links
    ADD CONSTRAINT entry_links_profile_id_target_id_fkey FOREIGN KEY (profile_id, target_id) REFERENCES um.entries(profile_id, id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE ONLY um.entry_previews
    ADD CONSTRAINT entry_previews_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.entry_versions
    ADD CONSTRAINT entry_versions_profile_id_id_fkey FOREIGN KEY (profile_id, id) REFERENCES um.entries(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.files
    ADD CONSTRAINT files_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.files
    ADD CONSTRAINT files_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.files
    ADD CONSTRAINT files_source_id_fkey FOREIGN KEY (source_id) REFERENCES um.sources(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.invites
    ADD CONSTRAINT invites_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE ONLY um.invites
    ADD CONSTRAINT invites_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.invites
    ADD CONSTRAINT invites_used_by_fkey FOREIGN KEY (used_by) REFERENCES auth.users(id);

ALTER TABLE ONLY um.joint_revision_participants
    ADD CONSTRAINT joint_revision_participants_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES um.course_drafts(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.joint_revision_participants
    ADD CONSTRAINT joint_revision_participants_member_id_fkey FOREIGN KEY (member_id) REFERENCES um.study_group_members(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.joint_revision_participants
    ADD CONSTRAINT joint_revision_participants_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES um.joint_revision_plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.joint_revision_participants
    ADD CONSTRAINT joint_revision_participants_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.preparations(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.joint_revision_plans
    ADD CONSTRAINT joint_revision_plans_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.joint_revision_plans
    ADD CONSTRAINT joint_revision_plans_curriculum_version_id_fkey FOREIGN KEY (curriculum_version_id) REFERENCES um.curriculum_versions(id);

ALTER TABLE ONLY um.joint_revision_plans
    ADD CONSTRAINT joint_revision_plans_group_id_fkey FOREIGN KEY (group_id) REFERENCES um.study_groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_derivations
    ADD CONSTRAINT memory_derivations_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES um.course_drafts(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_history
    ADD CONSTRAINT memory_plan_history_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.memory_plans(preparation_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_history
    ADD CONSTRAINT memory_plan_history_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_history
    ADD CONSTRAINT memory_plan_history_profile_id_preparation_id_fkey FOREIGN KEY (profile_id, preparation_id) REFERENCES um.preparations(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_record_history
    ADD CONSTRAINT memory_plan_record_history_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.memory_plans(preparation_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_record_history
    ADD CONSTRAINT memory_plan_record_history_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_record_history
    ADD CONSTRAINT memory_plan_record_history_profile_id_preparation_id_fkey FOREIGN KEY (profile_id, preparation_id) REFERENCES um.preparations(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_records
    ADD CONSTRAINT memory_plan_records_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.memory_plans(preparation_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_records
    ADD CONSTRAINT memory_plan_records_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plan_records
    ADD CONSTRAINT memory_plan_records_profile_id_preparation_id_fkey FOREIGN KEY (profile_id, preparation_id) REFERENCES um.preparations(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plans
    ADD CONSTRAINT memory_plans_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.preparations(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plans
    ADD CONSTRAINT memory_plans_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.memory_plans
    ADD CONSTRAINT memory_plans_profile_id_preparation_id_fkey FOREIGN KEY (profile_id, preparation_id) REFERENCES um.preparations(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.oauth_grants
    ADD CONSTRAINT oauth_grants_account_id_fkey FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.oauth_grants
    ADD CONSTRAINT oauth_grants_client_id_fkey FOREIGN KEY (client_id) REFERENCES um.oauth_clients(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.oauth_requests
    ADD CONSTRAINT oauth_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES um.oauth_clients(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.oauth_tokens
    ADD CONSTRAINT oauth_tokens_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES um.oauth_grants(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.operations
    ADD CONSTRAINT operations_account_id_fkey FOREIGN KEY (account_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.preparation_grants
    ADD CONSTRAINT preparation_grants_profile_id_preparation_id_fkey FOREIGN KEY (profile_id, preparation_id) REFERENCES um.preparations(profile_id, id) ON DELETE CASCADE;

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_course_id_fkey FOREIGN KEY (course_id) REFERENCES um.courses(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.preparations
    ADD CONSTRAINT preparations_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.profile_transfers
    ADD CONSTRAINT profile_transfers_from_id_fkey FOREIGN KEY (from_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.profile_transfers
    ADD CONSTRAINT profile_transfers_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.profile_transfers
    ADD CONSTRAINT profile_transfers_to_id_fkey FOREIGN KEY (to_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.profiles
    ADD CONSTRAINT profiles_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.profiles
    ADD CONSTRAINT profiles_holder_id_fkey FOREIGN KEY (holder_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.questionnaire_answers
    ADD CONSTRAINT questionnaire_answers_questionnaire_id_form_revision_fkey FOREIGN KEY (questionnaire_id, form_revision) REFERENCES um.questionnaire_versions(questionnaire_id, revision);

ALTER TABLE ONLY um.questionnaire_answers
    ADD CONSTRAINT questionnaire_answers_questionnaire_id_profile_id_fkey FOREIGN KEY (questionnaire_id, profile_id) REFERENCES um.questionnaires(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.questionnaire_drafts
    ADD CONSTRAINT questionnaire_drafts_questionnaire_id_profile_id_fkey FOREIGN KEY (questionnaire_id, profile_id) REFERENCES um.questionnaires(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.questionnaire_projection_derivations
    ADD CONSTRAINT questionnaire_projection_derivations_questionnaire_id_fkey FOREIGN KEY (questionnaire_id) REFERENCES um.questionnaires(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.questionnaire_versions
    ADD CONSTRAINT questionnaire_versions_questionnaire_id_fkey FOREIGN KEY (questionnaire_id) REFERENCES um.questionnaires(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.questionnaires
    ADD CONSTRAINT questionnaires_course_id_profile_id_fkey FOREIGN KEY (course_id, profile_id) REFERENCES um.courses(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.questionnaires
    ADD CONSTRAINT questionnaires_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.preparations(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.questionnaires
    ADD CONSTRAINT questionnaires_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.reset_epochs
    ADD CONSTRAINT reset_epochs_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES um.reset_campaigns(id);

ALTER TABLE ONLY um.reset_targets
    ADD CONSTRAINT reset_targets_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES um.reset_campaigns(id);

ALTER TABLE ONLY um.source_block_index
    ADD CONSTRAINT source_block_index_source_id_revision_page_number_fkey FOREIGN KEY (source_id, revision, page_number) REFERENCES um.source_pages(source_id, revision, page_number) ON DELETE CASCADE;

ALTER TABLE ONLY um.source_pages
    ADD CONSTRAINT source_pages_file_path_fkey FOREIGN KEY (file_path) REFERENCES um.files(path) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE ONLY um.source_pages
    ADD CONSTRAINT source_pages_source_id_revision_fkey FOREIGN KEY (source_id, revision) REFERENCES um.source_revisions(source_id, revision) ON DELETE CASCADE;

ALTER TABLE ONLY um.source_revisions
    ADD CONSTRAINT source_revisions_source_id_fkey FOREIGN KEY (source_id) REFERENCES um.sources(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.sources
    ADD CONSTRAINT sources_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id);

ALTER TABLE ONLY um.sources
    ADD CONSTRAINT sources_preparation_id_fkey FOREIGN KEY (preparation_id) REFERENCES um.preparations(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_codes
    ADD CONSTRAINT study_codes_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_group_invites
    ADD CONSTRAINT study_group_invites_group_id_fkey FOREIGN KEY (group_id) REFERENCES um.study_groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_course_id_profile_id_fkey FOREIGN KEY (course_id, profile_id) REFERENCES um.courses(id, profile_id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES um.study_groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_joint_preparation_id_fkey FOREIGN KEY (joint_preparation_id) REFERENCES um.preparations(id) ON DELETE SET NULL;

ALTER TABLE ONLY um.study_group_members
    ADD CONSTRAINT study_group_members_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_group_positions
    ADD CONSTRAINT study_group_positions_member_id_fkey FOREIGN KEY (member_id) REFERENCES um.study_group_members(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_groups
    ADD CONSTRAINT study_groups_curriculum_version_id_fkey FOREIGN KEY (curriculum_version_id) REFERENCES um.curriculum_versions(id);

ALTER TABLE ONLY um.study_operations
    ADD CONSTRAINT study_operations_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES um.profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY um.study_sessions
    ADD CONSTRAINT study_sessions_code_id_fkey FOREIGN KEY (code_id) REFERENCES um.study_codes(id) ON DELETE CASCADE;

ALTER TABLE um.client_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.course_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_attempts_read ON um.course_attempts FOR SELECT TO authenticated USING (um.course_evidence_access(course_id));

CREATE POLICY course_attempts_student ON um.course_attempts TO authenticated USING (um.course_student(course_id)) WITH CHECK (um.course_student(course_id));

ALTER TABLE um.course_discourse_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.course_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_drafts_admin ON um.course_drafts TO authenticated USING (um.course_admin(course_id)) WITH CHECK (um.course_admin(course_id));

ALTER TABLE um.course_edition_progress ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.course_editions ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_editions_insert ON um.course_editions FOR INSERT TO authenticated WITH CHECK (um.course_admin(course_id));

CREATE POLICY course_editions_read ON um.course_editions FOR SELECT TO authenticated USING (um.course_access(course_id));

CREATE POLICY course_editions_update ON um.course_editions FOR UPDATE TO authenticated USING (um.course_admin(course_id)) WITH CHECK (um.course_admin(course_id));

ALTER TABLE um.course_inspections ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_inspections_admin ON um.course_inspections TO authenticated USING ((EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_inspections.draft_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_inspections.draft_id))));

ALTER TABLE um.course_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_items_admin ON um.course_items TO authenticated USING ((EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_items.draft_id)))) WITH CHECK ((EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_items.draft_id))));

ALTER TABLE um.course_prompt_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.course_prompts ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_prompts_owner ON um.course_prompts TO authenticated USING (((account_id = auth.uid()) AND um.session_valid())) WITH CHECK (((account_id = auth.uid()) AND um.session_valid()));

ALTER TABLE um.course_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_publications_insert ON um.course_publications FOR INSERT TO authenticated WITH CHECK (um.course_admin(course_id));

CREATE POLICY course_publications_read ON um.course_publications FOR SELECT TO authenticated USING (um.course_access(course_id));

ALTER TABLE um.course_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_reads_admin ON um.course_reads TO authenticated USING (((reader_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_reads.draft_id))))) WITH CHECK (((reader_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE (d.id = course_reads.draft_id)))));

CREATE POLICY course_source_files_read ON um.files FOR SELECT TO authenticated USING (((source_id IS NOT NULL) AND um.source_access(source_id) AND (state = 'published'::text)));

CREATE POLICY course_source_read ON um.sources FOR SELECT TO authenticated USING (um.source_access(id));

CREATE POLICY course_source_revision_read ON um.source_revisions FOR SELECT TO authenticated USING (um.source_access(source_id));

ALTER TABLE um.course_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY course_sources_read ON um.course_sources FOR SELECT TO authenticated USING (um.course_access(course_id));

CREATE POLICY course_sources_write ON um.course_sources TO authenticated USING (um.course_admin(course_id)) WITH CHECK ((um.course_admin(course_id) AND um.source_access(source_id)));

ALTER TABLE um.courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY courses_read ON um.courses FOR SELECT TO authenticated USING (um.course_access(id));

CREATE POLICY courses_write ON um.courses TO authenticated USING ((um.preparation_author(preparation_id) OR ((COALESCE(((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'um_channel'::text), ''::text) = 'app'::text) AND um.profile_admin(profile_id)))) WITH CHECK (((um.preparation_author(preparation_id) AND (EXISTS ( SELECT 1
   FROM um.preparations p
  WHERE ((p.id = courses.preparation_id) AND (p.profile_id = courses.profile_id))))) OR ((COALESCE(((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'um_channel'::text), ''::text) = 'app'::text) AND um.profile_admin(profile_id))));

CREATE POLICY curriculum_insert ON um.curriculum_versions FOR INSERT TO authenticated WITH CHECK ((um.session_valid() AND (created_by = auth.uid())));

CREATE POLICY curriculum_read ON um.curriculum_versions FOR SELECT TO authenticated USING (um.session_valid());

ALTER TABLE um.curriculum_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY discourse_evaluation_read ON um.discourse_evaluations FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM um.discourse_responses r
  WHERE ((r.id = discourse_evaluations.response_id) AND (um.course_student(r.course_id) OR um.discourse_author(r.id))))));

CREATE POLICY discourse_evaluation_write ON um.discourse_evaluations FOR INSERT TO authenticated WITH CHECK (((evaluator_id = auth.uid()) AND um.discourse_author(response_id)));

ALTER TABLE um.discourse_evaluations ENABLE ROW LEVEL SECURITY;

CREATE POLICY discourse_response_author_read ON um.discourse_responses FOR SELECT TO authenticated USING (um.discourse_author(id));

CREATE POLICY discourse_response_student ON um.discourse_responses TO authenticated USING (um.course_student(course_id)) WITH CHECK (um.course_student(course_id));

ALTER TABLE um.discourse_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY discourse_settings_student ON um.course_discourse_settings TO authenticated USING (um.course_student(course_id)) WITH CHECK (um.course_student(course_id));

CREATE POLICY edition_progress_read ON um.course_edition_progress FOR SELECT TO authenticated USING (um.course_evidence_access(course_id));

CREATE POLICY edition_progress_student ON um.course_edition_progress TO authenticated USING (um.course_student(course_id)) WITH CHECK ((um.course_student(course_id) AND (EXISTS ( SELECT 1
   FROM um.courses c
  WHERE ((c.id = course_edition_progress.course_id) AND (c.profile_id = course_edition_progress.profile_id))))));

ALTER TABLE um.entries ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.entry_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY entry_grants_owner ON um.entry_grants TO authenticated USING (((account_id = auth.uid()) AND um.profile_holder(profile_id) AND ((((current_setting('request.jwt.claims'::text, true))::jsonb ->> 'um_channel'::text) = 'app'::text) OR (client_id = (((current_setting('request.jwt.claims'::text, true))::jsonb ->> 'client_id'::text))::uuid)))) WITH CHECK (((account_id = auth.uid()) AND um.profile_holder(profile_id) AND (((current_setting('request.jwt.claims'::text, true))::jsonb ->> 'um_channel'::text) = 'app'::text)));

ALTER TABLE um.entry_links ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.entry_previews ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.entry_versions ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.erasure_journal ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.file_deletions ENABLE ROW LEVEL SECURITY;

CREATE POLICY file_deletions_complete ON um.file_deletions FOR UPDATE TO authenticated USING ((um.session_valid() AND (requested_by = auth.uid()))) WITH CHECK ((requested_by = auth.uid()));

CREATE POLICY file_deletions_read ON um.file_deletions FOR SELECT TO authenticated USING ((um.session_valid() AND (requested_by = auth.uid())));

CREATE POLICY file_source_rights ON um.files AS RESTRICTIVE FOR SELECT TO authenticated USING (((source_id IS NULL) OR (owner_id = auth.uid()) OR (EXISTS ( SELECT
   FROM um.sources s
  WHERE ((s.id = files.source_id) AND um.source_access(s.id) AND ((s.original_file IS DISTINCT FROM files.path) OR files.offline_allowed))))));

ALTER TABLE um.files ENABLE ROW LEVEL SECURITY;

CREATE POLICY files_personal_insert ON um.files AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (((owner_id = auth.uid()) AND um.session_valid() AND ((source_id IS NULL) OR ((profile_id IS NULL) AND um.source_mutation_access(source_id)))));

CREATE POLICY files_read ON um.files FOR SELECT TO authenticated USING ((um.session_valid() AND (((owner_id = auth.uid()) AND ((profile_id IS NULL) OR um.profile_access(profile_id)) AND ((source_id IS NULL) OR um.source_access(source_id))) OR ((state = 'published'::text) AND (profile_id IS NOT NULL) AND um.profile_holder(profile_id)) OR ((state = 'published'::text) AND (source_id IS NOT NULL) AND um.source_access(source_id)))));

CREATE POLICY files_source_delete ON um.files AS RESTRICTIVE FOR DELETE TO authenticated USING (((source_id IS NULL) OR um.source_mutation_access(source_id)));

CREATE POLICY files_source_insert ON um.files AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (((source_id IS NULL) OR um.source_mutation_access(source_id)));

CREATE POLICY files_source_update ON um.files AS RESTRICTIVE FOR UPDATE TO authenticated USING (((source_id IS NULL) OR um.source_mutation_access(source_id))) WITH CHECK (((source_id IS NULL) OR um.source_mutation_access(source_id)));

CREATE POLICY files_write ON um.files TO authenticated USING (((owner_id = auth.uid()) AND um.session_valid() AND ((profile_id IS NULL) OR um.profile_access(profile_id)) AND ((source_id IS NULL) OR um.source_mutation_access(source_id)))) WITH CHECK (((owner_id = auth.uid()) AND um.session_valid() AND ((profile_id IS NULL) OR um.profile_access(profile_id)) AND ((source_id IS NULL) OR um.source_mutation_access(source_id))));

CREATE POLICY group_members_read ON um.study_group_members FOR SELECT TO authenticated USING ((um.group_member_own(id) OR (active AND um.preparation_author(joint_preparation_id))));

CREATE POLICY group_positions_read ON um.study_group_positions FOR SELECT TO authenticated USING (um.group_member_own(member_id));

CREATE POLICY groups_read ON um.study_groups FOR SELECT TO authenticated USING ((um.group_access(id) OR um.group_joint_author(id)));

CREATE POLICY holder_read ON um.entries FOR SELECT TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, false))));

CREATE POLICY holder_read ON um.entry_links FOR SELECT TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, false))));

CREATE POLICY holder_read ON um.entry_previews FOR SELECT TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, false))));

CREATE POLICY holder_read ON um.entry_versions FOR SELECT TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, false))));

CREATE POLICY holder_write ON um.entries TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true)))) WITH CHECK ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true))));

CREATE POLICY holder_write ON um.entry_links TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true)))) WITH CHECK ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true))));

CREATE POLICY holder_write ON um.entry_previews TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true)))) WITH CHECK ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true))));

CREATE POLICY holder_write ON um.entry_versions TO authenticated USING ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true)))) WITH CHECK ((profile_id IN ( SELECT p.id
   FROM um.profiles p
  WHERE um.entries_allowed(p.id, true))));

CREATE POLICY invite_owner ON um.invites TO authenticated USING (((created_by = auth.uid()) AND um.profile_access(profile_id))) WITH CHECK (((created_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM um.profiles p
  WHERE ((p.id = invites.profile_id) AND (p.holder_id IS NULL) AND (p.creator_id = auth.uid()) AND p.creator_access)))));

ALTER TABLE um.invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY joint_participants_access ON um.joint_revision_participants TO authenticated USING ((um.preparation_author(preparation_id) AND (EXISTS ( SELECT 1
   FROM um.joint_revision_plans p
  WHERE ((p.id = joint_revision_participants.plan_id) AND (p.author_id = auth.uid())))))) WITH CHECK ((um.preparation_author(preparation_id) AND (EXISTS ( SELECT 1
   FROM (um.study_group_members m
     JOIN um.joint_revision_plans p ON ((p.group_id = m.group_id)))
  WHERE ((m.id = joint_revision_participants.member_id) AND m.active AND (m.joint_preparation_id = joint_revision_participants.preparation_id) AND (p.id = joint_revision_participants.plan_id) AND (p.author_id = auth.uid()))))));

CREATE POLICY joint_plans_read ON um.joint_revision_plans FOR SELECT TO authenticated USING (((author_id = auth.uid()) AND um.group_joint_author(group_id)));

CREATE POLICY joint_plans_write ON um.joint_revision_plans FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND um.group_joint_author(group_id)));

ALTER TABLE um.joint_revision_participants ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.joint_revision_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY limited_source ON um.entries FOR SELECT TO authenticated USING (((kind = 'relato'::text) AND (EXISTS ( SELECT 1
   FROM um.entry_grants g
  WHERE ((g.profile_id = entries.profile_id) AND (g.source_id = entries.id) AND (g.source_revision = entries.revision) AND (g.expires_at > now()))))));

CREATE POLICY memory_derivation_author ON um.memory_derivations TO authenticated USING ((EXISTS ( SELECT 1
   FROM um.course_drafts d
  WHERE ((d.id = memory_derivations.draft_id) AND um.course_admin(d.course_id))))) WITH CHECK (um.memory_derivation_allowed(item_id, draft_id));

ALTER TABLE um.memory_derivations ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.memory_plan_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.memory_plan_record_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.memory_plan_records ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.memory_plans ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.oauth_clients ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.oauth_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.oauth_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY oauth_server ON um.client_grants TO um_oauth_server USING (true) WITH CHECK (true);

CREATE POLICY oauth_server ON um.oauth_clients TO um_oauth_server USING (true) WITH CHECK (true);

CREATE POLICY oauth_server ON um.oauth_grants TO um_oauth_server USING (true) WITH CHECK (true);

CREATE POLICY oauth_server ON um.oauth_requests TO um_oauth_server USING (true) WITH CHECK (true);

CREATE POLICY oauth_server ON um.oauth_tokens TO um_oauth_server USING (true) WITH CHECK (true);

ALTER TABLE um.oauth_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.operations ENABLE ROW LEVEL SECURITY;

CREATE POLICY operations_own ON um.operations TO authenticated USING (((account_id = auth.uid()) AND um.session_valid())) WITH CHECK (((account_id = auth.uid()) AND um.session_valid()));

CREATE POLICY own_grants ON um.client_grants TO authenticated USING (((account_id = auth.uid()) AND um.session_valid() AND (((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'client_id'::text) IS NULL))) WITH CHECK (((account_id = auth.uid()) AND um.session_valid() AND (((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'client_id'::text) IS NULL)));

CREATE POLICY personal_source_file_read ON um.files AS RESTRICTIVE FOR SELECT TO authenticated USING (((source_id IS NULL) OR um.source_access(source_id)));

CREATE POLICY personal_source_read ON um.sources AS RESTRICTIVE FOR SELECT TO authenticated USING (um.source_access(id));

CREATE POLICY personal_source_revision_read ON um.source_revisions AS RESTRICTIVE FOR SELECT TO authenticated USING (um.source_access(source_id));

CREATE POLICY plan_insert ON um.memory_plan_history FOR INSERT TO authenticated WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_insert ON um.memory_plan_record_history FOR INSERT TO authenticated WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_insert ON um.memory_plan_records FOR INSERT TO authenticated WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_insert ON um.memory_plans FOR INSERT TO authenticated WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_read ON um.memory_plan_history FOR SELECT TO authenticated USING (um.memory_plan_context_allowed(preparation_id, context));

CREATE POLICY plan_read ON um.memory_plan_record_history FOR SELECT TO authenticated USING (um.memory_plan_context_allowed(preparation_id, context));

CREATE POLICY plan_read ON um.memory_plan_records FOR SELECT TO authenticated USING (um.memory_plan_context_allowed(preparation_id, context));

CREATE POLICY plan_read ON um.memory_plans FOR SELECT TO authenticated USING (um.memory_plan_context_allowed(preparation_id, context));

CREATE POLICY plan_update ON um.memory_plan_history FOR UPDATE TO authenticated USING ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context))) WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_update ON um.memory_plan_record_history FOR UPDATE TO authenticated USING ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context))) WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_update ON um.memory_plan_records FOR UPDATE TO authenticated USING ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context))) WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

CREATE POLICY plan_update ON um.memory_plans FOR UPDATE TO authenticated USING ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context))) WITH CHECK ((um.preparation_author(preparation_id) AND um.memory_plan_context_allowed(preparation_id, context)));

ALTER TABLE um.preparation_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY preparation_grants_read ON um.preparation_grants FOR SELECT TO authenticated USING (um.preparation_access(preparation_id));

CREATE POLICY preparation_grants_student_insert ON um.preparation_grants FOR INSERT TO authenticated WITH CHECK ((um.entries_allowed(profile_id, false) AND (EXISTS ( SELECT 1
   FROM um.preparations p
  WHERE ((p.id = preparation_grants.preparation_id) AND (p.profile_id = p.profile_id) AND (p.author_id = p.author_id) AND (p.purpose = p.purpose))))));

CREATE POLICY preparation_grants_student_update ON um.preparation_grants FOR UPDATE TO authenticated USING (um.entries_allowed(profile_id, false)) WITH CHECK (um.entries_allowed(profile_id, false));

CREATE POLICY preparation_insert ON um.preparations FOR INSERT TO authenticated WITH CHECK ((um.profile_admin(profile_id) AND (creator_id = auth.uid()) AND (author_id = auth.uid()) AND ((NOT author_allowed) OR um.student_memory_access(profile_id))));

CREATE POLICY preparation_read ON um.preparations FOR SELECT TO authenticated USING ((um.student_memory_access(profile_id) OR (um.session_valid() AND (author_id = auth.uid()) AND author_allowed) OR ((COALESCE(((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'um_channel'::text), ''::text) = 'app'::text) AND um.profile_admin(profile_id))));

CREATE POLICY preparation_update ON um.preparations FOR UPDATE TO authenticated USING (um.preparation_access(id)) WITH CHECK (um.preparation_access(id));

ALTER TABLE um.preparations ENABLE ROW LEVEL SECURITY;

CREATE POLICY profile_create ON um.profiles FOR INSERT TO authenticated WITH CHECK (((creator_id = auth.uid()) AND (holder_id IS NULL) AND creator_access AND (visibility = 'private'::text) AND um.session_valid()));

CREATE POLICY profile_edit ON um.profiles FOR UPDATE TO authenticated USING (um.profile_access(id)) WITH CHECK (um.profile_access(id));

CREATE POLICY profile_read ON um.profiles FOR SELECT TO authenticated USING ((um.session_valid() AND ((holder_id = auth.uid()) OR ((creator_id = auth.uid()) AND creator_access))));

ALTER TABLE um.profile_transfers ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY prompt_template_read ON um.course_prompt_templates FOR SELECT TO authenticated USING ((um.session_valid() AND (auth.uid() IS NOT NULL)));

ALTER TABLE um.questionnaire_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY questionnaire_answers_read ON um.questionnaire_answers FOR SELECT TO authenticated USING (um.questionnaire_student(questionnaire_id));

CREATE POLICY questionnaire_answers_write ON um.questionnaire_answers FOR INSERT TO authenticated WITH CHECK (um.questionnaire_student(questionnaire_id));

CREATE POLICY questionnaire_derivation_read ON um.questionnaire_projection_derivations FOR SELECT TO authenticated USING (um.questionnaire_access(questionnaire_id));

CREATE POLICY questionnaire_derivation_write ON um.questionnaire_projection_derivations FOR INSERT TO authenticated WITH CHECK (um.questionnaire_derivation_allowed(item_id, item_revision, questionnaire_id));

ALTER TABLE um.questionnaire_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY questionnaire_drafts_access ON um.questionnaire_drafts TO authenticated USING (um.questionnaire_student(questionnaire_id)) WITH CHECK (um.questionnaire_student(questionnaire_id));

ALTER TABLE um.questionnaire_projection_derivations ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.questionnaire_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY questionnaire_versions_read ON um.questionnaire_versions FOR SELECT TO authenticated USING (um.questionnaire_access(questionnaire_id));

CREATE POLICY questionnaire_versions_write ON um.questionnaire_versions FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM um.questionnaires q
  WHERE ((q.id = questionnaire_versions.questionnaire_id) AND um.profile_admin(q.profile_id)))));

ALTER TABLE um.questionnaires ENABLE ROW LEVEL SECURITY;

CREATE POLICY questionnaires_read ON um.questionnaires FOR SELECT TO authenticated USING (um.questionnaire_access(id));

CREATE POLICY questionnaires_write ON um.questionnaires TO authenticated USING (um.profile_admin(profile_id)) WITH CHECK ((um.profile_admin(profile_id) AND ((course_id IS NULL) OR um.course_admin(course_id))));

CREATE POLICY read_grant ON um.client_grants FOR SELECT TO authenticated USING (((account_id = auth.uid()) AND um.session_valid()));

ALTER TABLE um.reset_campaigns ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.reset_epochs ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.reset_targets ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.source_block_index ENABLE ROW LEVEL SECURITY;

CREATE POLICY source_blocks_insert ON um.source_block_index FOR INSERT TO authenticated WITH CHECK ((um.session_valid() AND (EXISTS ( SELECT 1
   FROM um.sources s
  WHERE ((s.id = source_block_index.source_id) AND (s.owner_id = auth.uid()))))));

CREATE POLICY source_blocks_read ON um.source_block_index FOR SELECT TO authenticated USING (um.source_access(source_id));

CREATE POLICY source_current_delete ON um.sources AS RESTRICTIVE FOR DELETE TO authenticated USING (um.source_mutation_access(id));

CREATE POLICY source_current_update ON um.sources AS RESTRICTIVE FOR UPDATE TO authenticated USING (um.source_mutation_access(id)) WITH CHECK (um.source_mutation_access(id));

CREATE POLICY source_index_current ON um.source_block_index AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

CREATE POLICY source_index_personal ON um.source_block_index FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

ALTER TABLE um.source_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY source_pages_current ON um.source_pages AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

CREATE POLICY source_pages_insert ON um.source_pages FOR INSERT TO authenticated WITH CHECK ((um.session_valid() AND (EXISTS ( SELECT 1
   FROM um.sources s
  WHERE ((s.id = source_pages.source_id) AND (s.owner_id = auth.uid()))))));

CREATE POLICY source_pages_personal ON um.source_pages FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

CREATE POLICY source_pages_read ON um.source_pages FOR SELECT TO authenticated USING (um.source_access(source_id));

CREATE POLICY source_personal_delete ON um.sources FOR DELETE TO authenticated USING (((preparation_id IS NOT NULL) AND um.source_mutation_access(id)));

CREATE POLICY source_personal_update ON um.sources FOR UPDATE TO authenticated USING (((preparation_id IS NOT NULL) AND um.source_mutation_access(id))) WITH CHECK (((preparation_id IS NOT NULL) AND um.source_mutation_access(id)));

CREATE POLICY source_read ON um.sources FOR SELECT TO authenticated USING ((um.session_valid() AND ((owner_id = auth.uid()) OR um.source_access(id))));

CREATE POLICY source_revision_current ON um.source_revisions AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

CREATE POLICY source_revision_personal ON um.source_revisions FOR INSERT TO authenticated WITH CHECK (um.source_mutation_access(source_id));

CREATE POLICY source_revision_read ON um.source_revisions FOR SELECT TO authenticated USING (um.source_access(source_id));

CREATE POLICY source_revision_write ON um.source_revisions FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM um.sources s
  WHERE ((s.id = source_revisions.source_id) AND (s.owner_id = auth.uid())))));

ALTER TABLE um.source_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY source_write ON um.sources TO authenticated USING (((owner_id = auth.uid()) AND um.session_valid())) WITH CHECK (((owner_id = auth.uid()) AND um.session_valid()));

ALTER TABLE um.sources ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY study_codes_admin ON um.study_codes TO authenticated USING (um.profile_admin(profile_id)) WITH CHECK (um.profile_admin(profile_id));

ALTER TABLE um.study_exchange_limits ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_exchange_source_limits ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_group_invites ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_group_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_group_positions ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE um.study_operations ENABLE ROW LEVEL SECURITY;

CREATE POLICY study_operations_access ON um.study_operations TO authenticated USING (((profile_id = um.study_profile()) AND (identity_id = (((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'study_session_id'::text))::uuid))) WITH CHECK (((profile_id = um.study_profile()) AND (identity_id = (((NULLIF(current_setting('request.jwt.claims'::text, true), ''::text))::jsonb ->> 'study_session_id'::text))::uuid)));

ALTER TABLE um.study_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY transfers_parties ON um.profile_transfers FOR SELECT TO authenticated USING ((um.session_valid() AND ((to_id = auth.uid()) OR ((from_id = auth.uid()) AND um.profile_admin(profile_id)))));

GRANT USAGE ON SCHEMA um TO authenticated;
GRANT USAGE ON SCHEMA um TO um_oauth_server;

REVOKE ALL ON FUNCTION um.accept_invite(digest text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.accept_invite(digest text) TO authenticated;

REVOKE ALL ON FUNCTION um.accept_profile_transfer(target uuid, accept boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION um.accept_profile_transfer(target uuid, accept boolean) TO authenticated;

REVOKE ALL ON FUNCTION um.advance_entry_epoch(p uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.advance_entry_epoch(p uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.author_memory_context(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.author_memory_context(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.authorize_joint_revision(target uuid, expected integer, preparation uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.authorize_joint_revision(target uuid, expected integer, preparation uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.claim_group_position(target uuid, lease uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.claim_group_position(target uuid, lease uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.complete_reset_campaign(campaign text, expected_hash text) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.confirm_file_absence() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.consume_study_exchange_attempt(source_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.consume_study_exchange_attempt(source_hash text) TO authenticated;

REVOKE ALL ON FUNCTION um.course_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.course_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.course_admin(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.course_admin(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.course_evidence_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.course_evidence_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.course_preparation_lifecycle() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.course_source_permissions(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.course_source_permissions(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.course_student(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.course_student(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.create_study_group(course uuid, title text, display text, curriculum uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.create_study_group(course uuid, title text, display text, curriculum uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.data_epochs() FROM PUBLIC;
GRANT ALL ON FUNCTION um.data_epochs() TO authenticated;

REVOKE ALL ON FUNCTION um.default_course_edition() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.discourse_author(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.discourse_author(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.enqueue_file_deletion() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.enqueue_orphan_file(object_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.enqueue_orphan_file(object_path text) TO authenticated;

REVOKE ALL ON FUNCTION um.entries_allowed(p uuid, writing boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION um.entries_allowed(p uuid, writing boolean) TO authenticated;

REVOKE ALL ON FUNCTION um.entry_authority_change() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.entry_projection_invalidation() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.entry_projection_label(kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.entry_projection_label(kind text) TO authenticated;

REVOKE ALL ON FUNCTION um.entry_projection_text(kind text, body jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.entry_projection_text(kind text, body jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.entry_version_projection_invalidation() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.exchange_study_code(code_hash text, session_id uuid, session_hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.exchange_study_code(code_hash text, session_id uuid, session_hash text) TO authenticated;

REVOKE ALL ON FUNCTION um.export_reset_ledger(campaign text) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.file_deletion_access(object_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.file_deletion_access(object_path text) TO authenticated;

REVOKE ALL ON FUNCTION um.file_upload_access(object_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.file_upload_access(object_path text) TO authenticated;

REVOKE ALL ON FUNCTION um.group_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.group_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.group_invitation_list(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.group_invitation_list(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.group_joint_author(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.group_joint_author(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.group_member_own(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.group_member_own(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.group_positions(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.group_positions(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.guard_comment_revision() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_course_preparation() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_data_epoch() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_file_registration() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_personal_source() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_personal_source_link() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_preparation() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_questionnaire_response() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.guard_reset_mutation() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.initialize_course_edition() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.invite_study_group(target uuid, hash text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.invite_study_group(target uuid, hash text) TO authenticated;

REVOKE ALL ON FUNCTION um.join_study_group(hash text, course uuid, display text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.join_study_group(hash text, course uuid, display text) TO authenticated;

REVOKE ALL ON FUNCTION um.leave_study_group(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.leave_study_group(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.lock_authoring_memory(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.lock_authoring_memory(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.lock_source(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.lock_source(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.memory_derivation_allowed(item uuid, draft uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.memory_derivation_allowed(item uuid, draft uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.memory_epoch(target uuid, lock_row boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION um.memory_epoch(target uuid, lock_row boolean) TO authenticated;

REVOKE ALL ON FUNCTION um.memory_plan_context_allowed(preparation uuid, dependencies jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.memory_plan_context_allowed(preparation uuid, dependencies jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.new_preparation(profile uuid, title text, objective jsonb, next_step text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.new_preparation(profile uuid, title text, objective jsonb, next_step text) TO authenticated;

REVOKE ALL ON FUNCTION um.oauth_session_active(account uuid, session uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.oauth_session_active(account uuid, session uuid) TO um_oauth_server;

REVOKE ALL ON FUNCTION um.orphan_candidates(after_path text, batch_size integer) FROM PUBLIC;
GRANT ALL ON FUNCTION um.orphan_candidates(after_path text, batch_size integer) TO authenticated;

REVOKE ALL ON FUNCTION um.preparation_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.preparation_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.preparation_author(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.preparation_author(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.preparation_author_identity(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.preparation_author_identity(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.preparation_grant_withdrawal() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.preparation_memory_preview(target uuid, selection jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.preparation_memory_preview(target uuid, selection jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.preparation_selection_preview(target uuid, selection jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.preparation_selection_preview(target uuid, selection jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.profile_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.profile_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.profile_admin(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.profile_admin(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.profile_control(target uuid, action text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.profile_control(target uuid, action text) TO authenticated;

REVOKE ALL ON FUNCTION um.profile_holder(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.profile_holder(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.project_selected_memory(target uuid, selection jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.projection_item(id uuid, kind text, revision integer, excerpt text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.projection_item(id uuid, kind text, revision integer, excerpt text) TO authenticated;

REVOKE ALL ON FUNCTION um.projection_item_allowed_kind(kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.projection_item_allowed_kind(kind text) TO authenticated;

REVOKE ALL ON FUNCTION um.protect_reset_descendants(campaign text, t text, r jsonb, seen text[]) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.questionnaire_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.questionnaire_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.questionnaire_derivation_allowed(item uuid, item_version integer, form uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.questionnaire_derivation_allowed(item uuid, item_version integer, form uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.questionnaire_student(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.questionnaire_student(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.record_discourse_evaluation(target uuid, expected integer, report jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.record_discourse_evaluation(target uuid, expected integer, report jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.record_erasure() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.refresh_preparation_lifecycle(target uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.replay_erasure_journal(entries jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.request_preparation(target uuid, title text, objective jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.request_preparation(target uuid, title text, objective jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.request_profile_transfer(target uuid, destination text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.request_profile_transfer(target uuid, destination text) TO authenticated;

REVOKE ALL ON FUNCTION um.reset_fingerprint(r jsonb, cols jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.reset_profile_for_row(t text, r jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.reset_row_key(t text, r jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.restore_operator_active() FROM PUBLIC;
GRANT ALL ON FUNCTION um.restore_operator_active() TO authenticated;

REVOKE ALL ON FUNCTION um.restore_reset_ledger(ledger jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.revoke_group_invite(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.revoke_group_invite(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.revoke_oauth_grants() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.run_reset_campaign(campaign text, expected_hash text, release_proof jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.save_group_position(target uuid, lease uuid, epoch bigint, payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION um.save_group_position(target uuid, lease uuid, epoch bigint, payload jsonb) TO authenticated;

REVOKE ALL ON FUNCTION um.seal_reset_campaign(canonical text, expected_hash text, columns_at_cutoff jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.session_valid() FROM PUBLIC;
GRANT ALL ON FUNCTION um.session_valid() TO authenticated;

REVOKE ALL ON FUNCTION um.source_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.source_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.source_author_context_valid(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.source_author_context_valid(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.source_context_valid(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.source_context_valid(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.source_mutation_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.source_mutation_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.source_revision_dependents() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.student_memory_access(target uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.student_memory_access(target uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.study_allows(target uuid, kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION um.study_allows(target uuid, kind text) TO authenticated;

REVOKE ALL ON FUNCTION um.study_profile() FROM PUBLIC;
GRANT ALL ON FUNCTION um.study_profile() TO authenticated;

REVOKE ALL ON FUNCTION um.track_edition_publication() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.transfer_memory_authority() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.validate_reset_target() FROM PUBLIC;

REVOKE ALL ON FUNCTION um.withdraw_course_drafts_internal(owner_profile uuid, affected uuid[]) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.withdraw_discourse(target uuid, expected integer) FROM PUBLIC;
GRANT ALL ON FUNCTION um.withdraw_discourse(target uuid, expected integer) TO authenticated;

REVOKE ALL ON FUNCTION um.withdraw_memory_derivatives(target uuid, preparation uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION um.withdraw_memory_derivatives(target uuid, preparation uuid) TO authenticated;

REVOKE ALL ON FUNCTION um.withdraw_memory_derivatives_internal(target_profile uuid, target uuid, preparation uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION um.withdraw_study_evidence_derivatives() FROM PUBLIC;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.client_grants TO authenticated;
GRANT SELECT,INSERT,UPDATE ON TABLE um.client_grants TO um_oauth_server;

GRANT SELECT,INSERT ON TABLE um.course_attempts TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.course_discourse_settings TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.course_drafts TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.course_edition_progress TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.course_editions TO authenticated;

GRANT SELECT,INSERT ON TABLE um.course_inspections TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.course_items TO authenticated;

GRANT SELECT ON TABLE um.course_prompt_templates TO authenticated;

GRANT SELECT,INSERT ON TABLE um.course_prompts TO authenticated;

GRANT SELECT,INSERT ON TABLE um.course_publications TO authenticated;

GRANT SELECT,INSERT ON TABLE um.course_reads TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.course_sources TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.courses TO authenticated;

GRANT SELECT,INSERT ON TABLE um.curriculum_versions TO authenticated;

GRANT SELECT,INSERT ON TABLE um.discourse_evaluations TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.discourse_responses TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.entries TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.entry_grants TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.entry_links TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.entry_previews TO authenticated;

GRANT SELECT,INSERT,DELETE ON TABLE um.entry_versions TO authenticated;

GRANT SELECT ON TABLE um.file_deletions TO authenticated;

GRANT UPDATE(completed_at) ON TABLE um.file_deletions TO authenticated;

GRANT SELECT,INSERT,DELETE ON TABLE um.files TO authenticated;

GRANT UPDATE(offline_allowed) ON TABLE um.files TO authenticated;

GRANT UPDATE(state) ON TABLE um.files TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.invites TO authenticated;

GRANT SELECT,INSERT ON TABLE um.joint_revision_participants TO authenticated;

GRANT UPDATE(draft_id) ON TABLE um.joint_revision_participants TO authenticated;

GRANT SELECT,INSERT ON TABLE um.joint_revision_plans TO authenticated;

GRANT SELECT,INSERT,DELETE ON TABLE um.memory_derivations TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.memory_plan_history TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.memory_plan_record_history TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.memory_plan_records TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.memory_plans TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.oauth_clients TO um_oauth_server;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.oauth_grants TO um_oauth_server;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.oauth_requests TO um_oauth_server;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.oauth_tokens TO um_oauth_server;

GRANT SELECT,INSERT,DELETE ON TABLE um.operations TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.preparation_grants TO authenticated;

GRANT SELECT,INSERT,UPDATE ON TABLE um.preparations TO authenticated;

GRANT SELECT ON TABLE um.profile_transfers TO authenticated;

GRANT SELECT,INSERT,DELETE ON TABLE um.profiles TO authenticated;

GRANT UPDATE(fields) ON TABLE um.profiles TO authenticated;

GRANT UPDATE(revision) ON TABLE um.profiles TO authenticated;

GRANT UPDATE(field_evidence) ON TABLE um.profiles TO authenticated;

GRANT SELECT,INSERT ON TABLE um.questionnaire_answers TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.questionnaire_drafts TO authenticated;

GRANT SELECT,INSERT ON TABLE um.questionnaire_projection_derivations TO authenticated;

GRANT SELECT,INSERT ON TABLE um.questionnaire_versions TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.questionnaires TO authenticated;

GRANT SELECT,INSERT ON TABLE um.source_block_index TO authenticated;

GRANT SELECT,INSERT ON TABLE um.source_pages TO authenticated;

GRANT SELECT,INSERT ON TABLE um.source_revisions TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.sources TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE um.study_codes TO authenticated;

GRANT SELECT ON TABLE um.study_group_members TO authenticated;

GRANT SELECT ON TABLE um.study_group_positions TO authenticated;

GRANT SELECT ON TABLE um.study_groups TO authenticated;

GRANT SELECT,INSERT ON TABLE um.study_operations TO authenticated;
