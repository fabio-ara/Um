-- Independent source budgets protect invalid requests without consuming another
-- student's code budget. Only a keyed digest is stored, never an IP address.
create table um.study_exchange_source_limits(
 bucket bigint not null,
 source_hash text not null check(source_hash ~ '^[a-f0-9]{64}$'),
 attempts integer not null check(attempts between 1 and 61),
 primary key(bucket,source_hash)
);
alter table um.study_exchange_source_limits enable row level security;
revoke all on um.study_exchange_source_limits from public,anon,authenticated;
create function um.consume_study_exchange_attempt(source_hash text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare b bigint; n integer; begin
 if source_hash is null or source_hash !~ '^[a-f0-9]{64}$' then return false; end if;
 b=floor(extract(epoch from clock_timestamp())/60);
 insert into um.study_exchange_source_limits(bucket,source_hash,attempts) values(b,source_hash,1)
 on conflict on constraint study_exchange_source_limits_pkey
 do update set attempts=least(61,um.study_exchange_source_limits.attempts+1)
 returning attempts into n;
 delete from um.study_exchange_source_limits where bucket<b-2;
 return n<=60;
end $$;
revoke all on function um.consume_study_exchange_attempt(text) from public,anon;
grant execute on function um.consume_study_exchange_attempt(text) to authenticated;
