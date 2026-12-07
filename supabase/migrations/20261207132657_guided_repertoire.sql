-- Additive: QFP answers, grants, editions and offline intentions keep their identity.
create table um.guided_references (
 id uuid primary key,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 theme_id text,
 bank_id text not null,
 bank_version integer not null check(bank_version>0),
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 unique(profile_id,id)
);
alter table um.guided_references enable row level security;
revoke all on um.guided_references from public,anon,authenticated;
grant select,insert,update on um.guided_references to authenticated;
create policy guided_reference_student on um.guided_references for all to authenticated
 using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id));
create index guided_references_profile on um.guided_references(profile_id,created_at,id);
alter table um.memory_items add column guided_reference_id uuid;
alter table um.memory_items add column guided_active boolean not null default true;
alter table um.memory_items add constraint guided_reference_owner foreign key(profile_id,guided_reference_id) references um.guided_references(profile_id,id) on delete cascade;
create index guided_memory_reference on um.memory_items(guided_reference_id) where guided_reference_id is not null;

create table um.guided_answer_history (
 item_id uuid not null references um.memory_items(id) on delete cascade,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 revision integer not null,
 state text not null,
 value jsonb,
 provenance jsonb not null,
 recorded_at timestamptz not null default now(),
 primary key(item_id,revision)
);
alter table um.guided_answer_history enable row level security;
revoke all on um.guided_answer_history from public,anon,authenticated;
grant select on um.guided_answer_history to authenticated;
create policy guided_history_student on um.guided_answer_history for select to authenticated using(um.student_memory_access(profile_id));

create function um.guided_memory_history() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.guided_reference_id is null then return new;end if;
 if new.guided_reference_id is distinct from old.guided_reference_id or new.profile_id<>old.profile_id or new.question_key<>old.question_key then raise exception 'GUIDED_IDENTITY_IMMUTABLE';end if;
 if new.semantic_state='deleted' then delete from um.guided_answer_history where item_id=old.id;
 elsif new.revision<>old.revision then
  insert into um.guided_answer_history(item_id,profile_id,revision,state,value,provenance) values(old.id,old.profile_id,old.revision,old.semantic_state,old.value,old.provenance) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger guided_memory_history before update on um.memory_items for each row execute function um.guided_memory_history();
revoke all on function um.guided_memory_history() from public,anon,authenticated;

-- Server/bank guards are shared by grants, context and derivatives, including
-- direct publication. A saved preference never becomes a sharing permission.
create function um.guided_memory_eligible(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.memory_items m where m.id=target and (m.guided_reference_id is null or (
  m.guided_active and exists(select 1 from um.guided_references r where r.id=m.guided_reference_id and r.deleted_at is null)
  and exists(select 1 from um.memory_items label where label.guided_reference_id=m.guided_reference_id and label.provenance->>'questionId'='RGC-001' and label.semantic_state='answered' and not label.private_only)
  and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=m.guided_reference_id and pref.semantic_state='answered' and pref.guided_active and
    (pref.provenance->>'questionId'='RGC-006' and pref.value='"nao"'::jsonb or pref.provenance->>'questionId'='RPE-010' and pref.value ? 'nenhuma'))
 )))
$$;
revoke all on function um.guided_memory_eligible(uuid) from public,anon;
grant execute on function um.guided_memory_eligible(uuid) to authenticated;

create function um.guard_guided_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.active and not um.guided_memory_eligible(new.item_id) then raise exception 'GUIDED_REFERENCE_UNAVAILABLE';end if;
 return new;
end $$;
create trigger guided_grant_scope before insert or update on um.memory_grants for each row execute function um.guard_guided_grant();
revoke all on function um.guard_guided_grant() from public,anon,authenticated;

create or replace function um.author_memory_context(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; result jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'revision',m.revision,'kind',m.kind,'state',m.semantic_state,'value',m.value,'provenance',m.provenance) order by m.id),'[]'::jsonb)
 into result from um.memory_items m join um.memory_grants g on g.item_id=m.id and g.preparation_id=p.id
 where g.active and not m.private_only and m.question_key<>'QFP-15' and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and g.item_revision=m.revision and m.semantic_state='answered' and um.guided_memory_eligible(m.id);
 return result;
end $$;
create or replace function um.memory_derivation_allowed(item uuid,draft uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.course_drafts d join um.courses c on c.id=d.course_id join um.preparations p on p.id=c.preparation_id join um.memory_grants g on g.preparation_id=p.id join um.memory_items m on m.id=g.item_id
 where d.id=draft and g.item_id=item and g.active and g.item_revision=m.revision and g.profile_id=c.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and um.preparation_author(p.id) and m.semantic_state='answered' and not m.private_only and um.guided_memory_eligible(m.id))
$$;
