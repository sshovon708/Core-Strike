import Link from "next/link";
import Slider, { type HomepageSlide } from "@/components/slider";

export default function HomeHero({
  slides,
  loadError,
}: {
  slides: HomepageSlide[];
  loadError?: string;
}) {
  const hasPromotions = slides.length > 0 && !loadError;

  return (
    <section className="home-hero relative isolate overflow-hidden">
      <div aria-hidden="true" className="home-hero-grid" />
      <div aria-hidden="true" className="home-hero-glow" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-9 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[min(760px,calc(100svh-5rem))] lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:px-8 lg:py-16">
        <div className="home-hero-copy">
          <p className="home-hero-enter inline-flex items-center gap-2 rounded-full border border-orange-300/20 bg-orange-300/[0.06] px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-orange-200 sm:text-xs">
            <span aria-hidden="true" className="home-pulse-dot" />
            CORE STRIKE ESPORTS ORG.
          </p>

          <h1 className="home-hero-title home-hero-enter mt-6 max-w-2xl text-[clamp(2.4rem,5vw,4.4rem)] font-black leading-[1.18] tracking-[-0.045em] text-white">
            Play to Win.
            <br />
            <span>Rise Above.</span>
          </h1>

          <p className="home-hero-enter mt-5 max-w-xl text-sm leading-7 text-white/65 sm:mt-6 sm:text-base sm:leading-8">
            Build your team, prepare for competition, and start your winning story
            with Core Strike Esports Org.
          </p>

          <div className="home-hero-enter mt-7 flex flex-col gap-3 min-[420px]:flex-row sm:mt-8">
            <Link
              href="/tournaments"
              className="home-primary-cta inline-flex min-h-12 items-center justify-center gap-3 rounded-xl px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200"
            >
              Join a Tournament
              <span aria-hidden="true" className="text-lg leading-none">↗</span>
            </Link>
            <Link
              href="#platform-overview"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.035] px-5 py-3 text-sm font-semibold text-white/80 transition hover:border-cyan-200/30 hover:bg-cyan-200/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60"
            >
              Explore the Platform
            </Link>
          </div>

          <div className="home-hero-enter mt-8 grid max-w-xl grid-cols-3 border-t border-white/10 pt-5 sm:mt-10 sm:pt-6">
            {[
              ["01", "BUILD YOUR TEAM"],
              ["02", "FIND A MATCH"],
              ["03", "PLAY TO COMPETE"],
            ].map(([number, label]) => (
              <div key={number} className="pr-2 sm:pr-4">
                <p className="text-[10px] font-bold tracking-[0.18em] text-orange-300 sm:text-xs">
                  {number}
                </p>
                <p className="mt-1.5 text-[8px] font-semibold tracking-[0.1em] text-white/45 sm:text-[10px] sm:tracking-[0.14em]">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="home-hero-enter home-hero-media relative min-w-0">
          <div className="mb-3 flex items-center justify-between px-1 text-[9px] font-bold tracking-[0.22em] text-white/45 sm:mb-4 sm:text-[10px]">
            <span>01 / FEATURED ARENA</span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
              {hasPromotions ? "PROMOTIONS" : loadError ? "STATUS CHECK" : "ARENA OPEN"}
            </span>
          </div>
          <div
            className={`home-hero-frame${hasPromotions ? "" : " home-hero-frame--integrated"}`}
          >
            <Slider slides={slides} loadError={loadError} />
          </div>
          {hasPromotions && (
            <>
              <div aria-hidden="true" className="home-hero-corner home-hero-corner--top" />
              <div aria-hidden="true" className="home-hero-corner home-hero-corner--bottom" />
            </>
          )}
          <p className="mt-3 text-right text-[9px] font-semibold tracking-[0.16em] text-white/35 sm:text-[10px]">
            ENTER THE ARENA · MAKE YOUR MOVE
          </p>
        </div>
      </div>
    </section>
  );
}
