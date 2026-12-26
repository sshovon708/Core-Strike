-- Repair legacy serial counters and allocate serials without relying on
-- ON CONFLICT constraint inference.
create table if not exists private.tournament_category_serial_counters (
  category text primary key,
  next_serial integer not null check (next_serial > 0),
  updated_at timestamptz not null default now()
);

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

create unique index if not exists tournament_category_serial_counters_category_unique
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

insert into private.tournament_category_serial_counters (
  category,
  next_serial
)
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
