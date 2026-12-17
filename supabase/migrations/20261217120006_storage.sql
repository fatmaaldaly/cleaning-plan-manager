-- =============================================================================
-- Proof photos: private bucket, read via short-lived signed URLs only
--
-- Object path: "<user_id>/<scan_id>.<jpg|png|webp>"
-- The API uploads with the service role after validating the file, then calls
-- public.attach_scan_photo() as the user. The policies below cover direct access
-- with the anon key: staff see only their own folder, admins see everything.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'scan-photos',
  'scan-photos',
  false,
  5 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "scan-photos: staff read own folder, admin reads all"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'scan-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

create policy "scan-photos: staff upload into own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'scan-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- No update or delete policies: proof photos are never replaced or removed.
