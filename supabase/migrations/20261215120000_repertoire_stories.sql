-- Private narrative storage; existing declarations, grants and identities are unchanged.
create table um.repertoire_imports (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 document_key text not null, payload jsonb not null, manifest jsonb not null default '{}',
 revision integer not null default 1, undone_at timestamptz, created_at timestamptz not null default now(),
 unique(profile_id,document_key), unique(profile_id,id)
);
create table um.repertoire_stories (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 title text not null default '', body text not null check(length(body)<=2000000), original text not null,
 nature text not null default 'memory' check(nature in ('memory','hypothesis','reported','interpretation','unspecified')),
 time_expression text not null default '', metadata jsonb not null default '{}',
 revision integer not null default 1, deleted_at timestamptz,
 batch_id uuid references um.repertoire_imports(id), origin_key text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(profile_id,id), unique(profile_id,origin_key)
);
create table um.repertoire_story_history (
 profile_id uuid not null references um.profiles(id) on delete cascade,
 story_id uuid not null references um.repertoire_stories(id) on delete cascade,
 revision integer not null, snapshot jsonb not null, recorded_at timestamptz not null default now(), primary key(story_id,revision)
);
create table um.repertoire_reference_details (
 profile_id uuid not null references um.profiles(id) on delete cascade,
 reference_id uuid primary key references um.guided_references(id) on delete cascade,
 kind text not null, aliases jsonb not null default '[]', description text not null default '',
 metadata jsonb not null default '{}', revision integer not null default 1,
 foreign key(profile_id,reference_id) references um.guided_references(profile_id,id)
);
create table um.repertoire_story_links (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 story_id uuid not null, reference_id uuid not null, role text not null default '', expression text not null default '',
 anchor jsonb, state text not null default 'linked' check(state in ('linked','uncertain')),
 foreign key(profile_id,story_id) references um.repertoire_stories(profile_id,id) on delete cascade,
 foreign key(profile_id,reference_id) references um.guided_references(profile_id,id), unique(story_id,id)
);
create index repertoire_story_links_reference on um.repertoire_story_links(profile_id,reference_id);
create table um.repertoire_excerpt_sources (
 profile_id uuid not null references um.profiles(id) on delete cascade,
 item_id uuid primary key references um.memory_items(id) on delete cascade,
 story_id uuid not null, story_revision integer not null,
 preparation_id uuid not null references um.preparations(id) on delete cascade,
 foreign key(profile_id,story_id) references um.repertoire_stories(profile_id,id)
);
create function um.private_repertoire_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.profile_holder(target) and coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
$$;
revoke all on function um.private_repertoire_access(uuid) from public,anon;
grant execute on function um.private_repertoire_access(uuid) to authenticated;
do $$ declare t text; begin
 foreach t in array array['repertoire_imports','repertoire_stories','repertoire_story_history','repertoire_reference_details','repertoire_story_links','repertoire_excerpt_sources'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on um.%I to authenticated',t);
  execute format('create policy private_holder on um.%I for all to authenticated using(um.private_repertoire_access(profile_id)) with check(um.private_repertoire_access(profile_id))',t);
  execute format('create trigger aab_data_epoch_guard before insert or update or delete on um.%I for each row execute function um.guard_data_epoch()',t);
 end loop;
end $$;
create function um.repertoire_story_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare item uuid;
begin
 if new.profile_id<>old.profile_id or new.original<>old.original or new.origin_key is distinct from old.origin_key or new.batch_id is distinct from old.batch_id then raise exception 'STORY_ORIGIN_IMMUTABLE';end if;
 if new.revision<>old.revision then
  insert into um.repertoire_story_history(profile_id,story_id,revision,snapshot) values(old.profile_id,old.id,old.revision,to_jsonb(old)) on conflict do nothing;
  for item in select item_id from um.repertoire_excerpt_sources where story_id=old.id loop
   perform um.withdraw_memory_derivatives(item);
   update um.memory_items set private_only=true,revision=revision+1,updated_at=now() where id=item;
  end loop;
 end if;
 return new;
end $$;
create trigger repertoire_story_change before update on um.repertoire_stories for each row execute function um.repertoire_story_change();
revoke all on function um.repertoire_story_change() from public,anon,authenticated;
