-- Separate a student's edition from the immutable technical publications within it.
-- Existing publications remain one legacy edition; no progress or attempts are discarded.
create table um.course_editions (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references um.courses(id) on delete cascade,
 ordinal integer not null check (ordinal > 0),
 title text not null check (length(title) between 1 and 500),
 scope text not null default 'complete' check (scope in ('complete','focused')),
 scope_description text not null default '',
 latest_revision integer,
 created_at timestamptz not null default now(),
 unique(course_id,ordinal), unique(course_id,id)
);
insert into um.course_editions(id,course_id,ordinal,title,latest_revision)
 select id,id,1,'Edição 1',active_revision from um.courses;
alter table um.course_publications add column edition_id uuid;
alter table um.course_publications add column change_kind text not null default 'conceptual' check(change_kind in ('new_edition','editorial','conceptual'));
alter table um.course_drafts add column edition_id uuid;
alter table um.course_drafts add column change_kind text not null default 'conceptual' check(change_kind in ('new_edition','editorial','conceptual'));
alter table um.course_drafts add column change_reason text not null default '';
alter table um.course_attempts add column edition_id uuid;
update um.course_publications set edition_id=course_id;
update um.course_drafts set edition_id=course_id;
update um.course_attempts set edition_id=course_id;
alter table um.course_publications alter column edition_id set not null;
alter table um.course_drafts alter column edition_id set not null;
alter table um.course_attempts alter column edition_id set not null;
alter table um.course_publications add foreign key(course_id,edition_id) references um.course_editions(course_id,id) on delete cascade;
alter table um.course_drafts add foreign key(course_id,edition_id) references um.course_editions(course_id,id) on delete cascade;
alter table um.course_attempts add foreign key(course_id,edition_id) references um.course_editions(course_id,id) on delete cascade;
create table um.course_edition_progress (
 edition_id uuid primary key references um.course_editions(id) on delete cascade,
 course_id uuid not null references um.courses(id) on delete cascade,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 revision integer not null default 1 check(revision>0),
 data jsonb not null default '{}',
 foreign key(course_id,edition_id) references um.course_editions(course_id,id) on delete cascade
);
insert into um.course_edition_progress(edition_id,course_id,profile_id,revision,data)
 select course_id,course_id,profile_id,revision,data from um.course_progress;
-- Compatibility during the backend rollout: old callers still write the legacy edition.
create function um.initialize_course_edition() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 insert into um.course_editions(id,course_id,ordinal,title) values(new.id,new.id,1,'Edição 1');
 return new;
end $$;
create trigger initialize_course_edition after insert on um.courses for each row execute function um.initialize_course_edition();
create function um.default_course_edition() returns trigger language plpgsql set search_path=pg_catalog as $$
begin new.edition_id=coalesce(new.edition_id,new.course_id); return new; end $$;
create trigger default_publication_edition before insert on um.course_publications for each row execute function um.default_course_edition();
create trigger default_draft_edition before insert on um.course_drafts for each row execute function um.default_course_edition();
create trigger default_attempt_edition before insert on um.course_attempts for each row execute function um.default_course_edition();
create function um.bridge_legacy_course_progress() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 insert into um.course_edition_progress(edition_id,course_id,profile_id,revision,data) values(new.course_id,new.course_id,new.profile_id,new.revision,new.data)
 on conflict(edition_id) do update set revision=excluded.revision,data=excluded.data;
 return new;
end $$;
create trigger bridge_legacy_course_progress after insert or update on um.course_progress for each row execute function um.bridge_legacy_course_progress();
alter table um.course_editions enable row level security;
alter table um.course_edition_progress enable row level security;
revoke all on um.course_editions,um.course_edition_progress from public,anon,authenticated;
grant select,insert,update on um.course_editions to authenticated;
grant select,insert,update,delete on um.course_edition_progress to authenticated;
create policy course_editions_read on um.course_editions for select to authenticated using(um.course_access(course_id));
create policy course_editions_insert on um.course_editions for insert to authenticated with check(um.course_admin(course_id));
create policy course_editions_update on um.course_editions for update to authenticated using(um.course_admin(course_id)) with check(um.course_admin(course_id));
create policy edition_progress_access on um.course_edition_progress for all to authenticated
 using(um.course_access(course_id)) with check(um.course_access(course_id) and exists(select 1 from um.courses c where c.id=course_edition_progress.course_id and c.profile_id=course_edition_progress.profile_id));
create index course_edition_progress_course_idx on um.course_edition_progress(course_id);
create index course_publication_edition_idx on um.course_publications(edition_id,revision);
create index course_attempt_edition_idx on um.course_attempts(edition_id,created_at);
revoke all on function um.initialize_course_edition(),um.default_course_edition(),um.bridge_legacy_course_progress() from public,anon,authenticated;
