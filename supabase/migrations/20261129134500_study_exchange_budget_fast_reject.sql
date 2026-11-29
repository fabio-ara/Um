-- Once a source's fixed UTC-minute budget is exhausted, reject without another
-- row version or row lock. The guarded UPSERT still serializes the last slot.
create or replace function um.consume_study_exchange_attempt(source_hash text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare b bigint; n integer; begin
 if source_hash is null or source_hash !~ '^[a-f0-9]{64}$' then return false; end if;
 b=floor(extract(epoch from clock_timestamp())/60);
 if exists(select 1 from um.study_exchange_source_limits l where l.bucket=b and l.source_hash=consume_study_exchange_attempt.source_hash and l.attempts>=61) then return false; end if;
 insert into um.study_exchange_source_limits(bucket,source_hash,attempts) values(b,source_hash,1)
 on conflict on constraint study_exchange_source_limits_pkey
 do update set attempts=um.study_exchange_source_limits.attempts+1
 where um.study_exchange_source_limits.attempts<61
 returning attempts into n;
 if n=1 then delete from um.study_exchange_source_limits where bucket<b-2; end if;
 return coalesce(n<=60,false);
end $$;
