"""Fresh local baseline + synthetic preservation and physical restore proof.

Only schema is read from the local compose Auth/Storage. No source rows,
production connection, historical backup or reset campaign is used.
"""
import datetime, hashlib, json, pathlib, subprocess, uuid

root=pathlib.Path(__file__).resolve().parents[1]
proof=root/'.local/proofs/guided-migration';proof.mkdir(parents=True,exist_ok=True)
suffix=uuid.uuid4().hex[:12]
baseline='um_guided_baseline_'+suffix; restored='um_guided_restore_'+suffix
container='um-db-1'
def run(args,data=None):
    r=subprocess.run(['docker','exec','-i',container,*args],input=data,capture_output=True)
    if r.returncode:
        (proof/'error-private.log').write_bytes(r.stderr)
        raise RuntimeError('Local rehearsal failed; see ignored error-private.log')
    return r.stdout
def sql(db,body):
    assert db in (baseline,restored)
    return run(['psql','-X','-U','postgres','-d',db,'-At','-v','ON_ERROR_STOP=1'],body.encode()).decode().strip()
def rowsets(db,normalize=False):
    tables=json.loads(sql(db,"select json_agg(json_build_array(schemaname,tablename) order by 1) from pg_tables where schemaname in ('um','auth','storage','unrelated_fixture')"))
    result={}
    for schema,table in tables:
        if normalize and (table in ('guided_references','guided_answer_history') or table=='schema_migrations'):continue
        expr="to_jsonb(t)-'guided_reference_id'-'guided_active'" if normalize and schema=='um' and table=='memory_items' else 'to_jsonb(t)'
        result[schema+'.'+table]=json.loads(sql(db,f"select json_build_object('rows',count(*),'sha256',encode(sha256(convert_to(coalesce(string_agg(({expr})::text,E'\\n' order by ({expr})::text),''),'UTF8')),'hex')) from \"{schema}\".\"{table}\" t"))
    return result
def metadata(db):
    return sql(db,"select jsonb_build_object('policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p where schemaname in ('auth','storage','unrelated_fixture')),'grants',(select jsonb_agg(to_jsonb(g)-'table_catalog' order by table_schema,table_name,grantee,privilege_type) from information_schema.table_privileges g where table_schema in ('auth','storage','unrelated_fixture')))")

assert run(['psql','-X','-U','postgres','-d','um','-Atc','select current_database()']).strip()==b'um'
with (proof/'created-databases.jsonl').open('a',encoding='utf8') as f:f.write(json.dumps({'baseline':baseline,'restored':restored,'container':container})+'\n')
run(['createdb','-U','postgres','-T','template0',baseline])
schema=run(['pg_dump','-U','postgres','-d','um','--schema-only','--schema=auth'])
storage=run(['pg_dump','-U','postgres','-d','um','--schema-only','--schema=storage'])
sql(baseline,schema.decode())
paths=sorted((root/'supabase/migrations').glob('*.sql'))
for p in paths:
    if p.name>='20261207':continue
    body=p.read_text(encoding='utf8')
    # Roles belong to the compose cluster, not a database. Reuse the installed
    # historical role, without dropping/altering it. The two new migrations run
    # byte-for-byte below; this is only fresh-baseline provisioning.
    if p.name=='20261102045500_um_oauth_server_role.sql':
        assert run(['psql','-X','-U','postgres','-d','um','-Atc',"select count(*) from pg_roles where rolname='um_oauth_server'"]).strip()==b'1'
        body=body.replace('create role um_oauth_server nologin nosuperuser nobypassrls noinherit;','-- Existing compose role reused.')
    sql(baseline,'begin;\n'+body+'\ncommit;')
sql(baseline,storage.decode())
sql(baseline,"""begin;
create schema unrelated_fixture;
create table unrelated_fixture.notes(id integer primary key,body text not null);
insert into unrelated_fixture.notes values(1,'Synthetic other-product sentinel');
alter table unrelated_fixture.notes enable row level security;
create policy only_first on unrelated_fixture.notes for select to authenticated using(id=1);
grant usage on schema unrelated_fixture to authenticated;
grant select on unrelated_fixture.notes to authenticated;
insert into auth.users(id,aud,role,email) values('cbbbbbbb-0000-4000-8000-000000000001','authenticated','authenticated','guided-migration@example.test');
insert into um.profiles(id,creator_id,holder_id,fields) values('cbbbbbbb-0000-4000-8000-000000000002','cbbbbbbb-0000-4000-8000-000000000001','cbbbbbbb-0000-4000-8000-000000000001','{"name":"Synthetic migration"}');
insert into um.memory_items(id,profile_id,question_key,bank_version,kind,semantic_state,value,provenance) values
('cbbbbbbb-0000-4000-8000-000000000003','cbbbbbbb-0000-4000-8000-000000000002','QFP-00','1.1.0','repertoire','answered','["musica","cozinha"]','{"origin":"synthetic_legacy"}'),
('cbbbbbbb-0000-4000-8000-000000000004','cbbbbbbb-0000-4000-8000-000000000002','QFP-11','1.1.0','repertoire','answered','[{"name":"Referencia sem divisao","description":"Relato original"}]','{"origin":"synthetic_legacy"}');
commit;""")
before=rowsets(baseline,True);other_before=metadata(baseline)
applied=[]
for p in paths:
    if p.name<'20261207':continue
    sql(baseline,'begin;\n'+p.read_text(encoding='utf8')+'\ncommit;')
    applied.append({'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
assert rowsets(baseline,True)==before,'Legacy rows changed'
assert metadata(baseline)==other_before,'Other schemas changed'
assert sql(baseline,"select count(*) from um.memory_items where guided_reference_id is not null or not guided_active")=='0'
dump=run(['pg_dump','-U','postgres','-d',baseline,'-Fc']);(proof/'synthetic-migrated.dump').write_bytes(dump)
run(['createdb','-U','postgres','-T','template0',restored]);run(['pg_restore','-U','postgres','-d',restored,'--exit-on-error'],dump)
assert rowsets(restored)==rowsets(baseline),'Restore differs'
receipt={'at':datetime.datetime.now(datetime.UTC).isoformat(),'result':'pass','baseline':'Fresh database with actual pre-20261207 migrations; schema-only local Auth/Storage; all rows synthetic','databases':[baseline,restored],'container':container,'migrations':applied,'preserved':before,'restoredRowsEqual':True,'otherMetadataSHA256':hashlib.sha256(other_before.encode()).hexdigest(),'dumpSHA256':hashlib.sha256(dump).hexdigest(),'productionRead':False,'productionMutated':False,'historicalDisposalTouched':False}
(proof/'proof.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'result':'pass','tables':len(before),'migrations':len(applied),'restoredRowsEqual':True}))
