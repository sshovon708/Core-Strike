import Link from "next/link";

type FeaturedTournament = {
  id: string;
  name: string;
  category: string;
  serial_number: number;
  banner_file: string;
  entry_fee: number;
  prize_money: number;
  status: string;
};

const moneyFormatter = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 2,
});

export default function TournamentSection({
  tournaments,
  loadError,
}: {
  tournaments: FeaturedTournament[];
  loadError?: string;
}) {
  return (
    <section
      data-home-reveal
      className="home-tournament-section px-3 py-14 sm:px-5 sm:py-20 md:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex items-end justify-between gap-2 sm:mb-9 sm:gap-5">
          <div className="min-w-0">
            <p className="mb-2.5 flex items-center gap-2 text-[10px] font-bold tracking-[0.24em] text-cyan-200/75 sm:text-xs">
              <span className="h-px w-5 bg-cyan-200/70" />
              THE COMPETITION FLOOR
            </p>
            <h2 className="whitespace-nowrap text-lg font-bold leading-tight text-foreground sm:text-3xl lg:text-4xl">
              Featured Tournaments
            </h2>
            <p className="mt-2 hidden text-sm text-foreground/50 sm:block">
              Find your next match. Bring your strongest squad.
            </p>
          </div>
          <Link
            href="/tournaments"
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 py-2 text-sm font-bold tracking-wide text-orange-200 transition-colors hover:text-orange-100 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
          >
            <span className="whitespace-nowrap">View all</span>
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1 md:hidden"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 12h15m0 0-6-6m6 6-6 6"
              />
            </svg>
            <svg
              aria-hidden="true"
              className="hidden h-4 w-6 shrink-0 transition-transform duration-200 group-hover:translate-x-1 md:block"
              fill="none"
              viewBox="0 0 36 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M1 12h34m0 0-6-6m6 6-6 6"
              />
            </svg>
          </Link>
        </div>

        {loadError ? (
          <div role="status" className="home-tournament-empty">
            <div aria-hidden="true" className="home-tournament-radar">
              <span />
              <i />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-bold tracking-[0.22em] text-orange-200/70">
                ARENA STATUS · STANDBY
              </p>
              <p className="mt-2 text-sm leading-6 text-foreground/70">{loadError}</p>
            </div>
            <span aria-hidden="true" className="home-tournament-corner" />
          </div>
        ) : tournaments.length ? (
          <div className="home-tournament-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((tournament) => (
              <Link
                key={tournament.id}
                href={`/tournaments/${tournament.id}`}
                data-home-reveal
                className="home-tournament-card group overflow-hidden rounded-2xl border border-white/10 bg-[#111217] shadow-[0_16px_48px_rgba(0,0,0,0.22)] transition duration-300 hover:-translate-y-1 hover:border-orange-400/35 hover:bg-[#15161b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 sm:rounded-3xl"
              >
                <div
                  className="home-tournament-image relative aspect-video bg-zinc-900 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(180deg,rgba(0,0,0,0.12),rgba(0,0,0,0.82)),url("/TB/${encodeURIComponent(tournament.banner_file)}")`,
                  }}
                >
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-200">
                        {tournament.category} · #{tournament.serial_number}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-lg font-black uppercase text-white">
                        {tournament.name}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[10px] capitalize text-white/85">
                      {tournament.status.replaceAll("_", " ")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 p-4 text-xs">
                  <span className="text-foreground/55">
                    Entry{" "}
                    <span className="font-semibold text-foreground/80">
                      ৳{moneyFormatter.format(tournament.entry_fee)}
                    </span>
                    <span className="mx-2 text-foreground/25">·</span>
                    Prize{" "}
                    <span className="font-semibold text-foreground/80">
                      ৳{moneyFormatter.format(tournament.prize_money)}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-orange-200 transition group-hover:text-orange-100">
                    View details →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="home-tournament-empty">
            <div aria-hidden="true" className="home-tournament-radar">
              <span />
              <i />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-bold tracking-[0.22em] text-orange-200/70">
                ARENA STATUS · STANDBY
              </p>
              <p className="mt-2 text-sm leading-6 text-foreground/70">
                No featured tournaments are available right now.
              </p>
            </div>
            <span aria-hidden="true" className="home-tournament-corner" />
          </div>
        )}
      </div>
    </section>
  );
}