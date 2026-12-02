alter table um.preparations add column discourse_allowed boolean not null default false;
create function um.course_student(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app' and
 exists(select 1 from um.courses c where c.id=target and (um.profile_holder(c.profile_id) or c.profile_id=um.study_profile() and um.study_allows(c.id,'course')))
$$;
create table um.course_discourse_settings (
 course_id uuid primary key references um.courses(id) on delete cascade,
 revision integer not null default 1,
 reflection_enabled boolean not null default false,
 evaluation_enabled boolean not null default false
);
create table um.discourse_responses (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references um.courses(id) on delete cascade,
 edition_id uuid not null,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 publication_revision integer not null,
 screen_id uuid not null,
 activity_id uuid not null,
 memory_item_id uuid references um.memory_items(id) on delete set null,
 activity jsonb not null,
 rubric_hash text not null,
 body text not null,
 revision integer not null default 1,
 state text not null check(state in('draft','submitted')),
 status text not null default 'pending' check(status in('pending','evaluated','review_requested','withdrawn')),
 review_reason text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(edition_id,screen_id,activity_id),
 foreign key(course_id,edition_id) references um.course_editions(course_id,id) on delete cascade,
 foreign key(course_id,profile_id) references um.courses(id,profile_id) on delete cascade
);
create table um.discourse_evaluations (
 id uuid primary key default gen_random_uuid(),
 response_id uuid not null references um.discourse_responses(id) on delete cascade,
 response_revision integer not null,
 evaluator_id uuid not null references auth.users(id),
 report jsonb not null,
 created_at timestamptz not null default now()
);
create function um.discourse_author(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.discourse_responses r join um.courses c on c.id=r.course_id join um.preparations p on p.id=c.preparation_id
 join um.memory_grants g on g.preparation_id=p.id and g.item_id=r.memory_item_id
 join um.memory_items m on m.id=g.item_id
 where r.id=target and r.state='submitted' and r.status<>'withdrawn' and r.activity->>'kind'='evaluation' and p.discourse_allowed and um.preparation_author(p.id)
 and g.active and g.item_revision=m.revision and not m.private_only and m.semantic_state='answered')
$$;
do $$ declare t text; begin foreach t in array array['course_discourse_settings','discourse_responses','discourse_evaluations'] loop
 execute format('alter table um.%I enable row level security',t);execute format('revoke all on um.%I from public,anon,authenticated',t);end loop;end $$;
grant select,insert,update on um.course_discourse_settings,um.discourse_responses to authenticated;
grant select,insert on um.discourse_evaluations to authenticated;
create policy discourse_settings_student on um.course_discourse_settings for all to authenticated using(um.course_student(course_id)) with check(um.course_student(course_id));
create policy discourse_response_student on um.discourse_responses for all to authenticated using(um.course_student(course_id)) with check(um.course_student(course_id));
create policy discourse_response_author_read on um.discourse_responses for select to authenticated using(um.discourse_author(id));
create policy discourse_evaluation_read on um.discourse_evaluations for select to authenticated using(exists(select 1 from um.discourse_responses r where r.id=response_id and (um.course_student(r.course_id) or um.discourse_author(r.id))));
create policy discourse_evaluation_write on um.discourse_evaluations for insert to authenticated with check(evaluator_id=auth.uid() and um.discourse_author(response_id));
create function um.record_discourse_evaluation(target uuid,expected integer,report jsonb) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid; prep uuid; begin
 select c.preparation_id into prep from um.discourse_responses r join um.courses c on c.id=r.course_id where r.id=target;
 perform um.lock_authoring_memory(prep);
 if not um.discourse_author(target) then raise exception 'DISCOURSE_FORBIDDEN'; end if;
 perform id from um.discourse_responses where id=target and revision=expected and state='submitted' and status in('pending','review_requested') for update;
 if not found then raise exception 'DISCOURSE_CHANGED'; end if;
 insert into um.discourse_evaluations(response_id,response_revision,evaluator_id,report) values(target,expected,auth.uid(),report) returning id into result;
 update um.discourse_responses set status='evaluated',updated_at=now() where id=target;
 return result;
end $$;
create or replace function um.guard_preparation() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.profile_id<>old.profile_id or new.creator_id<>old.creator_id or new.author_id<>old.author_id or new.purpose<>old.purpose then raise exception 'PREPARATION_SCOPE_IMMUTABLE'; end if;
 if (new.author_allowed<>old.author_allowed or new.discourse_allowed<>old.discourse_allowed) and not um.student_memory_access(old.profile_id)
 and not (pg_trigger_depth()>1 and not new.author_allowed and not new.discourse_allowed) then raise exception 'STUDENT_AUTHORIZATION_REQUIRED'; end if;
 if new.discourse_allowed and not new.author_allowed then raise exception 'AUTHOR_AUTHORIZATION_REQUIRED'; end if;
 return new;
end $$;
create or replace function um.transfer_memory_authority() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.holder_id is distinct from old.holder_id and (old.holder_id is not null or exists(select 1 from um.memory_items where profile_id=old.id) or exists(select 1 from um.preparations where profile_id=old.id)) then
  update um.memory_grants set active=false where profile_id=new.id;
  update um.preparations set author_allowed=false,discourse_allowed=false,revision=revision+1 where profile_id=new.id;
  new.memory_epoch=old.memory_epoch+1;
 end if;
 return new;
end $$;
create index discourse_responses_course_idx on um.discourse_responses(course_id,updated_at);
create index discourse_evaluations_response_idx on um.discourse_evaluations(response_id,created_at);
revoke all on function um.course_student(uuid),um.discourse_author(uuid),um.record_discourse_evaluation(uuid,integer,jsonb) from public,anon;
grant execute on function um.course_student(uuid),um.discourse_author(uuid),um.record_discourse_evaluation(uuid,integer,jsonb) to authenticated;
