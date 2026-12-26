-- Admin: adds suspend/ban status, platform-access guards, and access policies.
-- Requires core 0001-0004, wallet/202611180007, and admin/202611180008.

create table if not exists public.user_account_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null check (status in ('active', 'suspended', 'banned')),
  suspended_before_ban boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.user_account_access enable row level security;
revoke all on public.user_account_access from anon, authenticated;
grant select on public.user_account_access to authenticated;
grant select, insert, update, delete on public.user_account_access to service_role;

drop policy if exists "Users can view their own account access status"
  on public.user_account_access;
create policy "Users can view their own account access status"
on public.user_account_access for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function private.is_platform_access_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_account_access
    where user_id = (select auth.uid())
      and status in ('suspended', 'banned')
  );
$$;

revoke all on function private.is_platform_access_blocked() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_platform_access_blocked() to authenticated;

create or replace function private.reject_blocked_account_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and (select private.is_platform_access_blocked()) then
    raise exception 'This account cannot use platform services'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.reject_blocked_account_write() from public, anon, authenticated;

drop trigger if exists teams_guard_platform_access on public.teams;
create trigger teams_guard_platform_access
before insert or update or delete on public.teams
for each row execute function private.reject_blocked_account_write();

drop trigger if exists players_guard_platform_access on public.players;
create trigger players_guard_platform_access
before insert or update or delete on public.players
for each row execute function private.reject_blocked_account_write();

drop trigger if exists managers_guard_platform_access on public.managers;
create trigger managers_guard_platform_access
before insert or update or delete on public.managers
for each row execute function private.reject_blocked_account_write();

drop trigger if exists tournaments_guard_platform_access on public.tournaments;
create trigger tournaments_guard_platform_access
before insert or update or delete on public.tournaments
for each row execute function private.reject_blocked_account_write();

drop trigger if exists tournament_registrations_guard_platform_access
  on public.tournament_registrations;
create trigger tournament_registrations_guard_platform_access
before insert or update or delete on public.tournament_registrations
for each row execute function private.reject_blocked_account_write();

drop trigger if exists wallets_guard_platform_access on public.wallets;
create trigger wallets_guard_platform_access
before insert or update or delete on public.wallets
for each row execute function private.reject_blocked_account_write();

drop trigger if exists wallet_requests_guard_platform_access on public.wallet_requests;
create trigger wallet_requests_guard_platform_access
before insert or update or delete on public.wallet_requests
for each row execute function private.reject_blocked_account_write();

drop trigger if exists wallet_transactions_guard_platform_access on public.wallet_transactions;
create trigger wallet_transactions_guard_platform_access
before insert or update or delete on public.wallet_transactions
for each row execute function private.reject_blocked_account_write();

create or replace function private.can_manage_tournaments()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not (select private.is_platform_access_blocked())
    and exists (
      select 1
      from public.user_roles
      where user_id = (select auth.uid())
        and role in ('founder', 'admin', 'moderator')
    );
$$;

create or replace function private.is_tournament_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not (select private.is_platform_access_blocked())
    and exists (
      select 1
      from public.user_roles
      where user_id = (select auth.uid())
        and role in ('founder', 'admin')
    );
$$;

create or replace function private.is_wallet_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not (select private.is_platform_access_blocked())
    and exists (
      select 1
      from public.user_roles
      where user_id = (select auth.uid())
        and role in ('founder', 'admin')
    );
$$;

create or replace function private.can_manage_contact_messages()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not (select private.is_platform_access_blocked())
    and exists (
      select 1
      from public.user_roles
      where user_id = (select auth.uid())
        and role = 'founder'
    );
$$;

revoke all on function private.can_manage_tournaments() from public, anon;
revoke all on function private.is_tournament_admin() from public, anon;
revoke all on function private.is_wallet_admin() from public, anon;
revoke all on function private.can_manage_contact_messages() from public, anon;
grant execute on function private.can_manage_tournaments() to authenticated;
grant execute on function private.is_tournament_admin() to authenticated;
grant execute on function private.is_wallet_admin() to authenticated;
grant execute on function private.can_manage_contact_messages() to authenticated;

drop policy if exists "Users can view their own team" on public.teams;
create policy "Users can view their own team"
on public.teams for select
to authenticated
using ((select auth.uid()) = owner_id and not (select private.is_platform_access_blocked()));

drop policy if exists "Users can create their own team" on public.teams;
create policy "Users can create their own team"
on public.teams for insert
to authenticated
with check ((select auth.uid()) = owner_id and not (select private.is_platform_access_blocked()));

drop policy if exists "Users can update their own team" on public.teams;
create policy "Users can update their own team"
on public.teams for update
to authenticated
using ((select auth.uid()) = owner_id and not (select private.is_platform_access_blocked()))
with check ((select auth.uid()) = owner_id and not (select private.is_platform_access_blocked()));

drop policy if exists "Users can delete their own team" on public.teams;
create policy "Users can delete their own team"
on public.teams for delete
to authenticated
using ((select auth.uid()) = owner_id and not (select private.is_platform_access_blocked()));

drop policy if exists "Users can view their own players" on public.players;
create policy "Users can view their own players"
on public.players for select
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can create their own players" on public.players;
create policy "Users can create their own players"
on public.players for insert
to authenticated
with check (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can update their own players" on public.players;
create policy "Users can update their own players"
on public.players for update
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
)
with check (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own players" on public.players;
create policy "Users can delete their own players"
on public.players for delete
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = players.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can view their own manager" on public.managers;
create policy "Users can view their own manager"
on public.managers for select
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can create their own manager" on public.managers;
create policy "Users can create their own manager"
on public.managers for insert
to authenticated
with check (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can update their own manager" on public.managers;
create policy "Users can update their own manager"
on public.managers for update
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
)
with check (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Users can delete their own manager" on public.managers;
create policy "Users can delete their own manager"
on public.managers for delete
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and exists (
    select 1 from public.teams
    where teams.id = managers.team_id
      and teams.owner_id = (select auth.uid())
  )
);

drop policy if exists "Authenticated users can view tournaments" on public.tournaments;
create policy "Authenticated users can view tournaments"
on public.tournaments for select
to authenticated
using (
  not (select private.is_platform_access_blocked())
  and (status <> 'draft' or (select private.can_manage_tournaments()))
);

drop policy if exists "Visitors can view published tournaments" on public.tournaments;
create policy "Visitors can view published tournaments"
on public.tournaments for select
to anon
using (status not in ('draft', 'cancelled'));

grant select on public.tournaments to anon, authenticated;

drop policy if exists "Users can view their own wallet" on public.wallets;
create policy "Users can view their own wallet"
on public.wallets for select
to authenticated
using (
  user_id = (select auth.uid())
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can view their own tournament registrations"
  on public.tournament_registrations;
create policy "Users can view their own tournament registrations"
on public.tournament_registrations for select
to authenticated
using (
  owner_id = (select auth.uid())
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can view their own wallet transactions"
  on public.wallet_transactions;
create policy "Users can view their own wallet transactions"
on public.wallet_transactions for select
to authenticated
using (
  user_id = (select auth.uid())
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users and admins can view wallet requests" on public.wallet_requests;
create policy "Users and admins can view wallet requests"
on public.wallet_requests for select
to authenticated
using (
  (
    user_id = (select auth.uid())
    and not (select private.is_platform_access_blocked())
  )
  or (select private.is_wallet_admin())
);

drop policy if exists "Users can view their own profile images" on storage.objects;
create policy "Users can view their own profile images"
on storage.objects for select
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can upload their own profile images" on storage.objects;
create policy "Users can upload their own profile images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can update their own profile images" on storage.objects;
create policy "Users can update their own profile images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
)
with check (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can delete their own profile images" on storage.objects;
create policy "Users can delete their own profile images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users can upload their own wallet receipts" on storage.objects;
create policy "Users can upload their own wallet receipts"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'wallet-receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] = 'wallet'
  and not (select private.is_platform_access_blocked())
);

drop policy if exists "Users and admins can view wallet receipts" on storage.objects;
create policy "Users and admins can view wallet receipts"
on storage.objects for select
to authenticated
using (
  bucket_id = 'wallet-receipts'
  and (
    (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and not (select private.is_platform_access_blocked())
    )
    or (select private.is_wallet_admin())
  )
);

drop policy if exists "Users can delete their own wallet receipts" on storage.objects;
create policy "Users can delete their own wallet receipts"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'wallet-receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not (select private.is_platform_access_blocked())
);
