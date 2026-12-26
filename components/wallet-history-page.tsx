import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  WalletEmptyState,
  WalletRequestsList,
  WalletTransactionsList,
} from "@/components/wallet-history-lists";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";
import { WalletPageHeader } from "@/components/wallet-page-header";
import { createClient } from "@/lib/supabase/server";

type WalletHistoryType = "requests" | "activity";

const PAGE_SIZES = {
  requests: 20,
  activity: 50,
} as const;

export default async function WalletHistoryPage({
  historyType,
  searchParams,
}: {
  historyType: WalletHistoryType;
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const { page: pageParam } = await searchParams;
  const parsedPage = Number(pageParam);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;
  const title =
    historyType === "requests" ? "Deposit & withdrawal requests" : "Wallet activity";
  const description =
    historyType === "requests"
      ? "Review the status and details of all your deposit and withdrawal requests."
      : "Review all wallet credits, withdrawals, refunds, and tournament entry fees.";
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (authError) {
      console.error("Could not verify the wallet history session:", authError.message);
    }

    return (
      <div className="homepage-page min-h-full">
        <HomeAtmosphere />
        <HomepageMotion />
        <div className="ui-page-enter relative mx-auto min-h-[65vh] max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <WalletPageHeader
              eyebrow="Wallet history"
              title={title}
              description={description}
              backHref="/wallet"
              backLabel="Back to wallet"
            />
            <div data-home-reveal className="relative overflow-hidden rounded-[1.5rem] border border-white/[0.11] bg-[linear-gradient(145deg,#14161b_0%,#0b0c10_58%,#17100b_100%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6">
              <p className="text-sm text-foreground/75">Sign in to view your wallet history.</p>
              <Link
                href="/sign-in"
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const pageSize = PAGE_SIZES[historyType];
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let totalCount = 0;
  let historyContent: ReactNode = null;
  let queryError = "";
  const basePath = historyType === "requests" ? "/wallet/requests" : "/wallet/activity";

  if (historyType === "requests") {
    const { data: requests, count, error } = await supabase
      .from("wallet_requests")
      .select(
        "id, request_type, amount, payment_method, account_number, transaction_reference, status, admin_note, created_at, payout_reference, payout_channel, legacy_payout_status",
        { count: "exact" }
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("Could not load wallet request history:", error.message);
      queryError = "Wallet requests could not be loaded. Please try again later.";
    } else {
      totalCount = count ?? 0;
      historyContent = requests.length ? (
        <WalletRequestsList requests={requests} />
      ) : (
        <WalletEmptyState
          title="No requests yet"
          description="Your deposit and withdrawal requests will appear here."
        />
      );
    }
  } else {
    const { data: transactions, count, error } = await supabase
      .from("wallet_transactions")
      .select(
        "id, transaction_type, amount, balance_after, description, created_at",
        { count: "exact" }
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("Could not load wallet transaction history:", error.message);
      queryError = "Wallet activity could not be loaded. Please try again later.";
    } else {
      totalCount = count ?? 0;
      historyContent = transactions.length ? (
        <WalletTransactionsList transactions={transactions} />
      ) : (
        <WalletEmptyState
          title="No wallet activity yet"
          description="Wallet balance changes and tournament entry fees will appear here."
        />
      );
    }
  }

  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  if (!queryError && page > pageCount) {
    redirect(`${basePath}?page=${pageCount}`);
  }

  const firstItem = totalCount === 0 ? 0 : from + 1;
  const lastItem = Math.min(page * pageSize, totalCount);

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto min-h-[65vh] max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <WalletPageHeader
            eyebrow="Wallet history"
            title={title}
            description={description}
            backHref="/wallet"
            backLabel="Back to wallet"
            trailing={
              !queryError ? (
                <p className="shrink-0 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-foreground/60">
                {totalCount > 0
                  ? `Showing ${firstItem}–${lastItem} of ${totalCount}`
                  : "0 records"}
                </p>
              ) : undefined
            }
          />

          <div data-home-reveal>
            {queryError ? (
              <p
                role="alert"
                className="rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-5 text-sm leading-6 text-red-100/90"
              >
                {queryError}
              </p>
            ) : (
              historyContent
            )}
          </div>

          {!queryError && pageCount > 1 && (
            <nav
              aria-label="Wallet history pages"
              className="mt-6 flex items-center justify-between rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.045),rgba(8,145,178,0.025)_55%,rgba(249,115,22,0.04))] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            >
              {page > 1 ? (
                <Link
                  href={`${basePath}?page=${page - 1}`}
                  className="rounded-xl border border-white/10 bg-black/20 px-4 py-2 text-sm text-foreground/75 transition hover:border-orange-400/30 hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-xs text-foreground/55">
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={`${basePath}?page=${page + 1}`}
                  className="rounded-xl border border-white/10 bg-black/20 px-4 py-2 text-sm text-foreground/75 transition hover:border-orange-400/30 hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

