export default function GlobalTeamRanking() {
  return (
    <section
      data-home-reveal
      id="global-ranking"
      className="home-ranking scroll-mt-24 px-3 py-14 sm:px-5 sm:py-20 md:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
          <div>
            <p className="home-section-kicker">
              <span className="home-kicker-line" />
              THE LEADERBOARD
              <span className="home-kicker-index">03 / RISE THROUGH THE RANKS</span>
            </p>
            <h2 className="mt-3 text-xl font-bold leading-tight text-foreground sm:text-3xl lg:text-4xl">
              Global Team Ranking
            </h2>
          </div>
          <span className="home-season-chip rounded-full border border-orange-400/20 bg-orange-400/[0.06] px-3 py-1.5 text-[10px] font-semibold tracking-wide text-orange-200/80">
            SEASON 01
          </span>
        </div>

        <div className="home-ranking-board">
          <div aria-hidden="true" className="home-ranking-medal">
            <span>CS</span>
            <i />
          </div>
          <div className="home-ranking-message">
            <p className="text-[9px] font-bold tracking-[0.24em] text-cyan-100/65">
              RANKING DATA · PENDING
            </p>
            <p className="mt-2 text-sm font-semibold text-foreground/80 sm:text-base">
              No ranking results are available yet.
            </p>
            <p className="mt-2 text-xs leading-6 text-foreground/45 sm:text-sm">
              Team standings will appear here as tournament results come in.
            </p>
          </div>
          <div aria-hidden="true" className="home-ranking-signal">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}