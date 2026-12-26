"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";
import StyledSelect from "@/components/styled-select";
import { joinTournamentAction, type TournamentJoinState } from "@/app/tournaments/actions";
import type { Tournament } from "@/lib/tournament-types";
import type { TournamentTeamSnapshot } from "@/lib/tournament-registration";
import { PLAYER_ROLES } from "@/lib/profile";

type Props = {
  tournament: Tournament;
  initialSnapshot: TournamentTeamSnapshot;
  walletBalance: number;
};

function formatAmount(amount: number) {
  return `৳${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
}

const initialState: TournamentJoinState = {};

export default function TournamentJoinFlow({
  tournament,
  initialSnapshot,
  walletBalance,
}: Props) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [step, setStep] = useState(1);
  const [rulesAgreed, setRulesAgreed] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [state, formAction, pending] = useActionState(joinTournamentAction, initialState);
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const idempotencyRef = useRef<HTMLInputElement>(null);
  const insufficientBalance = tournament.entryFee > walletBalance;
  const depositShortfall = tournament.entryFee - walletBalance;

  useEffect(() => {
    if (state.registrationId) {
      router.push(`/joined-tournaments#tournament-${tournament.id}`);
    }
  }, [router, state.registrationId, tournament.id]);

  useEffect(() => {
    if (state.error && idempotencyRef.current) idempotencyRef.current.value = "";
  }, [state.error]);

  function updatePlayer(
    index: number,
    field: keyof TournamentTeamSnapshot["players"][number],
    value: string
  ) {
    setSnapshot((current) => ({
      ...current,
      players: current.players.map((player, playerIndex) =>
        playerIndex === index ? { ...player, [field]: value } : player
      ),
    }));
  }

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <BackLink href="/tournaments" className="mb-5">
          Back to tournaments
        </BackLink>
        <header className="home-hero relative isolate mb-6 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:mb-8 sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-orange-500/[0.09] blur-[90px]"
          />
          <div className="relative z-10 grid items-center gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.65fr)] lg:gap-10 lg:px-10 lg:py-10">
            <div className="home-hero-copy">
              <p className="home-section-kicker home-hero-enter">
                <span aria-hidden="true" className="home-kicker-line" />
                TEAM REGISTRATION
                <span className="home-kicker-index">01 / JOIN FLOW</span>
              </p>
              <h1 className="home-hero-title home-hero-enter mt-5 max-w-3xl break-words text-[clamp(2.2rem,5vw,4.2rem)] font-black leading-[1.1] tracking-[-0.045em] text-white">
                Join <span>{tournament.name}</span>
              </h1>
              <p className="home-hero-enter mt-4 max-w-2xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
                Confirm your roster, review the rules, and complete registration for your squad.
              </p>
              <div className="home-hero-enter mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-orange-300/20 bg-orange-300/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-orange-100">
                  {tournament.category}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[0.04] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-100/80">
                  <span aria-hidden="true" className="home-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Registration open
                </span>
              </div>
            </div>
            <aside
              aria-label="Tournament entry balance summary"
              className="home-hero-enter relative isolate overflow-hidden rounded-2xl border border-white/[0.13] bg-[linear-gradient(135deg,rgba(255,255,255,0.055),rgba(8,145,178,0.045)_55%,rgba(249,115,22,0.065))] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.07)] sm:p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-orange-400/[0.1] blur-3xl"
              />
              <div className="relative">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground/55">
                  <span aria-hidden="true" className="home-pulse-dot h-1.5 w-1.5 rounded-full bg-cyan-200 shadow-[0_0_12px_rgba(103,232,249,0.7)]" />
                  Entry briefing
                </p>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/45">
                      Tournament entry
                    </p>
                    <p className="mt-1 text-3xl font-black tabular-nums tracking-tight text-orange-100">
                      {formatAmount(tournament.entryFee)}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="mb-1 grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-orange-300/[0.08] text-orange-100"
                  >
                    <EntryTicketIcon />
                  </span>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.1] pt-4">
                  <span className="text-xs font-medium text-foreground/50">Wallet balance</span>
                  <span className="text-sm font-bold tabular-nums text-foreground/85">
                    {formatAmount(walletBalance)}
                  </span>
                </div>
                <p className={`mt-3 text-[10px] font-bold uppercase tracking-[0.14em] ${insufficientBalance ? "text-amber-200" : "text-emerald-200/80"}`}>
                  {insufficientBalance ? "Wallet top-up required" : "Balance available"}
                </p>
              </div>
            </aside>
          </div>
        </header>
        <section
          aria-labelledby="join-tournament-title"
          data-home-reveal
          className="tournament-join-workspace relative isolate rounded-[1.75rem] border border-white/[0.12] bg-[linear-gradient(145deg,#14161b_0%,#0b0c10_58%,#17100b_100%)] shadow-[0_28px_90px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)] sm:rounded-[2rem]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-orange-500/[0.07] blur-[100px]" />
          </div>
          <div className="relative z-10 border-b border-white/[0.1] bg-black/10 backdrop-blur-xl">
            <div className="h-[2px] bg-gradient-to-r from-cyan-300/0 via-orange-400 to-transparent" />
            <div className="px-4 pb-5 pt-5 sm:px-6 sm:pb-6 sm:pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="home-section-kicker">
                    <span aria-hidden="true" className="home-kicker-line" />
                    02 / REGISTRATION WORKSPACE
                  </p>
                  <h2 id="join-tournament-title" className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">
                    Team registration
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-foreground/45">
                    Complete each step to register your team.
                  </p>
                </div>
                {!state.registrationId && (
                  <span className="shrink-0 rounded-full border border-orange-300/20 bg-orange-300/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-orange-100">
                    Step 0{step} / 03
                  </span>
                )}
              </div>
              {!state.registrationId && (
                <ol aria-label="Registration steps" className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                  {["Team information", "Rules & terms", "Payment bill"].map((label, index) => {
                    const number = index + 1;
                    const active = step === number;
                    const complete = step > number;
                    return (
                      <li
                        key={label}
                        aria-current={active ? "step" : undefined}
                        className={`flex min-w-0 items-center gap-2 rounded-xl border px-2 py-2.5 text-[10px] font-semibold transition sm:gap-2.5 sm:px-3 sm:text-xs ${
                          active
                            ? "border-orange-400/25 bg-gradient-to-r from-orange-400/[0.12] to-orange-600/[0.06] text-orange-100"
                            : complete
                              ? "border-emerald-400/15 bg-emerald-400/[0.04] text-emerald-200/80"
                              : "border-white/[0.06] bg-white/[0.02] text-foreground/40"
                        }`}
                      >
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[10px] ${
                            active
                              ? "bg-orange-400/15 text-orange-200"
                              : complete
                                ? "bg-emerald-400/10 text-emerald-200"
                                : "bg-white/[0.05] text-foreground/45"
                          }`}
                        >
                          {complete ? "✓" : number}
                        </span>
                        <span className="min-w-0 leading-4">{label}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>

          <div className="relative z-10 px-4 py-5 sm:px-6 sm:py-6">
          {state.registrationId ? (
            <div className="relative overflow-hidden rounded-2xl border border-emerald-400/15 bg-gradient-to-br from-emerald-400/[0.06] via-white/[0.015] to-transparent px-5 py-10 text-center sm:py-12">
              <div aria-hidden="true" className="absolute -bottom-16 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-emerald-400/[0.08] blur-3xl" />
              <div className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 text-2xl text-emerald-300">
                ✓
              </div>
              <h3 className="relative mt-4 text-xl font-bold text-foreground">You&apos;re registered!</h3>
              <p className="relative mx-auto mt-2 max-w-md text-sm leading-6 text-foreground/55">
                {snapshot.team_name} has joined {tournament.name}. You can find this tournament in Joined Tournaments.
              </p>
              <Link
                href="/joined-tournaments"
                className="relative mt-6 inline-flex rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                View joined tournaments
              </Link>
            </div>
          ) : (
            <form
              ref={formRef}
              action={formAction}
              onSubmit={() => {
                if (idempotencyRef.current && !idempotencyRef.current.value) {
                  idempotencyRef.current.value = crypto.randomUUID();
                }
              }}
              onChange={() => {
                if (idempotencyRef.current) idempotencyRef.current.value = "";
              }}
            >
              <input type="hidden" name="tournamentId" value={tournament.id} />
              <input ref={idempotencyRef} type="hidden" name="idempotencyKey" />
              <input type="hidden" name="teamSnapshot" value={JSON.stringify(snapshot)} />
              <input type="hidden" name="expectedEntryFee" value={tournament.entryFee} />
              <input type="hidden" name="expectedRules" value={tournament.rules} />
              <input type="hidden" name="rulesAgreed" value={String(rulesAgreed)} />
              <input type="hidden" name="termsAgreed" value={String(termsAgreed)} />

              {step === 1 && (
                <div>
                  <p className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-sm leading-6 text-foreground/55">
                    Review or adjust the information for this tournament. These edits are saved only with this registration and will not change your profile.
                  </p>
                  <section data-home-reveal className="mt-4 rounded-2xl border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.035),rgba(8,145,178,0.025)_55%,rgba(249,115,22,0.025))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-5">
                    <div className="mb-4">
                      <h3 className="text-sm font-semibold text-foreground">Team information</h3>
                      <p className="mt-1 text-xs text-foreground/40">Confirm the team name and tag for this registration.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FloatingField id="join-team-name" label="Team name">
                        <input
                          id="join-team-name"
                          required
                          maxLength={120}
                          value={snapshot.team_name}
                          placeholder=" "
                          onChange={(event) => setSnapshot((current) => ({ ...current, team_name: event.currentTarget.value }))}
                          className={`${floatingControlClass} rounded-full py-3 text-left`}
                        />
                      </FloatingField>
                      <FloatingField id="join-team-tag" label="Team tag">
                        <input
                          id="join-team-tag"
                          required
                          maxLength={30}
                          value={snapshot.team_tag}
                          placeholder=" "
                          onChange={(event) => setSnapshot((current) => ({ ...current, team_tag: event.currentTarget.value }))}
                          className={`${floatingControlClass} rounded-full py-3 text-left`}
                        />
                      </FloatingField>
                    </div>
                  </section>
                  <div className="mt-5">
                    <div className="mb-3">
                      <h3 className="text-sm font-semibold text-foreground">Player roster</h3>
                      <p className="mt-1 text-xs text-foreground/40">Review each player&apos;s tournament contact and game details.</p>
                    </div>
                    <div className="join-player-fields space-y-3">
                      {snapshot.players.map((player, index) => (
                        <fieldset key={player.slot} data-home-reveal className="rounded-2xl border border-white/[0.09] bg-[linear-gradient(145deg,rgba(255,255,255,0.035),rgba(8,145,178,0.02)_55%,rgba(249,115,22,0.025))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors duration-300 hover:border-orange-300/25 sm:p-5">
                          <legend className="px-2">
                            <span className="inline-flex items-center gap-2 rounded-lg border border-orange-300/15 bg-zinc-950/95 px-2.5 py-1 text-xs font-semibold text-orange-100 shadow-sm shadow-black/20">
                              <span className="grid h-5 w-5 place-items-center rounded-md bg-orange-300/[0.1] text-[10px] font-bold text-orange-200">
                                {String(player.slot).padStart(2, "0")}
                              </span>
                              <span>Player {player.slot}</span>
                              {player.slot === 1 && (
                                <span className="rounded-full border border-orange-300/15 bg-orange-300/[0.06] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-orange-200/75">
                                  IGL
                                </span>
                              )}
                            </span>
                          </legend>
                          <div className="mt-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {([
                              ["full_name", "Full name"],
                              ["game_uid", "Game UID"],
                              ["in_game_name", "In-game name"],
                              ["whatsapp_number", "WhatsApp number"],
                              ["email", "Email"],
                            ] as const).map(([field, label]) => (
                              <FloatingField
                                key={field}
                                id={`join-player-${player.slot}-${field}`}
                                label={label}
                              >
                                <input
                                  id={`join-player-${player.slot}-${field}`}
                                  required
                                  value={player[field]}
                                  maxLength={field === "full_name" ? 120 : field === "email" ? 254 : field === "whatsapp_number" ? 40 : 80}
                                  type={field === "email" ? "email" : "text"}
                                  placeholder=" "
                                  onChange={(event) => updatePlayer(index, field, event.currentTarget.value)}
                                  className={`${floatingControlClass} rounded-xl text-left`}
                                />
                              </FloatingField>
                            ))}
                            <FloatingField id={`join-player-${player.slot}-role`} label="Role">
                              <StyledSelect
                                id={`join-player-${player.slot}-role`}
                                required
                                value={player.role}
                                onChange={(role) => updatePlayer(index, "role", role)}
                                variant="floating"
                                options={PLAYER_ROLES.map((role) => ({
                                  value: role,
                                  label: role,
                                }))}
                              />
                            </FloatingField>
                          </div>
                        </fieldset>
                      ))}
                    </div>
                  </div>
                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (formRef.current?.reportValidity()) setStep(2);
                      }}
                      className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 sm:w-auto"
                    >
                      Continue to rules
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div>
                  <p className="text-sm leading-6 text-foreground/55">
                    The entry fee is deducted only when you confirm registration in the final step.
                  </p>
                  <div className="mt-5 overflow-hidden rounded-2xl border border-orange-400/15 bg-gradient-to-br from-orange-400/[0.07] via-white/[0.02] to-transparent">
                    <div className="flex flex-col gap-1 border-b border-white/[0.07] px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-200/65">Tournament entry</p>
                        <h3 className="mt-1 text-sm font-semibold text-foreground">{tournament.name}</h3>
                      </div>
                      <strong className="text-2xl font-extrabold tabular-nums tracking-tight text-orange-200">
                        {formatAmount(tournament.entryFee)}
                      </strong>
                    </div>
                    <div className="space-y-1 px-4 py-3 sm:px-5">
                      <div className="flex justify-between gap-4 py-2 text-sm">
                        <span className="text-foreground/55">Wallet balance</span>
                        <strong className="font-semibold text-foreground">{formatAmount(walletBalance)}</strong>
                      </div>
                      <div className="flex justify-between gap-4 border-t border-white/[0.07] py-3 text-sm">
                        <span className="font-medium text-foreground/70">Balance after joining</span>
                        <strong className={insufficientBalance ? "font-semibold text-red-300" : "font-semibold text-emerald-300"}>
                          {formatAmount(walletBalance - tournament.entryFee)}
                        </strong>
                      </div>
                    </div>
                  </div>
                  {insufficientBalance && (
                    <div className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
                      <p role="alert" className="text-sm leading-6 text-amber-100">
                        Your wallet is short by {formatAmount(depositShortfall)}. Submit a deposit request and wait for Admin approval before joining.
                      </p>
                      <Link
                        href="/wallet/deposit"
                        className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 sm:w-auto"
                      >
                        Deposit to wallet
                      </Link>
                    </div>
                  )}
                  {state.error && (
                    <p role="alert" className="mt-4 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-4 py-3 text-sm text-red-200">
                      {state.error}
                    </p>
                  )}
                  <div className="mt-6 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => setStep(2)} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:border-white/20 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70">
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={!rulesAgreed || !termsAgreed || insufficientBalance || pending}
                      className="rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {pending ? "Joining tournament..." : `Confirm & join · ${formatAmount(tournament.entryFee)}`}
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <p className="text-sm leading-6 text-foreground/55">
                    Read the tournament rules and agree to both the rules and Terms &amp; Conditions before reviewing the final payment bill.
                  </p>
                  <div className="mt-5 overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.035] to-transparent">
                    <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl border border-orange-400/15 bg-orange-400/[0.07] text-orange-200">
                        <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                        </svg>
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">Tournament rules</h3>
                        <p className="mt-0.5 text-xs text-foreground/40">Please read carefully before continuing.</p>
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto px-4 py-4 sm:px-5">
                      <p className="whitespace-pre-wrap text-sm leading-6 text-foreground/65">{tournament.rules}</p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-3">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-sm leading-5 text-foreground/70 transition hover:border-orange-400/20 hover:bg-orange-400/[0.025]">
                      <input
                        type="checkbox"
                        checked={rulesAgreed}
                        onChange={(event) => setRulesAgreed(event.currentTarget.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500"
                      />
                      <span>I have read and agree to the tournament rules.</span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-sm leading-5 text-foreground/70 transition hover:border-orange-400/20 hover:bg-orange-400/[0.025]">
                      <input
                        type="checkbox"
                        checked={termsAgreed}
                        onChange={(event) => setTermsAgreed(event.currentTarget.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500"
                      />
                      <span>I agree to the Terms &amp; Conditions for tournament participation.</span>
                    </label>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-foreground/40">
                    Once joined, your team cannot cancel its registration in this version.
                  </p>
                  <div className="mt-6 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => setStep(1)} disabled={pending} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:border-white/20 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 disabled:opacity-45">
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={!rulesAgreed || !termsAgreed || pending}
                      onClick={() => setStep(3)}
                      className="rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Continue to payment bill
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
      </div>
    </div>
  );
}

function EntryTicketIcon() {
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
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v2a2.5 2.5 0 0 0 0 5v2a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-2a2.5 2.5 0 0 0 0-5v-2Z" />
      <path d="M9 9v1m0 4v1m6-6v1m0 4v1" />
    </svg>
  );
}
