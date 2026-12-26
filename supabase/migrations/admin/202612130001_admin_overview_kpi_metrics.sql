-- Admin: consolidated real-data metrics for the Admin Overview KPI cards.

begin;

create or replace function public.admin_overview_kpi_metrics(
  p_include_financial boolean default false
)
returns table (
  total_users bigint,
  new_users_weekly bigint,
  previous_new_users_weekly bigint,
  total_tournaments bigint,
  tournament_registrations_weekly bigint,
  previous_tournament_registrations_weekly bigint,
  available_balance numeric,
  reserved_balance numeric,
  frozen_balance numeric,
  tournament_revenue numeric,
  previous_tournament_revenue numeric,
  open_tournaments bigint,
  completed_tournaments bigint,
  daily_signups jsonb,
  daily_registrations jsonb,
  daily_tournament_revenue jsonb,
  cumulative_user_growth jsonb,
  cumulative_tournament_growth jsonb,
  wallet_balance_history jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_dhaka_now timestamptz := (clock_timestamp() at time zone 'Asia/Dhaka')::timestamp at time zone 'Asia/Dhaka';
  v_week_start timestamptz := date_trunc('week', clock_timestamp() at time zone 'Asia/Dhaka')::timestamp at time zone 'Asia/Dhaka';
  v_previous_week_start timestamptz := (date_trunc('week', clock_timestamp() at time zone 'Asia/Dhaka')::timestamp - interval '7 days') at time zone 'Asia/Dhaka';
  v_prev_week_end timestamptz := v_week_start;
  v_now timestamptz := clock_timestamp();
  v_include_financial boolean := p_include_financial;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  return query
  with
  daily_dates as (
    select
      (date_trunc('day', v_dhaka_now - (n || ' days')::interval))::date as activity_date
    from generate_series(6, 0, -1) as n
  ),
  daily_signup_rows as (
    select
      (u.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*)::bigint as activity_count
    from auth.users u
    where u.created_at >= v_week_start - interval '7 days'
      and u.created_at < v_week_start + interval '7 days'
    group by 1
  ),
  daily_registration_rows as (
    select
      (r.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*)::bigint as activity_count
    from public.tournament_registrations r
    where r.status = 'joined'
      and r.created_at >= v_week_start - interval '7 days'
      and r.created_at < v_week_start + interval '7 days'
    group by 1
  ),
  daily_revenue_rows as (
    select
      (t.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      coalesce(sum(
        case
          when t.transaction_type = 'tournament_entry_fee' then t.amount
          when t.transaction_type in ('tournament_refund', 'refund') then -t.amount
          else 0
        end
      ), 0)::numeric as activity_amount
    from public.wallet_transactions t
    where t.transaction_type in ('tournament_entry_fee', 'tournament_refund', 'refund')
      and t.created_at >= v_week_start - interval '7 days'
      and t.created_at < v_week_start + interval '7 days'
    group by 1
  ),
  wallet_daily as (
    select
      d.activity_date,
      coalesce((
        select sum(latest.balance_after)
        from (
          select distinct on (t.user_id)
            t.user_id,
            t.balance_after
          from public.wallet_transactions t
          where t.created_at < ((d.activity_date + 1)::timestamp at time zone 'Asia/Dhaka')
          order by t.user_id, t.created_at desc
        ) latest
      ), 0)::numeric as balance_amount
    from daily_dates d
  ),
  wallet_summary as (
    select
      coalesce(sum(w.balance), 0)::numeric as available_balance,
      coalesce(sum(w.reserved_balance), 0)::numeric as reserved_balance,
      coalesce(sum(w.frozen_balance), 0)::numeric as frozen_balance
    from public.wallets w
  )
  select
    (select count(*) from auth.users),
    (select count(*) from auth.users u
      where u.created_at >= v_week_start and u.created_at < v_week_start + interval '7 days'),
    (select count(*) from auth.users u
      where u.created_at >= v_previous_week_start and u.created_at < v_week_start),
    (select count(*) from public.tournaments t
      where t.archived_at is null),
    (select count(*) from public.tournament_registrations r
      where r.status = 'joined'
        and r.created_at >= v_week_start
        and r.created_at < v_week_start + interval '7 days'),
    (select count(*) from public.tournament_registrations r
      where r.status = 'joined'
        and r.created_at >= v_previous_week_start
        and r.created_at < v_week_start),
    case when v_include_financial then wallet_summary.available_balance else null end,
    case when v_include_financial then wallet_summary.reserved_balance else null end,
    case when v_include_financial then wallet_summary.frozen_balance else null end,
    case when v_include_financial then coalesce((
      select sum(
        case
          when t.transaction_type = 'tournament_entry_fee' then t.amount
          when t.transaction_type in ('tournament_refund', 'refund') then -t.amount
          else 0
        end
      )
      from public.wallet_transactions t
      where t.transaction_type in ('tournament_entry_fee', 'tournament_refund', 'refund')
    ), 0) else null end,
    case when v_include_financial then coalesce((
      select sum(
        case
          when t.transaction_type = 'tournament_entry_fee' then t.amount
          when t.transaction_type in ('tournament_refund', 'refund') then -t.amount
          else 0
        end
      )
      from public.wallet_transactions t
      where t.transaction_type in ('tournament_entry_fee', 'tournament_refund', 'refund')
        and t.created_at >= v_previous_week_start
        and t.created_at < v_week_start
    ), 0) else null end,
    (select count(*) from public.tournaments t
      where t.status = 'open'
        and t.archived_at is null
        and t.registration_closes_at > v_now),
    (select count(*) from public.tournaments t
      where t.status = 'completed'
        and t.archived_at is null),
    coalesce((
      select jsonb_agg(jsonb_build_object('date', d.activity_date, 'count', coalesce(s.activity_count, 0))
        order by d.activity_date)
      from daily_dates d
      left join daily_signup_rows s using (activity_date)
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object('date', d.activity_date, 'count', coalesce(r.activity_count, 0))
        order by d.activity_date)
      from daily_dates d
      left join daily_registration_rows r using (activity_date)
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object('date', d.activity_date, 'amount', coalesce(r.activity_amount, 0))
        order by d.activity_date)
      from daily_dates d
      left join daily_revenue_rows r using (activity_date)
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'date', d.activity_date,
          'count', (select count(*) from auth.users u
            where u.created_at < ((d.activity_date + 1)::timestamp at time zone 'Asia/Dhaka'))
        ) order by d.activity_date)
      from daily_dates d
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'date', d.activity_date,
          'count', (select count(*) from public.tournaments t
            where t.created_at < ((d.activity_date + 1)::timestamp at time zone 'Asia/Dhaka')
              and t.archived_at is null)
        ) order by d.activity_date)
      from daily_dates d
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object('date', w.activity_date, 'amount', w.balance_amount)
        order by w.activity_date)
      from wallet_daily w
    ), '[]'::jsonb)
  from wallet_summary;
end;
$$;

revoke all on function public.admin_overview_kpi_metrics(boolean) from public, anon, authenticated;
grant execute on function public.admin_overview_kpi_metrics(boolean) to service_role;

comment on function public.admin_overview_kpi_metrics(boolean)
  is 'Service-role-only consolidated Admin Overview metrics. Financial values require an authorized server caller and are omitted otherwise.';

commit;
