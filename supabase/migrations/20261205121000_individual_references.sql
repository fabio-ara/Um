-- Each confirmed reference has a stable memory identity. The original account
-- remains unchanged and is no longer exportable as an indivisible bundle.
create table um.memory_references(
 item_id uuid primary key references um.memory_items(id) on delete cascade,
 parent_id uuid not null references um.memory_items(id) on delete cascade,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 parent_revision integer not null check(parent_revision>0),
 confirmed_at timestamptz not null default now(),
 check(item_id<>parent_id)
);
create index memory_references_parent on um.memory_references(parent_id);
create index memory_references_profile on um.memory_references(profile_id);
alter table um.memory_references enable row level security;
revoke all on um.memory_references from public,anon,authenticated;
grant select,insert on um.memory_references to authenticated;
create policy memory_reference_student on um.memory_references for all to authenticated
 using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id));

create function um.guard_memory_reference() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare parent um.memory_items; child um.memory_items;begin
 select * into parent from um.memory_items where id=new.parent_id;
 select * into child from um.memory_items where id=new.item_id;
 if not um.student_memory_access(new.profile_id) or parent.profile_id is distinct from new.profile_id or child.profile_id is distinct from new.profile_id
 or parent.revision<>new.parent_revision or parent.semantic_state<>'answered' or parent.kind<>'repertoire'
 or parent.question_key not like 'QFP-%' or parent.question_key in('QFP-00','QFP-15') or parent.question_key like 'QFP-14%'
 or child.question_key<>'reference:'||child.id or child.kind<>'repertoire'
 then raise exception 'MEMORY_REFERENCE_SCOPE';end if;
 return new;
end $$;
create trigger memory_reference_scope before insert on um.memory_references for each row execute function um.guard_memory_reference();

create function um.guard_reference_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.active and exists(select 1 from um.memory_references where parent_id=new.item_id) then raise exception 'AUTHORIZE_INDIVIDUAL_REFERENCES';end if;
 return new;
end $$;
create trigger reference_grant_scope before insert or update on um.memory_grants for each row execute function um.guard_reference_grant();

create function um.invalidate_separated_references() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare child uuid;begin
 if tg_op='UPDATE' and new.value is not distinct from old.value and new.semantic_state=old.semantic_state and new.private_only=old.private_only then return new;end if;
 for child in select r.item_id from um.memory_references r join um.memory_items m on m.id=r.item_id where r.parent_id=old.id and m.semantic_state<>'deleted' loop
  perform um.withdraw_memory_derivatives_internal(child);
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1,updated_at=now() where id=child;
 end loop;
 if tg_op='DELETE' then
  delete from um.memory_items where id in(select item_id from um.memory_references where parent_id=old.id);
  return old;
 end if;
 return new;
end $$;
create trigger separated_references_changed before update or delete on um.memory_items for each row execute function um.invalidate_separated_references();
revoke all on function um.guard_memory_reference(),um.guard_reference_grant(),um.invalidate_separated_references() from public,anon,authenticated;
