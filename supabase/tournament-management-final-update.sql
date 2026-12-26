-- Consolidated follow-up for an installation that has already applied the
-- tournament migrations in supabase/migrations/core and supabase/migrations/admin.
-- Safe to run again. This does not delete user, profile, role, tournament, or
-- wallet data.

begin;

create table if not exists private.tournament_category_serial_counters (
  category text,
  next_serial integer not null check (next_serial > 0),
  updated_at timestamptz not null default now()
);

alter table private.tournament_category_serial_counters enable row level security;
revoke all on table private.tournament_category_serial_counters
  from public, anon, authenticated;

delete from private.tournament_category_serial_counters
where category is null;

with ranked_counters as (
  select
    ctid,
    category,
    max(next_serial) over (partition by category) as max_next_serial,
    row_number() over (
      partition by category
      order by updated_at desc nulls last, ctid desc
    ) as row_number
  from private.tournament_category_serial_counters
)
update private.tournament_category_serial_counters as counters
set next_serial = ranked_counters.max_next_serial,
    updated_at = clock_timestamp()
from ranked_counters
where counters.ctid = ranked_counters.ctid
  and ranked_counters.row_number = 1;

with ranked_counters as (
  select
    ctid,
    row_number() over (
      partition by category
      order by updated_at desc nulls last, ctid desc
    ) as row_number
  from private.tournament_category_serial_counters
)
delete from private.tournament_category_serial_counters as counters
using ranked_counters
where counters.ctid = ranked_counters.ctid
  and ranked_counters.row_number > 1;

create unique index if not exists tournament_category_serial_counters_category_final_unique
  on private.tournament_category_serial_counters (category);

update private.tournament_category_serial_counters as counters
set next_serial = greatest(counters.next_serial, serials.next_serial),
    updated_at = clock_timestamp()
from (
  select category, max(serial_number) + 1 as next_serial
  from public.tournaments
  where status <> 'draft'
    and serial_number is not null
  group by category
) as serials
where counters.category = serials.category;

insert into private.tournament_category_serial_counters (category, next_serial)
select serials.category, serials.next_serial
from (
  select category, max(serial_number) + 1 as next_serial
  from public.tournaments
  where status <> 'draft'
    and serial_number is not null
  group by category
) as serials
where not exists (
  select 1
  from private.tournament_category_serial_counters as counters
  where counters.category = serials.category
);

create or replace function private.next_tournament_serial(p_category text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serial integer;
begin
  if p_category is null or length(btrim(p_category)) = 0 then
    raise exception 'Tournament category is required';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_category, 0)
  );

  select counters.next_serial
  into v_serial
  from private.tournament_category_serial_counters as counters
  where counters.category = p_category
  for update;

  if found then
    update private.tournament_category_serial_counters
    set next_serial = v_serial + 1,
        updated_at = clock_timestamp()
    where category = p_category;
  else
    insert into private.tournament_category_serial_counters (
      category,
      next_serial
    )
    values (p_category, 2);
    v_serial := 1;
  end if;

  return v_serial;
end;
$$;

revoke all on function private.next_tournament_serial(text)
  from public, anon, authenticated;

drop policy if exists "Admins can delete draft tournaments" on public.tournaments;
drop policy if exists "Admins and Founders can delete draft tournaments" on public.tournaments;
create policy "Admins and Founders can delete draft tournaments"
on public.tournaments for delete
to authenticated
using (
  (select private.is_tournament_admin())
  and status = 'draft'
);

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
    raise exception 'Moderators can only switch between draft and open'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.guard_tournament_update()
  from public, anon, authenticated;

drop trigger if exists tournaments_guard_short_team_slots on public.tournaments;
drop function if exists private.guard_short_tournament_team_slots();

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
  on conflict (tournament_id, group_order) where phase_id is null
  do update
    set group_name = 'Tournament Room',
        capacity = excluded.capacity;

  return new;
end;
$$;

revoke all on function private.ensure_short_tournament_room_group()
  from public, anon, authenticated;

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

create or replace function public.delete_draft_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
begin
  if not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to delete draft tournaments'
      using errcode = '42501';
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

create or replace function public.archive_cancelled_tournament(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_tournament_admin()) then
    raise exception 'Admin or Founder role required to delete cancelled tournaments'
      using errcode = '42501';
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
  where phase.id = p_phase_id
    and phase.tournament_id = p_tournament_id;

  if not found or v_phase_type <> 'league' then
    raise exception 'Only a League Stage has a phase-wide advancing team count';
  end if;
  if p_advancing_slots < 0 or p_advancing_slots > 12 then
    raise exception 'League advancing team count must be between 0 and 12';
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

do $$
declare
  v_tournament record;
  v_phase_order integer;
begin
  for v_tournament in
    select tournament.id
    from public.tournaments as tournament
    where tournament.category not in ('Blast', 'Scrim')
      and tournament.status <> 'cancelled'
      and not exists (
        select 1
        from public.tournament_phases as phase
        where phase.tournament_id = tournament.id
          and phase.phase_type = 'grand_final'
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

notify pgrst, 'reload schema';

commit;
