-- Execute APENAS no projeto novo: zpoxuqjmjgxlxvwdzwps
-- Após rodar KARAOKE-DESTINO-SCHEMA.sql
-- Todas as consultas são somente leitura.
select
  count(*) filter (where table_name in
    ('ks_admins','ks_family','ks_tracks','ks_music_catalog',
     'ks_music_chart_history','ks_music_favorites','ks_music_sync_runs')) as tables_present,
  7 as tables_expected
from information_schema.tables
where table_schema='public';

select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  has_table_privilege('anon',c.oid,'SELECT') as anonymous_can_select,
  has_table_privilege('anon',c.oid,'INSERT') as anonymous_can_insert
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in
 ('ks_admins','ks_family','ks_tracks','ks_music_catalog',
  'ks_music_chart_history','ks_music_favorites','ks_music_sync_runs')
order by c.relname;

select id,public,file_size_limit
from storage.buckets where id='ks-media';

select tablename,policyname,cmd,roles
from pg_policies
where (schemaname='public' and tablename like 'ks_%')
  or (schemaname='storage' and tablename='objects' and policyname like 'ks_v2_%')
order by schemaname,tablename,policyname;

select
 (select count(*) from public.ks_music_catalog) as music_catalog,
 (select count(*) from public.ks_music_catalog where ready and download_allowed) as licensed_karaoke,
 (select count(*) from public.ks_music_chart_history) as chart_positions,
 (select count(*) from public.ks_tracks) as private_songs,
 (select count(*) from public.ks_admins) as administrators,
 (select count(*) from public.ks_family) as family_members,
 (select count(*) from storage.objects where bucket_id='ks-media') as private_media_objects;

-- Atenção: ks_admins e ks_family ficam vazias até você autorizar
-- uma conta recém-criada no Auth do novo projeto.
-- Para testar a Data API externa, usar APENAS a publishable key,
-- nunca service_role no frontend.
