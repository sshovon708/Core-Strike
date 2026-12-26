import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  formatWalletAmount,
  WalletEmptyState,
  WalletRequestsList,
  WalletTransactionsList,
} from "@/components/wallet-history-lists";
import HomeAtmosphere from "@/components/home-atmosphere";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Wallet | Core Strike Esports",
};

export const instant = false;

export default async function WalletPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) console.error("Could not verify the wallet page session:", authError.message);
    return (
      <div className="homepage-page min-h-full">
        <HomeAtmosphere />
        <section className="ui-page-enter relative mx-auto flex min-h-[65vh] max-w-4xl items-center justify-center px-4 py-12 sm:px-6">
          <div className="home-hero relative isolate w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/[0.1] shadow-[0_28px_90px_rgba(0,0,0,0.34)]">
            <div aria-hidden="true" className="home-hero-grid" />
            <div aria-hidden="true" className="home-hero-glow" />
            <div className="relative z-10 px-5 py-9 text-center sm:px-8 sm:py-11">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-orange-300/20 bg-orange-300/[0.07] text-orange-100">
                <WalletIcon />
              </div>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-orange-200/75">
                Core Strike Wallet
              </p>
              <h1 className="home-hero-title mt-2 text-[clamp(1.8rem,5vw,2.6rem)] font-black leading-[1.12] tracking-[-0.045em] text-white">
                Sign in to view <span>your wallet</span>
              </h1>
              <p className="mt-3 text-sm leading-6 text-foreground/60">
                Sign in to check your balance and manage deposit or withdrawal requests.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Link
                  href="/sign-in"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-bold text-foreground transition hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                >
                  Create account
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const [
    { data: wallet, error: walletError },
    { data: transactions, error: transactionsError },
    { data: requests, error: requestsError },
  ] = await Promise.all([
    supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("wallet_transactions")
      .select("id, transaction_type, amount, balance_after, description, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("wallet_requests")
      .select("id, request_type, amount, payment_method, account_number, transaction_reference, screenshot_path, status, admin_note, created_at, reviewed_at, payout_reference, payout_channel, legacy_payout_status")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (walletError) console.error("Could not load the wallet balance:", walletError.message);
  if (transactionsError) console.error("Could not load wallet activity:", transactionsError.message);
  if (requestsError) console.error("Could not load wallet requests:", requestsError.message);

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <div className="ui-page-enter relative mx-auto w-full max-w-[88rem] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <header className="home-hero relative isolate mb-8 overflow-hidden rounded-3xl border border-white/[0.09] shadow-2xl shadow-black/30 sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 grid items-end gap-7 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-10 lg:py-10">
            <div className="home-hero-copy">
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                CORE STRIKE WALLET
                <span className="home-kicker-index">01 / FINANCIAL HUB</span>
              </p>
              <h1 className="home-hero-title mt-5 text-[clamp(2.2rem,5vw,4rem)] font-black leading-[1.12] tracking-[-0.045em] text-white">
                Wallet <span>Overview</span>
              </h1>
              <p className="mt-4 max-w-2xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
                Manage your balance, deposits, withdrawals, and wallet activity.
              </p>
            </div>
            <aside
              aria-label="Wallet sections"
              className="relative flex min-h-14 w-fit max-w-full shrink-0 items-center gap-3 overflow-hidden rounded-xl border border-white/[0.11] bg-[linear-gradient(120deg,rgba(255,255,255,0.055),rgba(8,145,178,0.045)_55%,rgba(249,115,22,0.045))] px-4 py-3 shadow-[0_12px_30px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.07)]"
            >
              <span aria-hidden="true" className="absolute inset-y-3 left-0 w-px bg-gradient-to-b from-transparent via-cyan-200/50 to-orange-300/50" />
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-orange-300/20 bg-orange-300/[0.07] text-orange-100">
                <WalletIcon />
              </span>
              <span className="min-w-0">
                <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-orange-100/60">
                  Account ledger
                </span>
                <span className="mt-1 block text-xs font-semibold text-foreground/80">
                  Balance <span className="px-1 text-cyan-200/55">·</span>
                  Requests <span className="px-1 text-cyan-200/55">·</span>
                  Activity
                </span>
              </span>
            </aside>
          </div>
        </header>

      {walletError || transactionsError || requestsError ? (
        <div role="alert" className="rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-5 text-sm leading-6 text-red-200">
          Wallet details could not be loaded. Confirm the tournament registration and wallet requests SQL migrations have been applied.
        </div>
      ) : (
        <>
          <section className="relative isolate mt-6 overflow-hidden rounded-[1.75rem] border border-white/[0.11] bg-[linear-gradient(125deg,#14161b_0%,#0b0c10_58%,#17100b_100%)] p-5 shadow-[0_28px_90px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.045)] sm:p-7 lg:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-orange-500/[0.09] blur-[100px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 left-[28%] h-72 w-72 rounded-full bg-cyan-500/[0.035] blur-[100px]" />
            <div className="relative">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.65fr)] lg:items-center">
                <div role="group" aria-label="Available wallet balance" className="min-w-0">
                  <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/50 sm:text-xs">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-orange-300 shadow-[0_0_10px_rgba(253,186,116,0.7)]" />
                    Available balance
                  </p>
                  <p className="mt-3 whitespace-nowrap text-[clamp(2.25rem,7vw,4.5rem)] font-black leading-none tracking-[-0.05em] text-white tabular-nums">
                    {formatWalletAmount(Number(wallet?.balance ?? 0))}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-foreground/55">
                    Your current Core Strike wallet balance.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 lg:max-w-[24rem] lg:justify-self-end">
                  <Link
                    href="/wallet/deposit"
                    className="group flex min-h-[4.5rem] items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-white shadow-[0_12px_34px_rgba(249,115,22,0.16)] transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:px-5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/[0.12]">
                        <DepositIcon />
                      </span>
                      <span className="min-w-0 text-left">
                        <span className="block text-sm font-bold">Deposit</span>
                        <span className="mt-0.5 block text-xs text-white/70">Add funds to your wallet</span>
                      </span>
                    </span>
                    <ArrowIcon />
                  </Link>
                  <Link
                    href="/wallet/withdraw"
                    className="group flex min-h-[4.5rem] items-center justify-between gap-3 rounded-2xl border border-white/[0.11] bg-black/25 px-4 py-3 text-foreground/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition hover:-translate-y-0.5 hover:border-orange-200/25 hover:bg-white/[0.045] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 sm:px-5"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.045] text-orange-100">
                        <WithdrawIcon />
                      </span>
                      <span className="min-w-0 text-left">
                        <span className="block text-sm font-bold">Withdraw</span>
                        <span className="mt-0.5 block text-xs text-foreground/50">Request a withdrawal</span>
                      </span>
                    </span>
                    <ArrowIcon />
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <div className="mt-7 grid gap-5 xl:grid-cols-2">
            <section aria-labelledby="wallet-requests-title" className="min-w-0 rounded-[1.75rem] border border-white/[0.09] bg-[linear-gradient(145deg,rgba(255,255,255,0.035),rgba(9,10,13,0.88)_58%,rgba(249,115,22,0.025))] p-4 shadow-[0_20px_56px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-orange-200/55">01 / Requests</p>
                  <h2 id="wallet-requests-title" className="mt-1.5 text-lg font-bold text-white sm:text-xl">
                    Recent requests
                  </h2>
                </div>
                <Link
                  href="/wallet/requests"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/20 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:border-orange-300/30 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                >
                  View all
                  <ArrowIcon />
                </Link>
              </div>
              {requests?.length ? (
                <div className="mt-4">
                  <WalletRequestsList requests={requests} />
                </div>
              ) : (
                <WalletEmptyState
                  title="No requests yet"
                  description="Your deposit and withdrawal requests will appear here."
                />
              )}
            </section>

            <section aria-labelledby="wallet-activity-title" className="min-w-0 rounded-[1.75rem] border border-white/[0.09] bg-[linear-gradient(145deg,rgba(255,255,255,0.035),rgba(9,10,13,0.88)_58%,rgba(8,145,178,0.025))] p-4 shadow-[0_20px_56px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-100/50">02 / Ledger</p>
                  <h2 id="wallet-activity-title" className="mt-1.5 text-lg font-bold text-white sm:text-xl">
                    Recent activity
                  </h2>
                </div>
                <Link
                  href="/wallet/activity"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/20 px-3 py-1.5 text-xs font-semibold text-foreground/70 transition hover:border-cyan-200/25 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                >
                  View all
                  <ArrowIcon />
                </Link>
              </div>
              {transactions?.length ? (
                <div className="mt-4">
                  <WalletTransactionsList transactions={transactions} />
                </div>
              ) : (
                <WalletEmptyState
                  title="No wallet activity yet"
                  description="Wallet balance changes and tournament entry fees will appear here."
                />
              )}
            </section>
          </div>
        </>
      )}
      </div>
    </div>
  );
}

function WalletIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="1.7">
      <path d="M4.5 6.5h14A2.5 2.5 0 0 1 21 9v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h12" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 10h-5a2 2 0 0 0 0 4h5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="12" r=".7" fill="currentColor" stroke="none" />
    </svg>
  );
}

function DepositIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 16V4m0 0L7 9m5-5 5 5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WithdrawIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 4v12m0 0 5-5m-5 5-5-5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
      <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
