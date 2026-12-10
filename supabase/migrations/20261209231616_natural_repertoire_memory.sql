-- Preserve QFP, RG and RC declarations, revisions and grants. Presentation is a
-- deterministic projection; the original bank remains the editing contract.
create or replace function um.guided_memory_eligible(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.memory_items m where m.id=target and (m.guided_reference_id is null or (
  m.guided_active and exists(select 1 from um.guided_references r where r.id=m.guided_reference_id and r.deleted_at is null and not r.private_only and (
   (r.bank_id='UM-REPERTORIO-CONCRETO-20261207' and r.bank_version=2
    and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=r.id and pref.guided_active and pref.semantic_state='answered' and pref.provenance->>'questionId'='common.use_preference' and pref.value='"no"'::jsonb))
   or (r.bank_id='UM-REPERTORIO-NATURAL-20261209' and r.bank_version=1)
   or (r.bank_id not in ('UM-REPERTORIO-CONCRETO-20261207','UM-REPERTORIO-NATURAL-20261209')
    and exists(select 1 from um.memory_items label where label.guided_reference_id=r.id and label.provenance->>'questionId'='RGC-001' and label.semantic_state='answered' and not label.private_only)
    and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=r.id and pref.semantic_state='answered' and pref.guided_active and
     (pref.provenance->>'questionId'='RGC-006' and pref.value='"nao"'::jsonb or pref.provenance->>'questionId'='RPE-010' and pref.value ? 'nenhuma')))
  ))
 )))
$$;

alter table um.preparations add column memory_planning_required boolean not null default false;
alter table um.preparations alter column memory_planning_required set default true;

-- Every derivative carries its own complete, exact authorization dependencies.
create function um.memory_plan_context_allowed(preparation uuid,dependencies jsonb) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select (um.preparation_author(preparation) or exists(select 1 from um.preparations p where p.id=preparation and um.student_memory_access(p.profile_id)))
 and not exists(select 1 from jsonb_array_elements(dependencies) d where not exists(
  select 1 from um.preparations p join um.memory_grants g on g.preparation_id=p.id join um.memory_items m on m.id=g.item_id
  where p.id=preparation and p.author_allowed and g.item_id=(d->>'itemId')::uuid and g.item_revision=(d->>'revision')::int and m.revision=g.item_revision
   and g.active and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt' and m.semantic_state='answered' and not m.private_only and um.guided_memory_eligible(m.id)))
$$;
revoke all on function um.memory_plan_context_allowed(uuid,jsonb) from public,anon;
grant execute on function um.memory_plan_context_allowed(uuid,jsonb) to authenticated;

create table um.memory_plans(
 preparation_id uuid primary key references um.preparations(id) on delete cascade,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 revision integer not null default 1 check(revision>0),body jsonb not null,context jsonb not null default '[]' check(jsonb_typeof(context)='array'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade
);
create table um.memory_plan_history(
 preparation_id uuid not null references um.memory_plans(preparation_id) on delete cascade,profile_id uuid not null references um.profiles(id) on delete cascade,
 revision integer not null check(revision>0),body jsonb not null,context jsonb not null,created_at timestamptz not null default now(),primary key(preparation_id,revision),
 foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade
);
create table um.memory_plan_records(
 preparation_id uuid not null references um.memory_plans(preparation_id) on delete cascade,profile_id uuid not null references um.profiles(id) on delete cascade,
 kind text not null check(kind in ('target','association')),id uuid not null,revision integer not null check(revision>0),plan_revision integer not null,
 body jsonb not null,context jsonb not null check(jsonb_typeof(context)='array'),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 primary key(preparation_id,kind,id),foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade
);
create table um.memory_plan_record_history(
 preparation_id uuid not null references um.memory_plans(preparation_id) on delete cascade,profile_id uuid not null references um.profiles(id) on delete cascade,
 kind text not null check(kind in ('target','association')),id uuid not null,revision integer not null,plan_revision integer not null,
 body jsonb not null,context jsonb not null,created_at timestamptz not null default now(),primary key(preparation_id,kind,id,revision),
 foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade
);
do $$ declare t text;begin
 foreach t in array array['memory_plans','memory_plan_history','memory_plan_records','memory_plan_record_history'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update on um.%I to authenticated',t);
  execute format('create policy plan_read on um.%I for select to authenticated using(um.memory_plan_context_allowed(preparation_id,context))',t);
  execute format('create policy plan_insert on um.%I for insert to authenticated with check(um.preparation_author(preparation_id) and um.memory_plan_context_allowed(preparation_id,context))',t);
  execute format('create policy plan_update on um.%I for update to authenticated using(um.preparation_author(preparation_id) and um.memory_plan_context_allowed(preparation_id,context)) with check(um.preparation_author(preparation_id) and um.memory_plan_context_allowed(preparation_id,context))',t);
  execute format('create index on um.%I(profile_id)',t);
 end loop;
end $$;

-- Scrub only derivatives of the withdrawn grant, including their saved history.
create function um.withdraw_memory_plan_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.active and (not new.active or new.item_revision<>old.item_revision) then
  update um.memory_plans set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id));
  update um.memory_plan_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id));
  update um.memory_plan_records set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id));
  update um.memory_plan_record_history set body='{"withdrawn":true}' where preparation_id=old.preparation_id and context @> jsonb_build_array(jsonb_build_object('itemId',old.item_id));
 end if;return new;
end $$;
create trigger memory_plan_grant_withdrawal after update on um.memory_grants for each row execute function um.withdraw_memory_plan_grant();
revoke all on function um.withdraw_memory_plan_grant() from public,anon,authenticated;
