-- Additive guided capture. Existing stories, references and declarations retain their identities.
create table um.repertoire_fichas (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 origin text not null check(origin in ('reference','story','memory','self')), source_id uuid not null,
 type_id text not null, variant text, revision integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 unique(profile_id,id), unique(profile_id,origin,source_id)
);
create table um.repertoire_occasions (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 ficha_id uuid not null, label text not null default '', kind text not null default 'event' check(kind in ('event','habit','phase','change')),
 time jsonb not null default '{"expression":""}', parent_id uuid, revision integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 unique(profile_id,id), foreign key(profile_id,ficha_id) references um.repertoire_fichas(profile_id,id) on delete cascade,
 foreign key(profile_id,parent_id) references um.repertoire_occasions(profile_id,id) deferrable initially deferred
);
create table um.repertoire_questions (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 ficha_id uuid, occasion_id uuid, type_id text, scope text not null check(scope in ('focus','ficha','type','profile')),
 prompt text not null check(length(trim(prompt)) between 1 and 2000), answer_type text not null check(answer_type in ('text','time','reference','choices','rows','ordered')),
 options jsonb not null default '[]', reference_kind text, revision integer not null default 1, archived boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(profile_id,id), foreign key(profile_id,ficha_id) references um.repertoire_fichas(profile_id,id) on delete cascade,
 foreign key(profile_id,occasion_id) references um.repertoire_occasions(profile_id,id)
);
create table um.repertoire_answers (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade, ficha_id uuid not null,
 question_id text not null, question_version integer not null, question_snapshot jsonb not null,
 value jsonb not null, original jsonb not null, state text not null check(state in ('answered','unknown','skipped','unanswered')),
 occasion_id uuid, parent_id uuid, predecessor_id uuid,
 nature text not null default 'memory' check(nature in ('memory','hypothesis','reported','interpretation','unspecified','study')),
 certainty text not null default '', time jsonb not null default '{"expression":""}', revision integer not null default 1, removed_with uuid,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
 unique(profile_id,id), foreign key(profile_id,ficha_id) references um.repertoire_fichas(profile_id,id) on delete cascade,
 foreign key(profile_id,occasion_id) references um.repertoire_occasions(profile_id,id),
 foreign key(profile_id,parent_id) references um.repertoire_answers(profile_id,id) deferrable initially deferred,
 foreign key(profile_id,predecessor_id) references um.repertoire_answers(profile_id,id) deferrable initially deferred
);
create index repertoire_answers_ficha on um.repertoire_answers(profile_id,ficha_id,created_at,id);
create table um.repertoire_participations (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade, answer_id uuid not null, reference_id uuid not null,
 role text not null default '', direction text not null default 'with' check(direction in ('to','from','with')),
 expression text not null default '', time jsonb not null default '{"expression":""}', anchor jsonb,
 revision integer not null default 1, deleted_at timestamptz,
 unique(profile_id,id), foreign key(profile_id,answer_id) references um.repertoire_answers(profile_id,id) on delete cascade,
 foreign key(profile_id,reference_id) references um.guided_references(profile_id,id)
);
create index repertoire_participations_inverse on um.repertoire_participations(profile_id,reference_id) where deleted_at is null;
create table um.repertoire_ficha_history (
 profile_id uuid not null references um.profiles(id) on delete cascade, kind text not null, record_id uuid not null,
 revision integer not null, snapshot jsonb not null, recorded_at timestamptz not null default now(), primary key(kind,record_id,revision)
);
create table um.repertoire_ficha_excerpt_sources (
 profile_id uuid not null references um.profiles(id) on delete cascade, item_id uuid not null references um.memory_items(id) on delete cascade,
 source_kind text not null check(source_kind in ('answer','occasion','question','reference','story','memory')), source_id uuid not null, source_revision integer not null,
 preparation_id uuid not null references um.preparations(id) on delete cascade, primary key(item_id,source_kind,source_id)
);
create index repertoire_ficha_excerpt_origin on um.repertoire_ficha_excerpt_sources(profile_id,source_kind,source_id);
do $$ declare t text; begin
 foreach t in array array['repertoire_fichas','repertoire_occasions','repertoire_questions','repertoire_answers','repertoire_participations','repertoire_ficha_history','repertoire_ficha_excerpt_sources'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on um.%I to authenticated',t);
  execute format('create policy private_holder on um.%I for all to authenticated using(um.private_repertoire_access(profile_id)) with check(um.private_repertoire_access(profile_id))',t);
  execute format('create trigger aab_data_epoch_guard before insert or update or delete on um.%I for each row execute function um.guard_data_epoch()',t);
  if t not in ('repertoire_ficha_history','repertoire_ficha_excerpt_sources') then
   execute format('create trigger ficha_epoch after insert or update or delete on um.%I for each row execute function um.bump_private_story_epoch()',t);
  end if;
 end loop;
end $$;
create function um.withdraw_ficha_source(p uuid,k text,target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare item uuid; begin
 for item in select item_id from um.repertoire_ficha_excerpt_sources where profile_id=p and source_kind=k and source_id=target loop
  perform um.withdraw_memory_derivatives(item);
  update um.memory_items set private_only=true,revision=revision+1,updated_at=now() where id=item;
 end loop;
end $$;
revoke all on function um.withdraw_ficha_source(uuid,text,uuid) from public,anon,authenticated;
create function um.ficha_history_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare kind text:=tg_argv[0]; begin
 if new.profile_id<>old.profile_id or new.id<>old.id then raise exception 'FICHA_ORIGIN_IMMUTABLE';end if;
 if tg_table_name='repertoire_answers' then
  if new.original is distinct from old.original then raise exception 'FICHA_ORIGINAL_IMMUTABLE';end if;
 end if;
 if new.revision<>old.revision then
  insert into um.repertoire_ficha_history(profile_id,kind,record_id,revision,snapshot) values(old.profile_id,kind,old.id,old.revision,to_jsonb(old)) on conflict do nothing;
  perform um.withdraw_ficha_source(old.profile_id,kind,old.id);
 end if;
 return new;
end $$;
create trigger ficha_history before update on um.repertoire_answers for each row execute function um.ficha_history_change('answer');
create trigger ficha_history before update on um.repertoire_occasions for each row execute function um.ficha_history_change('occasion');
create trigger ficha_history before update on um.repertoire_questions for each row execute function um.ficha_history_change('question');
revoke all on function um.ficha_history_change() from public,anon,authenticated;
create function um.ficha_existing_source_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_table_name='repertoire_stories' then
  if new.revision<>old.revision then perform um.withdraw_ficha_source(old.profile_id,'story',old.id);end if;
 elsif tg_table_name='guided_references' then
  if new.reference_revision<>old.reference_revision or new.deleted_at is distinct from old.deleted_at then perform um.withdraw_ficha_source(old.profile_id,'reference',old.id);end if;
 elsif tg_table_name='memory_items' then
  if new.revision<>old.revision then perform um.withdraw_ficha_source(old.profile_id,'memory',old.id);end if;
 end if;return new;
end $$;
create trigger ficha_existing_source after update on um.repertoire_stories for each row execute function um.ficha_existing_source_change();
create trigger ficha_existing_source after update on um.guided_references for each row execute function um.ficha_existing_source_change();
create trigger ficha_existing_source after update on um.memory_items for each row execute function um.ficha_existing_source_change();
revoke all on function um.ficha_existing_source_change() from public,anon,authenticated;
-- The existing identity item is a compatibility projection of the current name.
-- Name edits from older clients keep the guided answer current and its original immutable.
create function um.ficha_reference_label_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.value is distinct from old.value and new.provenance->>'questionId' in ('identity.label','RGC-001') then
  update um.repertoire_answers a set value=new.value,revision=a.revision+1,updated_at=now()
  from um.repertoire_fichas f where a.ficha_id=f.id and f.profile_id=new.profile_id and f.origin='reference' and f.source_id=new.guided_reference_id
  and a.question_id='identity.label' and a.deleted_at is null and a.value is distinct from new.value;
 end if;return new;
end $$;
create trigger ficha_reference_label after update on um.memory_items for each row execute function um.ficha_reference_label_change();
revoke all on function um.ficha_reference_label_change() from public,anon,authenticated;
