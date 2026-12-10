-- Reversible organization of redundant source answers. Original memory values,
-- revisions, grants and histories remain unchanged and readable in History.
alter table um.repertoire_fragments add column if not exists coverage jsonb;
alter table um.repertoire_fragments drop constraint if exists repertoire_coverage_shape;
alter table um.repertoire_fragments add constraint repertoire_coverage_shape check (
 coverage is null or jsonb_typeof(coverage)='object'
 and coverage ?& array['version','method','sourceRevision','by']
 and coverage->>'version'='1'
 and coverage->>'method' in ('same_value','reviewed_overlap')
 and jsonb_typeof(coverage->'sourceRevision')='number'
 and jsonb_typeof(coverage->'by')='array'
 and jsonb_array_length(coverage->'by')>0
);
comment on column um.repertoire_fragments.coverage is 'Reviewed source revision and covering original values in the same item; reading only, never permission. Invalidated conservatively by any dependent revision change.';
