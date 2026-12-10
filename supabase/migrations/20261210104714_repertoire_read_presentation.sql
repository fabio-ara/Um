-- Reading arrangements belong only to the student. Original answers and grants
-- are untouched; authoring context does not read this table.
create table um.repertoire_read_links (
 profile_id uuid not null references um.profiles(id) on delete cascade,
 source_item_id uuid primary key references um.memory_items(id) on delete cascade,
 source_revision integer not null check(source_revision>0),
 target_reference_id uuid references um.guided_references(id) on delete cascade,
 target_label_id uuid references um.memory_items(id) on delete cascade,
 target_label_revision integer,
 decision text not null check(decision in ('together','separate')),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((decision='separate' and target_reference_id is null and target_label_id is null and target_label_revision is null)
   or (decision='together' and target_reference_id is not null and target_label_id is not null and target_label_revision>0))
);
alter table um.repertoire_read_links enable row level security;
grant select,insert,update,delete on um.repertoire_read_links to authenticated;
create policy repertoire_read_links_student on um.repertoire_read_links for all to authenticated
 using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id));
