-- Expired invitations must not reserve the profile forever. Serialize all
-- ownership decisions on the profile before touching the transfer row.
create or replace function um.request_profile_transfer(target uuid,destination text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare recipient uuid; result uuid; p um.profiles; begin
 select * into p from um.profiles where id=target for update;
 if not found or not um.profile_admin(target) then raise exception 'FORBIDDEN'; end if;
 select id into recipient from auth.users where lower(email)=lower(destination) and email_confirmed_at is not null;
 if recipient is null or recipient=auth.uid() then raise exception 'DESTINATION_UNAVAILABLE'; end if;
 update um.profile_transfers set status='cancelled'
 where profile_id=target and status='pending' and expires_at<=now();
 insert into um.profile_transfers(profile_id,from_id,to_id,profile_revision,profile_label)
 values(target,auth.uid(),recipient,p.revision,coalesce(nullif(left(p.fields->>'name',200),''),'Perfil de estudo')) returning id into result;
 return result;
end $$;

create or replace function um.accept_profile_transfer(target uuid,accept boolean) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare t um.profile_transfers; p um.profiles; profile uuid; begin
 if not um.session_valid() then raise exception 'UNAUTHENTICATED'; end if;
 select profile_id into profile from um.profile_transfers where id=target and to_id=auth.uid();
 if not found then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 select * into p from um.profiles where id=profile for update;
 if not found then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 select * into t from um.profile_transfers where id=target and to_id=auth.uid() for update;
 if not found or t.status<>'pending' or t.expires_at<=now() then raise exception 'TRANSFER_UNAVAILABLE'; end if;
 if p.revision<>t.profile_revision or coalesce(p.holder_id,p.creator_id)<>t.from_id then raise exception 'TRANSFER_CONFLICT'; end if;
 if accept then
  update um.profiles set holder_id=auth.uid(),creator_access=false,revision=revision+1 where id=p.id;
  update um.invites set revoked=true where profile_id=p.id;
  update um.study_codes set revoked=true,revision=revision+1 where profile_id=p.id;
  update um.profile_transfers set status='accepted' where id=t.id;
 else update um.profile_transfers set status='declined' where id=t.id; end if;
 return p.id;
end $$;

-- Keep old transient counters identifiable; only validated capabilities consume
-- their own budget. Random invalid input cannot exhaust another student's code.
alter table um.study_exchange_limits add column code_id uuid not null default '00000000-0000-0000-0000-000000000000';
alter table um.study_exchange_limits drop constraint study_exchange_limits_pkey;
alter table um.study_exchange_limits add primary key(bucket,code_id);
create or replace function um.exchange_study_code(code_hash text,session_id uuid,session_hash text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare c um.study_codes; n integer; b bigint; begin
 select * into c from um.study_codes where token_hash=code_hash and not revoked and expires_at>now() for share;
 if not found then return null; end if;
 b=floor(extract(epoch from clock_timestamp())/60);
 insert into um.study_exchange_limits(bucket,attempts,code_id) values(b,1,c.id)
 on conflict(bucket,code_id) do update set attempts=um.study_exchange_limits.attempts+1 returning attempts into n;
 delete from um.study_exchange_limits where bucket<b-2;
 if n>60 then return null; end if;
 insert into um.study_sessions values(session_id,c.id,session_hash,least(c.expires_at,now()+interval '30 days'));
 return c.profile_id;
end $$;
