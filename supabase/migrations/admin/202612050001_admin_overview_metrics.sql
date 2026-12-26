-- Admin: provides a service-role-only aggregate for the Admin Overview.
-- No account, roster, or financial ledger rows are returned.
-- Requires the core, account-access, and wallet financial migrations.

begin;

create or replace function public.admin_overview_metrics(
  p_start timestamptz,
  p_end timestamptz,
  p_include_user_details boolean default false,
  p_include_financial boolean default false
)
returns table (
  total_auth_users bigint,
  team_count bigint,
  complete_team_count bigint,
  open_tournament_count bigint,
  full_tournament_count bigint,
  in_progress_tournament_count bigint,
  completed_tournament_count bigint,
  tournament_fill_rate numeric,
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
  open_wallet_alert_count bigint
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
    from public.teams
  ),
  tournament_statuses as (
    select
      count(*) filter (where status = 'open') as open_count,
      count(*) filter (where status = 'full') as full_count,
      count(*) filter (where status = 'in_progress') as in_progress_count,
      count(*) filter (where status = 'completed') as completed_count
    from public.tournaments
    where archived_at is null
  ),
  published_tournaments as (
    select id, team_slots
    from public.tournaments
    where status not in ('draft', 'cancelled')
      and archived_at is null
  ),
  tournament_registration_counts as (
    select tournament_id, count(*) as team_count
    from public.tournament_registrations
    group by tournament_id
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
      (created_at at time zone 'Asia/Dhaka')::date as activity_date,
      count(*) as activity_count
    from public.tournament_registrations
    where created_at >= p_start and created_at < p_end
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
    (select count(*) from team_profiles),
    (select count(*) from team_profiles where is_complete),
    tournament_statuses.open_count,
    tournament_statuses.full_count,
    tournament_statuses.in_progress_count,
    tournament_statuses.completed_count,
    case
      when coalesce((select sum(team_slots) from published_tournaments), 0) = 0 then null
      else round(
        100.0 * coalesce((
          select sum(least(
            published_tournaments.team_slots,
            coalesce(tournament_registration_counts.team_count, 0)
          ))
          from published_tournaments
          left join tournament_registration_counts
            on tournament_registration_counts.tournament_id = published_tournaments.id
        ), 0)
        / (select sum(team_slots) from published_tournaments)
      )
    end,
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
    ) end
  from tournament_statuses
  cross join wallet_summary;
end;
$$;

revoke all on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  to service_role;

comment on function public.admin_overview_metrics(timestamptz, timestamptz, boolean, boolean)
  is 'Service-role-only aggregate for the Admin Overview; user details and financial metrics are omitted unless explicitly enabled by the authorized server caller.';

commit;
