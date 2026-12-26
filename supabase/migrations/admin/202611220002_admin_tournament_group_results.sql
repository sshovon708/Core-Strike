-- Admin: publish multi-match group results and calculate tournament standings.
-- Requires admin/202611210001_admin_tournament_groups_and_rooms.sql and
-- admin/202611220001_admin_manual_tournament_group_assignment.sql.

create table if not exists public.tournament_group_matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.tournament_groups(id) on delete cascade,
  match_number integer not null check (match_number > 0),
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint tournament_group_matches_number_unique unique (group_id, match_number),
  constraint tournament_group_matches_id_group_unique unique (id, group_id)
);

create table if not exists public.tournament_group_match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.tournament_group_matches(id) on delete cascade,
  group_id uuid not null,
  registration_id uuid not null references public.tournament_registrations(id) on delete cascade,
  team_position integer not null check (team_position between 1 and 12),
  player_1_kills integer not null check (player_1_kills >= 0),
  player_2_kills integer not null check (player_2_kills >= 0),
  player_3_kills integer not null check (player_3_kills >= 0),
  player_4_kills integer not null check (player_4_kills >= 0),
  created_at timestamptz not null default now(),
  constraint tournament_group_match_results_match_group_fk
    foreign key (match_id, group_id)
    references public.tournament_group_matches(id, group_id)
    on delete cascade,
  constraint tournament_group_match_results_registration_unique
    unique (match_id, registration_id),
  constraint tournament_group_match_results_position_unique
    unique (match_id, team_position)
);

create index if not exists tournament_group_matches_group_number_idx
  on public.tournament_group_matches (group_id, match_number);
create index if not exists tournament_group_match_results_registration_idx
  on public.tournament_group_match_results (registration_id, match_id);

alter table public.tournament_group_matches enable row level security;
alter table public.tournament_group_match_results enable row level security;

revoke all on public.tournament_group_matches,
  public.tournament_group_match_results
from public, anon, authenticated;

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
  v_group_tournament_id uuid;
  v_team_count integer;
  v_match_number integer := 0;
  v_match_id uuid;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to publish tournament results'
      using errcode = '42501';
  end if;
  if p_matches is null
    or pg_catalog.jsonb_typeof(p_matches) <> 'array'
    or pg_catalog.jsonb_array_length(p_matches) not between 1 and 50 then
    raise exception 'Enter results for at least one match and no more than 50 matches';
  end if;

  select groups.tournament_id
  into v_group_tournament_id
  from public.tournament_groups as groups
  where groups.id = p_group_id
  for update;
  if not found then
    raise exception 'Tournament group not found';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_group_tournament_id::text, 0)
  );

  select count(*) into v_team_count
  from public.tournament_registrations as registrations
  where registrations.tournament_group_id = p_group_id;
  if v_team_count <> 12 then
    raise exception 'A match result requires exactly 12 teams assigned to this group';
  end if;

  delete from public.tournament_group_matches
  where group_id = p_group_id;

  for v_match in
    select value from pg_catalog.jsonb_array_elements(p_matches)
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
      match_id,
      group_id,
      registration_id,
      team_position,
      player_1_kills,
      player_2_kills,
      player_3_kills,
      player_4_kills
    )
    select
      v_match_id,
      p_group_id,
      (team_result->>'registration_id')::uuid,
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
        from public.tournament_registrations as registrations
        where registrations.id = (team_result->>'registration_id')::uuid
          and registrations.tournament_group_id = p_group_id
      );

    if not found or (
      select count(*)
      from public.tournament_group_match_results as results
      where results.match_id = v_match_id
    ) <> 12 then
      raise exception 'Every match needs valid results for all 12 teams in this group';
    end if;
  end loop;
end;
$$;

revoke all on function public.publish_tournament_group_results(uuid, jsonb)
  from public, anon;
grant execute on function public.publish_tournament_group_results(uuid, jsonb)
  to authenticated;

create or replace function public.get_tournament_group_results(p_group_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_matches jsonb;
  v_standings jsonb;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to view tournament results'
      using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.tournament_groups where id = p_group_id
  ) then
    raise exception 'Tournament group not found';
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
              )
              order by results.team_position
            ),
            '[]'::jsonb
          )
          from public.tournament_group_match_results as results
          join public.tournament_registrations as registrations
            on registrations.id = results.registration_id
          where results.match_id = matches.id
        )
      )
      order by matches.match_number
    ),
    '[]'::jsonb
  )
  into v_matches
  from public.tournament_group_matches as matches
  where matches.group_id = p_group_id;

  with match_points as (
    select
      matches.match_number,
      results.registration_id,
      registrations.team_snapshot->>'team_name' as team_name,
      results.team_position,
      case results.team_position
        when 1 then 12
        when 2 then 9
        when 3 then 8
        when 4 then 7
        when 5 then 6
        when 6 then 5
        when 7 then 4
        when 8 then 3
        when 9 then 2
        when 10 then 1
        else 0
      end as position_points,
      results.player_1_kills
        + results.player_2_kills
        + results.player_3_kills
        + results.player_4_kills as kill_points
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
      sum(position_points)::integer as position_points,
      sum(kill_points)::integer as kill_points,
      sum(position_points + kill_points)::integer as total_points,
      count(*) filter (where team_position = 1)::integer as booyah_count,
      max(position_points) filter (
        where match_number = (select max(match_number) from match_points)
      )::integer as last_match_position_points
    from match_points
    group by registration_id, team_name
  ),
  ranked as (
    select
      row_number() over (
        order by
          total_points desc,
          booyah_count desc,
          kill_points desc,
          last_match_position_points desc,
          team_name asc,
          registration_id asc
      )::integer as rank,
      totals.*
    from totals
  )
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'rank', ranked.rank,
        'registration_id', ranked.registration_id,
        'team_name', ranked.team_name,
        'position_points', ranked.position_points,
        'kill_points', ranked.kill_points,
        'total_points', ranked.total_points,
        'booyah_count', ranked.booyah_count,
        'last_match_position_points', ranked.last_match_position_points
      )
      order by ranked.rank
    ),
    '[]'::jsonb
  )
  into v_standings
  from ranked;

  return pg_catalog.jsonb_build_object(
    'matches', v_matches,
    'standings', v_standings
  );
end;
$$;

revoke all on function public.get_tournament_group_results(uuid)
  from public, anon;
grant execute on function public.get_tournament_group_results(uuid)
  to authenticated;

notify pgrst, 'reload schema';
