import type { WalletAnalyticsData } from "@/components/admin-wallet-analytics";
import { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

type WalletHistoryFilters = {
  page: number;
};

const WALLET_HISTORY_PAGE_SIZE = 20;
const WALLET_ANALYTICS_PAGE_SIZE = 1000;

export function parseWalletHistoryFilters(search: { page?: string }): WalletHistoryFilters {
  const parsedPage = Number(search.page);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;

  return { page };
}

export async function loadWalletAnalytics(
  adminClient: AdminClient,
  filters: WalletHistoryFilters
): Promise<WalletAnalyticsData> {
  const generatedAt = new Date().toISOString();
  const [walletBalance, dailyLedger, dailyRequests, dailyFailures, users, monitoring] = await Promise.all([
    loadWalletBalanceSummary(adminClient),
    loadDailyLedger(adminClient),
    loadDailyRequestTotals(adminClient),
    loadDailyFailedAttempts(adminClient),
    loadWalletUserDirectory(adminClient),
    loadWalletMonitoring(adminClient),
  ]);
  const usersById = new Map(users.map((user) => [user.id, user]));

  const historyQuery = adminClient
    .from("wallet_transactions")
    .select(
      "id, user_id, transaction_type, amount, balance_after, description, created_at, wallet_request_id",
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  const historyOffset = (filters.page - 1) * WALLET_HISTORY_PAGE_SIZE;
  const {
    data: historyRows,
    count: historyTotalCount,
    error: historyError,
  } = await historyQuery.range(
    historyOffset,
    historyOffset + WALLET_HISTORY_PAGE_SIZE - 1
  );
  if (historyError) {
    console.error(
      "Could not load Admin wallet transaction history:",
      historyError.message
    );
    throw new Error("Unable to load Admin wallet transaction history.");
  }

  const totalCount = historyTotalCount ?? 0;
  const historyPageCount = Math.max(
    1,
    Math.ceil(totalCount / WALLET_HISTORY_PAGE_SIZE)
  );
  const historyPage = Math.min(filters.page, historyPageCount);
  let visibleHistoryRows = historyRows ?? [];
  if (filters.page > historyPageCount) {
    const correctedOffset = (historyPage - 1) * WALLET_HISTORY_PAGE_SIZE;
    const { data: correctedRows, error: correctedError } =
      await historyQuery.range(
        correctedOffset,
        correctedOffset + WALLET_HISTORY_PAGE_SIZE - 1
      );
    if (correctedError) {
      console.error(
        "Could not load the requested Admin wallet history page:",
        correctedError.message
      );
      throw new Error("Unable to load the requested Admin wallet history page.");
    }
    visibleHistoryRows = correctedRows;
  }

  const userIds = [...new Set(visibleHistoryRows.map((row) => row.user_id))];
  const walletRequestIds = [
    ...new Set(
      visibleHistoryRows.flatMap((row) =>
        row.wallet_request_id ? [row.wallet_request_id] : []
      )
    ),
  ];
  const [teams, roles, requests] = await Promise.all([
    loadTeams(adminClient, userIds),
    loadUserRoles(adminClient, userIds),
    loadLinkedWalletRequests(adminClient, walletRequestIds),
  ]);
  const teamsByOwnerId = new Map(teams.map((team) => [team.owner_id, team]));
  const rolesByUserId = new Map(roles.map((role) => [role.user_id, role.role]));
  const requestsById = new Map(requests.map((request) => [request.id, request]));

  return {
    generatedAt,
    monitoring,
    walletBalance,
    dailyLedger,
    dailyRequests,
    dailyFailures,
    transactions: visibleHistoryRows.map((transaction) => {
      const owner = usersById.get(transaction.user_id);
      const team = teamsByOwnerId.get(transaction.user_id);
      const request = transaction.wallet_request_id
        ? requestsById.get(transaction.wallet_request_id)
        : undefined;
      return {
        ...transaction,
        amount: Number(transaction.amount),
        balance_after: Number(transaction.balance_after),
        user_name: owner?.name ?? "Name unavailable",
        user_email: owner?.email ?? "Email unavailable",
        team_name: team?.team_name ?? null,
        team_tag: team?.team_tag ?? null,
        user_type: rolesByUserId.get(transaction.user_id) ?? "customer",
        status:
          transaction.transaction_type === "withdrawal"
            ? request?.status ?? "completed"
            : "completed",
        payment_method: request?.payment_method ?? null,
      };
    }),
    historyPage,
    historyPageCount,
    historyTotalCount: totalCount,
  };
}

async function loadWalletMonitoring(adminClient: AdminClient) {
  const [alertsResult, runsResult] = await Promise.all([
    adminClient
      .from("wallet_security_alerts")
      .select("id, alert_type, severity, description, status, created_at", { count: "exact" })
      .neq("status", "resolved")
      .order("created_at", { ascending: false })
      .limit(10),
    adminClient
      .from("wallet_reconciliation_runs")
      .select("id, status, wallet_count, matched_count, mismatch_count, unmatched_entry_count, started_at")
      .order("started_at", { ascending: false })
      .limit(5),
  ]);
  if (alertsResult.error) {
    console.error("Could not load wallet security alerts:", alertsResult.error.message);
    throw new Error("Unable to load wallet security alerts.");
  }
  if (runsResult.error) {
    console.error("Could not load wallet reconciliation history:", runsResult.error.message);
    throw new Error("Unable to load wallet reconciliation history.");
  }
  const { data: settingRows, error: settingsError } = await adminClient
    .from("wallet_alert_settings")
    .select("alert_type, enabled, threshold, window_minutes")
    .order("alert_type");
  if (settingsError) {
    console.error("Could not load wallet alert settings:", settingsError.message);
    throw new Error("Unable to load wallet alert settings.");
  }
  return {
    openAlertCount: alertsResult.count ?? 0,
    alerts: alertsResult.data ?? [],
    alertSettings: (settingRows ?? []).map((setting) => ({
      ...setting,
      threshold: setting.threshold === null ? null : Number(setting.threshold),
      window_minutes: setting.window_minutes === null ? null : Number(setting.window_minutes),
    })),
    reconciliationRuns: (runsResult.data ?? []).map((run) => ({
      ...run,
      wallet_count: Number(run.wallet_count),
      matched_count: Number(run.matched_count),
      mismatch_count: Number(run.mismatch_count),
      unmatched_entry_count: Number(run.unmatched_entry_count),
    })),
  };
}

function getDhakaDateKey(timestamp: string) {
  const values = new Map(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date(timestamp))
      .map((part) => [part.type, part.value])
  );
  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

async function loadWalletBalanceSummary(adminClient: AdminClient) {
  let offset = 0;
  let total = 0;
  let walletCount = 0;
  let activeWalletCount = 0;
  let frozenWalletCount = 0;
  let reservedTotal = 0;
  let frozenTotal = 0;
  let legacyUnverifiedTotal = 0;
  let highest = 0;
  let lowest = Number.POSITIVE_INFINITY;

  while (true) {
    const { data, error } = await adminClient
      .from("wallets")
      .select("balance, status, reserved_balance, frozen_balance, legacy_unverified_payout_balance")
      .order("user_id", { ascending: true })
      .range(offset, offset + WALLET_ANALYTICS_PAGE_SIZE - 1);
    if (error) {
      console.error("Could not load Admin wallet balances:", error.message);
      throw new Error("Unable to load total wallet balances.");
    }

    for (const row of data) {
      const balance = Number(row.balance);
      total += balance;
      reservedTotal += Number(row.reserved_balance);
      frozenTotal += Number(row.frozen_balance);
      legacyUnverifiedTotal += Number(row.legacy_unverified_payout_balance);
      walletCount += 1;
      if (row.status === "active") activeWalletCount += 1;
      if (row.status === "frozen") frozenWalletCount += 1;
      highest = Math.max(highest, balance);
      lowest = Math.min(lowest, balance);
    }
    if (data.length < WALLET_ANALYTICS_PAGE_SIZE) break;
    offset += WALLET_ANALYTICS_PAGE_SIZE;
  }

  return {
    total,
    reservedTotal,
    frozenTotal,
    legacyUnverifiedTotal,
    liabilityTotal: total + reservedTotal + frozenTotal + legacyUnverifiedTotal,
    walletCount,
    activeWalletCount,
    frozenWalletCount,
    average: walletCount ? total / walletCount : 0,
    highest: walletCount ? highest : 0,
    lowest: walletCount ? lowest : 0,
  };
}

type DailyLedgerPoint = WalletAnalyticsData["dailyLedger"][number];

async function loadDailyLedger(adminClient: AdminClient) {
  const byDate = new Map<string, DailyLedgerPoint>();
  const creditTypes = new Set([
    "deposit",
    "admin_credit",
    "tournament_refund",
    "withdrawal_refund",
    "refund",
    "cashback",
  ]);
  const debitTypes = new Set([
    "withdrawal",
    "tournament_entry_fee",
    "admin_debit",
    "purchase_payment",
    "transaction_fee",
  ]);
  let offset = 0;

  while (true) {
    const { data, error } = await adminClient
      .from("wallet_transactions")
      .select("transaction_type, amount, created_at")
      .order("created_at", { ascending: true })
      .range(offset, offset + WALLET_ANALYTICS_PAGE_SIZE - 1);
    if (error) {
      console.error(
        "Could not aggregate Admin wallet transactions:",
        error.message
      );
      throw new Error("Unable to load wallet transaction analytics.");
    }

    for (const transaction of data) {
      const date = getDhakaDateKey(transaction.created_at);
      const amount = Number(transaction.amount);
      const point = byDate.get(date) ?? {
        date,
        transactionCount: 0,
        transactionVolume: 0,
        credits: 0,
        debits: 0,
        refunds: 0,
        minAmount: null,
        maxAmount: null,
        types: {},
      };
      point.transactionCount += 1;
      point.transactionVolume += amount;
      point.types[transaction.transaction_type] ??= { amount: 0, count: 0 };
      point.types[transaction.transaction_type].amount += amount;
      point.types[transaction.transaction_type].count += 1;
      if (creditTypes.has(transaction.transaction_type)) point.credits += amount;
      if (debitTypes.has(transaction.transaction_type)) point.debits += amount;
      if (transaction.transaction_type === "refund" || transaction.transaction_type === "tournament_refund") {
        point.refunds += amount;
      }
      point.minAmount =
        point.minAmount === null ? amount : Math.min(point.minAmount, amount);
      point.maxAmount =
        point.maxAmount === null ? amount : Math.max(point.maxAmount, amount);
      byDate.set(date, point);
    }
    if (data.length < WALLET_ANALYTICS_PAGE_SIZE) break;
    offset += WALLET_ANALYTICS_PAGE_SIZE;
  }

  return [...byDate.values()];
}

async function loadDailyFailedAttempts(adminClient: AdminClient) {
  const byDate = new Map<string, number>();
  let offset = 0;
  while (true) {
    const { data, error } = await adminClient
      .from("wallet_failed_attempts")
      .select("created_at")
      .order("created_at", { ascending: true })
      .range(offset, offset + WALLET_ANALYTICS_PAGE_SIZE - 1);
    if (error) {
      console.error("Could not aggregate Admin wallet failures:", error.message);
      throw new Error("Unable to load wallet failure analytics.");
    }
    for (const attempt of data) {
      const date = getDhakaDateKey(attempt.created_at);
      byDate.set(date, (byDate.get(date) ?? 0) + 1);
    }
    if (data.length < WALLET_ANALYTICS_PAGE_SIZE) break;
    offset += WALLET_ANALYTICS_PAGE_SIZE;
  }
  return [...byDate.entries()].map(([date, count]) => ({ date, count }));
}

type DailyRequestPoint = WalletAnalyticsData["dailyRequests"][number];

async function loadDailyRequestTotals(adminClient: AdminClient) {
  const byDate = new Map<string, DailyRequestPoint>();
  let offset = 0;

  function getPoint(date: string) {
    const existing = byDate.get(date);
    if (existing) return existing;
    const point: DailyRequestPoint = {
      date,
      requestCount: 0,
      completedRequestCount: 0,
      approvedRequestCount: 0,
      processingRequestCount: 0,
      cancelledRequestCount: 0,
      legacyUnverifiedWithdrawalCount: 0,
      pendingRequestCount: 0,
      rejectedRequestCount: 0,
      pendingWithdrawalCount: 0,
      pendingWithdrawalAmount: 0,
      rejectedWithdrawalCount: 0,
      withdrawalRequestCount: 0,
      completedWithdrawalCount: 0,
      completedWithdrawalReviewCount: 0,
      depositAmount: 0,
      withdrawalAmount: 0,
    };
    byDate.set(date, point);
    return point;
  }

  while (true) {
    const { data, error } = await adminClient
      .from("wallet_requests")
      .select("request_type, amount, status, created_at, reviewed_at, legacy_payout_status, payout_reference")
      .order("created_at", { ascending: true })
      .range(offset, offset + WALLET_ANALYTICS_PAGE_SIZE - 1);
    if (error) {
      console.error(
        "Could not aggregate Admin wallet requests:",
        error.message
      );
      throw new Error("Unable to load wallet request analytics.");
    }

    for (const request of data) {
      const amount = Number(request.amount);
      const requestPoint = getPoint(getDhakaDateKey(request.created_at));
      requestPoint.requestCount += 1;
      if (request.request_type === "withdrawal") {
        requestPoint.withdrawalRequestCount += 1;
      }
      if (request.status === "completed") {
        requestPoint.completedRequestCount += 1;
        if (request.request_type === "withdrawal") {
          if (request.legacy_payout_status === "unverified" || !request.payout_reference) {
            requestPoint.legacyUnverifiedWithdrawalCount += 1;
          } else {
            requestPoint.completedWithdrawalCount += 1;
          }
        }
      } else if (request.status === "pending") {
        requestPoint.pendingRequestCount += 1;
        if (request.request_type === "withdrawal") {
          requestPoint.pendingWithdrawalCount += 1;
          requestPoint.pendingWithdrawalAmount += amount;
        }
      } else if (request.status === "rejected") {
        requestPoint.rejectedRequestCount += 1;
        if (request.request_type === "withdrawal") {
          requestPoint.rejectedWithdrawalCount += 1;
        }
      } else if (request.status === "approved" || request.status === "processing") {
        if (request.status === "approved") requestPoint.approvedRequestCount += 1;
        if (request.status === "processing") requestPoint.processingRequestCount += 1;
        requestPoint.pendingRequestCount += 1;
        if (request.request_type === "withdrawal") {
          requestPoint.pendingWithdrawalCount += 1;
          requestPoint.pendingWithdrawalAmount += amount;
        }
      } else if (request.status === "cancelled") {
        requestPoint.cancelledRequestCount += 1;
      }

      if (
        request.status === "completed" &&
        request.reviewed_at &&
        (request.request_type !== "withdrawal" ||
          (request.legacy_payout_status !== "unverified" && Boolean(request.payout_reference)))
      ) {
        const completedPoint = getPoint(getDhakaDateKey(request.reviewed_at));
        if (request.request_type === "deposit") {
          completedPoint.depositAmount += amount;
        } else {
          completedPoint.withdrawalAmount += amount;
          completedPoint.completedWithdrawalReviewCount += 1;
        }
      }
    }
    if (data.length < WALLET_ANALYTICS_PAGE_SIZE) break;
    offset += WALLET_ANALYTICS_PAGE_SIZE;
  }

  return [...byDate.values()];
}

type WalletUserRecord = {
  id: string;
  name: string;
  email: string;
};

async function loadWalletUserDirectory(
  adminClient: AdminClient
): Promise<WalletUserRecord[]> {
  const users: WalletUserRecord[] = [];

  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: WALLET_ANALYTICS_PAGE_SIZE,
    });
    if (error) {
      console.error(
        "Could not load account details for Admin wallet history:",
        error.message
      );
      throw new Error(
        "Unable to load account details for wallet transaction history."
      );
    }

    users.push(
      ...data.users.map((user) => {
        const metadataName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : typeof user.user_metadata?.name === "string"
              ? user.user_metadata.name
              : "";
        const email = user.email ?? "";
        return {
          id: user.id,
          email,
          name: metadataName.trim() || email.split("@")[0] || "Name unavailable",
        };
      })
    );

    if (data.users.length < WALLET_ANALYTICS_PAGE_SIZE) return users;
  }
}

async function loadTeams(adminClient: AdminClient, userIds: string[]) {
  if (!userIds.length) return [];
  const { data, error } = await adminClient
    .from("teams")
    .select("owner_id, team_name, team_tag")
    .in("owner_id", userIds);
  if (error) {
    console.error(
      "Could not load team details for Admin wallet history:",
      error.message
    );
    throw new Error("Unable to load team details for wallet transaction history.");
  }
  return data;
}

async function loadUserRoles(adminClient: AdminClient, userIds: string[]) {
  if (!userIds.length) return [];
  const { data, error } = await adminClient
    .from("user_roles")
    .select("user_id, role")
    .in("user_id", userIds);
  if (error) {
    console.error(
      "Could not load account roles for Admin wallet history:",
      error.message
    );
    throw new Error("Unable to load account roles for wallet transaction history.");
  }
  return data;
}

async function loadLinkedWalletRequests(
  adminClient: AdminClient,
  requestIds: string[]
) {
  if (!requestIds.length) return [];
  const { data, error } = await adminClient
    .from("wallet_requests")
    .select("id, payment_method, status")
    .in("id", requestIds);
  if (error) {
    console.error(
      "Could not load wallet request details for Admin wallet history:",
      error.message
    );
    throw new Error("Unable to load wallet transaction request details.");
  }
  return data;
}
