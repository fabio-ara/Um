-- One familiarity declaration per reference; preserve existing IDs and grants.
update um.memory_items set question_key='QFP-14:'||(value->>'referenceId')
where question_key='QFP-14' and value->>'referenceId' is not null;
create function um.invalidate_reference_familiarity() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare child uuid; begin
 if new.value is not distinct from old.value and new.semantic_state=old.semantic_state and new.private_only=old.private_only then return new; end if;
 for child in select id from um.memory_items where profile_id=old.profile_id and question_key='QFP-14:'||old.id and semantic_state<>'deleted' loop
  perform um.withdraw_memory_derivatives(child);
  update um.memory_items set value=null,semantic_state='deleted',revision=revision+1,updated_at=now() where id=child;
 end loop;
 return new;
end $$;
create trigger invalidate_reference_familiarity after update on um.memory_items for each row execute function um.invalidate_reference_familiarity();
revoke all on function um.invalidate_reference_familiarity() from public,anon,authenticated;

-- The owner can find and revoke old invitations after closing the browser.
-- Neither bearer token nor token hash is exposed by this function.
create function um.group_invitation_list(target uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'expiresAt',i.expires_at,'revoked',i.revoked) order by i.expires_at,i.id),'[]'::jsonb)
 from um.study_group_invites i where i.group_id=target and exists(select 1 from um.study_group_members m where m.group_id=target and m.active and m.role='owner' and um.group_member_own(m.id))
$$;
revoke all on function um.group_invitation_list(uuid) from public,anon;
grant execute on function um.group_invitation_list(uuid) to authenticated;
