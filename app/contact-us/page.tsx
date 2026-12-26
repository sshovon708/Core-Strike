import type { Metadata } from "next";
import ContactForm from "@/components/contact-form";
import HomeAtmosphere from "@/components/home-atmosphere";
import HomepageMotion from "@/components/homepage-motion";

export const metadata: Metadata = {
  title: "Contact Us | Core Strike Esports",
  description: "Get in touch with Core Strike Esports Org.",
};

const topics = [
  {
    number: "01",
    title: "Tournaments",
    description: "Questions about competitions and participation.",
  },
  {
    number: "02",
    title: "Teams & profiles",
    description: "Help with your team or player profile.",
  },
  {
    number: "03",
    title: "Platform support",
    description: "Feedback or help using the platform.",
  },
] as const;

export default function ContactUsPage() {
  return (
    <div className="homepage-page contact-us-page min-h-full">
      <HomeAtmosphere />
      <HomepageMotion />
      <div className="ui-page-enter relative mx-auto w-full max-w-[86rem] px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <header className="home-hero relative isolate mb-6 overflow-hidden rounded-[1.75rem] border border-white/[0.11] shadow-[0_28px_90px_rgba(0,0,0,0.34)] sm:mb-8 sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-orange-500/[0.09] blur-[90px]" />
          <div className="relative z-10 grid items-center gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.72fr)] lg:gap-10 lg:px-10 lg:py-10">
            <div className="home-hero-copy max-w-3xl">
              <p className="home-section-kicker home-hero-enter">
                <span aria-hidden="true" className="home-kicker-line" />
                CORE STRIKE SUPPORT
                <span className="home-kicker-index">01 / COMMS CHANNEL</span>
              </p>
              <h1 className="home-hero-title home-hero-enter mt-5 text-[clamp(2.5rem,5.2vw,4.4rem)] font-black leading-[1.08] tracking-[-0.045em] text-white">
                Contact <span>Us</span>
              </h1>
              <p className="home-hero-enter mt-5 max-w-2xl border-l border-orange-300/45 pl-4 text-sm leading-7 text-white/70 sm:text-base sm:leading-8">
                Have a question, suggestion, or need help? Send a message to the Core Strike team.
              </p>
            </div>
            <aside className="contact-support-card home-hero-enter" aria-label="Core Strike support link">
              <div aria-hidden="true" className="contact-support-grid" />
              <div className="contact-support-head">
                <span>CORE STRIKE / COMMS UNIT</span>
                <span className="contact-support-status">
                  <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
                  LINK ACTIVE
                </span>
              </div>
              <div aria-hidden="true" className="contact-support-art">
                <span className="contact-support-watermark">CS</span>
                <span className="contact-support-emblem">
                  <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-5.3A2.5 2.5 0 0 1 4 12.5v-7Z" />
                    <path d="M8 8h8M8 11.5h5" />
                  </svg>
                </span>
                <span className="contact-support-wave">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((bar) => (
                    <span key={bar} />
                  ))}
                </span>
                <span className="contact-support-flare" />
              </div>
              <div className="contact-support-copy">
                <div>
                  <p>DIRECT TEAM UPLINK</p>
                  <h2>Your squad is one message away.</h2>
                </div>
                <span aria-hidden="true" className="contact-support-arrow">↗</span>
              </div>
              <div className="contact-support-foot">
                <span>SUPPORT / 01</span>
                <span>CORE STRIKE ESPORTS</span>
              </div>
            </aside>
          </div>
        </header>

        <main className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)] lg:items-start">
          <section data-home-reveal className="relative isolate min-w-0 overflow-hidden rounded-[1.75rem] border border-white/[0.12] bg-[linear-gradient(145deg,#15161b_0%,#0c0d11_54%,#12100e_100%)] p-4 shadow-[0_26px_84px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6 lg:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-orange-400/[0.09] blur-3xl" />
            <div className="relative">
              <div className="mb-6 border-b border-white/[0.1] pb-5">
                <p className="home-section-kicker">
                  <span aria-hidden="true" className="home-kicker-line" />
                  02 / YOUR MESSAGE
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Tell us how we can help
                </h2>
                <p className="mt-2 text-sm leading-6 text-foreground/55">
                  All fields are required. Our team will review your message.
                </p>
              </div>
              <ContactForm />
            </div>
          </section>

          <aside className="space-y-5">
            <section data-home-reveal className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.12] bg-[linear-gradient(145deg,#14161b_0%,#0b0c10_62%,#101113_100%)] p-5 shadow-[0_22px_64px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-6">
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-cyan-400/[0.07] blur-3xl" />
              <div className="relative">
                <p className="home-section-kicker">
                  <span aria-hidden="true" className="home-kicker-line" />
                  03 / QUICK GUIDE
                </p>
                <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                  Choose a topic
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-foreground/55">
                  Pick the subject closest to your question.
                </p>
                <div className="mt-5 space-y-3">
                  {topics.map((topic) => (
                    <article
                      key={topic.number}
                      className="group flex gap-3.5 rounded-2xl border border-white/[0.09] bg-black/30 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-300/25 hover:bg-orange-300/[0.035]"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-orange-300/[0.07] font-mono text-xs font-bold tracking-wider text-orange-100/85 transition group-hover:border-orange-300/35 group-hover:bg-orange-300/[0.11]">
                        {topic.number}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold leading-6 text-white/90">
                          {topic.title}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-foreground/65">
                          {topic.description}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section data-home-reveal className="relative isolate overflow-hidden rounded-[1.5rem] border border-orange-300/[0.2] bg-[linear-gradient(120deg,rgba(249,115,22,0.11),rgba(255,255,255,0.025)_55%,rgba(8,145,178,0.055))] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.045)] sm:p-6">
              <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-black/20 text-orange-100">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 8v4l2.5 2.5" />
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                </span>
                <div>
                  <h3 className="text-base font-semibold leading-6 text-white/90">
                    Your message reaches our team
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-foreground/60">
                    Messages are saved for the Core Strike team to review.
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
