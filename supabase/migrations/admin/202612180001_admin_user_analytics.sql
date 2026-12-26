-- Admin: server-only real-data user analytics.

begin;

create or replace function public.admin_user_analytics()
returns table (
  signup_trend jsonb,
  role_distribution jsonb,
  status_distribution jsonb,
  activity_trend jsonb,
  weekday_registrations jsonb,
  retention_cohorts jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_dhaka_now timestamp := v_now at time zone 'Asia/Dhaka';
  v_start timestamp := (v_dhaka_now::date - 729);
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  return query
  with
  daily_dates as (
    select generate_series(v_start::date, v_dhaka_now::date, interval '1 day')::date as activity_date
  ),
  signup_dates as (
    select generate_series(
      (v_dhaka_now::date - 729),
      v_dhaka_now::date,
      interval '1 day'
    )::date as activity_date
  ),
  activity_dates as (
    select generate_series(
      (v_dhaka_now::date - 364),
      v_dhaka_now::date,
      interval '1 day'
    )::date as activity_date
  ),
  signup_rows as (
    select
      (u.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*)::bigint as signup_count
    from auth.users u
    where u.created_at >= (v_start at time zone 'Asia/Dhaka')
      and u.created_at < ((v_dhaka_now::date + 1)::timestamp at time zone 'Asia/Dhaka')
    group by 1
  ),
  signup_series as (
    select
      d.activity_date,
      coalesce(s.signup_count, 0)::bigint as signup_count
    from signup_dates d
    left join signup_rows s using (activity_date)
  ),
  role_counts as (
    select
      coalesce(r.role, 'user') as role_name,
      count(*)::bigint as account_count
    from auth.users u
    left join public.user_roles r on r.user_id = u.id
    group by 1
  ),
  status_counts as (
    select
      case
        when coalesce(a.status, 'active') = 'banned'
          or coalesce(u.banned_until > v_now, false) then 'banned'
        when coalesce(a.status, 'active') = 'suspended' then 'suspended'
        else 'active'
      end as status_name,
      count(*)::bigint as account_count
    from auth.users u
    left join public.user_account_access a on a.user_id = u.id
    group by 1
  ),
  registration_activity as (
    select
      (r.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      r.owner_id
    from public.tournament_registrations r
    where r.status = 'joined'
      and r.created_at >= ((v_dhaka_now::date - 394)::timestamp at time zone 'Asia/Dhaka')
  ),
  activity_series as (
    select
      d.activity_date,
      (
        select count(distinct ra.owner_id)
        from registration_activity ra
        where ra.activity_date = d.activity_date
      )::bigint as dau,
      (
        select count(distinct ra.owner_id)
        from registration_activity ra
        where ra.activity_date > d.activity_date - 7
          and ra.activity_date <= d.activity_date
      )::bigint as wau,
      (
        select count(distinct ra.owner_id)
        from registration_activity ra
        where ra.activity_date > d.activity_date - 30
          and ra.activity_date <= d.activity_date
      )::bigint as mau
    from activity_dates d
  ),
  weekday_window as (
    select
      (u.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      extract(dow from u.created_at at time zone 'Asia/Dhaka')::integer as weekday_number
    from auth.users u
    where u.created_at >= ((v_dhaka_now::date - 89)::timestamp at time zone 'Asia/Dhaka')
      and u.created_at < ((v_dhaka_now::date + 1)::timestamp at time zone 'Asia/Dhaka')
  ),
  weekday_days as (
    select generate_series(0, 6) as weekday_number
  ),
  weekday_counts as (
    select
      weekday_number,
      count(*)::bigint as registration_count
    from weekday_window
    group by weekday_number
  ),
  weekday_result as (
    select
      d.weekday_number,
      coalesce(w.registration_count, 0)::bigint as registration_count,
      round(
        coalesce(w.registration_count, 0)::numeric
        / greatest(1, (
          select count(distinct activity_date)
          from weekday_window ww
          where ww.weekday_number = d.weekday_number
        ))
      , 2)::numeric as average_count
    from weekday_days d
    left join weekday_counts w using (weekday_number)
  ),
  cohort_users as (
    select
      u.id,
      ((date_trunc('week', u.created_at at time zone 'Asia/Dhaka')::timestamp at time zone 'Asia/Dhaka')::date) as cohort_week
    from auth.users u
    where u.created_at >= ((v_dhaka_now::date - 83)::timestamp at time zone 'Asia/Dhaka')
      and u.created_at < ((v_dhaka_now::date + 1)::timestamp at time zone 'Asia/Dhaka')
  ),
  cohort_weeks as (
    select distinct cohort_week from cohort_users
  ),
  cohort_sizes as (
    select cohort_week, count(*)::bigint as cohort_size
    from cohort_users
    group by cohort_week
  ),
  cohort_returners as (
    select
      c.cohort_week,
      floor(
        extract(epoch from (
          date_trunc('week', r.created_at at time zone 'Asia/Dhaka')
          - date_trunc('week', c.cohort_week)
        )) / 604800
      )::integer as week_number,
      count(distinct c.id)::bigint as retained_users
    from cohort_users c
    join public.tournament_registrations r
      on r.owner_id = c.id
     and r.status = 'joined'
     and r.created_at >= ((c.cohort_week + 7)::timestamp at time zone 'Asia/Dhaka')
    where floor(
      extract(epoch from (
        date_trunc('week', r.created_at at time zone 'Asia/Dhaka')
        - date_trunc('week', c.cohort_week)
      )) / 604800
    ) between 1 and 11
    group by c.cohort_week,
      floor(
        extract(epoch from (
          date_trunc('week', r.created_at at time zone 'Asia/Dhaka')
          - date_trunc('week', c.cohort_week)
        )) / 604800
      )
  )
  select
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', activity_date,
          'count', signup_count
        ) order by activity_date
      )
      from signup_series
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'role', role_name,
        'count', account_count
      ) order by
        case role_name
          when 'founder' then 1
          when 'admin' then 2
          when 'moderator' then 3
          else 4
        end)
      from role_counts
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'status', status_name,
        'count', account_count
      ) order by
        case status_name
          when 'active' then 1
          when 'suspended' then 2
          else 3
        end)
      from status_counts
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', activity_date,
        'dau', dau,
        'wau', wau,
        'mau', mau
      ) order by activity_date)
      from activity_series
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', weekday_number,
        'count', registration_count,
        'average', average_count
      ) order by weekday_number)
      from weekday_result
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'cohort', cw.cohort_week,
          'size', cs.cohort_size,
          'weeks', (
            select jsonb_agg(
              jsonb_build_object(
                'week', n.week_number,
                'retained',
                  case when n.week_number = 0
                    then cs.cohort_size
                    else coalesce(cr.retained_users, 0)
                  end,
                'percentage',
                  case
                    when n.week_number = 0 then 100
                    when n.week_number * 7 + cw.cohort_week <= v_dhaka_now::date
                      then round(coalesce(cr.retained_users, 0)::numeric * 100 / cs.cohort_size, 1)
                    else null
                  end
              ) order by n.week_number
            )
            from (
              select generate_series(0, 11) as week_number
            ) n
            left join cohort_returners cr
              on cr.cohort_week = cw.cohort_week
             and cr.week_number = n.week_number
          )
        ) order by cw.cohort_week desc
      )
      from cohort_weeks cw
      join cohort_sizes cs using (cohort_week)
    ), '[]'::jsonb)
  ;
end;
$$;

revoke all on function public.admin_user_analytics() from public, anon, authenticated;
grant execute on function public.admin_user_analytics() to service_role;

comment on function public.admin_user_analytics()
  is 'Service-role-only real-data user analytics. No tournament or synthetic records are substituted for missing activity.';

commit;
