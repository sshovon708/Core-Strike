-- Core: creates tournament catalog, roles, serial allocation, and tournament RPCs.
-- Requires core/202611180001_core_profile.sql; run before registration and role extensions.
--
-- For first-time setup only, grant the first admin by replacing the UUID below.
-- Founder accounts must be assigned separately by a developer using the Admin role script.
-- insert into public.user_roles (user_id, role)
-- values ('YOUR_SUPABASE_AUTH_USER_UUID', 'admin')
-- on conflict (user_id) do update set role = excluded.role;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('founder', 'admin', 'moderator')),
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;

drop policy if exists "Users can view their own role" on public.user_roles;
create policy "Users can view their own role"
on public.user_roles for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function private.can_manage_tournaments()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role in ('founder', 'admin', 'moderator')
  );
$$;

revoke all on function private.can_manage_tournaments() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.can_manage_tournaments() to authenticated;

create or replace function private.is_tournament_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role in ('founder', 'admin')
  );
$$;

revoke all on function private.is_tournament_admin() from public, anon;
grant execute on function private.is_tournament_admin() to authenticated;

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  category text not null
    check (category in ('Tier-1', 'Tier-2', 'Tier-3', 'Weekly Series', 'Monthly Series', 'Blast', 'Scrim')),
  serial_number integer check (serial_number > 0),
  banner_file text not null
    check (
      length(btrim(banner_file)) > 0
      and banner_file not in ('.', '..')
      and position('/' in banner_file) = 0
      and position(chr(92) in banner_file) = 0
    ),
  name text not null check (length(btrim(name)) > 0),
  entry_fee numeric(12, 2) not null check (entry_fee >= 0),
  prize_money numeric(12, 2) not null check (prize_money >= 0),
  team_slots integer not null check (team_slots > 0),
  registration_closes_at timestamptz not null,
  details text not null check (length(btrim(details)) > 0),
  rules text not null check (length(btrim(rules)) > 0),
  status text not null default 'draft'
    check (status in ('draft', 'open', 'full', 'closed', 'in_progress', 'completed', 'cancelled')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournaments_category_serial_unique unique (category, serial_number)
);

alter table public.tournaments
  add column if not exists created_by uuid references auth.users (id) on delete set null default auth.uid();

alter table public.tournaments
  add column if not exists status text not null default 'draft'
  check (status in ('draft', 'open', 'full', 'closed', 'in_progress', 'completed', 'cancelled'));
alter table public.tournaments
  add column if not exists archived_at timestamptz;

alter table public.tournaments
  alter column serial_number drop not null;

alter table public.tournaments
  drop constraint if exists tournaments_category_serial_unique;

create unique index if not exists tournaments_active_category_serial_unique
  on public.tournaments (category, serial_number)
  where status <> 'cancelled';

create index if not exists tournaments_category_idx
  on public.tournaments (category);

create table if not exists private.tournament_category_serial_counters (
  category text primary key,
  next_serial integer not null check (next_serial > 0),
  updated_at timestamptz not null default now()
);

alter table private.tournament_category_serial_counters enable row level security;

revoke all on table private.tournament_category_serial_counters from public, anon, authenticated;

insert into private.tournament_category_serial_counters as counters (
  category,
  next_serial
)
select category, max(serial_number) + 1
from public.tournaments
where status <> 'draft'
  and serial_number is not null
group by category
on conflict (category) do update
set next_serial = greatest(counters.next_serial, excluded.next_serial),
    updated_at = clock_timestamp();

alter table public.tournaments enable row level security;

drop policy if exists "Authenticated users can view tournaments" on public.tournaments;
create policy "Authenticated users can view tournaments"
on public.tournaments for select
to authenticated
using (
  status <> 'draft'
  or (select private.can_manage_tournaments())
);

drop policy if exists "Visitors can view published tournaments" on public.tournaments;
create policy "Visitors can view published tournaments"
on public.tournaments for select
to anon
using (status not in ('draft', 'cancelled'));

drop policy if exists "Admins and moderators can create tournaments" on public.tournaments;
drop policy if exists "Admins and moderators can update tournaments" on public.tournaments;
create policy "Admins and moderators can update tournaments"
on public.tournaments for update
to authenticated
using (
  (select private.can_manage_tournaments())
  and status <> 'cancelled'
)
with check (
  (select private.can_manage_tournaments())
  and (status <> 'cancelled' or (select private.is_tournament_admin()))
);

drop policy if exists "Admins can delete draft tournaments" on public.tournaments;
create policy "Admins can delete draft tournaments"
on public.tournaments for delete
to authenticated
using (
  (select private.is_tournament_admin())
  and status = 'draft'
);

revoke all on public.tournaments from anon, authenticated;
grant select on public.tournaments to anon, authenticated;

create or replace function private.guard_tournament_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required' using errcode = '42501';
  end if;

  if old.status = 'cancelled' then
    raise exception 'Cancelled tournaments cannot be edited';
  end if;

  if not (select private.is_tournament_admin())
    and new.status <> old.status
    and (
      old.status not in ('draft', 'open')
      or new.status not in ('draft', 'open')
    ) then
    raise exception 'Moderators can only switch between draft and open' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_tournament_update() from public, anon, authenticated;

drop trigger if exists tournaments_guard_update on public.tournaments;
drop trigger if exists tournaments_set_updated_at on public.tournaments;
update public.tournaments
set serial_number = null
where status = 'draft'
  and serial_number is not null;

create trigger tournaments_set_updated_at
before update on public.tournaments
for each row execute function private.set_updated_at();

create trigger tournaments_guard_update
before update on public.tournaments
for each row execute function private.guard_tournament_update();

create or replace function private.next_tournament_serial(p_category text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serial integer;
begin
  insert into private.tournament_category_serial_counters as counters (
    category,
    next_serial
  )
  values (p_category, 2)
  on conflict (category) do update
  set next_serial = counters.next_serial + 1,
      updated_at = clock_timestamp()
  returning next_serial - 1 into v_serial;

  return v_serial;
end;
$$;

revoke all on function private.next_tournament_serial(text) from public, anon, authenticated;

create or replace function public.create_tournament(
  p_category text,
  p_banner_file text,
  p_name text,
  p_entry_fee numeric,
  p_prize_money numeric,
  p_team_slots integer,
  p_registration_closes_at timestamptz,
  p_details text,
  p_rules text,
  p_status text
)
returns table (id uuid, serial_number integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serial integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required' using errcode = '42501';
  end if;
  if p_status not in ('draft', 'open') then
    raise exception 'Initial status must be draft or open';
  end if;

  if p_status = 'open' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_category, 0));
    v_serial := private.next_tournament_serial(p_category);
  end if;

  return query
  insert into public.tournaments as t (
    category,
    serial_number,
    banner_file,
    name,
    entry_fee,
    prize_money,
    team_slots,
    registration_closes_at,
    details,
    rules,
    status,
    created_by
  )
  values (
    p_category,
    v_serial,
    p_banner_file,
    p_name,
    p_entry_fee,
    p_prize_money,
    p_team_slots,
    p_registration_closes_at,
    p_details,
    p_rules,
    p_status,
    (select auth.uid())
  )
  returning t.id, t.serial_number;
end;
$$;

revoke all on function public.create_tournament(text, text, text, numeric, numeric, integer, timestamptz, text, text, text) from public, anon;
grant execute on function public.create_tournament(text, text, text, numeric, numeric, integer, timestamptz, text, text, text) to authenticated;

create or replace function public.update_tournament(
  p_id uuid,
  p_category text,
  p_banner_file text,
  p_name text,
  p_entry_fee numeric,
  p_prize_money numeric,
  p_team_slots integer,
  p_registration_closes_at timestamptz,
  p_details text,
  p_rules text,
  p_status text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_serial integer;
  v_status text;
  v_lock_category text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required' using errcode = '42501';
  end if;

  select * into v_tournament
  from public.tournaments
  where tournaments.id = p_id
  for update;

  if not found then
    raise exception 'Tournament not found or unavailable';
  end if;
  if v_tournament.status = 'cancelled' then
    raise exception 'Cancelled tournaments cannot be edited';
  end if;
  if p_status not in ('draft', 'open') then
    raise exception 'Editable status must be draft or open';
  end if;

  v_status := case
    when v_tournament.status in ('draft', 'open') then p_status
    else v_tournament.status
  end;

  if v_status <> 'draft'
    and (
      v_tournament.category <> p_category
      or v_tournament.serial_number is null
    ) then
    for v_lock_category in
      select distinct category_name
      from pg_catalog.unnest(array[v_tournament.category, p_category]) as categories(category_name)
      order by category_name
    loop
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_lock_category, 0));
    end loop;
    v_serial := private.next_tournament_serial(p_category);
  elsif v_status = 'draft' then
    v_serial := null;
  else
    v_serial := v_tournament.serial_number;
  end if;

  update public.tournaments
  set
    category = p_category,
    serial_number = v_serial,
    banner_file = p_banner_file,
    name = p_name,
    entry_fee = p_entry_fee,
    prize_money = p_prize_money,
    team_slots = p_team_slots,
    registration_closes_at = p_registration_closes_at,
    details = p_details,
    rules = p_rules,
    status = v_status
  where tournaments.id = p_id;

  return v_serial;
end;
$$;

revoke all on function public.update_tournament(uuid, text, text, text, numeric, numeric, integer, timestamptz, text, text, text) from public, anon;
grant execute on function public.update_tournament(uuid, text, text, text, numeric, numeric, integer, timestamptz, text, text, text) to authenticated;

create or replace function public.cancel_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_tournament public.tournaments%rowtype;
  v_registration record;
  v_balance numeric(12, 2);
begin
  if v_admin_id is null or not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to cancel tournaments' using errcode = '42501';
  end if;

  select * into v_tournament
  from public.tournaments
  where id = p_id
    and status in ('open', 'full', 'closed')
  for update;
  if not found then
    raise exception 'Only open, full, or closed tournaments can be cancelled';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament.category, 0)
  );

  update public.tournaments
  set status = 'cancelled'
  where id = p_id
    and status in ('open', 'full', 'closed');

  if not found then
    raise exception 'Only open, full, or closed tournaments can be cancelled';
  end if;

  for v_registration in
    select id, owner_id, entry_fee
    from public.tournament_registrations
    where tournament_id = p_id
      and entry_fee > 0
    order by owner_id, id
  loop
    if not exists (
      select 1
      from public.wallet_transactions
      where tournament_registration_id = v_registration.id
        and transaction_type = 'tournament_refund'
    ) then
      insert into public.wallets (user_id)
      values (v_registration.owner_id)
      on conflict (user_id) do nothing;

      select balance into v_balance
      from public.wallets
      where user_id = v_registration.owner_id
      for update;

      update public.wallets
      set balance = balance + v_registration.entry_fee,
          updated_at = clock_timestamp()
      where user_id = v_registration.owner_id
      returning balance into v_balance;

      insert into public.wallet_transactions (
        user_id,
        transaction_type,
        amount,
        balance_after,
        tournament_registration_id,
        created_by,
        description
      )
      values (
        v_registration.owner_id,
        'tournament_refund',
        v_registration.entry_fee,
        v_balance,
        v_registration.id,
        v_admin_id,
        'Tournament cancelled; entry fee refunded: ' || v_tournament.name
      );
    end if;
  end loop;
end;
$$;

revoke all on function public.cancel_tournament(uuid) from public, anon;
grant execute on function public.cancel_tournament(uuid) to authenticated;

create or replace function public.publish_draft_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_serial integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required to publish tournaments' using errcode = '42501';
  end if;

  select category into v_category
  from public.tournaments
  where id = p_id
    and status = 'draft'
  for update;
  if not found then
    raise exception 'Draft tournament not found or no longer a draft';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_category, 0)
  );
  v_serial := private.next_tournament_serial(v_category);

  update public.tournaments
  set status = 'open',
      serial_number = v_serial
  where id = p_id
    and status = 'draft';

  if not found then
    raise exception 'Draft tournament not found or no longer a draft';
  end if;
end;
$$;

revoke all on function public.publish_draft_tournament(uuid) from public, anon;
grant execute on function public.publish_draft_tournament(uuid) to authenticated;

create or replace function public.delete_draft_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to delete draft tournaments' using errcode = '42501';
  end if;

  select category into v_category
  from public.tournaments
  where id = p_id
    and status = 'draft'
  for update;
  if not found then
    raise exception 'Only draft tournaments can be permanently deleted';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_category, 0)
  );

  delete from public.tournaments
  where id = p_id
    and status = 'draft';

  if not found then
    raise exception 'Only draft tournaments can be permanently deleted';
  end if;
end;
$$;

revoke all on function public.delete_draft_tournament(uuid) from public, anon;
grant execute on function public.delete_draft_tournament(uuid) to authenticated;

drop function if exists public.delete_cancelled_tournament(uuid);

create or replace function public.archive_cancelled_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to archive cancelled tournaments' using errcode = '42501';
  end if;

  update public.tournaments
  set archived_at = clock_timestamp()
  where id = p_id
    and status = 'cancelled'
    and archived_at is null;

  if not found then
    raise exception 'Unarchived cancelled tournament not found';
  end if;
end;
$$;

revoke all on function public.archive_cancelled_tournament(uuid) from public, anon;
grant execute on function public.archive_cancelled_tournament(uuid) to authenticated;
