import Link from "next/link";
import { connection } from "next/server";
import { BackLink } from "@/components/back-link";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";
import WalletRequestForm from "@/components/wallet-request-form";
import { createClient } from "@/lib/supabase/server";

type WalletRequestType = "deposit" | "withdrawal";

export default async function WalletRequestPage({
  requestType,
}: {
  requestType: WalletRequestType;
}) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (authError) {
      console.error("Could not verify the wallet request page session:", authError.message);
    }

    return (
      <div className="homepage-page min-h-full">
        <HomeAtmosphere />
        <HomepageMotion />
        <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
          <WalletRequestHero requestType={requestType} />
          <div
            data-home-reveal
            className="relative isolate overflow-hidden rounded-3xl border border-white/[0.12] bg-[linear-gradient(145deg,#14161b_0%,#0b0c10_58%,#17100f_100%)] p-5 shadow-[0_26px_84px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-7"
          >
            <p className="text-sm text-foreground/75">Sign in to continue.</p>
            <Link
              href="/sign-in"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 sm:w-auto sm:px-6"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <WalletRequestHero requestType={requestType} />
        <section
          data-home-reveal
          className="mx-auto w-full max-w-6xl"
        >
          <WalletRequestForm requestType={requestType} userId={user.id} />
        </section>
      </div>
    </div>
  );
}

function WalletRequestHero({ requestType }: { requestType: WalletRequestType }) {
  const isDeposit = requestType === "deposit";

  return (
    <header className="home-hero relative isolate mb-6 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:mb-8 sm:rounded-[2rem]">
      <div aria-hidden="true" className="home-hero-grid" />
      <div aria-hidden="true" className="home-hero-glow" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-orange-500/[0.09] blur-[90px]"
      />
      <div className="relative z-10 grid items-center gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.55fr)] lg:gap-10 lg:px-10 lg:py-10">
        <div className="home-hero-copy">
          <BackLink href="/wallet" className="mb-5">
            Back to wallet
          </BackLink>
          <p className="home-section-kicker home-hero-enter">
            <span aria-hidden="true" className="home-kicker-line" />
            CORE STRIKE WALLET
            <span className="home-kicker-index">
              01 / {isDeposit ? "DEPOSIT" : "WITHDRAWAL"} PROTOCOL
            </span>
          </p>
          <h1 className="home-hero-title home-hero-enter mt-5 text-[clamp(2.35rem,5vw,4.2rem)] font-black leading-[1.1] tracking-[-0.045em] text-white">
            Request a <span>{isDeposit ? "deposit" : "withdrawal"}</span>
          </h1>
          <p className="home-hero-enter mt-4 max-w-2xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
            {isDeposit
              ? "Add funds to your wallet and get back to the arena. Follow the payment guide, then submit your transfer details for review."
              : "Move available funds from your Core Strike wallet to your selected mobile account."}
          </p>
        </div>
        <aside
          aria-label={isDeposit ? "Supported deposit methods" : "Supported withdrawal methods"}
          className="home-hero-enter relative isolate overflow-hidden rounded-2xl border border-white/[0.13] bg-[linear-gradient(135deg,rgba(255,255,255,0.055),rgba(8,145,178,0.045)_55%,rgba(249,115,22,0.065))] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.07)] sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-orange-400/[0.1] blur-3xl"
          />
          <div className="relative">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/55">
              <span aria-hidden="true" className="home-pulse-dot h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_12px_rgba(103,232,249,0.7)]" />
              {isDeposit ? "Funding route" : "Payout route"}
            </p>
            <div className="mt-4 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-orange-300/[0.08] text-orange-100"
              >
                <WalletDepositIcon />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/45">
                  Mobile {isDeposit ? "payment" : "payout"}
                </p>
                <p className="mt-1 text-lg font-bold tracking-tight text-white">
                  bKash <span className="text-cyan-200/60">/</span> Nagad
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-white/[0.1] pt-4">
              <span className="text-xs font-medium text-foreground/50">
                Minimum {isDeposit ? "deposit" : "withdrawal"}
              </span>
              <span className="text-sm font-bold tabular-nums text-orange-100">
                ৳{isDeposit ? "50" : "100"}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </header>
  );
}

function WalletDepositIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-5 w-5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 6.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h13" />
      <path d="M16 12h5m-4 0h.01" />
    </svg>
  );
}
