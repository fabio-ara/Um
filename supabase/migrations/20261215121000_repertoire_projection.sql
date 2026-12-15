-- One projection for the holder's preview and the author's actual context.
-- The internal function has no public execution grant; wrappers enforce identity.
create function um.project_selected_memory(target uuid,selection jsonb) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'revision',m.revision,'kind',m.kind,'state',m.semantic_state,'value',m.value,'provenance',m.provenance) order by m.id),'[]'::jsonb)
 from um.preparations p join um.memory_items m on m.profile_id=p.profile_id
 where p.id=target and exists(select 1 from jsonb_array_elements(selection) s where s->>'itemId'=m.id::text and (s->>'revision')::integer=m.revision)
 and not m.private_only and m.question_key<>'QFP-15' and m.semantic_state='answered' and um.guided_memory_eligible(m.id)
 and (coalesce(m.provenance->>'purpose','') not in ('explanation_preferences','chosen_excerpt') or m.provenance->>'preparationId'=p.id::text)
 and not exists(select 1 from jsonb_array_elements(coalesce(m.provenance->'contextDependencies','[]')) d where not exists(
  select 1 from jsonb_array_elements(selection) s join um.memory_items dependency on dependency.id=(s->>'itemId')::uuid
  where s->>'itemId'=d->>'itemId' and (s->>'revision')::integer=(d->>'revision')::integer and dependency.revision=(d->>'revision')::integer
  and dependency.profile_id=p.profile_id and not dependency.private_only and dependency.semantic_state='answered' and um.guided_memory_eligible(dependency.id)))
$$;
revoke all on function um.project_selected_memory(uuid,jsonb) from public,anon,authenticated;
create or replace function um.author_memory_context(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; selection jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('itemId',g.item_id,'revision',g.item_revision)),'[]') into selection from um.memory_grants g
 where g.preparation_id=p.id and g.active and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose and g.recipient='chatgpt';
 return um.project_selected_memory(target,selection);
end $$;
create function um.preparation_memory_preview(target uuid,selection jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; begin
 select * into p from um.preparations where id=target;
 if not found or not um.student_memory_access(p.profile_id) then raise exception 'CONTEXT_FORBIDDEN';end if;
 if jsonb_array_length(selection)>100 then raise exception 'TOO_MANY_REFERENCES';end if;
 return um.project_selected_memory(target,selection);
end $$;
revoke all on function um.preparation_memory_preview(uuid,jsonb) from public,anon;
grant execute on function um.preparation_memory_preview(uuid,jsonb) to authenticated;
create function um.guard_excerpt_purpose() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.active and exists(select 1 from um.memory_items m where m.id=new.item_id and m.provenance->>'purpose'='chosen_excerpt' and m.provenance->>'preparationId'<>new.preparation_id::text) then raise exception 'EXCERPT_PURPOSE_MISMATCH';end if;
 return new;
end $$;
create trigger excerpt_purpose before insert or update on um.memory_grants for each row execute function um.guard_excerpt_purpose();
revoke all on function um.guard_excerpt_purpose() from public,anon,authenticated;
create function um.bump_private_story_epoch() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin update um.profiles set memory_epoch=memory_epoch+1 where id=coalesce(new.profile_id,old.profile_id);if tg_op='DELETE' then return old;end if;return new;end $$;
create trigger story_epoch after insert or update or delete on um.repertoire_stories for each row execute function um.bump_private_story_epoch();
create trigger reference_detail_epoch after insert or update or delete on um.repertoire_reference_details for each row execute function um.bump_private_story_epoch();
revoke all on function um.bump_private_story_epoch() from public,anon,authenticated;
