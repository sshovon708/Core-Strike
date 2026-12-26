-- Core: upgrades existing tournament tables with monotonic per-category serials.
-- Requires core/202611180001_core_profile.sql and 0003.

alter table public.tournaments
  alter column serial_number drop not null;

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

do $$
declare
  v_has_guard boolean;
  v_has_updated_at boolean;
begin
  select exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'public.tournaments'::regclass
      and tgname = 'tournaments_guard_update'
      and not tgisinternal
  ) into v_has_guard;
  select exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'public.tournaments'::regclass
      and tgname = 'tournaments_set_updated_at'
      and not tgisinternal
  ) into v_has_updated_at;

  if v_has_guard then
    execute 'alter table public.tournaments disable trigger tournaments_guard_update';
  end if;
  if v_has_updated_at then
    execute 'alter table public.tournaments disable trigger tournaments_set_updated_at';
  end if;

  update public.tournaments
  set serial_number = null
  where status = 'draft'
    and serial_number is not null;

  if v_has_updated_at then
    execute 'alter table public.tournaments enable trigger tournaments_set_updated_at';
  end if;
  if v_has_guard then
    execute 'alter table public.tournaments enable trigger tournaments_guard_update';
  end if;
exception when others then
  if v_has_updated_at then
    execute 'alter table public.tournaments enable trigger tournaments_set_updated_at';
  end if;
  if v_has_guard then
    execute 'alter table public.tournaments enable trigger tournaments_guard_update';
  end if;
  raise;
end;
$$;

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

notify pgrst, 'reload schema';
