-- Preserve the legacy single selection and exact historical question snapshot.
alter table um.course_attempts alter column option_id drop not null;
alter table um.course_attempts add column option_ids jsonb not null default '[]' check(jsonb_typeof(option_ids)='array');
alter table um.course_attempts add column support text not null default 'legacy_unknown' check(support in ('legacy_unknown','independent','feedback_exposed','explanation_available'));
update um.course_attempts set option_ids=jsonb_build_array(option_id) where option_id is not null;
