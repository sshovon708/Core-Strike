-- Core: creates tournament registration and the base customer wallet ledger.
-- Requires core migrations 202611180001 through 202611180003.

create table if not exists public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance numeric(12, 2) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete restrict,
  team_id uuid not null references public.teams (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  team_snapshot jsonb not null,
  entry_fee numeric(12, 2) not null check (entry_fee >= 0),
  rules_accepted_at timestamptz not null,
  terms_accepted_at timestamptz not null,
  status text not null default 'joined' check (status = 'joined'),
  created_at timestamptz not null default now(),
  constraint tournament_registrations_tournament_team_unique unique (tournament_id, team_id),
  constraint tournament_registrations_tournament_owner_unique unique (tournament_id, owner_id)
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  transaction_type text not null check (transaction_type in ('admin_credit', 'tournament_entry_fee', 'tournament_refund')),
  amount numeric(12, 2) not null check (amount > 0),
  balance_after numeric(12, 2) not null check (balance_after >= 0),
  tournament_registration_id uuid references public.tournament_registrations (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  description text not null,
  created_at timestamptz not null default now(),
  constraint wallet_transactions_registration_type_check check (
    (
      transaction_type in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is not null
    )
    or (
      transaction_type not in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is null
    )
  )
);

create index if not exists tournament_registrations_owner_created_idx
  on public.tournament_registrations (owner_id, created_at desc);
create index if not exists tournament_registrations_tournament_created_idx
  on public.tournament_registrations (tournament_id, created_at);
create index if not exists wallet_transactions_user_created_idx
  on public.wallet_transactions (user_id, created_at desc);
create unique index if not exists wallet_transactions_registration_type_unique_idx
  on public.wallet_transactions (tournament_registration_id, transaction_type)
  where tournament_registration_id is not null;

alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_registration_unique;
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_transaction_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_transaction_type_check
  check (transaction_type in ('admin_credit', 'tournament_entry_fee', 'tournament_refund'));
alter table public.wallet_transactions
  drop constraint if exists wallet_transactions_registration_type_check;
alter table public.wallet_transactions
  add constraint wallet_transactions_registration_type_check check (
    (
      transaction_type in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is not null
    )
    or (
      transaction_type not in ('tournament_entry_fee', 'tournament_refund')
      and tournament_registration_id is null
    )
  );

alter table public.wallets enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.wallet_transactions enable row level security;

drop policy if exists "Users can view their own wallet" on public.wallets;
create policy "Users can view their own wallet"
on public.wallets for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users can view their own tournament registrations" on public.tournament_registrations;
create policy "Users can view their own tournament registrations"
on public.tournament_registrations for select
to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists "Users can view their own wallet transactions" on public.wallet_transactions;
create policy "Users can view their own wallet transactions"
on public.wallet_transactions for select
to authenticated
using (user_id = (select auth.uid()));

revoke all on public.wallets, public.tournament_registrations, public.wallet_transactions
  from anon, authenticated;
grant select on public.wallets, public.tournament_registrations, public.wallet_transactions
  to authenticated;

create or replace function private.guard_tournament_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'open' and new.status = 'full'
    and (
      select count(*)
      from public.tournament_registrations
      where tournament_id = old.id
    ) >= old.team_slots then
    return new;
  end if;

  if old.status = 'open'
    and new.status = 'closed'
    and old.registration_closes_at <= clock_timestamp() then
    return new;
  end if;

  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin or Moderator role required' using errcode = '42501';
  end if;

  if old.status = 'cancelled'
    and new.status = 'cancelled'
    and old.archived_at is null
    and new.archived_at is not null
    and (select private.is_tournament_admin())
    and (pg_catalog.to_jsonb(new) - 'archived_at') = (pg_catalog.to_jsonb(old) - 'archived_at') then
    return new;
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

create or replace function public.join_tournament(
  p_tournament_id uuid,
  p_team_snapshot jsonb,
  p_expected_entry_fee numeric,
  p_expected_rules text,
  p_rules_agreed boolean,
  p_terms_agreed boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_team_id uuid;
  v_tournament public.tournaments%rowtype;
  v_registration_id uuid;
  v_balance numeric(12, 2) := 0;
  v_registered_count integer;
  v_snapshot_player jsonb;
  v_snapshot_slot integer;
  v_seen_slots boolean[] := array[false, false, false, false, false];
  v_now timestamptz;
begin
  if v_owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_rules_agreed is distinct from true or p_terms_agreed is distinct from true then
    raise exception 'You must agree to the tournament rules and Terms & Conditions';
  end if;

  select id into v_team_id
  from public.teams
  where owner_id = v_owner_id
    and nullif(btrim(team_name), '') is not null
    and nullif(btrim(team_tag), '') is not null
    and nullif(btrim(logo_path), '') is not null
    and nullif(btrim(social_link), '') is not null;

  if v_team_id is null or exists (
    select required_slots.slot
    from (values (1), (2), (3), (4)) as required_slots(slot)
    where not exists (
      select 1
      from public.players p
      where p.team_id = v_team_id
        and p.slot = required_slots.slot
        and nullif(btrim(p.full_name), '') is not null
        and nullif(btrim(p.game_uid), '') is not null
        and nullif(btrim(p.in_game_name), '') is not null
        and nullif(btrim(p.whatsapp_number), '') is not null
        and nullif(btrim(p.email), '') is not null
        and p.role in ('Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler')
        and nullif(btrim(p.image_path), '') is not null
    )
  ) then
    raise exception 'Complete your team profile before joining a tournament';
  end if;

  if pg_catalog.jsonb_typeof(p_team_snapshot) <> 'object'
    or nullif(btrim(p_team_snapshot->>'team_name'), '') is null
    or length(p_team_snapshot->>'team_name') > 120
    or nullif(btrim(p_team_snapshot->>'team_tag'), '') is null
    or length(p_team_snapshot->>'team_tag') > 30
    or pg_catalog.jsonb_typeof(p_team_snapshot->'players') <> 'array'
    or pg_catalog.jsonb_array_length(p_team_snapshot->'players') not between 4 and 5 then
    raise exception 'Tournament team information is incomplete or invalid';
  end if;

  for v_snapshot_player in
    select value from pg_catalog.jsonb_array_elements(p_team_snapshot->'players')
  loop
    if pg_catalog.jsonb_typeof(v_snapshot_player) <> 'object'
      or coalesce(v_snapshot_player->>'slot', '') !~ '^[1-5]$' then
      raise exception 'Tournament roster contains an invalid player entry';
    end if;

    v_snapshot_slot := (v_snapshot_player->>'slot')::integer;
    if v_seen_slots[v_snapshot_slot] then
      raise exception 'Tournament roster slots must be unique';
    end if;
    v_seen_slots[v_snapshot_slot] := true;

    if nullif(btrim(v_snapshot_player->>'full_name'), '') is null
      or length(v_snapshot_player->>'full_name') > 120
      or nullif(btrim(v_snapshot_player->>'game_uid'), '') is null
      or length(v_snapshot_player->>'game_uid') > 80
      or nullif(btrim(v_snapshot_player->>'in_game_name'), '') is null
      or length(v_snapshot_player->>'in_game_name') > 80
      or coalesce(v_snapshot_player->>'role', '') not in ('Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler')
      or nullif(btrim(v_snapshot_player->>'whatsapp_number'), '') is null
      or length(v_snapshot_player->>'whatsapp_number') > 40
      or nullif(btrim(v_snapshot_player->>'email'), '') is null
      or length(v_snapshot_player->>'email') > 254 then
      raise exception 'Tournament roster contains incomplete or invalid player information';
    end if;
  end loop;

  if not v_seen_slots[1] or not v_seen_slots[2] or not v_seen_slots[3] or not v_seen_slots[4] then
    raise exception 'Tournament roster requires players in slots 1 through 4';
  end if;

  select * into v_tournament
  from public.tournaments
  where id = p_tournament_id
  for update;

  if not found or v_tournament.status <> 'open' then
    raise exception 'This tournament is not open for registration';
  end if;
  if p_expected_entry_fee is distinct from v_tournament.entry_fee then
    raise exception 'The tournament entry fee has changed';
  end if;
  if p_expected_rules is distinct from v_tournament.rules then
    raise exception 'The tournament rules have changed';
  end if;
  v_now := clock_timestamp();
  if v_tournament.registration_closes_at <= v_now then
    raise exception 'Registration for this tournament has closed';
  end if;

  select count(*) into v_registered_count
  from public.tournament_registrations
  where tournament_id = p_tournament_id;

  if v_registered_count >= v_tournament.team_slots then
    raise exception 'All team slots for this tournament are full';
  end if;

  if exists (
    select 1
    from public.tournament_registrations
    where tournament_id = p_tournament_id
      and owner_id = v_owner_id
  ) then
    raise exception 'Your team has already joined this tournament';
  end if;

  if v_tournament.entry_fee > 0 then
    select balance into v_balance
    from public.wallets
    where user_id = v_owner_id
    for update;

    if not found or v_balance < v_tournament.entry_fee then
      raise exception 'Insufficient wallet balance';
    end if;
  end if;

  insert into public.tournament_registrations (
    tournament_id,
    team_id,
    owner_id,
    team_snapshot,
    entry_fee,
    rules_accepted_at,
    terms_accepted_at
  )
  values (
    p_tournament_id,
    v_team_id,
    v_owner_id,
    p_team_snapshot,
    v_tournament.entry_fee,
    v_now,
    v_now
  )
  returning id into v_registration_id;

  if v_tournament.entry_fee > 0 then
    update public.wallets
    set balance = balance - v_tournament.entry_fee,
        updated_at = v_now
    where user_id = v_owner_id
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
      v_owner_id,
      'tournament_entry_fee',
      v_tournament.entry_fee,
      v_balance,
      v_registration_id,
      v_owner_id,
      'Entry fee: ' || v_tournament.name
    );
  end if;

  v_registered_count := v_registered_count + 1;
  if v_registered_count >= v_tournament.team_slots then
    update public.tournaments set status = 'full' where id = p_tournament_id;
  end if;

  return v_registration_id;
end;
$$;

revoke all on function public.join_tournament(uuid, jsonb, numeric, text, boolean, boolean) from public, anon;
grant execute on function public.join_tournament(uuid, jsonb, numeric, text, boolean, boolean) to authenticated;

create or replace function public.get_tournament_registration_summary()
returns table (tournament_id uuid, team_count bigint, team_names text[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.tournament_id,
    count(*) as team_count,
    array_agg(r.team_snapshot->>'team_name' order by r.created_at) as team_names
  from public.tournament_registrations r
  join public.tournaments t on t.id = r.tournament_id
  where t.status not in ('draft', 'cancelled')
  group by r.tournament_id;
$$;

revoke all on function public.get_tournament_registration_summary() from public, anon, authenticated;
grant execute on function public.get_tournament_registration_summary() to anon, authenticated;

create or replace function public.close_expired_tournament_registrations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.tournaments
  set status = 'closed'
  where status = 'open'
    and registration_closes_at <= clock_timestamp();

  get diagnostics v_updated_count = row_count;
  return v_updated_count;
end;
$$;

revoke all on function public.close_expired_tournament_registrations() from public, anon;
grant execute on function public.close_expired_tournament_registrations() to authenticated;

create or replace function public.admin_credit_wallet(
  p_email text,
  p_amount numeric,
  p_description text
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_user_id uuid;
  v_balance numeric(12, 2);
begin
  if v_admin_id is null or not (select private.is_wallet_admin()) then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if nullif(btrim(p_email), '') is null or length(p_email) > 254 then
    raise exception 'Enter the account email address';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000
    or p_amount <> round(p_amount, 2) then
    raise exception 'Top-up amount must be between BDT 0.01 and BDT 10,000,000 with up to 2 decimals';
  end if;
  if nullif(btrim(p_description), '') is null or length(p_description) > 200 then
    raise exception 'Enter a top-up reason of no more than 200 characters';
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = lower(btrim(p_email));
  if v_user_id is null then
    raise exception 'No account found for that email address';
  end if;

  insert into public.wallets (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.wallets
  where user_id = v_user_id
  for update;

  update public.wallets
  set balance = balance + p_amount,
      updated_at = now()
  where user_id = v_user_id
  returning balance into v_balance;

  insert into public.wallet_transactions (
    user_id,
    transaction_type,
    amount,
    balance_after,
    created_by,
    description
  )
  values (
    v_user_id,
    'admin_credit',
    p_amount,
    v_balance,
    v_admin_id,
    btrim(p_description)
  );

  return v_balance;
end;
$$;

revoke all on function public.admin_credit_wallet(text, numeric, text) from public, anon;
grant execute on function public.admin_credit_wallet(text, numeric, text) to authenticated;
