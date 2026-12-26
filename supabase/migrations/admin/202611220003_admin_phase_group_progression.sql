-- Admin: connect groups to phases, advance qualifiers, and manage league merge groups.
-- Requires admin/202611220002_admin_tournament_group_results.sql.

alter table public.tournament_phases
  add column if not exists advancing_slots integer not null default 0
    check (advancing_slots >= 0);

alter table public.tournament_groups
  add column if not exists phase_id uuid references public.tournament_phases(id) on delete cascade,
  add column if not exists advancing_slots integer not null default 0
    check (advancing_slots >= 0);

alter table public.tournament_groups
  drop constraint if exists tournament_groups_order_unique;

create unique index if not exists tournament_groups_phase_order_unique
  on public.tournament_groups (phase_id, group_order)
  where phase_id is not null;
create unique index if not exists tournament_groups_room_order_unique
  on public.tournament_groups (tournament_id, group_order)
  where phase_id is null;
alter table public.tournament_groups
  add constraint tournament_groups_id_phase_unique unique (id, phase_id);

do $$
begin
  update public.tournament_groups as groups
  set phase_id = (
    select phase.id
    from public.tournament_phases as phase
    where phase.tournament_id = groups.tournament_id
      and phase.phase_type = 'qualify'
    order by phase.phase_order
    limit 1
  )
  where groups.phase_id is null
    and exists (
      select 1
      from public.tournaments as tournament
      where tournament.id = groups.tournament_id
        and tournament.category not in ('Blast', 'Scrim')
    );
end;
$$;

create table if not exists public.tournament_phase_group_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  phase_id uuid not null references public.tournament_phases(id) on delete cascade,
  group_id uuid not null,
  registration_id uuid not null references public.tournament_registrations(id) on delete cascade,
  source_phase_id uuid references public.tournament_phases(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint tournament_phase_group_entries_phase_registration_unique
    unique (phase_id, registration_id),
  constraint tournament_phase_group_entries_group_registration_unique
    unique (group_id, registration_id),
  constraint tournament_phase_group_entries_group_fk
    foreign key (group_id, phase_id)
    references public.tournament_groups(id, phase_id)
    on delete cascade
);

create index if not exists tournament_phase_group_entries_group_idx
  on public.tournament_phase_group_entries (group_id, created_at);
create index if not exists tournament_phase_group_entries_phase_idx
  on public.tournament_phase_group_entries (phase_id, registration_id);

alter table public.tournament_phase_group_entries enable row level security;
revoke all on public.tournament_phase_group_entries from public, anon, authenticated;
revoke all on function public.assign_tournament_registration_group(uuid, uuid, uuid)
  from public, anon, authenticated;

insert into public.tournament_phase_group_entries (
  tournament_id, phase_id, group_id, registration_id
)
select
  groups.tournament_id,
  groups.phase_id,
  groups.id,
  registrations.id
from public.tournament_registrations as registrations
join public.tournament_groups as groups
  on groups.id = registrations.tournament_group_id
where groups.phase_id is not null
on conflict (phase_id, registration_id) do nothing;

create table if not exists public.tournament_phase_merges (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  phase_id uuid not null references public.tournament_phases(id) on delete cascade,
  group_a_id uuid not null,
  group_b_id uuid not null,
  merge_name text not null check (length(btrim(merge_name)) between 1 and 80),
  merge_order integer not null check (merge_order > 0),
  scheduled_at timestamptz,
  room_id text,
  room_password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_phase_merges_group_pair_check check (group_a_id <> group_b_id),
  constraint tournament_phase_merges_order_unique unique (phase_id, merge_order),
  constraint tournament_phase_merges_pair_unique unique (phase_id, group_a_id, group_b_id),
  constraint tournament_phase_merges_id_phase_unique unique (id, phase_id),
  constraint tournament_phase_merges_group_a_fk
    foreign key (group_a_id, phase_id)
    references public.tournament_groups(id, phase_id)
    on delete cascade,
  constraint tournament_phase_merges_group_b_fk
    foreign key (group_b_id, phase_id)
    references public.tournament_groups(id, phase_id)
    on delete cascade,
  constraint tournament_phase_merges_room_check check (
    (room_id is null and room_password is null)
    or (
      nullif(btrim(room_id), '') is not null
      and nullif(btrim(room_password), '') is not null
      and length(room_id) <= 120
      and length(room_password) <= 120
    )
  )
);

create index if not exists tournament_phase_merges_phase_order_idx
  on public.tournament_phase_merges (phase_id, merge_order);

alter table public.tournament_phase_merges enable row level security;
revoke all on public.tournament_phase_merges from public, anon, authenticated;

drop trigger if exists tournament_phase_merges_set_updated_at
  on public.tournament_phase_merges;
create trigger tournament_phase_merges_set_updated_at
before update on public.tournament_phase_merges
for each row execute function private.set_updated_at();

alter table public.tournament_group_matches
  alter column group_id drop not null,
  add column if not exists merge_id uuid
    references public.tournament_phase_merges(id) on delete cascade;
alter table public.tournament_group_matches
  add constraint tournament_group_matches_scope_check
  check ((group_id is not null and merge_id is null) or (group_id is null and merge_id is not null));
alter table public.tournament_group_matches
  add constraint tournament_group_matches_id_merge_unique unique (id, merge_id);

create unique index if not exists tournament_group_matches_merge_number_unique
  on public.tournament_group_matches (merge_id, match_number)
  where merge_id is not null;

alter table public.tournament_group_match_results
  alter column group_id drop not null,
  add column if not exists merge_id uuid;
alter table public.tournament_group_match_results
  add constraint tournament_group_match_results_scope_check
  check ((group_id is not null and merge_id is null) or (group_id is null and merge_id is not null));
alter table public.tournament_group_match_results
  add constraint tournament_group_match_results_match_merge_fk
  foreign key (match_id, merge_id)
  references public.tournament_group_matches(id, merge_id)
  on delete cascade;

create or replace function private.assign_registration_to_initial_qualify_group(
  p_registration_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament_id uuid;
  v_phase_id uuid;
  v_group_id uuid;
begin
  select registration.tournament_id
  into v_tournament_id
  from public.tournament_registrations as registration
  where registration.id = p_registration_id;
  if not found then
    return;
  end if;

  select phase.id
  into v_phase_id
  from public.tournament_phases as phase
  where phase.tournament_id = v_tournament_id
    and phase.phase_type = 'qualify'
  order by phase.phase_order
  limit 1;
  if v_phase_id is null then
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament_id::text, 0)
  );

  select groups.id
  into v_group_id
  from public.tournament_groups as groups
  where groups.phase_id = v_phase_id
    and (
      select count(*)
      from public.tournament_phase_group_entries as entries
      where entries.group_id = groups.id
    ) < groups.capacity
  order by (
    select count(*)
    from public.tournament_phase_group_entries as entries
    where entries.group_id = groups.id
  ), groups.group_order
  limit 1;
  if v_group_id is null then
    return;
  end if;

  insert into public.tournament_phase_group_entries (
    tournament_id, phase_id, group_id, registration_id
  )
  values (v_tournament_id, v_phase_id, v_group_id, p_registration_id)
  on conflict (phase_id, registration_id) do nothing;

  update public.tournament_registrations
  set tournament_group_id = v_group_id
  where id = p_registration_id;
end;
$$;

revoke all on function private.assign_registration_to_initial_qualify_group(uuid)
  from public, anon, authenticated;

create or replace function private.assign_new_registration_to_initial_qualify_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assign_registration_to_initial_qualify_group(new.id);
  return new;
end;
$$;

revoke all on function private.assign_new_registration_to_initial_qualify_group()
  from public, anon, authenticated;
drop trigger if exists tournament_registration_assign_initial_qualify_group
  on public.tournament_registrations;
create trigger tournament_registration_assign_initial_qualify_group
after insert on public.tournament_registrations
for each row execute function private.assign_new_registration_to_initial_qualify_group();

create or replace function private.rebalance_initial_qualify_groups(
  p_tournament_id uuid,
  p_phase_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_registration record;
  v_group_id uuid;
begin
  if exists (
    select 1
    from public.tournament_group_matches as matches
    join public.tournament_groups as groups on groups.id = matches.group_id
    where groups.phase_id = p_phase_id
  ) then
    raise exception 'Initial phase groups cannot be rebalanced after results are entered';
  end if;

  delete from public.tournament_phase_group_entries
  where phase_id = p_phase_id;
  update public.tournament_registrations
  set tournament_group_id = null
  where tournament_id = p_tournament_id
    and tournament_group_id in (
      select id from public.tournament_groups where phase_id = p_phase_id
    );

  for v_registration in
    select registrations.id
    from public.tournament_registrations as registrations
    where registrations.tournament_id = p_tournament_id
    order by registrations.created_at, registrations.id
  loop
    select groups.id
    into v_group_id
    from public.tournament_groups as groups
    where groups.phase_id = p_phase_id
      and (
        select count(*)
        from public.tournament_phase_group_entries as entries
        where entries.group_id = groups.id
      ) < groups.capacity
    order by (
      select count(*)
      from public.tournament_phase_group_entries as entries
      where entries.group_id = groups.id
    ), groups.group_order
    limit 1;
    if v_group_id is null then
      exit;
    end if;

    insert into public.tournament_phase_group_entries (
      tournament_id, phase_id, group_id, registration_id
    )
    values (p_tournament_id, p_phase_id, v_group_id, v_registration.id);
    update public.tournament_registrations
    set tournament_group_id = v_group_id
    where id = v_registration.id;
  end loop;
end;
$$;

revoke all on function private.rebalance_initial_qualify_groups(uuid, uuid)
  from public, anon, authenticated;

do $$
declare
  v_phase record;
begin
  for v_phase in
    select phase.id as phase_id, phase.tournament_id
    from public.tournament_phases as phase
    where phase.phase_type = 'qualify'
      and phase.phase_order = (
        select min(first_phase.phase_order)
        from public.tournament_phases as first_phase
        where first_phase.tournament_id = phase.tournament_id
          and first_phase.phase_type = 'qualify'
      )
      and exists (
        select 1 from public.tournament_groups as groups
        where groups.phase_id = phase.id
      )
      and not exists (
        select 1
        from public.tournament_groups as groups
        join public.tournament_group_matches as matches on matches.group_id = groups.id
        where groups.phase_id = phase.id
      )
  loop
    perform private.rebalance_initial_qualify_groups(v_phase.tournament_id, v_phase.phase_id);
  end loop;
end;
$$;

create or replace function private.tournament_group_standings(p_group_id uuid)
returns table (
  rank integer,
  registration_id uuid,
  team_name text,
  position_points integer,
  kill_points integer,
  total_points integer,
  booyah_count integer,
  last_match_position_points integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with match_points as (
    select
      matches.match_number,
      results.registration_id,
      registrations.team_snapshot->>'team_name' as team_name,
      results.team_position,
      case results.team_position
        when 1 then 12 when 2 then 9 when 3 then 8 when 4 then 7
        when 5 then 6 when 6 then 5 when 7 then 4 when 8 then 3
        when 9 then 2 when 10 then 1 else 0
      end as placement_points,
      results.player_1_kills + results.player_2_kills
        + results.player_3_kills + results.player_4_kills as kills
    from public.tournament_group_matches as matches
    join public.tournament_group_match_results as results
      on results.match_id = matches.id
    join public.tournament_registrations as registrations
      on registrations.id = results.registration_id
    where matches.group_id = p_group_id
  ),
  totals as (
    select
      registration_id,
      team_name,
      sum(placement_points)::integer as placement_points,
      sum(kills)::integer as kills,
      sum(placement_points + kills)::integer as total_points,
      count(*) filter (where team_position = 1)::integer as booyahs,
      max(placement_points) filter (
        where match_number = (select max(match_number) from match_points)
      )::integer as last_placement_points
    from match_points
    group by registration_id, team_name
  )
  select
    row_number() over (
      order by total_points desc, booyahs desc, kills desc,
        last_placement_points desc, team_name asc, registration_id asc
    )::integer,
    totals.registration_id,
    totals.team_name,
    totals.placement_points,
    totals.kills,
    totals.total_points,
    totals.booyahs,
    totals.last_placement_points
  from totals
$$;

revoke all on function private.tournament_group_standings(uuid)
  from public, anon, authenticated;

create or replace function private.tournament_league_standings(p_phase_id uuid)
returns table (
  rank integer,
  registration_id uuid,
  team_name text,
  position_points integer,
  kill_points integer,
  total_points integer,
  booyah_count integer,
  last_match_position_points integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with match_points as (
    select
      merges.merge_order,
      matches.match_number,
      results.registration_id,
      registrations.team_snapshot->>'team_name' as team_name,
      results.team_position,
      case results.team_position
        when 1 then 12 when 2 then 9 when 3 then 8 when 4 then 7
        when 5 then 6 when 6 then 5 when 7 then 4 when 8 then 3
        when 9 then 2 when 10 then 1 else 0
      end as placement_points,
      results.player_1_kills + results.player_2_kills
        + results.player_3_kills + results.player_4_kills as kills
    from public.tournament_phase_merges as merges
    join public.tournament_group_matches as matches on matches.merge_id = merges.id
    join public.tournament_group_match_results as results on results.match_id = matches.id
    join public.tournament_registrations as registrations
      on registrations.id = results.registration_id
    where merges.phase_id = p_phase_id
  ),
  ranked_match_points as (
    select
      match_points.*,
      row_number() over (
        partition by registration_id
        order by merge_order desc, match_number desc
      ) as team_match_order
    from match_points
  ),
  totals as (
    select
      registration_id,
      team_name,
      sum(placement_points)::integer as placement_points,
      sum(kills)::integer as kills,
      sum(placement_points + kills)::integer as total_points,
      count(*) filter (where team_position = 1)::integer as booyahs,
      max(placement_points) filter (where team_match_order = 1)::integer
        as last_placement_points
    from ranked_match_points
    group by registration_id, team_name
  )
  select
    row_number() over (
      order by total_points desc, booyahs desc, kills desc,
        last_placement_points desc nulls last, team_name asc, registration_id asc
    )::integer,
    totals.registration_id,
    totals.team_name,
    totals.placement_points,
    totals.kills,
    totals.total_points,
    totals.booyahs,
    totals.last_placement_points
  from totals
$$;

revoke all on function private.tournament_league_standings(uuid)
  from public, anon, authenticated;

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

  select phase.id, phase.phase_order
  into v_next_phase_id, v_next_order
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

  select coalesce(sum(groups.capacity), 0)
  into v_target_capacity
  from public.tournament_groups as groups
  where groups.phase_id = v_next_phase_id;
  if v_target_capacity = 0 then
    return;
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
  if v_qualified_count = 0 then
    return;
  end if;
  if v_target_capacity < v_qualified_count then
    return;
  end if;

  delete from public.tournament_phase_group_entries as entries
  using public.tournament_phases as phases
  where entries.phase_id = phases.id
    and phases.tournament_id = v_tournament_id
    and phases.phase_order >= v_next_order;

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

drop function if exists public.create_tournament_group(uuid, text, integer);
create or replace function public.create_tournament_group(
  p_tournament_id uuid,
  p_phase_id uuid,
  p_group_name text,
  p_capacity integer,
  p_advancing_slots integer
)
returns table (id uuid, phase_id uuid, group_name text, group_order integer, capacity integer, advancing_slots integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_status text;
  v_team_slots integer;
  v_phase_order integer;
  v_group_order integer;
  v_initial_phase_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to create tournament groups'
      using errcode = '42501';
  end if;
  if nullif(btrim(p_group_name), '') is null or length(btrim(p_group_name)) > 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;
  if p_capacity is null or p_capacity < 1 or p_capacity > 10000
    or p_advancing_slots is null or p_advancing_slots < 0
    or p_advancing_slots > p_capacity then
    raise exception 'Group capacity and advancing team count are invalid';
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

  select phase.phase_order
  into v_phase_order
  from public.tournament_phases as phase
  where phase.id = p_phase_id and phase.tournament_id = p_tournament_id;
  if not found or v_phase_order is null then
    raise exception 'Choose a phase belonging to this tournament';
  end if;
  if exists (
    select 1
    from public.tournament_phases as phase
    join public.tournament_phase_merges as merges on merges.phase_id = phase.id
    join public.tournament_group_matches as matches on matches.merge_id = merges.id
    where phase.id = p_phase_id
  ) then
    raise exception 'League groups cannot change after merge results are entered';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );
  select coalesce(max(groups.group_order), 0) + 1
  into v_group_order
  from public.tournament_groups as groups
  where groups.phase_id = p_phase_id;

  return query
  insert into public.tournament_groups as groups (
    tournament_id, phase_id, group_name, group_order, capacity, advancing_slots
  )
  values (
    p_tournament_id, p_phase_id, btrim(p_group_name), v_group_order,
    p_capacity, p_advancing_slots
  )
  returning groups.id, groups.phase_id, groups.group_name, groups.group_order,
    groups.capacity, groups.advancing_slots;

  select phase.id
  into v_initial_phase_id
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id and phase.phase_type = 'qualify'
  order by phase.phase_order
  limit 1;
  if p_phase_id = v_initial_phase_id then
    perform private.rebalance_initial_qualify_groups(p_tournament_id, p_phase_id);
  else
    perform private.advance_tournament_phase((
      select phase.id
      from public.tournament_phases as phase
      where phase.tournament_id = p_tournament_id
        and phase.phase_order < v_phase_order
      order by phase.phase_order desc
      limit 1
    ));
  end if;
end;
$$;

revoke all on function public.create_tournament_group(uuid, uuid, text, integer, integer)
  from public, anon;
grant execute on function public.create_tournament_group(uuid, uuid, text, integer, integer)
  to authenticated;

drop function if exists public.update_tournament_group(uuid, uuid, text, timestamptz, text, text);
create or replace function public.update_tournament_group(
  p_tournament_id uuid,
  p_group_id uuid,
  p_group_name text,
  p_scheduled_at timestamptz,
  p_room_id text,
  p_room_password text,
  p_advancing_slots integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean_room_id text := nullif(btrim(p_room_id), '');
  v_clean_room_password text := nullif(btrim(p_room_password), '');
  v_capacity integer;
  v_phase_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament groups'
      using errcode = '42501';
  end if;
  if nullif(btrim(p_group_name), '') is null or length(btrim(p_group_name)) > 80
    or length(coalesce(v_clean_room_id, '')) > 120
    or length(coalesce(v_clean_room_password, '')) > 120
    or (v_clean_room_id is null) <> (v_clean_room_password is null) then
    raise exception 'Group name or room credentials are invalid';
  end if;

  select groups.capacity, groups.phase_id
  into v_capacity, v_phase_id
  from public.tournament_groups as groups
  where groups.id = p_group_id and groups.tournament_id = p_tournament_id
  for update;
  if not found then
    raise exception 'Tournament group not found';
  end if;
  if p_advancing_slots < 0 or p_advancing_slots > v_capacity then
    raise exception 'Advancing team count must be between zero and group capacity';
  end if;
  update public.tournament_groups
  set group_name = btrim(p_group_name),
      scheduled_at = p_scheduled_at,
      room_id = v_clean_room_id,
      room_password = v_clean_room_password,
      advancing_slots = p_advancing_slots
  where id = p_group_id;

  if v_phase_id is not null then
    perform private.advance_tournament_phase(v_phase_id);
  end if;
end;
$$;

revoke all on function public.update_tournament_group(uuid, uuid, text, timestamptz, text, text, integer)
  from public, anon;
grant execute on function public.update_tournament_group(uuid, uuid, text, timestamptz, text, text, integer)
  to authenticated;

drop function if exists public.get_tournament_group_control(uuid);
create function public.get_tournament_group_control(p_tournament_id uuid)
returns table (
  id uuid,
  phase_id uuid,
  group_name text,
  group_order integer,
  capacity integer,
  advancing_slots integer,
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
    groups.phase_id,
    groups.group_name,
    groups.group_order,
    groups.capacity,
    groups.advancing_slots,
    groups.scheduled_at,
    groups.room_id,
    groups.room_password,
    coalesce(
      array_agg(registrations.team_snapshot->>'team_name' order by registrations.created_at)
        filter (where registrations.id is not null),
      array[]::text[]
    )
  from public.tournament_groups as groups
  left join public.tournament_phase_group_entries as entries
    on entries.group_id = groups.id
  left join public.tournament_registrations as registrations
    on registrations.id = entries.registration_id
    or (groups.phase_id is null and registrations.tournament_group_id = groups.id)
  where groups.tournament_id = p_tournament_id
  group by groups.id
  order by groups.phase_id nulls first, groups.group_order;
end;
$$;

revoke all on function public.get_tournament_group_control(uuid) from public, anon;
grant execute on function public.get_tournament_group_control(uuid) to authenticated;

drop function if exists public.get_tournament_group_assignments(uuid);
create function public.get_tournament_group_assignments(p_tournament_id uuid)
returns table (registration_id uuid, team_name text, phase_id uuid, group_id uuid)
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
  select assignments.registration_id, assignments.team_name,
    assignments.phase_id, assignments.group_id
  from (
    select
      registrations.id as registration_id,
      registrations.team_snapshot->>'team_name' as team_name,
      entries.phase_id,
      entries.group_id,
      registrations.created_at
    from public.tournament_phase_group_entries as entries
    join public.tournament_registrations as registrations
      on registrations.id = entries.registration_id
    where entries.tournament_id = p_tournament_id
    union all
    select
      registrations.id,
      registrations.team_snapshot->>'team_name',
      initial_phase.id,
      null::uuid,
      registrations.created_at
    from public.tournament_registrations as registrations
    join public.tournament_phases as initial_phase
      on initial_phase.tournament_id = registrations.tournament_id
     and initial_phase.phase_type = 'qualify'
     and initial_phase.phase_order = (
       select min(first_phase.phase_order)
       from public.tournament_phases as first_phase
       where first_phase.tournament_id = registrations.tournament_id
         and first_phase.phase_type = 'qualify'
     )
    where registrations.tournament_id = p_tournament_id
      and not exists (
        select 1
        from public.tournament_phase_group_entries as entries
        where entries.phase_id = initial_phase.id
          and entries.registration_id = registrations.id
      )
    union all
    select
      registrations.id,
      registrations.team_snapshot->>'team_name',
      null::uuid,
      registrations.tournament_group_id,
      registrations.created_at
    from public.tournament_registrations as registrations
    join public.tournaments as tournament on tournament.id = registrations.tournament_id
    where registrations.tournament_id = p_tournament_id
      and tournament.category in ('Blast', 'Scrim')
  ) as assignments
  order by assignments.phase_id nulls first, assignments.created_at, assignments.registration_id;
end;
$$;

revoke all on function public.get_tournament_group_assignments(uuid) from public, anon;
grant execute on function public.get_tournament_group_assignments(uuid) to authenticated;

create or replace function public.create_tournament_phase_merge(
  p_phase_id uuid,
  p_group_a_id uuid,
  p_group_b_id uuid,
  p_merge_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament_id uuid;
  v_phase_type text;
  v_merge_order integer;
  v_merge_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to create league merge groups'
      using errcode = '42501';
  end if;
  if p_group_a_id = p_group_b_id or nullif(btrim(p_merge_name), '') is null
    or length(btrim(p_merge_name)) > 80 then
    raise exception 'Choose two different groups and enter a valid merge name';
  end if;

  select phase.tournament_id, phase.phase_type
  into v_tournament_id, v_phase_type
  from public.tournament_phases as phase
  where phase.id = p_phase_id
  for update;
  if not found or v_phase_type <> 'league' then
    raise exception 'Merge groups can only be created for a League Stage';
  end if;
  if not exists (
    select 1 from public.tournament_groups
    where id = p_group_a_id and phase_id = p_phase_id
  ) or not exists (
    select 1 from public.tournament_groups
    where id = p_group_b_id and phase_id = p_phase_id
  ) then
    raise exception 'Both groups must belong to this League Stage';
  end if;
  if exists (
    select 1 from public.tournament_phase_merges as merges
    where merges.phase_id = p_phase_id
      and (
        (merges.group_a_id = p_group_a_id and merges.group_b_id = p_group_b_id)
        or (merges.group_a_id = p_group_b_id and merges.group_b_id = p_group_a_id)
      )
  ) then
    raise exception 'This group pairing already exists';
  end if;
  select coalesce(max(merge_order), 0) + 1
  into v_merge_order
  from public.tournament_phase_merges
  where phase_id = p_phase_id;

  insert into public.tournament_phase_merges (
    tournament_id, phase_id, group_a_id, group_b_id, merge_name, merge_order
  )
  values (
    v_tournament_id, p_phase_id, p_group_a_id, p_group_b_id,
    btrim(p_merge_name), v_merge_order
  )
  returning id into v_merge_id;
  return v_merge_id;
end;
$$;

revoke all on function public.create_tournament_phase_merge(uuid, uuid, uuid, text)
  from public, anon;
grant execute on function public.create_tournament_phase_merge(uuid, uuid, uuid, text)
  to authenticated;

create or replace function public.update_tournament_phase_merge(
  p_tournament_id uuid,
  p_merge_id uuid,
  p_merge_name text,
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
  v_room_id text := nullif(btrim(p_room_id), '');
  v_room_password text := nullif(btrim(p_room_password), '');
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to update league merge groups'
      using errcode = '42501';
  end if;
  if nullif(btrim(p_merge_name), '') is null or length(btrim(p_merge_name)) > 80
    or length(coalesce(v_room_id, '')) > 120
    or length(coalesce(v_room_password, '')) > 120
    or (v_room_id is null) <> (v_room_password is null) then
    raise exception 'Merge name or room credentials are invalid';
  end if;
  if exists (select 1 from public.tournament_group_matches where merge_id = p_merge_id)
    and exists (
      select 1 from public.tournament_phase_merges
      where id = p_merge_id and merge_name is distinct from btrim(p_merge_name)
    ) then
    raise exception 'Merge name cannot change after results are entered';
  end if;

  update public.tournament_phase_merges
  set merge_name = btrim(p_merge_name),
      scheduled_at = p_scheduled_at,
      room_id = v_room_id,
      room_password = v_room_password
  where id = p_merge_id and tournament_id = p_tournament_id;
  if not found then
    raise exception 'League merge group not found';
  end if;
end;
$$;

revoke all on function public.update_tournament_phase_merge(uuid, uuid, text, timestamptz, text, text)
  from public, anon;
grant execute on function public.update_tournament_phase_merge(uuid, uuid, text, timestamptz, text, text)
  to authenticated;

create or replace function public.get_tournament_phase_merge_control(p_phase_id uuid)
returns table (
  id uuid,
  phase_id uuid,
  merge_name text,
  merge_order integer,
  group_a_id uuid,
  group_a_name text,
  group_b_id uuid,
  group_b_name text,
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
    raise exception 'Admin, Founder or Moderator role required to view league merge groups'
      using errcode = '42501';
  end if;

  return query
  select
    merges.id,
    merges.phase_id,
    merges.merge_name,
    merges.merge_order,
    group_a.id,
    group_a.group_name,
    group_b.id,
    group_b.group_name,
    merges.scheduled_at,
    merges.room_id,
    merges.room_password,
    coalesce(
      array_agg(distinct registrations.team_snapshot->>'team_name')
        filter (where registrations.id is not null),
      array[]::text[]
    )
  from public.tournament_phase_merges as merges
  join public.tournament_groups as group_a on group_a.id = merges.group_a_id
  join public.tournament_groups as group_b on group_b.id = merges.group_b_id
  left join public.tournament_phase_group_entries as entries
    on entries.group_id in (merges.group_a_id, merges.group_b_id)
  left join public.tournament_registrations as registrations
    on registrations.id = entries.registration_id
  where merges.phase_id = p_phase_id
  group by merges.id, group_a.id, group_b.id
  order by merges.merge_order;
end;
$$;

revoke all on function public.get_tournament_phase_merge_control(uuid) from public, anon;
grant execute on function public.get_tournament_phase_merge_control(uuid) to authenticated;

create or replace function public.set_tournament_phase_advancing_slots(
  p_tournament_id uuid,
  p_phase_id uuid,
  p_advancing_slots integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phase_type text;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to update phase settings'
      using errcode = '42501';
  end if;
  select phase.phase_type into v_phase_type
  from public.tournament_phases as phase
  where phase.id = p_phase_id and phase.tournament_id = p_tournament_id;
  if not found or v_phase_type <> 'league' then
    raise exception 'Only a League Stage has a phase-wide advancing team count';
  end if;
  if p_advancing_slots < 0 or p_advancing_slots > 10000 then
    raise exception 'League advancing team count must be between 0 and 10,000';
  end if;
  update public.tournament_phases
  set advancing_slots = p_advancing_slots
  where id = p_phase_id;
  perform private.advance_tournament_phase(p_phase_id);
end;
$$;

revoke all on function public.set_tournament_phase_advancing_slots(uuid, uuid, integer)
  from public, anon;
grant execute on function public.set_tournament_phase_advancing_slots(uuid, uuid, integer)
  to authenticated;

create or replace function public.publish_tournament_group_results(
  p_group_id uuid,
  p_matches jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match jsonb;
  v_tournament_id uuid;
  v_phase_id uuid;
  v_team_count integer;
  v_match_number integer := 0;
  v_match_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to publish tournament results'
      using errcode = '42501';
  end if;
  if p_matches is null or pg_catalog.jsonb_typeof(p_matches) <> 'array'
    or pg_catalog.jsonb_array_length(p_matches) not between 1 and 50 then
    raise exception 'Enter results for at least one match and no more than 50 matches';
  end if;

  select groups.tournament_id, groups.phase_id
  into v_tournament_id, v_phase_id
  from public.tournament_groups as groups
  where groups.id = p_group_id
  for update;
  if not found then
    raise exception 'Tournament group not found';
  end if;
  if v_phase_id is null then
    select count(*) into v_team_count
    from public.tournament_registrations
    where tournament_group_id = p_group_id;
  else
    if exists (
      select 1 from public.tournament_phases
      where id = v_phase_id and phase_type = 'league'
    ) then
      raise exception 'Enter League Stage results through its merge groups';
    end if;
    select count(*) into v_team_count
    from public.tournament_phase_group_entries
    where group_id = p_group_id;
  end if;
  if v_team_count <> 12 then
    raise exception 'A match result requires exactly 12 teams assigned to this group';
  end if;

  delete from public.tournament_group_matches where group_id = p_group_id;
  for v_match in select value from pg_catalog.jsonb_array_elements(p_matches)
  loop
    v_match_number := v_match_number + 1;
    if pg_catalog.jsonb_typeof(v_match) <> 'object'
      or coalesce(v_match->>'match_number', '') !~ '^[0-9]+$'
      or (v_match->>'match_number')::integer <> v_match_number
      or pg_catalog.jsonb_typeof(v_match->'teams') <> 'array'
      or pg_catalog.jsonb_array_length(v_match->'teams') <> 12 then
      raise exception 'Each match must contain exactly 12 teams in match-number order';
    end if;

    insert into public.tournament_group_matches (group_id, match_number)
    values (p_group_id, v_match_number)
    returning id into v_match_id;

    insert into public.tournament_group_match_results (
      match_id, group_id, registration_id, team_position,
      player_1_kills, player_2_kills, player_3_kills, player_4_kills
    )
    select
      v_match_id, p_group_id, (team_result->>'registration_id')::uuid,
      (team_result->>'position')::integer,
      (team_result->>'player_1_kills')::integer,
      (team_result->>'player_2_kills')::integer,
      (team_result->>'player_3_kills')::integer,
      (team_result->>'player_4_kills')::integer
    from pg_catalog.jsonb_array_elements(v_match->'teams') as team_entries(team_result)
    where pg_catalog.jsonb_typeof(team_result) = 'object'
      and coalesce(team_result->>'registration_id', '') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      and coalesce(team_result->>'position', '') ~ '^(?:[1-9]|1[0-2])$'
      and coalesce(team_result->>'player_1_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_2_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_3_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_4_kills', '') ~ '^[0-9]{1,4}$'
      and (
        (v_phase_id is not null and exists (
          select 1 from public.tournament_phase_group_entries as entries
          where entries.group_id = p_group_id
            and entries.registration_id = (team_result->>'registration_id')::uuid
        ))
        or (v_phase_id is null and exists (
          select 1 from public.tournament_registrations as registrations
          where registrations.id = (team_result->>'registration_id')::uuid
            and registrations.tournament_group_id = p_group_id
        ))
      );
    if not found or (
      select count(*) from public.tournament_group_match_results
      where match_id = v_match_id
    ) <> 12 then
      raise exception 'Every match needs valid results for all 12 teams in this group';
    end if;
  end loop;

  if v_phase_id is not null then
    perform private.advance_tournament_phase(v_phase_id);
  end if;
end;
$$;

revoke all on function public.publish_tournament_group_results(uuid, jsonb)
  from public, anon;
grant execute on function public.publish_tournament_group_results(uuid, jsonb)
  to authenticated;

create or replace function public.publish_tournament_merge_results(
  p_merge_id uuid,
  p_matches jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match jsonb;
  v_phase_id uuid;
  v_team_count integer;
  v_match_number integer := 0;
  v_match_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to publish league results'
      using errcode = '42501';
  end if;
  if p_matches is null or pg_catalog.jsonb_typeof(p_matches) <> 'array'
    or pg_catalog.jsonb_array_length(p_matches) not between 1 and 50 then
    raise exception 'Enter results for at least one match and no more than 50 matches';
  end if;

  select merges.phase_id into v_phase_id
  from public.tournament_phase_merges as merges
  where merges.id = p_merge_id
  for update;
  if not found then
    raise exception 'League merge group not found';
  end if;

  select count(*) into v_team_count
  from public.tournament_phase_group_entries as entries
  join public.tournament_phase_merges as merges
    on merges.phase_id = entries.phase_id
   and entries.group_id in (merges.group_a_id, merges.group_b_id)
  where merges.id = p_merge_id;
  if v_team_count <> 12 then
    raise exception 'A league merge result requires exactly 12 teams across its two groups';
  end if;

  delete from public.tournament_group_matches where merge_id = p_merge_id;
  for v_match in select value from pg_catalog.jsonb_array_elements(p_matches)
  loop
    v_match_number := v_match_number + 1;
    if pg_catalog.jsonb_typeof(v_match) <> 'object'
      or coalesce(v_match->>'match_number', '') !~ '^[0-9]+$'
      or (v_match->>'match_number')::integer <> v_match_number
      or pg_catalog.jsonb_typeof(v_match->'teams') <> 'array'
      or pg_catalog.jsonb_array_length(v_match->'teams') <> 12 then
      raise exception 'Each league match must contain exactly 12 teams in match-number order';
    end if;

    insert into public.tournament_group_matches (merge_id, match_number)
    values (p_merge_id, v_match_number)
    returning id into v_match_id;

    insert into public.tournament_group_match_results (
      match_id, merge_id, registration_id, team_position,
      player_1_kills, player_2_kills, player_3_kills, player_4_kills
    )
    select
      v_match_id, p_merge_id, (team_result->>'registration_id')::uuid,
      (team_result->>'position')::integer,
      (team_result->>'player_1_kills')::integer,
      (team_result->>'player_2_kills')::integer,
      (team_result->>'player_3_kills')::integer,
      (team_result->>'player_4_kills')::integer
    from pg_catalog.jsonb_array_elements(v_match->'teams') as team_entries(team_result)
    where pg_catalog.jsonb_typeof(team_result) = 'object'
      and coalesce(team_result->>'registration_id', '') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      and coalesce(team_result->>'position', '') ~ '^(?:[1-9]|1[0-2])$'
      and coalesce(team_result->>'player_1_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_2_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_3_kills', '') ~ '^[0-9]{1,4}$'
      and coalesce(team_result->>'player_4_kills', '') ~ '^[0-9]{1,4}$'
      and exists (
        select 1
        from public.tournament_phase_group_entries as entries
        join public.tournament_phase_merges as merges
          on merges.phase_id = entries.phase_id
         and entries.group_id in (merges.group_a_id, merges.group_b_id)
        where merges.id = p_merge_id
          and entries.registration_id = (team_result->>'registration_id')::uuid
      );
    if not found or (
      select count(*) from public.tournament_group_match_results
      where match_id = v_match_id
    ) <> 12 then
      raise exception 'Every league match needs valid results for all 12 teams in this merge group';
    end if;
  end loop;

  perform private.advance_tournament_phase(v_phase_id);
end;
$$;

revoke all on function public.publish_tournament_merge_results(uuid, jsonb)
  from public, anon;
grant execute on function public.publish_tournament_merge_results(uuid, jsonb)
  to authenticated;

create or replace function public.get_tournament_phase_merge_results(p_merge_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_matches jsonb;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to view league results'
      using errcode = '42501';
  end if;
  if not exists (select 1 from public.tournament_phase_merges where id = p_merge_id) then
    raise exception 'League merge group not found';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'match_number', matches.match_number,
        'published_at', matches.published_at,
        'teams', (
          select coalesce(
            pg_catalog.jsonb_agg(
              pg_catalog.jsonb_build_object(
                'registration_id', results.registration_id,
                'team_name', registrations.team_snapshot->>'team_name',
                'position', results.team_position,
                'player_1_kills', results.player_1_kills,
                'player_2_kills', results.player_2_kills,
                'player_3_kills', results.player_3_kills,
                'player_4_kills', results.player_4_kills
              ) order by results.team_position
            ), '[]'::jsonb
          )
          from public.tournament_group_match_results as results
          join public.tournament_registrations as registrations
            on registrations.id = results.registration_id
          where results.match_id = matches.id
        )
      ) order by matches.match_number
    ), '[]'::jsonb
  )
  into v_matches
  from public.tournament_group_matches as matches
  where matches.merge_id = p_merge_id;

  return pg_catalog.jsonb_build_object('matches', v_matches);
end;
$$;

revoke all on function public.get_tournament_phase_merge_results(uuid) from public, anon;
grant execute on function public.get_tournament_phase_merge_results(uuid) to authenticated;

create or replace function public.get_tournament_phase_standings(p_phase_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_phase_type text;
  v_complete boolean;
  v_standings jsonb;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to view phase standings'
      using errcode = '42501';
  end if;
  select phase.phase_type into v_phase_type
  from public.tournament_phases as phase where phase.id = p_phase_id;
  if not found then
    raise exception 'Tournament phase not found';
  end if;

  if v_phase_type = 'league' then
    select
      count(*) > 0
      and count(*) = (
        select group_count * (group_count - 1) / 2
        from (
          select count(*) as group_count
          from public.tournament_groups
          where phase_id = p_phase_id
        ) as phase_group_count
      )
      and not exists (
        select 1 from public.tournament_phase_merges as merges
        where merges.phase_id = p_phase_id
          and not exists (
            select 1 from public.tournament_group_matches as matches
            where matches.merge_id = merges.id
          )
      )
    into v_complete
    from public.tournament_phase_merges
    where phase_id = p_phase_id;

    select coalesce(
      pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'rank', standings.rank,
          'registration_id', standings.registration_id,
          'team_name', standings.team_name,
          'position_points', standings.position_points,
          'kill_points', standings.kill_points,
          'total_points', standings.total_points,
          'booyah_count', standings.booyah_count,
          'last_match_position_points', standings.last_match_position_points
        ) order by standings.rank
      ), '[]'::jsonb
    )
    into v_standings
    from private.tournament_league_standings(p_phase_id) as standings;
  else
    select
      count(*) > 0 and not exists (
        select 1 from public.tournament_groups as groups
        where groups.phase_id = p_phase_id
          and not exists (
            select 1 from public.tournament_group_matches as matches
            where matches.group_id = groups.id
          )
      )
    into v_complete
    from public.tournament_groups
    where phase_id = p_phase_id;
    select coalesce(
      pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'group_id', groups.id,
          'group_name', groups.group_name,
          'standings', (
            select coalesce(
              pg_catalog.jsonb_agg(
                pg_catalog.jsonb_build_object(
                  'rank', standings.rank,
                  'registration_id', standings.registration_id,
                  'team_name', standings.team_name,
                  'position_points', standings.position_points,
                  'kill_points', standings.kill_points,
                  'total_points', standings.total_points,
                  'booyah_count', standings.booyah_count,
                  'last_match_position_points', standings.last_match_position_points
                ) order by standings.rank
              ), '[]'::jsonb
            )
            from private.tournament_group_standings(groups.id) as standings
          )
        ) order by groups.group_order
      ), '[]'::jsonb
    )
    into v_standings
    from public.tournament_groups as groups
    where groups.phase_id = p_phase_id;
  end if;

  return pg_catalog.jsonb_build_object(
    'complete', coalesce(v_complete, false),
    'advancing_slots', (
      select phase.advancing_slots
      from public.tournament_phases as phase
      where phase.id = p_phase_id
    ),
    'standings', coalesce(v_standings, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_tournament_phase_standings(uuid) from public, anon;
grant execute on function public.get_tournament_phase_standings(uuid) to authenticated;

create or replace function public.delete_tournament_phase(p_phase_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament_id uuid;
  v_phase_type text;
  v_phase_order integer;
  v_max_order integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament phases'
      using errcode = '42501';
  end if;
  select phase.tournament_id, phase.phase_type, phase.phase_order
  into v_tournament_id, v_phase_type, v_phase_order
  from public.tournament_phases as phase
  where phase.id = p_phase_id
  for update;
  if not found then
    raise exception 'Tournament phase not found';
  end if;
  if v_phase_type = 'grand_final' then
    raise exception 'The Final phase is required and cannot be removed';
  end if;
  if exists (
    select 1
    from public.tournament_groups as groups
    join public.tournament_group_matches as matches on matches.group_id = groups.id
    join public.tournament_phases as result_phase on result_phase.id = groups.phase_id
    where result_phase.tournament_id = v_tournament_id
      and result_phase.phase_order >= v_phase_order
  ) or exists (
    select 1
    from public.tournament_phase_merges as merges
    join public.tournament_group_matches as matches on matches.merge_id = merges.id
    join public.tournament_phases as result_phase on result_phase.id = merges.phase_id
    where result_phase.tournament_id = v_tournament_id
      and result_phase.phase_order >= v_phase_order
  ) then
    raise exception 'A phase cannot be removed after it or a later phase has published results';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament_id::text, 0)
  );
  delete from public.tournament_phase_group_entries as entries
  using public.tournament_phases as phases
  where entries.phase_id = phases.id
    and phases.tournament_id = v_tournament_id
    and phases.phase_order >= v_phase_order;
  delete from public.tournament_phases where id = p_phase_id;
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

  perform private.advance_tournament_phase((
    select phase.id
    from public.tournament_phases as phase
    where phase.tournament_id = v_tournament_id
      and phase.phase_order < v_phase_order
    order by phase.phase_order desc
    limit 1
  ));
end;
$$;

revoke all on function public.delete_tournament_phase(uuid) from public, anon;
grant execute on function public.delete_tournament_phase(uuid) to authenticated;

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
