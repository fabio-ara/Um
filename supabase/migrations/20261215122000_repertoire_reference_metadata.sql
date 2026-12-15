alter table um.guided_references add column variant text;
create table um.repertoire_reference_relations (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 from_reference_id uuid, to_reference_id uuid, role text not null, qualifier text not null default '',
 origin jsonb not null default '{}', revision integer not null default 1,
 foreign key(profile_id,from_reference_id) references um.guided_references(profile_id,id),
 foreign key(profile_id,to_reference_id) references um.guided_references(profile_id,id),
 check(from_reference_id is not null or to_reference_id is not null)
);
create table um.repertoire_story_sources (
 id uuid primary key, profile_id uuid not null references um.profiles(id) on delete cascade,
 story_id uuid not null, batch_id uuid not null references um.repertoire_imports(id), source_key text not null,
 record_key text not null, original text not null, interpretation text not null, metadata jsonb not null,
 foreign key(profile_id,story_id) references um.repertoire_stories(profile_id,id), unique(profile_id,source_key,record_key)
);
do $$ declare t text;begin
 foreach t in array array['repertoire_reference_relations','repertoire_story_sources'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
  execute format('grant select,insert,update,delete on um.%I to authenticated',t);
  execute format('create policy private_holder on um.%I for all to authenticated using(um.private_repertoire_access(profile_id)) with check(um.private_repertoire_access(profile_id))',t);
  execute format('create trigger aab_data_epoch_guard before insert or update or delete on um.%I for each row execute function um.guard_data_epoch()',t);
 end loop;
end $$;
