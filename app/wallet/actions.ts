"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type WalletRequestState = {
  error?: string;
  supportRequired?: boolean;
  success?: string;
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function createWalletRequestAction(
  _previousState: WalletRequestState,
  formData: FormData
): Promise<WalletRequestState> {
  const requestType = readText(formData, "request_type");
  const amountText = readText(formData, "amount");
  const paymentMethod = readText(formData, "payment_method");
  const accountNumber = readText(formData, "account_number");
  const transactionReference = readText(formData, "transaction_reference");
  const screenshotPath = readText(formData, "screenshot_path");
  const idempotencyKey = readText(formData, "idempotency_key");

  if (requestType !== "deposit" && requestType !== "withdrawal") {
    return { error: "Choose deposit or withdrawal." };
  }
  if (!uuidPattern.test(idempotencyKey)) {
    return { error: "Refresh the form and submit your request again." };
  }
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(amountText)) {
    return { error: "Enter a valid amount with up to 2 decimal places." };
  }
  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return { error: "Amount must be between ৳0.01 and ৳10,000,000." };
  }
  const minimumAmount = requestType === "deposit" ? 50 : 100;
  if (amount < minimumAmount) {
    return {
      error: `Minimum ${requestType === "deposit" ? "deposit" : "withdrawal"} amount is ৳${minimumAmount}.`,
    };
  }
  if (paymentMethod !== "bKash" && paymentMethod !== "Nagad") {
    return { error: "Choose bKash or Nagad." };
  }
  if (!/^01[3-9]\d{8}$/.test(accountNumber)) {
    return { error: "Enter a valid Bangladesh mobile number." };
  }
  if (requestType === "deposit" && (!transactionReference || transactionReference.length > 100)) {
    return { error: "Enter the payment transaction ID." };
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) console.error("Could not verify the wallet request session:", authError.message);
    return { error: "Sign in to submit a wallet request." };
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify wallet service access:", accountAccessError.message);
    return { error: "Unable to verify platform access. Please try again later." };
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return { error: "This account cannot use platform services right now." };
  }

  if (
    requestType === "deposit" &&
    !new RegExp(`^${user.id}/wallet/[0-9a-f-]{36}\\.(png|jpg|webp)$`, "i").test(screenshotPath)
  ) {
    return { error: "Upload the payment screenshot before submitting." };
  }

  const { error } = await supabase.rpc("create_wallet_request_v2", {
    p_request_type: requestType,
    p_amount: amount,
    p_payment_method: paymentMethod,
    p_account_number: accountNumber,
    p_transaction_reference: requestType === "deposit" ? transactionReference : null,
    p_screenshot_path: requestType === "deposit" ? screenshotPath : null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not submit the wallet request:", error.message);
    const failureCode = error.message.toLowerCase().includes("insufficient")
      ? "insufficient_funds"
      : error.message.toLowerCase().includes("already") || error.message.toLowerCase().includes("duplicate")
        ? "duplicate"
        : error.message.toLowerCase().includes("status") || error.message.toLowerCase().includes("frozen")
          ? "state_conflict"
          : "processing_error";
    const { error: auditError } = await supabase.rpc("record_wallet_failed_attempt", {
      p_operation: requestType,
      p_failure_code: failureCode,
    });
    if (auditError) console.error("Could not record the wallet request failure:", auditError.message);
    if (error.message.includes("Insufficient wallet balance")) {
      return { error: "Your wallet balance is not enough for this withdrawal." };
    }
    if (error.message.includes("Wait 10 minutes")) {
      return { error: "Please wait 10 minutes after your last deposit request before submitting another." };
    }
    if (error.message.includes("was declined. Contact support")) {
      return {
        error: "This transaction ID was declined and cannot be submitted again. Contact Us for help.",
        supportRequired: true,
      };
    }
    if (
      error.message.includes("already been submitted") ||
      error.message.includes("wallet_requests_unique_deposit_reference_idx")
    ) {
      return { error: "This transaction ID has already been submitted and cannot be reused." };
    }
    if (error.code === "23505") {
      return { error: "This receipt has already been used. Please upload the correct payment screenshot." };
    }
    if (error.code === "PGRST202" || error.code === "42883") {
      return { error: "Wallet requests are not configured. Apply the wallet financial migrations." };
    }
    return { error: "Could not submit your wallet request. Check the details and try again." };
  }

  revalidatePath("/wallet");
  revalidatePath("/wallet/deposit");
  revalidatePath("/wallet/withdraw");
  revalidatePath("/admin/wallets");
  return { success: `${requestType === "deposit" ? "Deposit" : "Withdrawal"} request submitted for Admin review.` };
}

export async function cancelWalletWithdrawalAction(
  _previousState: WalletRequestState,
  formData: FormData
): Promise<WalletRequestState> {
  const requestId = readText(formData, "request_id");
  const idempotencyKey = readText(formData, "idempotency_key");
  if (!uuidPattern.test(requestId) || !uuidPattern.test(idempotencyKey)) {
    return { error: "Refresh the request and try cancelling again." };
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Sign in to cancel a withdrawal request." };

  const { error } = await supabase.rpc("cancel_wallet_withdrawal", {
    p_request_id: requestId,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("Could not cancel the wallet withdrawal:", error.message);
    const { error: auditError } = await supabase.rpc("record_wallet_failed_attempt", {
      p_operation: "withdrawal",
      p_failure_code: error.message.toLowerCase().includes("status") ? "state_conflict" : "processing_error",
    });
    if (auditError) console.error("Could not record the withdrawal cancellation failure:", auditError.message);
    return {
      error: error.message.includes("Only pending")
        ? "Only a pending withdrawal request can be cancelled."
        : "Could not cancel this withdrawal request. Please try again.",
    };
  }

  revalidatePath("/wallet");
  revalidatePath("/wallet/requests");
  revalidatePath("/wallet/activity");
  revalidatePath("/admin/wallets");
  revalidatePath("/admin/wallets/analytics");
  return { success: "Withdrawal request cancelled. Reserved funds have been returned to your wallet." };
}
