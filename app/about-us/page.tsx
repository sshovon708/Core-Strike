import type { Metadata } from "next";
import AboutLanguageSections from "@/components/about-language-sections";
import HomeAtmosphere from "@/components/home-atmosphere";

export const metadata: Metadata = {
  title: "About Us | Core Strike Esports",
  description:
    "Learn about Core Strike Esports Org., the platform, and the people behind it.",
};

export default function AboutUsPage() {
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
                CORE STRIKE ESPORTS ORG.
                <span className="home-kicker-index">01 / ABOUT THE ORGANIZATION</span>
              </p>
              <h1 className="home-hero-title mt-5 text-[clamp(2.2rem,5vw,4rem)] font-black leading-[1.12] tracking-[-0.045em] text-white">
                About <span>Us</span>
              </h1>
              <p className="mt-4 max-w-2xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
                Get to know the platform, what it is built for, and the people behind Core Strike Esports Org.
              </p>
              <nav
                aria-label="About page sections"
                className="mt-6 flex flex-wrap gap-2"
              >
                {[
                  ["Platform", "#platform"],
                  ["Overview", "#overview"],
                  ["People", "#people"],
                ].map(([label, href], index) => (
                  <a
                    key={href}
                    href={href}
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-black/25 px-3.5 py-2 text-xs font-semibold text-foreground/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition hover:border-orange-300/30 hover:bg-orange-300/[0.06] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                  >
                    <span className="font-mono text-[9px] text-orange-200/55">
                      0{index + 2}
                    </span>
                    {label}
                  </a>
                ))}
              </nav>
            </div>
            <aside className="grid grid-cols-2 gap-3 border-t border-white/10 pt-5 lg:min-w-72 lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:p-4">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">
                  Our arena
                </p>
                <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-white/85">
                  <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
                  Garena Free Fire
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:p-4">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">
                  Our community
                </p>
                <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-white/85">
                  <span aria-hidden="true" className="home-pulse-dot" />
                  Players &amp; teams
                </p>
              </div>
            </aside>
          </div>
        </header>

        <div className="space-y-12 sm:space-y-16">
          <AboutLanguageSections />
        </div>
      </div>
    </div>
  );
}
