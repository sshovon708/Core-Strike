-- DEVELOPMENT ONLY.
-- Permanently removes tournament records and user wallet activity while
-- preserving auth users, profiles, teams, user roles, and wallet configuration.
-- Wallet receipt files in Supabase Storage are not removed by this SQL.

begin;

truncate table
  public.tournament_group_match_results,
  public.tournament_group_matches,
  public.tournament_phase_group_entries,
  public.tournament_phase_merges,
  public.tournament_groups,
  public.tournament_phases,
  public.featured_tournaments,
  public.tournament_registrations,
  public.tournaments,
  public.wallet_journal_entries,
  public.wallet_admin_audit_log,
  public.wallet_security_alerts,
  public.wallet_refund_events,
  public.wallet_refund_requests,
  public.wallet_reconciliation_items,
  public.wallet_reconciliation_runs,
  public.wallet_request_events,
  public.wallet_operation_keys,
  public.wallet_failed_attempts,
  public.wallet_journal_transactions,
  public.wallet_transactions,
  public.wallet_requests,
  public.wallets
restart identity;

truncate table private.tournament_category_serial_counters;

commit;
