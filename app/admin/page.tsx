import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminOverview } from "@/components/admin-overview";
import { AdminPageHeading, adminButtonClass } from "@/components/admin-workspace-ui";
import type {
  AdminOverviewLoadResult,
  AdminOverviewMetricRow,
  AdminPerformancePoint,
  AdminRecentActivity,
} from "@/lib/admin-overview";

export const metadata: Metadata = {
  title: "Admin Dashboard | Core Strike Esports",
};

export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the Admin dashboard user:", authError.message);
    throw new Error("Unable to load the Admin dashboard.");
  }
  if (!user) throw new Error("Sign in to view the Admin dashboard.");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not load the Admin dashboard role:", roleError.message);
    throw new Error("Unable to verify dashboard permissions.");
  }
  if (
    role?.role !== "founder" &&
    role?.role !== "admin" &&
    role?.role !== "moderator"
  ) {
    throw new Error("Admin dashboard access is required.");
  }

  const adminSupabase = createAdminClient();
  if (!adminSupabase) {
    return <AdminOverviewPageState type="missing_config" />;
  }

  const canViewFinancial = role.role === "founder" || role.role === "admin";
  const { data, error } = await adminSupabase.rpc("admin_overview_kpi_metrics", {
    p_include_financial: canViewFinancial,
  });
  if (error) {
    console.error("Could not load Admin Overview KPI metrics:", error.message);
    return <AdminOverviewPageState type="query_failed" />;
  }
  if (!data) {
    return <AdminOverviewPageState type="query_failed" />;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return <AdminOverviewPageState type="query_failed" />;
  }

  let totalDeposit = 0;
  let totalWithdrawal = 0;
  let performance: AdminPerformancePoint[] = [];
  let recentActivities: AdminRecentActivity[] = [];
  const authActivityUsers = new Map<
    string,
    { id: string; email?: string; created_at: string; user_metadata?: Record<string, unknown> }
  >();

  const now = new Date();
  const dhakaDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const performanceDates = new Map<string, AdminPerformancePoint>();
  for (let index = 365; index >= 0; index -= 1) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() - index);
    const parts = new Map(
      dhakaDateFormatter.formatToParts(date).map((part) => [part.type, part.value])
    );
    const key = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
    performanceDates.set(key, {
      date: key,
      users: 0,
      registrations: 0,
      deposits: 0,
      withdrawals: 0,
    });
  }

  const performanceStart = performanceDates.values().next().value?.date;
  const performanceStartIso =
    performanceStart ? new Date(`${performanceStart}T00:00:00+06:00`).toISOString() : null;

  if (performanceStartIso) {
    let offset = 0;
    const pageSize = 1000;
    while (true) {
      const { data: userPage, error: usersError } =
        await adminSupabase.auth.admin.listUsers({
          page: Math.floor(offset / pageSize) + 1,
          perPage: pageSize,
        });
      if (!usersError) {
        for (const user of userPage.users) {
          authActivityUsers.set(user.id, {
            id: user.id,
            email: user.email,
            created_at: user.created_at,
            user_metadata: user.user_metadata,
          });
          if (new Date(user.created_at).toISOString() < performanceStartIso) continue;
          const parts = new Map(
            dhakaDateFormatter.formatToParts(new Date(user.created_at)).map((part) => [part.type, part.value])
          );
          const key = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
          const point = performanceDates.get(key);
          if (point) point.users += 1;
        }
      }
      if (usersError || userPage.users.length < pageSize) break;
      offset += pageSize;
    }

    offset = 0;
    while (true) {
      const { data: registrations, error: registrationsError } = await adminSupabase
        .from("tournament_registrations")
        .select("created_at")
        .eq("status", "joined")
        .gte("created_at", performanceStartIso)
        .order("created_at", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (!registrationsError && registrations) {
        for (const registration of registrations) {
          const parts = new Map(
            dhakaDateFormatter.formatToParts(new Date(registration.created_at)).map((part) => [part.type, part.value])
          );
          const key = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
          const point = performanceDates.get(key);
          if (point) point.registrations += 1;
        }
      }
      if (registrationsError || !registrations || registrations.length < pageSize) break;
      offset += pageSize;
    }
  }

  if (canViewFinancial) {
    let offset = 0;
    const pageSize = 1000;
    while (true) {
      const { data: requestRows, error: requestError } = await adminSupabase
        .from("wallet_requests")
        .select(
          "request_type, amount, status, legacy_payout_status, payout_reference, reviewed_at, completed_at"
        )
        .eq("status", "completed")
        .range(offset, offset + pageSize - 1);
      if (requestError) {
        console.error("Could not load Admin Overview wallet totals:", requestError.message);
        return <AdminOverviewPageState type="query_failed" />;
      }
      for (const request of requestRows ?? []) {
        const amount = Number(request.amount);
        if (!Number.isFinite(amount)) continue;
        if (request.request_type === "deposit") totalDeposit += amount;
        if (
          request.request_type === "withdrawal" &&
          request.legacy_payout_status !== "unverified" &&
          Boolean(request.payout_reference)
        ) {
          totalWithdrawal += amount;
        }

        const activityTimestamp =
          request.completed_at ?? request.reviewed_at;
        if (activityTimestamp) {
          const parts = new Map(
            dhakaDateFormatter.formatToParts(new Date(activityTimestamp)).map((part) => [part.type, part.value])
          );
          const key = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
          const point = performanceDates.get(key);
          if (point) {
            if (request.request_type === "deposit") point.deposits += amount;
            if (
              request.request_type === "withdrawal" &&
              request.legacy_payout_status !== "unverified" &&
              Boolean(request.payout_reference)
            ) {
              point.withdrawals += amount;
            }
          }
        }
      }
      if (!requestRows || requestRows.length < pageSize) break;
      offset += pageSize;
    }
  }
  performance = [...performanceDates.values()].sort((a, b) => a.date.localeCompare(b.date));

  const [
    teamsResult,
    tournamentsResult,
    registrationsResult,
    walletRequestsResult,
    accountAccessResult,
    contactMessagesResult,
    homepageSlidesResult,
  ] = await Promise.all([
    adminSupabase
      .from("teams")
      .select("id, owner_id, team_name, team_tag, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    adminSupabase
      .from("tournaments")
      .select("id, name, status, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(50),
    adminSupabase
      .from("tournament_registrations")
      .select("id, owner_id, tournament_id, created_at")
      .eq("status", "joined")
      .order("created_at", { ascending: false })
      .limit(50),
    adminSupabase
      .from("wallet_requests")
      .select(
        "id, user_id, request_type, amount, status, created_at, reviewed_at, completed_at, status_updated_at, legacy_payout_status, payout_reference"
      )
      .order("created_at", { ascending: false })
      .limit(80),
    adminSupabase
      .from("user_account_access")
      .select("user_id, status, updated_at")
      .in("status", ["suspended", "active"])
      .order("updated_at", { ascending: false })
      .limit(40),
    role.role === "founder"
      ? adminSupabase
          .from("contact_messages")
          .select("id, name, subject, created_at")
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: null, error: null }),
    role.role === "founder"
      ? adminSupabase
          .from("homepage_slides")
          .select("id, created_at, is_active")
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: null, error: null }),
  ]);

  const activityRows: AdminRecentActivity[] = [];
  const getAuthName = (userId: string) => {
    const authUser = authActivityUsers.get(userId);
    const metadata = authUser?.user_metadata ?? {};
    const name =
      typeof metadata.full_name === "string"
        ? metadata.full_name
        : typeof metadata.name === "string"
          ? metadata.name
          : null;
    return name || authUser?.email || null;
  };

  for (const authUser of authActivityUsers.values()) {
    const metadata = authUser.user_metadata ?? {};
    const name =
      typeof metadata.full_name === "string"
        ? metadata.full_name
        : typeof metadata.name === "string"
          ? metadata.name
          : authUser.email ?? null;
    activityRows.push({
      id: `user-${authUser.id}`,
      type: "user_registered",
      title: "New user registered",
      description: name ?? undefined,
      timestamp: authUser.created_at,
    });
  }

  for (const team of teamsResult.data ?? []) {
    const ownerName = getAuthName(team.owner_id);
    activityRows.push({
      id: `team-${team.id}`,
      type: "team_created",
      title: "Team created",
      description: [ownerName, team.team_name || team.team_tag]
        .filter(Boolean)
        .join(" · ") || undefined,
      timestamp: team.created_at,
    });
  }

  const tournamentMap = new Map(
    (tournamentsResult.data ?? []).map((tournament) => [tournament.id, tournament])
  );
  for (const tournament of tournamentsResult.data ?? []) {
    activityRows.push({
      id: `tournament-created-${tournament.id}`,
      type: "tournament_created",
      title: "New tournament created",
      description: tournament.name,
      timestamp: tournament.created_at,
    });
    if (tournament.status === "completed") {
      activityRows.push({
        id: `tournament-completed-${tournament.id}`,
        type: "tournament_completed",
        title: "Tournament completed",
        description: tournament.name,
        timestamp: tournament.updated_at,
      });
    }
  }

  for (const registration of registrationsResult.data ?? []) {
    const tournament = tournamentMap.get(registration.tournament_id);
    const playerName = getAuthName(registration.owner_id);
    activityRows.push({
      id: `registration-${registration.id}`,
      type: "tournament_joined",
      title: "Tournament joined",
      description: [playerName, tournament?.name].filter(Boolean).join(" · ") || undefined,
      timestamp: registration.created_at,
    });
  }

  for (const request of walletRequestsResult.data ?? []) {
    if (!canViewFinancial) continue;
    const amount = Number(request.amount);
    const actorName = getAuthName(request.user_id);
    const amountText = Number.isFinite(amount)
      ? `৳${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`
      : null;
    const baseDescription = [actorName, amountText].filter(Boolean).join(" · ") || undefined;
    if (request.request_type === "deposit") {
      if (request.status === "completed") {
        activityRows.push({
          id: `deposit-approved-${request.id}`,
          type: "deposit_approved",
          title: "Deposit approved",
          description: baseDescription,
          timestamp: request.completed_at ?? request.reviewed_at ?? request.status_updated_at ?? request.created_at,
        });
      } else if (request.status === "rejected") {
        activityRows.push({
          id: `deposit-rejected-${request.id}`,
          type: "deposit_rejected",
          title: "Deposit rejected",
          description: baseDescription,
          timestamp: request.status_updated_at ?? request.reviewed_at ?? request.created_at,
        });
      } else {
        activityRows.push({
          id: `deposit-submitted-${request.id}`,
          type: "deposit_submitted",
          title: "New deposit request",
          description: baseDescription,
          timestamp: request.created_at,
        });
      }
    }
    if (request.request_type === "withdrawal") {
      const verified =
        request.legacy_payout_status !== "unverified" &&
        Boolean(request.payout_reference);
      if (request.status === "completed" && verified) {
        activityRows.push({
          id: `withdrawal-completed-${request.id}`,
          type: "withdrawal_completed",
          title: "Withdrawal completed",
          description: baseDescription,
          timestamp: request.completed_at ?? request.reviewed_at ?? request.status_updated_at ?? request.created_at,
        });
      } else if (request.status === "rejected") {
        activityRows.push({
          id: `withdrawal-rejected-${request.id}`,
          type: "withdrawal_rejected",
          title: "Withdrawal rejected",
          description: baseDescription,
          timestamp: request.status_updated_at ?? request.reviewed_at ?? request.created_at,
        });
      } else if (request.status === "approved" || request.status === "processing") {
        activityRows.push({
          id: `withdrawal-approved-${request.id}`,
          type: "withdrawal_approved",
          title: "Withdrawal approved",
          description: baseDescription,
          timestamp: request.status_updated_at ?? request.reviewed_at ?? request.created_at,
        });
      } else {
        activityRows.push({
          id: `withdrawal-submitted-${request.id}`,
          type: "withdrawal_submitted",
          title: "New withdrawal request",
          description: baseDescription,
          timestamp: request.created_at,
        });
      }
    }
  }

  for (const access of accountAccessResult.data ?? []) {
    const actorName = getAuthName(access.user_id);
    activityRows.push({
      id: `account-${access.user_id}-${access.status}-${access.updated_at}`,
      type: "account_status",
      title: access.status === "active" ? "User account reactivated" : "User account suspended",
      description: actorName ?? undefined,
      timestamp: access.updated_at,
    });
  }

  for (const message of contactMessagesResult.data ?? []) {
    activityRows.push({
      id: `contact-${message.id}`,
      type: "contact_message",
      title: "New contact message",
      description: [message.name, message.subject].filter(Boolean).join(" · "),
      timestamp: message.created_at,
    });
  }

  for (const slide of homepageSlidesResult.data ?? []) {
    activityRows.push({
      id: `slide-${slide.id}`,
      type: "homepage_slide",
      title: slide.is_active ? "Homepage slide published" : "Homepage slide updated",
      description: "Homepage announcement",
      timestamp: slide.created_at,
    });
  }

  recentActivities = activityRows
    .filter((activity) => !Number.isNaN(new Date(activity.timestamp).getTime()))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);

  const result: AdminOverviewLoadResult = {
    ok: true,
    data: row as AdminOverviewMetricRow,
  };
  if (!result.ok) return null;

  return (
    <div className="admin-overview-page mx-auto max-w-[1600px]">
      <AdminPageHeading
        title="Admin Overview"
        description="Platform health, growth, registration activity, and financial operations."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/tournaments/new"
              className={`${adminButtonClass} min-h-9 px-3 py-2 text-xs`}
            >
              <span aria-hidden="true" className="mr-1 text-base leading-none">+</span>
              New tournament
            </Link>
            {canViewFinancial && (
              <Link
                href="/admin/wallets"
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-foreground/75 transition hover:border-orange-400/35 hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                Review wallets
              </Link>
            )}
          </div>
        }
      />
      <AdminOverview
        data={result.data}
        role={role.role}
        totalDeposit={totalDeposit}
        totalWithdrawal={totalWithdrawal}
        performance={performance}
        recentActivities={recentActivities}
      />
    </div>
  );
}

function AdminOverviewPageState({
  type,
}: {
  type: "missing_config" | "query_failed";
}) {
  const missingConfig = type === "missing_config";
  return (
    <div className="mx-auto max-w-[1600px]">
      <AdminPageHeading title="Admin Overview" />
      <section
        aria-label="Admin overview KPI loading status"
        className="mt-7 rounded-2xl border border-rose-400/20 bg-gradient-to-br from-rose-400/[0.06] via-white/[0.02] to-transparent p-6"
      >
        <p className="text-sm font-semibold text-rose-200">
          {missingConfig ? "Dashboard metrics unavailable" : "Could not load dashboard metrics"}
        </p>
        <p className="mt-2 text-xs leading-5 text-foreground/50">
          {missingConfig
            ? "Supabase configuration or the service-role key is missing. No values have been estimated."
            : "The database query failed. No values have been estimated. Please verify the latest KPI migration and database configuration."}
        </p>
      </section>
    </div>
  );
}
