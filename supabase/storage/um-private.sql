-- One transaction with the domain migration. Retain object names and bytes.
-- The four named policies are scoped exclusively to Um.
insert into storage.buckets(id,name,public,file_size_limit) values('um-private','um-private',false,8388608)
on conflict(id) do nothing;
do $$ begin
 if not exists(select 1 from storage.buckets where id='um-private' and name=id and public is false and file_size_limit=8388608) then
  raise exception 'UM_BUCKET_REVIEW_REQUIRED';
 end if;
 if exists(select from pg_policies where schemaname='storage' and tablename='objects'
  and policyname in ('um_object_upload','um_object_read','um_object_delete','um_object_isolation')
  and strpos(concat_ws(' ',qual,with_check),'um-private')=0) then
  raise exception 'UM_POLICY_NAME_COLLISION';
 end if;
end $$;
drop policy if exists um_object_upload on storage.objects;
drop policy if exists um_object_read on storage.objects;
drop policy if exists um_object_delete on storage.objects;
drop policy if exists um_object_isolation on storage.objects;
create policy um_object_upload on storage.objects for insert to authenticated with check(
 bucket_id='um-private' and storage.allow_only_operation('object.upload') and um.file_upload_access(name)
);
create policy um_object_read on storage.objects for select to authenticated using(
 bucket_id='um-private' and (
  (storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info','object.head_authenticated_info'])
   and exists(select 1 from um.files f where f.path=name))
  or (storage.allow_any_operation(array['object.delete','object.delete_many']) and um.file_deletion_access(name))
 )
);
create policy um_object_delete on storage.objects for delete to authenticated using(
 bucket_id='um-private' and storage.allow_any_operation(array['object.delete','object.delete_many']) and um.file_deletion_access(name)
);
-- A permissive policy owned by another product must
-- not bypass Um's ACL. This restrictive policy evaluates TRUE for other buckets.
create policy um_object_isolation on storage.objects as restrictive for all to authenticated
using(bucket_id<>'um-private' or (
 (storage.allow_any_operation(array['object.get_authenticated','object.get_authenticated_info','object.head_authenticated_info'])
  and exists(select 1 from um.files f where f.path=storage.objects.name))
 or (storage.allow_any_operation(array['object.delete','object.delete_many']) and um.file_deletion_access(name))
))
with check(bucket_id<>'um-private' or (
 storage.allow_only_operation('object.upload') and um.file_upload_access(name)
));
