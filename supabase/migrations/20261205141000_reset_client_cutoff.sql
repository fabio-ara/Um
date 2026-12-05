create or replace function um.data_epochs() returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare account uuid=auth.uid(); p uuid=um.study_profile(); result jsonb;begin
 if account is null then select holder_id into account from um.profiles where id=p;end if;
 if account is null and p is null or auth.uid() is not null and not um.session_valid() then raise exception 'RESET_IDENTITY_REQUIRED';end if;
 select jsonb_build_object('account',coalesce((select epoch from um.reset_epochs where scope='account' and subject_id=account),0),
  'profiles',coalesce((select jsonb_object_agg(subject_id,epoch) from um.reset_epochs where scope='profile' and
    (subject_id=p or um.profile_access(subject_id) or um.profile_admin(subject_id))),'{}'::jsonb)) into result;
 result=result||jsonb_build_object('resetCutoffs',coalesce((select jsonb_object_agg(e.subject_id,c.cutoff) from um.reset_epochs e join um.reset_campaigns c on c.id=e.campaign_id where e.scope='profile' and (e.subject_id=p or um.profile_access(e.subject_id) or um.profile_admin(e.subject_id))),'{}'::jsonb));
 return result;
end $$;