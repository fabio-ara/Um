-- A student must know the human author before allowing disclosure. This lookup
-- is restricted to the app and an already accessible preparation; it is not a
-- directory of Auth users and does not disclose credentials or other metadata.
create function um.preparation_author_identity(target uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('label',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),u.email),'email',u.email)
 from um.preparations p join auth.users u on u.id=p.author_id
 where p.id=target and coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'um_channel','')='app'
 and um.preparation_access(target)
$$;
revoke all on function um.preparation_author_identity(uuid) from public,anon;
grant execute on function um.preparation_author_identity(uuid) to authenticated;
