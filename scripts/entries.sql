-- The application schema is private to the server. Clients have no table endpoint.
create table um.entries(
 profile_id uuid not null references um.profiles on delete cascade,
 id uuid not null, kind text not null check(kind in ('relato','evento','ficha','marca','ligacao','nota','rascunho')),
 revision integer not null check(revision>0), body jsonb not null check(jsonb_typeof(body)='object'),
 updated_at timestamptz not null default now(), primary key(profile_id,id)
);
create index entries_kind on um.entries(profile_id,kind,id);
create index entries_title on um.entries(profile_id,lower(coalesce(body->>'nome',body->>'titulo')));
create index entries_text on um.entries using gin(to_tsvector('simple',body));
create unique index entries_self on um.entries(profile_id) where kind='ficha' and body->>'eu'='true';
create table um.entry_versions(
 profile_id uuid not null,id uuid not null,kind text not null,revision integer not null,
 body jsonb not null,updated_at timestamptz not null default now(),author_id uuid default auth.uid(),operation_id uuid,
 primary key(profile_id,id,revision),
 foreign key(profile_id,id) references um.entries on delete cascade
);
create index entry_batches on um.entry_versions(profile_id,author_id,operation_id);
create table um.entry_links(
 profile_id uuid not null,source_id uuid not null,target_id uuid not null,role text not null,
 primary key(profile_id,source_id,target_id,role),
 foreign key(profile_id,source_id) references um.entries on delete cascade,
 foreign key(profile_id,target_id) references um.entries deferrable initially deferred,
 check (source_id<>target_id)
);
create index entry_reverse on um.entry_links(profile_id,target_id,role,source_id);
create table um.entry_grants(
 profile_id uuid not null references um.profiles on delete cascade,account_id uuid not null,client_id uuid not null,
 permission text not null check(permission in ('read','write')),expires_at timestamptz not null,
 source_id uuid, source_revision integer, primary key(profile_id,account_id,client_id),
 foreign key(account_id,client_id) references um.client_grants on delete cascade,
 foreign key(profile_id,source_id,source_revision) references um.entry_versions on delete cascade,
 check((source_id is null)=(source_revision is null))
);
create table um.entry_previews(
 profile_id uuid not null references um.profiles on delete cascade,account_id uuid not null,client_id uuid,
 session_id uuid not null, seal text primary key, plan jsonb not null, epoch bigint not null,
 approved boolean not null default false, expires_at timestamptz not null
);
create index entry_previews_owner on um.entry_previews(profile_id,account_id,expires_at);

create function um.entries_allowed(p uuid,writing boolean) returns boolean language sql stable
 security definer set search_path=pg_catalog as $$
 select um.profile_holder(p) and case claims->>'um_channel'
 when 'app' then true when 'mcp' then exists (
   select 1 from um.entry_grants g join um.client_grants c using(account_id,client_id)
   where g.profile_id=p and g.account_id=auth.uid() and g.client_id=(claims->>'client_id')::uuid
   and g.source_id is null and g.expires_at>now()
   and (not writing or (g.permission='write' and c.permission='write' and claims->>'um_permission'='write')))
 else false end from (select current_setting('request.jwt.claims',true)::jsonb claims) s
$$;
revoke all on function um.entries_allowed(uuid,boolean) from public;
grant execute on function um.entries_allowed(uuid,boolean) to authenticated;
alter table um.entry_grants enable row level security;
create policy entry_grants_owner on um.entry_grants for all to authenticated
 using (account_id=auth.uid() and um.profile_holder(profile_id) and
 (current_setting('request.jwt.claims',true)::jsonb->>'um_channel'='app' or
 client_id=(current_setting('request.jwt.claims',true)::jsonb->>'client_id')::uuid))
 with check(account_id=auth.uid() and um.profile_holder(profile_id) and current_setting('request.jwt.claims',true)::jsonb->>'um_channel'='app');
grant select,insert,update,delete on um.entry_grants to authenticated;
do $rls$
declare t text;
begin
 foreach t in array array['entries','entry_versions','entry_links','entry_previews'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('create policy holder_read on um.%I for select to authenticated using(profile_id in(select p.id from um.profiles p where um.entries_allowed(p.id,false)))',t);
  execute format('create policy holder_write on um.%I for all to authenticated using(profile_id in(select p.id from um.profiles p where um.entries_allowed(p.id,true))) with check(profile_id in(select p.id from um.profiles p where um.entries_allowed(p.id,true)))',t);
  execute format('grant select,insert,update,delete on um.%I to authenticated',t);
 end loop;
end $rls$;
revoke update on um.entry_versions from authenticated;
create policy limited_source on um.entries for select to authenticated using(
 kind='relato' and exists(select 1 from um.entry_grants g where g.profile_id=entries.profile_id
 and g.source_id=entries.id and g.source_revision=entries.revision and g.expires_at>now()));
create function um.entry_authority_change() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id then
  delete from um.entry_grants where profile_id=old.id;
  delete from um.entry_previews where profile_id=old.id;
 end if;
 return new;
end $$;
revoke all on function um.entry_authority_change() from public;
create trigger entry_authority after update of holder_id on um.profiles for each row execute function um.entry_authority_change();

create function um.advance_entry_epoch(p uuid) returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare result bigint;
begin
 if not coalesce(um.entries_allowed(p,true),false) then raise exception 'ACCESS_DENIED'; end if;
 update um.profiles set memory_epoch=memory_epoch+1 where id=p returning memory_epoch into result;
 return result;
end $$;
revoke all on function um.advance_entry_epoch(uuid) from public;
grant execute on function um.advance_entry_epoch(uuid) to authenticated;
