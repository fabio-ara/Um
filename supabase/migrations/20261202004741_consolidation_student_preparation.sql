create function um.request_preparation(target uuid,title text,objective jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid; author uuid;begin
 if not um.student_memory_access(target) then raise exception 'MEMORY_FORBIDDEN';end if;
 perform um.memory_epoch(target,true);
 select case when um.study_profile()=target then coalesce(holder_id,creator_id) else auth.uid() end into author from um.profiles where id=target;
 if author is null or objective->>'purpose' not in('contest','personal_integration') then raise exception 'PREPARATION_SCOPE_MISMATCH';end if;
 insert into um.preparations(profile_id,creator_id,author_id,purpose,title,objective,next_step,author_allowed)
 values(target,author,author,objective->>'purpose',title,objective||jsonb_build_object('scopeState','requested'),'Retomar no ChatGPT conectado ao Um: confirmar o objetivo, consultar somente referências autorizadas e preparar perguntas pertinentes no aplicativo.',true) returning id into result;
 return jsonb_build_object('preparationId',result,'profileId',target,'revision',1);
end $$;
revoke all on function um.request_preparation(uuid,text,jsonb) from public,anon;
grant execute on function um.request_preparation(uuid,text,jsonb) to authenticated;
