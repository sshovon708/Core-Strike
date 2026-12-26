-- Keep Grand Final room setup on the phase and store qualified teams without groups.
alter table public.tournament_phases
  add column if not exists scheduled_at timestamptz,
  add column if not exists room_id text,
  add column if not exists room_password text;

alter table public.tournament_phases
  drop constraint if exists tournament_phases_final_room_check,
  add constraint tournament_phases_final_room_check check (
    (room_id is null and room_password is null)
    or (
      nullif(btrim(room_id), '') is not null
      and nullif(btrim(room_password), '') is not null
      and length(room_id) <= 120
      and length(room_password) <= 120
    )
  );

alter table public.tournament_phase_group_entries
  alter column group_id drop not null;

do $$
begin
  if exists (
    select phase.id
    from public.tournament_phases as phase
    join public.tournament_groups as groups on groups.phase_id = phase.id
    where phase.phase_type = 'grand_final'
    group by phase.id
    having count(*) > 1
  ) then
    raise exception 'A Grand Final has multiple room records; consolidate them before applying this migration';
  end if;

  if exists (
    select 1
    from public.tournament_phases as phase
    join public.tournament_groups as groups on groups.phase_id = phase.id
    join public.tournament_group_matches as matches on matches.group_id = groups.id
    where phase.phase_type = 'grand_final'
  ) then
    raise exception 'A Grand Final room record has published matches; resolve those results before applying this migration';
  end if;

  if exists (
    select 1
    from public.tournament_phase_merges as merges
    join public.tournament_phases as phase on phase.id = merges.phase_id
    where phase.phase_type = 'grand_final'
  ) then
    raise exception 'A Grand Final room record has League merge groups; resolve them before applying this migration';
  end if;
end;
$$;

update public.tournament_phases as phase
set scheduled_at = coalesce(phase.scheduled_at, groups.scheduled_at),
    room_id = coalesce(phase.room_id, groups.room_id),
    room_password = coalesce(phase.room_password, groups.room_password)
from public.tournament_groups as groups
where groups.phase_id = phase.id
  and phase.phase_type = 'grand_final';

update public.tournament_phase_group_entries as entries
set group_id = null
from public.tournament_phases as phase
where phase.id = entries.phase_id
  and phase.phase_type = 'grand_final';

delete from public.tournament_groups as groups
using public.tournament_phases as phase
where phase.id = groups.phase_id
  and phase.phase_type = 'grand_final';

create or replace function private.advance_tournament_phase(p_phase_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phase_type text;
  v_tournament_id uuid;
  v_next_phase_id uuid;
  v_next_phase_type text;
  v_next_order integer;
  v_qualified_count integer;
  v_target_capacity integer;
  v_target_group_id uuid;
  v_candidate record;
begin
  select phase.tournament_id, phase.phase_type, phase.phase_order
  into v_tournament_id, v_phase_type, v_next_order
  from public.tournament_phases as phase
  where phase.id = p_phase_id;
  if not found then
    return;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament_id::text, 0)
  );

  if v_phase_type = 'league' then
    if not exists (select 1 from public.tournament_phase_merges where phase_id = p_phase_id)
      or (
        select count(*) from public.tournament_phase_merges where phase_id = p_phase_id
      ) <> (
        select count(*) * (count(*) - 1) / 2
        from public.tournament_groups
        where phase_id = p_phase_id
      )
      or exists (
        select 1
        from public.tournament_phase_merges as merges
        where merges.phase_id = p_phase_id
          and not exists (
            select 1 from public.tournament_group_matches as matches
            where matches.merge_id = merges.id
          )
      ) then
      return;
    end if;
  else
    if not exists (select 1 from public.tournament_groups where phase_id = p_phase_id)
      or exists (
        select 1
        from public.tournament_groups as groups
        where groups.phase_id = p_phase_id
          and not exists (
            select 1 from public.tournament_group_matches as matches
            where matches.group_id = groups.id
          )
      ) then
      return;
    end if;
  end if;

  select phase.id, phase.phase_order, phase.phase_type
  into v_next_phase_id, v_next_order, v_next_phase_type
  from public.tournament_phases as phase
  where phase.tournament_id = v_tournament_id
    and phase.phase_order > (
      select source_phase.phase_order
      from public.tournament_phases as source_phase
      where source_phase.id = p_phase_id
    )
  order by phase.phase_order
  limit 1;
  if v_next_phase_id is null then
    return;
  end if;

  if v_next_phase_type = 'grand_final' then
    select tournament.team_slots
    into v_target_capacity
    from public.tournaments as tournament
    where tournament.id = v_tournament_id;
  else
    select coalesce(sum(groups.capacity), 0)
    into v_target_capacity
    from public.tournament_groups as groups
    where groups.phase_id = v_next_phase_id;
    if v_target_capacity = 0 then
      return;
    end if;
  end if;

  if exists (
    select 1
    from public.tournament_group_matches as matches
    left join public.tournament_groups as groups on groups.id = matches.group_id
    left join public.tournament_phase_merges as merges on merges.id = matches.merge_id
    join public.tournament_phases as result_phase
      on result_phase.id = coalesce(groups.phase_id, merges.phase_id)
    where result_phase.phase_order > (
      select source_phase.phase_order
      from public.tournament_phases as source_phase
      where source_phase.id = p_phase_id
    )
  ) then
    raise exception 'A later phase already has published results; correct those results before changing this phase';
  end if;

  if v_phase_type = 'league' then
    select count(*) into v_qualified_count
    from private.tournament_league_standings(p_phase_id) as standings
    where standings.rank <= (
      select phase.advancing_slots
      from public.tournament_phases as phase
      where phase.id = p_phase_id
    );
  else
    select count(*) into v_qualified_count
    from public.tournament_groups as groups
    cross join lateral private.tournament_group_standings(groups.id) as standings
    where groups.phase_id = p_phase_id
      and standings.rank <= groups.advancing_slots;
  end if;
  if v_qualified_count = 0 or v_target_capacity < v_qualified_count then
    return;
  end if;

  delete from public.tournament_phase_group_entries as entries
  using public.tournament_phases as phases
  where entries.phase_id = phases.id
    and phases.tournament_id = v_tournament_id
    and phases.phase_order >= v_next_order;

  if v_next_phase_type = 'grand_final' then
    if v_phase_type = 'league' then
      for v_candidate in
        select standings.registration_id
        from private.tournament_league_standings(p_phase_id) as standings
        where standings.rank <= (
          select phase.advancing_slots
          from public.tournament_phases as phase
          where phase.id = p_phase_id
        )
        order by pg_catalog.random()
      loop
        insert into public.tournament_phase_group_entries (
          tournament_id, phase_id, group_id, registration_id, source_phase_id
        )
        values (
          v_tournament_id, v_next_phase_id, null,
          v_candidate.registration_id, p_phase_id
        );
      end loop;
    else
      for v_candidate in
        select standings.registration_id
        from public.tournament_groups as groups
        cross join lateral private.tournament_group_standings(groups.id) as standings
        where groups.phase_id = p_phase_id
          and standings.rank <= groups.advancing_slots
        order by pg_catalog.random()
      loop
        insert into public.tournament_phase_group_entries (
          tournament_id, phase_id, group_id, registration_id, source_phase_id
        )
        values (
          v_tournament_id, v_next_phase_id, null,
          v_candidate.registration_id, p_phase_id
        );
      end loop;
    end if;
    return;
  end if;

  if v_phase_type = 'league' then
    for v_candidate in
      select standings.registration_id
      from private.tournament_league_standings(p_phase_id) as standings
      where standings.rank <= (
        select phase.advancing_slots
        from public.tournament_phases as phase
        where phase.id = p_phase_id
      )
      order by pg_catalog.random()
    loop
      select groups.id
      into v_target_group_id
      from public.tournament_groups as groups
      where groups.phase_id = v_next_phase_id
        and (
          select count(*)
          from public.tournament_phase_group_entries as entries
          where entries.group_id = groups.id
        ) < groups.capacity
      order by
        (
          select count(*)::numeric / groups.capacity
          from public.tournament_phase_group_entries as entries
          where entries.group_id = groups.id
        ),
        pg_catalog.random()
      limit 1;
      if v_target_group_id is null then
        raise exception 'The next phase groups do not have enough capacity for all qualifiers';
      end if;
      insert into public.tournament_phase_group_entries (
        tournament_id, phase_id, group_id, registration_id, source_phase_id
      )
      values (
        v_tournament_id, v_next_phase_id, v_target_group_id,
        v_candidate.registration_id, p_phase_id
      );
    end loop;
  else
    for v_candidate in
      select standings.registration_id
      from public.tournament_groups as groups
      cross join lateral private.tournament_group_standings(groups.id) as standings
      where groups.phase_id = p_phase_id
        and standings.rank <= groups.advancing_slots
      order by pg_catalog.random()
    loop
      select groups.id
      into v_target_group_id
      from public.tournament_groups as groups
      where groups.phase_id = v_next_phase_id
        and (
          select count(*)
          from public.tournament_phase_group_entries as entries
          where entries.group_id = groups.id
        ) < groups.capacity
      order by
        (
          select count(*)::numeric / groups.capacity
          from public.tournament_phase_group_entries as entries
          where entries.group_id = groups.id
        ),
        pg_catalog.random()
      limit 1;
      if v_target_group_id is null then
        raise exception 'The next phase groups do not have enough capacity for all qualifiers';
      end if;
      insert into public.tournament_phase_group_entries (
        tournament_id, phase_id, group_id, registration_id, source_phase_id
      )
      values (
        v_tournament_id, v_next_phase_id, v_target_group_id,
        v_candidate.registration_id, p_phase_id
      );
    end loop;
  end if;
end;
$$;

revoke all on function private.advance_tournament_phase(uuid)
  from public, anon, authenticated;

create or replace function public.update_tournament_grand_final_setup(
  p_tournament_id uuid,
  p_phase_id uuid,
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
  v_clean_room_id text := nullif(btrim(p_room_id), '');
  v_clean_room_password text := nullif(btrim(p_room_password), '');
  v_phase_type text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament rooms'
      using errcode = '42501';
  end if;
  if length(coalesce(v_clean_room_id, '')) > 120
    or length(coalesce(v_clean_room_password, '')) > 120 then
    raise exception 'Room ID and password must each be no more than 120 characters';
  end if;
  if (v_clean_room_id is null) <> (v_clean_room_password is null) then
    raise exception 'Enter both the room ID and password, or clear both fields';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );
  select phase.phase_type
  into v_phase_type
  from public.tournament_phases as phase
  where phase.id = p_phase_id
    and phase.tournament_id = p_tournament_id
  for update;
  if not found or v_phase_type <> 'grand_final' then
    raise exception 'Choose the Grand Final phase for this tournament';
  end if;
  if not exists (
    select 1
    from public.tournament_phase_group_entries as entries
    where entries.tournament_id = p_tournament_id
      and entries.phase_id = p_phase_id
      and entries.group_id is null
  ) then
    raise exception 'Grand Final setup is locked until teams qualify';
  end if;

  update public.tournament_phases
  set scheduled_at = p_scheduled_at,
      room_id = v_clean_room_id,
      room_password = v_clean_room_password
  where id = p_phase_id;
end;
$$;

revoke all on function public.update_tournament_grand_final_setup(uuid, uuid, timestamptz, text, text)
  from public, anon;
grant execute on function public.update_tournament_grand_final_setup(uuid, uuid, timestamptz, text, text)
  to authenticated;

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
  with my_registrations as (
    select registrations.id, registrations.tournament_group_id, registrations.tournament_id
    from public.tournament_registrations as registrations
    where registrations.tournament_id = p_tournament_id
      and registrations.owner_id = v_user_id
  ),
  room_scopes as (
    select
      groups.id as scope_id,
      groups.id as group_a_id,
      null::uuid as group_b_id,
      groups.phase_id,
      groups.group_name as scope_name,
      groups.scheduled_at,
      groups.room_id,
      groups.room_password,
      tournament.category,
      'group'::text as scope_type
    from my_registrations as own_registration
    join public.tournament_phase_group_entries as own_entry
      on own_entry.registration_id = own_registration.id
    join public.tournament_phases as phase on phase.id = own_entry.phase_id
    join public.tournament_groups as groups on groups.id = own_entry.group_id
    join public.tournaments as tournament on tournament.id = own_registration.tournament_id
    where phase.phase_type <> 'league'

    union all

    select distinct
      phase.id,
      null::uuid,
      null::uuid,
      phase.id,
      phase.phase_name,
      phase.scheduled_at,
      phase.room_id,
      phase.room_password,
      tournament.category,
      'final'::text
    from my_registrations as own_registration
    join public.tournament_phase_group_entries as own_entry
      on own_entry.registration_id = own_registration.id
     and own_entry.group_id is null
    join public.tournament_phases as phase
      on phase.id = own_entry.phase_id
     and phase.phase_type = 'grand_final'
    join public.tournaments as tournament on tournament.id = own_registration.tournament_id

    union all

    select
      groups.id,
      groups.id,
      null::uuid,
      null::uuid,
      groups.group_name,
      groups.scheduled_at,
      groups.room_id,
      groups.room_password,
      tournament.category,
      'short'::text
    from my_registrations as own_registration
    join public.tournament_groups as groups
      on groups.id = own_registration.tournament_group_id
    join public.tournaments as tournament on tournament.id = own_registration.tournament_id
    where tournament.category in ('Blast', 'Scrim')

    union all

    select
      merges.id,
      merges.group_a_id,
      merges.group_b_id,
      merges.phase_id,
      merges.merge_name,
      merges.scheduled_at,
      merges.room_id,
      merges.room_password,
      tournament.category,
      'merge'::text
    from my_registrations as own_registration
    join public.tournament_phase_group_entries as own_entry
      on own_entry.registration_id = own_registration.id
    join public.tournament_phase_merges as merges
      on merges.phase_id = own_entry.phase_id
     and own_entry.group_id in (merges.group_a_id, merges.group_b_id)
    join public.tournaments as tournament on tournament.id = own_registration.tournament_id
  )
  select
    room_scopes.scope_name,
    room_scopes.scheduled_at,
    case
      when room_scopes.category in ('Blast', 'Scrim')
        or room_scopes.scheduled_at <= statement_timestamp() + interval '10 minutes'
      then room_scopes.room_id else null
    end,
    case
      when room_scopes.category in ('Blast', 'Scrim')
        or room_scopes.scheduled_at <= statement_timestamp() + interval '10 minutes'
      then room_scopes.room_password else null
    end,
    coalesce(
      array_agg(members.team_snapshot->>'team_name' order by members.created_at)
        filter (where members.id is not null),
      array[]::text[]
    ),
    room_scopes.room_id is not null
      and room_scopes.room_password is not null
      and (
        room_scopes.category in ('Blast', 'Scrim')
        or room_scopes.scheduled_at <= statement_timestamp() + interval '10 minutes'
      )
  from room_scopes
  join public.tournaments as tournament on tournament.id = p_tournament_id
  left join public.tournament_registrations as members
    on (
      room_scopes.scope_type = 'short'
      and members.tournament_group_id = room_scopes.group_a_id
    )
    or (
      room_scopes.scope_type = 'group'
      and exists (
        select 1
        from public.tournament_phase_group_entries as member_entry
        where member_entry.registration_id = members.id
          and member_entry.phase_id = room_scopes.phase_id
          and member_entry.group_id = room_scopes.group_a_id
      )
    )
    or (
      room_scopes.scope_type = 'final'
      and exists (
        select 1
        from public.tournament_phase_group_entries as member_entry
        where member_entry.registration_id = members.id
          and member_entry.phase_id = room_scopes.phase_id
          and member_entry.group_id is null
      )
    )
    or (
      room_scopes.scope_type = 'merge'
      and exists (
        select 1
        from public.tournament_phase_group_entries as member_entry
        where member_entry.registration_id = members.id
          and member_entry.phase_id = room_scopes.phase_id
          and member_entry.group_id in (room_scopes.group_a_id, room_scopes.group_b_id)
      )
    )
  where tournament.status <> 'cancelled'
  group by room_scopes.scope_id, room_scopes.group_b_id, room_scopes.phase_id,
    room_scopes.scope_type, room_scopes.scope_name, room_scopes.scheduled_at,
    room_scopes.room_id, room_scopes.room_password, room_scopes.category
  order by room_scopes.scheduled_at nulls last, room_scopes.scope_name;
end;
$$;

revoke all on function public.get_my_tournament_room_access(uuid) from public, anon;
grant execute on function public.get_my_tournament_room_access(uuid) to authenticated;

notify pgrst, 'reload schema';
