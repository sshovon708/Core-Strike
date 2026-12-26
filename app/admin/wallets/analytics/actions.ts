"use server";

import type { AdminWalletTransaction } from "@/components/admin-wallet-analytics";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type WalletTransactionPage = {
  transactions: AdminWalletTransaction[];
  page: number;
  pageSize: number;
  pageCount: number;
  totalCount: number;
};

export type WalletTransactionFilters = {
  page: number;
  from: string;
  to: string;
  search: string;
  transactionType: string;
  status: string;
  userType: string;
  paymentMethod: string;
  minAmount: string;
  maxAmount: string;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const supportedAlertTypes = new Set([
  "high_value_transaction",
  "failed_attempts",
  "pending_withdrawal_warning",
  "pending_withdrawal_escalation",
  "unusual_transaction",
]);

function isWalletTransactionPage(value: unknown): value is WalletTransactionPage {
  if (!value || typeof value !== "object") return false;
  const page = value as Record<string, unknown>;
  return Array.isArray(page.transactions)
    && typeof page.page === "number"
    && typeof page.pageSize === "number"
    && typeof page.pageCount === "number"
    && typeof page.totalCount === "number";
}

export async function fetchWalletTransactionPage(
  filters: WalletTransactionFilters
): Promise<{ data?: WalletTransactionPage; error?: string }> {
  if (!Number.isSafeInteger(filters.page) || filters.page < 1 || filters.page > 100_000) {
    return { error: "Invalid transaction page." };
  }
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if ((filters.from && !datePattern.test(filters.from)) || (filters.to && !datePattern.test(filters.to))) {
    return { error: "Enter a valid transaction date range." };
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    return { error: "The start date must not be later than the end date." };
  }
  if (filters.search.length > 120) return { error: "Search text is too long." };

  const parseAmount = (value: string) => {
    if (!value) return null;
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return Number.NaN;
    const amount = Number(value);
    return Number.isFinite(amount) && amount <= 1_000_000_000 ? amount : Number.NaN;
  };
  const minAmount = parseAmount(filters.minAmount);
  const maxAmount = parseAmount(filters.maxAmount);
  if (Number.isNaN(minAmount) || Number.isNaN(maxAmount)) {
    return { error: "Enter valid non-negative amount limits." };
  }
  if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) {
    return { error: "Minimum amount must not exceed maximum amount." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in with an Admin account to view wallet transactions." };
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify the wallet analytics role:", roleError.message);
    return { error: "Unable to verify Admin access." };
  }
  if (role?.role !== "admin" && role?.role !== "founder") {
    return { error: "Only Admins and the Founder can view wallet transactions." };
  }

  const { data, error } = await supabase.rpc("get_admin_wallet_transaction_page", {
    p_page: filters.page,
    p_page_size: 20,
    p_from: filters.from || null,
    p_to: filters.to || null,
    p_search: filters.search.trim() || null,
    p_transaction_type: filters.transactionType || "all",
    p_status: filters.status || "all",
    p_user_type: filters.userType || "all",
    p_payment_method: filters.paymentMethod || "all",
    p_min_amount: minAmount,
    p_max_amount: maxAmount,
  });
  if (error) {
    console.error("Could not load the filtered wallet transaction page:", error.message);
    return { error: "Unable to load wallet transactions for the selected filters." };
  }
  if (!isWalletTransactionPage(data)) {
    console.error("Wallet transaction RPC returned an invalid response shape.");
    return { error: "Wallet transactions returned an invalid response." };
  }
  return { data };
}

async function verifyWalletAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { supabase: null, error: "Sign in with an Admin account." };
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify the wallet analytics role:", roleError.message);
    return { supabase: null, error: "Unable to verify Admin access." };
  }
  if (role?.role !== "admin" && role?.role !== "founder") {
    return { supabase: null, error: "Only Admins and the Founder can run wallet monitoring." };
  }
  return { supabase, error: "" };
}

export async function runWalletReconciliationAction(): Promise<{ runId?: string; error?: string }> {
  const access = await verifyWalletAdmin();
  if (!access.supabase) return { error: access.error };
  const { data, error } = await access.supabase.rpc("run_wallet_reconciliation");
  if (error) {
    console.error("Could not reconcile wallet balances:", error.message);
    return { error: "Wallet reconciliation could not be completed." };
  }
  if (typeof data !== "string" || !uuidPattern.test(data)) {
    console.error("Wallet reconciliation RPC returned an invalid run ID.");
    return { error: "Wallet reconciliation returned an invalid result." };
  }
  revalidatePath("/admin/wallets/analytics");
  return { runId: data };
}

export async function scanWalletSecurityAlertsAction(): Promise<{ created?: number; error?: string }> {
  const access = await verifyWalletAdmin();
  if (!access.supabase) return { error: access.error };
  const { data, error } = await access.supabase.rpc("scan_wallet_security_alerts");
  if (error) {
    console.error("Could not scan wallet security events:", error.message);
    return { error: "Wallet alert scan could not be completed." };
  }
  if (typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
    console.error("Wallet alert scan RPC returned an invalid result.");
    return { error: "Wallet alert scan returned an invalid result." };
  }
  revalidatePath("/admin/wallets/analytics");
  return { created: data };
}

export async function updateWalletAlertSettingsAction(
  alertType: string,
  enabled: boolean,
  threshold: number,
  windowMinutes: number | null,
  idempotencyKey: string
): Promise<{ error?: string }> {
  if (
    !supportedAlertTypes.has(alertType)
    || typeof enabled !== "boolean"
    || !Number.isFinite(threshold)
    || (windowMinutes !== null && (!Number.isSafeInteger(windowMinutes) || windowMinutes < 1))
    || !uuidPattern.test(idempotencyKey)
  ) {
    return { error: "Invalid wallet alert settings." };
  }
  const access = await verifyWalletAdmin();
  if (!access.supabase) return { error: access.error };
  const { data, error } = await access.supabase.rpc("update_wallet_alert_settings", {
    p_alert_type: alertType,
    p_enabled: enabled,
    p_threshold: threshold,
    p_window_minutes: windowMinutes,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not update wallet alert settings:", error.message);
    return { error: "Wallet alert settings could not be updated." };
  }
  if (data !== alertType) {
    console.error("Wallet alert settings RPC returned an invalid result.");
    return { error: "Wallet alert settings returned an invalid result." };
  }
  revalidatePath("/admin/wallets/analytics");
  return {};
}

export async function updateWalletSecurityAlertAction(
  alertId: string,
  status: "acknowledged" | "resolved",
  idempotencyKey: string
): Promise<{ error?: string }> {
  if (
    !uuidPattern.test(alertId)
    || !uuidPattern.test(idempotencyKey)
    || (status !== "acknowledged" && status !== "resolved")
  ) {
    return { error: "Invalid wallet alert action." };
  }
  const access = await verifyWalletAdmin();
  if (!access.supabase) return { error: access.error };
  const { error } = await access.supabase.rpc("update_wallet_security_alert", {
    p_alert_id: alertId,
    p_status: status,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not update the wallet security alert:", error.message);
    return { error: "Wallet alert could not be updated." };
  }
  revalidatePath("/admin/wallets/analytics");
  return {};
}
