create table um.study_groups (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 300),
 curriculum_version_id uuid not null references um.curriculum_versions(id),
 created_at timestamptz not null default now()
);
create table um.study_group_members (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references um.study_groups(id) on delete cascade,
 profile_id uuid not null references um.profiles(id) on delete cascade,
 course_id uuid not null,
 display_name text not null check(length(display_name) between 1 and 100),
 role text not null default 'member' check(role in('owner','member')),
 active boolean not null default true,
 joint_preparation_id uuid references um.preparations(id) on delete set null,
 revision integer not null default 1,
 unique(group_id,profile_id),
 foreign key(course_id,profile_id) references um.courses(id,profile_id) on delete cascade
);
create table um.study_group_invites (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references um.study_groups(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null,
 revoked boolean not null default false
);
create table um.study_group_positions (
 member_id uuid primary key references um.study_group_members(id) on delete cascade,
 lease_id uuid,
 lease_epoch bigint not null default 0,
 position_epoch bigint not null default 0,
 data jsonb
);
create table um.joint_revision_plans (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references um.study_groups(id) on delete cascade,
 author_id uuid not null references auth.users(id),
 curriculum_version_id uuid not null references um.curriculum_versions(id),
 knowledge_ids uuid[] not null,
 created_at timestamptz not null default now()
);
create table um.joint_revision_participants (
 plan_id uuid not null references um.joint_revision_plans(id) on delete cascade,
 member_id uuid not null references um.study_group_members(id) on delete cascade,
 preparation_id uuid not null references um.preparations(id) on delete cascade,
 draft_id uuid references um.course_drafts(id) on delete set null,
 primary key(plan_id,member_id)
);
create function um.group_member_own(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.study_group_members m where m.id=target and m.active and um.course_student(m.course_id))
$$;
create function um.group_access(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.study_group_members m where m.group_id=target and m.active and um.course_student(m.course_id))
$$;
create function um.group_joint_author(target uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from um.study_group_members m where m.group_id=target and m.active and um.preparation_author(m.joint_preparation_id))
$$;
do $$ declare t text;begin foreach t in array array['study_groups','study_group_members','study_group_invites','study_group_positions','joint_revision_plans','joint_revision_participants'] loop
 execute format('alter table um.%I enable row level security',t);execute format('revoke all on um.%I from public,anon,authenticated',t);end loop;end $$;
grant select on um.study_groups,um.study_group_members,um.study_group_positions to authenticated;
grant select,insert on um.joint_revision_plans,um.joint_revision_participants to authenticated;
grant update(draft_id) on um.joint_revision_participants to authenticated;
create policy groups_read on um.study_groups for select to authenticated using(um.group_access(id) or um.group_joint_author(id));
create policy group_members_read on um.study_group_members for select to authenticated using(um.group_member_own(id) or active and um.preparation_author(joint_preparation_id));
create policy group_positions_read on um.study_group_positions for select to authenticated using(um.group_member_own(member_id));
create policy joint_plans_read on um.joint_revision_plans for select to authenticated using(author_id=auth.uid() and um.group_joint_author(group_id));
create policy joint_plans_write on um.joint_revision_plans for insert to authenticated with check(author_id=auth.uid() and um.group_joint_author(group_id));
create policy joint_participants_access on um.joint_revision_participants for all to authenticated using(um.preparation_author(preparation_id) and exists(select 1 from um.joint_revision_plans p where p.id=plan_id and p.author_id=auth.uid())) with check(um.preparation_author(preparation_id) and exists(select 1 from um.study_group_members m join um.joint_revision_plans p on p.group_id=m.group_id where m.id=member_id and m.active and m.joint_preparation_id=preparation_id and p.id=plan_id and p.author_id=auth.uid()));

create function um.create_study_group(course uuid,title text,display text,curriculum uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid; member uuid; profile uuid;begin
 if not um.course_student(course) then raise exception 'GROUP_FORBIDDEN';end if;
 select profile_id into profile from um.courses where id=course;
 if not exists(select 1 from um.course_publications p join um.courses c on c.id=p.course_id and c.active_revision=p.revision where c.id=course and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=curriculum::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 insert into um.study_groups(title,curriculum_version_id) values(title,curriculum) returning id into result;
 insert into um.study_group_members(group_id,profile_id,course_id,display_name,role) values(result,profile,course,display,'owner') returning id into member;
 return jsonb_build_object('groupId',result,'memberId',member,'profileId',profile);
end $$;
create function um.invite_study_group(target uuid,hash text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid;begin
 if not exists(select 1 from um.study_group_members m where m.group_id=target and m.active and m.role='owner' and um.course_student(m.course_id)) then raise exception 'GROUP_FORBIDDEN';end if;
 insert into um.study_group_invites(group_id,token_hash,expires_at) values(target,hash,now()+interval '7 days') returning id into result;return result;
end $$;
create function um.join_study_group(hash text,course uuid,display text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare invitation um.study_group_invites; profile uuid; member uuid;begin
 if not um.course_student(course) then raise exception 'GROUP_FORBIDDEN';end if;
 select * into invitation from um.study_group_invites where token_hash=hash and not revoked and expires_at>now() for share;
 if not found then raise exception 'GROUP_INVITE_UNAVAILABLE';end if;
 perform pg_advisory_xact_lock(hashtextextended('group:'||invitation.group_id,0));
 select profile_id into profile from um.courses where id=course;
 if (select count(*) from um.study_group_members where group_id=invitation.group_id and active)>=100 then raise exception 'GROUP_LIMIT';end if;
 insert into um.study_group_members(group_id,profile_id,course_id,display_name) values(invitation.group_id,profile,course,display)
 on conflict(group_id,profile_id) do update set active=true,display_name=excluded.display_name,course_id=excluded.course_id,joint_preparation_id=null,revision=um.study_group_members.revision+1 returning id into member;
 delete from um.study_group_positions where member_id=member;
 return jsonb_build_object('groupId',invitation.group_id,'memberId',member,'profileId',profile);
end $$;
create function um.leave_study_group(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target for update;
 update um.study_group_members set active=false,joint_preparation_id=null,revision=revision+1 where id=target;
 delete from um.study_group_positions where member_id=target;
end $$;
create function um.authorize_joint_revision(target uuid,expected integer,preparation uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare member um.study_group_members;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform um.memory_epoch(m.profile_id,true) from um.study_group_members m where m.id=target;
 select * into member from um.study_group_members where id=target for update;
 if member.revision<>expected then raise exception 'GROUP_CHANGED';end if;
 if preparation is not null and not exists(select 1 from um.preparations p where p.id=preparation and p.profile_id=member.profile_id and p.author_allowed) then raise exception 'GROUP_AUTHOR_UNAVAILABLE';end if;
 update um.study_group_members set joint_preparation_id=preparation,revision=revision+1 where id=target;
end $$;
create function um.claim_group_position(target uuid,lease uuid) returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare result bigint;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target and active for share;
 insert into um.study_group_positions(member_id,lease_id,lease_epoch) values(target,lease,1)
 on conflict(member_id) do update set lease_id=excluded.lease_id,lease_epoch=um.study_group_positions.lease_epoch+1,data=jsonb_set(um.study_group_positions.data,'{online}','false') returning lease_epoch into result;
 return result;
end $$;
create function um.save_group_position(target uuid,lease uuid,epoch bigint,payload jsonb) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare pkg jsonb; block jsonb; completed integer; safe jsonb;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform id from um.study_group_members where id=target and active for share;
 select p.package into pkg from um.study_group_members m join um.course_editions e on e.course_id=m.course_id join um.course_publications p on p.course_id=e.course_id and p.revision=e.latest_revision where m.id=target and e.id=(payload->>'editionId')::uuid and not p.withdrawn;
 if pkg is null or pkg->'plan'->>'curriculumVersionId' is distinct from payload->>'curriculumVersionId' then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 select b into block from jsonb_array_elements(pkg->'plan'->'learningBlocks') b where b->>'id'=payload->>'learningBlockId';
 if block is null then raise exception 'GROUP_BLOCK_UNAVAILABLE';end if;
 select count(*)::integer into completed from jsonb_array_elements_text(block->'screenIds') s join um.course_edition_progress p on p.edition_id=(payload->>'editionId')::uuid where coalesce((p.data->'visited'->>(s||':'||(pkg->'screenHashes'->>s)))::boolean,false);
 safe=jsonb_build_object('curriculumVersionId',payload->'curriculumVersionId','learningBlockId',payload->'learningBlockId','editionId',payload->'editionId','sequence',(payload->>'sequence')::bigint,'observedAt',payload->'observedAt','receivedAt',clock_timestamp(),'online',coalesce((payload->>'online')::boolean,false) and (payload->>'observedAt')::timestamptz between clock_timestamp()-interval '60 seconds' and clock_timestamp()+interval '5 seconds','completedScreens',completed,'totalScreens',jsonb_array_length(block->'screenIds'));
 update um.study_group_positions set data=safe,position_epoch=epoch where member_id=target and lease_id=lease and lease_epoch=epoch and (position_epoch<>epoch or data is null or (data->>'sequence')::bigint<(payload->>'sequence')::bigint) and (data is null or (data->>'observedAt')::timestamptz>clock_timestamp()+interval '5 seconds' or (data->>'observedAt')::timestamptz<=(payload->>'observedAt')::timestamptz);
 if not found then raise exception 'GROUP_LEASE_CHANGED';end if;
end $$;
-- Peers can read only chosen aliases and a minimal current/last-known position.
-- No profile IDs, course bodies, answers, marks, notes or error maps leave here.
create function um.group_positions(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare result jsonb;begin
 if not um.group_access(target) then raise exception 'GROUP_FORBIDDEN';end if;
 select coalesce(jsonb_agg(jsonb_build_object('memberId',m.id,'name',m.display_name,'position',case when p.data is null then null else jsonb_build_object('curriculumVersionId',p.data->'curriculumVersionId','learningBlockId',p.data->'learningBlockId','editionId',p.data->'editionId','observedAt',p.data->'observedAt','receivedAt',p.data->'receivedAt','online',coalesce((p.data->>'online')::boolean,false) and (p.data->>'observedAt')::timestamptz>now()-interval '60 seconds','completedScreens',p.data->'completedScreens','totalScreens',p.data->'totalScreens') end) order by m.id),'[]'::jsonb) into result
 from um.study_group_members m left join um.study_group_positions p on p.member_id=m.id where m.group_id=target and m.active;
 return result;
end $$;
create function um.revoke_group_invite(target uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 update um.study_group_invites i set revoked=true where i.id=target and exists(select 1 from um.study_group_members m where m.group_id=i.group_id and m.active and m.role='owner' and um.course_student(m.course_id));
 if not found then raise exception 'GROUP_FORBIDDEN';end if;
end $$;
revoke all on function um.revoke_group_invite(uuid) from public,anon;grant execute on function um.revoke_group_invite(uuid) to authenticated;
create index study_group_members_course_idx on um.study_group_members(course_id);
create index study_group_members_profile_idx on um.study_group_members(profile_id);
create index study_group_members_preparation_idx on um.study_group_members(joint_preparation_id);
create index study_group_invites_group_idx on um.study_group_invites(group_id);
create index joint_revision_plans_group_idx on um.joint_revision_plans(group_id);
create index joint_revision_participants_preparation_idx on um.joint_revision_participants(preparation_id);
revoke all on function um.group_member_own(uuid),um.group_access(uuid),um.group_joint_author(uuid),um.create_study_group(uuid,text,text,uuid),um.invite_study_group(uuid,text),um.join_study_group(text,uuid,text),um.leave_study_group(uuid),um.authorize_joint_revision(uuid,integer,uuid),um.claim_group_position(uuid,uuid),um.save_group_position(uuid,uuid,bigint,jsonb),um.group_positions(uuid) from public,anon;
grant execute on function um.group_member_own(uuid),um.group_access(uuid),um.group_joint_author(uuid),um.create_study_group(uuid,text,text,uuid),um.invite_study_group(uuid,text),um.join_study_group(text,uuid,text),um.leave_study_group(uuid),um.authorize_joint_revision(uuid,integer,uuid),um.claim_group_position(uuid,uuid),um.save_group_position(uuid,uuid,bigint,jsonb),um.group_positions(uuid) to authenticated;
