-- The phase progression migration replaces the full group-order constraint
-- with a partial unique index for room groups. Match that index in the
-- Blast/Scrim room-group trigger's conflict target.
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
