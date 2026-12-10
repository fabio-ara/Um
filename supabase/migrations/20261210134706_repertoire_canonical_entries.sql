-- Physical repertoire ownership. Original declarations, grants, revisions and
-- histories remain the value/authorization ledger, never copied or rewritten.
create table um.repertoire_entries (
 id uuid primary key,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 primary_reference_id uuid,
 kind text not null check(kind in ('item','earlier')),
 model_version integer not null default 1 check(model_version=1),
 created_at timestamptz not null default now(),
 unique(profile_id,id),
 foreign key(profile_id,primary_reference_id) references um.guided_references(profile_id,id) deferrable initially deferred
);
create table um.repertoire_sources (
 source_reference_id uuid primary key,
 profile_id uuid not null,
 entry_id uuid not null,
 reason text not null default 'original' check(reason in ('original','explicit-food-statement','student-choice','separate')),
 revision integer not null default 1,
 foreign key(profile_id,source_reference_id) references um.guided_references(profile_id,id) on delete cascade,
 foreign key(profile_id,entry_id) references um.repertoire_entries(profile_id,id) deferrable initially deferred
);
create table um.repertoire_fragments (
 item_id uuid primary key,
 profile_id uuid not null,
 entry_id uuid not null,
 original_entry_id uuid not null,
 original_reference_id uuid,
 foreign key(profile_id,item_id) references um.memory_items(profile_id,id) on delete cascade,
 foreign key(profile_id,entry_id) references um.repertoire_entries(profile_id,id) deferrable initially deferred,
 foreign key(profile_id,original_entry_id) references um.repertoire_entries(profile_id,id) deferrable initially deferred,
 foreign key(profile_id,original_reference_id) references um.guided_references(profile_id,id) on delete cascade
);
create table um.repertoire_moves (
 id bigint generated always as identity primary key,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 source_reference_id uuid,
 item_id uuid,
 from_entry_id uuid not null,
 to_entry_id uuid not null,
 reason text not null,
 recorded_at timestamptz not null default now(),
 foreign key(profile_id,source_reference_id) references um.guided_references(profile_id,id) on delete cascade,
 foreign key(profile_id,item_id) references um.memory_items(profile_id,id) on delete cascade,
 foreign key(profile_id,from_entry_id) references um.repertoire_entries(profile_id,id) deferrable initially deferred,
 foreign key(profile_id,to_entry_id) references um.repertoire_entries(profile_id,id) deferrable initially deferred,
 check((source_reference_id is null)<>(item_id is null))
);
create index repertoire_sources_entry on um.repertoire_sources(profile_id,entry_id);
create index repertoire_fragments_entry on um.repertoire_fragments(profile_id,entry_id);
do $$ declare t text; begin
 foreach t in array array['repertoire_entries','repertoire_sources','repertoire_fragments','repertoire_moves'] loop
  execute format('alter table um.%I enable row level security',t);
  execute format('revoke all on um.%I from public,anon,authenticated',t);
  execute format('grant select on um.%I to authenticated',t);
  execute format('create policy repertoire_student on um.%I for all to authenticated using(um.student_memory_access(profile_id)) with check(um.student_memory_access(profile_id))',t);
 end loop;
end $$;
-- Only checked internal functions write ownership/audit; no direct client DML.
create function um.repertoire_may_write(target_profile uuid) returns boolean language sql stable set search_path=pg_catalog as $$
 select um.student_memory_access(target_profile) or (pg_has_role(session_user,'postgres','member') and current_setting('role') in ('none','postgres'))
$$;
revoke all on function um.repertoire_may_write(uuid) from public,anon,authenticated;

-- Existing clients can continue writing their original IDs. Membership for new
-- declarations is persisted in the same transaction, including inactive values.
create function um.repertoire_reference_insert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.repertoire_may_write(new.profile_id) then raise exception 'Repertoire scope forbidden';end if;
 insert into um.repertoire_entries(id,profile_id,primary_reference_id,kind,created_at)
 values(new.id,new.profile_id,new.id,case when new.bank_id='UM-REPERTORIO-GUIADO-20261207' then 'earlier' else 'item' end,new.created_at);
 insert into um.repertoire_sources(source_reference_id,profile_id,entry_id) values(new.id,new.profile_id,new.id);
 return new;
end $$;
create function um.repertoire_fragment_insert() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare owner_entry uuid;begin
 if not um.repertoire_may_write(new.profile_id) then raise exception 'Repertoire scope forbidden';end if;
 if new.guided_reference_id is null then
  owner_entry:=gen_random_uuid();
  insert into um.repertoire_entries(id,profile_id,kind,created_at) values(owner_entry,new.profile_id,'earlier',new.created_at);
 else select entry_id into strict owner_entry from um.repertoire_sources where source_reference_id=new.guided_reference_id and profile_id=new.profile_id;end if;
 insert into um.repertoire_fragments(item_id,profile_id,entry_id,original_entry_id,original_reference_id) values(new.id,new.profile_id,owner_entry,coalesce(new.guided_reference_id,owner_entry),new.guided_reference_id);
 return new;
end $$;
create function um.repertoire_source_move() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.repertoire_may_write(new.profile_id) then raise exception 'Repertoire scope forbidden';end if;
 if row(new.profile_id,new.source_reference_id) is distinct from row(old.profile_id,old.source_reference_id) then raise exception 'Repertoire source identity is immutable';end if;
 if new.entry_id<>old.entry_id then
  insert into um.repertoire_moves(profile_id,source_reference_id,from_entry_id,to_entry_id,reason) values(new.profile_id,new.source_reference_id,old.entry_id,new.entry_id,new.reason);
  update um.repertoire_fragments set entry_id=new.entry_id where original_reference_id=new.source_reference_id and profile_id=new.profile_id;
  new.revision:=old.revision+1;
 end if;
 return new;
end $$;
revoke all on function um.repertoire_reference_insert(),um.repertoire_fragment_insert(),um.repertoire_source_move() from public,anon,authenticated;

-- Every old record is mapped once, including refusals, inactive rows, and drafts.
insert into um.repertoire_entries(id,profile_id,primary_reference_id,kind,created_at)
 select id,profile_id,id,case when bank_id='UM-REPERTORIO-GUIADO-20261207' then 'earlier' else 'item' end,created_at from um.guided_references;
insert into um.repertoire_sources(source_reference_id,profile_id,entry_id) select id,profile_id,id from um.guided_references;
insert into um.repertoire_fragments(item_id,profile_id,entry_id,original_entry_id,original_reference_id)
 select id,profile_id,guided_reference_id,guided_reference_id,guided_reference_id from um.memory_items where guided_reference_id is not null;
do $$ declare m record; owner_entry uuid; begin
 for m in select id,profile_id,created_at from um.memory_items where guided_reference_id is null loop
  owner_entry:=gen_random_uuid();
  insert into um.repertoire_entries(id,profile_id,kind,created_at) values(owner_entry,m.profile_id,'earlier',m.created_at);
  insert into um.repertoire_fragments(item_id,profile_id,entry_id,original_entry_id) values(m.id,m.profile_id,owner_entry,owner_entry);
 end loop;
end $$;
create trigger repertoire_reference_insert after insert on um.guided_references for each row execute function um.repertoire_reference_insert();
create trigger repertoire_fragment_insert after insert on um.memory_items for each row execute function um.repertoire_fragment_insert();
create trigger repertoire_source_move before update on um.repertoire_sources for each row execute function um.repertoire_source_move();

-- Narrow deterministic equivalence, also covered by synthetic semantic tests.
-- Never splits conjunctions, commas, names or roles into inferred entities.
create function um.repertoire_food_name(value text) returns text language plpgsql immutable set search_path=pg_catalog as $$
declare name text;begin
 if value is null or value ~ E'[\r\n]' then return null;end if;
 name:=lower(regexp_replace(normalize(btrim(value),NFC),'\s+',' ','g'));
 if name !~ '^(eu )?gosto (de|do|da) ' then return null;end if;
 name:=regexp_replace(name,'^(eu )?gosto (de|do|da) ','');
 name:=regexp_replace(name,', que (é|e|leva|tem|contém|contem) .+$','');
 name:=btrim(regexp_replace(name,'[.!]$',''));
 if name='' or name ~ '[;,\n.!?]' or name ~ '(^| )(e|ou|mas|não|nao|prefiro)( |$)' then return null;end if;
 return name;
end $$;
create function um.reconcile_repertoire_entries(target_profile uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.repertoire_may_write(target_profile) then raise exception 'Repertoire scope forbidden';end if;
 perform id from um.profiles where id=target_profile for update;
 -- Already consolidated identities stay coherent when a later homonym is added.
 -- A student's separate decision always takes precedence over an automatic rule.
 update um.repertoire_sources s set reason='separate'
 from um.memory_items m join um.repertoire_read_links l on l.source_item_id=m.id and l.decision='separate'
 where s.profile_id=target_profile and s.source_reference_id=m.guided_reference_id and s.reason='original';
 with labels as (
  select m.*,count(*) over(partition by guided_reference_id) as identities from um.memory_items m
  where m.profile_id=target_profile and m.guided_active and m.semantic_state='answered' and m.provenance->>'questionId' in ('identity.label','RGC-001')
 ), candidates as (
  select s.source_reference_id,t.id as target_id,count(*) over(partition by s.source_reference_id) as matches
  from um.repertoire_sources s join um.guided_references r on r.id=s.source_reference_id
  join labels a on a.guided_reference_id=r.id and a.identities=1
  join um.guided_references t on t.profile_id=r.profile_id and t.theme_id=r.theme_id and t.id<>r.id
  join labels b on b.guided_reference_id=t.id and b.identities=1
  join um.repertoire_sources ts on ts.source_reference_id=t.id and ts.entry_id=t.id
  where s.profile_id=target_profile and s.reason='original' and s.entry_id=s.source_reference_id
   and r.bank_id='UM-REPERTORIO-GUIADO-20261207' and r.theme_id='cozinha' and r.deleted_at is null and t.deleted_at is null
   and t.bank_id<>'UM-REPERTORIO-GUIADO-20261207' and t.collection_id in ('coz_pratos','cozinha.comida')
   and not exists(select 1 from um.repertoire_read_links l where l.source_item_id=a.id)
   and um.repertoire_food_name(a.value#>>'{}')=lower(regexp_replace(normalize(btrim(b.value#>>'{}'),NFC),'\s+',' ','g'))
 ) update um.repertoire_sources s set entry_id=c.target_id,reason='explicit-food-statement' from candidates c
 where s.source_reference_id=c.source_reference_id and c.matches=1;
 -- Carry forward only still-valid explicit student choices, never stale links.
 update um.repertoire_sources s set entry_id=ts.entry_id,reason='student-choice'
 from um.memory_items a join um.repertoire_read_links l on l.source_item_id=a.id and l.decision='together'
 join um.memory_items b on b.id=l.target_label_id and b.revision=l.target_label_revision and b.guided_active and b.semantic_state='answered'
 join um.repertoire_sources ts on ts.source_reference_id=l.target_reference_id
 where s.profile_id=target_profile and a.profile_id=target_profile and a.revision=l.source_revision
  and a.semantic_state='answered' and a.guided_active and s.source_reference_id=a.guided_reference_id
  and s.reason='original' and ts.entry_id=ts.source_reference_id and s.entry_id<>ts.entry_id
  and not exists(select 1 from um.repertoire_sources others where others.entry_id=s.entry_id and others.source_reference_id<>s.source_reference_id);
 -- Standalone generic answers retain their individual identity and literal value.
 with moved as (insert into um.repertoire_moves(profile_id,item_id,from_entry_id,to_entry_id,reason)
 select f.profile_id,f.item_id,f.entry_id,s.entry_id,'student-choice' from um.repertoire_fragments f
 join um.memory_items a on a.id=f.item_id and a.guided_reference_id is null and a.semantic_state='answered'
 join um.repertoire_read_links l on l.source_item_id=a.id and l.source_revision=a.revision and l.decision='together'
 join um.memory_items b on b.id=l.target_label_id and b.revision=l.target_label_revision and b.guided_active and b.semantic_state='answered'
 join um.repertoire_sources s on s.source_reference_id=l.target_reference_id
 where f.profile_id=target_profile and f.entry_id=f.original_entry_id and f.entry_id<>s.entry_id
  and not exists(select 1 from um.repertoire_moves prior where prior.item_id=f.item_id)
 returning item_id,from_entry_id,to_entry_id)
 update um.repertoire_fragments f set entry_id=m.to_entry_id from moved m
 where f.profile_id=target_profile and m.item_id=f.item_id and f.entry_id=m.from_entry_id;
end $$;
revoke all on function um.repertoire_food_name(text),um.reconcile_repertoire_entries(uuid) from public,anon;
grant execute on function um.repertoire_food_name(text),um.reconcile_repertoire_entries(uuid) to authenticated;
-- Explicit organization is a separate, checked operation. It can reverse a
-- consolidation without restoring/rewriting a single original declaration.
create function um.apply_repertoire_organization(source_item uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare a um.memory_items; l um.repertoire_read_links; f um.repertoire_fragments; destination uuid; target_label um.memory_items;
begin
 select * into strict a from um.memory_items where id=source_item;
 if not um.repertoire_may_write(a.profile_id) then raise exception 'Repertoire scope forbidden';end if;
 perform id from um.profiles where id=a.profile_id for update;
 select * into strict l from um.repertoire_read_links where source_item_id=a.id and profile_id=a.profile_id;
 select * into strict f from um.repertoire_fragments where item_id=a.id and profile_id=a.profile_id;
 if a.revision<>l.source_revision or a.semantic_state<>'answered' or not a.guided_active then raise exception 'Repertoire source changed';end if;
 if a.guided_reference_id is not null and a.provenance->>'questionId' not in ('identity.label','RGC-001') then raise exception 'Only a complete source can be organized';end if;
 if l.decision='separate' then destination:=f.original_entry_id;
 else
  select * into strict target_label from um.memory_items where id=l.target_label_id and profile_id=a.profile_id and guided_reference_id=l.target_reference_id;
  if target_label.revision<>l.target_label_revision or target_label.semantic_state<>'answered' or not target_label.guided_active then raise exception 'Repertoire target changed';end if;
  select entry_id into strict destination from um.repertoire_sources where source_reference_id=l.target_reference_id and profile_id=a.profile_id;
  if a.guided_reference_id is not null and exists(select 1 from um.repertoire_sources s where s.entry_id=f.entry_id and s.source_reference_id<>a.guided_reference_id) and f.entry_id<>destination then raise exception 'Separate grouped sources first';end if;
 end if;
 if a.guided_reference_id is not null then
  update um.repertoire_sources set entry_id=destination,reason=case when l.decision='separate' then 'separate' else 'student-choice' end where source_reference_id=a.guided_reference_id;
 elsif f.entry_id<>destination then
  insert into um.repertoire_moves(profile_id,item_id,from_entry_id,to_entry_id,reason) values(a.profile_id,a.id,f.entry_id,destination,l.decision);
  update um.repertoire_fragments set entry_id=destination where item_id=a.id;
 end if;
end $$;
revoke all on function um.apply_repertoire_organization(uuid) from public,anon;
grant execute on function um.apply_repertoire_organization(uuid) to authenticated;
create function um.repertoire_earlier_history() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if old.guided_reference_id is null and new.semantic_state='deleted' then
  delete from um.guided_answer_history where item_id=old.id;
 elsif old.guided_reference_id is null and new.revision<>old.revision then
  insert into um.guided_answer_history(item_id,profile_id,revision,state,value,provenance) values(old.id,old.profile_id,old.revision,old.semantic_state,old.value,old.provenance) on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function um.repertoire_earlier_history() from public,anon,authenticated;
create trigger repertoire_earlier_history before update on um.memory_items for each row execute function um.repertoire_earlier_history();
do $$ declare p uuid; begin
 for p in select id from um.profiles loop perform um.reconcile_repertoire_entries(p);end loop;
end $$;
