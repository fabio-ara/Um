-- Revision 1 was inserted from a CRLF SQL file while its supplied checksum
-- described LF bytes. Repair only that template's checksum, preserve its text.
-- Published/draft snapshots and their inspection fingerprints stay untouched.
update um.course_prompt_templates
set sha256=encode(sha256(convert_to(body,'UTF8')),'hex')
where sha256<>encode(sha256(convert_to(body,'UTF8')),'hex');

-- New default version has the exact LF text of the supplied v3 prompts.
insert into um.course_prompt_templates(kind,revision,body,sha256)
select kind,2,replace(body,E'\r\n',E'\n'),
 encode(sha256(convert_to(replace(body,E'\r\n',E'\n'),'UTF8')),'hex')
from um.course_prompt_templates where revision=1;

alter table um.course_prompt_templates add constraint prompt_template_identity
check(sha256=encode(sha256(convert_to(body,'UTF8')),'hex'));
