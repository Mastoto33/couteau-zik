-- COUTEAU ZIK — comptes pro et « Sorties & événements »
-- À coller dans Supabase › SQL Editor › New query, puis « Run » (après schema.sql).
-- Le script peut être relancé sans risque.
--
-- Compte public = tout compte. Compte pro = compte qui a une page de lieu (salle, bar,
-- festival, association, organisateur) validée par un administrateur.
-- Seuls les comptes pro validés publient des concerts ; tout le monde peut les lire.

-- 1. Administrateurs (validation des demandes pro, signalements)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
drop policy if exists "je vois si je suis admin" on public.admins;
create policy "je vois si je suis admin" on public.admins for select using (auth.uid() = user_id);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. Pages des lieux et organisateurs (une par compte pro)
create table if not exists public.venues (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null default 'salle' check (kind in ('salle','bar','festival','asso','orga')),
  name       text not null check (char_length(name) between 2 and 120),
  city       text not null check (char_length(city) between 1 and 80),
  address    text check (char_length(address) <= 200),
  lat        double precision check (lat between -90 and 90),
  lng        double precision check (lng between -180 and 180),
  styles     text[] not null default '{}',
  capacity   int check (capacity between 0 and 200000),
  website    text check (website is null or website ~ '^https://'),
  contact    text check (char_length(contact) <= 160),
  about      text check (char_length(about) <= 2000),
  status     text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.venues enable row level security;

-- Un compte non admin ne peut ni se valider lui-même, ni changer de propriétaire.
-- Une page refusée puis corrigée repasse « en attente ».
create or replace function public.venues_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.owner := auth.uid();
    new.status := 'pending';
  else
    new.owner := old.owner;
    new.status := case when old.status = 'approved' then 'approved' else 'pending' end;
  end if;
  return new;
end $$;
drop trigger if exists venues_guard on public.venues;
create trigger venues_guard before insert or update on public.venues
  for each row execute function public.venues_guard();

drop policy if exists "lieux lisibles" on public.venues;
drop policy if exists "créer ma page pro" on public.venues;
drop policy if exists "modifier ma page pro" on public.venues;
drop policy if exists "supprimer ma page pro" on public.venues;
create policy "lieux lisibles" on public.venues for select
  using (status = 'approved' or owner = auth.uid() or public.is_admin());
create policy "créer ma page pro" on public.venues for insert
  with check (owner = auth.uid());
create policy "modifier ma page pro" on public.venues for update
  using (owner = auth.uid() or public.is_admin())
  with check (owner = auth.uid() or public.is_admin());
create policy "supprimer ma page pro" on public.venues for delete
  using (owner = auth.uid() or public.is_admin());

-- 3. Concerts et événements, publiés par les comptes pro validés
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  venue_id   uuid not null references public.venues(id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 140),
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  bands      text[] not null default '{}',
  styles     text[] not null default '{}',
  price      numeric(7,2) check (price >= 0),
  ticket_url text check (ticket_url is null or ticket_url ~ '^https://'),
  poster_url text check (poster_url is null or poster_url ~ '^https://'),
  about      text check (char_length(about) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_starts on public.events (starts_at);
create index if not exists events_venue on public.events (venue_id);
alter table public.events enable row level security;

create or replace function public.can_publish(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.venues where id = v and owner = auth.uid() and status = 'approved');
$$;

drop policy if exists "concerts lisibles" on public.events;
drop policy if exists "publier un concert" on public.events;
drop policy if exists "modifier mes concerts" on public.events;
drop policy if exists "supprimer mes concerts" on public.events;
create policy "concerts lisibles" on public.events for select
  using (exists (select 1 from public.venues v where v.id = venue_id
                 and (v.status = 'approved' or v.owner = auth.uid() or public.is_admin())));
create policy "publier un concert" on public.events for insert with check (public.can_publish(venue_id));
create policy "modifier mes concerts" on public.events for update
  using (public.can_publish(venue_id)) with check (public.can_publish(venue_id));
create policy "supprimer mes concerts" on public.events for delete using (public.can_publish(venue_id));

-- 4. Signalements (lieux et concerts), lus uniquement par les admins
create table if not exists public.reports (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_kind text not null check (target_kind in ('venue','event')),
  target_id   uuid not null,
  reason      text not null check (char_length(reason) between 2 and 500),
  created_at  timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists "signaler" on public.reports;
drop policy if exists "admin lit les signalements" on public.reports;
drop policy if exists "admin traite les signalements" on public.reports;
create policy "signaler" on public.reports for insert with check (user_id = auth.uid());
create policy "admin lit les signalements" on public.reports for select using (public.is_admin());
create policy "admin traite les signalements" on public.reports for delete using (public.is_admin());

-- 5. Droits d'accès du site (les règles RLS ci-dessus restent appliquées)
grant select on public.venues, public.events to anon, authenticated;
grant insert, update, delete on public.venues, public.events to authenticated;
grant select on public.admins to authenticated;
grant select, insert, delete on public.reports to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- 6. Devenir administrateur : remplace l'adresse ci-dessous par la tienne, puis lance
--    seulement cette ligne (après avoir créé ton compte sur le site).
-- insert into public.admins (user_id) select id from auth.users where email = 'ton@email.fr' on conflict do nothing;
