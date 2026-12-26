import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BackLink } from "@/components/back-link";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";
import TournamentRoomAccessCard, {
  type TournamentRoomAccess,
} from "@/components/tournament-room-access-card";
import { createClient } from "@/lib/supabase/server";

type JoinedTournamentPageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: "Tournament Workspace | Core Strike Esports",
};

export const instant = false;

export default async function JoinedTournamentPage({
  params,
}: JoinedTournamentPageProps) {
  await connection();
  const { id } = await params;

  const supabase = await createClient();
  const { data: registration, error: registrationError } = await supabase
    .from("tournament_registrations")
    .select("id")
    .eq("tournament_id", id)
    .maybeSingle();

  if (registrationError) {
    console.error("Could not verify tournament registration:", registrationError.message);
    throw new Error("Unable to load this tournament workspace. Please try again.");
  }
  if (!registration) notFound();

  const [
    { data: tournament, error: tournamentError },
    { data: roomRows, error: roomError },
  ] = await Promise.all([
    supabase
      .from("tournaments")
      .select("id, name, category, serial_number, status, team_slots")
      .eq("id", id)
      .maybeSingle(),
    supabase.rpc("get_my_tournament_room_access", { p_tournament_id: id }),
  ]);

  if (tournamentError) {
    console.error("Could not load tournament workspace details:", tournamentError.message);
    throw new Error("Unable to load this tournament workspace. Please try again.");
  }
  if (roomError) {
    console.error("Could not load registered tournament room access:", roomError.message);
  }
  if (!tournament || tournament.status === "cancelled") notFound();
  const roomAccesses = (roomRows ?? []) as TournamentRoomAccess[];
  const isShortFormat = ["Blast", "Scrim"].includes(tournament.category);

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <BackLink href="/joined-tournaments">Joined Tournaments</BackLink>

        <header className="home-hero relative isolate mt-5 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 flex flex-col gap-6 px-5 py-7 sm:px-8 sm:py-9 lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:py-10">
            <div className="min-w-0">
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                REGISTERED EVENT
                {tournament.serial_number && (
                  <span className="home-kicker-index">#{tournament.serial_number}</span>
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-orange-300/20 bg-orange-300/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-orange-100">
                  {tournament.category}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-foreground/65">
                  {tournament.status === "open" && <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />}
                  {tournament.status.replaceAll("_", " ")}
                </span>
              </div>
              <h1 className="home-hero-title mt-4 break-words text-[clamp(2rem,4vw,3.5rem)] font-black leading-[1.05] tracking-[-0.045em] text-white">
                {tournament.name}
              </h1>
              <p className="mt-3 border-l border-orange-300/35 pl-4 text-sm leading-6 text-white/60">
                Your tournament workspace for team updates and match information.
              </p>
            </div>
            <div className="flex items-center gap-3 border-t border-white/[0.1] pt-5 lg:min-w-56 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-cyan-200/20 bg-cyan-200/[0.055] text-cyan-100">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
                  <path d="M8 9h8m-8 3h5m-5 3h3" />
                </svg>
              </span>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-100/55">Competition status</p>
                <p className="mt-1 text-sm font-bold text-foreground/85">Registration confirmed</p>
              </div>
            </div>
          </div>
        </header>

        {roomError ? (
          <div data-home-reveal role="alert" className="mt-6 rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-5 text-sm text-red-200">
            Match room access could not be loaded. Apply the tournament room, results, and phase progression migrations in order.
          </div>
        ) : (
          <div className="mt-6" data-home-reveal>
            <TournamentRoomAccessCard accesses={roomAccesses} shortCategory={isShortFormat} />
          </div>
        )}

        <section
          data-home-reveal
          aria-labelledby="workspace-heading"
          className="relative isolate mt-6 overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.04),rgba(8,145,178,0.025)_52%,rgba(249,115,22,0.035))] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-8"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-orange-400/[0.06] blur-3xl" />
          <div className="relative">
            <p className="home-section-kicker"><span aria-hidden="true" className="home-kicker-line" />TOURNAMENT OPERATIONS</p>
            <h2 id="workspace-heading" className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Phase &amp; match workspace
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground/55">
              Tournament phases, groups, match schedules, and room details published from the Admin control workspace will appear here.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                ["Phases & groups", "Tournament stages and group assignments"],
                ["Match schedule", "Published match dates and times"],
                ["Room details", "Room ID and password when available"],
              ].map(([title, description], index) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/[0.08] bg-[linear-gradient(135deg,rgba(255,255,255,0.035),rgba(8,10,14,0.65))] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]"
                >
                  <p className="font-mono text-[9px] font-bold tracking-[0.15em] text-orange-200/55">0{index + 1} / WORKSPACE</p>
                  <h3 className="mt-2 text-sm font-semibold text-foreground/85">{title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-foreground/45">{description}</p>
                  <p className="mt-4 border-t border-white/[0.07] pt-3 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">
                    No information published yet
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
