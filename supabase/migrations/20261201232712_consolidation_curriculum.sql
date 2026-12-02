-- Public curricular structure only: no profiles, answers or personal explanations.
create table um.curriculum_versions (
 id uuid primary key default gen_random_uuid(),
 identity_hash text not null unique check(identity_hash ~ '^[a-f0-9]{64}$'),
 definition_hash text not null check(definition_hash ~ '^[a-f0-9]{64}$'),
 objective jsonb not null,
 sources jsonb not null,
 blocks jsonb not null,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
alter table um.curriculum_versions enable row level security;
revoke all on um.curriculum_versions from public,anon,authenticated;
grant select,insert on um.curriculum_versions to authenticated;
create policy curriculum_read on um.curriculum_versions for select to authenticated using(um.session_valid());
create policy curriculum_insert on um.curriculum_versions for insert to authenticated with check(um.session_valid() and created_by=auth.uid());
-- Bridge publication made by the previous backend during a rolling deployment.
create function um.track_edition_publication() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 update um.course_editions set latest_revision=greatest(coalesce(latest_revision,0),new.revision) where id=new.edition_id and course_id=new.course_id;
 return new;
end $$;
create trigger track_edition_publication after insert on um.course_publications for each row execute function um.track_edition_publication();
revoke all on function um.track_edition_publication() from public,anon,authenticated;
