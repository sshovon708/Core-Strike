"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatWalletAmount, formatWalletDate } from "@/components/wallet-history-lists";
import { AdminSummaryCard } from "@/components/admin-workspace-ui";
import StyledSelect from "@/components/styled-select";
import {
  fetchWalletTransactionPage,
  type WalletTransactionPage,
  runWalletReconciliationAction,
  scanWalletSecurityAlertsAction,
  updateWalletAlertSettingsAction,
  updateWalletSecurityAlertAction,
} from "@/app/admin/wallets/analytics/actions";

type TransactionTotals = Record<string, { amount: number; count: number }>;

export type AdminWalletTransaction = {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  team_name: string | null;
  team_tag: string | null;
  user_type: string;
  transaction_type: string;
  amount: number;
  balance_after: number;
  description: string;
  created_at: string;
  wallet_request_id: string | null;
  status: string;
  payment_method: string | null;
  reference_id?: string | null;
  reason_code?: string | null;
  counter_account?: string | null;
  actor_email?: string | null;
};

export type WalletAnalyticsData = {
  generatedAt: string;
  monitoring: {
    openAlertCount: number;
    alertSettings: {
      alert_type: string;
      enabled: boolean;
      threshold: number | null;
      window_minutes: number | null;
    }[];
    alerts: {
      id: string;
      alert_type: string;
      severity: string;
      description: string;
      status: string;
      created_at: string;
    }[];
    reconciliationRuns: {
      id: string;
      status: string;
      wallet_count: number;
      matched_count: number;
      mismatch_count: number;
      unmatched_entry_count: number;
      started_at: string;
    }[];
  };
  walletBalance: {
    total: number;
    reservedTotal: number;
    frozenTotal: number;
    legacyUnverifiedTotal: number;
    liabilityTotal: number;
    walletCount: number;
    activeWalletCount: number;
    frozenWalletCount: number;
    average: number;
    highest: number;
    lowest: number;
  };
  dailyLedger: {
    date: string;
    transactionCount: number;
    transactionVolume: number;
    credits: number;
    debits: number;
    refunds: number;
    minAmount: number | null;
    maxAmount: number | null;
    types: TransactionTotals;
  }[];
  dailyRequests: {
    date: string;
    requestCount: number;
    completedRequestCount: number;
    approvedRequestCount: number;
    processingRequestCount: number;
    cancelledRequestCount: number;
    legacyUnverifiedWithdrawalCount: number;
    pendingRequestCount: number;
    rejectedRequestCount: number;
    pendingWithdrawalCount: number;
    pendingWithdrawalAmount: number;
    rejectedWithdrawalCount: number;
    withdrawalRequestCount: number;
    completedWithdrawalCount: number;
    completedWithdrawalReviewCount: number;
    depositAmount: number;
    withdrawalAmount: number;
  }[];
  dailyFailures: { date: string; count: number }[];
  transactions: AdminWalletTransaction[];
  historyPage: number;
  historyPageCount: number;
  historyTotalCount: number;
};

type DatePreset = "today" | "yesterday" | "7d" | "30d" | "90d" | "year" | "custom";
type Granularity = "daily" | "weekly" | "monthly";
type DateRange = { from: string; to: string; previousFrom: string; previousTo: string };

const transactionLabels: Record<string, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  tournament_entry_fee: "Tournament fee",
  admin_credit: "Admin credit",
  tournament_refund: "Tournament refund",
  withdrawal_refund: "Withdrawal refund",
  withdrawal_payout: "Withdrawal payout",
  admin_debit: "Admin debit",
  refund: "Refund",
  cashback: "Cashback",
  purchase_payment: "Purchase payment",
  transaction_fee: "Transaction fee",
  balance_adjustment: "Balance adjustment",
  reversal: "Reversal",
};

const chartColors: Record<string, string> = {
  deposit: "#34d399",
  withdrawal: "#fb923c",
  tournament_entry_fee: "#f87171",
  admin_credit: "#a78bfa",
  tournament_refund: "#60a5fa",
  withdrawal_refund: "#facc15",
};

const datePresets: { value: DatePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom date range" },
];

export function AdminWalletAnalytics({ data }: { data: WalletAnalyticsData }) {
  const [preset, setPreset] = useState<DatePreset>("30d");
  const [customDates, setCustomDates] = useState({ from: "", to: "" });
  const [granularity, setGranularity] = useState<Granularity>("weekly");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [userTypeFilter, setUserTypeFilter] = useState("all");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [selectedTransaction, setSelectedTransaction] =
    useState<AdminWalletTransaction | null>(null);
  const [transactionPage, setTransactionPage] = useState<WalletTransactionPage>({
    transactions: data.transactions,
    page: data.historyPage,
    pageSize: 20,
    pageCount: data.historyPageCount,
    totalCount: data.historyTotalCount,
  });
  const [transactionPageLoading, setTransactionPageLoading] = useState(false);
  const [transactionPageError, setTransactionPageError] = useState("");
  const [transactionPageNumber, setTransactionPageNumber] = useState(1);
  const requestIdRef = useRef(0);

  const dateRange = useMemo(
    () => getDateRange(preset, data.generatedAt, customDates),
    [customDates, data.generatedAt, preset]
  );
  const rangeValid = Boolean(dateRange);
  const range = dateRange ?? getDateRange("30d", data.generatedAt, {})!;

  const rangeLedger = useMemo(
    () => data.dailyLedger.filter((point) => isInRange(point.date, range)),
    [data.dailyLedger, range]
  );
  const previousLedger = useMemo(
    () =>
      data.dailyLedger.filter((point) =>
        isInRange(point.date, { from: range.previousFrom, to: range.previousTo })
      ),
    [data.dailyLedger, range]
  );
  const rangeRequests = useMemo(
    () => data.dailyRequests.filter((point) => isInRange(point.date, range)),
    [data.dailyRequests, range]
  );
  const previousRequests = useMemo(
    () =>
      data.dailyRequests.filter((point) =>
        isInRange(point.date, { from: range.previousFrom, to: range.previousTo })
      ),
    [data.dailyRequests, range]
  );
  const rangeFailures = useMemo(
    () => data.dailyFailures
      .filter((point) => isInRange(point.date, range))
      .reduce((total, point) => total + point.count, 0),
    [data.dailyFailures, range]
  );

  const totals = useMemo(
    () => summarize(rangeLedger, rangeRequests),
    [rangeLedger, rangeRequests]
  );
  const previousTotals = useMemo(
    () => summarize(previousLedger, previousRequests),
    [previousLedger, previousRequests]
  );

  const visibleTransactions = rangeValid ? transactionPage.transactions : [];

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!rangeValid) return;

    void Promise.resolve().then(() => {
      if (requestId !== requestIdRef.current) return undefined;
      setTransactionPageLoading(true);
      setTransactionPageError("");
      return fetchWalletTransactionPage({
        page: transactionPageNumber,
        from: range.from,
        to: range.to,
        search: query,
        transactionType: typeFilter,
        status: statusFilter,
        userType: userTypeFilter,
        paymentMethod: paymentMethodFilter,
        minAmount,
        maxAmount,
      });
    }).then((result) => {
      if (!result || requestId !== requestIdRef.current) return;
      if (result.data) {
        setTransactionPage(result.data);
      } else {
        setTransactionPageError(result.error ?? "Unable to load wallet transactions.");
        setTransactionPage({
          transactions: [],
          page: transactionPageNumber,
          pageSize: 20,
          pageCount: 1,
          totalCount: 0,
        });
      }
    }).catch((error: unknown) => {
      if (requestId !== requestIdRef.current) return;
      console.error("Could not load filtered wallet transactions:", error);
      setTransactionPageError("Unable to load wallet transactions. Try again.");
    }).finally(() => {
      if (requestId === requestIdRef.current) setTransactionPageLoading(false);
    });

    return () => {
      requestIdRef.current += 1;
    };
  }, [
    maxAmount,
    minAmount,
    paymentMethodFilter,
    query,
    range.from,
    range.to,
    rangeValid,
    statusFilter,
    transactionPageNumber,
    typeFilter,
    userTypeFilter,
  ]);

  const chartBuckets = useMemo(
    () => buildChartBuckets(rangeLedger, rangeRequests, granularity),
    [granularity, rangeLedger, rangeRequests]
  );
  const activityBuckets = useMemo(
    () => buildActivityBuckets(rangeLedger, granularity),
    [granularity, rangeLedger]
  );

  function choosePreset(value: string) {
    const nextPreset = value as DatePreset;
    setTransactionPageNumber(1);
    if (nextPreset === "custom" && preset !== "custom") {
      const current = getDateRange(preset, data.generatedAt, {});
      setCustomDates({ from: current?.from ?? "", to: current?.to ?? "" });
    }
    setPreset(nextPreset);
  }

  function resetFilters() {
    setPreset("30d");
    setCustomDates({ from: "", to: "" });
    setQuery("");
    setTypeFilter("all");
    setStatusFilter("all");
    setUserTypeFilter("all");
    setPaymentMethodFilter("all");
    setMinAmount("");
    setMaxAmount("");
    setTransactionPageNumber(1);
  }

  function changeTransactionFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setTransactionPageNumber(1);
  }

  function exportCsv() {
    const summaryRows = [
      ["Report", "Wallet Analytics"],
      ["Date range", `${range.from} to ${range.to}`],
      ["Current wallet balance", data.walletBalance.total],
      ["Completed deposits", totals.depositAmount],
      ["Completed withdrawals", totals.withdrawalAmount],
      ["Refunds", totals.refundAmount],
      ["Transactions in selected range", totals.transactionCount],
      [],
      [
        "Transaction ID",
        "Team / User",
        "Team tag",
        "Email",
        "User type",
        "Transaction type",
        "Amount (BDT)",
        "Payment method",
        "Status",
        "Date",
      ],
      ...visibleTransactions.map((transaction) => [
        transaction.id,
        transaction.team_name || transaction.user_name,
        transaction.team_tag ?? "",
        transaction.user_email,
        transaction.user_type,
        transactionLabels[transaction.transaction_type] ?? transaction.transaction_type,
        transaction.amount,
        transaction.payment_method ?? "",
        transaction.status,
        transaction.created_at,
      ]),
    ];
    const csv = summaryRows
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `wallet-analytics-${range.from}-to-${range.to}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mt-6 space-y-9 sm:space-y-11">
      <div className="admin-directory-filter flex flex-col gap-3 rounded-lg border border-white/[0.08] p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(190px,0.7fr)_1fr] sm:items-end">
          <label className="block text-xs font-semibold tracking-wide text-foreground/60">
            Date range
            <StyledSelect
              ariaLabel="Analytics date range"
              value={preset}
              onChange={choosePreset}
              options={datePresets}
            />
          </label>
          {preset === "custom" ? (
            <div className="grid grid-cols-2 gap-2">
              <DateInput
                label="From"
                value={customDates.from}
                max={customDates.to || getDateKey(data.generatedAt)}
                onChange={(from) => {
                  setCustomDates((current) => ({ ...current, from }));
                  setTransactionPageNumber(1);
                }}
              />
              <DateInput
                label="To"
                value={customDates.to}
                min={customDates.from}
                max={getDateKey(data.generatedAt)}
                onChange={(to) => {
                  setCustomDates((current) => ({ ...current, to }));
                  setTransactionPageNumber(1);
                }}
              />
            </div>
          ) : (
            <p className="pb-2 text-xs text-foreground/45">
              {range.from} – {range.to} · Asia/Dhaka
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-orange-400/25 bg-orange-400/[0.08] px-4 text-sm font-semibold text-orange-100 transition hover:border-orange-300/50 hover:bg-orange-400/[0.13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
        >
          <ExportIcon />
          Export current view (CSV)
        </button>
      </div>

      {!rangeValid && (
        <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-sm text-red-100">
          Choose a valid custom date range. The start date must not be after the end date.
        </p>
      )}

      <section aria-labelledby="wallet-overview-title">
        <SectionHeading title="Wallet overview" id="wallet-overview-title" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AdminSummaryCard
            label="Total wallet liability"
            value={formatWalletAmount(data.walletBalance.liabilityTotal)}
            detail="Available + reserved + frozen + unverified legacy · not platform cash"
            icon="balance"
            tone="orange"
          />
          <AdminSummaryCard
            label="Available wallet balance"
            value={formatWalletAmount(data.walletBalance.total)}
            detail="Customer funds currently available"
            icon="active"
            tone="green"
          />
          <AdminSummaryCard
            label="Total deposits"
            value={formatWalletAmount(totals.depositAmount)}
            trend={getTrend(totals.depositAmount, previousTotals.depositAmount)}
            icon="deposit"
            tone="blue"
          />
          <AdminSummaryCard
            label="Total withdrawals"
            value={formatWalletAmount(totals.withdrawalAmount)}
            trend={getTrend(totals.withdrawalAmount, previousTotals.withdrawalAmount)}
            icon="withdrawal"
            tone="rose"
          />
          <AdminSummaryCard
            label="Pending withdrawals"
            value={formatNumber(totals.pendingWithdrawalCount)}
            detail={formatWalletAmount(totals.pendingWithdrawalAmount) + " awaiting review"}
            icon="pending"
            tone="amber"
          />
          <AdminSummaryCard
            label="Reserved withdrawals"
            value={formatWalletAmount(data.walletBalance.reservedTotal)}
            detail="Funds held for pending withdrawals"
            icon="withdrawal"
            tone="amber"
          />
          <AdminSummaryCard
            label="Active wallets"
            value={formatNumber(data.walletBalance.activeWalletCount)}
            detail="Wallets with a balance greater than ৳0"
            icon="active"
            tone="green"
          />
          <AdminSummaryCard
            label="Total wallet users"
            value={formatNumber(data.walletBalance.walletCount)}
            detail="Accounts with a wallet record"
            icon="users"
            tone="zinc"
          />
          <AdminSummaryCard
            label="Frozen wallet balance"
            value={formatWalletAmount(data.walletBalance.frozenTotal)}
            detail={`${formatNumber(data.walletBalance.frozenWalletCount)} frozen wallets`}
            icon="pending"
            tone="rose"
          />
          <AdminSummaryCard
            label="Legacy payout review"
            value={formatWalletAmount(data.walletBalance.legacyUnverifiedTotal)}
            detail="Completed historically without payout proof"
            icon="completed"
            tone="zinc"
          />
          <AdminSummaryCard
            label="Total refunds"
            value={formatWalletAmount(totals.refundAmount)}
            trend={getTrend(totals.refundAmount, previousTotals.refundAmount)}
            icon="completed"
            tone="blue"
          />
          <AdminSummaryCard
            label="Cashback given"
            value="Not tracked"
            detail="No cashback transaction type in the ledger"
            icon="credit"
            tone="zinc"
          />
        </div>
      </section>

      <section aria-labelledby="wallet-charts-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading title="Wallet activity" id="wallet-charts-title" />
          <label className="w-40 text-xs font-semibold text-foreground/55">
            Chart interval
            <StyledSelect
              ariaLabel="Chart interval"
              value={granularity}
              onChange={(value) => setGranularity(value as Granularity)}
              options={[
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
              ]}
            />
          </label>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <Panel title="Completed deposits vs withdrawals">
            <GroupedBarChart buckets={chartBuckets} />
          </Panel>
          <Panel title="Transaction distribution">
            <TransactionDistribution totals={totals.typeTotals} />
          </Panel>
          <Panel title="Daily transaction volume">
            <ActivityChart buckets={activityBuckets} />
          </Panel>
          <UnavailablePanel
            title="Wallet balance growth"
            message="Historical wallet balance snapshots are not stored. The current balance is available, but a trustworthy growth chart needs dated balance snapshots."
          />
          <UnavailablePanel
            title="Wallet user growth"
            message="The database does not record when a wallet was opened. Account registration dates are not a safe substitute for wallet growth."
          />
        </div>
      </section>

      <section aria-labelledby="wallet-statistics-title">
        <SectionHeading title="Wallet statistics" id="wallet-statistics-title" />
        <p className="mt-2 text-xs text-foreground/45">
          Balance figures are current snapshots. Credits, debits, and refunds use the selected date range.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <CompactStat label="Active wallets" value={formatNumber(data.walletBalance.activeWalletCount)} />
          <CompactStat label="Frozen wallets" value={formatNumber(data.walletBalance.frozenWalletCount)} />
          <CompactStat label="Available average balance" value={formatWalletAmount(data.walletBalance.average)} />
          <CompactStat label="Highest available balance" value={formatWalletAmount(data.walletBalance.highest)} />
          <CompactStat label="Lowest available balance" value={formatWalletAmount(data.walletBalance.lowest)} />
          <CompactStat label="Reserved withdrawal liability" value={formatWalletAmount(data.walletBalance.reservedTotal)} />
          <CompactStat label="Frozen wallet liability" value={formatWalletAmount(data.walletBalance.frozenTotal)} />
          <CompactStat label="Unverified legacy payout liability" value={formatWalletAmount(data.walletBalance.legacyUnverifiedTotal)} />
          <CompactStat label="Total wallet credits" value={formatWalletAmount(totals.credits)} />
          <CompactStat label="Total wallet debits" value={formatWalletAmount(totals.debits)} />
          <CompactStat label="Refund amount" value={formatWalletAmount(totals.refundAmount)} />
          <CompactStat label="Cashback amount" value="Not tracked" />
        </div>
      </section>

      <section aria-labelledby="transaction-analytics-title">
        <SectionHeading title="Transaction analytics" id="transaction-analytics-title" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CompactStat label="Ledger transactions" value={formatNumber(totals.transactionCount)} />
          <CompactStat label="Posted ledger entries" value={formatNumber(totals.transactionCount)} />
          <CompactStat label="Pending wallet requests" value={formatNumber(totals.pendingRequestCount)} />
          <CompactStat label="Rejected wallet requests" value={formatNumber(totals.rejectedRequestCount)} />
          <CompactStat label="Recorded failed attempts" value={formatNumber(rangeFailures)} />
          <CompactStat label="Cancelled requests" value={formatNumber(totals.cancelledRequestCount)} />
          <CompactStat
            label="Average transaction amount"
            value={formatMaybeAmount(totals.transactionAverage)}
          />
          <CompactStat label="Largest transaction" value={formatMaybeAmount(totals.largestTransaction)} />
          <CompactStat label="Smallest transaction" value={formatMaybeAmount(totals.smallestTransaction)} />
          <CompactStat label="Transaction success rate" value="Not reliable" />
        </div>
        <p className="mt-3 text-xs text-foreground/45">
          Failed attempts are logged by wallet operations, but validation failures and external provider outcomes are not a complete success-rate denominator. This rate is intentionally not estimated.
        </p>
      </section>

      <section aria-labelledby="withdrawal-analytics-title">
        <SectionHeading title="Withdrawal analytics" id="withdrawal-analytics-title" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CompactStat label="Withdrawal requests" value={formatNumber(totals.withdrawalRequestCount)} />
          <CompactStat label="Approved withdrawals" value={formatNumber(totals.completedWithdrawalCount)} />
          <CompactStat label="Pending withdrawals" value={formatNumber(totals.pendingWithdrawalCount)} />
          <CompactStat label="Rejected withdrawals" value={formatNumber(totals.rejectedWithdrawalCount)} />
          <CompactStat label="Completed withdrawal amount" value={formatWalletAmount(totals.withdrawalAmount)} />
          <CompactStat
            label="Average completed withdrawal"
            value={formatMaybeAmount(totals.averageWithdrawalAmount)}
          />
          <CompactStat label="Withdrawal fees" value="Not tracked" />
          <CompactStat
            label="Approval rate of decided requests"
            value={formatRate(totals.withdrawalApprovalRate)}
          />
        </div>
        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-foreground/80">Withdrawal request statuses</h3>
          <StatusBreakdown
            completed={totals.completedWithdrawalCount}
            pending={totals.pendingWithdrawalCount}
            rejected={totals.rejectedWithdrawalCount}
          />
          <p className="mt-3 text-[11px] text-foreground/40">
            Request counts are grouped by submission date; completed withdrawal amounts use review date. Pending requests are excluded from completed totals.
          </p>
        </div>
      </section>

      <section aria-labelledby="wallet-types-title">
        <SectionHeading title="Wallet types" id="wallet-types-title" />
        <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-sm leading-6 text-foreground/55 sm:p-5">
          This project currently has one customer wallet per account. Seller and admin/platform wallet ledgers are not configured. Wallet liability is not platform revenue or a bank/cash balance.
        </div>
      </section>

      <section aria-labelledby="wallet-monitoring-title">
        <SectionHeading title="Reconciliation & security monitoring" id="wallet-monitoring-title" />
        <WalletMonitoringPanel
          alerts={data.monitoring.alerts}
          alertSettings={data.monitoring.alertSettings}
          openAlertCount={data.monitoring.openAlertCount}
          reconciliationRuns={data.monitoring.reconciliationRuns}
        />
      </section>

      <section aria-labelledby="wallet-history-title">
        <SectionHeading title="Recent transactions" id="wallet-history-title" />
        <div className="admin-management-section mt-4">
          <header className="admin-management-section-header">
            <div>
              <p>Ledger browser</p>
              <h2>Filtered transactions</h2>
            </div>
            <span>{transactionPage.totalCount} entries</span>
          </header>
          <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(200px,1.4fr)_repeat(4,minmax(120px,1fr))_repeat(2,minmax(110px,0.7fr))_auto]">
            <label className="col-span-2 block text-xs font-semibold tracking-wide text-foreground/60 lg:col-span-1">
              Search ID, team or user
              <input
                type="search"
                value={query}
                maxLength={120}
                onChange={(event) => changeTransactionFilter(setQuery, event.target.value)}
                placeholder="Transaction ID or name"
                className="mt-2 w-full px-4 placeholder:text-foreground/35"
              />
            </label>
            <FilterSelect
              label="Transaction type"
              ariaLabel="Transaction type"
              value={typeFilter}
              onChange={(value) => changeTransactionFilter(setTypeFilter, value)}
              options={[
                { value: "all", label: "All types" },
                ...Object.entries(transactionLabels).map(([value, label]) => ({ value, label })),
              ]}
            />
            <FilterSelect
              label="Status"
              ariaLabel="Transaction status"
              value={statusFilter}
              onChange={(value) => changeTransactionFilter(setStatusFilter, value)}
              options={[
                { value: "all", label: "All statuses" },
                { value: "completed", label: "Completed" },
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "processing", label: "Processing" },
                { value: "rejected", label: "Rejected" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
            <FilterSelect
              label="User type"
              ariaLabel="User type"
              value={userTypeFilter}
              onChange={(value) => changeTransactionFilter(setUserTypeFilter, value)}
              options={[
                { value: "all", label: "All user types" },
                { value: "customer", label: "Customer" },
                { value: "moderator", label: "Moderator" },
                { value: "admin", label: "Admin" },
                { value: "founder", label: "Founder" },
              ]}
            />
            <FilterSelect
              label="Payment method"
              ariaLabel="Payment method"
              value={paymentMethodFilter}
              onChange={(value) => changeTransactionFilter(setPaymentMethodFilter, value)}
              options={[
                { value: "all", label: "All methods" },
                { value: "bKash", label: "bKash" },
                { value: "Nagad", label: "Nagad" },
                { value: "none", label: "Not applicable" },
              ]}
            />
            <label className="block text-xs font-semibold tracking-wide text-foreground/60">
              Minimum amount
              <input
                type="text"
                inputMode="decimal"
                value={minAmount}
                onChange={(event) => changeTransactionFilter(setMinAmount, event.target.value)}
                placeholder="৳0"
                className="mt-2 w-full px-4 placeholder:text-foreground/35"
              />
            </label>
            <label className="block text-xs font-semibold tracking-wide text-foreground/60">
              Maximum amount
              <input
                type="text"
                inputMode="decimal"
                value={maxAmount}
                onChange={(event) => changeTransactionFilter(setMaxAmount, event.target.value)}
                placeholder="No limit"
                className="mt-2 w-full px-4 placeholder:text-foreground/35"
              />
            </label>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/10 px-3 text-xs font-semibold text-foreground/65 transition hover:border-orange-400/40 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
            >
              Reset
            </button>
          </div>
          <p className="mt-3 text-xs text-foreground/40">
            Date, amount, search, type, status, user, and payment filters run against the full dataset on the server.
          </p>
        </div>

        <div aria-live="polite" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/45">
          <p>{formatNumber(transactionPage.totalCount)} matching transactions</p>
          {transactionPage.pageCount > 1 && <p>Page {transactionPage.page} of {transactionPage.pageCount}</p>}
        </div>
        {transactionPageError ? (
          <p role="alert" className="mt-3 rounded-xl border border-red-400/20 bg-red-400/[0.05] px-4 py-3 text-sm text-red-200">
            {transactionPageError}
          </p>
        ) : rangeValid && transactionPageLoading && !visibleTransactions.length ? (
          <p role="status" className="mt-3 rounded-xl border border-white/[0.08] px-4 py-8 text-center text-sm text-foreground/50">
            Loading filtered transactions...
          </p>
        ) : visibleTransactions.length ? (
          <div className="admin-data-table mt-3 overflow-x-auto rounded-lg border border-white/[0.08]">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-white/[0.025] text-[10px] uppercase tracking-wider text-foreground/45">
                <tr>
                  <th className="px-4 py-3 font-semibold">Transaction ID</th>
                  <th className="px-4 py-3 font-semibold">User / team</th>
                  <th className="px-4 py-3 font-semibold">User type</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Date & time</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visibleTransactions.map((transaction) => (
                  <tr key={transaction.id} className="transition hover:bg-white/[0.025]">
                    <td className="max-w-36 truncate px-4 py-3 font-mono text-foreground/55" title={transaction.id}>
                      {transaction.id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-44 truncate font-semibold text-foreground">
                        {transaction.team_name || transaction.user_name}
                        {transaction.team_tag && ` (${transaction.team_tag})`}
                      </p>
                      <p className="mt-0.5 max-w-44 truncate text-[10px] text-foreground/40">{transaction.user_email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-foreground/65">{transaction.user_type}</td>
                    <td className="px-4 py-3 text-foreground/65">
                      {transactionLabels[transaction.transaction_type] ?? transaction.transaction_type}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">
                      {formatWalletAmount(transaction.amount)}
                    </td>
                    <td className="px-4 py-3 text-foreground/55">{transaction.payment_method ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-foreground/55">
                      {formatWalletDate(transaction.created_at)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={transaction.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTransaction(transaction)}
                        className="rounded-lg border border-white/10 px-2.5 py-1.5 font-semibold text-foreground/65 transition hover:border-orange-400/40 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                        aria-label={`View transaction ${transaction.id}`}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
            <p className="text-sm font-semibold text-foreground/70">No transactions match these filters</p>
            <p className="mt-1 text-xs text-foreground/40">Try another date range or reset the transaction filters.</p>
          </div>
        )}

        {transactionPage.pageCount > 1 && (
          <nav aria-label="Wallet transaction history pages" className="mt-4 flex items-center justify-between gap-3">
            {transactionPage.page > 1 ? (
              <button
                type="button"
                onClick={() => setTransactionPageNumber((current) => Math.max(1, current - 1))}
                disabled={transactionPageLoading}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-40"
              >
                Previous
              </button>
            ) : <span />}
            <span className="text-xs text-foreground/45">
              Showing {transactionPage.totalCount ? (transactionPage.page - 1) * 20 + 1 : 0}–{Math.min(transactionPage.page * 20, transactionPage.totalCount)}
            </span>
            {transactionPage.page < transactionPage.pageCount ? (
              <button
                type="button"
                onClick={() => setTransactionPageNumber((current) => current + 1)}
                disabled={transactionPageLoading}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-40"
              >
                Next
              </button>
            ) : <span />}
          </nav>
        )}
      </section>

      {selectedTransaction && (
        <TransactionDetails
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
        />
      )}
    </div>
  );
}

type MonitoringAlert = WalletAnalyticsData["monitoring"]["alerts"][number];
type ReconciliationRun = WalletAnalyticsData["monitoring"]["reconciliationRuns"][number];
type WalletAlertSetting = WalletAnalyticsData["monitoring"]["alertSettings"][number];

function alertSettingTitle(alertType: string) {
  const labels: Record<string, string> = {
    high_value_transaction: "High-value transaction",
    failed_attempts: "Repeated failed attempts",
    pending_withdrawal_warning: "Pending withdrawal warning",
    pending_withdrawal_escalation: "Pending withdrawal escalation",
    unusual_transaction: "Unusual transaction",
  };
  return labels[alertType] ?? alertType.replaceAll("_", " ");
}

function alertSettingHint(alertType: string) {
  if (alertType === "high_value_transaction") return "Alert on a posted transaction at or above this amount.";
  if (alertType === "failed_attempts") return "Alert when one user reaches this many logged failures during the time window.";
  if (alertType === "pending_withdrawal_warning") return "Age in hours before a warning is raised.";
  if (alertType === "pending_withdrawal_escalation") return "Age in hours before a critical escalation is raised.";
  return "Alert above this multiple of the user's prior category average. A fixed BDT fallback also applies.";
}

function alertSettingThresholdLabel(alertType: string) {
  if (alertType === "high_value_transaction") return "Amount (BDT)";
  if (alertType === "failed_attempts") return "Failed attempts";
  if (alertType === "pending_withdrawal_warning" || alertType === "pending_withdrawal_escalation") return "Hours";
  return "Average multiple";
}

function WalletMonitoringPanel({
  alerts,
  alertSettings,
  openAlertCount,
  reconciliationRuns,
}: {
  alerts: MonitoringAlert[];
  alertSettings: WalletAlertSetting[];
  openAlertCount: number;
  reconciliationRuns: ReconciliationRun[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [settings, setSettings] = useState(alertSettings);
  const latestRun = reconciliationRuns[0];

  function saveSettings(setting: WalletAlertSetting) {
    startTransition(async () => {
      setFeedback("");
      try {
        const result = await updateWalletAlertSettingsAction(
          setting.alert_type,
          setting.enabled,
          setting.threshold ?? 0,
          setting.window_minutes,
          crypto.randomUUID()
        );
        if (result.error) {
          setFeedback(result.error);
          return;
        }
        setFeedback("Wallet alert settings saved.");
        router.refresh();
      } catch (error) {
        console.error("Could not save wallet alert settings:", error);
        setFeedback("Wallet alert settings could not be updated.");
      }
    });
  }

  function runReconciliation() {
    startTransition(async () => {
      setFeedback("");
      try {
        const result = await runWalletReconciliationAction();
        if (result.error) {
          setFeedback(result.error);
          return;
        }
        setFeedback("Wallet reconciliation completed.");
        router.refresh();
      } catch (error) {
        console.error("Could not run wallet reconciliation:", error);
        setFeedback("Wallet reconciliation could not be completed.");
      }
    });
  }

  function scanAlerts() {
    startTransition(async () => {
      setFeedback("");
      try {
        const result = await scanWalletSecurityAlertsAction();
        if (result.error) {
          setFeedback(result.error);
          return;
        }
        setFeedback(`${formatNumber(result.created ?? 0)} new alerts created.`);
        router.refresh();
      } catch (error) {
        console.error("Could not scan wallet security alerts:", error);
        setFeedback("Wallet alert scan could not be completed.");
      }
    });
  }

  function updateAlert(alertId: string, status: "acknowledged" | "resolved") {
    startTransition(async () => {
      setFeedback("");
      try {
        const result = await updateWalletSecurityAlertAction(
          alertId,
          status,
          crypto.randomUUID()
        );
        if (result.error) {
          setFeedback(result.error);
          return;
        }
        setFeedback(`Alert ${status}.`);
        router.refresh();
      } catch (error) {
        console.error("Could not update wallet security alert:", error);
        setFeedback("Wallet alert could not be updated.");
      }
    });
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompactStat
          label="Reconciliation wallets checked"
          value={latestRun ? formatNumber(latestRun.wallet_count) : "Not run"}
        />
        <CompactStat
          label="Matched wallet buckets"
          value={latestRun ? formatNumber(latestRun.matched_count) : "Not run"}
        />
        <CompactStat
          label="Balance mismatches"
          value={latestRun ? formatNumber(latestRun.mismatch_count) : "Not run"}
        />
        <CompactStat
          label="Unmatched ledger entries"
          value={latestRun ? formatNumber(latestRun.unmatched_entry_count) : "Not run"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={runReconciliation}
          disabled={isPending}
          className="min-h-10 rounded-xl border border-orange-400/25 bg-orange-400/[0.08] px-4 text-xs font-semibold text-orange-100 transition hover:bg-orange-400/[0.13] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:cursor-wait disabled:opacity-50"
        >
          {isPending ? "Working..." : "Run reconciliation"}
        </button>
        <button
          type="button"
          onClick={scanAlerts}
          disabled={isPending}
          className="min-h-10 rounded-xl border border-white/10 px-4 text-xs font-semibold text-foreground/70 transition hover:border-white/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:cursor-wait disabled:opacity-50"
        >
          Scan for alerts
        </button>
        <p aria-live="polite" role={feedback && /could not|unable|invalid/i.test(feedback) ? "alert" : "status"} className="text-xs text-foreground/55">
          {feedback}
        </p>
      </div>

      {latestRun && (
        <p className="text-[11px] text-foreground/40">
          Latest reconciliation: {formatWalletDate(latestRun.started_at)} · {latestRun.status}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
        <h3 className="border-b border-white/[0.08] px-4 py-3 text-sm font-semibold text-foreground/80">
          Alert thresholds
        </h3>
        <ul className="divide-y divide-white/[0.06]">
          {settings.map((setting) => {
            const title = alertSettingTitle(setting.alert_type);
            return (
              <li key={setting.alert_type} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(160px,1fr)_auto_auto_auto] sm:items-end">
                <div>
                  <p className="text-sm font-semibold text-foreground/75">{title}</p>
                  <p className="mt-1 text-[10px] text-foreground/40">{alertSettingHint(setting.alert_type)}</p>
                </div>
                <label className="flex min-h-10 items-center gap-2 text-xs text-foreground/60">
                  <input
                    type="checkbox"
                    checked={setting.enabled}
                    onChange={(event) => setSettings((current) => current.map((item) =>
                      item.alert_type === setting.alert_type
                        ? { ...item, enabled: event.target.checked }
                        : item
                    ))}
                    className="size-4 accent-orange-400"
                  />
                  Enabled
                </label>
                <label className="block text-xs text-foreground/55">
                  {alertSettingThresholdLabel(setting.alert_type)}
                  <input
                    type="number"
                    min="0.01"
                    step={setting.alert_type === "high_value_transaction" ? "100" : "1"}
                    value={setting.threshold ?? ""}
                    onChange={(event) => {
                      const threshold = event.target.value === "" ? null : Number(event.target.value);
                      setSettings((current) => current.map((item) =>
                        item.alert_type === setting.alert_type ? { ...item, threshold } : item
                      ));
                    }}
                    className="mt-1 w-full px-4"
                  />
                </label>
                {setting.window_minutes !== null ? (
                  <label className="block text-xs text-foreground/55">
                    Window (minutes)
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={setting.window_minutes}
                      onChange={(event) => {
                        const windowMinutes = event.target.value === "" ? null : Number(event.target.value);
                        setSettings((current) => current.map((item) =>
                          item.alert_type === setting.alert_type
                            ? { ...item, window_minutes: windowMinutes }
                            : item
                        ));
                      }}
                      className="mt-1 w-full px-4"
                    />
                  </label>
                ) : (
                  <button
                    type="button"
                    onClick={() => saveSettings(setting)}
                    disabled={isPending}
                    className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-semibold text-foreground/65 transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-50"
                  >
                    Save
                  </button>
                )}
                {setting.window_minutes !== null && (
                  <button
                    type="button"
                    onClick={() => saveSettings(setting)}
                    disabled={isPending}
                    className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-semibold text-foreground/65 transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-50 sm:col-start-4"
                  >
                    Save
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02]">
        <div className="border-b border-white/[0.08] px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground/80">
            Unresolved security alerts <span className="text-foreground/40">({formatNumber(openAlertCount)})</span>
          </h3>
        </div>
        {alerts.length ? (
          <ul className="divide-y divide-white/[0.06]">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${alert.severity === "critical" ? "border-red-400/20 bg-red-400/[0.08] text-red-200" : alert.severity === "warning" ? "border-amber-400/20 bg-amber-400/[0.08] text-amber-100" : "border-sky-400/20 bg-sky-400/[0.08] text-sky-100"}`}>
                      {alert.severity}
                    </span>
                    <span className="text-xs font-semibold text-foreground/70">
                      {alert.alert_type.replaceAll("_", " ")}
                    </span>
                    <span className="text-[10px] text-foreground/40">{alert.status}</span>
                  </div>
                  <p className="mt-1 break-words text-sm text-foreground/75">{alert.description}</p>
                  <p className="mt-1 text-[10px] text-foreground/40">{formatWalletDate(alert.created_at)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {alert.status === "open" && (
                    <button
                      type="button"
                      onClick={() => updateAlert(alert.id, "acknowledged")}
                      disabled={isPending}
                      className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-semibold text-foreground/65 transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-50"
                    >
                      Acknowledge
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateAlert(alert.id, "resolved")}
                    disabled={isPending}
                    className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-semibold text-foreground/65 transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:opacity-50"
                  >
                    Resolve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-foreground/45">
            No unresolved wallet security alerts.
          </p>
        )}
        {openAlertCount > alerts.length && (
          <p className="border-t border-white/[0.06] px-4 py-3 text-xs text-foreground/40">
            Showing the latest {alerts.length} of {formatNumber(openAlertCount)} unresolved alerts.
          </p>
        )}
      </div>

      <div className="admin-data-table overflow-x-auto rounded-lg border border-white/[0.08]">
        <h3 className="border-b border-white/[0.08] px-4 py-3 text-sm font-semibold text-foreground/80">
          Reconciliation history
        </h3>
        {reconciliationRuns.length ? (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-foreground/40">
              <tr>
                <th className="px-4 py-3 font-semibold">Started</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Wallets</th>
                <th className="px-4 py-3 text-right font-semibold">Mismatches</th>
                <th className="px-4 py-3 text-right font-semibold">Unmatched entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {reconciliationRuns.map((run) => (
                <tr key={run.id}>
                  <td className="px-4 py-3 text-foreground/65">{formatWalletDate(run.started_at)}</td>
                  <td className="px-4 py-3 capitalize text-foreground/65">{run.status}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground/65">{formatNumber(run.wallet_count)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground/65">{formatNumber(run.mismatch_count)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground/65">{formatNumber(run.unmatched_entry_count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-foreground/45">
            No reconciliation runs have been recorded.
          </p>
        )}
      </div>
    </div>
  );
}

function getDateKey(timestamp: string) {
  const parts = new Map(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date(timestamp))
      .map((part) => [part.type, part.value])
  );
  return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
}

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getDateRange(
  preset: DatePreset,
  generatedAt: string,
  customDates: { from?: string; to?: string }
): DateRange | null {
  const today = getDateKey(generatedAt);
  let from = today;
  let to = today;
  if (preset === "yesterday") from = to = shiftDate(today, -1);
  if (preset === "7d") from = shiftDate(today, -6);
  if (preset === "30d") from = shiftDate(today, -29);
  if (preset === "90d") from = shiftDate(today, -89);
  if (preset === "year") from = `${today.slice(0, 4)}-01-01`;
  if (preset === "custom") {
    from = customDates.from ?? "";
    to = customDates.to ?? "";
  }
  if (!from || !to || from > to || to > today) return null;
  const dayCount =
    Math.round(
      (new Date(`${to}T00:00:00.000Z`).getTime() -
        new Date(`${from}T00:00:00.000Z`).getTime()) /
        86_400_000
    ) + 1;
  let previousFrom = shiftDate(from, -dayCount);
  let previousTo = shiftDate(from, -1);
  if (preset === "year") {
    const previousYearEnd = new Date(`${today}T00:00:00.000Z`);
    previousYearEnd.setUTCFullYear(previousYearEnd.getUTCFullYear() - 1);
    if (previousYearEnd.getUTCMonth() !== Number(today.slice(5, 7)) - 1) {
      previousYearEnd.setUTCDate(0);
    }
    previousTo = previousYearEnd.toISOString().slice(0, 10);
    previousFrom = `${previousTo.slice(0, 4)}-01-01`;
  }
  return {
    from,
    to,
    previousFrom,
    previousTo,
  };
}

function isInRange(date: string, range: Pick<DateRange, "from" | "to">) {
  return date >= range.from && date <= range.to;
}

function summarize(
  ledger: WalletAnalyticsData["dailyLedger"],
  requests: WalletAnalyticsData["dailyRequests"]
) {
  const result = {
    depositAmount: 0,
    withdrawalAmount: 0,
    pendingWithdrawalCount: 0,
    pendingWithdrawalAmount: 0,
    rejectedWithdrawalCount: 0,
    completedWithdrawalCount: 0,
    completedWithdrawalReviewCount: 0,
    withdrawalRequestCount: 0,
    pendingRequestCount: 0,
    rejectedRequestCount: 0,
    completedRequestCount: 0,
    approvedRequestCount: 0,
    processingRequestCount: 0,
    cancelledRequestCount: 0,
    legacyUnverifiedWithdrawalCount: 0,
    refundAmount: 0,
    credits: 0,
    debits: 0,
    transactionCount: 0,
    transactionVolume: 0,
    transactionAverage: 0,
    largestTransaction: null as number | null,
    smallestTransaction: null as number | null,
    averageWithdrawalAmount: null as number | null,
    withdrawalApprovalRate: null as number | null,
    typeTotals: {} as TransactionTotals,
  };

  for (const point of ledger) {
    result.transactionCount += point.transactionCount;
    result.transactionVolume += point.transactionVolume;
    result.credits += point.credits;
    result.debits += point.debits;
    result.refundAmount += point.refunds;
    if (point.minAmount !== null) {
      result.smallestTransaction =
        result.smallestTransaction === null
          ? point.minAmount
          : Math.min(result.smallestTransaction, point.minAmount);
    }
    if (point.maxAmount !== null) {
      result.largestTransaction =
        result.largestTransaction === null
          ? point.maxAmount
          : Math.max(result.largestTransaction, point.maxAmount);
    }
    for (const [type, values] of Object.entries(point.types)) {
      result.typeTotals[type] ??= { amount: 0, count: 0 };
      result.typeTotals[type].amount += values.amount;
      result.typeTotals[type].count += values.count;
    }
  }
  result.transactionAverage = result.transactionCount
    ? result.transactionVolume / result.transactionCount
    : 0;

  for (const point of requests) {
    result.depositAmount += point.depositAmount;
    result.withdrawalAmount += point.withdrawalAmount;
    result.pendingWithdrawalCount += point.pendingWithdrawalCount;
    result.pendingWithdrawalAmount += point.pendingWithdrawalAmount;
    result.rejectedWithdrawalCount += point.rejectedWithdrawalCount;
    result.completedWithdrawalCount += point.completedWithdrawalCount;
    result.completedWithdrawalReviewCount += point.completedWithdrawalReviewCount;
    result.withdrawalRequestCount += point.withdrawalRequestCount;
    result.pendingRequestCount += point.pendingRequestCount;
    result.rejectedRequestCount += point.rejectedRequestCount;
    result.completedRequestCount += point.completedRequestCount;
    result.approvedRequestCount += point.approvedRequestCount;
    result.processingRequestCount += point.processingRequestCount;
    result.cancelledRequestCount += point.cancelledRequestCount;
    result.legacyUnverifiedWithdrawalCount += point.legacyUnverifiedWithdrawalCount;
  }
  const decidedWithdrawals =
    result.completedWithdrawalCount + result.rejectedWithdrawalCount;
  result.withdrawalApprovalRate = decidedWithdrawals
    ? result.completedWithdrawalCount / decidedWithdrawals
    : null;
  result.averageWithdrawalAmount = result.completedWithdrawalReviewCount
    ? result.withdrawalAmount / result.completedWithdrawalReviewCount
    : null;
  return result;
}

function getTrend(current: number, previous: number) {
  if (previous === 0) {
    return {
      label: current === 0 ? "0% vs previous period" : "New vs previous period",
      direction: current === 0 ? "flat" : "up",
    } as const;
  }
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(Math.abs(change));
  return {
    label: `${change > 0 ? "+" : change < 0 ? "−" : ""}${rounded}% vs previous period`,
    direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
  } as const;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatMaybeAmount(value: number | null) {
  return value === null ? "—" : formatWalletAmount(value);
}

function formatRate(value: number | null) {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function groupKey(date: string, granularity: Granularity) {
  if (granularity === "monthly") return date.slice(0, 7);
  if (granularity === "weekly") {
    const value = new Date(`${date}T00:00:00.000Z`);
    const mondayOffset = (value.getUTCDay() + 6) % 7;
    return shiftDate(date, -mondayOffset);
  }
  return date;
}

function labelForBucket(key: string, granularity: Granularity) {
  if (granularity === "monthly") {
    const date = new Date(`${key}-01T00:00:00.000Z`);
    return date.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  if (granularity === "weekly") return `Week of ${key.slice(5)}`;
  return key.slice(5);
}

function buildChartBuckets(
  ledger: WalletAnalyticsData["dailyLedger"],
  requests: WalletAnalyticsData["dailyRequests"],
  granularity: Granularity
) {
  const grouped = new Map<string, { key: string; label: string; deposits: number; withdrawals: number }>();
  const dates = new Set([...ledger.map((point) => point.date), ...requests.map((point) => point.date)]);
  for (const date of dates) {
    const key = groupKey(date, granularity);
    grouped.set(key, grouped.get(key) ?? {
      key,
      label: labelForBucket(key, granularity),
      deposits: 0,
      withdrawals: 0,
    });
  }
  const requestsByDate = new Map(requests.map((point) => [point.date, point]));
  for (const date of dates) {
    const bucket = grouped.get(groupKey(date, granularity))!;
    const request = requestsByDate.get(date);
    if (request) {
      bucket.deposits += request.depositAmount;
      bucket.withdrawals += request.withdrawalAmount;
    }
  }
  return [...grouped.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function buildActivityBuckets(
  ledger: WalletAnalyticsData["dailyLedger"],
  granularity: Granularity
) {
  const grouped = new Map<string, { key: string; label: string; count: number }>();
  for (const point of ledger) {
    const key = groupKey(point.date, granularity);
    const bucket = grouped.get(key) ?? {
      key,
      label: labelForBucket(key, granularity),
      count: 0,
    };
    bucket.count += point.transactionCount;
    grouped.set(key, bucket);
  }
  return [...grouped.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function DateInput({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-foreground/55">
      {label}
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full px-4"
      />
    </label>
  );
}

function CompactStat({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
      <p className="text-[11px] text-foreground/45">{label}</p>
      <p className="mt-1.5 break-words text-base font-semibold tabular-nums text-foreground/85">{value}</p>
    </article>
  );
}

function SectionHeading({ title, id }: { title: string; id?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-gradient-to-b from-orange-400 via-orange-500 to-red-600" />
      <h2 id={id} className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h2>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-foreground/80">{title}</h3>
      {children}
    </div>
  );
}

function GroupedBarChart({
  buckets,
}: {
  buckets: ReturnType<typeof buildChartBuckets>;
}) {
  const max = Math.max(1, ...buckets.map((bucket) => Math.max(bucket.deposits, bucket.withdrawals)));
  if (!buckets.length) return <ChartEmpty message="No completed wallet requests in this period." />;
  return (
    <div className="mt-4">
      <div className="mb-3 flex gap-4 text-[10px] text-foreground/50">
        <LegendDot label="Deposits" color="#34d399" />
        <LegendDot label="Withdrawals" color="#fb923c" />
      </div>
      <div role="img" aria-label="Completed deposits compared with completed withdrawals" className="flex min-h-48 items-end gap-2 overflow-x-auto border-b border-l border-white/[0.08] px-2 pt-4">
        {buckets.map((bucket) => (
          <div key={bucket.key} className="flex h-48 min-w-10 flex-col items-center justify-end">
            <div className="flex h-40 w-full items-end justify-center gap-1">
              <span title={`${bucket.label} deposits: ${formatWalletAmount(bucket.deposits)}`} className="w-3 rounded-t bg-emerald-400/80" style={{ height: `${bucket.deposits ? Math.max(3, (bucket.deposits / max) * 100) : 0}%` }} />
              <span title={`${bucket.label} withdrawals: ${formatWalletAmount(bucket.withdrawals)}`} className="w-3 rounded-t bg-orange-400/80" style={{ height: `${bucket.withdrawals ? Math.max(3, (bucket.withdrawals / max) * 100) : 0}%` }} />
            </div>
            <span className="mt-2 max-w-16 truncate text-[9px] text-foreground/40">{bucket.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ActivityChart({
  buckets,
}: {
  buckets: ReturnType<typeof buildActivityBuckets>;
}) {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.count));
  if (!buckets.length) return <ChartEmpty message="No posted transactions in this period." />;
  return (
    <div role="img" aria-label="Posted wallet ledger transactions over time" className="mt-4 flex min-h-48 items-end gap-2 overflow-x-auto border-b border-l border-white/[0.08] px-2 pt-4">
      {buckets.map((bucket) => (
        <div key={bucket.key} className="flex h-48 min-w-10 flex-col items-center justify-end">
          <span title={`${bucket.label}: ${formatNumber(bucket.count)} ledger entries`} className="w-5 rounded-t bg-sky-400/75" style={{ height: `${bucket.count ? Math.max(3, (bucket.count / max) * 100) : 0}%` }} />
          <span className="mt-2 max-w-16 truncate text-[9px] text-foreground/40">{bucket.label}</span>
        </div>
      ))}
    </div>
  );
}

function TransactionDistribution({ totals }: { totals: TransactionTotals }) {
  const segments = Object.entries(totals).filter(([, value]) => value.amount > 0);
  const total = segments.reduce((sum, [, value]) => sum + value.amount, 0);
  if (!total) return <ChartEmpty message="No transaction data available for this period." />;
  let cumulative = 0;
  const parts = segments.map(([type, value]) => {
    const start = cumulative;
    const share = (value.amount / total) * 100;
    cumulative += share;
    return { type, ...value, start, share };
  });
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-[170px_1fr] sm:items-center">
      <svg role="img" aria-label={`Transaction distribution totaling ${formatWalletAmount(total)}`} viewBox="0 0 42 42" className="mx-auto h-40 w-40 -rotate-90">
        <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#27272a" strokeWidth="8" />
        {parts.map((part) => (
          <circle key={part.type} cx="21" cy="21" r="15.915" fill="transparent" stroke={chartColors[part.type] ?? "#a1a1aa"} strokeWidth="8" strokeDasharray={`${part.share} ${100 - part.share}`} strokeDashoffset={-part.start}>
            <title>{`${transactionLabels[part.type] ?? part.type}: ${formatWalletAmount(part.amount)} (${part.share.toFixed(1)}%)`}</title>
          </circle>
        ))}
        <text x="21" y="20" textAnchor="middle" dominantBaseline="middle" fill="#ededed" fontSize="3.1" fontWeight="700" transform="rotate(90 21 21)">{formatCompactAmount(total)}</text>
        <text x="21" y="25" textAnchor="middle" dominantBaseline="middle" fill="#a1a1aa" fontSize="2.1" transform="rotate(90 21 21)">ledger volume</text>
      </svg>
      <ul className="grid gap-2">
        {parts.sort((a, b) => b.amount - a.amount).map((part) => (
          <li key={part.type} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-foreground/60">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: chartColors[part.type] ?? "#a1a1aa" }} />
              <span className="truncate">{transactionLabels[part.type] ?? part.type.replaceAll("_", " ")}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground/80">{formatWalletAmount(part.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UnavailablePanel({ title, message }: { title: string; message: string }) {
  return (
    <div className="min-h-56 rounded-2xl border border-dashed border-white/10 bg-white/[0.015] p-4 sm:p-5">
      <h3 className="text-sm font-semibold text-foreground/75">{title}</h3>
      <div className="grid min-h-40 place-items-center text-center">
        <p className="max-w-sm text-xs leading-5 text-foreground/40">{message}</p>
      </div>
    </div>
  );
}

function ChartEmpty({ message }: { message: string }) {
  return <div className="grid min-h-48 place-items-center px-4 text-center text-xs text-foreground/40">{message}</div>;
}

function LegendDot({ label, color }: { label: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function StatusBreakdown({
  completed,
  pending,
  rejected,
}: {
  completed: number;
  pending: number;
  rejected: number;
}) {
  const total = completed + pending + rejected;
  if (!total) return <p className="mt-4 text-xs text-foreground/40">No withdrawal requests in this date range.</p>;
  const parts = [
    { label: "Approved", count: completed, color: "bg-emerald-400" },
    { label: "Pending", count: pending, color: "bg-amber-400" },
    { label: "Rejected", count: rejected, color: "bg-rose-400" },
  ];
  return (
    <>
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/5" aria-label="Withdrawal status proportions">
        {parts.map((part) => (
          <span key={part.label} className={part.color} style={{ width: `${(part.count / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {parts.map((part) => (
          <span key={part.label} className="inline-flex items-center gap-1.5 text-xs text-foreground/55">
            <span className={`h-2 w-2 rounded-full ${part.color}`} />
            {part.label}: {formatNumber(part.count)}
          </span>
        ))}
      </div>
    </>
  );
}

function FilterSelect({
  label,
  ariaLabel,
  value,
  onChange,
  options,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block text-xs font-semibold tracking-wide text-foreground/60">
      {label}
      <StyledSelect ariaLabel={ariaLabel} value={value} onChange={onChange} options={options} />
    </label>
  );
}

function StatusBadge({ status }: { status: AdminWalletTransaction["status"] }) {
  const styles: Record<string, string> = {
    completed: "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-200",
    pending: "border-amber-400/20 bg-amber-400/[0.07] text-amber-200",
    rejected: "border-rose-400/20 bg-rose-400/[0.07] text-rose-200",
    approved: "border-sky-400/20 bg-sky-400/[0.07] text-sky-200",
    processing: "border-violet-400/20 bg-violet-400/[0.07] text-violet-200",
    cancelled: "border-zinc-400/20 bg-zinc-400/[0.07] text-zinc-200",
    failed: "border-red-400/20 bg-red-400/[0.07] text-red-200",
  };
  return (
    <span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold capitalize ${styles[status] ?? styles.completed}`}>
      {status}
    </span>
  );
}

function TransactionDetails({
  transaction,
  onClose,
}: {
  transaction: AdminWalletTransaction;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const details = [
    ["Transaction ID", transaction.id],
    ["User / team", `${transaction.team_name || transaction.user_name}${transaction.team_tag ? ` (${transaction.team_tag})` : ""}`],
    ["Email", transaction.user_email],
    ["User type", transaction.user_type],
    ["Transaction type", transactionLabels[transaction.transaction_type] ?? transaction.transaction_type],
    ["Amount", formatWalletAmount(transaction.amount)],
    ["Reference ID", transaction.reference_id || "Not recorded"],
    ["Reason code", transaction.reason_code || "Not applicable"],
    ["Counter-account", transaction.counter_account || "Not applicable"],
    ["Admin / actor", transaction.actor_email || "System / unavailable"],
    ["Balance after", formatWalletAmount(transaction.balance_after)],
    ["Payment method", transaction.payment_method ?? "Not applicable"],
    ["Status", transaction.status],
    ["Description", transaction.description],
    ["Date and time", formatWalletDate(transaction.created_at)],
  ];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="wallet-transaction-dialog-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950 p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="wallet-transaction-dialog-title" className="text-lg font-bold text-foreground">Transaction details</h2>
            <p className="mt-1 text-xs text-foreground/45">Wallet ledger record</p>
          </div>
          <button type="button" onClick={onClose} autoFocus className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-foreground/65 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70">
            Close
          </button>
        </div>
        <dl className="mt-5 divide-y divide-white/[0.06]">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[minmax(110px,0.7fr)_1.3fr] gap-3 py-2.5 text-xs">
              <dt className="text-foreground/45">{label}</dt>
              <dd className="break-all text-right font-medium text-foreground/80">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function ExportIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
      <path d="M12 3v12m-4-4 4 4 4-4" />
      <path d="M4 16v4h16v-4" />
    </svg>
  );
}

function formatCompactAmount(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
