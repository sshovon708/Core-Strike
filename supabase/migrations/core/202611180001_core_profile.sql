-- Core: creates teams, player and manager profile tables and their access rules.
-- Run before profile completion, tournaments, and tournament registration.

create schema if not exists private;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  team_name text,
  team_tag text,
  logo_path text,
  social_link text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  slot smallint not null check (slot between 1 and 5),
  full_name text,
  game_uid text,
  in_game_name text,
  role text,
  whatsapp_number text,
  email text,
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint players_team_slot_unique unique (team_id, slot)
);

create table if not exists public.managers (
  team_id uuid primary key references public.teams (id) on delete cascade,
  full_name text,
  whatsapp_number text,
  phone_number text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists players_team_id_idx on public.players (team_id);

drop trigger if exists teams_set_updated_at on public.teams;
create trigger teams_set_updated_at
before update on public.teams
for each row execute function private.set_updated_at();

drop trigger if exists players_set_updated_at on public.players;
create trigger players_set_updated_at
before update on public.players
for each row execute function private.set_updated_at();

drop trigger if exists managers_set_updated_at on public.managers;
create trigger managers_set_updated_at
before update on public.managers
for each row execute function private.set_updated_at();

alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.managers enable row level security;

drop policy if exists "Users can view their own team" on public.teams;
create policy "Users can view their own team"
on public.teams for select
to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "Users can create their own team" on public.teams;
create policy "Users can create their own team"
on public.teams for insert
to authenticated
with check ((select auth.uid()) = owner_id);

drop policy if exists "Users can update their own team" on public.teams;
create policy "Users can update their own team"
on public.teams for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

drop policy if exists "Users can delete their own team" on public.teams;
create policy "Users can delete their own team"
on public.teams for delete
to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "Users can view their own players" on public.players;
create policy "Users can view their own players"
on public.players for select
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can create their own players" on public.players;
create policy "Users can create their own players"
on public.players for insert
to authenticated
with check (
  exists (
    select 1
    from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can update their own players" on public.players;
create policy "Users can update their own players"
on public.players for update
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own players" on public.players;
create policy "Users can delete their own players"
on public.players for delete
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can view their own manager" on public.managers;
create policy "Users can view their own manager"
on public.managers for select
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can create their own manager" on public.managers;
create policy "Users can create their own manager"
on public.managers for insert
to authenticated
with check (
  exists (
    select 1
    from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can update their own manager" on public.managers;
create policy "Users can update their own manager"
on public.managers for update
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own manager" on public.managers;
create policy "Users can delete their own manager"
on public.managers for delete
to authenticated
using (
  exists (
    select 1
    from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

grant select, insert, update, delete on public.teams, public.players, public.managers to authenticated;
revoke all on public.teams, public.players, public.managers from anon;
