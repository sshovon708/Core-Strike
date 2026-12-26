"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type WalletTopUpState = {
  error?: string;
  success?: string;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const adjustmentAccounts: Record<string, { credit: string[]; debit: string[] }> = {
  UNRECORDED_VERIFIED_DEPOSIT: { credit: ["1110", "1120", "1130"], debit: [] },
  MANUAL_TOURNAMENT_REFUND: { credit: ["2130"], debit: [] },
  LEGACY_RECONCILIATION_ADJUSTMENT: { credit: ["1190"], debit: ["1190"] },
  DUPLICATE_DEPOSIT_CLAWBACK: { credit: [], debit: ["1110", "1120", "1130"] },
  UNBILLED_TOURNAMENT_ENTRY: { credit: [], debit: ["2130"] },
  FRAUD_OR_ERROR_HOLD: { credit: [], debit: ["1190"] },
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function recordWalletFailure(
  supabase: Awaited<ReturnType<typeof createClient>>,
  operation: "deposit" | "withdrawal" | "manual_adjustment" | "payout",
  message: string
) {
  const failureCode = message.toLowerCase().includes("insufficient")
    ? "insufficient_funds"
    : message.toLowerCase().includes("already") || message.toLowerCase().includes("duplicate")
      ? "duplicate"
      : message.toLowerCase().includes("status") || message.toLowerCase().includes("transition")
        ? "state_conflict"
        : "processing_error";
  const { error } = await supabase.rpc("record_wallet_failed_attempt", {
    p_operation: operation,
    p_failure_code: failureCode,
  });
  if (error) console.error("Could not record the wallet operation failure:", error.message);
}

export async function topUpWalletAction(
  _previousState: WalletTopUpState,
  formData: FormData
): Promise<WalletTopUpState> {
  const email = readText(formData, "email");
  const amountText = readText(formData, "amount");
  const direction = readText(formData, "direction");
  const reasonCode = readText(formData, "reason_code");
  const counterAccountCode = readText(formData, "counter_account_code");
  const referenceId = readText(formData, "reference_id");
  const note = readText(formData, "note");
  const idempotencyKey = readText(formData, "idempotency_key");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid account email address." };
  }
  if (!uuidPattern.test(idempotencyKey)) {
    return { error: "Refresh the form and submit the adjustment again." };
  }
  if (direction !== "credit" && direction !== "debit") {
    return { error: "Choose credit or debit." };
  }
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(amountText)) {
    return { error: "Enter a valid amount with up to 2 decimal places." };
  }
  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return { error: "Adjustment must be between ৳0.01 and ৳10,000,000." };
  }
  const allowedAccounts = adjustmentAccounts[reasonCode]?.[direction] ?? [];
  if (!allowedAccounts.includes(counterAccountCode)) {
    return { error: "That reason and counter-account combination is not allowed." };
  }
  if (referenceId.length < 4 || referenceId.length > 120) {
    return { error: "Enter a valid proof, transaction, tournament, or reconciliation reference." };
  }
  if (note.length < 10 || note.length > 200) {
    return { error: "The audit note must be between 10 and 200 characters." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) console.error("Could not verify the wallet top-up session:", authError.message);
    return { error: "Sign in with an Admin account to add wallet credit." };
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify the wallet top-up role:", roleError.message);
    return { error: "Unable to verify Admin access. Please try again." };
  }
  if (role?.role !== "founder" && role?.role !== "admin") {
    return { error: "Only Admins and the Founder can make wallet adjustments." };
  }

  const { error } = await supabase.rpc("admin_adjust_wallet", {
    p_email: email,
    p_direction: direction,
    p_amount: amount,
    p_reason_code: reasonCode,
    p_counter_account_code: counterAccountCode,
    p_reference_id: referenceId,
    p_note: note,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not apply the Admin wallet adjustment:", error.message);
    await recordWalletFailure(supabase, "manual_adjustment", error.message);
    if (error.message.includes("No account found")) return { error: "No account found for that email address." };
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: "Wallet adjustments are not configured. Apply the wallet financial migrations." };
    }
    return { error: error.message.includes("Founder role required")
      ? "Founder approval is required for this frozen wallet adjustment."
      : "Wallet adjustment was blocked. Verify the reason, proof, and available balance." };
  }

  revalidatePath("/admin/wallets");
  revalidatePath("/admin/wallets/analytics");
  revalidatePath("/wallet");
  return {
    success: `${direction === "credit" ? "Credit" : "Debit"} of ৳${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })} recorded with an audit entry.`,
  };
}

export async function reviewWalletRequestAction(
  _previousState: WalletTopUpState,
  formData: FormData
): Promise<WalletTopUpState> {
  const requestId = readText(formData, "request_id");
  const decision = readText(formData, "decision");
  const adminNote = readText(formData, "admin_note");
  const payoutReference = readText(formData, "payout_reference");
  const payoutChannel = readText(formData, "payout_channel");
  const idempotencyKey = readText(formData, "idempotency_key");
  if (!uuidPattern.test(requestId)) {
    return { error: "Invalid wallet request." };
  }
  if (!["approve", "reject", "cancel", "start_processing", "complete"].includes(decision)) {
    return { error: "Choose a valid request status transition." };
  }
  if (!uuidPattern.test(idempotencyKey)) {
    return { error: "Refresh the form and submit the review again." };
  }
  if (adminNote.length > 200) {
    return { error: "Admin note must be no more than 200 characters." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) console.error("Could not verify the wallet review session:", authError.message);
    return { error: "Sign in with an Admin account to review wallet requests." };
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify the wallet review role:", roleError.message);
    return { error: "Unable to verify Admin access. Please try again." };
  }
  if (role?.role !== "founder" && role?.role !== "admin") {
    return { error: "Only Admins and the Founder can review wallet requests." };
  }

  const { error } = await supabase.rpc("admin_update_wallet_request", {
    p_request_id: requestId,
    p_decision: decision,
    p_admin_note: adminNote || null,
    p_payout_reference: payoutReference || null,
    p_payout_channel: payoutChannel || null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not review the wallet request:", error.message);
    await recordWalletFailure(
      supabase,
      decision === "complete" ? "payout" : "withdrawal",
      error.message
    );
    if (error.message.includes("already been reviewed")) {
      return { error: "This request has already been reviewed." };
    }
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: "Wallet workflows are not configured. Apply the wallet financial migrations." };
    }
    return { error: error.message.includes("Founder role required")
      ? "Founder approval is required for this payout or frozen-wallet action."
      : "Could not apply this transition. Check the request status, payout proof, and note." };
  }

  revalidatePath("/admin/wallets");
  revalidatePath("/admin/wallets/analytics");
  revalidatePath("/wallet");
  return { success: `Wallet request updated: ${decision.replace("_", " ")}.` };
}

export async function reviewLegacyWithdrawalAction(
  _previousState: WalletTopUpState,
  formData: FormData
): Promise<WalletTopUpState> {
  const requestId = readText(formData, "request_id");
  const decision = readText(formData, "decision");
  const payoutReference = readText(formData, "payout_reference");
  const payoutChannel = readText(formData, "payout_channel");
  const note = readText(formData, "admin_note");
  const idempotencyKey = readText(formData, "idempotency_key");
  if (!uuidPattern.test(requestId) || !uuidPattern.test(idempotencyKey)) {
    return { error: "Refresh the form and submit the review again." };
  }
  if (!["verified_paid", "unpaid_due", "released"].includes(decision)) {
    return { error: "Choose a valid legacy payout decision." };
  }
  if (note.length < 10 || note.length > 200) {
    return { error: "Founder review requires a note between 10 and 200 characters." };
  }
  if (decision === "verified_paid" && (payoutReference.length < 4 || payoutReference.length > 120)) {
    return { error: "Enter the verified payout transaction reference." };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in as the Founder to review legacy payouts." };
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify legacy payout review role:", roleError.message);
    return { error: "Unable to verify Founder access." };
  }
  if (role?.role !== "founder") return { error: "Only the Founder can review legacy payouts." };

  const { error } = await supabase.rpc("review_legacy_withdrawal", {
    p_request_id: requestId,
    p_decision: decision,
    p_payout_reference: payoutReference || null,
    p_payout_channel: payoutChannel || null,
    p_note: note,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not review legacy wallet payout:", error.message);
    await recordWalletFailure(supabase, "payout", error.message);
    return { error: "Legacy payout review failed. Verify the evidence and wallet liability, then retry." };
  }
  revalidatePath("/admin/wallets");
  revalidatePath("/admin/wallets/analytics");
  return { success: `Legacy payout marked ${decision.replace("_", " ")}.` };
}
