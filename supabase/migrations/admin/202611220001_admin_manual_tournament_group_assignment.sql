-- Admin: groups are created after Qualify is configured and team assignment is manual.
-- Requires admin/202611210001_admin_tournament_groups_and_rooms.sql.

drop trigger if exists tournaments_seed_groups_after_insert on public.tournaments;
drop trigger if exists tournaments_sync_groups_after_edit on public.tournaments;
drop trigger if exists tournament_registration_assign_group on public.tournament_registrations;

drop function if exists private.sync_tournament_groups();
drop function if exists private.assign_tournament_registration_group();

create or replace function private.ensure_short_tournament_room_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_registered_count integer;
begin
  if new.category not in ('Blast', 'Scrim') then
    return new;
  end if;

  select count(*) into v_registered_count
  from public.tournament_registrations
  where tournament_id = new.id;

  insert into public.tournament_groups (
    tournament_id, group_name, group_order, capacity
  )
  values (
    new.id,
    'Tournament Room',
    1,
    greatest(new.team_slots, v_registered_count, 1)
  )
  on conflict (tournament_id, group_order) do update
    set group_name = 'Tournament Room',
        capacity = excluded.capacity;

  return new;
end;
$$;

revoke all on function private.ensure_short_tournament_room_group() from public, anon, authenticated;

drop trigger if exists tournaments_seed_short_room_after_insert on public.tournaments;
create trigger tournaments_seed_short_room_after_insert
after insert on public.tournaments
for each row execute function private.ensure_short_tournament_room_group();

drop trigger if exists tournaments_seed_short_room_after_category_edit on public.tournaments;
create trigger tournaments_seed_short_room_after_category_edit
after update of category on public.tournaments
for each row
when (old.category is distinct from new.category and new.category in ('Blast', 'Scrim'))
execute function private.ensure_short_tournament_room_group();

create or replace function private.assign_short_tournament_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_room_group_id uuid;
begin
  select category
  into v_category
  from public.tournaments
  where id = new.tournament_id;

  if v_category not in ('Blast', 'Scrim') then
    return new;
  end if;

  select id
  into v_room_group_id
  from public.tournament_groups
  where tournament_id = new.tournament_id
    and group_order = 1;
  if v_room_group_id is null then
    raise exception 'Tournament room is not ready';
  end if;

  new.tournament_group_id := v_room_group_id;
  return new;
end;
$$;

revoke all on function private.assign_short_tournament_room() from public, anon, authenticated;

drop trigger if exists tournament_registration_assign_short_room on public.tournament_registrations;
create trigger tournament_registration_assign_short_room
before insert on public.tournament_registrations
for each row execute function private.assign_short_tournament_room();

-- Undo only untouched, generated groups. Preserve any group that an admin renamed
-- or configured with a schedule or room credentials.
update public.tournament_registrations as registration
set tournament_group_id = null
from public.tournaments as tournament
where tournament.id = registration.tournament_id
  and tournament.category not in ('Blast', 'Scrim');

delete from public.tournament_groups as groups
using public.tournaments as tournament
where tournament.id = groups.tournament_id
  and tournament.category not in ('Blast', 'Scrim')
  and groups.group_name ~ '^Group [0-9]+$'
  and groups.scheduled_at is null
  and groups.room_id is null
  and groups.room_password is null;

create or replace function public.create_tournament_group(
  p_tournament_id uuid,
  p_group_name text,
  p_capacity integer
)
returns table (id uuid, group_name text, group_order integer, capacity integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_status text;
  v_team_slots integer;
  v_group_order integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to create tournament groups'
      using errcode = '42501';
  end if;
  if nullif(btrim(p_group_name), '') is null or length(btrim(p_group_name)) > 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;
  if p_capacity is null or p_capacity < 1 or p_capacity > 10000 then
    raise exception 'Group capacity must be between 1 and 10,000 teams';
  end if;

  select tournament.category, tournament.status, tournament.team_slots
  into v_category, v_status, v_team_slots
  from public.tournaments as tournament
  where tournament.id = p_tournament_id
  for update;
  if not found or v_status = 'cancelled' then
    raise exception 'Tournament not found or unavailable';
  end if;
  if v_category in ('Blast', 'Scrim') then
    raise exception 'Scrim and Blast do not use standard tournament groups';
  end if;
  if p_capacity > v_team_slots then
    raise exception 'Group capacity cannot exceed the tournament team slots';
  end if;
  if not exists (
    select 1
    from public.tournament_phases as phase
    where phase.tournament_id = p_tournament_id
      and phase.phase_type = 'qualify'
  ) then
    raise exception 'Add a Qualify phase before creating groups';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );

  select coalesce(max(groups.group_order), 0) + 1
  into v_group_order
  from public.tournament_groups as groups
  where groups.tournament_id = p_tournament_id;

  return query
  insert into public.tournament_groups as groups (
    tournament_id, group_name, group_order, capacity
  )
  values (
    p_tournament_id, btrim(p_group_name), v_group_order, p_capacity
  )
  returning groups.id, groups.group_name, groups.group_order, groups.capacity;
end;
$$;

revoke all on function public.create_tournament_group(uuid, text, integer)
  from public, anon;
grant execute on function public.create_tournament_group(uuid, text, integer)
  to authenticated;

create or replace function public.assign_tournament_registration_group(
  p_tournament_id uuid,
  p_registration_id uuid,
  p_group_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_status text;
  v_registration_tournament_id uuid;
  v_group_tournament_id uuid;
  v_group_capacity integer;
  v_group_count integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to assign tournament teams'
      using errcode = '42501';
  end if;

  select tournament.category, tournament.status
  into v_category, v_status
  from public.tournaments as tournament
  where tournament.id = p_tournament_id
  for update;
  if not found or v_status = 'cancelled' then
    raise exception 'Tournament not found or unavailable';
  end if;
  if v_category in ('Blast', 'Scrim') then
    raise exception 'Scrim and Blast do not use standard group assignment';
  end if;
  if not exists (
    select 1
    from public.tournament_phases as phase
    where phase.tournament_id = p_tournament_id
      and phase.phase_type = 'qualify'
  ) then
    raise exception 'Add a Qualify phase before assigning teams to groups';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );

  select registration.tournament_id
  into v_registration_tournament_id
  from public.tournament_registrations as registration
  where registration.id = p_registration_id
  for update;
  if not found or v_registration_tournament_id <> p_tournament_id then
    raise exception 'Tournament registration not found';
  end if;

  if p_group_id is null then
    update public.tournament_registrations
    set tournament_group_id = null
    where id = p_registration_id;
    return;
  end if;

  select groups.tournament_id, groups.capacity
  into v_group_tournament_id, v_group_capacity
  from public.tournament_groups as groups
  where groups.id = p_group_id;
  if not found or v_group_tournament_id <> p_tournament_id then
    raise exception 'Tournament group not found';
  end if;

  select count(*)
  into v_group_count
  from public.tournament_registrations as registration
  where registration.tournament_group_id = p_group_id
    and registration.id <> p_registration_id;
  if v_group_count >= v_group_capacity then
    raise exception 'This group has reached its team capacity';
  end if;

  update public.tournament_registrations
  set tournament_group_id = p_group_id
  where id = p_registration_id;
end;
$$;

revoke all on function public.assign_tournament_registration_group(uuid, uuid, uuid)
  from public, anon;
grant execute on function public.assign_tournament_registration_group(uuid, uuid, uuid)
  to authenticated;

create or replace function public.get_tournament_group_assignments(p_tournament_id uuid)
returns table (registration_id uuid, team_name text, group_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to view tournament group assignments'
      using errcode = '42501';
  end if;

  return query
  select
    registration.id,
    registration.team_snapshot->>'team_name',
    registration.tournament_group_id
  from public.tournament_registrations as registration
  where registration.tournament_id = p_tournament_id
  order by registration.created_at, registration.id;
end;
$$;

revoke all on function public.get_tournament_group_assignments(uuid)
  from public, anon;
grant execute on function public.get_tournament_group_assignments(uuid)
  to authenticated;

notify pgrst, 'reload schema';
