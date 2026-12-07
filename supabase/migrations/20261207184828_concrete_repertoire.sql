-- Additive metadata only: no QFP/RG answer, grant, course or queue is rewritten.
alter table um.guided_references add column collection_id text;
alter table um.guided_references add column reference_revision integer not null default 0 check(reference_revision>=0);
alter table um.guided_references add constraint concrete_reference_context check(bank_id<>'UM-REPERTORIO-CONCRETO-20261207' or bank_version=2 and collection_id is not null);
create function um.guard_guided_reference_identity() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if row(new.id,new.profile_id,new.theme_id,new.bank_id,new.bank_version,new.collection_id) is distinct from row(old.id,old.profile_id,old.theme_id,old.bank_id,old.bank_version,old.collection_id) then raise exception 'GUIDED_IDENTITY_IMMUTABLE';end if;
 return new;
end $$;
create trigger guided_reference_identity before update on um.guided_references for each row execute function um.guard_guided_reference_identity();
revoke all on function um.guard_guided_reference_identity() from public,anon,authenticated;

create or replace function um.guided_memory_eligible(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.memory_items m where m.id=target and (m.guided_reference_id is null or (
  m.guided_active and exists(select 1 from um.guided_references r where r.id=m.guided_reference_id and r.deleted_at is null and not r.private_only and (
   (r.bank_id='UM-REPERTORIO-CONCRETO-20261207' and r.bank_version=2
    and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=r.id and pref.guided_active and pref.semantic_state='answered' and pref.provenance->>'questionId'='common.use_preference' and pref.value='"no"'::jsonb))
   or (r.bank_id<>'UM-REPERTORIO-CONCRETO-20261207'
    and exists(select 1 from um.memory_items label where label.guided_reference_id=r.id and label.provenance->>'questionId'='RGC-001' and label.semantic_state='answered' and not label.private_only)
    and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=r.id and pref.semantic_state='answered' and pref.guided_active and
     (pref.provenance->>'questionId'='RGC-006' and pref.value='"nao"'::jsonb or pref.provenance->>'questionId'='RPE-010' and pref.value ? 'nenhuma')))
  ))
 )))
$$;
