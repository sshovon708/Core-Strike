-- Admin: stores daily user-status snapshots for accurate KPI trends.

begin;

create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.admin_user_kpi_daily_snapshots (
  snapshot_date date primary key,
  total_users bigint not null check (total_users >= 0),
  active_users bigint not null check (active_users >= 0),
  restricted_users bigint not null check (restricted_users >= 0),
  captured_at timestamptz not null default clock_timestamp(),
  check (active_users + restricted_users = total_users)
);

alter table public.admin_user_kpi_daily_snapshots enable row level security;
revoke all on public.admin_user_kpi_daily_snapshots from public, anon, authenticated;
grant select, insert, update, delete on public.admin_user_kpi_daily_snapshots to service_role;

create or replace function public.admin_record_user_kpi_snapshot()
returns table (
  snapshot_date date,
  total_users bigint,
  active_users bigint,
  restricted_users bigint,
  captured_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_snapshot_date date := (clock_timestamp() at time zone 'Asia/Dhaka')::date;
  v_now timestamptz := clock_timestamp();
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and session_user <> 'postgres' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  insert into public.admin_user_kpi_daily_snapshots (
    snapshot_date,
    total_users,
    active_users,
    restricted_users,
    captured_at
  )
  with account_status as (
    select
      (
        coalesce(access.status in ('suspended', 'banned'), false)
        or (
          access.status is distinct from 'suspended'
          and coalesce(auth_user.banned_until > v_now, false)
        )
      ) as restricted
    from auth.users as auth_user
    left join public.user_account_access as access
      on access.user_id = auth_user.id
  )
  select
    v_snapshot_date,
    count(*)::bigint,
    count(*) filter (where not restricted)::bigint,
    count(*) filter (where restricted)::bigint,
    v_now
  from account_status
  on conflict on constraint admin_user_kpi_daily_snapshots_pkey do update
  set total_users = excluded.total_users,
      active_users = excluded.active_users,
      restricted_users = excluded.restricted_users,
      captured_at = excluded.captured_at;

  return query
  select
    snapshots.snapshot_date,
    snapshots.total_users,
    snapshots.active_users,
    snapshots.restricted_users,
    snapshots.captured_at
  from public.admin_user_kpi_daily_snapshots as snapshots
  where snapshots.snapshot_date >= v_snapshot_date - 13
  order by snapshots.snapshot_date;
end;
$$;

revoke all on function public.admin_record_user_kpi_snapshot() from public, anon, authenticated;
grant execute on function public.admin_record_user_kpi_snapshot() to service_role;

do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid
    from cron.job
    where jobname = 'admin-user-kpi-daily-snapshot'
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'admin-user-kpi-daily-snapshot',
    '0 18 * * *',
    'select public.admin_record_user_kpi_snapshot();'
  );
end;
$$;

commit;
