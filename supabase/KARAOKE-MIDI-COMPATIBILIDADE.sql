-- Karaoke Show: alinhar o armazenamento privado aos formatos aceitos pelo aplicativo.
-- Seguro para reaplicação em um projeto sem músicas de usuário.
alter table public.ks_tracks
  drop constraint if exists ks_tracks_storage_path_check;
alter table public.ks_tracks
  add constraint ks_tracks_storage_path_check
  check (storage_path ~ '^[a-f0-9-]+[.](mp3|ogg|wav|m4a|mp4|mid|midi|kar)$');

drop policy if exists ks_v2_storage_admin_insert on storage.objects;
create policy ks_v2_storage_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ks-media'
    and storage.extension(name) in ('mp3','ogg','wav','m4a','mp4','mid','midi','kar')
    and exists (select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
