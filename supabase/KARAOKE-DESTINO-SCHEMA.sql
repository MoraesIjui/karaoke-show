-- Karaoke Show — banco dedicado (sem afetar o projeto anuncios-ml).
-- Preparado para o projeto Supabase: zpoxuqjmjgxlxvwdzwps
-- Execução: SOMENTE no SQL Editor desse novo projeto, após confirmar o ID.
-- Não transfere usuários Auth nem dados privados automaticamente.
-- Ao terminar, executar supabase/VERIFICAR-DESTINO.sql.
begin;

create table if not exists public.ks_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.ks_family (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.ks_tracks (
  id uuid primary key default gen_random_uuid(),
  title varchar(100) not null,
  artist varchar(100) not null,
  genre varchar(60) not null default 'Outros',
  duration double precision not null check(duration>0 and duration<=1800),
  storage_path text not null unique
    check(storage_path ~ '^[a-f0-9-]+[.](mp3|ogg|wav|m4a|mp4|mid|midi|kar),
  lyrics_lrc text not null default '' check(octet_length(lyrics_lrc)<=256000),
  notes_map jsonb not null default '[]'::jsonb
    check(jsonb_typeof(notes_map)='array'),
  status text not null default 'published' check(status in ('published','unlisted')),
  publisher_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.ks_music_catalog (
  source_key text primary key check(char_length(source_key) between 3 and 500),
  source text not null check(source in ('ultrastar','jamendo','apple-charts','itunes-search')),
  kind text not null check(kind in ('karaoke','reference')),
  title text not null check(char_length(title) between 1 and 160),
  artist text not null check(char_length(artist) between 1 and 160),
  genre text not null default 'Não informado',
  rhythm text not null default 'other',
  country text not null default 'unknown',
  market_country text not null default 'unknown',
  language text not null default 'unknown',
  release_date date,
  origin_url text not null default '',
  license_label text not null default 'Licença não verificada',
  license_url text not null default '',
  ready boolean not null default false,
  download_allowed boolean not null default false,
  source_download_allowed boolean not null default false,
  folder text,
  audio_file text,
  audio_bytes bigint not null default 0 check(audio_bytes>=0),
  chart_rank integer check(chart_rank between 1 and 1000),
  peak_rank integer check(peak_rank between 1 and 1000),
  days_charted integer not null default 0 check(days_charted>=0),
  year_points integer not null default 0 check(year_points>=0),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ks_catalog_rights check (
    not download_allowed or (ready and kind='karaoke' and source='ultrastar')
  )
);
create index if not exists ks_music_catalog_market_rank_idx
  on public.ks_music_catalog(market_country,chart_rank) where chart_rank is not null;
create index if not exists ks_music_catalog_recent_idx
  on public.ks_music_catalog(release_date desc nulls last);
create index if not exists ks_music_catalog_ready_idx
  on public.ks_music_catalog(ready,source);
create index if not exists ks_music_catalog_artist_idx
  on public.ks_music_catalog(lower(artist));
create index if not exists ks_music_catalog_title_idx
  on public.ks_music_catalog(lower(title));

create table if not exists public.ks_music_chart_history (
  source_key text not null references public.ks_music_catalog(source_key)
    on delete cascade,
  market_country text not null check(market_country ~ '^[A-Z]{2}$'),
  observed_on date not null,
  provider text not null default 'apple-charts'
    check(provider in ('apple-charts')),
  chart_rank integer not null check(chart_rank between 1 and 1000),
  created_at timestamptz not null default now(),
  primary key(source_key,market_country,observed_on,provider)
);
create index if not exists ks_music_chart_history_market_date_idx
  on public.ks_music_chart_history(market_country,observed_on desc,chart_rank);

create table if not exists public.ks_music_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  source_key text not null references public.ks_music_catalog(source_key)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,source_key)
);
create index if not exists ks_music_favorites_user_idx
  on public.ks_music_favorites(user_id,created_at desc);

create table if not exists public.ks_music_sync_runs (
  id bigint generated always as identity primary key,
  source text not null check(source in
    ('ultrastar','jamendo','apple-charts','itunes-search','all')),
  run_at timestamptz not null default now(),
  status text not null check(status in ('ok','partial','failed')),
  processed integer not null default 0 check(processed>=0),
  detail text not null default ''
);

-- Mesmo que o projeto tenha a opção de GRANT automático habilitada,
-- limitar explicitamente as permissões de cada tabela.
alter table public.ks_admins enable row level security;
alter table public.ks_family enable row level security;
alter table public.ks_tracks enable row level security;
alter table public.ks_music_catalog enable row level security;
alter table public.ks_music_chart_history enable row level security;
alter table public.ks_music_favorites enable row level security;
alter table public.ks_music_sync_runs enable row level security;

revoke all on public.ks_admins,public.ks_family,public.ks_tracks,
  public.ks_music_catalog,public.ks_music_chart_history,
  public.ks_music_favorites,public.ks_music_sync_runs from anon,authenticated;
grant select on public.ks_admins,public.ks_family to authenticated;
grant select,insert,delete on public.ks_tracks to authenticated;
grant select on public.ks_music_catalog,public.ks_music_chart_history
  to anon,authenticated;
grant select,insert,delete on public.ks_music_favorites to authenticated;
grant all on public.ks_admins,public.ks_family,public.ks_tracks,
  public.ks_music_catalog,public.ks_music_chart_history,
  public.ks_music_favorites,public.ks_music_sync_runs to service_role;
grant usage,select on sequence public.ks_music_sync_runs_id_seq to service_role;

drop policy if exists ks_v2_admin_self on public.ks_admins;
create policy ks_v2_admin_self on public.ks_admins
  for select to authenticated
  using(user_id=(select auth.uid()));
drop policy if exists ks_v2_family_self on public.ks_family;
create policy ks_v2_family_self on public.ks_family
  for select to authenticated
  using(user_id=(select auth.uid()));

-- A biblioteca privada não é pública: apenas membros ou admins.
drop policy if exists ks_v2_tracks_read on public.ks_tracks;
create policy ks_v2_tracks_read on public.ks_tracks
  for select to authenticated
  using(
    (status='published' and (
      exists(select 1 from public.ks_family f where f.user_id=(select auth.uid()))
      or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
    ))
    or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_tracks_insert on public.ks_tracks;
create policy ks_v2_tracks_insert on public.ks_tracks
  for insert to authenticated
  with check(
    publisher_id=(select auth.uid()) and
    exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_tracks_delete on public.ks_tracks;
create policy ks_v2_tracks_delete on public.ks_tracks
  for delete to authenticated
  using(exists(
    select 1 from public.ks_admins a where a.user_id=(select auth.uid())
  ));

drop policy if exists ks_v2_catalog_read on public.ks_music_catalog;
create policy ks_v2_catalog_read on public.ks_music_catalog
  for select to anon,authenticated using(true);
drop policy if exists ks_v2_charts_read on public.ks_music_chart_history;
create policy ks_v2_charts_read on public.ks_music_chart_history
  for select to anon,authenticated using(true);

drop policy if exists ks_v2_favorites_read on public.ks_music_favorites;
create policy ks_v2_favorites_read on public.ks_music_favorites
  for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists ks_v2_favorites_insert on public.ks_music_favorites;
create policy ks_v2_favorites_insert on public.ks_music_favorites
  for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists ks_v2_favorites_delete on public.ks_music_favorites;
create policy ks_v2_favorites_delete on public.ks_music_favorites
  for delete to authenticated using(user_id=(select auth.uid()));

-- Bucket exclusivamente familiar: o código do aplicativo solicita URLs assinadas.
insert into storage.buckets(id,name,public,file_size_limit)
  values('ks-media','ks-media',false,26214400)
  on conflict(id) do update set public=false,file_size_limit=26214400;

drop policy if exists ks_v2_storage_family_read on storage.objects;
create policy ks_v2_storage_family_read on storage.objects
  for select to authenticated
  using(bucket_id='ks-media' and (
    exists(select 1 from public.ks_family f where f.user_id=(select auth.uid()))
    or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  ));
drop policy if exists ks_v2_storage_admin_insert on storage.objects;
create policy ks_v2_storage_admin_insert on storage.objects
  for insert to authenticated
  with check(bucket_id='ks-media'
    and storage.extension(name) in ('mp3','ogg','wav','m4a','mp4','mid','midi','kar')
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_storage_admin_update on storage.objects;
create policy ks_v2_storage_admin_update on storage.objects
  for update to authenticated
  using(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  )
  with check(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_storage_admin_delete on storage.objects;
create policy ks_v2_storage_admin_delete on storage.objects
  for delete to authenticated
  using(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );

commit;

-- Usuários antigos NÃO foram copiados.
-- Depois de criar/confirmar uma conta Auth no novo projeto, atribuir
-- o papel de administrador pelo SQL Editor, nunca pela Data API pública:
-- insert into public.ks_admins(user_id)
--   select id from auth.users where lower(email)=lower('SEU_EMAIL')
--   on conflict do nothing;
-- insert into public.ks_family(user_id)
--   select id from auth.users where lower(email)=lower('SEU_EMAIL')
--   on conflict do nothing;
),
  lyrics_lrc text not null default '' check(octet_length(lyrics_lrc)<=256000),
  notes_map jsonb not null default '[]'::jsonb
    check(jsonb_typeof(notes_map)='array'),
  status text not null default 'published' check(status in ('published','unlisted')),
  publisher_id uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.ks_music_catalog (
  source_key text primary key check(char_length(source_key) between 3 and 500),
  source text not null check(source in ('ultrastar','jamendo','apple-charts','itunes-search')),
  kind text not null check(kind in ('karaoke','reference')),
  title text not null check(char_length(title) between 1 and 160),
  artist text not null check(char_length(artist) between 1 and 160),
  genre text not null default 'Não informado',
  rhythm text not null default 'other',
  country text not null default 'unknown',
  market_country text not null default 'unknown',
  language text not null default 'unknown',
  release_date date,
  origin_url text not null default '',
  license_label text not null default 'Licença não verificada',
  license_url text not null default '',
  ready boolean not null default false,
  download_allowed boolean not null default false,
  source_download_allowed boolean not null default false,
  folder text,
  audio_file text,
  audio_bytes bigint not null default 0 check(audio_bytes>=0),
  chart_rank integer check(chart_rank between 1 and 1000),
  peak_rank integer check(peak_rank between 1 and 1000),
  days_charted integer not null default 0 check(days_charted>=0),
  year_points integer not null default 0 check(year_points>=0),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ks_catalog_rights check (
    not download_allowed or (ready and kind='karaoke' and source='ultrastar')
  )
);
create index if not exists ks_music_catalog_market_rank_idx
  on public.ks_music_catalog(market_country,chart_rank) where chart_rank is not null;
create index if not exists ks_music_catalog_recent_idx
  on public.ks_music_catalog(release_date desc nulls last);
create index if not exists ks_music_catalog_ready_idx
  on public.ks_music_catalog(ready,source);
create index if not exists ks_music_catalog_artist_idx
  on public.ks_music_catalog(lower(artist));
create index if not exists ks_music_catalog_title_idx
  on public.ks_music_catalog(lower(title));

create table if not exists public.ks_music_chart_history (
  source_key text not null references public.ks_music_catalog(source_key)
    on delete cascade,
  market_country text not null check(market_country ~ '^[A-Z]{2}$'),
  observed_on date not null,
  provider text not null default 'apple-charts'
    check(provider in ('apple-charts')),
  chart_rank integer not null check(chart_rank between 1 and 1000),
  created_at timestamptz not null default now(),
  primary key(source_key,market_country,observed_on,provider)
);
create index if not exists ks_music_chart_history_market_date_idx
  on public.ks_music_chart_history(market_country,observed_on desc,chart_rank);

create table if not exists public.ks_music_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  source_key text not null references public.ks_music_catalog(source_key)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,source_key)
);
create index if not exists ks_music_favorites_user_idx
  on public.ks_music_favorites(user_id,created_at desc);

create table if not exists public.ks_music_sync_runs (
  id bigint generated always as identity primary key,
  source text not null check(source in
    ('ultrastar','jamendo','apple-charts','itunes-search','all')),
  run_at timestamptz not null default now(),
  status text not null check(status in ('ok','partial','failed')),
  processed integer not null default 0 check(processed>=0),
  detail text not null default ''
);

-- Mesmo que o projeto tenha a opção de GRANT automático habilitada,
-- limitar explicitamente as permissões de cada tabela.
alter table public.ks_admins enable row level security;
alter table public.ks_family enable row level security;
alter table public.ks_tracks enable row level security;
alter table public.ks_music_catalog enable row level security;
alter table public.ks_music_chart_history enable row level security;
alter table public.ks_music_favorites enable row level security;
alter table public.ks_music_sync_runs enable row level security;

revoke all on public.ks_admins,public.ks_family,public.ks_tracks,
  public.ks_music_catalog,public.ks_music_chart_history,
  public.ks_music_favorites,public.ks_music_sync_runs from anon,authenticated;
grant select on public.ks_admins,public.ks_family to authenticated;
grant select,insert,delete on public.ks_tracks to authenticated;
grant select on public.ks_music_catalog,public.ks_music_chart_history
  to anon,authenticated;
grant select,insert,delete on public.ks_music_favorites to authenticated;
grant all on public.ks_admins,public.ks_family,public.ks_tracks,
  public.ks_music_catalog,public.ks_music_chart_history,
  public.ks_music_favorites,public.ks_music_sync_runs to service_role;
grant usage,select on sequence public.ks_music_sync_runs_id_seq to service_role;

drop policy if exists ks_v2_admin_self on public.ks_admins;
create policy ks_v2_admin_self on public.ks_admins
  for select to authenticated
  using(user_id=(select auth.uid()));
drop policy if exists ks_v2_family_self on public.ks_family;
create policy ks_v2_family_self on public.ks_family
  for select to authenticated
  using(user_id=(select auth.uid()));

-- A biblioteca privada não é pública: apenas membros ou admins.
drop policy if exists ks_v2_tracks_read on public.ks_tracks;
create policy ks_v2_tracks_read on public.ks_tracks
  for select to authenticated
  using(
    (status='published' and (
      exists(select 1 from public.ks_family f where f.user_id=(select auth.uid()))
      or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
    ))
    or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_tracks_insert on public.ks_tracks;
create policy ks_v2_tracks_insert on public.ks_tracks
  for insert to authenticated
  with check(
    publisher_id=(select auth.uid()) and
    exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_tracks_delete on public.ks_tracks;
create policy ks_v2_tracks_delete on public.ks_tracks
  for delete to authenticated
  using(exists(
    select 1 from public.ks_admins a where a.user_id=(select auth.uid())
  ));

drop policy if exists ks_v2_catalog_read on public.ks_music_catalog;
create policy ks_v2_catalog_read on public.ks_music_catalog
  for select to anon,authenticated using(true);
drop policy if exists ks_v2_charts_read on public.ks_music_chart_history;
create policy ks_v2_charts_read on public.ks_music_chart_history
  for select to anon,authenticated using(true);

drop policy if exists ks_v2_favorites_read on public.ks_music_favorites;
create policy ks_v2_favorites_read on public.ks_music_favorites
  for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists ks_v2_favorites_insert on public.ks_music_favorites;
create policy ks_v2_favorites_insert on public.ks_music_favorites
  for insert to authenticated with check(user_id=(select auth.uid()));
drop policy if exists ks_v2_favorites_delete on public.ks_music_favorites;
create policy ks_v2_favorites_delete on public.ks_music_favorites
  for delete to authenticated using(user_id=(select auth.uid()));

-- Bucket exclusivamente familiar: o código do aplicativo solicita URLs assinadas.
insert into storage.buckets(id,name,public,file_size_limit)
  values('ks-media','ks-media',false,26214400)
  on conflict(id) do update set public=false,file_size_limit=26214400;

drop policy if exists ks_v2_storage_family_read on storage.objects;
create policy ks_v2_storage_family_read on storage.objects
  for select to authenticated
  using(bucket_id='ks-media' and (
    exists(select 1 from public.ks_family f where f.user_id=(select auth.uid()))
    or exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  ));
drop policy if exists ks_v2_storage_admin_insert on storage.objects;
create policy ks_v2_storage_admin_insert on storage.objects
  for insert to authenticated
  with check(bucket_id='ks-media'
    and storage.extension(name) in ('mp3','ogg','wav','m4a','mp4')
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_storage_admin_update on storage.objects;
create policy ks_v2_storage_admin_update on storage.objects
  for update to authenticated
  using(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  )
  with check(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );
drop policy if exists ks_v2_storage_admin_delete on storage.objects;
create policy ks_v2_storage_admin_delete on storage.objects
  for delete to authenticated
  using(bucket_id='ks-media'
    and exists(select 1 from public.ks_admins a where a.user_id=(select auth.uid()))
  );

commit;

-- Usuários antigos NÃO foram copiados.
-- Depois de criar/confirmar uma conta Auth no novo projeto, atribuir
-- o papel de administrador pelo SQL Editor, nunca pela Data API pública:
-- insert into public.ks_admins(user_id)
--   select id from auth.users where lower(email)=lower('SEU_EMAIL')
--   on conflict do nothing;
-- insert into public.ks_family(user_id)
--   select id from auth.users where lower(email)=lower('SEU_EMAIL')
--   on conflict do nothing;
