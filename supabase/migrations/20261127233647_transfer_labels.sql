-- Snapshot only the identifying label intentionally shared with the recipient.
alter table um.profile_transfers add column profile_label text not null default 'Perfil de estudo';
create or replace function um.request_profile_transfer(target uuid,destination text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare recipient uuid; result uuid; p um.profiles; begin
 if not um.profile_admin(target) then raise exception 'FORBIDDEN'; end if;
 select * into p from um.profiles where id=target for update;
 select id into recipient from auth.users where lower(email)=lower(destination) and email_confirmed_at is not null;
 if recipient is null or recipient=auth.uid() then raise exception 'DESTINATION_UNAVAILABLE'; end if;
 insert into um.profile_transfers(profile_id,from_id,to_id,profile_revision,profile_label)
 values(target,auth.uid(),recipient,p.revision,coalesce(nullif(left(p.fields->>'name',200),''),'Perfil de estudo')) returning id into result;
 return result;
end $$;
