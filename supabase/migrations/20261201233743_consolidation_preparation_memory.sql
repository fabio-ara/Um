alter table um.profiles add column memory_epoch bigint not null default 0;
alter table um.study_codes add column repertoire_access boolean not null default false;
create table um.preparations (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references um.profiles(id) on delete cascade,
 creator_id uuid not null references auth.users(id),
 author_id uuid not null references auth.users(id),
 purpose text not null check(purpose in ('contest','personal_integration')),
 title text not null check(length(title) between 1 and 500),
 objective jsonb not null,
 revision integer not null default 1,
 status text not null default 'questions' check(status in ('questions','ready','writing','reviewing','published','paused')),
 next_step text not null,
 author_allowed boolean not null default false,
 course_id uuid references um.courses(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(profile_id,id)
);
create table um.memory_items (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references um.profiles(id) on delete cascade,
 question_key text not null check(length(question_key) between 1 and 200),
 bank_version text,
 kind text not null check(kind in ('context','repertoire','declared_knowledge','diagnostic')),
 semantic_state text not null check(semantic_state in ('draft','answered','skipped','dont_know','dont_remember','refused','deleted')),
 value jsonb,
 private_only boolean not null default false,
 provenance jsonb not null,
 revision integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(profile_id,question_key), unique(profile_id,id),
 check(semantic_state in ('draft','answered') or value is null)
);
create table um.memory_grants (
 preparation_id uuid not null references um.preparations(id) on delete cascade,
 item_id uuid not null references um.memory_items(id) on delete cascade,
 item_revision integer not null,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 author_id uuid not null references auth.users(id),
 purpose text not null check(purpose in ('contest','personal_integration')),
 recipient text not null check(recipient='chatgpt'),
 active boolean not null default true,
 granted_at timestamptz not null default now(),
 primary key(preparation_id,item_id),
 foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade,
 foreign key(profile_id,item_id) references um.memory_items(profile_id,id) on delete cascade
);
alter table um.courses add column preparation_id uuid references um.preparations(id) on delete set null;
alter table um.questionnaires add column preparation_id uuid references um.preparations(id) on delete set null;
alter table um.course_publications add column withdrawn boolean not null default false;
create table um.memory_derivations (
 item_id uuid not null references um.memory_items(id) on delete cascade,
 item_revision integer not null,
 draft_id uuid not null references um.course_drafts(id) on delete cascade,
 primary key(item_id,draft_id)
);
create function um.student_memory_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and
 (um.profile_holder(target) or target=um.study_profile() and exists(
  select 1 from um.study_sessions s join um.study_codes c on c.id=s.code_id
  where s.id=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'study_session_id')::uuid and c.repertoire_access))
$$;
create function um.preparation_author(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.session_valid() and exists(select 1 from um.preparations p where p.id=target and p.author_id=auth.uid() and p.author_allowed)
$$;
create function um.preparation_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.preparations p where p.id=target and
 (um.profile_admin(p.profile_id) or um.student_memory_access(p.profile_id) or um.preparation_author(p.id)))
$$;
create function um.guard_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.author_id<>old.author_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if new.author_allowed<>old.author_allowed and not um.student_memory_access(old.profile_id) then raise exception 'STUDENT_AUTHORIZATION_REQUIRED'; end if;
 return new;
end $$;
create trigger guard_preparation before update on um.preparations for each row execute function um.guard_preparation();
create function um.memory_derivation_allowed(item uuid,draft uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.course_drafts d join um.courses c on c.id=d.course_id join um.preparations p on p.id=c.preparation_id join um.memory_grants g on g.preparation_id=p.id join um.memory_items m on m.id=g.item_id
 where d.id=draft and g.item_id=item and g.active and g.item_revision=m.revision and g.profile_id=c.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and um.preparation_author(p.id))
$$;
create function um.author_memory_context(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; result jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'revision',m.revision,'kind',m.kind,'state',m.semantic_state,'value',m.value,'provenance',m.provenance) order by m.id),'[]'::jsonb)
 into result from um.memory_items m join um.memory_grants g on g.item_id=m.id and g.preparation_id=p.id
 where g.active and not m.private_only and m.question_key<>'QFP-15' and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and g.item_revision=m.revision and m.semantic_state='answered';
 return result;
end $$;
create function um.memory_epoch(target uuid,lock_row boolean default false) returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare result bigint; begin
 if not (um.student_memory_access(target) or um.profile_admin(target) or target=um.study_profile()) then raise exception 'MEMORY_FORBIDDEN'; end if;
 if lock_row then select memory_epoch into result from um.profiles where id=target for update;
 else select memory_epoch into result from um.profiles where id=target; end if;
 return result;
end $$;
-- Revoke controlled derivatives in the same transaction. Opaque IDs survive for receipts;
-- explanations and prompt snapshots that may repeat the withdrawn reference do not.
create function um.withdraw_memory_derivatives(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare owner_profile uuid; affected uuid[]; begin
 select profile_id into owner_profile from um.memory_items where id=target;
 if owner_profile is null or not um.student_memory_access(owner_profile) then raise exception 'MEMORY_FORBIDDEN'; end if;
 select coalesce(array_agg(m.draft_id),'{}'::uuid[]) into affected from um.memory_derivations m join um.course_drafts d on d.id=m.draft_id join um.courses c on c.id=d.course_id where m.item_id=target and (preparation is null or c.preparation_id=preparation);
 update um.memory_grants set active=false where item_id=target and (preparation is null or preparation_id=preparation);
 update um.course_publications p set withdrawn=true,package='{"withdrawn":true}',prompts='{}'
 where p.inspection_id in(select i.id from um.course_inspections i where i.draft_id=any(affected));
 update um.course_attempts a set snapshot='{}' where exists(select 1 from um.course_publications p where p.course_id=a.course_id and p.revision=a.publication_revision and p.withdrawn);
 delete from um.course_items where draft_id=any(affected);
 update um.course_inspections set report='{"withdrawn":true}' where draft_id=any(affected);
 update um.course_drafts set status='abandoned',plan=null,prompts='{}',inputs='{}',revision=revision+1,next_step='Referência retirada. Prepare uma revisão sem os dados revogados.' where id=any(affected);
 update um.profiles set memory_epoch=memory_epoch+1 where id=owner_profile;
end $$;
do $$ declare t text; begin
 foreach t in array array['preparations','memory_items','memory_grants','memory_derivations'] loop
 execute format('alter table um.%I enable row level security',t);
 execute format('revoke all on um.%I from public,anon,authenticated',t);
 end loop;
end $$;
grant select,insert,update on um.preparations,um.memory_items,um.memory_grants to authenticated;
grant select,insert,delete on um.memory_derivations to authenticated;
create policy preparation_read on um.preparations for select to authenticated using(um.preparation_access(id));
create policy preparation_insert on um.preparations for insert to authenticated with check(um.profile_admin(profile_id) and creator_id=auth.uid() and author_id=auth.uid() and (not author_allowed or um.student_memory_access(profile_id)));
create policy preparation_update on um.preparations for update to authenticated using(um.preparation_access(id)) with check(um.preparation_access(id));
create policy memory_student on um.memory_items for all to authenticated using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id));
create policy memory_grant_student on um.memory_grants for all to authenticated using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id) and exists(select 1 from um.preparations p where p.id=preparation_id and p.author_id=memory_grants.author_id and p.purpose=memory_grants.purpose));
create policy memory_derivation_author on um.memory_derivations for all to authenticated using(exists(select 1 from um.course_drafts d where d.id=draft_id and um.course_admin(d.course_id))) with check(um.memory_derivation_allowed(item_id,draft_id));
create index preparations_profile_idx on um.preparations(profile_id);
create index memory_items_profile_idx on um.memory_items(profile_id);
create index memory_grants_item_idx on um.memory_grants(item_id);
create index memory_derivations_draft_idx on um.memory_derivations(draft_id);
revoke all on function um.student_memory_access(uuid),um.preparation_author(uuid),um.preparation_access(uuid),um.author_memory_context(uuid),um.withdraw_memory_derivatives(uuid,uuid),um.memory_derivation_allowed(uuid,uuid),um.guard_preparation(),um.memory_epoch(uuid,boolean) from public,anon;
grant execute on function um.student_memory_access(uuid),um.preparation_author(uuid),um.preparation_access(uuid),um.author_memory_context(uuid),um.withdraw_memory_derivatives(uuid,uuid),um.memory_derivation_allowed(uuid,uuid),um.memory_epoch(uuid,boolean) to authenticated;
