"""Local-only restore and forward rehearsal; never connects to shared Supabase.

The pre-v3 shape is reconstructed in an isolated copy of local synthetic data.
This is explicitly not an archival backup of the historical production database.
"""
import datetime, hashlib, json, pathlib, subprocess, uuid

root = pathlib.Path(__file__).resolve().parents[1]
proof = root / '.local/proofs/v3/migration'
proof.mkdir(parents=True, exist_ok=True)
suffix = uuid.uuid4().hex[:12]
rehearsal = 'um_v3_rehearsal_' + suffix
restored = 'um_v3_restore_' + suffix
container = 'um-db-1'

def run(args, data=None):
    result = subprocess.run(['docker', 'exec', '-i', container, *args], input=data, capture_output=True)
    if result.returncode:
        (proof / 'error-private.log').write_bytes(result.stderr)
        raise RuntimeError('Local proof failed; details in ignored private log')
    return result.stdout

def sql(database, statement):
    assert database in [rehearsal, restored]
    return run(['psql', '-X', '-U', 'postgres', '-d', database, '-At', '-v', 'ON_ERROR_STOP=1'], statement.encode()).decode('utf8').strip()

def create(database):
    assert database.startswith(('um_v3_rehearsal_', 'um_v3_restore_'))
    run(['createdb', '-U', 'postgres', '-T', 'template0', database])

def rowsets(database, normalize=False):
    tables=json.loads(sql(database, "select json_agg(json_build_array(schemaname,tablename) order by schemaname,tablename) from pg_tables where schemaname in ('um','auth','storage','unrelated_fixture')"))
    result={}
    for schema, table in tables:
        if normalize and schema=='um' and table in ['course_prompt_templates','schema_migrations']: continue
        relation='"'+schema+'"."'+table+'"'
        expr='to_jsonb(t)'
        if normalize and schema=='um':
            if table=='profiles': expr+="-'field_evidence'"
            if table=='study_exchange_limits': expr+="-'code_id'"
            if table=='authoring_drafts': expr+="-'review_state'-'review_report'"
            if table=='course_reads': expr+="-'revision'"
            if table=='operations': expr="case when task='invite_create' then jsonb_set(to_jsonb(t),'{result}',result-'token'-'inviteUrl') else to_jsonb(t) end"
        value=json.loads(sql(database,f"select json_build_object('rows',count(*),'sha256',encode(sha256(convert_to(coalesce(string_agg(({expr})::text,E'\\n' order by ({expr})::text),''),'UTF8')),'hex')) from {relation} t"))
        result[schema+'.'+table]=value
    return result

def foreign_metadata(database):
    return sql(database,"""select jsonb_build_object(
      'functions',(select jsonb_agg(pg_get_functiondef(p.oid) order by n.nspname,p.proname,p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('auth','storage','unrelated_fixture') and p.prokind='f'),
      'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p where schemaname in ('auth','storage','unrelated_fixture')),
      'grants',(select jsonb_agg(to_jsonb(g)-'table_catalog' order by table_schema,table_name,grantee,privilege_type) from information_schema.table_privileges g where table_schema in ('auth','storage','unrelated_fixture')))
    """)

# Read-only consistent backup from the actual local synthetic environment.
assert run(['psql','-X','-U','postgres','-d','um','-Atc','select current_database()']).strip()==b'um'
current=run(['pg_dump','-U','postgres','-d','um','-Fc'])
(proof/'candidate-local.dump').write_bytes(current)
create(rehearsal);run(['pg_restore','-U','postgres','-d',rehearsal,'--exit-on-error'],current)
# Reconstruct the old columns in this disposable copy only. Read receipts are
# projected onto their old unique key: the old schema had no revision column.
sql(rehearsal,"""begin;
drop trigger questionnaire_answers_guard on um.questionnaire_answers;
drop trigger questionnaire_drafts_guard on um.questionnaire_drafts;
drop function um.guard_questionnaire_response();
alter table um.course_reads drop constraint course_reads_pkey;
delete from um.course_reads a using um.course_reads b where a.ctid>b.ctid and a.draft_id=b.draft_id and a.item_id=b.item_id and a.hash=b.hash and a.reader_id=b.reader_id;
alter table um.course_reads drop column revision;
alter table um.course_reads add primary key(draft_id,item_id,hash,reader_id);
alter table um.authoring_drafts drop column review_state,drop column review_report;
alter table um.profiles drop column field_evidence;
drop table um.course_prompt_templates;
-- Reconstruct the pre-availability transient counter in this disposable copy.
-- Its old key was the minute alone; sum retains all counted attempts.
create temporary table exchange_counts as select bucket,sum(attempts)::integer attempts from um.study_exchange_limits group by bucket;
delete from um.study_exchange_limits;
alter table um.study_exchange_limits drop constraint study_exchange_limits_pkey;
alter table um.study_exchange_limits drop column code_id;
alter table um.study_exchange_limits add primary key(bucket);
insert into um.study_exchange_limits select bucket,attempts from exchange_counts;
drop function if exists um.consume_study_exchange_attempt(text);
drop table if exists um.study_exchange_source_limits;
delete from um.schema_migrations where name>='20261128';
create schema unrelated_fixture;
create table unrelated_fixture.notes(id integer primary key,body text not null);
insert into unrelated_fixture.notes values(1,'Synthetic other-product sentinel');
alter table unrelated_fixture.notes enable row level security;
create policy only_first on unrelated_fixture.notes for select to authenticated using(id=1);
grant usage on schema unrelated_fixture to authenticated;
grant select on unrelated_fixture.notes to authenticated;
insert into um.operations(account_id,id,task,intent,result)
select id,gen_random_uuid(),'invite_create','synthetic-v3-migration','{"profileId":"synthetic","token":"unused-test-secret","inviteUrl":"https://example.invalid/test"}'::jsonb from auth.users limit 1;
commit;""")
baseline=run(['pg_dump','-U','postgres','-d',rehearsal,'-Fc']);(proof/'reconstructed-pre-v3.dump').write_bytes(baseline)
before=rowsets(rehearsal,True);metadata_before=foreign_metadata(rehearsal)
applied=[]
for path in sorted(p for p in (root/'supabase/migrations').glob('*.sql') if p.name>='20261128'):
    body=path.read_bytes();sql(rehearsal,'begin;\n'+body.decode('utf8')+'\ncommit;')
    applied.append({'name':path.name,'sha256':hashlib.sha256(body).hexdigest()})
normalized_after=rowsets(rehearsal,True)
assert all(normalized_after[k]==v for k,v in before.items()),'Domain rows changed outside intentional migration fields'
assert set(normalized_after)-set(before)=={'um.study_exchange_source_limits'},'Unexpected new domain table'
assert normalized_after['um.study_exchange_source_limits']['rows']==0
assert foreign_metadata(rehearsal)==metadata_before,'Other-product metadata changed'
assert sql(rehearsal,"select count(*) from um.operations where task='invite_create' and (result ? 'token' or result ? 'inviteUrl')")=='0'
assert sql(rehearsal,"select count(*) from um.course_reads where revision<>0")=='0'
assert sql(rehearsal,"select count(*) from um.course_prompt_templates where sha256<>encode(sha256(convert_to(body,'UTF8')),'hex')")=='0'
assert sql(rehearsal,"select count(*) from um.course_prompt_templates where revision=2 and position(chr(13) in body)=0")=='2'
assert sql(rehearsal,"select count(*) from um.profiles p cross join lateral jsonb_each(p.field_evidence) e where e.value->>'origin'<>'legacy_unknown' or e.value->>'authorId' is not null")=='0'
# Physical restore of the migrated result and byte-for-byte rowset comparison.
migrated=run(['pg_dump','-U','postgres','-d',rehearsal,'-Fc']);(proof/'migrated.dump').write_bytes(migrated)
create(restored);run(['pg_restore','-U','postgres','-d',restored,'--exit-on-error'],migrated)
after=rowsets(rehearsal);assert rowsets(restored)==after
receipt={'at':datetime.datetime.now(datetime.UTC).isoformat(),'result':'pass','environment':{'container':container,'rehearsal':rehearsal,'restored':restored},'baseline':'Reconstructed pre-v3 shape from actual local synthetic snapshot; not a historical production backup','migrations':applied,'normalizedRowsPreserved':before,'allRestoredRowsEqual':True,'otherSchemaMetadataSHA256':hashlib.sha256(metadata_before.encode()).hexdigest(),'checks':['legacy provenance explicitly unknown','old read receipts revision zero','invitation secrets removed from receipts','both persisted prompt hashes match body'],'artifactHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in proof.glob('*.dump')},'remoteMutated':False}
(proof/'proof.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'result':'pass','tables':len(before),'rows':sum(v['rows'] for v in before.values()),'restoredTables':len(after),'remoteMutated':False}))
