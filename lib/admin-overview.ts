import "server-only";

export type AdminOverviewMetricRow = {
  total_users: number;
  new_users_weekly: number;
  previous_new_users_weekly: number;
  total_tournaments: number;
  tournament_registrations_weekly: number;
  previous_tournament_registrations_weekly: number;
  available_balance: number | null;
  reserved_balance: number | null;
  frozen_balance: number | null;
  tournament_revenue: number | null;
  previous_tournament_revenue: number | null;
  open_tournaments: number;
  completed_tournaments: number;
  daily_signups: Array<{ date: string; count: number }>;
  daily_registrations: Array<{ date: string; count: number }>;
  daily_tournament_revenue: Array<{ date: string; amount: number }>;
  cumulative_user_growth: Array<{ date: string; count: number }>;
  cumulative_tournament_growth: Array<{ date: string; count: number }>;
  wallet_balance_history: Array<{ date: string; amount: number }>;
};

export type AdminOverviewLoadResult =
  | { ok: true; data: AdminOverviewMetricRow }
  | { ok: false; error: "missing_config" | "query_failed" };

export type AdminPerformancePoint = {
  date: string;
  users: number;
  registrations: number;
  deposits: number;
  withdrawals: number;
};

export type AdminRecentActivity = {
  id: string;
  type:
    | "user_registered"
    | "team_created"
    | "tournament_joined"
    | "tournament_created"
    | "tournament_completed"
    | "account_status"
    | "deposit_submitted"
    | "deposit_approved"
    | "deposit_rejected"
    | "withdrawal_submitted"
    | "withdrawal_approved"
    | "withdrawal_completed"
    | "withdrawal_rejected"
    | "contact_message"
    | "homepage_slide";
  title: string;
  description?: string;
  timestamp: string;
};
