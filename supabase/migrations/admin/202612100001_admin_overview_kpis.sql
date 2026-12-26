-- Admin: aligns overview metrics with completed team profiles and tournament lifecycle.
-- Replaces the previous service-role-only aggregate with the revised output shape.

begin;

drop function if exists public.admin_overview_metrics(
  timestamptz,
  timestamptz,
  boolean,
  boolean
);

create function public.admin_overview_metrics(
  p_start timestamptz,
  p_end timestamptz,
  p_include_user_details boolean default false,
  p_include_financial boolean default false
)
returns table (
  total_users bigint,
  total_teams bigint,
  incomplete_profiles bigint,
  total_tournaments bigint,
  ongoing_tournament_count bigint,
  daily_signups jsonb,
  daily_registrations jsonb,
  recent_user_signups jsonb,
  recent_account_statuses jsonb,
  available_balance numeric,
  reserved_balance numeric,
  frozen_balance numeric,
  legacy_unverified_payout_balance numeric,
  pending_deposit_count bigint,
  pending_withdrawal_count bigint,
  unverified_legacy_payout_count bigint,
  open_wallet_alert_count bigint,
  total_account_access_blocked bigint,
  wallet_transaction_volume_period numeric,
  tournament_registration_count_period bigint,
  tournament_fill_rate numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_start is null or p_end is null or p_start >= p_end then
    raise exception 'A valid dashboard date range is required';
  end if;

  return query
  with team_profiles as (
    select
      teams.id,
      teams.owner_id,
      nullif(btrim(teams.team_name), '') is not null
        and nullif(btrim(teams.team_tag), '') is not null
        and nullif(btrim(teams.logo_path), '') is not null
        and nullif(btrim(teams.social_link), '') is not null
        and not exists (
          select 1
          from (values (1), (2), (3), (4)) as required_slots(slot)
          where not exists (
            select 1
            from public.players
            where players.team_id = teams.id
              and players.slot = required_slots.slot
              and nullif(btrim(players.full_name), '') is not null
              and nullif(btrim(players.game_uid), '') is not null
              and nullif(btrim(players.in_game_name), '') is not null
              and nullif(btrim(players.whatsapp_number), '') is not null
              and nullif(btrim(players.email), '') is not null
              and nullif(btrim(players.image_path), '') is not null
              and players.role in ('Rusher', 'Bomber', 'Supporter', 'Sniper', 'Rifler')
          )
        ) as is_complete
    from public.teams as teams
  ),
  tournament_statuses as (
    select
      count(*) as total_count,
      count(*) filter (where status = 'in_progress') as ongoing_count
    from public.tournaments
    where archived_at is null
  ),
  wallet_summary as (
    select
      coalesce(sum(wallets.balance), 0) as available_balance,
      coalesce(sum(wallets.reserved_balance), 0) as reserved_balance,
      coalesce(sum(wallets.frozen_balance), 0) as frozen_balance,
      coalesce(sum(wallets.legacy_unverified_payout_balance), 0) as legacy_unverified_payout_balance
    from public.wallets as wallets
    where p_include_financial
  ),
  account_access_blocked as (
    select count(*) as blocked_count
    from public.user_account_access
    where status in ('suspended', 'banned')
  ),
  wallet_volume_period as (
    select coalesce(sum(wallets_transactions.amount), 0) as total_volume
    from public.wallet_transactions as wallets_transactions
    where wallets_transactions.created_at >= p_start
      and wallets_transactions.created_at < p_end
  ),
  tournament_registration_count_period as (
    select count(*) as reg_count
    from public.tournament_registrations as registrations
    where registrations.created_at >= p_start
      and registrations.created_at < p_end
  ),
  tournament_fill_rate_calc as (
    select
      case
        when coalesce((select sum(team_slots) from public.tournaments where archived_at is null), 0) = 0 then null
        else round(
          100.0 * coalesce((select count(*) from public.tournament_registrations), 0)
          / nullif((select sum(team_slots) from public.tournaments where archived_at is null), 0)
        , 2)
      end as fill_rate
  ),
  daily_user_signups as (
    select
      (created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*) as activity_count
    from auth.users
    where created_at >= p_start and created_at < p_end
    group by 1
  ),
  daily_tournament_registrations as (
    select
      (registrations.created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*) as activity_count
    from public.tournament_registrations as registrations
    where registrations.created_at >= p_start
      and registrations.created_at < p_end
      and registrations.status = 'joined'
    group by 1
  ),
  latest_signups as (
    select auth_users.id, auth_users.email, auth_users.created_at, user_roles.role
    from auth.users as auth_users
    left join public.user_roles
      on user_roles.user_id = auth_users.id
    order by auth_users.created_at desc
    limit 10
  ),
  latest_account_statuses as (
    select status, updated_at
    from public.user_account_access
    where status in ('suspended', 'banned')
    order by updated_at desc
    limit 10
  )
  select
    (select count(*) from auth.users),
    (select count(*) from team_profiles where is_complete),
    (select count(*)
      from auth.users as auth_users
      where not exists (
        select 1
        from team_profiles
        where team_profiles.owner_id = auth_users.id
          and team_profiles.is_complete
      )),
    tournament_statuses.total_count,
    tournament_statuses.ongoing_count,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(activity_date, 'YYYY-MM-DD'),
          'count', activity_count
        )
        order by activity_date
      )
      from daily_user_signups
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(activity_date, 'YYYY-MM-DD'),
          'count', activity_count
        )
        order by activity_date
      )
      from daily_tournament_registrations
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', id,
          'email', case when p_include_user_details then email else null end,
          'role', case when p_include_user_details then coalesce(role, 'user') else null end,
          'created_at', created_at
        )
        order by created_at desc
      )
      from latest_signups
    ), '[]'::jsonb),
    case when p_include_user_details then coalesce((
      select jsonb_agg(
        jsonb_build_object('status', status, 'updated_at', updated_at)
        order by updated_at desc
      )
      from latest_account_statuses
    ), '[]'::jsonb) else '[]'::jsonb end,
    case when p_include_financial then wallet_summary.available_balance end,
    case when p_include_financial then wallet_summary.reserved_balance end,
    case when p_include_financial then wallet_summary.frozen_balance end,
    case when p_include_financial then wallet_summary.legacy_unverified_payout_balance end,
    case when p_include_financial then (
      select count(*)
      from public.wallet_requests
      where request_type = 'deposit'
        and status in ('pending', 'approved', 'processing')
        and legacy_payout_status is null
    ) end,
    case when p_include_financial then (
      select count(*)
      from public.wallet_requests
      where request_type = 'withdrawal'
        and status in ('pending', 'approved', 'processing')
        and legacy_payout_status is null
    ) end,
    case when p_include_financial then (
      select count(*)
      from public.wallet_requests
      where request_type = 'withdrawal'
        and legacy_payout_status = 'unverified'
    ) end,
    case when p_include_financial then (
      select count(*)
      from public.wallet_security_alerts
      where status <> 'resolved'
    ) end,
    (select blocked_count from account_access_blocked),
    (select total_volume from wallet_volume_period),
    (select reg_count from tournament_registration_count_period),
    (select fill_rate from tournament_fill_rate_calc)
  from tournament_statuses
  cross join wallet_summary
  cross join account_access_blocked
  cross join wallet_volume_period
  cross join tournament_registration_count_period
  cross join tournament_fill_rate_calc;
end;
$$;

revoke all on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  to service_role;

comment on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  is 'Service-role-only Admin Overview aggregate; returns all-time registered users, completed teams, incomplete sign-up profiles, tournament lifecycle metrics, and optional role-gated details and financial metrics.';

commit;
