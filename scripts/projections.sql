-- Projeção privada para preparação de cursos e questionários.
-- Executar depois de scripts/entries.sql, cut-repertoire e cut-study.
-- A autoridade é um.preparation_grants. As tabelas antigas memory_items,
-- memory_grants, memory_references e questionnaire_memory_derivations saem do
-- esquema; não há views de compatibilidade nem escrita dupla.

do $$ declare r record; begin
 for r in select c.relname,c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='um' and c.relname in ('questionnaire_memory_derivations','memory_references','memory_grants','memory_items')
 loop
  if r.relkind in ('r','p') then execute format('drop table um.%I cascade',r.relname);
  elsif r.relkind='v' then execute format('drop view um.%I cascade',r.relname);
  elsif r.relkind='m' then execute format('drop materialized view um.%I cascade',r.relname);
  end if;
 end loop;
end $$;

alter table um.profiles add column if not exists memory_epoch bigint not null default 0;
alter table um.preparations add column if not exists author_allowed boolean not null default false;
alter table um.preparations add column if not exists discourse_allowed boolean not null default false;
alter table um.preparations add column if not exists study_evidence_allowed boolean not null default false;
alter table um.preparations add column if not exists memory_planning_required boolean not null default false;

create table if not exists um.preparation_grants(
 preparation_id uuid not null,
 item_id uuid not null,
 item_revision integer not null check(item_revision>0),
 profile_id uuid not null,
 author_id uuid not null,
 purpose text not null check(purpose in ('contest','personal_integration')),
 recipient text not null check(recipient='chatgpt'),
 active boolean not null default true,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 excerpt text not null check(length(excerpt)>=1 and length(excerpt)<=500 and btrim(excerpt)<>''),
 primary key(preparation_id,item_id),
 foreign key(profile_id,preparation_id) references um.preparations(profile_id,id) on delete cascade
);
create index if not exists preparation_grants_item_idx on um.preparation_grants(item_id,preparation_id);
create index if not exists preparation_grants_profile_idx on um.preparation_grants(profile_id);
create index if not exists preparation_grants_profile_item_idx on um.preparation_grants(profile_id,item_id);
alter table um.preparation_grants enable row level security;
revoke all on um.preparation_grants from public,anon,authenticated;
grant select,insert,update on um.preparation_grants to authenticated;
drop policy if exists preparation_grants_read on um.preparation_grants;
create policy preparation_grants_read on um.preparation_grants for select to authenticated using(um.preparation_access(preparation_id));
drop policy if exists preparation_grants_student_insert on um.preparation_grants;
create policy preparation_grants_student_insert on um.preparation_grants for insert to authenticated with check(
 um.entries_allowed(profile_id,false) and exists(select 1 from um.preparations p where p.id=preparation_id and p.profile_id=profile_id and p.author_id=author_id and p.purpose=purpose));
drop policy if exists preparation_grants_student_update on um.preparation_grants;
create policy preparation_grants_student_update on um.preparation_grants for update to authenticated
 using(um.entries_allowed(profile_id,false)) with check(um.entries_allowed(profile_id,false));

create table if not exists um.memory_derivations(
 item_id uuid not null,
 item_revision integer not null check(item_revision>0),
 draft_id uuid not null references um.course_drafts(id) on delete cascade,
 primary key(item_id,draft_id)
);
create index if not exists memory_derivations_draft_idx on um.memory_derivations(draft_id);
alter table um.memory_derivations enable row level security;
revoke all on um.memory_derivations from public,anon,authenticated;
grant select,insert,delete on um.memory_derivations to authenticated;
drop policy if exists memory_derivation_author on um.memory_derivations;
create policy memory_derivation_author on um.memory_derivations for all to authenticated
 using(exists(select 1 from um.course_drafts d where d.id=draft_id and um.course_admin(d.course_id)))
 with check(um.memory_derivation_allowed(item_id,draft_id));

create table if not exists um.questionnaire_projection_derivations(
 item_id uuid not null,
 item_revision integer not null check(item_revision>0),
 questionnaire_id uuid not null references um.questionnaires(id) on delete cascade,
 questionnaire_revision integer not null check(questionnaire_revision>0),
 primary key(item_id,questionnaire_id,questionnaire_revision)
);
create index if not exists questionnaire_projection_derivation_idx on um.questionnaire_projection_derivations(questionnaire_id);
alter table um.questionnaire_projection_derivations enable row level security;
revoke all on um.questionnaire_projection_derivations from public,anon,authenticated;
grant select,insert on um.questionnaire_projection_derivations to authenticated;
drop policy if exists questionnaire_derivation_read on um.questionnaire_projection_derivations;
create policy questionnaire_derivation_read on um.questionnaire_projection_derivations for select to authenticated using(um.questionnaire_access(questionnaire_id));
drop policy if exists questionnaire_derivation_write on um.questionnaire_projection_derivations;
create policy questionnaire_derivation_write on um.questionnaire_projection_derivations for insert to authenticated with check(um.questionnaire_derivation_allowed(item_id,item_revision,questionnaire_id));

-- A withdrawal severs the link to the current source. Preserve the holder's
-- wording as a draft, which cannot be selected for a preparation. A live
-- authorization must always have a verifiable source at the agreed revision.
do $$ begin
 if exists(select from pg_temp.cut_study_notes n left join um.entries e
     on e.profile_id=n.profile_id and e.id=n.target and e.kind in ('relato','evento','ficha')
     where n.body is null or btrim(n.body)='' or length(n.body)>1500000
        or (not n.private_only and e.id is null)
        or (n.private_only and exists(select from pg_temp.cut_active_grants g
             where g.profile_id=n.profile_id and g.item_id=n.id)))
 then raise exception 'UM_UNRESOLVED_EXCERPT_SOURCE'; end if;
end $$;
insert into um.entries(profile_id,id,kind,revision,body,updated_at)
 select profile_id,id,case when private_only then 'rascunho' else 'nota' end,revision,
   case when private_only then jsonb_build_object('classe','relato','titulo','Trecho privado','texto',body)
        else jsonb_build_object('em',target,'texto',body,'classe','Trecho escolhido') end,updated_at
 from pg_temp.cut_study_notes;
insert into um.entry_versions(profile_id,id,kind,revision,body,updated_at)
 select e.profile_id,e.id,e.kind,e.revision,e.body,e.updated_at
 from um.entries e join pg_temp.cut_study_notes n using (profile_id,id);
insert into um.entry_links(profile_id,source_id,target_id,role)
 select profile_id,id,target,'em' from pg_temp.cut_study_notes where not private_only;

do $$ begin
 if exists(select from pg_temp.cut_active_grants g
   left join um.preparations p on (p.id,p.profile_id,p.purpose,p.author_id)=(g.preparation_id,g.profile_id,g.purpose,g.author_id)
   left join um.entries e on (e.profile_id,e.id,e.revision)=(g.profile_id,g.item_id,g.item_revision)
   where p.id is null or e.id is null or e.kind='rascunho' or g.recipient<>'chatgpt' or
    g.excerpt is null or btrim(g.excerpt)='' or length(g.excerpt)>500
    or position(g.excerpt in coalesce(e.body->>'texto',e.body->>'nome',''))=0)
 then raise exception 'UM_UNRESOLVED_PROJECTION'; end if;
 if exists(
  with needed as (
    select c.profile_id,c.preparation_id,d.item_id,d.item_revision from um.memory_derivations d
    join um.course_drafts cd on cd.id=d.draft_id join um.courses c on c.id=cd.course_id where cd.status<>'abandoned'
    union all
    select q.profile_id,q.preparation_id,m.item_id,m.item_revision from pg_temp.cut_form_dependencies m
    join um.questionnaires q on q.id=m.questionnaire_id where q.definition->>'withdrawn' is distinct from 'true'
    union all
    select p.profile_id,p.id,(d->>'id')::uuid,(d->>'revision')::int from um.sources s
    join um.preparations p on p.id=s.preparation_id cross join lateral jsonb_array_elements(s.memory_context) d where not s.withdrawn
    union all
    select profile_id,preparation_id,(d->>'itemId')::uuid,(d->>'revision')::int
    from um.memory_plans mp cross join lateral jsonb_array_elements(mp.context) d
    where mp.body->>'withdrawn' is distinct from 'true'
  )
  select from needed n left join pg_temp.cut_active_grants g using(profile_id,preparation_id,item_id,item_revision)
  where g.item_id is null
 ) then raise exception 'UM_UNRESOLVED_DERIVATION'; end if;
end $$;
insert into um.preparation_grants(preparation_id,item_id,item_revision,profile_id,author_id,purpose,recipient,granted_at,excerpt)
 select preparation_id,item_id,item_revision,profile_id,author_id,purpose,recipient,granted_at,excerpt from pg_temp.cut_active_grants;
insert into um.questionnaire_projection_derivations(item_id,item_revision,questionnaire_id,questionnaire_revision)
 select item_id,item_revision,questionnaire_id,questionnaire_revision from pg_temp.cut_form_dependencies;

create or replace function um.projection_item_allowed_kind(kind text) returns boolean language sql immutable set search_path=pg_catalog as $$
 select kind in ('relato','evento','ficha','marca','ligacao','nota')
$$;
create or replace function um.entry_projection_label(kind text) returns text language sql immutable set search_path=pg_catalog as $$
 select case kind when 'relato' then 'Relato aprovado' when 'evento' then 'Evento aprovado' when 'ficha' then 'Ficha aprovada'
  when 'marca' then 'Marcação aprovada' when 'ligacao' then 'Ligação aprovada' when 'nota' then 'Nota aprovada' else 'Entrada aprovada' end
$$;
create or replace function um.entry_projection_text(kind text, body jsonb) returns text language plpgsql immutable set search_path=pg_catalog as $$
declare t text; lines text[]:='{}'; target jsonb; parts text[]; pref jsonb; ptype text; note text; begin
 if body is null or jsonb_typeof(body)<>'object' then return ''; end if;
 if kind in ('relato','evento','nota') then t:=coalesce(body->>'texto','');
 elsif kind='ficha' then t:=coalesce(body->>'nome','');
 elsif kind='marca' then
  for target in select value from jsonb_array_elements(coalesce(body->'alvos','[]'::jsonb)) loop
   if jsonb_typeof(target)<>'object' then continue; end if;
   parts:=array_remove(array[
    nullif(btrim(coalesce(target->>'papel','')),''),
    nullif(btrim(coalesce(target->>'forma','')),''),
    nullif(btrim(coalesce(target->>'pontoDeVista','')),'')
   ],null);
   pref:=target->'preferencia';
   if pref is not null and jsonb_typeof(pref)='object' then
    ptype:=case pref->>'tipo' when 'gosto' then 'Gosto' when 'interesse' then 'Interesse' when 'evito' then 'Evito' else btrim(coalesce(pref->>'tipo','')) end;
    note:=btrim(coalesce(pref->>'nota',''));
    if ptype<>'' and note<>'' then parts:=array_append(parts,ptype||': '||note);
    elsif ptype<>'' then parts:=array_append(parts,ptype);
    elsif note<>'' then parts:=array_append(parts,note); end if;
   end if;
   if coalesce(array_length(parts,1),0)>0 then lines:=array_append(lines,array_to_string(parts,' · ')); end if;
  end loop;
  t:=array_to_string(lines,chr(10));
 elsif kind='ligacao' then
  parts:=array_remove(array[
   nullif(btrim(coalesce(body->>'rel','')),''),
   nullif(btrim(coalesce(body->>'qualificador','')),''),
   nullif(btrim(coalesce(body->>'estado','')),''),
   nullif(btrim(coalesce(body->>'autor','')),''),
   nullif(btrim(coalesce(body->>'fonte','')),'')
  ],null);
  t:=array_to_string(parts,' · ');
 else t:='';
 end if;
 return substring(coalesce(t,'') from 1 for 500);
end $$;
create or replace function um.projection_item(id uuid, kind text, revision integer, excerpt text) returns jsonb language sql immutable set search_path=pg_catalog as $$
 select jsonb_build_object('id',id,'kind',kind,'revision',revision,'value',excerpt,'provenance',jsonb_build_object(
  'origin','entry','meaning','declared_not_mastery','confirmedByStudent',true,
  'questionPrompt',um.entry_projection_label(kind),'entryKind',kind,'entryRevision',revision))
$$;
revoke all on function um.projection_item_allowed_kind(text),um.entry_projection_label(text),um.entry_projection_text(text,jsonb),um.projection_item(uuid,text,integer,text) from public,anon;
grant execute on function um.projection_item_allowed_kind(text),um.entry_projection_label(text),um.entry_projection_text(text,jsonb),um.projection_item(uuid,text,integer,text) to authenticated;

create or replace function um.memory_epoch(target uuid,lock_row boolean default false) returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare result bigint; begin
 if not (um.student_memory_access(target) or um.profile_admin(target) or target=um.study_profile()) then raise exception 'MEMORY_FORBIDDEN'; end if;
 if lock_row then select memory_epoch into result from um.profiles where id=target for update;
 else select memory_epoch into result from um.profiles where id=target; end if;
 return result;
end $$;
revoke all on function um.memory_epoch(uuid,boolean) from public,anon;
grant execute on function um.memory_epoch(uuid,boolean) to authenticated;

create or replace function um.preparation_author(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select um.session_valid() and exists(select 1 from um.preparations p where p.id=target and p.author_id=auth.uid() and p.author_allowed)
$$;
create or replace function um.preparation_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.preparations p where p.id=target and
  (um.preparation_author(p.id) or um.student_memory_access(p.profile_id) or
   coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.profile_admin(p.profile_id)))
$$;
create or replace function um.preparation_author_identity(target uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('label',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email),'email',u.email)
 from um.preparations p join auth.users u on u.id=p.author_id
 where p.id=target and coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.preparation_access(target)
$$;
create or replace function um.lock_authoring_memory(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare profile uuid; begin
 if not um.preparation_author(target) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select profile_id into profile from um.preparations where id=target;
 perform id from um.profiles where id=profile for share;
end $$;
create or replace function um.new_preparation(profile uuid,title text,objective jsonb,next_step text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid;begin
 if not um.profile_admin(profile) then raise exception 'PROFILE_FORBIDDEN';end if;
 if objective->>'purpose' not in ('contest','personal_integration') or length(title) not between 1 and 500 or length(next_step) not between 1 and 12000 then raise exception 'INVALID_PREPARATION';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(profile,auth.uid(),auth.uid(),objective->>'purpose',title,objective,next_step,um.entries_allowed(profile,false)) returning id into result;
 return result;
end $$;
create or replace function um.request_preparation(target uuid,title text,objective jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid; author uuid;begin
 if not um.entries_allowed(target,false) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(target,true);
 select case when um.study_profile()=target then coalesce(holder_id,creator_id) else auth.uid() end into author from um.profiles where id=target;
 if author is null or objective->>'purpose' not in ('contest','personal_integration') then raise exception 'PREPARATION_SCOPE_MISMATCH';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(target,author,author,objective->>'purpose',title,objective||jsonb_build_object('scopeState','requested'),'Conferir o objetivo e as autorizações antes de preparar perguntas pertinentes no aplicativo.',false) returning id into result;
 return jsonb_build_object('preparationId',result,'profileId',target,'revision',1);
end $$;
revoke all on function um.preparation_author(uuid),um.preparation_access(uuid),um.preparation_author_identity(uuid),um.lock_authoring_memory(uuid),um.new_preparation(uuid,text,jsonb,text),um.request_preparation(uuid,text,jsonb) from public,anon;
grant execute on function um.preparation_author(uuid),um.preparation_access(uuid),um.preparation_author_identity(uuid),um.lock_authoring_memory(uuid),um.new_preparation(uuid,text,jsonb,text),um.request_preparation(uuid,text,jsonb) to authenticated;

create or replace function um.project_selected_memory(target uuid,selection jsonb) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 with p as (select id,profile_id from um.preparations where id=target),
 req as (select (x->>'itemId')::uuid item_id,(x->>'revision')::integer item_revision from jsonb_array_elements(selection) x),
 found as (
  select distinct on (e.id) e.id,e.kind,e.revision,um.entry_projection_text(e.kind,v.body) excerpt
  from p join req r on true
  join um.entries e on e.profile_id=p.profile_id and e.id=r.item_id and e.revision=r.item_revision
  join um.entry_versions v on v.profile_id=e.profile_id and v.id=e.id and v.revision=e.revision
  where um.projection_item_allowed_kind(e.kind)
  order by e.id
 )
 select coalesce(jsonb_agg(um.projection_item(id,kind,revision,excerpt) order by id),'[]'::jsonb)
 from found where btrim(excerpt)<>''
$$;
revoke all on function um.project_selected_memory(uuid,jsonb) from public,anon,authenticated;
create or replace function um.preparation_selection_preview(target uuid,selection jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; items jsonb; omitted jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not um.entries_allowed(p.profile_id,false) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 if jsonb_typeof(selection)<>'array' or jsonb_array_length(selection)>100 then raise exception 'TOO_MANY_REFERENCES'; end if;
 items:=um.project_selected_memory(target,selection);
 select coalesce(jsonb_agg(x->>'itemId' order by x->>'itemId'),'[]'::jsonb) into omitted
 from jsonb_array_elements(selection) x
 where not exists(select 1 from jsonb_array_elements(items) i where i->>'id'=x->>'itemId' and (i->>'revision')=(x->>'revision'));
 return jsonb_build_object('items',items,'omitted',omitted);
end $$;
create or replace function um.preparation_memory_preview(target uuid,selection jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; begin
 select * into p from um.preparations where id=target;
 if not found or not um.entries_allowed(p.profile_id,false) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 if jsonb_typeof(selection)<>'array' or jsonb_array_length(selection)>100 then raise exception 'TOO_MANY_REFERENCES'; end if;
 return um.project_selected_memory(target,selection);
end $$;
create or replace function um.author_memory_context(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare p um.preparations; result jsonb; begin
 select * into p from um.preparations where id=target;
 if not found or not (um.preparation_author(target)
  or coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and um.student_memory_access(p.profile_id)
  or exists(select 1 from um.courses c join um.course_publications pub on pub.course_id=c.id and pub.revision=c.active_revision
   where c.preparation_id=p.id and not pub.withdrawn and um.course_student(c.id))) then raise exception 'CONTEXT_FORBIDDEN'; end if;
 select coalesce(jsonb_agg(um.projection_item(g.item_id,e.kind,g.item_revision,g.excerpt) order by g.item_id),'[]'::jsonb) into result
 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
 where g.preparation_id=p.id and g.active and g.recipient='chatgpt' and g.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
  and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'';
 return result;
end $$;
revoke all on function um.preparation_selection_preview(uuid,jsonb),um.preparation_memory_preview(uuid,jsonb),um.author_memory_context(uuid) from public,anon;
grant execute on function um.preparation_selection_preview(uuid,jsonb),um.preparation_memory_preview(uuid,jsonb),um.author_memory_context(uuid) to authenticated;

create or replace function um.memory_derivation_allowed(item uuid,draft uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.course_drafts d join um.courses c on c.id=d.course_id join um.preparations p on p.id=c.preparation_id
  join um.preparation_grants g on g.preparation_id=p.id join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
  where d.id=draft and g.item_id=item and g.active and g.recipient='chatgpt' and g.item_revision=e.revision
   and g.profile_id=c.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
   and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'' and um.preparation_author(p.id))
$$;
create or replace function um.questionnaire_derivation_allowed(item uuid,item_version integer,form uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.questionnaires q join um.preparations p on p.id=q.preparation_id
  join um.preparation_grants g on g.preparation_id=p.id join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
  where q.id=form and g.item_id=item and g.item_revision=item_version and g.active and g.recipient='chatgpt'
   and g.profile_id=q.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
   and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>''
   and (um.preparation_author(p.id) or um.student_memory_access(q.profile_id)))
$$;
create or replace function um.memory_plan_context_allowed(preparation uuid,dependencies jsonb) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select (um.preparation_author(preparation) or exists(select 1 from um.preparations p where p.id=preparation and um.student_memory_access(p.profile_id)))
  and not exists(select 1 from jsonb_array_elements(dependencies) d where not exists(
   select 1 from um.preparation_grants g join um.preparations p on p.id=g.preparation_id
    join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
   where g.preparation_id=preparation and g.item_id=(d->>'itemId')::uuid and g.item_revision=(d->>'revision')::integer
    and g.active and g.recipient='chatgpt' and g.profile_id=p.profile_id and e.profile_id=p.profile_id and g.author_id=p.author_id and g.purpose=p.purpose
    and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>''))
$$;
revoke all on function um.memory_derivation_allowed(uuid,uuid),um.questionnaire_derivation_allowed(uuid,integer,uuid),um.memory_plan_context_allowed(uuid,jsonb) from public,anon;
grant execute on function um.memory_derivation_allowed(uuid,uuid),um.questionnaire_derivation_allowed(uuid,integer,uuid),um.memory_plan_context_allowed(uuid,jsonb) to authenticated;

create or replace function um.withdraw_course_drafts_internal(owner_profile uuid,affected uuid[]) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare affected_editions uuid[]; begin
 if affected is null or coalesce(array_length(affected,1),0)=0 then return; end if;
 select coalesce(array_agg(distinct d.edition_id),'{}'::uuid[]) into affected_editions from um.course_drafts d where d.id=any(affected);
 update um.course_publications p set withdrawn=true,package='{"withdrawn":true}'::jsonb,prompts='{}'::jsonb
  where p.inspection_id in(select i.id from um.course_inspections i where i.draft_id=any(affected));
 update um.course_attempts a set snapshot='{}'::jsonb
  where a.profile_id=owner_profile and exists(select 1 from um.course_publications p where p.course_id=a.course_id and p.revision=a.publication_revision and p.withdrawn);
 if coalesce(array_length(affected_editions,1),0)>0 then
  update um.course_edition_progress set data=data-'bookmarks'-'responses'-'review',revision=revision+1 where edition_id=any(affected_editions);
  update um.course_editions set title='Edição '||ordinal,scope_description='' where id=any(affected_editions);
  update um.discourse_responses set body='',activity='{}'::jsonb,review_reason=null,status='withdrawn',revision=revision+1 where edition_id=any(affected_editions);
  delete from um.discourse_evaluations where response_id in(select id from um.discourse_responses where edition_id=any(affected_editions));
 end if;
 delete from um.course_items where draft_id=any(affected);
 update um.course_inspections set report='{"withdrawn":true}'::jsonb where draft_id=any(affected);
 update um.course_drafts set status='abandoned',plan=null,prompts='{}'::jsonb,inputs='{}'::jsonb,revision=revision+1,next_step='Referência retirada. Prepare uma revisão sem os dados revogados.' where id=any(affected);
 update um.courses set title='Curso com referência retirada' where id in(select course_id from um.course_drafts where id=any(affected));
end $$;
revoke all on function um.withdraw_course_drafts_internal(uuid,uuid[]) from public,anon,authenticated;

create or replace function um.source_context_valid(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s left join um.preparations p on p.id=s.preparation_id where s.id=target and not s.withdrawn and
  (s.preparation_id is null or not exists(
   select 1 from jsonb_array_elements(s.memory_context) m where not exists(
    select 1 from um.entries e join um.entry_versions v on v.profile_id=e.profile_id and v.id=e.id and v.revision=e.revision
    where e.profile_id=p.profile_id and e.id=(m->>'id')::uuid and e.revision=(m->>'revision')::integer
     and um.projection_item_allowed_kind(e.kind) and btrim(um.entry_projection_text(e.kind,v.body))<>''))))
$$;
create or replace function um.source_author_context_valid(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.sources s join um.preparations p on p.id=s.preparation_id where s.id=target and s.preparation_id is not null and um.preparation_author(s.preparation_id) and um.source_context_valid(s.id)
  and not exists(select 1 from jsonb_array_elements(s.memory_context) m where not exists(
   select 1 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
   where g.preparation_id=s.preparation_id and g.profile_id=p.profile_id and g.item_id=(m->>'id')::uuid and g.item_revision=(m->>'revision')::integer and g.active and g.recipient='chatgpt'
    and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'')))
$$;
create or replace function um.guard_personal_source() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare item jsonb; begin
 if tg_op='UPDATE' then
  if new.preparation_id is distinct from old.preparation_id or new.memory_context<>old.memory_context or old.withdrawn and not new.withdrawn then raise exception 'SOURCE_CONTEXT_IMMUTABLE'; end if;
  return new;
 end if;
 if new.preparation_id is not null then
  perform um.lock_authoring_memory(new.preparation_id);
  for item in select value from jsonb_array_elements(new.memory_context) loop
   if not exists(select 1 from um.preparation_grants g join um.entries e on e.profile_id=g.profile_id and e.id=g.item_id and e.revision=g.item_revision
    where g.preparation_id=new.preparation_id and g.item_id=(item->>'id')::uuid and g.item_revision=(item->>'revision')::integer and g.active and g.recipient='chatgpt'
     and um.projection_item_allowed_kind(e.kind) and btrim(g.excerpt)<>'') then raise exception 'CONTEXT_REVOKED'; end if;
  end loop;
 end if;
 return new;
end $$;
revoke all on function um.source_context_valid(uuid),um.source_author_context_valid(uuid),um.guard_personal_source() from public,anon,authenticated;
grant execute on function um.source_context_valid(uuid),um.source_author_context_valid(uuid) to authenticated;

drop function if exists um.withdraw_memory_derivatives_internal(uuid,uuid) cascade;
drop function if exists um.withdraw_memory_derivatives_without_sources(uuid,uuid) cascade;
create or replace function um.withdraw_memory_derivatives_internal(target_profile uuid,target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare previous_setting text; owner_profile uuid; affected_preps uuid[]; affected_sources uuid[]; affected uuid[]; forms uuid[]; begin
 previous_setting:=coalesce(current_setting('um.projection_internal',true),'');
 perform set_config('um.projection_internal','on',true);
 if target_profile is null then perform set_config('um.projection_internal',previous_setting,true); return; end if;
 owner_profile:=target_profile;
 select coalesce(array_agg(distinct g.preparation_id),'{}'::uuid[]) into affected_preps
  from um.preparation_grants g where g.profile_id=owner_profile and g.item_id=target and (preparation is null or g.preparation_id=preparation);
 if preparation is not null and not preparation=any(affected_preps) and exists(select 1 from um.preparations where id=preparation and profile_id=owner_profile) then
  affected_preps:=array_append(affected_preps,preparation);
 end if;
 perform 1 from um.profiles where id=owner_profile for update;
 update um.preparation_grants set active=false,revoked_at=coalesce(revoked_at,now()) where profile_id=owner_profile and item_id=target and (preparation is null or preparation_id=preparation) and active;
 select coalesce(array_agg(distinct s.id),'{}'::uuid[]) into affected_sources from um.sources s join um.preparations p on p.id=s.preparation_id
  where p.profile_id=owner_profile and not s.withdrawn and (preparation is null or s.preparation_id=preparation)
   and exists(select 1 from jsonb_array_elements(s.memory_context) m where m->>'id'=target::text);
 if coalesce(array_length(affected_sources,1),0)>0 then
  update um.sources set withdrawn=true,metadata='{"withdrawn":true}'::jsonb where id=any(affected_sources);
  delete from um.source_pages where source_id=any(affected_sources);
  update um.source_revisions set metadata='{"withdrawn":true}'::jsonb,change_reason=null where source_id=any(affected_sources);
  delete from um.files where source_id=any(affected_sources);
 end if;
 select coalesce(array_agg(distinct x.id),'{}'::uuid[]) into affected from (
  select m.draft_id id from um.memory_derivations m join um.course_drafts d on d.id=m.draft_id join um.courses c on c.id=d.course_id
   where m.item_id=target and c.profile_id=owner_profile and (preparation is null or c.preparation_id=preparation)
  union
  select d.id from um.course_drafts d join um.courses c on c.id=d.course_id where c.profile_id=owner_profile
   and coalesce(array_length(affected_sources,1),0)>0
   and exists(select 1 from jsonb_object_keys(coalesce(d.inputs->'sourceRevisions','{}'::jsonb)) k where k::uuid=any(affected_sources))
 ) x;
 perform um.withdraw_course_drafts_internal(owner_profile,affected);
 select coalesce(array_agg(distinct q.id),'{}'::uuid[]) into forms from um.questionnaire_projection_derivations m join um.questionnaires q on q.id=m.questionnaire_id
  where m.item_id=target and q.profile_id=owner_profile and (preparation is null or q.preparation_id=preparation);
 if coalesce(array_length(forms,1),0)>0 then
  update um.questionnaires set published=false,definition='{"withdrawn":true}'::jsonb,revision=revision+1 where id=any(forms);
  update um.questionnaire_versions set definition='{"withdrawn":true}'::jsonb where questionnaire_id=any(forms);
  update um.questionnaire_answers set answers='{}'::jsonb where questionnaire_id=any(forms);
  delete from um.questionnaire_drafts where questionnaire_id=any(forms);
 end if;
 if coalesce(array_length(affected_preps,1),0)>0 then
  update um.memory_plans set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_history set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_records set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
  update um.memory_plan_record_history set body='{"withdrawn":true}'::jsonb where preparation_id=any(affected_preps) and context @> jsonb_build_array(jsonb_build_object('itemId',target));
 end if;
 update um.profiles set memory_epoch=memory_epoch+1 where id=owner_profile;
 perform set_config('um.projection_internal',previous_setting,true);
end $$;
create or replace function um.withdraw_memory_derivatives(target uuid,preparation uuid default null) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare owner_profile uuid; matches integer; begin
 if preparation is not null then
  select profile_id into owner_profile from um.preparations where id=preparation;
 else
  select count(distinct profile_id)::integer into matches from um.entries where id=target;
  if matches>1 then raise exception 'MEMORY_SCOPE_REQUIRED'; end if;
  if matches=1 then select profile_id into owner_profile from um.entries where id=target limit 1; end if;
  if owner_profile is null then
   select count(distinct profile_id)::integer into matches from um.preparation_grants where item_id=target;
   if matches<>1 then raise exception 'MEMORY_SCOPE_REQUIRED'; end if;
   select profile_id into owner_profile from um.preparation_grants where item_id=target limit 1;
  end if;
 end if;
 if owner_profile is null or not um.entries_allowed(owner_profile,false) then raise exception 'MEMORY_FORBIDDEN'; end if;
 perform um.withdraw_memory_derivatives_internal(owner_profile,target,preparation);
end $$;
revoke all on function um.withdraw_memory_derivatives_internal(uuid,uuid,uuid) from public,anon,authenticated;
revoke all on function um.withdraw_memory_derivatives(uuid,uuid) from public,anon;
grant execute on function um.withdraw_memory_derivatives(uuid,uuid) to authenticated;

create or replace function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id and new.holder_id is not null and (old.holder_id is not null or exists(select 1 from um.entries where profile_id=old.id) or exists(select 1 from um.preparations where profile_id=old.id)) then
  perform set_config('um.projection_internal','on',true);
  update um.preparation_grants set active=false,revoked_at=coalesce(revoked_at,now()),author_id=new.holder_id where profile_id=new.id and active;
  update um.preparation_grants set author_id=new.holder_id where profile_id=new.id;
  update um.preparations set author_id=new.holder_id,author_allowed=false,discourse_allowed=false,study_evidence_allowed=false,revision=revision+1 where profile_id=new.id;
  update um.courses set author_id=new.holder_id where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
  perform set_config('um.projection_internal','off',true);
 end if;
 return new;
end $$;
revoke all on function um.transfer_memory_authority() from public,anon,authenticated;
do $$ begin
 if not exists(select 1 from pg_trigger where tgname='transfer_memory_authority' and tgrelid='um.profiles'::regclass) then
  create trigger transfer_memory_authority before update of holder_id on um.profiles for each row execute function um.transfer_memory_authority();
 end if;
end $$;

create or replace function um.entry_projection_invalidation() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare dependent uuid;
begin
 if tg_op='DELETE' or new.revision is distinct from old.revision then
  for dependent in select distinct g.item_id from um.preparation_grants g
   join um.entries n on n.profile_id=g.profile_id and n.id=g.item_id and n.kind='nota'
   where g.profile_id=old.profile_id and g.active and n.body->>'em'=old.id::text
  loop perform um.withdraw_memory_derivatives_internal(old.profile_id,dependent,null); end loop;
 end if;
 if tg_op='DELETE' then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null); return old; end if;
 if new.revision is distinct from old.revision then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null); end if;
 return new;
end $$;
drop trigger if exists entry_projection_invalidation on um.entries;
create trigger entry_projection_invalidation after update of revision or delete on um.entries for each row execute function um.entry_projection_invalidation();
create or replace function um.entry_version_projection_invalidation() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform um.withdraw_memory_derivatives_internal(old.profile_id,old.id,null);
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
drop trigger if exists entry_version_projection_invalidation on um.entry_versions;
create trigger entry_version_projection_invalidation after update of body or delete on um.entry_versions for each row execute function um.entry_version_projection_invalidation();
revoke all on function um.entry_projection_invalidation(),um.entry_version_projection_invalidation() from public,anon,authenticated;

create or replace function um.preparation_grant_withdrawal() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if coalesce(current_setting('um.projection_internal',true),'')='on' then return coalesce(new,old); end if;
 if tg_op='DELETE' then
  if old.active then perform um.withdraw_memory_derivatives_internal(old.profile_id,old.item_id,old.preparation_id); end if;
  return old;
 end if;
 if old.active and (not new.active or new.item_revision<>old.item_revision or new.excerpt<>old.excerpt or new.author_id<>old.author_id or new.purpose<>old.purpose) then
  perform um.withdraw_memory_derivatives_internal(old.profile_id,old.item_id,old.preparation_id);
 end if;
 return new;
end $$;
drop trigger if exists preparation_grant_withdrawal on um.preparation_grants;
create trigger preparation_grant_withdrawal after update or delete on um.preparation_grants for each row execute function um.preparation_grant_withdrawal();
revoke all on function um.preparation_grant_withdrawal() from public,anon,authenticated;
