-- RETURNING evaluates SELECT policy during INSERT; use the new row's fields,
-- not a STABLE helper querying the row before the command snapshot can see it.
alter policy preparation_read on um.preparations using(
 um.profile_admin(profile_id) or um.student_memory_access(profile_id) or
 um.session_valid() and author_id=auth.uid() and author_allowed
);
alter policy preparation_update on um.preparations using(
 um.profile_admin(profile_id) or um.student_memory_access(profile_id) or
 um.session_valid() and author_id=auth.uid() and author_allowed
) with check(
 um.profile_admin(profile_id) or um.student_memory_access(profile_id) or
 um.session_valid() and author_id=auth.uid() and author_allowed
);
