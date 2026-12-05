-- Retire the indivisible context at the database boundary, even for a direct
-- authorized insertion. Additional individual references do not revoke peers.
create or replace function um.guard_memory_reference() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare parent um.memory_items; child um.memory_items;begin
 if not um.student_memory_access(new.profile_id) then raise exception 'MEMORY_REFERENCE_SCOPE';end if;
 perform um.memory_epoch(new.profile_id,true);
 select * into parent from um.memory_items where id=new.parent_id;
 select * into child from um.memory_items where id=new.item_id;
 if parent.profile_id is distinct from new.profile_id or child.profile_id is distinct from new.profile_id
 or parent.revision<>new.parent_revision or parent.semantic_state<>'answered' or parent.kind<>'repertoire'
 or parent.question_key not like 'QFP-%' or parent.question_key in('QFP-00','QFP-15') or parent.question_key like 'QFP-14%'
 or child.question_key<>'reference:'||child.id or child.kind<>'repertoire'
 then raise exception 'MEMORY_REFERENCE_SCOPE';end if;
 if not exists(select 1 from um.memory_references where parent_id=parent.id) then perform um.withdraw_memory_derivatives_internal(parent.id);end if;
 return new;
end $$;
create or replace function um.guard_reference_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform um.memory_epoch(new.profile_id,true);
 if new.active and exists(select 1 from um.memory_references where parent_id=new.item_id) then raise exception 'AUTHORIZE_INDIVIDUAL_REFERENCES';end if;
 return new;
end $$;
