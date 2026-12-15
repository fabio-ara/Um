alter table um.repertoire_story_links add column direction text not null default 'with' check(direction in ('to','from','with'));
alter table um.repertoire_story_links add column time jsonb not null default '{"expression":""}'::jsonb;

create function um.ficha_occasion_content_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op<>'INSERT' and old.occasion_id is not null then perform um.withdraw_ficha_source(old.profile_id,'occasion',old.occasion_id);end if;
 if tg_op<>'DELETE' and new.occasion_id is not null then perform um.withdraw_ficha_source(new.profile_id,'occasion',new.occasion_id);end if;
 if tg_op='DELETE' then return old;else return new;end if;
end $$;
create trigger ficha_occasion_content after insert or update or delete on um.repertoire_answers for each row execute function um.ficha_occasion_content_change();
revoke all on function um.ficha_occasion_content_change() from public,anon,authenticated;

create function um.ficha_origin_retired() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.deleted_at is distinct from old.deleted_at and new.deleted_at is not null and old.origin<>'self' then
  perform um.withdraw_ficha_source(old.profile_id,old.origin,old.source_id);
 end if;return new;
end $$;
create trigger ficha_origin_retired after update on um.repertoire_fichas for each row execute function um.ficha_origin_retired();
revoke all on function um.ficha_origin_retired() from public,anon,authenticated;

create function um.ficha_story_link_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='DELETE' then perform um.withdraw_ficha_source(old.profile_id,'story',old.story_id);return old;end if;
 if tg_op='UPDATE' and (new.id<>old.id or new.profile_id<>old.profile_id or new.story_id<>old.story_id) then raise exception 'FICHA_LINK_ORIGIN_IMMUTABLE';end if;
 perform um.withdraw_ficha_source(new.profile_id,'story',new.story_id);return new;
end $$;
create trigger ficha_story_link_change after insert or update or delete on um.repertoire_story_links for each row execute function um.ficha_story_link_change();
revoke all on function um.ficha_story_link_change() from public,anon,authenticated;
