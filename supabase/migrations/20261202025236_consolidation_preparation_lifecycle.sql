-- One durable preparation mirrors the actual authoring lifecycle. Status is
-- derived from saved drafts/publications rather than left at its initial value.
create function um.refresh_preparation_lifecycle(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare prep uuid; draft um.course_drafts; published boolean; state text; next_action text;begin
 select preparation_id into prep from um.courses where id=target;
 if prep is null then return;end if;
 select * into draft from um.course_drafts where course_id=target order by (status in ('writing','reviewing')) desc,created_at desc,id desc limit 1;
 if draft.id is null then return;end if;
 select exists(select 1 from um.course_publications where course_id=target and not withdrawn) into published;
 state=case when draft.status in ('writing','reviewing') then draft.status when published then 'published' else 'paused' end;
 next_action=case when draft.status in ('writing','reviewing') then draft.next_step when published then 'Edição disponível no índice do curso.' else 'Preparação pausada. Retome a autoria com as referências autorizadas.' end;
 update um.preparations set status=state,next_step=next_action,revision=revision+1,updated_at=now() where id=prep and (status is distinct from state or next_step is distinct from next_action);
end $$;
create function um.course_preparation_lifecycle() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform um.refresh_preparation_lifecycle(new.course_id);return new;
end $$;
revoke all on function um.refresh_preparation_lifecycle(uuid),um.course_preparation_lifecycle() from public,anon,authenticated;
create trigger course_preparation_lifecycle after insert or update of status,next_step on um.course_drafts for each row execute function um.course_preparation_lifecycle();
do $$ declare c record;begin for c in select id from um.courses where preparation_id is not null loop perform um.refresh_preparation_lifecycle(c.id);end loop;end $$;
