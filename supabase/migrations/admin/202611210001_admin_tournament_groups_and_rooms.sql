-- Admin: automatically allocate tournament registrations to groups and manage match rooms.
-- Requires core tournament/registration migrations, wallet/202611190002, and admin/202611180012.

create table if not exists public.tournament_groups (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  group_name text not null check (length(btrim(group_name)) between 1 and 80),
  group_order integer not null check (group_order > 0),
  capacity integer not null check (capacity > 0),
  scheduled_at timestamptz,
  room_id text,
  room_password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_groups_order_unique unique (tournament_id, group_order),
  constraint tournament_groups_id_tournament_unique unique (id, tournament_id),
  constraint tournament_groups_room_credentials_check check (
    (room_id is null and room_password is null)
    or (
      nullif(btrim(room_id), '') is not null
      and nullif(btrim(room_password), '') is not null
      and length(room_id) <= 120
      and length(room_password) <= 120
    )
  )
);

alter table public.tournament_registrations
  add column if not exists tournament_group_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'tournament_registrations_group_tournament_fk'
      and conrelid = 'public.tournament_registrations'::pg_catalog.regclass
  ) then
    alter table public.tournament_registrations
      add constraint tournament_registrations_group_tournament_fk
      foreign key (tournament_group_id, tournament_id)
      references public.tournament_groups (id, tournament_id)
      on delete set null (tournament_group_id);
  end if;
end;
$$;

create index if not exists tournament_groups_tournament_order_idx
  on public.tournament_groups (tournament_id, group_order);
create index if not exists tournament_registrations_group_idx
  on public.tournament_registrations (tournament_group_id, created_at);

drop trigger if exists tournament_groups_set_updated_at on public.tournament_groups;
create trigger tournament_groups_set_updated_at
before update on public.tournament_groups
for each row execute function private.set_updated_at();

alter table public.tournament_groups enable row level security;
drop policy if exists "Tournament managers can view groups" on public.tournament_groups;
create policy "Tournament managers can view groups"
on public.tournament_groups for select
to authenticated
using ((select private.can_manage_tournaments()));

revoke all on public.tournament_groups from public, anon, authenticated;
grant select on public.tournament_groups to authenticated;

create or replace function private.sync_tournament_groups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_count integer;
  v_group_order integer;
  v_capacity integer;
  v_registered_count integer;
begin
  select count(*) into v_registered_count
  from public.tournament_registrations
  where tournament_id = new.id;

  if new.category in ('Blast', 'Scrim') then
    insert into public.tournament_groups (
      tournament_id, group_name, group_order, capacity
    )
    values (
      new.id, 'Tournament Room', 1, greatest(new.team_slots, v_registered_count)
    )
    on conflict (tournament_id, group_order) do update
      set group_name = 'Tournament Room',
          capacity = excluded.capacity;
    update public.tournament_registrations
    set tournament_group_id = (
      select id
      from public.tournament_groups
      where tournament_id = new.id and group_order = 1
    )
    where tournament_id = new.id;
    delete from public.tournament_groups
    where tournament_id = new.id and group_order > 1;
  else
    v_group_count := greatest(1, pg_catalog.ceil(
      greatest(new.team_slots, v_registered_count)::numeric / 12
    )::integer);
    for v_group_order in 1..v_group_count loop
      v_capacity := least(
        12,
        greatest(
          1,
          new.team_slots - ((v_group_order - 1) * 12),
          v_registered_count - ((v_group_order - 1) * 12)
        )
      );
      insert into public.tournament_groups (
        tournament_id, group_name, group_order, capacity
      )
      values (
        new.id, 'Group ' || v_group_order, v_group_order, v_capacity
      )
      on conflict (tournament_id, group_order) do update
        set group_name = case
              when tournament_groups.group_name = 'Tournament Room' then excluded.group_name
              else tournament_groups.group_name
            end,
            capacity = excluded.capacity;
    end loop;

    with ordered_registrations as (
      select
        id,
        pg_catalog.ceil(
          row_number() over (order by created_at, id)::numeric / 12
        )::integer as group_order
      from public.tournament_registrations
      where tournament_id = new.id
    )
    update public.tournament_registrations as registration
    set tournament_group_id = groups.id
    from ordered_registrations
    join public.tournament_groups as groups
      on groups.tournament_id = new.id
     and groups.group_order = ordered_registrations.group_order
    where registration.id = ordered_registrations.id;

    delete from public.tournament_groups
    where tournament_id = new.id and group_order > v_group_count;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_tournament_groups() from public, anon, authenticated;

drop trigger if exists tournaments_seed_groups_after_insert on public.tournaments;
create trigger tournaments_seed_groups_after_insert
after insert on public.tournaments
for each row execute function private.sync_tournament_groups();

drop trigger if exists tournaments_sync_groups_after_edit on public.tournaments;
create trigger tournaments_sync_groups_after_edit
after update of category, team_slots on public.tournaments
for each row
when (old.category is distinct from new.category or old.team_slots is distinct from new.team_slots)
execute function private.sync_tournament_groups();

-- Prepare groups for tournaments that existed before this migration.
do $$
declare
  v_tournament record;
  v_group_order integer;
  v_group_count integer;
  v_capacity integer;
begin
  for v_tournament in
    select id, category, team_slots
    from public.tournaments
    where status <> 'cancelled'
  loop
    if v_tournament.category in ('Blast', 'Scrim') then
      insert into public.tournament_groups (
        tournament_id, group_name, group_order, capacity
      )
      values (v_tournament.id, 'Tournament Room', 1, v_tournament.team_slots)
      on conflict (tournament_id, group_order) do nothing;
    elsif v_tournament.team_slots >= 12 then
      v_group_count := pg_catalog.ceil(v_tournament.team_slots::numeric / 12)::integer;
      for v_group_order in 1..v_group_count loop
        v_capacity := least(12, v_tournament.team_slots - ((v_group_order - 1) * 12));
        insert into public.tournament_groups (
          tournament_id, group_name, group_order, capacity
        )
        values (
          v_tournament.id, 'Group ' || v_group_order, v_group_order, v_capacity
        )
        on conflict (tournament_id, group_order) do nothing;
      end loop;
    else
      insert into public.tournament_groups (
        tournament_id, group_name, group_order, capacity
      )
      values (v_tournament.id, 'Group 1', 1, v_tournament.team_slots)
      on conflict (tournament_id, group_order) do nothing;
    end if;
  end loop;
end;
$$;

-- Backfill old registrations in original join order, keeping the 12-team group size.
with eligible_registrations as (
  select
    registration.id,
    registration.tournament_id,
    tournament.category,
    row_number() over (
      partition by registration.tournament_id
      order by registration.created_at, registration.id
    ) as registration_order
  from public.tournament_registrations as registration
  join public.tournaments as tournament on tournament.id = registration.tournament_id
),
assigned_groups as (
  select
    eligible_registrations.id as registration_id,
    groups.id as group_id
  from eligible_registrations
  join public.tournament_groups as groups
    on groups.tournament_id = eligible_registrations.tournament_id
   and groups.group_order = case
     when eligible_registrations.category in ('Blast', 'Scrim') then 1
     else pg_catalog.ceil(eligible_registrations.registration_order::numeric / 12)::integer
   end
)
update public.tournament_registrations as registration
set tournament_group_id = assigned_groups.group_id
from assigned_groups
where registration.id = assigned_groups.registration_id
  and registration.tournament_group_id is null;

create or replace function private.assign_tournament_registration_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_group_id uuid;
begin
  select category
  into v_category
  from public.tournaments
  where id = new.tournament_id;

  if v_category in ('Blast', 'Scrim') then
    select id into v_group_id
    from public.tournament_groups
    where tournament_id = new.tournament_id and group_order = 1;
  else
    select groups.id into v_group_id
    from public.tournament_groups as groups
    where groups.tournament_id = new.tournament_id
      and (
        select count(*)
        from public.tournament_registrations as registrations
        where registrations.tournament_group_id = groups.id
      ) < groups.capacity
    order by groups.group_order
    limit 1;
  end if;

  if v_group_id is null then
    raise exception 'Tournament groups are not ready or all group slots are full';
  end if;

  new.tournament_group_id := v_group_id;
  return new;
end;
$$;

revoke all on function private.assign_tournament_registration_group() from public, anon, authenticated;

drop trigger if exists tournament_registration_assign_group on public.tournament_registrations;
create trigger tournament_registration_assign_group
before insert on public.tournament_registrations
for each row execute function private.assign_tournament_registration_group();

create or replace function public.update_tournament_group(
  p_tournament_id uuid,
  p_group_id uuid,
  p_group_name text,
  p_scheduled_at timestamptz,
  p_room_id text,
  p_room_password text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_clean_room_id text := nullif(btrim(p_room_id), '');
  v_clean_room_password text := nullif(btrim(p_room_password), '');
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament groups'
      using errcode = '42501';
  end if;
  if nullif(btrim(p_group_name), '') is null or length(btrim(p_group_name)) > 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;
  if length(coalesce(v_clean_room_id, '')) > 120
    or length(coalesce(v_clean_room_password, '')) > 120 then
    raise exception 'Room ID and password must each be no more than 120 characters';
  end if;
  if (v_clean_room_id is null) <> (v_clean_room_password is null) then
    raise exception 'Enter both the room ID and password, or clear both fields';
  end if;

  select category into v_category
  from public.tournaments
  where id = p_tournament_id
    and status <> 'cancelled'
  for update;
  if not found then
    raise exception 'Tournament not found or unavailable';
  end if;

  update public.tournament_groups
  set
    group_name = case
      when v_category in ('Blast', 'Scrim') then 'Tournament Room'
      else btrim(p_group_name)
    end,
    scheduled_at = p_scheduled_at,
    room_id = v_clean_room_id,
    room_password = v_clean_room_password
  where id = p_group_id
    and tournament_id = p_tournament_id;

  if not found then
    raise exception 'Tournament group not found';
  end if;
end;
$$;

revoke all on function public.update_tournament_group(uuid, uuid, text, timestamptz, text, text)
  from public, anon;
grant execute on function public.update_tournament_group(uuid, uuid, text, timestamptz, text, text)
  to authenticated;

create or replace function public.get_tournament_group_control(p_tournament_id uuid)
returns table (
  id uuid,
  group_name text,
  group_order integer,
  capacity integer,
  scheduled_at timestamptz,
  room_id text,
  room_password text,
  team_names text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to view tournament groups'
      using errcode = '42501';
  end if;

  return query
  select
    groups.id,
    groups.group_name,
    groups.group_order,
    groups.capacity,
    groups.scheduled_at,
    groups.room_id,
    groups.room_password,
    coalesce(
      array_agg(registrations.team_snapshot->>'team_name' order by registrations.created_at)
        filter (where registrations.id is not null),
      array[]::text[]
    ) as team_names
  from public.tournament_groups as groups
  left join public.tournament_registrations as registrations
    on registrations.tournament_group_id = groups.id
  where groups.tournament_id = p_tournament_id
  group by groups.id
  order by groups.group_order;
end;
$$;

revoke all on function public.get_tournament_group_control(uuid) from public, anon;
grant execute on function public.get_tournament_group_control(uuid) to authenticated;

create or replace function public.get_my_tournament_room_access(p_tournament_id uuid)
returns table (
  group_name text,
  scheduled_at timestamptz,
  room_id text,
  room_password text,
  team_names text[],
  access_available boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  select
    groups.group_name,
    groups.scheduled_at,
    case
      when tournament.category in ('Blast', 'Scrim')
        or groups.scheduled_at <= statement_timestamp() + interval '10 minutes'
      then groups.room_id
      else null
    end,
    case
      when tournament.category in ('Blast', 'Scrim')
        or groups.scheduled_at <= statement_timestamp() + interval '10 minutes'
      then groups.room_password
      else null
    end,
    coalesce(
      array_agg(members.team_snapshot->>'team_name' order by members.created_at)
        filter (where members.id is not null),
      array[]::text[]
    ),
    (
      groups.room_id is not null
      and groups.room_password is not null
      and (
        tournament.category in ('Blast', 'Scrim')
        or groups.scheduled_at <= statement_timestamp() + interval '10 minutes'
      )
    )
  from public.tournament_registrations as own_registration
  join public.tournaments as tournament on tournament.id = own_registration.tournament_id
  join public.tournament_groups as groups
    on groups.id = own_registration.tournament_group_id
  left join public.tournament_registrations as members
    on members.tournament_group_id = groups.id
  where own_registration.tournament_id = p_tournament_id
    and own_registration.owner_id = v_user_id
    and tournament.status <> 'cancelled'
  group by groups.id, tournament.category;
end;
$$;

revoke all on function public.get_my_tournament_room_access(uuid) from public, anon;
grant execute on function public.get_my_tournament_room_access(uuid) to authenticated;

-- Every standard-format tournament has a permanent final phase.
do $$
declare
  v_tournament record;
  v_phase_order integer;
begin
  for v_tournament in
    select id
    from public.tournaments
    where category not in ('Blast', 'Scrim')
      and status <> 'cancelled'
      and not exists (
        select 1
        from public.tournament_phases as existing_phase
        where existing_phase.tournament_id = tournaments.id
          and existing_phase.phase_type = 'grand_final'
      )
  loop
    select coalesce(max(phase_order), 0) + 1
    into v_phase_order
    from public.tournament_phases
    where tournament_id = v_tournament.id;

    insert into public.tournament_phases (
      tournament_id, phase_type, phase_name, phase_order
    )
    values (v_tournament.id, 'grand_final', 'Final', v_phase_order);
  end loop;
end;
$$;

create or replace function private.ensure_tournament_final_phase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phase_order integer;
begin
  if new.category in ('Blast', 'Scrim') or new.status = 'cancelled' then
    return new;
  end if;

  if not exists (
    select 1 from public.tournament_phases
    where tournament_id = new.id and phase_type = 'grand_final'
  ) then
    select coalesce(max(phase_order), 0) + 1
    into v_phase_order
    from public.tournament_phases
    where tournament_id = new.id;

    insert into public.tournament_phases (
      tournament_id, phase_type, phase_name, phase_order
    )
    values (new.id, 'grand_final', 'Final', v_phase_order);
  end if;

  return new;
end;
$$;

revoke all on function private.ensure_tournament_final_phase() from public, anon, authenticated;

drop trigger if exists tournaments_ensure_final_after_insert on public.tournaments;
create trigger tournaments_ensure_final_after_insert
after insert on public.tournaments
for each row execute function private.ensure_tournament_final_phase();

drop trigger if exists tournaments_ensure_final_after_category_edit on public.tournaments;
create trigger tournaments_ensure_final_after_category_edit
after update of category on public.tournaments
for each row
when (old.category is distinct from new.category)
execute function private.ensure_tournament_final_phase();

create or replace function public.add_tournament_phase(
  p_tournament_id uuid,
  p_phase_type text
)
returns table (id uuid, phase_type text, phase_name text, phase_order integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_status text;
  v_final_order integer;
  v_last_type text;
  v_type_count integer;
  v_phase_name text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament phases'
      using errcode = '42501';
  end if;
  if p_phase_type is null
    or p_phase_type not in ('qualify', 'knockout', 'league', 'grand_final') then
    raise exception 'Choose a valid tournament phase type';
  end if;

  select tournament.category, tournament.status
  into v_category, v_status
  from public.tournaments as tournament
  where tournament.id = p_tournament_id
  for update;
  if not found then
    raise exception 'Tournament not found';
  end if;
  if v_category in ('Blast', 'Scrim') then
    raise exception 'Blast and Scrim tournaments do not use the standard phase structure';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Cancelled tournaments cannot have phases configured';
  end if;
  if p_phase_type = 'grand_final' then
    raise exception 'The Final phase is added automatically and cannot be added twice';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );

  select phase.phase_order
  into v_final_order
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id
    and phase.phase_type = 'grand_final'
  for update;
  if not found then
    raise exception 'The required Final phase is missing';
  end if;

  select phase.phase_type
  into v_last_type
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id
    and phase.phase_type <> 'grand_final'
  order by phase.phase_order desc
  limit 1;

  if v_last_type is not null and (
    case v_last_type
      when 'qualify' then 1
      when 'knockout' then 2
      when 'league' then 3
    end >
    case p_phase_type
      when 'qualify' then 1
      when 'knockout' then 2
      when 'league' then 3
    end
  ) then
    raise exception 'Add phases in Qualify, Knockout, League Stage order';
  end if;
  if p_phase_type = 'league' and exists (
    select 1
    from public.tournament_phases as phase
    where phase.tournament_id = p_tournament_id
      and phase.phase_type = 'league'
  ) then
    raise exception 'A tournament can have only one League Stage';
  end if;

  select count(*) + 1
  into v_type_count
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id
    and phase.phase_type = p_phase_type;

  v_phase_name := case p_phase_type
    when 'qualify' then 'Qualify Phase ' || v_type_count
    when 'knockout' then 'Knockout Stage ' || v_type_count
    when 'league' then 'League Stage'
  end;

  update public.tournament_phases as final_phase
  set phase_order = v_final_order + 1
  where final_phase.tournament_id = p_tournament_id
    and final_phase.phase_type = 'grand_final';

  return query
  insert into public.tournament_phases as phase (
    tournament_id, phase_type, phase_name, phase_order
  )
  values (
    p_tournament_id, p_phase_type, v_phase_name, v_final_order
  )
  returning phase.id, phase.phase_type, phase.phase_name, phase.phase_order;
end;
$$;

revoke all on function public.add_tournament_phase(uuid, text) from public, anon;
grant execute on function public.add_tournament_phase(uuid, text) to authenticated;

create or replace function public.delete_tournament_phase(p_phase_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament_id uuid;
  v_phase_type text;
  v_max_order integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament phases'
      using errcode = '42501';
  end if;

  select tournament_id, phase_type
  into v_tournament_id, v_phase_type
  from public.tournament_phases
  where id = p_phase_id;
  if not found then
    raise exception 'Tournament phase not found';
  end if;
  if v_phase_type = 'grand_final' then
    raise exception 'The Final phase is required and cannot be removed';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament_id::text, 0)
  );

  delete from public.tournament_phases
  where id = p_phase_id;

  select coalesce(max(phase_order), 0) + 1
  into v_max_order
  from public.tournament_phases
  where tournament_id = v_tournament_id;

  update public.tournament_phases
  set phase_order = phase_order + v_max_order
  where tournament_id = v_tournament_id;

  with ordered_phases as (
    select
      id,
      phase_type,
      row_number() over (order by phase_order) as next_order,
      row_number() over (partition by phase_type order by phase_order) as type_number
    from public.tournament_phases
    where tournament_id = v_tournament_id
  )
  update public.tournament_phases as phase
  set
    phase_order = ordered_phases.next_order,
    phase_name = case ordered_phases.phase_type
      when 'qualify' then 'Qualify Phase ' || ordered_phases.type_number
      when 'knockout' then 'Knockout Stage ' || ordered_phases.type_number
      when 'league' then 'League Stage'
      when 'grand_final' then 'Final'
    end
  from ordered_phases
  where phase.id = ordered_phases.id;
end;
$$;

revoke all on function public.delete_tournament_phase(uuid) from public, anon;
grant execute on function public.delete_tournament_phase(uuid) to authenticated;

notify pgrst, 'reload schema';
