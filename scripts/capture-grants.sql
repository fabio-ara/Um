-- Materialize the exact consent boundary before removing the old questionnaire
-- functions. All staging rows live for one transaction on this connection.
create temp table cut_active_grants on commit drop as
with requests as (
 select preparation_id, jsonb_agg(jsonb_build_object('itemId',item_id,'revision',item_revision)) selection
 from um.memory_grants where active group by preparation_id
), eligible as (
 select r.preparation_id, (x->>'id')::uuid id, (x->>'revision')::int revision, x->'value' value,
        coalesce(x->'provenance'->'contextDependencies','[]') dependencies
 from requests r, lateral jsonb_array_elements(um.project_selected_memory(r.preparation_id,r.selection)) x
)
select g.*,case when jsonb_typeof(e.value)='string' and e.dependencies='[]' then e.value#>>'{}' end excerpt
from um.memory_grants g
left join eligible e on e.preparation_id=g.preparation_id and e.id=g.item_id and e.revision=g.item_revision
where g.active;

create temp table cut_study_notes on commit drop as
select m.profile_id,m.id,m.revision,m.updated_at,m.value#>>'{}' as body,m.private_only,
 case when s.revision=x.story_revision and s.deleted_at is null then s.id end target
from um.memory_items m
left join um.repertoire_excerpt_sources x on x.profile_id=m.profile_id and x.item_id=m.id
 and x.preparation_id::text=m.provenance->>'preparationId'
left join um.repertoire_stories s on s.profile_id=x.profile_id and s.id=x.story_id
where m.semantic_state='answered' and m.provenance->>'purpose'='chosen_excerpt';

create temp table cut_form_dependencies on commit drop as
select item_id,item_revision,questionnaire_id,questionnaire_revision from um.questionnaire_memory_derivations;
