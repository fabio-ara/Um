-- Keep the association after a later incompatible edition, but admit an initial
-- invitation only for the same verified curriculum. No peer data permissions change.
create or replace function um.join_study_group(hash text,course uuid,display text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare invitation um.study_group_invites; profile uuid; member uuid;begin
 if not um.course_student(course) then raise exception 'GROUP_FORBIDDEN';end if;
 select * into invitation from um.study_group_invites where token_hash=hash and not revoked and expires_at>now() for share;
 if not found then raise exception 'GROUP_INVITE_UNAVAILABLE';end if;
 if not exists(select 1 from um.study_groups g join um.courses c on c.id=course join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where g.id=invitation.group_id and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=g.curriculum_version_id::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 perform pg_advisory_xact_lock(hashtextextended('group:'||invitation.group_id,0));
 select profile_id into profile from um.courses where id=course;
 if (select count(*) from um.study_group_members where group_id=invitation.group_id and active)>=100 then raise exception 'GROUP_LIMIT';end if;
 insert into um.study_group_members(group_id,profile_id,course_id,display_name) values(invitation.group_id,profile,course,display)
 on conflict(group_id,profile_id) do update set active=true,display_name=excluded.display_name,course_id=excluded.course_id,joint_preparation_id=null,revision=um.study_group_members.revision+1 returning id into member;
 delete from um.study_group_positions where member_id=member;
 return jsonb_build_object('groupId',invitation.group_id,'memberId',member,'profileId',profile);
end $$;
create or replace function um.authorize_joint_revision(target uuid,expected integer,preparation uuid) returns void language plpgsql security definer set search_path=pg_catalog as $$
declare member um.study_group_members;begin
 if not um.group_member_own(target) then raise exception 'GROUP_FORBIDDEN';end if;
 perform um.memory_epoch(m.profile_id,true) from um.study_group_members m where m.id=target;
 select * into member from um.study_group_members where id=target for update;
 if member.revision<>expected then raise exception 'GROUP_CHANGED';end if;
 if preparation is not null and not exists(select 1 from um.preparations p join um.courses c on c.preparation_id=p.id where p.id=preparation and c.id=member.course_id and p.profile_id=member.profile_id and p.author_allowed) then raise exception 'GROUP_AUTHOR_UNAVAILABLE';end if;
 update um.study_group_members set joint_preparation_id=preparation,revision=revision+1 where id=target;
end $$;

create function um.guard_joint_participant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare expected uuid; member um.study_group_members;begin
 select curriculum_version_id into expected from um.joint_revision_plans where id=new.plan_id;
 select * into member from um.study_group_members where id=new.member_id;
 if not member.active or member.joint_preparation_id is distinct from new.preparation_id then raise exception 'GROUP_CHANGED';end if;
 if not exists(select 1 from um.courses c join um.course_publications p on p.course_id=c.id and p.revision=c.active_revision where c.id=member.course_id and not p.withdrawn and p.package->'plan'->>'curriculumVersionId'=expected::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 if new.draft_id is not null and not exists(select 1 from um.course_drafts d where d.id=new.draft_id and d.course_id=member.course_id and d.plan->>'curriculumVersionId'=expected::text) then raise exception 'GROUP_CURRICULUM_CHANGED';end if;
 return new;
end $$;
create trigger guard_joint_participant before insert or update on um.joint_revision_participants for each row execute function um.guard_joint_participant();
