-- Admin: adds the ordered phase workflow for standard tournaments.
-- Requires core/202611180001, core/202611180003, and admin/202611180008.

create table if not exists public.tournament_phases (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  phase_type text not null
    check (phase_type in ('qualify', 'knockout', 'league', 'grand_final')),
  phase_name text not null check (length(btrim(phase_name)) > 0),
  phase_order integer not null check (phase_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_phases_order_unique unique (tournament_id, phase_order)
);

create unique index if not exists tournament_phases_single_league_unique
  on public.tournament_phases (tournament_id)
  where phase_type = 'league';

create unique index if not exists tournament_phases_single_final_unique
  on public.tournament_phases (tournament_id)
  where phase_type = 'grand_final';

create index if not exists tournament_phases_tournament_order_idx
  on public.tournament_phases (tournament_id, phase_order);

drop trigger if exists tournament_phases_set_updated_at on public.tournament_phases;
create trigger tournament_phases_set_updated_at
before update on public.tournament_phases
for each row execute function private.set_updated_at();

alter table public.tournament_phases enable row level security;

drop policy if exists "Tournament managers can view phase structure" on public.tournament_phases;
create policy "Tournament managers can view phase structure"
on public.tournament_phases for select
to authenticated
using ((select private.can_manage_tournaments()));

revoke all on public.tournament_phases from public, anon, authenticated;
grant select on public.tournament_phases to authenticated;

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
  v_last_type text;
  v_order integer;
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

  select category, status
  into v_category, v_status
  from public.tournaments
  where id = p_tournament_id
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

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tournament_id::text, 0)
  );

  select phase.phase_type
  into v_last_type
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id
  order by phase.phase_order desc
  limit 1;

  if v_last_type = 'grand_final' then
    raise exception 'Grand Final must remain the last phase';
  end if;
  if v_last_type is not null and (
    case v_last_type
      when 'qualify' then 1
      when 'knockout' then 2
      when 'league' then 3
      when 'grand_final' then 4
    end >
    case p_phase_type
      when 'qualify' then 1
      when 'knockout' then 2
      when 'league' then 3
      when 'grand_final' then 4
    end
  ) then
    raise exception 'Add phases in Qualify, Knockout, League, Grand Final order';
  end if;
  if p_phase_type in ('league', 'grand_final') and exists (
    select 1
    from public.tournament_phases as phase
    where phase.tournament_id = p_tournament_id
      and phase.phase_type = p_phase_type
  ) then
    raise exception 'A tournament can have only one League Stage and one Grand Final';
  end if;

  select coalesce(max(phase.phase_order), 0) + 1
  into v_order
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id;

  select count(*) + 1
  into v_type_count
  from public.tournament_phases as phase
  where phase.tournament_id = p_tournament_id
    and phase.phase_type = p_phase_type;

  v_phase_name := case p_phase_type
    when 'qualify' then 'Qualify Phase ' || v_type_count
    when 'knockout' then 'Knockout Stage ' || v_type_count
    when 'league' then 'League Stage'
    when 'grand_final' then 'Grand Final'
  end;

  return query
  insert into public.tournament_phases as phase (
    tournament_id,
    phase_type,
    phase_name,
    phase_order
  )
  values (
    p_tournament_id,
    p_phase_type,
    v_phase_name,
    v_order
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
  v_max_order integer;
begin
  if not (select private.can_manage_tournaments()) then
    raise exception 'Admin, Founder or Moderator role required to manage tournament phases'
      using errcode = '42501';
  end if;

  select tournament_id
  into v_tournament_id
  from public.tournament_phases
  where id = p_phase_id;
  if not found then
    raise exception 'Tournament phase not found';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_tournament_id::text, 0)
  );

  select tournament_id
  into v_tournament_id
  from public.tournament_phases
  where id = p_phase_id
  for update;
  if not found then
    raise exception 'Tournament phase not found';
  end if;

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
      when 'grand_final' then 'Grand Final'
    end
  from ordered_phases
  where phase.id = ordered_phases.id;
end;
$$;

revoke all on function public.delete_tournament_phase(uuid) from public, anon;
grant execute on function public.delete_tournament_phase(uuid) to authenticated;

notify pgrst, 'reload schema';
