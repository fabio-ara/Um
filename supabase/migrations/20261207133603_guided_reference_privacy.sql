alter table um.guided_references add column private_only boolean not null default false;
create or replace function um.guided_memory_eligible(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.memory_items m where m.id=target and (m.guided_reference_id is null or (
  m.guided_active and exists(select 1 from um.guided_references r where r.id=m.guided_reference_id and r.deleted_at is null and not r.private_only)
  and exists(select 1 from um.memory_items label where label.guided_reference_id=m.guided_reference_id and label.provenance->>'questionId'='RGC-001' and label.semantic_state='answered' and not label.private_only)
  and not exists(select 1 from um.memory_items pref where pref.guided_reference_id=m.guided_reference_id and pref.semantic_state='answered' and pref.guided_active and
    (pref.provenance->>'questionId'='RGC-006' and pref.value='"nao"'::jsonb or pref.provenance->>'questionId'='RPE-010' and pref.value ? 'nenhuma'))
 )))
$$;
