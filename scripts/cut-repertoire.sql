-- Conversão única do repertório anterior (revisões 0.7 a 0.12.1) para o
-- esquema um.entries/entry_versions/entry_links. Executar dentro da
-- transação de corte, depois de scripts/entries.sql e com os escritores
-- antigos parados. Qualquer ambiguidade interrompe a transação inteira.

do $$
begin
 if to_regclass('um.entries') is null or to_regclass('um.entry_versions') is null
    or to_regclass('um.entry_links') is null then
  raise exception 'CORTE_REPERTORIO_DESTINO_AUSENTE';
 end if;
 if to_regclass('um.guided_references') is null or to_regclass('um.repertoire_stories') is null
    or to_regclass('um.repertoire_fichas') is null then
  raise exception 'CORTE_REPERTORIO_ORIGEM_AUSENTE';
 end if;
end $$;

drop table if exists pg_temp.cut_inserted,pg_temp.cut_ref,pg_temp.cut_story,
 pg_temp.cut_ficha,pg_temp.cut_mem_target,pg_temp.cut_occ,pg_temp.cut_primary_answer,
 pg_temp.cut_answer_event,pg_temp.cut_eu,pg_temp.cut_tipo,pg_temp.cut_extra_name,
 pg_temp.cut_canonical_identity,pg_temp.cut_canonical_answer,pg_temp.cut_story_version,pg_temp.cut_ver;
create temporary table cut_inserted(profile_id uuid not null,id uuid not null,primary key(profile_id,id));
create temporary table cut_ref(profile_id uuid not null,ref_id uuid not null,ficha_id uuid not null,primary key(profile_id,ref_id));
create temporary table cut_story(profile_id uuid not null,story_id uuid not null,relato_id uuid not null,
 titulo text not null,texto text not null,natureza text,evento_id uuid,primary key(profile_id,story_id));
create temporary table cut_ficha(profile_id uuid not null,ficha_id uuid not null,target_id uuid not null,primary key(profile_id,ficha_id));
create temporary table cut_mem_target(profile_id uuid not null,item_id uuid not null,target_id uuid not null,primary key(profile_id,item_id));
create temporary table cut_occ(profile_id uuid not null,occasion_id uuid not null,ficha_id uuid not null,target_id uuid not null,event_id uuid not null,primary key(profile_id,occasion_id));
create temporary table cut_primary_answer(profile_id uuid not null,occasion_id uuid not null,answer_id uuid not null,primary key(profile_id,occasion_id));
create temporary table cut_answer_event(profile_id uuid not null,answer_id uuid not null,event_id uuid not null,primary key(profile_id,answer_id));
create temporary table cut_eu(profile_id uuid primary key,eu_id uuid not null);
create temporary table cut_tipo(profile_id uuid not null,ficha_id uuid not null,tipo boolean not null,primary key(profile_id,ficha_id));
create temporary table cut_extra_name(ord bigint generated always as identity,profile_id uuid not null,ficha_id uuid not null,nome text not null);
create temporary table cut_canonical_identity(profile_id uuid not null,item_id uuid not null,target_id uuid not null,primary key(profile_id,item_id));
create temporary table cut_canonical_answer(profile_id uuid not null,answer_id uuid not null,primary key(profile_id,answer_id));
create temporary table cut_story_version(profile_id uuid not null,story_id uuid not null,revision integer not null,
 titulo text not null,texto text not null,natureza text,original text,metadata jsonb not null default '{}',updated_at timestamptz not null default now(),
 primary key(profile_id,story_id,revision));
create temporary table cut_ver(id bigint generated always as identity,profile_id uuid not null,entry_id uuid not null,
 updated_at timestamptz not null default now(),body jsonb not null);

create function pg_temp.cut_uuid(ns text,key text) returns uuid language sql immutable as $$
 select (substr(h,1,8)||'-'||substr(h,9,4)||'-5'||substr(h,14,3)||'-8'||substr(h,18,3)||'-'||substr(h,21,12))::uuid
 from (select md5(ns||':'||coalesce(key,''))) s(h)
$$;

create function pg_temp.cut_value_text(v jsonb) returns text language plpgsql immutable as $$
declare t text; out text;
begin
 if v is null or jsonb_typeof(v) is null or jsonb_typeof(v)='null' then return null; end if;
 t:=jsonb_typeof(v);
 if t='string' then return v #>> '{}'; end if;
 if t in ('number','boolean') then return v::text; end if;
 if t='array' then
  if jsonb_array_length(v)=0 then return null; end if;
  if exists(select 1 from jsonb_array_elements(v) x where jsonb_typeof(x) in ('object','array')) then
   select string_agg(pg_temp.cut_value_text(x),E'\n' order by ord) into out
   from jsonb_array_elements(v) with ordinality as e(x,ord);
  else
   select string_agg(pg_temp.cut_value_text(x),' · ' order by ord) into out
   from jsonb_array_elements(v) with ordinality as e(x,ord);
  end if;
  return nullif(btrim(out),'');
 end if;
 if t='object' then
  select string_agg(key||': '||pg_temp.cut_value_text(value),' · ' order by ord) into out
  from jsonb_each(v) with ordinality as e(key,value,ord)
  where key<>'id' and pg_temp.cut_value_text(value) is not null;
  return nullif(btrim(out),'');
 end if;
 return null;
end $$;

create function pg_temp.cut_answer_text(prompt text,value text) returns text language sql immutable as $$
 select case when nullif(btrim(coalesce(value,'')),'') is null then null
  when nullif(btrim(coalesce(prompt,'')),'') is null then value
  when lower(btrim(prompt))=lower(btrim(value)) then value
  else btrim(prompt)||E'\n'||value end
$$;

create function pg_temp.cut_nature(v text) returns text language sql immutable as $$
 select case lower(coalesce(v,''))
  when 'memory' then 'memoria' when 'hypothesis' then 'hipotese' when 'reported' then 'relatado'
  when 'interpretation' then 'interpretacao' when 'study' then 'estudo' when 'unspecified' then null
  when '' then null else nullif(btrim(v),'') end
$$;

create function pg_temp.cut_title(v text) returns text language sql immutable as $$
 select left(coalesce(nullif(btrim(coalesce(v,'')),''),'Lembrança sem título'),1000)
$$;

create function pg_temp.cut_story_text(v_title text,v_body text) returns text language sql immutable as $$
 select coalesce(nullif(btrim(coalesce(v_body,'')),''),nullif(btrim(coalesce(v_title,'')),''),'Lembrança sem título')
$$;

create function pg_temp.cut_time_text(t jsonb,kind text default null) returns text language plpgsql immutable as $$
declare parts text[]:='{}'; k text; v jsonb; mapped text;
begin
 if kind is not null and lower(kind)<>'event' then
  mapped:=case lower(kind) when 'habit' then 'hábito' when 'phase' then 'fase' when 'change' then 'mudança' else kind end;
  parts:=array_append(parts,'Tipo de ocasião: '||mapped);
 end if;
 if t is not null and jsonb_typeof(t)='object' then
  if nullif(btrim(coalesce(t->>'expression','')),'') is not null then parts:=array_append(parts,'Quando: '||btrim(t->>'expression')); end if;
  if nullif(btrim(coalesce(t->>'kind','')),'') is not null and t->>'kind'<>'expression' then parts:=array_append(parts,'Forma do tempo: '||(t->>'kind')); end if;
  if nullif(btrim(coalesce(t->>'start','')),'') is not null then parts:=array_append(parts,'Início: '||btrim(t->>'start')); end if;
  if nullif(btrim(coalesce(t->>'end','')),'') is not null then parts:=array_append(parts,'Fim: '||btrim(t->>'end')); end if;
  if t ? 'ageStart' or t ? 'ageEnd' then parts:=array_append(parts,'Idade: '||coalesce(t->>'ageStart','?')||' a '||coalesce(t->>'ageEnd','?')); end if;
  if lower(coalesce(t->>'approximate','')) in ('true','t','1') then parts:=array_append(parts,'aproximado'); end if;
  if nullif(btrim(coalesce(t->>'certainty','')),'') is not null then parts:=array_append(parts,'Certeza: '||btrim(t->>'certainty')); end if;
  if nullif(btrim(coalesce(t->>'frequency','')),'') is not null then parts:=array_append(parts,'Frequência: '||btrim(t->>'frequency')); end if;
  if nullif(btrim(coalesce(t->>'duration','')),'') is not null then parts:=array_append(parts,'Duração: '||btrim(t->>'duration')); end if;
  if nullif(btrim(coalesce(t->>'relation','')),'') is not null then parts:=array_append(parts,'Relação: '||btrim(t->>'relation')); end if;
  if nullif(btrim(coalesce(t->>'milestoneId','')),'') is not null then parts:=array_append(parts,'Marco: '||btrim(t->>'milestoneId')); end if;
  for k,v in select key,value from jsonb_each(t)
   where key not in ('expression','kind','start','end','ageStart','ageEnd','approximate','certainty','frequency','duration','relation','milestoneId','milestoneKind')
     and pg_temp.cut_value_text(value) is not null loop
   parts:=array_append(parts,k||': '||pg_temp.cut_value_text(v));
  end loop;
 end if;
 return nullif(array_to_string(parts,' · '),'');
end $$;

create function pg_temp.cut_add(p_profile uuid,p_id uuid,p_kind text,p_body jsonb) returns void language plpgsql as $$
begin
 if p_profile is null or p_id is null then raise exception 'CONVERSAO_ENTRADA_INVALIDA'; end if;
 if not exists(select 1 from um.profiles where id=p_profile) then
  raise exception 'CONVERSAO_PERFIL_AUSENTE: %',p_profile;
 end if;
 if p_kind not in ('relato','evento','ficha','marca','ligacao','nota','rascunho') then
  raise exception 'CONVERSAO_TIPO_INVALIDO: %',p_kind;
 end if;
 if p_body is null or jsonb_typeof(p_body)<>'object' then raise exception 'CONVERSAO_CORPO_INVALIDO: %',p_id; end if;
 if exists(select 1 from um.entries where profile_id=p_profile and id=p_id) then
  raise exception 'CONVERSAO_ID_DUPLICADO: %',p_id;
 end if;
 insert into um.entries(profile_id,id,kind,revision,body) values(p_profile,p_id,p_kind,1,p_body);
 insert into um.entry_versions(profile_id,id,kind,revision,body,author_id,operation_id)
 values(p_profile,p_id,p_kind,1,p_body,null,null);
 insert into pg_temp.cut_inserted(profile_id,id) values(p_profile,p_id);
end $$;

create function pg_temp.cut_try_ts(v text) returns timestamptz language plpgsql immutable as $$
begin
 if v is null or btrim(v)='' then return null; end if;
 begin return v::timestamptz; exception when others then return null; end;
end $$;

-- Insere uma entrada com todas as revisões fornecidas em ordem crescente;
-- a última revisão do vetor é o estado atual em um.entries.
create function pg_temp.cut_add_versioned(p_profile uuid,p_id uuid,p_kind text,p_versions jsonb) returns void language plpgsql as $$
declare v jsonb; rev integer; prev integer:=0; last_body jsonb; last_rev integer; n integer:=0;
begin
 if p_profile is null or p_id is null then raise exception 'CONVERSAO_ENTRADA_INVALIDA'; end if;
 if not exists(select 1 from um.profiles where id=p_profile) then raise exception 'CONVERSAO_PERFIL_AUSENTE: %',p_profile; end if;
 if p_kind not in ('relato','evento','ficha','marca','ligacao','nota','rascunho') then raise exception 'CONVERSAO_TIPO_INVALIDO: %',p_kind; end if;
 if p_versions is null or jsonb_typeof(p_versions)<>'array' or jsonb_array_length(p_versions)=0 then
  raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: %',p_id;
 end if;
 if exists(select 1 from um.entries where profile_id=p_profile and id=p_id) then raise exception 'CONVERSAO_ID_DUPLICADO: %',p_id; end if;
 for v in select value from jsonb_array_elements(p_versions) loop
  n:=n+1;
  if coalesce(v->>'revision','') !~ '^[0-9]+$' then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: %',p_id; end if;
  rev:=(v->>'revision')::integer;
  if rev<=prev then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: %',p_id; end if;
  if v->'body' is null or jsonb_typeof(v->'body')<>'object' then raise exception 'CONVERSAO_CORPO_INVALIDO: %',p_id; end if;
  prev:=rev; last_body:=v->'body'; last_rev:=rev;
 end loop;
 insert into um.entries(profile_id,id,kind,revision,body) values(p_profile,p_id,p_kind,last_rev,last_body);
 for v in select value from jsonb_array_elements(p_versions) loop
  insert into um.entry_versions(profile_id,id,kind,revision,body,author_id,operation_id,updated_at)
  values(p_profile,p_id,p_kind,(v->>'revision')::integer,v->'body',null,null,
   coalesce(pg_temp.cut_try_ts(v->>'updated_at'),now()));
 end loop;
 insert into pg_temp.cut_inserted(profile_id,id) values(p_profile,p_id);
end $$;

create function pg_temp.cut_ver_add(p_profile uuid,p_entry uuid,p_updated timestamptz,p_body jsonb) returns void language plpgsql as $$
begin
 if p_body is null or jsonb_typeof(p_body)<>'object' then return; end if;
 insert into pg_temp.cut_ver(profile_id,entry_id,updated_at,body)
 values(p_profile,p_entry,coalesce(p_updated,now()),p_body);
end $$;

-- Consolida as candidatas históricas (ordem cronológica), remove repetições
-- consecutivas e garante que a última revisão seja o corpo atual.
create function pg_temp.cut_finish_versions(p_profile uuid,p_entry uuid,p_current jsonb,p_current_at timestamptz default now())
returns jsonb language plpgsql as $$
declare rec record; bodies jsonb[]:='{}'; ats timestamptz[]:='{}'; n integer:=0; i integer; out jsonb:='[]'::jsonb;
begin
 if p_current is null or jsonb_typeof(p_current)<>'object' then raise exception 'CONVERSAO_CORPO_INVALIDO: %',p_entry; end if;
 for rec in select body,updated_at from pg_temp.cut_ver
  where profile_id=p_profile and entry_id=p_entry order by updated_at,id
 loop
  if n=0 or bodies[n] is distinct from rec.body then
   n:=n+1; bodies[n]:=rec.body; ats[n]:=coalesce(rec.updated_at,now());
  else ats[n]:=coalesce(rec.updated_at,now()); end if;
 end loop;
 if n=0 or bodies[n] is distinct from p_current then
  n:=n+1; bodies[n]:=p_current; ats[n]:=coalesce(p_current_at,now());
 else ats[n]:=coalesce(p_current_at,now()); end if;
 for i in 1..n loop
  out:=out||jsonb_build_array(jsonb_build_object('revision',i,'body',bodies[i],'updated_at',ats[i]));
 end loop;
 delete from pg_temp.cut_ver where profile_id=p_profile and entry_id=p_entry;
 return out;
end $$;

create function pg_temp.cut_answer_history(p_profile uuid,p_answer uuid)
returns table(at timestamptz,ordinal integer,rv integer,prompt text,val jsonb,natureza text)
language sql stable as $$
 with ans as (select * from um.repertoire_answers where profile_id=p_profile and id=p_answer)
 select coalesce(pg_temp.cut_try_ts(fh.snapshot->>'updated_at'),pg_temp.cut_try_ts(fh.snapshot->>'created_at'),fh.recorded_at,now()) as at,
  1 as ordinal,fh.revision as rv,
  coalesce(fh.snapshot->'question_snapshot'->>'prompt','') as prompt,
  fh.snapshot->'value' as val,
  coalesce(fh.snapshot->>'nature','') as natureza
 from um.repertoire_ficha_history fh
 where fh.profile_id=p_profile and fh.kind='answer' and fh.record_id=p_answer
  and fh.snapshot is not null and jsonb_typeof(fh.snapshot)='object' and coalesce(fh.snapshot->>'deleted_at','')=''
 union all
 select coalesce(pg_temp.cut_try_ts(gh.provenance->>'recordedAt'),gh.recorded_at,now()),2,gh.revision,
  coalesce(gh.provenance->>'questionPrompt',gh.provenance->>'prompt',''),gh.value,null::text
 from ans a join um.guided_answer_history gh on gh.profile_id=a.profile_id and gh.item_id=a.legacy_memory_id
 where a.legacy_memory_id is not null and gh.state='answered' and gh.value is not null
 union all
 select coalesce(pg_temp.cut_try_ts(fh.snapshot->>'updated_at'),pg_temp.cut_try_ts(fh.snapshot->>'created_at'),fh.recorded_at,now()),3,fh.revision,
  coalesce(fh.snapshot->'provenance'->>'questionPrompt',fh.snapshot->'provenance'->>'prompt',''),fh.snapshot->'value',null::text
 from ans a join um.repertoire_ficha_history fh on fh.profile_id=a.profile_id and fh.kind='memory' and fh.record_id=a.legacy_memory_id
 where a.legacy_memory_id is not null and fh.snapshot is not null and jsonb_typeof(fh.snapshot)='object'
  and coalesce(fh.snapshot->>'semantic_state','')='answered' and fh.snapshot ? 'value'
$$;

create function pg_temp.cut_occasion_body(p_label text,p_kind text,p_time jsonb,p_prompt text,p_value text,p_nature text,p_id uuid) returns jsonb
language plpgsql immutable as $$
declare titulo text; texto text; nat text; body jsonb;
begin
 titulo:=coalesce(nullif(btrim(coalesce(p_label,'')),''),nullif(btrim(coalesce(p_prompt,'')),''),'Ocasião');
 if char_length(titulo)>1000 then titulo:=left(titulo,1000); end if;
 if nullif(btrim(coalesce(p_value,'')),'') is not null then texto:=p_value;
 else texto:=coalesce(nullif(btrim(coalesce(p_label,'')),''),nullif(btrim(coalesce(p_time->>'expression','')),''),'Ocasião'); end if;
 if char_length(texto)>1500000 then raise exception 'CONVERSAO_TEXTO_EXCEDE_LIMITE: ocasiao %',p_id; end if;
 body:=jsonb_build_object('titulo',titulo,'texto',texto);
 nat:=pg_temp.cut_nature(p_nature);
 if nat is not null then body:=body||jsonb_build_object('perspectiva',nat); end if;
 return body;
end $$;

create function pg_temp.cut_answer_event_body(p_prompt text,p_value text,p_nature text,p_id uuid) returns jsonb
language plpgsql immutable as $$
declare titulo text; texto text; nat text; body jsonb;
begin
 titulo:=left(coalesce(nullif(btrim(coalesce(p_prompt,'')),''),'Resposta'),1000);
 texto:=case when nullif(btrim(coalesce(p_value,'')),'') is not null then p_value else titulo end;
 if char_length(texto)>1500000 then raise exception 'CONVERSAO_TEXTO_EXCEDE_LIMITE: resposta %',p_id; end if;
 body:=jsonb_build_object('titulo',titulo,'texto',texto);
 nat:=pg_temp.cut_nature(p_nature);
 if nat is not null then body:=body||jsonb_build_object('perspectiva',nat); end if;
 return body;
end $$;

create function pg_temp.cut_answer_note_body(p_em uuid,p_prompt text,p_value text,p_classe text,p_id uuid) returns jsonb
language plpgsql immutable as $$
declare texto text; classe text;
begin
 if nullif(btrim(coalesce(p_value,'')),'') is null then return null; end if;
 texto:=pg_temp.cut_answer_text(p_prompt,p_value);
 if char_length(texto)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: resposta %',p_id; end if;
 classe:=left(btrim(coalesce(p_classe,'informacao')),1000);
 if classe='' then classe:='informacao'; end if;
 return jsonb_build_object('em',p_em,'texto',texto,'classe',classe);
end $$;

create function pg_temp.cut_answer_original_note(p_profile uuid,p_answer uuid,p_dest uuid,p_original jsonb,p_current text)
returns void language plpgsql as $$
declare ot text; hist record;
begin
 if p_dest is null then return; end if;
 ot:=pg_temp.cut_value_text(p_original);
 if nullif(btrim(coalesce(ot,'')),'') is null then return; end if;
 if btrim(coalesce(p_current,''))=btrim(ot) then return; end if;
 for hist in select * from pg_temp.cut_answer_history(p_profile,p_answer) loop
  if btrim(coalesce(pg_temp.cut_value_text(hist.val),''))=btrim(ot) then return; end if;
 end loop;
 if char_length(ot)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: original resposta %',p_answer; end if;
 perform pg_temp.cut_add(p_profile,pg_temp.cut_uuid('nota_texto_original_resposta',p_answer::text),'nota',
  jsonb_build_object('em',p_dest,'texto',ot,'classe','texto_original'));
end $$;

-- Versões de um evento de ocasião combinam a cronologia das mudanças da
-- ocasião (título/tempo) e da resposta primária (texto/perspectiva).
create function pg_temp.cut_occasion_event_versions(p_profile uuid,p_occ uuid,p_primary uuid,p_current jsonb,p_current_at timestamptz)
returns jsonb language plpgsql as $$
declare o record; occ_has boolean; ans_has boolean; rec record;
 a_prompt text; a_value text; a_nature text; a_rev integer; a_legacy uuid; a_updated timestamptz;
 cur_label text:=''; cur_kind text:='event'; cur_time jsonb:='{"expression":""}'::jsonb;
 cur_prompt text:=''; cur_value text:=null; cur_nature text:=null; body jsonb;
 have_state boolean:=false; prev_at timestamptz;
begin
 select oc.label,oc.kind,oc.time,oc.revision,oc.updated_at,oc.created_at into o
 from um.repertoire_occasions oc where oc.profile_id=p_profile and oc.id=p_occ;
 if not found then raise exception 'CONVERSAO_OCASIAO_AUSENTE: %',p_occ; end if;
 occ_has:=exists(select 1 from um.repertoire_ficha_history fh where fh.profile_id=p_profile and fh.kind='occasion' and fh.record_id=p_occ);
 if o.revision>1 and not occ_has then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: ocasiao %',p_occ; end if;
 if p_primary is not null then
  select a.question_snapshot->>'prompt',pg_temp.cut_value_text(a.value),a.nature,a.revision,a.legacy_memory_id,a.updated_at
   into a_prompt,a_value,a_nature,a_rev,a_legacy,a_updated
  from um.repertoire_answers a where a.profile_id=p_profile and a.id=p_primary;
  if not found then raise exception 'CONVERSAO_RESPOSTA_AUSENTE: %',p_primary; end if;
  ans_has:=exists(select 1 from um.repertoire_ficha_history fh where fh.profile_id=p_profile and fh.kind='answer' and fh.record_id=p_primary)
   or (a_legacy is not null and (
    exists(select 1 from um.guided_answer_history gh where gh.profile_id=p_profile and gh.item_id=a_legacy)
    or exists(select 1 from um.repertoire_ficha_history fh where fh.profile_id=p_profile and fh.kind='memory' and fh.record_id=a_legacy)));
  if a_rev>1 and not ans_has then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: resposta %',p_primary; end if;
 else
  ans_has:=true;
 end if;
 if not occ_has then
  cur_label:=coalesce(o.label,''); cur_kind:=coalesce(o.kind,'event');
  cur_time:=case when jsonb_typeof(o.time)='object' then o.time else '{"expression":""}'::jsonb end;
 end if;
 if p_primary is not null and not ans_has then
  cur_prompt:=coalesce(a_prompt,''); cur_value:=nullif(a_value,''); cur_nature:=nullif(a_nature,'');
 end if;
 for rec in
  select t.at,t.ord,t.rv,t.kind,t.state from (
   -- mudanças da ocasião
   select coalesce(pg_temp.cut_try_ts(fh.snapshot->>'updated_at'),pg_temp.cut_try_ts(fh.snapshot->>'created_at'),fh.recorded_at,now()) at,
    1 ord,fh.revision rv,'occ'::text kind,
    jsonb_build_object('label',coalesce(fh.snapshot->>'label',''),'kind',coalesce(fh.snapshot->>'kind','event'),
     'time',case when jsonb_typeof(fh.snapshot->'time')='object' then fh.snapshot->'time' else '{"expression":""}'::jsonb end) state
   from um.repertoire_ficha_history fh
   where fh.profile_id=p_profile and fh.kind='occasion' and fh.record_id=p_occ
    and fh.snapshot is not null and jsonb_typeof(fh.snapshot)='object' and coalesce(fh.snapshot->>'deleted_at','')=''
   union all
   -- mudanças da resposta primária (inclui memória legada quando houver)
   select h.at, h.ordinal, h.rv, 'ans',
    jsonb_build_object('prompt',coalesce(h.prompt,''),'value',coalesce(pg_temp.cut_value_text(h.val),''),
     'nature',coalesce(nullif(h.natureza,''),a_nature,''))
   from pg_temp.cut_answer_history(p_profile,p_primary) h where p_primary is not null
  ) t order by t.at,t.ord,t.rv
 loop
  if have_state and rec.at is distinct from prev_at then
   body:=pg_temp.cut_occasion_body(cur_label,cur_kind,cur_time,cur_prompt,cur_value,cur_nature,p_occ);
   perform pg_temp.cut_ver_add(p_profile,p_occ,prev_at,body);
  end if;
  if rec.kind='occ' then
   cur_label:=coalesce(rec.state->>'label',''); cur_kind:=coalesce(rec.state->>'kind','event');
   cur_time:=case when jsonb_typeof(rec.state->'time')='object' then rec.state->'time' else '{"expression":""}'::jsonb end;
  else
   cur_prompt:=coalesce(rec.state->>'prompt',''); cur_value:=nullif(rec.state->>'value',''); cur_nature:=nullif(rec.state->>'nature','');
  end if;
  prev_at:=rec.at; have_state:=true;
 end loop;
 if have_state then
  body:=pg_temp.cut_occasion_body(cur_label,cur_kind,cur_time,cur_prompt,cur_value,cur_nature,p_occ);
  perform pg_temp.cut_ver_add(p_profile,p_occ,prev_at,body);
 end if;
 return pg_temp.cut_finish_versions(p_profile,p_occ,p_current,p_current_at);
end $$;

create function pg_temp.cut_taxonomy(p_bank text,p_theme text,p_collection text,p_type text)
returns table(eixo text,classe text) language plpgsql immutable as $$
declare recipe text;
begin
 recipe:=nullif(lower(btrim(coalesce(p_type,''))),'');
 if recipe is null then
  recipe:=nullif(lower(btrim(coalesce(p_collection,''))),'');
  if recipe is not null then
   if strpos(recipe,'.')>0 then recipe:=split_part(recipe,'.',2);
   elsif strpos(recipe,':')>0 then recipe:=split_part(recipe,':',2);
   else recipe:=coalesce((case recipe
    when 'coz_pratos' then 'comida' when 'coz_ingredientes' then 'comida' when 'coz_preparos' then 'preparo'
    when 'mus_faixas' then 'musica' when 'mus_albuns' then 'selecao_musical' when 'mus_artistas' then 'criador'
    when 'mus_playlists' then 'selecao_musical' when 'liv_obras' then 'obra_escrita' when 'liv_personagens' then 'personagem'
    when 'liv_passagens' then 'parte_obra' when 'fil_obras' then 'audiovisual' when 'fil_cenas' then 'parte_obra'
    when 'fil_personagens' then 'personagem' when 'fil_artistas' then 'criador' when 'jog_jogos' then 'jogo'
    when 'jog_situacoes' then 'situacao_jogo' when 'jog_elementos' then 'elemento_jogo' when 'ide_textos' then 'obra_escrita'
    when 'ide_autores' then 'criador' when 'ide_ideias' then 'ideia' when 'ide_tradicoes' then 'tradicao'
    when 'ati_rotinas' then 'atividade' when 'ati_ferramentas' then 'ferramenta' when 'ati_projetos' then 'projeto'
    when 'lug_lugares' then 'lugar' when 'lug_espacos' then 'lugar' when 'lug_trajetos' then 'trajeto'
    when 'pes_pessoas' then 'pessoa' when 'pes_experiencias' then 'experiencia' when 'est_assuntos' then 'assunto'
    when 'est_procedimentos' then 'procedimento' when 'est_materiais' then 'material' when 'livre_referencias' then 'livre'
    else null end),recipe);
   end if;
  end if;
 end if;
 if recipe is null or recipe='' then
  recipe:=case lower(coalesce(p_theme,''))
    when 'cozinha' then 'comida' when 'musica' then 'musica' when 'livros' then 'obra_escrita'
    when 'filmes' then 'audiovisual' when 'jogos' then 'jogo' when 'ideias' then 'ideia'
    when 'atividades' then 'atividade' when 'lugares' then 'lugar' when 'pessoas' then 'pessoa'
    when 'estudos' then 'assunto' else 'livre' end;
 end if;
 if recipe in ('perfil','pessoa','criador') then return query select 'quem'::text,'pessoa'::text; return; end if;
 if recipe='personagem' then return query select 'quem'::text,'personagem'::text; return; end if;
 if recipe='animal' then return query select 'quem'::text,'animal'::text; return; end if;
 if recipe='grupo' then return query select 'quem'::text,'grupo'::text; return; end if;
 if recipe in ('lugar','trajeto','empresa','unidade') then return query select 'onde'::text,'lugar'::text; return; end if;
 if recipe='fase' then return query select 'quando'::text,'fase'::text; return; end if;
 if recipe in ('obra_escrita','parte_obra','audiovisual','musica','selecao_musical','jogo') then return query select 'oque'::text,'obra'::text; return; end if;
 if recipe in ('comida','preparo') then return query select 'oque'::text,'alimento'::text; return; end if;
 if recipe in ('ideia','assunto') then return query select 'oque'::text,'conceito'::text; return; end if;
 if recipe='tradicao' then return query select 'oque'::text,'tradicao'::text; return; end if;
 if recipe='atividade' then return query select 'oque'::text,'atividade'::text; return; end if;
 if recipe='ferramenta' then return query select 'oque'::text,'ferramenta'::text; return; end if;
 if recipe='projeto' then return query select 'oque'::text,'projeto'::text; return; end if;
 if recipe='experiencia' then return query select 'oque'::text,'experiencia'::text; return; end if;
 if recipe='situacao_jogo' then return query select 'oque'::text,'situacao'::text; return; end if;
 if recipe='elemento_jogo' then return query select 'oque'::text,'elemento'::text; return; end if;
 if recipe='procedimento' then return query select 'oque'::text,'procedimento'::text; return; end if;
 if recipe='material' then return query select 'oque'::text,'material'::text; return; end if;
 if recipe in ('rotina','habilidade','idioma') then return query select 'oque'::text,recipe; return; end if;
 return query select 'oque'::text,'referencia'::text;
end $$;

create function pg_temp.cut_anchor(anchor jsonb,p_text text,p_kind text,p_id uuid) returns jsonb language plpgsql immutable as $$
declare st text; en text; q text; de int; ate int;
begin
 if anchor is null or jsonb_typeof(anchor)='null' then return null; end if;
 if jsonb_typeof(anchor)<>'object' then raise exception 'CONVERSAO_ANCORA_INVALIDA: % %',p_kind,p_id; end if;
 if coalesce(anchor->>'state','linked')<>'linked' then
  raise exception 'CONVERSAO_AMBIGUIDADE: % %',p_kind,p_id;
 end if;
 st:=anchor->>'start'; en:=anchor->>'end'; q:=anchor->>'quote';
 if st is null or en is null or st !~ '^[0-9]+$' or en !~ '^[0-9]+$' or q is null or q='' then
  raise exception 'CONVERSAO_ANCORA_INVALIDA: % %',p_kind,p_id;
 end if;
 de:=st::int; ate:=en::int;
 if de<0 or ate<=de or ate>char_length(p_text) or substring(p_text from de+1 for (ate-de))<>q then
  raise exception 'CONVERSAO_ANCORA_INVALIDA: % %',p_kind,p_id;
 end if;
 return jsonb_build_object('de',de,'ate',ate,'trecho',q);
end $$;

-- Cada referência ativa pertence à ficha canônica do seu agrupamento.
insert into pg_temp.cut_ref(profile_id,ref_id,ficha_id)
select r.profile_id,r.id,coalesce((
 select pick.id
 from um.repertoire_sources s
 join um.repertoire_entries e on e.profile_id=r.profile_id and e.id=s.entry_id
 join lateral (
  select sr.id from um.repertoire_sources s2
  join um.guided_references sr on sr.profile_id=r.profile_id and sr.id=s2.source_reference_id
  where s2.profile_id=r.profile_id and s2.entry_id=e.id and sr.deleted_at is null
  order by (sr.id=e.primary_reference_id) desc,sr.created_at,sr.id limit 1
 ) pick on true
 where s.profile_id=r.profile_id and s.source_reference_id=r.id limit 1
),r.id)
from um.guided_references r where r.deleted_at is null;

-- Relações de tipo/exemplar definem o papel de tipo das fichas, sem inventar
-- equivalência por nome. Conflitos de tipo ficam para revisão.
do $$
declare v record;
begin
 for v in
  with mapped as (
   select rr.id,rr.profile_id,rr.role,a.ficha_id as de_id,b.ficha_id as para_id
   from um.repertoire_reference_relations rr
   join pg_temp.cut_ref a on a.profile_id=rr.profile_id and a.ref_id=rr.from_reference_id
   join pg_temp.cut_ref b on b.profile_id=rr.profile_id and b.ref_id=rr.to_reference_id
   where a.ficha_id<>b.ficha_id and lower(btrim(coalesce(rr.role,''))) in ('exemplar','subtipo')
  ), reqs as (
   select profile_id,de_id as ficha_id,lower(role)='subtipo' as need from mapped
   union all
   select profile_id,para_id,true from mapped
  )
  select profile_id,ficha_id,bool_or(need) as any_true,bool_and(need) as all_true
  from reqs group by profile_id,ficha_id
 loop
  if v.any_true and not v.all_true then raise exception 'CONVERSAO_TIPO_AMBIGUO: %',v.ficha_id; end if;
  insert into pg_temp.cut_tipo(profile_id,ficha_id,tipo) values(v.profile_id,v.ficha_id,v.any_true);
 end loop;
end $$;

-- Formas escritas nos vínculos antigos viram nomes alternativos quando cabem
-- no contrato novo; as demais ficam preservadas como nota da marcação.
insert into pg_temp.cut_extra_name(profile_id,ficha_id,nome)
select distinct l.profile_id,cr.ficha_id,btrim(l.expression)
from um.repertoire_story_links l
join um.repertoire_stories s on s.profile_id=l.profile_id and s.id=l.story_id and s.deleted_at is null
join pg_temp.cut_ref cr on cr.profile_id=l.profile_id and cr.ref_id=l.reference_id
where nullif(btrim(coalesce(l.expression,'')),'') is not null;
insert into pg_temp.cut_extra_name(profile_id,ficha_id,nome)
select distinct p.profile_id,cr.ficha_id,btrim(p.expression)
from um.repertoire_participations p
join um.repertoire_answers a on a.profile_id=p.profile_id and a.id=p.answer_id and a.deleted_at is null
join um.repertoire_fichas f on f.profile_id=a.profile_id and f.id=a.ficha_id and f.deleted_at is null
join pg_temp.cut_ref cr on cr.profile_id=p.profile_id and cr.ref_id=p.reference_id
where p.deleted_at is null and nullif(btrim(coalesce(p.expression,'')),'') is not null;

-- A ficha do titular (eu=true) só é criada quando há conteúdo que a use.
insert into pg_temp.cut_eu(profile_id,eu_id)
select p.id,
 coalesce(
  (select e.id from um.entries e where e.profile_id=p.id and e.kind='ficha' and e.body->>'eu'='true' order by e.id limit 1),
  (select cr.ficha_id from pg_temp.cut_ref cr where cr.profile_id=p.id and cr.ref_id=p.id limit 1),
  pg_temp.cut_uuid('ficha_eu',p.id::text)
 )
from um.profiles p
where exists(select 1 from um.repertoire_fichas f where f.profile_id=p.id and f.deleted_at is null and f.origin='self')
   or exists(select 1 from um.repertoire_reference_relations rr where rr.profile_id=p.id and (rr.from_reference_id is null or rr.to_reference_id is null))
   or exists(select 1 from um.guided_references r where r.profile_id=p.id and r.id=p.id and r.deleted_at is null)
   or exists(select 1 from um.memory_items m where m.profile_id=p.id and m.kind='repertoire' and m.semantic_state='answered'
        and coalesce(m.guided_active,true) and m.guided_reference_id is null and m.value is not null
        and coalesce(m.provenance->>'purpose','') not in ('chosen_excerpt','explanation_preferences')
        and nullif(btrim(pg_temp.cut_value_text(m.value)),'') is not null
        and not exists(select 1 from um.repertoire_answers a where a.profile_id=m.profile_id and a.legacy_memory_id=m.id)
        and not exists(select 1 from um.repertoire_fichas mf where mf.profile_id=m.profile_id and mf.origin='memory' and mf.source_id=m.id and mf.deleted_at is null))
   or exists(select 1 from um.repertoire_questions q where q.profile_id=p.id and q.ficha_id is null and not q.archived);

-- Fichas das referências (inclui agrupamentos de fontes equivalentes).
do $$
declare g record; r um.guided_references%rowtype; drec record; nm record;
 nome text; vname text; full_nome text; pista text; pista_parts text[]; eixo_v text; classe_v text;
 tipo_v boolean; eu_flag boolean; body jsonb; all_names text[]; leftovers text[]; canon_item uuid;
begin
 for g in select distinct profile_id,ficha_id from pg_temp.cut_ref order by profile_id,ficha_id loop
  select * into r from um.guided_references gr where gr.profile_id=g.profile_id and gr.id=g.ficha_id;
  if not found then
   select gr.* into r from um.guided_references gr
   join pg_temp.cut_ref cr on cr.profile_id=gr.profile_id and cr.ref_id=gr.id
   where cr.profile_id=g.profile_id and cr.ficha_id=g.ficha_id and gr.deleted_at is null
   order by gr.created_at,gr.id limit 1;
  end if;
  select m.id,btrim(m.value#>>'{}') into canon_item,nome
  from um.memory_items m join pg_temp.cut_ref cr on cr.profile_id=m.profile_id and cr.ref_id=m.guided_reference_id
  where cr.profile_id=g.profile_id and cr.ficha_id=g.ficha_id and m.semantic_state='answered' and coalesce(m.guided_active,true)
   and m.provenance->>'questionId' in ('identity.label','RGC-001') and jsonb_typeof(m.value)='string'
   and nullif(btrim(m.value#>>'{}'),'') is not null
  order by (m.guided_reference_id=g.ficha_id) desc,(m.provenance->>'questionId'='identity.label') desc,m.created_at,m.id
  limit 1;
  if nome is null then nome:='Referência sem identificação'; canon_item:=null; end if;
  if char_length(nome)>1000 then full_nome:=nome; nome:=left(nome,1000); else full_nome:=null; end if;
  if canon_item is not null then
   insert into pg_temp.cut_canonical_identity(profile_id,item_id,target_id) values(g.profile_id,canon_item,g.ficha_id) on conflict do nothing;
  end if;
  pista_parts:='{}';
  for drec in
   select d.* from um.repertoire_reference_details d
   join pg_temp.cut_ref cr on cr.profile_id=d.profile_id and cr.ref_id=d.reference_id
   where cr.profile_id=g.profile_id and cr.ficha_id=g.ficha_id
   order by (d.reference_id=g.ficha_id) desc,d.reference_id
  loop
   if nullif(btrim(coalesce(drec.description,'')),'') is not null then
    pista_parts:=array_append(pista_parts,btrim(drec.description));
   end if;
  end loop;
  pista:=nullif(array_to_string(pista_parts,E'\n\n'),'');
  if pista is not null and char_length(pista)>1500000 then raise exception 'CONVERSAO_TEXTO_EXCEDE_LIMITE: ficha %',g.ficha_id; end if;
  select tx.eixo,tx.classe into eixo_v,classe_v from pg_temp.cut_taxonomy(r.bank_id,r.theme_id,r.collection_id,null) tx;
  eu_flag:=exists(select 1 from pg_temp.cut_eu ce where ce.profile_id=g.profile_id and ce.eu_id=g.ficha_id);
  if eu_flag then eixo_v:='quem'; classe_v:='pessoa'; end if;
  tipo_v:=coalesce((select ct.tipo from pg_temp.cut_tipo ct where ct.profile_id=g.profile_id and ct.ficha_id=g.ficha_id),false);
  if eu_flag then tipo_v:=false; end if;
  all_names:='{}'; leftovers:='{}';
  for nm in
   select btrim(q.x) as val,q.primary_flag,q.rid
   from (
    select jsonb_array_elements_text(case when jsonb_typeof(d.aliases)='array' then d.aliases else '[]'::jsonb end) as x,
     (d.reference_id=g.ficha_id) as primary_flag,d.reference_id as rid
    from um.repertoire_reference_details d
    join pg_temp.cut_ref cr on cr.profile_id=d.profile_id and cr.ref_id=d.reference_id
    where cr.profile_id=g.profile_id and cr.ficha_id=g.ficha_id
   ) q
   where nullif(btrim(q.x),'') is not null
   order by q.primary_flag desc,q.rid
  loop
   vname:=btrim(nm.val);
   if char_length(vname)>1000 then vname:=left(vname,1000); end if;
   if vname='' or vname=nome or vname=any(all_names) or vname=any(leftovers) then continue; end if;
   if cardinality(all_names)<250 then all_names:=array_append(all_names,vname); else leftovers:=array_append(leftovers,vname); end if;
  end loop;
  for nm in select en.nome as val from pg_temp.cut_extra_name en where en.profile_id=g.profile_id and en.ficha_id=g.ficha_id order by en.ord loop
   vname:=btrim(nm.val);
   if char_length(vname)>1000 then vname:=left(vname,1000); end if;
   if vname='' or vname=nome or vname=any(all_names) or vname=any(leftovers) then continue; end if;
   if cardinality(all_names)<250 then all_names:=array_append(all_names,vname); else leftovers:=array_append(leftovers,vname); end if;
  end loop;
  body:=jsonb_build_object('eixo',eixo_v,'classe',classe_v,'nome',nome,'tipo',tipo_v);
  if pista is not null then body:=body||jsonb_build_object('pista',pista); end if;
  if cardinality(all_names)>0 then body:=body||jsonb_build_object('nomes',to_jsonb(all_names)); end if;
  if eu_flag then body:=body||jsonb_build_object('eu',true); end if;
  perform pg_temp.cut_add(g.profile_id,g.ficha_id,'ficha',body);
  if full_nome is not null then
   perform pg_temp.cut_add(g.profile_id,pg_temp.cut_uuid('nota_nome_completo',g.ficha_id::text),'nota',
    jsonb_build_object('em',g.ficha_id,'texto',full_nome,'classe','nome_completo'));
  end if;
  if cardinality(leftovers)>0 then
   perform pg_temp.cut_add(g.profile_id,pg_temp.cut_uuid('nota_nomes_adicionais',g.ficha_id::text),'nota',
    jsonb_build_object('em',g.ficha_id,'texto',array_to_string(leftovers,E'\n'),'classe','nomes_adicionais'));
  end if;
 end loop;
end $$;

-- Ficha do titular quando ainda não veio de uma referência.
do $$
declare e record; nome text; vname text; aid uuid; body jsonb;
begin
 for e in select ce.* from pg_temp.cut_eu ce order by ce.profile_id loop
  if exists(select 1 from um.entries en where en.profile_id=e.profile_id and en.id=e.eu_id) then
   if not exists(select 1 from um.entries en where en.profile_id=e.profile_id and en.id=e.eu_id and en.kind='ficha' and en.body->>'eu'='true') then
    raise exception 'CONVERSAO_ID_DUPLICADO: %',e.eu_id;
   end if;
   continue;
  end if;
  nome:=null; aid:=null;
  select btrim(a.value#>>'{}'),a.id into nome,aid
  from um.repertoire_answers a join um.repertoire_fichas f on f.profile_id=a.profile_id and f.id=a.ficha_id
  where a.profile_id=e.profile_id and a.deleted_at is null and f.deleted_at is null and f.origin='self'
   and a.question_id in ('identity.label','RGC-001') and a.state='answered' and jsonb_typeof(a.value)='string'
   and nullif(btrim(a.value#>>'{}'),'') is not null
  order by (a.question_id='identity.label') desc,a.created_at,a.id limit 1;
  if nome is null then nome:='Eu'; aid:=null; end if;
  if char_length(nome)>1000 then vname:=nome; nome:=left(nome,1000); end if;
  body:=jsonb_build_object('eixo','quem','classe','pessoa','nome',nome,'tipo',false,'eu',true);
  perform pg_temp.cut_add(e.profile_id,e.eu_id,'ficha',body);
  if aid is not null then insert into pg_temp.cut_canonical_answer(profile_id,answer_id) values(e.profile_id,aid) on conflict do nothing; end if;
 end loop;
end $$;

-- Mapeia as fichas guiadas ativas. Fichas de referência entram na ficha já
-- consolidada; origem história/memória ganha ficha própria quando necessário.
do $$
declare f um.repertoire_fichas%rowtype; target_id uuid; eixo_v text; classe_v text; nome text; aid uuid;
 vname text; body jsonb; mem_gr uuid; mem_prov jsonb; mem_value jsonb; mem_found boolean; story_title text; eu uuid;
begin
 for f in select * from um.repertoire_fichas where deleted_at is null order by profile_id,created_at,id loop
  target_id:=null; aid:=null;
  if f.origin='reference' then
   select cr.ficha_id into target_id from pg_temp.cut_ref cr where cr.profile_id=f.profile_id and cr.ref_id=f.source_id;
   if target_id is null then
    target_id:=f.id;
    if exists(select 1 from um.entries where profile_id=f.profile_id and id=target_id) then
     target_id:=pg_temp.cut_uuid('ficha_referencia_orfa',f.profile_id::text||':'||f.id::text);
    end if;
    select tx.eixo,tx.classe into eixo_v,classe_v from pg_temp.cut_taxonomy('',null,null,f.type_id) tx;
    select btrim(a.value#>>'{}'),a.id into nome,aid from um.repertoire_answers a
    where a.profile_id=f.profile_id and a.ficha_id=f.id and a.deleted_at is null
     and a.question_id in ('identity.label','RGC-001') and a.state='answered' and jsonb_typeof(a.value)='string'
     and nullif(btrim(a.value#>>'{}'),'') is not null
    order by (a.question_id='identity.label') desc,a.created_at,a.id limit 1;
    if nome is null then nome:=coalesce(nullif(btrim(f.type_id),''),'Referência'); aid:=null; end if;
    if char_length(nome)>1000 then nome:=left(nome,1000); end if;
    body:=jsonb_build_object('eixo',eixo_v,'classe',classe_v,'nome',nome,'tipo',false);
    perform pg_temp.cut_add(f.profile_id,target_id,'ficha',body);
    if aid is not null then insert into pg_temp.cut_canonical_answer(profile_id,answer_id) values(f.profile_id,aid) on conflict do nothing; end if;
   end if;
  elsif f.origin='self' then
   select ce.eu_id into eu from pg_temp.cut_eu ce where ce.profile_id=f.profile_id;
   if eu is null then raise exception 'CONVERSAO_EU_AUSENTE: %',f.profile_id; end if;
   target_id:=eu;
  elsif f.origin='story' then
   target_id:=case when f.id<>f.source_id then f.id else pg_temp.cut_uuid('ficha_historia',f.profile_id::text||':'||f.id::text) end;
   if exists(select 1 from um.entries where profile_id=f.profile_id and id=target_id) then
    target_id:=pg_temp.cut_uuid('ficha_historia',f.profile_id::text||':'||f.id::text);
   end if;
   select s.title into story_title from um.repertoire_stories s where s.profile_id=f.profile_id and s.id=f.source_id and s.deleted_at is null;
   select btrim(a.value#>>'{}'),a.id into nome,aid from um.repertoire_answers a
   where a.profile_id=f.profile_id and a.ficha_id=f.id and a.deleted_at is null
    and a.question_id in ('identity.label','RGC-001') and a.state='answered' and jsonb_typeof(a.value)='string'
    and nullif(btrim(a.value#>>'{}'),'') is not null
   order by (a.question_id='identity.label') desc,a.created_at,a.id limit 1;
   nome:=coalesce(nullif(btrim(coalesce(story_title,'')),''),nome,'Lembrança sem título');
   if char_length(nome)>1000 then nome:=left(nome,1000); end if;
   body:=jsonb_build_object('eixo','oque','classe','relato','nome',nome,'tipo',false);
   perform pg_temp.cut_add(f.profile_id,target_id,'ficha',body);
   if aid is not null then insert into pg_temp.cut_canonical_answer(profile_id,answer_id) values(f.profile_id,aid) on conflict do nothing; end if;
  elsif f.origin='memory' then
   mem_found:=false; mem_gr:=null; mem_prov:=null; mem_value:=null;
   select m.guided_reference_id,m.provenance,m.value into mem_gr,mem_prov,mem_value
   from um.memory_items m where m.profile_id=f.profile_id and m.id=f.source_id and m.semantic_state<>'deleted';
   mem_found:=found;
   if mem_found and mem_gr is not null then
    select cr.ficha_id into target_id from pg_temp.cut_ref cr where cr.profile_id=f.profile_id and cr.ref_id=mem_gr;
   end if;
   if target_id is null then
    target_id:=f.id;
    if exists(select 1 from um.entries where profile_id=f.profile_id and id=target_id) then
     target_id:=pg_temp.cut_uuid('ficha_memoria',f.profile_id::text||':'||f.id::text);
    end if;
    if mem_found then
     select tx.eixo,tx.classe into eixo_v,classe_v from pg_temp.cut_taxonomy(mem_prov->>'bankId',mem_prov->>'themeId',mem_prov->>'collectionId',null) tx;
     nome:=nullif(btrim(coalesce(mem_prov->>'collectionTitle','')),'');
     if nome is null then nome:=left(nullif(btrim(pg_temp.cut_value_text(mem_value)),''),1000); end if;
    else
     eixo_v:='oque'; classe_v:='resposta'; nome:=null;
    end if;
    if nome is null then
     select btrim(a.value#>>'{}'),a.id into nome,aid from um.repertoire_answers a
     where a.profile_id=f.profile_id and a.ficha_id=f.id and a.deleted_at is null
      and a.question_id in ('identity.label','RGC-001') and a.state='answered' and jsonb_typeof(a.value)='string'
      and nullif(btrim(a.value#>>'{}'),'') is not null
     order by (a.question_id='identity.label') desc,a.created_at,a.id limit 1;
    end if;
    if nome is null then nome:='Resposta guardada'; aid:=null; end if;
    if char_length(nome)>1000 then nome:=left(nome,1000); end if;
    body:=jsonb_build_object('eixo',eixo_v,'classe',classe_v,'nome',nome,'tipo',false);
    perform pg_temp.cut_add(f.profile_id,target_id,'ficha',body);
    if aid is not null then insert into pg_temp.cut_canonical_answer(profile_id,answer_id) values(f.profile_id,aid) on conflict do nothing; end if;
   end if;
   insert into pg_temp.cut_mem_target(profile_id,item_id,target_id) values(f.profile_id,f.source_id,target_id) on conflict do nothing;
  else
   raise exception 'CONVERSAO_ORIGEM_FICHA_INVALIDA: %',f.id;
  end if;
  insert into pg_temp.cut_ficha(profile_id,ficha_id,target_id) values(f.profile_id,f.id,target_id) on conflict do nothing;
 end loop;
end $$;

-- Relatos: cada snapshot antigo de repertoire_story_history conserva texto,
-- título e a revisão original. O evento sintético do relato acompanha a mesma
-- revisão e aponta fontes para a revisão exata do relato.
do $$
declare s um.repertoire_stories%rowtype; h record; snap jsonb; r integer; hcount integer;
 vers jsonb; vers_ev jsonb; v_tit text; v_txt text; v_nat text; v_orig text; v_meta jsonb; v_at timestamptz; rec_at timestamptz;
 cur_tit text; cur_txt text; has_links boolean; event_id uuid; nat text; ev_body jsonb;
 ann jsonb; ann_src text; ann_id uuid; reading text; nat_label text; ann_cur_body jsonb; ann_hist jsonb; sv_reading text;
 ann_vers jsonb; ord bigint; sv record; src record; vtext text; tt text; certo text; tempo text;
begin
 for s in select * from um.repertoire_stories where deleted_at is null order by profile_id,created_at,id loop
  select count(*)::integer into hcount from um.repertoire_story_history where story_id=s.id;
  if hcount>0 and exists(select 1 from um.repertoire_story_history hh where hh.story_id=s.id
   and (hh.profile_id<>s.profile_id or hh.revision<1 or hh.revision>=s.revision)) then
   raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id;
  end if;
  for h in select * from um.repertoire_story_history where story_id=s.id order by revision loop
   if h.snapshot is null or jsonb_typeof(h.snapshot)<>'object' then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
   if h.snapshot ? 'id' and (h.snapshot->>'id')<>s.id::text then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
   if h.snapshot ? 'profile_id' and (h.snapshot->>'profile_id')<>s.profile_id::text then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
   if h.snapshot ? 'revision' and (h.snapshot->>'revision')<>h.revision::text then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
   if h.snapshot ? 'original' and coalesce(h.snapshot->>'original','')<>coalesce(s.original,'') then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
  end loop;
  if s.revision>1 then
   if hcount<>s.revision-1 or exists(select 1 from generate_series(1,s.revision-1) rr
    where not exists(select 1 from um.repertoire_story_history hh where hh.story_id=s.id and hh.revision=rr)) then
    raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: relato %',s.id;
   end if;
  elsif hcount>0 then raise exception 'CONVERSAO_HISTORICO_INCONSISTENTE: relato %',s.id; end if;
  cur_tit:=pg_temp.cut_title(s.title);
  cur_txt:=pg_temp.cut_story_text(s.title,s.body);
  vers:='[]'::jsonb; vers_ev:='[]'::jsonb;
  for r in 1..s.revision loop
   if r=s.revision then
    v_tit:=cur_tit; v_txt:=cur_txt; v_nat:=s.nature; v_orig:=s.original;
    v_meta:=case when jsonb_typeof(s.metadata)='object' then s.metadata else '{}'::jsonb end;
    v_at:=coalesce(s.updated_at,s.created_at,now());
   else
    select hh.snapshot,hh.recorded_at into snap,rec_at from um.repertoire_story_history hh
    where hh.story_id=s.id and hh.revision=r;
    v_tit:=pg_temp.cut_title(snap->>'title');
    v_txt:=pg_temp.cut_story_text(snap->>'title',snap->>'body');
    v_nat:=snap->>'nature'; v_orig:=coalesce(snap->>'original',s.original);
    v_meta:=case when jsonb_typeof(snap->'metadata')='object' then snap->'metadata' else '{}'::jsonb end;
    v_at:=coalesce(pg_temp.cut_try_ts(snap->>'updated_at'),pg_temp.cut_try_ts(snap->>'created_at'),rec_at,now());
   end if;
   if char_length(v_txt)>1500000 then raise exception 'CONVERSAO_TEXTO_EXCEDE_LIMITE: relato % revisao %',s.id,r; end if;
   insert into pg_temp.cut_story_version(profile_id,story_id,revision,titulo,texto,natureza,original,metadata,updated_at)
   values(s.profile_id,s.id,r,v_tit,v_txt,v_nat,v_orig,v_meta,v_at);
   vers:=vers||jsonb_build_array(jsonb_build_object('revision',r,
    'body',jsonb_build_object('titulo',v_tit,'texto',v_txt),'updated_at',v_at));
   ev_body:=jsonb_build_object('titulo',v_tit,'texto',v_txt,
    'fontes',jsonb_build_array(jsonb_build_object('relato',s.id,'revision',r,'de',0,'ate',char_length(v_txt),'trecho',v_txt)));
   nat:=pg_temp.cut_nature(v_nat);
   if lower(coalesce(v_nat,'memory')) in ('memory','unspecified') then nat:=null; end if;
   if nat is not null then ev_body:=ev_body||jsonb_build_object('perspectiva',nat); end if;
   vers_ev:=vers_ev||jsonb_build_array(jsonb_build_object('revision',r,'body',ev_body,'updated_at',v_at));
  end loop;
  perform pg_temp.cut_add_versioned(s.profile_id,s.id,'relato',vers);
  select exists(
   select 1 from um.repertoire_story_links l
   join pg_temp.cut_ref cr on cr.profile_id=l.profile_id and cr.ref_id=l.reference_id
   where l.profile_id=s.profile_id and l.story_id=s.id
  ) into has_links;
  event_id:=null;
  if has_links then
   event_id:=pg_temp.cut_uuid('evento_relato',s.id::text);
   perform pg_temp.cut_add_versioned(s.profile_id,event_id,'evento',vers_ev);
  elsif lower(coalesce(s.nature,'memory')) not in ('memory','unspecified') and pg_temp.cut_nature(s.nature) is not null then
   perform pg_temp.cut_add(s.profile_id,pg_temp.cut_uuid('nota_perspectiva_relato',s.id::text),'nota',
    jsonb_build_object('em',s.id,'texto',pg_temp.cut_nature(s.nature),'classe','perspectiva'));
  end if;
  insert into pg_temp.cut_story(profile_id,story_id,relato_id,titulo,texto,natureza,evento_id)
  values(s.profile_id,s.id,s.id,cur_tit,cur_txt,s.nature,event_id);
  -- O campo original é imutável e pode diferir de todas as versões (importação).
  if nullif(btrim(coalesce(s.original,'')),'') is not null
     and not exists(select 1 from pg_temp.cut_story_version csv where csv.profile_id=s.profile_id and csv.story_id=s.id and csv.texto=s.original) then
   if char_length(s.original)>1500000 then raise exception 'CONVERSAO_TEXTO_EXCEDE_LIMITE: original relato %',s.id; end if;
   perform pg_temp.cut_add(s.profile_id,pg_temp.cut_uuid('nota_texto_original',s.id::text),'nota',
    jsonb_build_object('em',s.id,'texto',s.original,'classe','texto_original'));
  end if;
  tempo:=nullif(btrim(coalesce(s.time_expression,'')),'');
  if tempo is not null then
   if char_length(tempo)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: relato %',s.id; end if;
   perform pg_temp.cut_add(s.profile_id,pg_temp.cut_uuid('nota_tempo_relato',s.id::text),'nota',
    jsonb_build_object('em',s.id,'texto',tempo,'classe','tempo'));
  end if;
  certo:=nullif(btrim(coalesce(s.metadata->>'certainty','')),'');
  if certo is not null then
   perform pg_temp.cut_add(s.profile_id,pg_temp.cut_uuid('nota_certeza_relato',s.id::text),'nota',
    jsonb_build_object('em',s.id,'texto',certo,'classe','certeza'));
  end if;
  if jsonb_typeof(coalesce(s.metadata->'annotations','[]'::jsonb))='array' then
   ord:=0;
   for ann in select value from jsonb_array_elements(coalesce(s.metadata->'annotations','[]'::jsonb)) loop
    ord:=ord+1;
    reading:=coalesce(ann->>'reading','');
    ann_src:=coalesce(ann->>'id','');
    ann_id:=null;
    if ann_src ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then ann_id:=ann_src::uuid; end if;
    if nullif(btrim(reading),'') is null then
     if ann_id is not null and exists(
      select 1 from pg_temp.cut_story_version sv0
      where sv0.profile_id=s.profile_id and sv0.story_id=s.id and jsonb_typeof(sv0.metadata->'annotations')='array'
       and exists(select 1 from jsonb_array_elements(sv0.metadata->'annotations') x where x->>'id'=ann_src and nullif(btrim(coalesce(x->>'reading','')),'') is not null)
     ) then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: anotacao %',ann_id; end if;
     continue;
    end if;
    if char_length(reading)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: anotacao relato %',s.id; end if;
    nat_label:=pg_temp.cut_nature(ann->>'nature');
    ann_cur_body:=jsonb_build_object('em',s.id,'texto',reading,'classe',coalesce(nat_label,'leitura'));
    if ann_id is null or exists(select 1 from um.entries where profile_id=s.profile_id and id=ann_id)
       or exists(select 1 from pg_temp.cut_inserted where profile_id=s.profile_id and id=ann_id) then
     ann_id:=pg_temp.cut_uuid('anotacao_relato',s.id::text||':'||ord::text);
    end if;
    if ann_src ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
     for sv in select * from pg_temp.cut_story_version sv2 where sv2.profile_id=s.profile_id and sv2.story_id=s.id order by revision loop
      ann_hist:=null;
      if jsonb_typeof(sv.metadata->'annotations')='array' then
       select value into ann_hist from jsonb_array_elements(sv.metadata->'annotations') x where x->>'id'=ann_src limit 1;
      end if;
      if ann_hist is not null then
       sv_reading:=coalesce(ann_hist->>'reading','');
       if nullif(btrim(sv_reading),'') is not null then
        if char_length(sv_reading)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: anotacao relato %',s.id; end if;
        perform pg_temp.cut_ver_add(s.profile_id,ann_id,sv.updated_at,
         jsonb_build_object('em',s.id,'texto',sv_reading,'classe',coalesce(pg_temp.cut_nature(ann_hist->>'nature'),'leitura')));
       end if;
      end if;
     end loop;
    end if;
    ann_vers:=pg_temp.cut_finish_versions(s.profile_id,ann_id,ann_cur_body,coalesce(s.updated_at,s.created_at,now()));
    perform pg_temp.cut_add_versioned(s.profile_id,ann_id,'nota',ann_vers);
   end loop;
  end if;
  for src in select * from um.repertoire_story_sources where profile_id=s.profile_id and story_id=s.id order by id loop
   vtext:=src.original;
   if nullif(btrim(coalesce(vtext,'')),'') is null then continue; end if;
   if char_length(vtext)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: fonte relato %',s.id; end if;
   if exists(select 1 from um.entries where profile_id=s.profile_id and id=src.id)
      or exists(select 1 from pg_temp.cut_inserted where profile_id=s.profile_id and id=src.id) then
    raise exception 'CONVERSAO_ID_DUPLICADO: %',src.id;
   end if;
   perform pg_temp.cut_add(s.profile_id,src.id,'nota',
    jsonb_build_object('em',s.id,'texto',vtext,'classe','fonte_original'));
  end loop;
 end loop;
end $$;

-- Respostas antigas de memória viram notas versionadas nas fichas. Versões
-- anteriores vêm de guided_answer_history e repertoire_ficha_history (memory).
do $$
declare mr record; hist record; vtext text; prompt text; texto text; classe text; note_id uuid;
 hvtext text; hprompt text; htexto text; hclasse text; hprov jsonb; hsnap jsonb; hat timestamptz;
 vers jsonb; hist_seen integer; cur_body jsonb;
begin
 for mr in
  select mi.*,coalesce(cr.ficha_id,case when mi.guided_reference_id is null then cfe.ficha_id end,mt.target_id,ce.eu_id) as target_id,f.semantic
  from um.memory_items mi
  left join pg_temp.cut_ref cr on cr.profile_id=mi.profile_id and cr.ref_id=mi.guided_reference_id
  left join pg_temp.cut_mem_target mt on mt.profile_id=mi.profile_id and mt.item_id=mi.id
  left join pg_temp.cut_eu ce on ce.profile_id=mi.profile_id
  left join um.repertoire_fragments f on f.profile_id=mi.profile_id and f.item_id=mi.id
  left join pg_temp.cut_ref cfe on cfe.profile_id=mi.profile_id and cfe.ref_id=f.entry_id
  where mi.kind='repertoire' and mi.semantic_state='answered' and coalesce(mi.guided_active,true)
   and coalesce(mi.provenance->>'purpose','') not in ('chosen_excerpt','explanation_preferences')
   and mi.value is not null
   and (mi.guided_reference_id is null or cr.ficha_id is not null or mt.target_id is not null)
   and not exists(select 1 from pg_temp.cut_canonical_identity ci where ci.profile_id=mi.profile_id and ci.item_id=mi.id)
   and not exists(select 1 from um.repertoire_answers a where a.profile_id=mi.profile_id and a.legacy_memory_id=mi.id)
  order by mi.profile_id,mi.created_at,mi.id
 loop
  if mr.target_id is null then raise exception 'CONVERSAO_DESTINO_AUSENTE: memory_item %',mr.id; end if;
  vtext:=pg_temp.cut_value_text(mr.value);
  if nullif(btrim(coalesce(vtext,'')),'') is null then continue; end if;
  prompt:=coalesce(nullif(btrim(mr.provenance->>'questionPrompt'),''),nullif(btrim(mr.provenance->>'prompt'),''),nullif(btrim(coalesce(mr.semantic->>'label','')),''));
  texto:=pg_temp.cut_answer_text(prompt,vtext);
  if char_length(texto)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: memory_item %',mr.id; end if;
  classe:=coalesce(nullif(btrim(coalesce(mr.semantic->>'key','')),''),nullif(btrim(coalesce(mr.provenance->>'fieldId','')),''),nullif(btrim(coalesce(mr.provenance->>'questionId','')),''),nullif(btrim(coalesce(mr.question_key,'')),''),'informacao');
  classe:=left(btrim(classe),1000);
  if classe='' then classe:='informacao'; end if;
  if coalesce(mr.provenance->>'questionId','') in ('identity.label','RGC-001') then classe:='identificacao'; end if;
  note_id:=mr.id;
  if exists(select 1 from um.entries where profile_id=mr.profile_id and id=note_id)
     or exists(select 1 from pg_temp.cut_inserted where profile_id=mr.profile_id and id=note_id) then
   note_id:=pg_temp.cut_uuid('nota_memoria',mr.id::text);
  end if;
  cur_body:=jsonb_build_object('em',mr.target_id,'texto',texto,'classe',classe);
  select (select count(*) from um.guided_answer_history gh where gh.profile_id=mr.profile_id and gh.item_id=mr.id)
       + (select count(*) from um.repertoire_ficha_history fh where fh.profile_id=mr.profile_id and fh.kind='memory' and fh.record_id=mr.id)
    into hist_seen;
  if mr.revision>1 and hist_seen=0 then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: memory_item %',mr.id; end if;
  for hist in select gh.* from um.guided_answer_history gh
   where gh.profile_id=mr.profile_id and gh.item_id=mr.id order by gh.revision loop
   if hist.state='answered' and hist.value is not null then
    hvtext:=pg_temp.cut_value_text(hist.value);
    if nullif(btrim(coalesce(hvtext,'')),'') is not null then
     hprov:=coalesce(hist.provenance,'{}'::jsonb);
     hprompt:=coalesce(nullif(btrim(hprov->>'questionPrompt'),''),nullif(btrim(hprov->>'prompt'),''),nullif(btrim(coalesce(mr.semantic->>'label','')),''));
     htexto:=pg_temp.cut_answer_text(hprompt,hvtext);
     if char_length(htexto)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: memory_item % revisao %',mr.id,hist.revision; end if;
     hclasse:=coalesce(nullif(btrim(coalesce(hprov->>'fieldId','')),''),nullif(btrim(coalesce(hprov->>'questionId','')),''),classe);
     hclasse:=left(btrim(hclasse),1000); if hclasse='' then hclasse:='informacao'; end if;
     if coalesce(hprov->>'questionId','') in ('identity.label','RGC-001') then hclasse:='identificacao'; end if;
     hat:=coalesce(pg_temp.cut_try_ts(hprov->>'recordedAt'),hist.recorded_at,now());
     perform pg_temp.cut_ver_add(mr.profile_id,note_id,hat,jsonb_build_object('em',mr.target_id,'texto',htexto,'classe',hclasse));
    end if;
   end if;
  end loop;
  for hist in select fh.* from um.repertoire_ficha_history fh
   where fh.profile_id=mr.profile_id and fh.kind='memory' and fh.record_id=mr.id order by fh.revision loop
   hsnap:=hist.snapshot;
   if hsnap is not null and jsonb_typeof(hsnap)='object' and coalesce(hsnap->>'semantic_state','')='answered' and hsnap->'value' is not null then
    hvtext:=pg_temp.cut_value_text(hsnap->'value');
    if nullif(btrim(coalesce(hvtext,'')),'') is not null then
     hprov:=case when jsonb_typeof(hsnap->'provenance')='object' then hsnap->'provenance' else '{}'::jsonb end;
     hprompt:=coalesce(nullif(btrim(hprov->>'questionPrompt'),''),nullif(btrim(hprov->>'prompt'),''),nullif(btrim(coalesce(mr.semantic->>'label','')),''));
     htexto:=pg_temp.cut_answer_text(hprompt,hvtext);
     if char_length(htexto)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: memory_item % revisao %',mr.id,hist.revision; end if;
     hclasse:=coalesce(nullif(btrim(coalesce(hprov->>'fieldId','')),''),nullif(btrim(coalesce(hprov->>'questionId','')),''),classe);
     hclasse:=left(btrim(hclasse),1000); if hclasse='' then hclasse:='informacao'; end if;
     if coalesce(hprov->>'questionId','') in ('identity.label','RGC-001') then hclasse:='identificacao'; end if;
     hat:=coalesce(pg_temp.cut_try_ts(hsnap->>'updated_at'),hist.recorded_at,now());
     perform pg_temp.cut_ver_add(mr.profile_id,note_id,hat,jsonb_build_object('em',mr.target_id,'texto',htexto,'classe',hclasse));
    end if;
   end if;
  end loop;
  vers:=pg_temp.cut_finish_versions(mr.profile_id,note_id,cur_body,mr.updated_at);
  perform pg_temp.cut_add_versioned(mr.profile_id,note_id,'nota',vers);
 end loop;
end $$;

-- Nomes antigos da identificação canônica ficam como notas de histórico da
-- ficha; nenhum rótulo anterior é descartado com as tabelas antigas.
do $$
declare ci record; hist record; old_label text; cur_name text; mi_rev integer; old_id uuid;
begin
 for ci in select c.* from pg_temp.cut_canonical_identity c order by c.profile_id,c.item_id loop
  select body->>'nome' into cur_name from um.entries where profile_id=ci.profile_id and id=ci.target_id and kind='ficha';
  select revision into mi_rev from um.memory_items where id=ci.item_id and profile_id=ci.profile_id;
  if coalesce(mi_rev,1)>1 and not exists(select 1 from um.guided_answer_history gh where gh.profile_id=ci.profile_id and gh.item_id=ci.item_id)
     and not exists(select 1 from um.repertoire_ficha_history fh where fh.profile_id=ci.profile_id and fh.kind='memory' and fh.record_id=ci.item_id) then
   raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: memory_item %',ci.item_id;
  end if;
  for hist in
   select gh.value as val from um.guided_answer_history gh
   where gh.profile_id=ci.profile_id and gh.item_id=ci.item_id and gh.state='answered' and gh.value is not null
   union
   select fh.snapshot->'value' as val from um.repertoire_ficha_history fh
   where fh.profile_id=ci.profile_id and fh.kind='memory' and fh.record_id=ci.item_id
    and coalesce(fh.snapshot->>'semantic_state','')='answered' and fh.snapshot ? 'value'
  loop
   old_label:=pg_temp.cut_value_text(hist.val);
   if nullif(btrim(coalesce(old_label,'')),'') is null or btrim(old_label)=coalesce(cur_name,'') then continue; end if;
   if char_length(old_label)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: nome_anterior %',ci.item_id; end if;
   old_id:=pg_temp.cut_uuid('nota_nome_anterior',ci.target_id::text||':'||old_label);
   if exists(select 1 from pg_temp.cut_inserted x where x.profile_id=ci.profile_id and x.id=old_id) then continue; end if;
   perform pg_temp.cut_add(ci.profile_id,old_id,'nota',
    jsonb_build_object('em',ci.target_id,'texto',old_label,'classe','nome_anterior'));
  end loop;
 end loop;
end $$;

-- Monta uma marca a partir de alvos já resolvidos, separando por eixo e
-- preservando formas que não cabem em nomes como nota da própria marcação.
create function pg_temp.cut_add_mark_from_parts(p_profile uuid,p_event uuid,p_marca_id uuid,p_recorte jsonb,p_parts jsonb,p_alvo_ns text)
returns void language plpgsql as $$
declare part jsonb; target uuid; papel text; direction text; expr text; forma text; fbody jsonb;
 keys text[]:='{}'; extras text[]:='{}'; dirs text[]:='{}'; times text[]:='{}'; alvos jsonb:='[]'::jsonb; key text; alvo jsonb; extra text; tt text; dir_txt text;
begin
 for part in select value from jsonb_array_elements(p_parts) loop
  target:=(part->>'target')::uuid;
  direction:=coalesce(part->>'direction','with');
  select body into fbody from um.entries where profile_id=p_profile and id=target and kind='ficha';
  if fbody is null then raise exception 'CONVERSAO_DESTINO_AUSENTE: ficha %',target; end if;
  papel:=coalesce(nullif(btrim(coalesce(part->>'role','')),''),
   case direction when 'to' then 'para' when 'from' then 'de' else 'mencionada' end);
  papel:=left(papel,1000);
  expr:=btrim(coalesce(part->>'expression',''));
  if direction not in ('','with') then
   dir_txt:=case direction when 'to' then 'para' when 'from' then 'de' else direction end;
   if not dir_txt=any(dirs) then dirs:=array_append(dirs,dir_txt); end if;
  end if;
  if part ? 'time' and jsonb_typeof(part->'time')='object' then
   tt:=pg_temp.cut_time_text(part->'time',null);
   if tt is not null and not tt=any(times) then times:=array_append(times,tt); end if;
  end if;
  forma:=null;
  if expr<>'' then
   if char_length(expr)<=1000 and (expr=fbody->>'nome' or exists(select 1 from jsonb_array_elements_text(coalesce(fbody->'nomes','[]'::jsonb)) n where n=expr)) then
    forma:=expr;
   else extras:=array_append(extras,expr); end if;
  end if;
  key:=target::text||'|'||papel;
  if key=any(keys) then continue; end if;
  keys:=array_append(keys,key);
  alvo:=jsonb_build_object('alvoId',pg_temp.cut_uuid(p_alvo_ns,part->>'part'),'id',target,'papel',papel);
  if forma is not null then alvo:=alvo||jsonb_build_object('forma',forma); end if;
  alvos:=alvos||jsonb_build_array(alvo);
 end loop;
 if jsonb_array_length(alvos)=0 then return; end if;
 perform pg_temp.cut_add(p_profile,p_marca_id,'marca',
  jsonb_build_object('evento',p_event,'recorte',p_recorte,'modo','conjunto','alvos',alvos));
 for extra in select distinct x from unnest(extras) x loop
  if nullif(btrim(extra),'') is null then continue; end if;
  if char_length(extra)>1500000 then raise exception 'CONVERSAO_NOTA_EXCEDE_LIMITE: forma %',p_marca_id; end if;
  perform pg_temp.cut_add(p_profile,pg_temp.cut_uuid('nota_forma',p_marca_id::text||':'||extra),'nota',
   jsonb_build_object('em',p_marca_id,'texto',extra,'classe','forma'));
 end loop;
 for extra in select distinct x from unnest(dirs) x loop
  perform pg_temp.cut_add(p_profile,pg_temp.cut_uuid('nota_direcao',p_marca_id::text||':'||extra),'nota',
   jsonb_build_object('em',p_marca_id,'texto',extra,'classe','direcao'));
 end loop;
 for extra in select distinct x from unnest(times) x loop
  perform pg_temp.cut_add(p_profile,pg_temp.cut_uuid('nota_tempo_marca',p_marca_id::text||':'||extra),'nota',
   jsonb_build_object('em',p_marca_id,'texto',extra,'classe','tempo'));
 end loop;
end $$;

create function pg_temp.cut_emit_story_marks(p_profile uuid,p_story uuid,p_event uuid,p_text text) returns void language plpgsql as $$
declare lr record; grp record; marca_id uuid;
begin
 for lr in
  select l.*,cr.ficha_id as target_id from um.repertoire_story_links l
  join pg_temp.cut_ref cr on cr.profile_id=l.profile_id and cr.ref_id=l.reference_id
  where l.profile_id=p_profile and l.story_id=p_story
 loop
  if coalesce(lr.state,'linked')<>'linked' then raise exception 'CONVERSAO_AMBIGUIDADE: story_link %',lr.id; end if;
  perform pg_temp.cut_anchor(lr.anchor,p_text,'story_link',lr.id);
 end loop;
 for grp in
  select
   case when l.anchor is null or jsonb_typeof(l.anchor)='null' then 'id:'||l.id::text
        else 'a:'||(l.anchor->>'start')||':'||(l.anchor->>'end')||':'||(l.anchor->>'quote') end as gkey,
   e.body->>'eixo' as eixo,
   case when l.anchor is null or jsonb_typeof(l.anchor)='null' then null::jsonb
        else jsonb_build_object('de',(l.anchor->>'start')::int,'ate',(l.anchor->>'end')::int,'trecho',l.anchor->>'quote') end as recorte,
   jsonb_agg(jsonb_build_object('part',l.id,'target',cr.ficha_id,'role',l.role,'direction',l.direction,'expression',l.expression,'time',l.time) order by l.id) as parts
  from um.repertoire_story_links l
  join pg_temp.cut_ref cr on cr.profile_id=l.profile_id and cr.ref_id=l.reference_id
  join um.entries e on e.profile_id=l.profile_id and e.id=cr.ficha_id and e.kind='ficha'
  where l.profile_id=p_profile and l.story_id=p_story
  group by 1,2,3 order by 1,2
 loop
  marca_id:=pg_temp.cut_uuid('marca_relato',p_story::text||':'||grp.gkey||':'||grp.eixo);
  perform pg_temp.cut_add_mark_from_parts(p_profile,p_event,marca_id,grp.recorte,grp.parts,'alvo_relato');
 end loop;
end $$;

create function pg_temp.cut_emit_participation_marks(p_profile uuid,p_answer uuid,p_event uuid) returns void language plpgsql as $$
declare ev_text text; pr record; grp record; marca_id uuid;
begin
 select body->>'texto' into ev_text from um.entries where profile_id=p_profile and id=p_event;
 if ev_text is null then raise exception 'CONVERSAO_EVENTO_AUSENTE: %',p_event; end if;
 for pr in
  select p.*,cr.ficha_id as target_id from um.repertoire_participations p
  join pg_temp.cut_ref cr on cr.profile_id=p.profile_id and cr.ref_id=p.reference_id
  where p.profile_id=p_profile and p.answer_id=p_answer and p.deleted_at is null
 loop
  perform pg_temp.cut_anchor(pr.anchor,ev_text,'participacao',pr.id);
 end loop;
 for grp in
  select
   case when p.anchor is null or jsonb_typeof(p.anchor)='null' then 'id:'||p.id::text
        else 'a:'||(p.anchor->>'start')||':'||(p.anchor->>'end')||':'||(p.anchor->>'quote') end as gkey,
   e.body->>'eixo' as eixo,
   case when p.anchor is null or jsonb_typeof(p.anchor)='null' then null::jsonb
        else jsonb_build_object('de',(p.anchor->>'start')::int,'ate',(p.anchor->>'end')::int,'trecho',p.anchor->>'quote') end as recorte,
   jsonb_agg(jsonb_build_object('part',p.id,'target',cr.ficha_id,'role',p.role,'direction',p.direction,'expression',p.expression,'time',p.time) order by p.id) as parts
  from um.repertoire_participations p
  join pg_temp.cut_ref cr on cr.profile_id=p.profile_id and cr.ref_id=p.reference_id
  join um.entries e on e.profile_id=p.profile_id and e.id=cr.ficha_id and e.kind='ficha'
  where p.profile_id=p_profile and p.answer_id=p_answer and p.deleted_at is null
  group by 1,2,3 order by 1,2
 loop
  marca_id:=pg_temp.cut_uuid('marca_participacao',p_answer::text||':'||grp.gkey||':'||grp.eixo);
  perform pg_temp.cut_add_mark_from_parts(p_profile,p_event,marca_id,grp.recorte,grp.parts,'alvo_participacao');
 end loop;
end $$;

-- Ocasiões viram eventos ligados à ficha; respostas e participações viram
-- notas, eventos ancorados e marcas na mesma ocorrência.
do $$
declare st record;
begin
 for st in select * from pg_temp.cut_story where evento_id is not null order by profile_id,story_id loop
  perform pg_temp.cut_emit_story_marks(st.profile_id,st.story_id,st.evento_id,st.texto);
 end loop;
end $$;

insert into pg_temp.cut_occ(profile_id,occasion_id,ficha_id,target_id,event_id)
select o.profile_id,o.id,o.ficha_id,cf.target_id,o.id
from um.repertoire_occasions o
join um.repertoire_fichas f on f.profile_id=o.profile_id and f.id=o.ficha_id and f.deleted_at is null
join pg_temp.cut_ficha cf on cf.profile_id=o.profile_id and cf.ficha_id=o.ficha_id
where o.deleted_at is null;

insert into pg_temp.cut_primary_answer(profile_id,occasion_id,answer_id)
select distinct on (a.profile_id,a.occasion_id) a.profile_id,a.occasion_id,a.id
from um.repertoire_answers a
join pg_temp.cut_occ co on co.profile_id=a.profile_id and co.occasion_id=a.occasion_id and co.ficha_id=a.ficha_id
where a.deleted_at is null and jsonb_typeof(a.value)='string'
 and nullif(btrim(a.value#>>'{}'),'') is not null
order by a.profile_id,a.occasion_id,a.created_at,a.id;

do $$
declare o record; prim_ans uuid; prim_vtext text; prim_prompt text; prim_nature text;
 tt text; body jsonb; vers jsonb; note_id uuid; hist record; hist_time text; hist_any boolean;
 cur_note jsonb; vers_note jsonb; hist_txt record;
begin
 for o in select co.*,oc.label,oc.kind,oc.time,oc.parent_id,oc.updated_at,oc.created_at,oc.revision from pg_temp.cut_occ co
  join um.repertoire_occasions oc on oc.profile_id=co.profile_id and oc.id=co.occasion_id
  order by co.profile_id,oc.created_at,co.occasion_id
 loop
  prim_ans:=null; prim_vtext:=null; prim_prompt:=null; prim_nature:=null;
  select pa.answer_id,pg_temp.cut_value_text(a.value),a.question_snapshot->>'prompt',a.nature
   into prim_ans,prim_vtext,prim_prompt,prim_nature
  from pg_temp.cut_primary_answer pa
  join um.repertoire_answers a on a.profile_id=pa.profile_id and a.id=pa.answer_id
  where pa.profile_id=o.profile_id and pa.occasion_id=o.occasion_id;
  body:=pg_temp.cut_occasion_body(o.label,o.kind,o.time,prim_prompt,prim_vtext,prim_nature,o.occasion_id);
  vers:=pg_temp.cut_occasion_event_versions(o.profile_id,o.occasion_id,prim_ans,body,coalesce(o.updated_at,o.created_at,now()));
  perform pg_temp.cut_add_versioned(o.profile_id,o.event_id,'evento',vers);
  -- Nota de tempo versionada pelas mudanças da própria ocasião.
  note_id:=pg_temp.cut_uuid('nota_tempo_ocasiao',o.occasion_id::text);
  hist_any:=false;
  for hist in select fh.* from um.repertoire_ficha_history fh
   where fh.profile_id=o.profile_id and fh.kind='occasion' and fh.record_id=o.occasion_id
    and fh.snapshot is not null and jsonb_typeof(fh.snapshot)='object' and coalesce(fh.snapshot->>'deleted_at','')=''
   order by fh.revision
  loop
   hist_time:=pg_temp.cut_time_text(
    case when jsonb_typeof(hist.snapshot->'time')='object' then hist.snapshot->'time' else '{"expression":""}'::jsonb end,
    coalesce(hist.snapshot->>'kind','event'));
   if hist_time is not null then
    hist_any:=true;
    perform pg_temp.cut_ver_add(o.profile_id,note_id,
     coalesce(pg_temp.cut_try_ts(hist.snapshot->>'updated_at'),pg_temp.cut_try_ts(hist.snapshot->>'created_at'),hist.recorded_at,now()),
     jsonb_build_object('em',o.event_id,'texto',hist_time,'classe','tempo'));
   end if;
  end loop;
  tt:=pg_temp.cut_time_text(o.time,o.kind);
  if tt is not null then
   cur_note:=jsonb_build_object('em',o.event_id,'texto',tt,'classe','tempo');
   vers_note:=pg_temp.cut_finish_versions(o.profile_id,note_id,cur_note,coalesce(o.updated_at,o.created_at,now()));
   perform pg_temp.cut_add_versioned(o.profile_id,note_id,'nota',vers_note);
  elsif hist_any then
   for hist_txt in select distinct v.body->>'texto' as t from pg_temp.cut_ver v
    where v.profile_id=o.profile_id and v.entry_id=note_id loop
    if nullif(btrim(coalesce(hist_txt.t,'')),'') is not null then
     perform pg_temp.cut_add(o.profile_id,pg_temp.cut_uuid('nota_tempo_anterior',o.occasion_id::text||':'||hist_txt.t),'nota',
      jsonb_build_object('em',o.event_id,'texto',hist_txt.t,'classe','tempo_anterior'));
    end if;
   end loop;
   delete from pg_temp.cut_ver where profile_id=o.profile_id and entry_id=note_id;
  end if;
  perform pg_temp.cut_add(o.profile_id,pg_temp.cut_uuid('ligacao_ocasiao_ficha',o.occasion_id::text),'ligacao',
   jsonb_build_object('de',o.event_id,'para',o.target_id,'rel','ocasiao'));
  if o.parent_id is not null and exists(select 1 from pg_temp.cut_occ pc where pc.profile_id=o.profile_id and pc.occasion_id=o.parent_id) then
   perform pg_temp.cut_add(o.profile_id,pg_temp.cut_uuid('ligacao_ocasiao_pai',o.occasion_id::text),'ligacao',
    jsonb_build_object('de',o.event_id,'para',o.parent_id,'rel','parte'));
  end if;
 end loop;
end $$;

do $$
declare ar record; occ_event uuid; is_primary boolean; has_parts boolean; vtext text; prompt text;
 classe text; event_id uuid; note_id uuid; body jsonb; vers jsonb; cur_body jsonb; tt text; dest uuid; certo text;
 hist record; h_seen integer; hvtext text; hprompt text; hbody jsonb;
begin
 for ar in
  select ans.*,cf.target_id,cf.ficha_id as old_ficha_id
  from um.repertoire_answers ans
  join um.repertoire_fichas f on f.profile_id=ans.profile_id and f.id=ans.ficha_id and f.deleted_at is null
  join pg_temp.cut_ficha cf on cf.profile_id=ans.profile_id and cf.ficha_id=ans.ficha_id
  where ans.deleted_at is null
  order by ans.profile_id,ans.created_at,ans.id
 loop
  if exists(select 1 from pg_temp.cut_canonical_answer ca where ca.profile_id=ar.profile_id and ca.answer_id=ar.id) then continue; end if;
  if ar.question_id='identity.label' and jsonb_typeof(ar.value)='string' and exists(
      select 1 from um.entries e where e.profile_id=ar.profile_id and e.id=ar.target_id and e.kind='ficha'
       and btrim(e.body->>'nome')=btrim(coalesce(ar.value#>>'{}',''))) then continue; end if;
  occ_event:=null;
  if ar.occasion_id is not null then
   select co.event_id into occ_event from pg_temp.cut_occ co
   where co.profile_id=ar.profile_id and co.occasion_id=ar.occasion_id and co.ficha_id=ar.ficha_id;
  end if;
  is_primary:=occ_event is not null and exists(
   select 1 from pg_temp.cut_primary_answer pa
   where pa.profile_id=ar.profile_id and pa.occasion_id=ar.occasion_id and pa.answer_id=ar.id);
  select exists(
   select 1 from um.repertoire_participations p
   join pg_temp.cut_ref cr on cr.profile_id=p.profile_id and cr.ref_id=p.reference_id
   where p.profile_id=ar.profile_id and p.answer_id=ar.id and p.deleted_at is null
  ) into has_parts;
  vtext:=pg_temp.cut_value_text(ar.value);
  prompt:=nullif(btrim(coalesce(ar.question_snapshot->>'prompt','')),'');
  certo:=nullif(btrim(coalesce(ar.certainty,'')),'');
  event_id:=null;
  if is_primary then
   event_id:=occ_event;
   tt:=pg_temp.cut_time_text(ar.time,null);
   if tt is not null then
    perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('nota_tempo_resposta',ar.id::text),'nota',
     jsonb_build_object('em',event_id,'texto',tt,'classe','tempo'));
   end if;
   perform pg_temp.cut_answer_original_note(ar.profile_id,ar.id,event_id,ar.original,vtext);
  elsif has_parts then
   event_id:=pg_temp.cut_uuid('evento_resposta',ar.id::text);
   body:=pg_temp.cut_answer_event_body(prompt,vtext,ar.nature,ar.id);
   h_seen:=0;
   for hist in select * from pg_temp.cut_answer_history(ar.profile_id,ar.id) loop
    h_seen:=h_seen+1;
    hvtext:=pg_temp.cut_value_text(hist.val);
    if nullif(btrim(coalesce(hvtext,'')),'') is null then continue; end if;
    hprompt:=coalesce(nullif(btrim(hist.prompt),''),prompt);
    hbody:=pg_temp.cut_answer_event_body(hprompt,hvtext,coalesce(nullif(hist.natureza,''),ar.nature),ar.id);
    perform pg_temp.cut_ver_add(ar.profile_id,event_id,hist.at,hbody);
   end loop;
   if ar.revision>1 and h_seen=0 then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: resposta %',ar.id; end if;
   vers:=pg_temp.cut_finish_versions(ar.profile_id,event_id,body,coalesce(ar.updated_at,ar.created_at,now()));
   perform pg_temp.cut_add_versioned(ar.profile_id,event_id,'evento',vers);
   if occ_event is not null then
    perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('ligacao_resposta_ocasiao',ar.id::text),'ligacao',
     jsonb_build_object('de',event_id,'para',occ_event,'rel','parte'));
   else
    perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('ligacao_resposta',ar.id::text),'ligacao',
     jsonb_build_object('de',event_id,'para',ar.target_id,'rel','resposta'));
   end if;
   tt:=pg_temp.cut_time_text(ar.time,null);
   if tt is not null then
    perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('nota_tempo_resposta',ar.id::text),'nota',
     jsonb_build_object('em',event_id,'texto',tt,'classe','tempo'));
   end if;
   insert into pg_temp.cut_answer_event(profile_id,answer_id,event_id) values(ar.profile_id,ar.id,event_id) on conflict do nothing;
   perform pg_temp.cut_answer_original_note(ar.profile_id,ar.id,event_id,ar.original,vtext);
  else
   if nullif(btrim(coalesce(vtext,'')),'') is null then
    if exists(select 1 from pg_temp.cut_answer_history(ar.profile_id,ar.id) h0
      where nullif(btrim(coalesce(pg_temp.cut_value_text(h0.val),'')),'') is not null) then
     raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: resposta sem texto atual %',ar.id;
    end if;
    continue;
   end if;
   classe:=left(btrim(coalesce(ar.question_id,'informacao')),1000);
   if classe='' then classe:='informacao'; end if;
   dest:=coalesce(occ_event,ar.target_id);
   note_id:=ar.id;
   if exists(select 1 from um.entries where profile_id=ar.profile_id and id=note_id)
      or exists(select 1 from pg_temp.cut_inserted where profile_id=ar.profile_id and id=note_id) then
    note_id:=pg_temp.cut_uuid('nota_resposta',ar.id::text);
   end if;
   cur_body:=pg_temp.cut_answer_note_body(dest,prompt,vtext,classe,ar.id);
   h_seen:=0;
   for hist in select * from pg_temp.cut_answer_history(ar.profile_id,ar.id) loop
    h_seen:=h_seen+1;
    hvtext:=pg_temp.cut_value_text(hist.val);
    if nullif(btrim(coalesce(hvtext,'')),'') is null then continue; end if;
    hprompt:=coalesce(nullif(btrim(hist.prompt),''),prompt);
    hbody:=pg_temp.cut_answer_note_body(dest,hprompt,hvtext,classe,ar.id);
    perform pg_temp.cut_ver_add(ar.profile_id,note_id,hist.at,hbody);
   end loop;
   if ar.revision>1 and h_seen=0 then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: resposta %',ar.id; end if;
   vers:=pg_temp.cut_finish_versions(ar.profile_id,note_id,cur_body,coalesce(ar.updated_at,ar.created_at,now()));
   perform pg_temp.cut_add_versioned(ar.profile_id,note_id,'nota',vers);
   perform pg_temp.cut_answer_original_note(ar.profile_id,ar.id,dest,ar.original,vtext);
   if certo is not null then
    perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('nota_certeza_resposta',ar.id::text),'nota',
     jsonb_build_object('em',dest,'texto',certo,'classe','certeza'));
   end if;
   continue;
  end if;
  if certo is not null then
   perform pg_temp.cut_add(ar.profile_id,pg_temp.cut_uuid('nota_certeza_resposta',ar.id::text),'nota',
    jsonb_build_object('em',event_id,'texto',certo,'classe','certeza'));
  end if;
  if has_parts then perform pg_temp.cut_emit_participation_marks(ar.profile_id,ar.id,event_id); end if;
 end loop;
end $$;

-- Nomes antigos de respostas de identificação substituídas pelo nome atual
-- da ficha ficam registrados como notas, sem perder o texto anterior.
do $$
declare a record; hist record; old_label text; cur_name text; hist_seen integer; old_id uuid;
begin
 for a in
  select ans.*,cf.target_id
  from um.repertoire_answers ans
  join um.repertoire_fichas f on f.profile_id=ans.profile_id and f.id=ans.ficha_id and f.deleted_at is null
  join pg_temp.cut_ficha cf on cf.profile_id=ans.profile_id and cf.ficha_id=ans.ficha_id
  where ans.deleted_at is null and (
   exists(select 1 from pg_temp.cut_canonical_answer ca where ca.profile_id=ans.profile_id and ca.answer_id=ans.id)
   or (ans.question_id='identity.label' and jsonb_typeof(ans.value)='string' and exists(
    select 1 from um.entries e where e.profile_id=ans.profile_id and e.id=cf.target_id and e.kind='ficha'
     and btrim(e.body->>'nome')=btrim(coalesce(ans.value#>>'{}','')))))
  order by ans.profile_id,ans.id
 loop
  select body->>'nome' into cur_name from um.entries where profile_id=a.profile_id and id=a.target_id and kind='ficha';
  hist_seen:=0;
  for hist in select * from pg_temp.cut_answer_history(a.profile_id,a.id) loop
   hist_seen:=hist_seen+1;
   if jsonb_typeof(hist.val)<>'string' then continue; end if;
   old_label:=btrim(hist.val#>>'{}');
   if old_label='' or old_label=coalesce(cur_name,'') then continue; end if;
   old_id:=pg_temp.cut_uuid('nota_nome_anterior',a.target_id::text||':'||old_label);
   if exists(select 1 from pg_temp.cut_inserted x where x.profile_id=a.profile_id and x.id=old_id) then continue; end if;
   perform pg_temp.cut_add(a.profile_id,old_id,'nota',
    jsonb_build_object('em',a.target_id,'texto',old_label,'classe','nome_anterior'));
  end loop;
  if a.revision>1 and hist_seen=0 then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: resposta %',a.id; end if;
 end loop;
end $$;

-- Perguntas personalizadas ainda não arquivadas ficam como nota da ficha
-- (ou da ficha do titular quando a pergunta é de perfil/tipo).
do $$
declare qr record; target_id uuid; classe text; note_id uuid; hist record; hist_seen integer;
 cur_body jsonb; vers jsonb; old_prompt text; hbody jsonb;
begin
 for qr in
  select q.*,cf.target_id as ficha_target,
   (select ce.eu_id from pg_temp.cut_eu ce where ce.profile_id=q.profile_id) as eu_target
  from um.repertoire_questions q
  left join pg_temp.cut_ficha cf on cf.profile_id=q.profile_id and cf.ficha_id=q.ficha_id
  where not q.archived
  order by q.profile_id,q.created_at,q.id
 loop
  target_id:=coalesce(qr.ficha_target,case when qr.ficha_id is null then qr.eu_target end);
  if target_id is null then continue; end if;
  if nullif(btrim(coalesce(qr.prompt,'')),'') is null then continue; end if;
  classe:=case when qr.ficha_id is null then 'pergunta_global' else 'pergunta' end;
  note_id:=qr.id;
  if exists(select 1 from um.entries where profile_id=qr.profile_id and id=note_id)
     or exists(select 1 from pg_temp.cut_inserted where profile_id=qr.profile_id and id=note_id) then
   note_id:=pg_temp.cut_uuid('nota_pergunta',qr.id::text);
  end if;
  cur_body:=jsonb_build_object('em',target_id,'texto',btrim(qr.prompt),'classe',classe);
  hist_seen:=0;
  for hist in select fh.* from um.repertoire_ficha_history fh
   where fh.profile_id=qr.profile_id and fh.kind='question' and fh.record_id=qr.id order by fh.revision
  loop
   hist_seen:=hist_seen+1;
   if hist.snapshot is null or jsonb_typeof(hist.snapshot)<>'object' then continue; end if;
   old_prompt:=nullif(btrim(coalesce(hist.snapshot->>'prompt','')),'');
   if old_prompt is null then continue; end if;
   hbody:=jsonb_build_object('em',target_id,'texto',old_prompt,'classe',classe);
   perform pg_temp.cut_ver_add(qr.profile_id,note_id,
    coalesce(pg_temp.cut_try_ts(hist.snapshot->>'updated_at'),pg_temp.cut_try_ts(hist.snapshot->>'created_at'),hist.recorded_at,now()),hbody);
  end loop;
  if qr.revision>1 and hist_seen=0 then raise exception 'CONVERSAO_HISTORICO_INCOMPLETO: pergunta %',qr.id; end if;
  vers:=pg_temp.cut_finish_versions(qr.profile_id,note_id,cur_body,coalesce(qr.updated_at,qr.created_at,now()));
  perform pg_temp.cut_add_versioned(qr.profile_id,note_id,'nota',vers);
 end loop;
end $$;

-- Relações entre referências viram ligações entre fichas. Lado nulo é o
-- titular; relações internas após consolidação ficam como nota.
do $$
declare rr um.repertoire_reference_relations%rowtype; de_id uuid; para_id uuid; rel text;
 qual text; retired boolean; autor text; fonte text; lbody jsonb; kind_de text; kind_para text;
 eixo_de text; eixo_para text; tipo_de boolean; tipo_para boolean; parts text[]; nat text; certo text; tempo text; note_id uuid;
begin
 for rr in select * from um.repertoire_reference_relations order by profile_id,id loop
  de_id:=null; para_id:=null;
  if rr.from_reference_id is null then
   select ce.eu_id into de_id from pg_temp.cut_eu ce where ce.profile_id=rr.profile_id;
  else
   select cr.ficha_id into de_id from pg_temp.cut_ref cr where cr.profile_id=rr.profile_id and cr.ref_id=rr.from_reference_id;
  end if;
  if rr.to_reference_id is null then
   select ce.eu_id into para_id from pg_temp.cut_eu ce where ce.profile_id=rr.profile_id;
  else
   select cr.ficha_id into para_id from pg_temp.cut_ref cr where cr.profile_id=rr.profile_id and cr.ref_id=rr.to_reference_id;
  end if;
  if de_id is null or para_id is null then continue; end if;
  rel:=left(coalesce(nullif(btrim(coalesce(rr.role,'')),''),'relacionado'),1000);
  retired:=nullif(btrim(coalesce(rr.origin #>> '{manual,retiredAt}','')),'') is not null;
  qual:=coalesce(nullif(btrim(coalesce(rr.origin #>> '{manual,qualifier}','')),''),nullif(btrim(coalesce(rr.qualifier,'')),''));
  if de_id=para_id then
   note_id:=pg_temp.cut_uuid('nota_relacao_interna',rr.id::text);
   perform pg_temp.cut_add(rr.profile_id,note_id,'nota',
    jsonb_build_object('em',de_id,'texto',rel||case when qual is not null then ' — '||qual else '' end||case when retired then ' (retirada)' else '' end,'classe','relacao'));
   continue;
  end if;
  select e.body->>'eixo',e.body->>'tipo' into eixo_de,kind_de from um.entries e where e.profile_id=rr.profile_id and e.id=de_id and e.kind='ficha';
  select e.body->>'eixo',e.body->>'tipo' into eixo_para,kind_para from um.entries e where e.profile_id=rr.profile_id and e.id=para_id and e.kind='ficha';
  if eixo_de is null or eixo_para is null then raise exception 'CONVERSAO_LIGACAO_INVALIDA: %',rr.id; end if;
  tipo_de:=(kind_de='true'); tipo_para:=(kind_para='true');
  if rel='parte' then raise exception 'CONVERSAO_LIGACAO_INCOMPATIVEL: %',rr.id; end if;
  if rel='dentro' and eixo_de<>eixo_para then raise exception 'CONVERSAO_LIGACAO_INCOMPATIVEL: %',rr.id; end if;
  if rel='exemplar' and not (tipo_para and not tipo_de) then raise exception 'CONVERSAO_LIGACAO_INCOMPATIVEL: %',rr.id; end if;
  if rel='subtipo' and not (tipo_para and tipo_de) then raise exception 'CONVERSAO_LIGACAO_INCOMPATIVEL: %',rr.id; end if;
  lbody:=jsonb_build_object('de',de_id,'para',para_id,'rel',rel);
  if qual is not null then lbody:=lbody||jsonb_build_object('qualificador',qual); end if;
  if retired then lbody:=lbody||jsonb_build_object('estado','retirado'); end if;
  autor:=coalesce(nullif(btrim(coalesce(rr.origin->>'autor','')),''),nullif(btrim(coalesce(rr.origin #>> '{manual,autor}','')),''));
  fonte:=coalesce(nullif(btrim(coalesce(rr.origin->>'fonte','')),''),nullif(btrim(coalesce(rr.origin #>> '{manual,fonte}','')),''));
  if autor is not null then lbody:=lbody||jsonb_build_object('autor',autor); end if;
  if fonte is not null then lbody:=lbody||jsonb_build_object('fonte',fonte); end if;
  perform pg_temp.cut_add(rr.profile_id,rr.id,'ligacao',lbody);
  tempo:=nullif(btrim(coalesce(rr.origin #>> '{manual,timeExpression}','')),'');
  nat:=nullif(btrim(coalesce(rr.origin #>> '{manual,nature}','')),'');
  certo:=nullif(btrim(coalesce(rr.origin #>> '{manual,certainty}','')),'');
  parts:='{}';
  if tempo is not null then parts:=array_append(parts,'Tempo: '||tempo); end if;
  if nat is not null and nat<>'unspecified' then parts:=array_append(parts,'Natureza: '||nat); end if;
  if certo is not null then parts:=array_append(parts,'Certeza: '||certo); end if;
  if cardinality(parts)>0 then
   perform pg_temp.cut_add(rr.profile_id,pg_temp.cut_uuid('nota_contexto_relacao',rr.id::text),'nota',
    jsonb_build_object('em',rr.id,'texto',array_to_string(parts,' · '),'classe','contexto'));
  end if;
 end loop;
end $$;

-- Gera entry_links exatamente como src/entries.ts::links para todas as
-- entradas convertidas, conferindo destino e ausência de auto-vínculo.
create temporary table cut_link_stage(profile_id uuid not null,source_id uuid not null,target_id uuid not null,role text not null);
insert into pg_temp.cut_link_stage(profile_id,source_id,target_id,role)
select distinct profile_id,source_id,target_id,role from (
 select ci.profile_id,e.id as source_id,(f->>'relato')::uuid as target_id,'relato'::text as role
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='evento'
 cross join lateral jsonb_array_elements(coalesce(e.body->'fontes','[]'::jsonb)) f
 union all
 select ci.profile_id,e.id,(a->>'id')::uuid,'ficha'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='marca'
 cross join lateral jsonb_array_elements(coalesce(e.body->'alvos','[]'::jsonb)) a
 union all
 select ci.profile_id,e.id,(a->>'obra')::uuid,'obra'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='marca'
 cross join lateral jsonb_array_elements(coalesce(e.body->'alvos','[]'::jsonb)) a where a->>'obra' is not null
 union all
 select ci.profile_id,e.id,(e.body->>'evento')::uuid,'evento'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='marca'
 union all
 select ci.profile_id,e.id,(e.body->>'de')::uuid,'de'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='ligacao'
 union all
 select ci.profile_id,e.id,(e.body->>'para')::uuid,'para'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='ligacao'
 union all
 select ci.profile_id,e.id,(e.body->>'escopo')::uuid,'escopo'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='ligacao' where e.body->>'escopo' is not null
 union all
 select ci.profile_id,e.id,(e.body->>'em')::uuid,'em'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='nota'
 union all
 select ci.profile_id,e.id,(e.body->>'pessoa')::uuid,'pessoa'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='ficha' where e.body->>'pessoa' is not null
 union all
 select ci.profile_id,e.id,(e.body->>'destino')::uuid,'destino'
 from pg_temp.cut_inserted ci join um.entries e on e.profile_id=ci.profile_id and e.id=ci.id and e.kind='rascunho' where e.body->>'destino' is not null
) x where target_id is not null;

do $$
declare v record;
begin
 select profile_id,source_id,target_id,role into v from pg_temp.cut_link_stage where source_id=target_id limit 1;
 if found then raise exception 'CONVERSAO_AUTO_VINCULO: % %',v.source_id,v.role; end if;
 for v in select s.* from pg_temp.cut_link_stage s
  where not exists(select 1 from um.entries e where e.profile_id=s.profile_id and e.id=s.target_id) limit 20 loop
  raise exception 'CONVERSAO_VINCULO_DESTINO_AUSENTE: % % %',v.source_id,v.role,v.target_id;
 end loop;
end $$;
insert into um.entry_links(profile_id,source_id,target_id,role)
select profile_id,source_id,target_id,role from pg_temp.cut_link_stage
on conflict do nothing;

-- Invalida caches e prévias que conheciam o repertório antigo nos perfis tocados.
update um.profiles set memory_epoch=memory_epoch+1
 where id in (select distinct profile_id from pg_temp.cut_inserted);

-- Remove o repertório substituído. memory_items permanece para a projeção de
-- preparações; só o vínculo com guided_references e os gatilhos do repertório
-- saem deste corte.
drop trigger if exists guided_memory_history on um.memory_items;
drop trigger if exists ficha_existing_source on um.memory_items;
drop trigger if exists ficha_reference_label on um.memory_items;
drop trigger if exists ficha_legacy_memory on um.memory_items;
drop trigger if exists ficha_delete_source on um.memory_items;
drop trigger if exists repertoire_fragment_insert on um.memory_items;
drop trigger if exists repertoire_earlier_history on um.memory_items;
drop trigger if exists repertoire_semantic_refresh on um.memory_items;
drop trigger if exists guided_grant_scope on um.memory_grants;
alter table um.memory_items drop constraint if exists guided_reference_owner;

drop table if exists
 um.repertoire_ficha_excerpt_sources,um.repertoire_excerpt_sources,
 um.repertoire_participations,um.repertoire_answers,um.repertoire_questions,um.repertoire_occasions,
 um.repertoire_ficha_history,um.repertoire_fichas,um.repertoire_read_links,
 um.repertoire_story_links,um.repertoire_story_sources,um.repertoire_story_history,um.repertoire_stories,
 um.repertoire_imports,um.repertoire_reference_details,um.repertoire_reference_relations,
 um.repertoire_fragments,um.repertoire_sources,um.repertoire_moves,um.repertoire_entries,
 um.guided_answer_history,um.guided_references;

drop function if exists um.private_repertoire_access(uuid);
drop function if exists um.repertoire_story_change();
drop function if exists um.bump_private_story_epoch();
drop function if exists um.withdraw_ficha_source(uuid,text,uuid);
drop function if exists um.ficha_history_change();
drop function if exists um.ficha_existing_source_change();
drop function if exists um.ficha_reference_label_change();
drop function if exists um.ficha_occasion_content_change();
drop function if exists um.ficha_origin_retired();
drop function if exists um.ficha_story_link_change();
drop function if exists um.ficha_legacy_memory_change();
drop function if exists um.ficha_deleted_source();
drop function if exists um.ficha_participation_change();
drop function if exists um.guard_guided_reference_identity();
drop function if exists um.guided_memory_history();
drop function if exists um.guard_guided_grant();
drop function if exists um.guided_memory_eligible(uuid);
drop function if exists um.repertoire_semantic_field(jsonb,text);
drop function if exists um.repertoire_semantic_assign();
drop function if exists um.repertoire_semantic_refresh();
drop function if exists um.repertoire_may_write(uuid);
drop function if exists um.repertoire_reference_insert();
drop function if exists um.repertoire_fragment_insert();
drop function if exists um.repertoire_source_move();
drop function if exists um.repertoire_food_name(text);
drop function if exists um.reconcile_repertoire_entries(uuid);
drop function if exists um.apply_repertoire_organization(uuid);
drop function if exists um.repertoire_earlier_history();
drop function if exists um.check_repertoire_read_link();
drop function if exists um.repertoire_read_epoch();
drop function if exists um.keep_repertoire_read_identity();

drop table if exists pg_temp.cut_link_stage,pg_temp.cut_inserted,pg_temp.cut_ref,pg_temp.cut_story,
 pg_temp.cut_ficha,pg_temp.cut_mem_target,pg_temp.cut_occ,pg_temp.cut_primary_answer,
 pg_temp.cut_answer_event,pg_temp.cut_eu,pg_temp.cut_tipo,pg_temp.cut_extra_name,
 pg_temp.cut_canonical_identity,pg_temp.cut_canonical_answer,pg_temp.cut_story_version,pg_temp.cut_ver;
drop function if exists pg_temp.cut_occasion_event_versions(uuid,uuid,uuid,jsonb,timestamptz);
drop function if exists pg_temp.cut_answer_note_body(uuid,text,text,text,uuid);
drop function if exists pg_temp.cut_answer_original_note(uuid,uuid,uuid,jsonb,text);
drop function if exists pg_temp.cut_answer_event_body(text,text,text,uuid);
drop function if exists pg_temp.cut_occasion_body(text,text,jsonb,text,text,text,uuid);
drop function if exists pg_temp.cut_answer_history(uuid,uuid);
drop function if exists pg_temp.cut_finish_versions(uuid,uuid,jsonb,timestamptz);
drop function if exists pg_temp.cut_ver_add(uuid,uuid,timestamptz,jsonb);
drop function if exists pg_temp.cut_add_versioned(uuid,uuid,text,jsonb);
drop function if exists pg_temp.cut_try_ts(text);
drop function if exists pg_temp.cut_story_text(text,text);
drop function if exists pg_temp.cut_title(text);
drop function if exists pg_temp.cut_add_mark_from_parts(uuid,uuid,uuid,jsonb,jsonb,text);
drop function if exists pg_temp.cut_emit_story_marks(uuid,uuid,uuid,text);
drop function if exists pg_temp.cut_emit_participation_marks(uuid,uuid,uuid);
drop function if exists pg_temp.cut_anchor(jsonb,text,text,uuid);
drop function if exists pg_temp.cut_add(uuid,uuid,text,jsonb);
drop function if exists pg_temp.cut_taxonomy(text,text,text,text);
drop function if exists pg_temp.cut_time_text(jsonb,text);
drop function if exists pg_temp.cut_nature(text);
drop function if exists pg_temp.cut_answer_text(text,text);
drop function if exists pg_temp.cut_value_text(jsonb);
drop function if exists pg_temp.cut_uuid(text,text);
