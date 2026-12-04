-- COUTEAU ZIK — schéma de la base Supabase
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».

-- 1. Données personnelles de chaque utilisateur (biblio, parcours, réglages)
create table if not exists public.user_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;

drop policy if exists "lire mes données" on public.user_state;
drop policy if exists "créer mes données" on public.user_state;
drop policy if exists "modifier mes données" on public.user_state;
drop policy if exists "supprimer mes données" on public.user_state;
create policy "lire mes données"      on public.user_state for select using (auth.uid() = user_id);
create policy "créer mes données"     on public.user_state for insert with check (auth.uid() = user_id);
create policy "modifier mes données"  on public.user_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "supprimer mes données" on public.user_state for delete using (auth.uid() = user_id);

-- 2. Catalogue partagé des fiches générées (lisible par tous, écrit uniquement par la fonction serveur)
create table if not exists public.catalog_artists (
  key        text primary key,          -- nom en minuscules
  name       text not null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.catalog_artists enable row level security;
drop policy if exists "catalogue artistes lisible" on public.catalog_artists;
create policy "catalogue artistes lisible" on public.catalog_artists for select using (true);

create table if not exists public.catalog_albums (
  key        text primary key,          -- "artiste::album" en minuscules
  artist     text not null,
  title      text not null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.catalog_albums enable row level security;
drop policy if exists "catalogue albums lisible" on public.catalog_albums;
create policy "catalogue albums lisible" on public.catalog_albums for select using (true);

-- 3. Journal des générations (sert au quota quotidien ; aucun accès direct depuis le site)
create table if not exists public.gen_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null,
  target     text,
  created_at timestamptz not null default now()
);
alter table public.gen_log enable row level security;
create index if not exists gen_log_user_date on public.gen_log (user_id, created_at);

-- 4. Droits d'accès du site (les règles RLS ci-dessus restent appliquées)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_state to authenticated;
grant select on public.catalog_artists, public.catalog_albums to anon, authenticated;
