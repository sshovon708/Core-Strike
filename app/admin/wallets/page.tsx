import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminWalletRequestReview from "@/components/admin-wallet-request-review";
import AdminWalletTopUpForm from "@/components/admin-wallet-top-up-form";
import { AdminPageHeading, AdminSummaryCard } from "@/components/admin-workspace-ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Wallet Requests | Core Strike Admin",
};

export const instant = false;

export default async function AdminWalletsPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string }>;
}) {
  await connection();
  const { request: requestedRequestId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: role, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user?.id ?? "")
    .maybeSingle();

  if (error) {
    console.error("Could not load the wallet management role:", error.message);
    throw new Error("Unable to verify wallet management access.");
  }
  if (role?.role !== "founder" && role?.role !== "admin") redirect("/admin");

  const [
    totalResult,
    pendingResult,
    completedResult,
    rejectedResult,
    requestsResult,
    legacyWithdrawalsResult,
  ] = await Promise.all([
    supabase.from("wallet_requests").select("id", { count: "exact", head: true }),
    supabase
      .from("wallet_requests")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "approved", "processing"])
      .is("legacy_payout_status", null),
    supabase
      .from("wallet_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed"),
    supabase
      .from("wallet_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "rejected"),
    supabase
      .from("wallet_requests")
      .select("id, user_email, request_type, status, amount, payment_method, account_number, transaction_reference, screenshot_path, created_at, payout_reference, payout_channel, legacy_payout_status")
      .in("status", ["pending", "approved", "processing"])
      .is("legacy_payout_status", null)
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("wallet_requests")
      .select("id, user_email, amount, payment_method, account_number, created_at", { count: "exact" })
      .eq("legacy_payout_status", "unverified")
      .order("created_at", { ascending: true })
      .limit(100),
  ]);
  const requestError =
    totalResult.error ??
    pendingResult.error ??
    completedResult.error ??
    rejectedResult.error ??
    requestsResult.error ??
    legacyWithdrawalsResult.error;
  if (requestError) {
    console.error("Could not load wallet management data:", requestError.message);
    throw new Error("Unable to load wallet requests. Confirm the wallet requests SQL migration has been applied.");
  }
  const activeRequests = [...(requestsResult.data ?? [])];
  const isRequestId = requestedRequestId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedRequestId);
  if (isRequestId && !activeRequests.some((request) => request.id === requestedRequestId)) {
    const { data: requestedRequest, error: requestedRequestError } = await supabase
      .from("wallet_requests")
      .select("id, user_email, request_type, status, amount, payment_method, account_number, transaction_reference, screenshot_path, created_at, payout_reference, payout_channel, legacy_payout_status")
      .eq("id", requestedRequestId)
      .in("status", ["pending", "approved", "processing"])
      .is("legacy_payout_status", null)
      .maybeSingle();
    if (requestedRequestError) {
      console.error("Could not load the requested wallet item:", requestedRequestError.message);
      throw new Error("Unable to load the requested wallet item.");
    }
    if (requestedRequest) activeRequests.push(requestedRequest);
  }
  const initialRequestSearch = isRequestId &&
    activeRequests.some((request) => request.id === requestedRequestId)
    ? requestedRequestId
    : "";
  const requestsWithReceipts = await Promise.all(activeRequests.map(async (request) => {
    if (!request.screenshot_path) return { ...request, screenshot_url: null };
    const { data, error: receiptError } = await supabase.storage
      .from("wallet-receipts")
      .createSignedUrl(request.screenshot_path, 10 * 60);
    if (receiptError) {
      console.error("Could not create a wallet receipt preview URL:", receiptError.message);
      throw new Error("Unable to load a deposit screenshot. Confirm wallet receipt storage is configured.");
    }
    return { ...request, screenshot_url: data.signedUrl };
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeading
        title="Wallet Requests"
        description="Review deposits and withdrawals, verify payouts, and apply audited wallet adjustments."
      />

      <section aria-label="Wallet request summary" className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <AdminSummaryCard label="Total requests" value={totalResult.count ?? 0} tone="orange" icon="requests" />
        <AdminSummaryCard label="Active requests" value={pendingResult.count ?? 0} tone="amber" icon="pending" />
        <AdminSummaryCard label="Completed requests" value={completedResult.count ?? 0} tone="green" icon="completed" />
        <AdminSummaryCard label="Rejected" value={rejectedResult.count ?? 0} tone="rose" icon="rejected" />
      </section>
      <p className="mt-2 text-xs text-foreground/40">
        Completed requests include legacy withdrawals awaiting payout verification; those are listed separately below and are not counted as verified payouts.
      </p>

      <section className="admin-management-section mt-7">
        <div className="admin-management-section-header">
          <div>
            <p>Review queue</p>
            <h2>Requests requiring action</h2>
          </div>
          <span>{pendingResult.count ?? 0} pending</span>
        </div>
        {(pendingResult.count ?? 0) > requestsWithReceipts.length && (
          <p className="mt-2 text-xs text-foreground/40">
            Showing the oldest {requestsWithReceipts.length} active requests. Review them to load newer requests.
          </p>
        )}
        <AdminWalletRequestReview
          requests={requestsWithReceipts.map((request) => ({
            ...request,
            amount: Number(request.amount),
          }))}
          initialSearch={initialRequestSearch}
          legacyWithdrawals={(legacyWithdrawalsResult.data ?? []).map((request) => ({
            ...request,
            amount: Number(request.amount),
          }))}
          canReviewLegacy={role?.role === "founder"}
        />
      </section>

      <section id="manual-credit" className="admin-management-section mt-7 scroll-mt-24">
        <header className="admin-management-section-header">
          <div>
            <p>Authorized operation</p>
            <h2>Manual wallet adjustments</h2>
          </div>
        </header>
        <div className="flex flex-col gap-5 rounded-lg border border-white/[0.075] bg-[#111217] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground/55">
              Reason-coded credits and debits with mandatory proof references and immutable audit notes.
            </p>
          </div>
          <AdminWalletTopUpForm />
        </div>
      </section>
    </div>
  );
}

