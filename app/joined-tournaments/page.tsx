import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import HomeAtmosphere from "@/components/home-atmosphere";
import TournamentRoomAccessCard, {
  type TournamentRoomAccess,
} from "@/components/tournament-room-access-card";

export const metadata: Metadata = {
  title: "Joined Tournaments | Core Strike Esports",
};

export const instant = false;

function formatAmount(amount: number) {
  return `${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`;
}

const openTournamentActionClass =
  "group inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-orange-200/20 bg-gradient-to-r from-orange-400 via-orange-500 to-amber-600 px-4 py-2.5 text-center text-sm font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.2),inset_0_1px_0_rgba(255,255,255,0.2)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_12px_26px_rgba(249,115,22,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";

export default async function JoinedTournamentsPage() {
  await connection();
  const supabase = await createClient();
  const { data: registrations, error } = await supabase
    .from("tournament_registrations")
    .select("id, tournament_id, team_snapshot, entry_fee, created_at")
    .order("created_at", { ascending: false });

  if (error) console.error("Could not load joined tournaments:", error.message);

  const tournamentIds = [...new Set((registrations ?? []).map((row) => row.tournament_id))];
  const [
    { data: tournaments, error: tournamentsError },
    { data: summaryRows, error: summaryError },
  ] = tournamentIds.length
    ? await Promise.all([
        supabase
          .from("tournaments")
          .select("id, name, category, serial_number, banner_file, status, details, rules, entry_fee, prize_money, team_slots")
          .in("id", tournamentIds)
          .neq("status", "cancelled"),
        supabase.rpc("get_tournament_registration_summary"),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (tournamentsError) console.error("Could not load joined tournament details:", tournamentsError.message);
  if (summaryError) console.error("Could not load joined tournament team summaries:", summaryError.message);

  const tournamentById = new Map((tournaments ?? []).map((tournament) => [tournament.id, tournament]));
  type RegistrationSummary = {
    tournament_id: string;
    team_count: number;
    team_names: string[] | null;
  };
  const summaryByTournamentId = new Map(
    ((summaryRows ?? []) as RegistrationSummary[]).map((summary) => [
      summary.tournament_id,
      summary,
    ])
  );
  const joined = (registrations ?? []).flatMap((registration) => {
    const tournament = tournamentById.get(registration.tournament_id);
    if (!tournament) return [];
    const snapshot = registration.team_snapshot as { team_name?: string; team_tag?: string };
    return [{ registration, tournament, snapshot, summary: summaryByTournamentId.get(tournament.id) }];
  });
  const shortFormatRooms = await Promise.all(
    joined
      .filter(({ tournament }) => ["Blast", "Scrim"].includes(tournament.category))
      .map(async ({ tournament }) => {
        const { data, error: roomError } = await supabase.rpc(
          "get_my_tournament_room_access",
          { p_tournament_id: tournament.id }
        );
        if (roomError) {
          console.error("Could not load a joined tournament room:", roomError.message);
        }
        return {
          tournamentId: tournament.id,
          access: ((data ?? []) as TournamentRoomAccess[])[0] ?? null,
          error: roomError,
        };
      })
  );
  const roomAccessByTournamentId = new Map(
    shortFormatRooms.map(({ tournamentId, access }) => [tournamentId, access])
  );
  const roomErrorsByTournamentId = new Map(
    shortFormatRooms.map(({ tournamentId, error: roomError }) => [tournamentId, roomError])
  );

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <div className="ui-page-enter relative mx-auto w-full max-w-[88rem] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <header className="home-hero relative isolate mb-10 overflow-hidden rounded-3xl border border-white/[0.09] shadow-2xl shadow-black/30 sm:mb-14 sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 grid items-end gap-8 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-10 lg:py-12">
            <div className="home-hero-copy">
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                YOUR TOURNAMENTS
                <span className="home-kicker-index">01 / MY REGISTRATIONS</span>
              </p>
              <h1 className="home-hero-title mt-5 text-[clamp(2.2rem,5vw,4rem)] font-black leading-[1.12] tracking-[-0.045em] text-white">
                Joined <span>Tournaments</span>
              </h1>
              <p className="mt-4 max-w-xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
                Keep track of your team&apos;s registrations, tournament details, and fellow competitors.
              </p>
            </div>
            <div className="flex items-center gap-4 border-t border-white/10 pt-5 lg:min-w-64 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-orange-300/20 bg-orange-300/[0.07] text-2xl font-black tabular-nums text-orange-200 shadow-[0_0_30px_rgba(249,115,22,0.08)]">
                {joined.length}
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                  {joined.length === 1 ? "Tournament joined" : "Tournaments joined"}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-white/80">
                  <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
                  REGISTRATION TRACKER
                </p>
              </div>
            </div>
          </div>
        </header>

      {error || tournamentsError || summaryError ? (
        <div role="alert" className="home-tournament-empty mt-8 border-red-400/20">
          <div aria-hidden="true" className="home-tournament-radar">
            <span />
            <i />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] font-bold tracking-[0.22em] text-red-200/75">
              ARENA STATUS / CONNECTION LOST
            </p>
            <h2 className="mt-2 text-base font-semibold text-foreground">
              Joined tournaments could not be loaded
            </h2>
            <p className="mt-1 text-sm leading-6 text-foreground/55">
              Confirm the tournament registration SQL migration is applied.
            </p>
          </div>
          <span aria-hidden="true" className="home-tournament-corner border-red-300/30" />
        </div>
      ) : joined.length ? (
        <section aria-label="Your joined tournaments" className="mt-10 sm:mt-14">
          <div className="mb-5 flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                02 / YOUR COMPETITION LINEUP
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Registered tournaments
              </h2>
            </div>
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.025] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-foreground/55">
              <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
              {joined.length} {joined.length === 1 ? "event" : "events"} in your lineup
            </p>
          </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {joined.map(({ registration, tournament, snapshot, summary }) => {
            const joinedCount = Number(summary?.team_count ?? 0);
            const shortCategory = ["Blast", "Scrim"].includes(tournament.category);
            const roomAccess = roomAccessByTournamentId.get(tournament.id) ?? null;
            const roomError = roomErrorsByTournamentId.get(tournament.id);
            return (
            <article
              id={`tournament-${tournament.id}`}
              key={registration.id}
              className="home-tournament-card group relative isolate scroll-mt-6 overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(180deg,#111319_0%,#0a0b0f_100%)] shadow-[0_22px_64px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.035)] transition duration-300 hover:-translate-y-1 hover:border-orange-300/30 hover:shadow-[0_30px_75px_rgba(0,0,0,0.46),0_0_32px_rgba(249,115,22,0.08)]"
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-0 z-20 h-px bg-gradient-to-r from-transparent via-orange-300/45 to-cyan-200/25" />
              <div
                className="home-tournament-image relative aspect-[1.9/1] overflow-hidden bg-zinc-900 bg-cover bg-center"
                style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,0.5),rgba(0,0,0,0.04) 35%,rgba(0,0,0,0.82)),url("/TB/${encodeURIComponent(tournament.banner_file)}")` }}
              >
                <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3.5 sm:p-4">
                  <span className="rounded-xl border border-white/15 bg-[#090a0e]/65 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl">
                    {tournament.category}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#090a0e]/65 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white/85 backdrop-blur-xl">
                      {tournament.status === "open" && <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />}
                      {tournament.status.replace("_", " ")}
                    </span>
                    <span className="rounded-xl border border-white/15 bg-[#090a0e]/65 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-white/85 backdrop-blur-xl">
                      {tournament.serial_number ? `#${tournament.serial_number}` : "TBA"}
                    </span>
                  </div>
                </div>
                <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/65 sm:text-[10px]">
                    Core Strike Esports Org.
                  </p>
                  <h2 className="mt-1.5 line-clamp-2 max-w-[90%] text-2xl font-black uppercase leading-[0.98] tracking-[-0.035em] text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.7)] sm:text-3xl">
                    {tournament.name}
                  </h2>
                </div>
              </div>

              <div className="relative z-10 p-3.5 sm:p-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative flex h-[76px] items-center justify-center overflow-hidden rounded-2xl border border-orange-300/[0.14] bg-[linear-gradient(140deg,rgba(249,115,22,0.09),rgba(255,255,255,0.018)_60%,transparent)] px-3 pb-5 pt-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.045)]">
                    <p className="text-center text-xl font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
                      {Number(tournament.entry_fee) ? formatAmount(Number(tournament.entry_fee)) : "Free"}
                    </p>
                    <p className="absolute inset-x-2 bottom-2 text-center text-[9px] font-bold uppercase tracking-[0.16em] text-orange-100/45">
                      Entry Fee
                    </p>
                  </div>
                  <div className="relative flex h-[76px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(140deg,rgba(255,255,255,0.045),rgba(255,255,255,0.012)_70%)] px-3 pb-5 pt-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]" aria-label={`${joinedCount} of ${tournament.team_slots} teams joined`}>
                    <p className="flex items-baseline justify-center gap-1.5 text-center leading-none">
                      <span className="text-xl font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">{joinedCount}</span>
                      <span className="text-xl font-bold tabular-nums tracking-tight text-foreground/60 sm:text-2xl">/ {tournament.team_slots}</span>
                    </p>
                    <p className="absolute inset-x-2 bottom-2 text-center text-[9px] font-bold uppercase tracking-[0.16em] text-foreground/40">
                      Team Slots
                    </p>
                  </div>
                </div>

                <div className="relative mt-3 flex min-h-[88px] items-center justify-between gap-4 overflow-hidden rounded-2xl border border-orange-300/[0.16] bg-[linear-gradient(110deg,rgba(249,115,22,0.1),rgba(255,255,255,0.025)_54%,rgba(8,145,178,0.055))] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:mt-4 sm:px-5">
                  <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-10 h-32 w-32 rounded-full bg-orange-400/[0.09] blur-2xl" />
                  <div className="relative z-10 min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-orange-100/55">Prize pool</p>
                    <p className="mt-1 text-2xl font-black tabular-nums tracking-tight text-orange-100 drop-shadow-sm sm:text-3xl">
                      {Number(tournament.prize_money) ? formatAmount(Number(tournament.prize_money)) : "No prize"}
                    </p>
                  </div>
                  <span className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-orange-200/20 bg-black/20 text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M8 21h8m-4-4v4m-7-16h14l-1 9H8L7 5Zm0 0L5 3m14 2 2-2" />
                    </svg>
                  </span>
                </div>

                <section aria-label={`Joined teams, ${joinedCount} of ${tournament.team_slots}`} className="mt-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090a0d]/60 sm:mt-4">
                  <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3">
                    <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-foreground/60">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-200/80 shadow-[0_0_8px_rgba(103,232,249,0.45)]" />
                      Joined teams
                    </h3>
                    <span className="rounded-lg border border-orange-300/15 bg-orange-300/[0.06] px-2.5 py-1 text-[10px] font-bold tabular-nums text-orange-100/80">
                      {joinedCount}/{tournament.team_slots}
                    </span>
                  </div>
                  {joinedCount > 0 ? (
                    <ol className="max-h-40 divide-y divide-white/[0.055] overflow-y-auto px-4">
                      {(summary?.team_names ?? []).map((teamName, index) => (
                        <li key={`${tournament.id}-${index}`} className="flex min-w-0 items-center gap-3 py-2.5 text-sm">
                          <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-orange-300/75">{index + 1}.</span>
                          <span className="truncate font-medium text-foreground/80">{teamName}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="flex items-center justify-center gap-2 px-4 py-4 text-xs text-foreground/40">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/20" />
                      No teams have joined yet.
                    </p>
                  )}
                </section>

                <div className="mt-3 rounded-2xl border border-white/[0.08] bg-[linear-gradient(135deg,rgba(255,255,255,0.03),rgba(0,0,0,0.24))] p-4 sm:mt-4">
                  <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-foreground/55">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-orange-300/80 shadow-[0_0_8px_rgba(253,186,116,0.35)]" />
                    Your registration
                  </h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-foreground/40">Registered team</p>
                      <p className="mt-1 truncate text-sm font-semibold text-foreground/85">{snapshot.team_name ?? "Team"}</p>
                    </div>
                    <div className="min-w-0 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5">
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-foreground/40">Entry fee paid</p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-foreground/85">{formatAmount(Number(registration.entry_fee))}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-foreground/40">
                    Joined {new Date(registration.created_at).toLocaleDateString("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" })}
                  </p>
                </div>

                {shortCategory ? (
                  roomError ? (
                    <p role="alert" className="mt-4 rounded-2xl border border-red-400/20 bg-red-400/[0.045] p-4 text-xs leading-5 text-red-200/85">
                      Room details could not be loaded. Apply supabase/migrations/admin/202611210001_admin_tournament_groups_and_rooms.sql.
                    </p>
                  ) : (
                    <div className="mt-4">
                      <TournamentRoomAccessCard
                        access={roomAccess}
                        shortCategory
                        compact
                      />
                    </div>
                  )
                ) : (
                  <Link
                    href={`/joined-tournaments/${tournament.id}`}
                    className={`${openTournamentActionClass} mt-4`}
                  >
                    Open tournament
                    <svg aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                )}
              </div>
            </article>
            );
          })}
        </div>
        </section>
      ) : (
        <div className="relative isolate mt-8 overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(135deg,#14161b_0%,#0b0c10_52%,#11100e_100%)] px-5 py-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.04)] sm:px-10 sm:py-14">
          <div aria-hidden="true" className="home-hero-grid opacity-50" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center">
            <div aria-hidden="true" className="home-tournament-radar mb-5">
              <span />
              <i />
            </div>
            <p className="home-section-kicker justify-center">
              <span aria-hidden="true" className="home-kicker-line" />
              YOUR NEXT MATCH AWAITS
              <span aria-hidden="true" className="home-kicker-line" />
            </p>
            <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
              No joined tournaments yet
            </h2>
            <p className="mt-3 max-w-md text-sm leading-7 text-white/55 sm:text-base">
              Browse upcoming tournaments and register your team to see your events here.
            </p>
            <Link
              href="/tournaments"
              className="group mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-orange-200/20 bg-gradient-to-r from-orange-400 via-orange-500 to-amber-600 px-5 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.2),inset_0_1px_0_rgba(255,255,255,0.2)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_12px_26px_rgba(249,115,22,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
            >
              Explore tournaments
              <svg aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
