import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BackLink } from "@/components/back-link";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";
import { createClient } from "@/lib/supabase/server";

export default async function TournamentDetailsPage({
  id,
  backHref = "/tournaments",
  backLabel = "Back to tournaments",
}: {
  id: string;
  backHref?: string;
  backLabel?: string;
}) {
  await connection();
  const supabase = await createClient();
  const { data: tournament, error } = await supabase
    .from("tournaments")
    .select("id, category, serial_number, name, banner_file, details, rules, status, entry_fee, prize_money, team_slots, registration_closes_at")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Could not load tournament details:", error.message);
    throw new Error("Unable to load this tournament. Please try again.");
  }
  if (!tournament) notFound();

  const canJoin = tournament.status === "open";

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <BackLink href={backHref}>{backLabel}</BackLink>
        <header className="home-hero relative isolate mt-5 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 grid gap-5 p-4 sm:gap-7 sm:p-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.8fr)] lg:items-center lg:p-9">
            <section aria-label={`${tournament.name} tournament banner`} className="relative aspect-video overflow-hidden rounded-2xl border border-white/[0.12] bg-zinc-950 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
              <Image
                src={`/TB/${encodeURIComponent(tournament.banner_file)}`}
                alt={`${tournament.name} tournament banner`}
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 65vw"
                className="object-contain"
              />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />
            </section>
            <div className="min-w-0 py-2 lg:py-4">
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                TOURNAMENT BRIEFING
                {tournament.serial_number && (
                  <span className="home-kicker-index">#{tournament.serial_number}</span>
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-orange-300/20 bg-orange-300/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-orange-100">
                  {tournament.category}
                </span>
                <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] ${
                  canJoin
                    ? "border-emerald-300/20 bg-emerald-300/[0.06] text-emerald-100"
                    : "border-white/10 bg-white/[0.035] text-foreground/55"
                }`}>
                  {canJoin && <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />}
                  {tournament.status.replaceAll("_", " ")}
                </span>
              </div>
              <h1 className="home-hero-title mt-4 break-words text-[clamp(2rem,4vw,3.5rem)] font-black uppercase leading-[1.04] tracking-[-0.045em] text-white">
                {tournament.name}
              </h1>
              <p className="mt-3 text-sm leading-6 text-foreground/55">
                Core Strike Esports Org. · Tournament information and registration.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <TournamentMetric
                  label="Entry fee"
                  value={Number(tournament.entry_fee)
                    ? `${Number(tournament.entry_fee).toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`
                    : "Free"}
                />
                <TournamentMetric
                  label="Prize pool"
                  value={Number(tournament.prize_money)
                    ? `${Number(tournament.prize_money).toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`
                    : "No prize"}
                  highlight
                />
                <TournamentMetric label="Team slots" value={String(tournament.team_slots)} />
                <TournamentMetric
                  label="Closes"
                  value={new Date(tournament.registration_closes_at).toLocaleString("en-BD", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Dhaka",
                  })}
                />
              </div>
              <div className="mt-5">
                {canJoin ? (
                  <Link
                    href={`/tournaments/${tournament.id}/join-flow`}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-3 text-sm font-bold text-white shadow-[0_10px_28px_rgba(249,115,22,0.2)] transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 sm:w-auto"
                  >
                    Join tournament
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-xl border border-white/10 bg-white/[0.025] px-6 py-3 text-sm font-semibold text-foreground/40 sm:w-auto"
                  >
                    Registration closed
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <section
            data-home-reveal
            className="relative isolate overflow-hidden rounded-[1.5rem] border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.04),rgba(8,145,178,0.025)_55%,rgba(9,10,13,0.95))] p-5 shadow-[0_20px_56px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
          >
            <p className="home-section-kicker"><span className="home-kicker-line" />01 / EVENT OVERVIEW</p>
            <h2 className="mt-3 text-lg font-bold text-white sm:text-xl">Tournament overview</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-foreground/65">
              {tournament.details}
            </p>
          </section>
          <section
            data-home-reveal
            className="relative isolate overflow-hidden rounded-[1.5rem] border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.04),rgba(249,115,22,0.025)_55%,rgba(9,10,13,0.95))] p-5 shadow-[0_20px_56px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6"
          >
            <p className="home-section-kicker"><span className="home-kicker-line" />02 / COMPETITION RULES</p>
            <h2 className="mt-3 text-lg font-bold text-white sm:text-xl">Rules &amp; regulations</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-foreground/65">
              {tournament.rules}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function TournamentMetric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className={`min-w-0 rounded-xl border px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] ${
      highlight
        ? "border-orange-300/15 bg-orange-300/[0.045]"
        : "border-white/[0.08] bg-black/20"
    }`}>
      <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-foreground/40">{label}</p>
      <p className={`mt-1 truncate text-sm font-bold tabular-nums ${highlight ? "text-orange-100" : "text-foreground/85"}`}>
        {value}
      </p>
    </div>
  );
}
