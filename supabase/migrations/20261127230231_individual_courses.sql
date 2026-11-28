-- Additive course/2 contract. Existing publications and Auth remain unchanged.
create function um.profile_admin(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.session_valid() and exists(select 1 from um.profiles where id=target and coalesce(holder_id,creator_id)=auth.uid())
$$;
create table um.courses (
 id uuid primary key default gen_random_uuid(),profile_id uuid not null references um.profiles(id) on delete cascade,
 author_id uuid not null references auth.users(id),title text not null,metadata jsonb not null,revision integer not null default 1,
 active_revision integer,created_at timestamptz not null default now(), unique(id,profile_id)
);
create unique index course_identity on um.courses(profile_id,(metadata->>'contest'),(metadata->>'role'),(metadata->>'discipline'));
create table um.course_sources(course_id uuid not null references um.courses(id) on delete cascade,source_id uuid not null references um.sources(id),primary key(course_id,source_id));
create table um.course_drafts (
 id uuid primary key default gen_random_uuid(),course_id uuid not null references um.courses(id) on delete cascade,
 revision integer not null default 1,base_revision integer not null,plan jsonb,prompts jsonb not null,inputs jsonb not null,
 next_step text not null,status text not null default 'writing' check(status in ('writing','reviewing','published','abandoned')),
 completed_revision integer,created_at timestamptz not null default now()
);
create unique index course_open_draft on um.course_drafts(course_id) where status in ('writing','reviewing');
create table um.course_items(draft_id uuid not null references um.course_drafts(id) on delete cascade,id uuid not null,body jsonb not null,hash text not null,primary key(draft_id,id));
create table um.course_reads(draft_id uuid not null references um.course_drafts(id) on delete cascade,item_id uuid not null,hash text not null,reader_id uuid not null references auth.users(id),read_at timestamptz not null default now(),primary key(draft_id,item_id,hash,reader_id));
create table um.course_inspections(id uuid primary key default gen_random_uuid(),draft_id uuid not null references um.course_drafts(id) on delete cascade,revision integer not null,content_hash text not null,report jsonb not null,created_at timestamptz not null default now());
create table um.course_publications(course_id uuid not null references um.courses(id) on delete cascade,revision integer not null,package jsonb not null,prompts jsonb not null,inspection_id uuid not null references um.course_inspections(id),published_at timestamptz not null default now(),primary key(course_id,revision));
create table um.course_prompts(account_id uuid not null references auth.users(id) on delete cascade,kind text not null check(kind in ('pedagogical','editorial')),revision integer not null,body text not null,primary key(account_id,kind,revision));
create table um.questionnaires(id uuid primary key,profile_id uuid not null references um.profiles(id) on delete cascade,course_id uuid,revision integer not null,definition jsonb not null,published boolean not null default false,foreign key(course_id,profile_id) references um.courses(id,profile_id) on delete cascade,unique(id,profile_id));
create table um.questionnaire_versions(questionnaire_id uuid not null references um.questionnaires(id) on delete cascade,revision integer not null,definition jsonb not null,primary key(questionnaire_id,revision));
create table um.questionnaire_answers(id uuid primary key default gen_random_uuid(),questionnaire_id uuid not null,profile_id uuid not null,form_revision integer not null,origin text not null check(origin in ('holder_chat','administrator_report','account_app','study_session')),respondent_id uuid not null,answers jsonb not null,created_at timestamptz not null default now(),foreign key(questionnaire_id,profile_id) references um.questionnaires(id,profile_id) on delete cascade,foreign key(questionnaire_id,form_revision) references um.questionnaire_versions(questionnaire_id,revision));
create table um.questionnaire_drafts(questionnaire_id uuid primary key,profile_id uuid not null,revision integer not null default 1,form_revision integer not null,answers jsonb not null,foreign key(questionnaire_id,profile_id) references um.questionnaires(id,profile_id) on delete cascade);
create table um.study_codes(id uuid primary key default gen_random_uuid(),profile_id uuid not null references um.profiles(id) on delete cascade,token_hash text not null unique,course_ids uuid[] not null,questionnaire_ids uuid[] not null,expires_at timestamptz not null,revoked boolean not null default false,revision integer not null default 1);
create table um.study_sessions(id uuid primary key,code_id uuid not null references um.study_codes(id) on delete cascade,token_hash text not null unique,expires_at timestamptz not null);
create table um.study_exchange_limits(bucket bigint primary key,attempts integer not null);
create table um.profile_transfers(id uuid primary key default gen_random_uuid(),profile_id uuid not null references um.profiles(id) on delete cascade,from_id uuid not null references auth.users(id),to_id uuid not null references auth.users(id),profile_revision integer not null,status text not null default 'pending' check(status in ('pending','accepted','declined','cancelled')),expires_at timestamptz not null default now()+interval '7 days');
create unique index one_profile_transfer on um.profile_transfers(profile_id) where status='pending';
create table um.course_progress(course_id uuid not null,profile_id uuid not null,revision integer not null default 1,data jsonb not null default '{}',primary key(course_id,profile_id),foreign key(course_id,profile_id) references um.courses(id,profile_id) on delete cascade);
create table um.course_attempts(id uuid primary key,course_id uuid not null,profile_id uuid not null,publication_revision integer not null,screen_id uuid not null,knowledge_id uuid not null,activity_id uuid not null,activity_revision integer not null,option_id text not null,correct boolean not null,review boolean not null,snapshot jsonb not null,created_at timestamptz not null default now(),foreign key(course_id,profile_id) references um.courses(id,profile_id) on delete cascade);
create table um.study_operations(identity_id uuid not null,profile_id uuid not null references um.profiles(id) on delete cascade,id uuid not null,task text not null,intent text not null,result jsonb not null,committed_at timestamptz not null default now(),primary key(identity_id,id));

create function um.study_profile() returns uuid language sql stable security definer set search_path=pg_catalog as $$
 select c.profile_id from um.study_sessions s join um.study_codes c on c.id=s.code_id
 where s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid
 and s.token_hash=nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_hash'
 and s.expires_at>now() and c.expires_at>now() and not c.revoked
$$;
create function um.study_allows(target uuid,kind text) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.study_sessions s join um.study_codes c on c.id=s.code_id
 where c.profile_id=um.study_profile() and s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid
 and case when kind='course' then target=any(c.course_ids) when kind='questionnaire' then target=any(c.questionnaire_ids) else false end)
$$;
create function um.course_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and (um.profile_admin(c.profile_id) or c.profile_id=um.study_profile() and um.study_allows(c.id,'course')))
$$;
create function um.course_admin(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.courses c where c.id=target and um.profile_admin(c.profile_id))
$$;
create function um.questionnaire_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.questionnaires q where q.id=target and (um.profile_admin(q.profile_id) or q.published and q.profile_id=um.study_profile() and um.study_allows(q.id,'questionnaire')))
$$;
create function um.exchange_study_code(code_hash text,session_id uuid,session_hash text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare c um.study_codes; n integer; b bigint; begin
 b=floor(extract(epoch from clock_timestamp())/60);
 insert into um.study_exchange_limits values(b,1) on conflict(bucket) do update set attempts=um.study_exchange_limits.attempts+1 returning attempts into n;
 delete from um.study_exchange_limits where bucket<b-2;
 if n>60 then return null; end if;
 select * into c from um.study_codes where token_hash=code_hash and not revoked and expires_at>now() for share;
 if not found then return null; end if;
 insert into um.study_sessions values(session_id,c.id,session_hash,least(c.expires_at,now()+interval '30 days'));
 return c.profile_id;
end $$;
create function um.request_profile_transfer(target uuid,destination text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare recipient uuid; result uuid; p um.profiles; begin
 if not um.profile_admin(target) then raise exception 'FORBIDDEN'; end if;
 select * into p from um.profiles where id=target for update;
 select id into recipient from auth.users where lower(email)=lower(destination) and email_confirmed_at is not null;
 if recipient is null or recipient=auth.uid() then raise exception 'DESTINATION_UNAVAILABLE'; end if;
 insert into um.profile_transfers(profile_id,from_id,to_id,profile_revision) values(target,auth.uid(),recipient,p.revision) returning id into result;
 return result;
end $$;
create function um.accept_profile_transfer(target uuid,accept boolean) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare t um.profile_transfers; p um.profiles; begin
 if not um.session_valid() then raise exception 'UNAUTHENTICATED'; end if;
 select * into t from um.profile_transfers where id=target and to_id=auth.uid() for update;
 if not found or t.status<>'pending' or t.expires_at<=now() then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 select * into p from um.profiles where id=t.profile_id for update;
 if p.revision<>t.profile_revision or coalesce(p.holder_id,p.creator_id)<>t.from_id then raise exception 'TRANSFER_CONFLICT'; end if;
 if accept then
  update um.profiles set holder_id=auth.uid(),creator_access=false,revision=revision+1 where id=p.id;
  update um.invites set revoked=true where profile_id=p.id;
  update um.study_codes set revoked=true,revision=revision+1 where profile_id=p.id;
  update um.profile_transfers set status='accepted' where id=t.id;
 else update um.profile_transfers set status='declined' where id=t.id; end if;
 return p.id;
end $$;

-- Sources retain original ownership/rights. Course access cannot grant private-use material.
create or replace function um.source_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s where s.id=target and
 (um.session_valid() and s.owner_id=auth.uid() or s.metadata->'rights'->>'status'<>'private-use' and
 (exists(select 1 from um.project_sources p where p.source_id=s.id and um.project_access(p.project_id)) or
 exists(select 1 from um.course_sources c where c.source_id=s.id and um.course_access(c.course_id)))))
$$;
create policy course_source_read on um.sources for select to authenticated using(um.source_access(id));
create policy course_source_revision_read on um.source_revisions for select to authenticated using(um.source_access(source_id));
create policy course_source_files_read on um.files for select to authenticated using(source_id is not null and um.source_access(source_id) and state='published');

do $$ declare t text; begin
 foreach t in array array['courses','course_sources','course_drafts','course_items','course_reads','course_inspections','course_publications','course_prompts','questionnaires','questionnaire_versions','questionnaire_answers','questionnaire_drafts','study_codes','study_sessions','study_exchange_limits','profile_transfers','course_progress','course_attempts','study_operations'] loop
 execute format('alter table um.%I enable row level security',t);
 execute format('revoke all on um.%I from public,anon,authenticated',t);
 end loop;
end $$;
grant select,insert,update,delete on um.courses,um.course_sources,um.course_drafts,um.course_items,um.questionnaires,um.questionnaire_drafts,um.study_codes,um.course_progress to authenticated;
grant select,insert on um.course_reads,um.course_inspections,um.course_publications,um.course_prompts,um.questionnaire_versions,um.questionnaire_answers,um.course_attempts,um.study_operations to authenticated;
grant select on um.profile_transfers to authenticated;
create policy courses_read on um.courses for select to authenticated using(um.course_access(id));
create policy courses_write on um.courses for all to authenticated using(um.profile_admin(profile_id)) with check(um.profile_admin(profile_id));
create policy course_sources_read on um.course_sources for select to authenticated using(um.course_access(course_id));
create policy course_sources_write on um.course_sources for all to authenticated using(um.course_admin(course_id)) with check(um.course_admin(course_id) and um.source_access(source_id));
create policy course_drafts_admin on um.course_drafts for all to authenticated using(um.course_admin(course_id)) with check(um.course_admin(course_id));
create policy course_items_admin on um.course_items for all to authenticated using(exists(select 1 from um.course_drafts d where d.id=draft_id)) with check(exists(select 1 from um.course_drafts d where d.id=draft_id));
create policy course_reads_admin on um.course_reads for all to authenticated using(reader_id=auth.uid() and exists(select 1 from um.course_drafts d where d.id=draft_id)) with check(reader_id=auth.uid() and exists(select 1 from um.course_drafts d where d.id=draft_id));
create policy course_inspections_admin on um.course_inspections for all to authenticated using(exists(select 1 from um.course_drafts d where d.id=draft_id)) with check(exists(select 1 from um.course_drafts d where d.id=draft_id));
create policy course_publications_read on um.course_publications for select to authenticated using(um.course_access(course_id));
create policy course_publications_insert on um.course_publications for insert to authenticated with check(um.course_admin(course_id));
create policy course_prompts_owner on um.course_prompts for all to authenticated using(account_id=auth.uid() and um.session_valid()) with check(account_id=auth.uid() and um.session_valid());
create policy questionnaires_read on um.questionnaires for select to authenticated using(um.questionnaire_access(id));
create policy questionnaires_write on um.questionnaires for all to authenticated using(um.profile_admin(profile_id)) with check(um.profile_admin(profile_id) and (course_id is null or um.course_admin(course_id)));
create policy questionnaire_versions_read on um.questionnaire_versions for select to authenticated using(um.questionnaire_access(questionnaire_id));
create policy questionnaire_versions_write on um.questionnaire_versions for insert to authenticated with check(exists(select 1 from um.questionnaires q where q.id=questionnaire_id and um.profile_admin(q.profile_id)));
create policy questionnaire_answers_read on um.questionnaire_answers for select to authenticated using(um.questionnaire_access(questionnaire_id));
create policy questionnaire_answers_write on um.questionnaire_answers for insert to authenticated with check(um.questionnaire_access(questionnaire_id));
create policy questionnaire_drafts_access on um.questionnaire_drafts for all to authenticated using(um.questionnaire_access(questionnaire_id)) with check(um.questionnaire_access(questionnaire_id));
create policy study_codes_admin on um.study_codes for all to authenticated using(um.profile_admin(profile_id)) with check(um.profile_admin(profile_id));
create policy transfers_parties on um.profile_transfers for select to authenticated using(um.session_valid() and (to_id=auth.uid() or from_id=auth.uid() and um.profile_admin(profile_id)));
create policy course_progress_access on um.course_progress for all to authenticated using(um.course_access(course_id)) with check(um.course_access(course_id));
create policy course_attempts_access on um.course_attempts for all to authenticated using(um.course_access(course_id)) with check(um.course_access(course_id));
create policy study_operations_access on um.study_operations for all to authenticated using(profile_id=um.study_profile() and identity_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid) with check(profile_id=um.study_profile() and identity_id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid);
revoke all on function um.profile_admin(uuid),um.study_profile(),um.study_allows(uuid,text),um.course_access(uuid),um.course_admin(uuid),um.questionnaire_access(uuid),um.exchange_study_code(text,uuid,text),um.request_profile_transfer(uuid,text),um.accept_profile_transfer(uuid,boolean) from public,anon;
grant execute on function um.profile_admin(uuid),um.study_profile(),um.study_allows(uuid,text),um.course_access(uuid),um.course_admin(uuid),um.questionnaire_access(uuid),um.exchange_study_code(text,uuid,text),um.request_profile_transfer(uuid,text),um.accept_profile_transfer(uuid,boolean) to authenticated;
create index course_profile_idx on um.courses(profile_id);
create index course_source_idx on um.course_sources(source_id);
create index questionnaire_profile_idx on um.questionnaires(profile_id);
create index course_attempt_history_idx on um.course_attempts(profile_id,course_id,created_at);
create index study_sessions_code_idx on um.study_sessions(code_id);
