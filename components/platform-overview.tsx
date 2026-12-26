import Link from "next/link";
import type { ReactNode } from "react";

type FeatureIconName =
  | "crosshair"
  | "calendar"
  | "activity"
  | "shield"
  | "trophy"
  | "users"
  | "wallet"
  | "layers";

type PlatformFeature = {
  number: string;
  title: string;
  description: string;
  icon: FeatureIconName;
};

const platformFeatures: PlatformFeature[] = [
  {
    number: "01",
    icon: "crosshair",
    title: "প্রতিযোগিতার নতুন মঞ্চ",
    description:
      "নিজের Team নিয়ে নামুন প্রতিযোগিতার ময়দানে। বিভিন্ন Team-এর সঙ্গে লড়াই করে নিজের দক্ষতা ও সামর্থ্য প্রমাণ করুন।",
  },
  {
    number: "02",
    icon: "calendar",
    title: "গোছানো Tournament Experience",
    description:
      "Registration থেকে শুরু করে Match Schedule—প্রতিটি ধাপ পরিচালিত হবে একটি সুসংগঠিত ব্যবস্থাপনার মাধ্যমে। যাতে আপনার মনোযোগ থাকে শুধু Game ও Performance-এর ওপর।",
  },
  {
    number: "03",
    icon: "activity",
    title: "প্রতিটি মুহূর্তে থাকুন আপডেট",
    description:
      "Tournament-এর Phase, Match Result এবং Qualification Status—সবকিছু জানুন একটি Platform থেকেই। প্রতিযোগিতার কোনো গুরুত্বপূর্ণ অগ্রগতি যেন আপনার অজানা না থাকে।",
  },
  {
    number: "04",
    icon: "shield",
    title: "আপনার Team, আপনার পরিচয়",
    description:
      "নিজের Team Profile তৈরি করুন, Player Information পরিচালনা করুন এবং Tournament-এ অংশগ্রহণের জন্য সহজেই Registration সম্পন্ন করুন। আপনার Team-এর পরিচয় থাকুক একটি নির্দিষ্ট জায়গায়।",
  },
];

const platformTools: PlatformFeature[] = [
  {
    number: "05",
    icon: "trophy",
    title: "টুর্নামেন্ট খুঁজুন ও নিবন্ধন করুন",
    description:
      "চলমান টুর্নামেন্টের category, entry fee, prize pool, registration deadline ও rules দেখে আপনার দলের জন্য উপযুক্ত প্রতিযোগিতা বেছে নিন।",
  },
  {
    number: "06",
    icon: "users",
    title: "নিজের দল ও roster পরিচালনা করুন",
    description:
      "Team-এর নাম, tag ও logo-সহ player-দের IGN, UID, role এবং যোগাযোগের তথ্য একটি profile-এ সাজিয়ে রাখুন।",
  },
  {
    number: "07",
    icon: "wallet",
    title: "Wallet ও লেনদেন দেখুন",
    description:
      "Balance দেখুন, bKash বা Nagad দিয়ে deposit request দিন, withdrawal চান এবং request ও transaction-এর status অনুসরণ করুন।",
  },
  {
    number: "08",
    icon: "layers",
    title: "নিবন্ধিত টুর্নামেন্ট ট্র্যাক করুন",
    description:
      "Joined Tournaments-এ আপনার নিবন্ধন, team roster এবং প্রতিটি tournament-এর তথ্য ও registration status এক জায়গায় দেখুন।",
  },
];

const featureIconPaths: Record<FeatureIconName, ReactNode> = {
  crosshair: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3M22 12h-3M12 22v-3M2 12h3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M7.5 3v4M16.5 3v4M4 9.5h16M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12h4l3-7 4 14 3-7h4" />
      <path d="M4 4v16M20 4v16" opacity=".35" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 7H4v2a4 4 0 0 0 4 4M17 7h3v2a4 4 0 0 1-4 4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-1a6 6 0 0 1 12 0v1H3ZM16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.5v1h-3" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="5" width="18" height="15" rx="2.5" />
      <path d="M3 9h18M16 14h2M6 5V3h12v2" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
};

function FeatureIcon({ name }: { name: FeatureIconName }) {
  return (
    <span className="home-feature-icon" aria-hidden="true">
      <svg
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {featureIconPaths[name]}
      </svg>
    </span>
  );
}

export default function PlatformOverview({
  showSignUpCta,
  id = "platform-overview",
}: {
  showSignUpCta: boolean;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="home-overview relative scroll-mt-24 overflow-hidden border-y border-white/[0.08] px-4 py-16 sm:px-6 sm:py-20 lg:py-28"
    >
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[min(90vw,48rem)] -translate-x-1/2 rounded-full bg-orange-500/[0.09] blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <div
          data-home-reveal
          className="home-overview-intro grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-end lg:gap-14"
        >
          <div>
            <p className="home-section-kicker">
              <span className="home-kicker-line" />
              CORE STRIKE ESPORTS ORG.
              <span className="home-kicker-index">01 / THE ORGANIZATION</span>
            </p>
            <h2 className="mt-5 max-w-3xl text-[clamp(1.75rem,4vw,3.25rem)] font-bold leading-[1.4] text-foreground">
              আপনার দক্ষতা দেখানোর মঞ্চ, আপনার জয়ের নতুন ঠিকানা!
            </h2>
          </div>
          <div className="home-overview-copy">
            <p className="text-sm leading-8 text-foreground/65 sm:text-base sm:leading-9">
              প্রতিটি Team-এর স্বপ্ন থাকে নিজেদের সেরাটা প্রমাণ করার। সেই স্বপ্নকে
              আরও এক ধাপ এগিয়ে নিতে Core Strike Esports Org নিয়ে এসেছে একটি
              সুসংগঠিত ও প্রতিযোগিতামূলক Tournament Platform। এখানে প্রতিটি Match
              হতে পারে নিজেকে প্রমাণ করার সুযোগ, প্রতিটি Victory হতে পারে নতুন
              অর্জনের শুরু।
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {["FREE FIRE", "TEAM PLAY", "TOURNAMENTS"].map((item) => (
                <span key={item} className="home-tech-chip">
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="home-feature-grid mt-10 grid gap-3 sm:mt-14 sm:grid-cols-2 sm:gap-4 lg:gap-5">
          {platformFeatures.map((feature) => (
            <article
              key={feature.number}
              data-home-reveal
              className="home-feature-card group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0c0d11]/85 p-5 transition duration-300 hover:border-orange-500/35 sm:rounded-3xl sm:p-6 lg:p-7"
            >
              <span className="home-feature-orbit" aria-hidden="true" />
              <span className="home-feature-number pointer-events-none absolute -right-2 -top-5 font-bold text-7xl leading-none text-white/[0.035] transition-colors group-hover:text-orange-400/[0.08] sm:text-8xl">
                {feature.number}
              </span>
              <div className="relative">
                <div className="home-feature-topline">
                  <p className="text-[10px] font-bold tracking-[0.2em] text-orange-300 sm:text-xs">
                    {feature.number}
                  </p>
                  <FeatureIcon name={feature.icon} />
                </div>
                <h3 className="mt-2 text-lg font-semibold leading-snug text-foreground sm:text-xl lg:text-2xl">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-foreground/60 sm:text-base sm:leading-8">
                  {feature.description}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="home-tools-section mt-16 sm:mt-20">
          <div data-home-reveal className="home-tools-heading">
            <p className="home-section-kicker">
              <span className="home-kicker-line" />
              PLATFORM SYSTEMS
              <span className="home-kicker-index">02 / YOUR CONTROL PANEL</span>
            </p>
            <h3 className="mt-3 text-xl font-bold leading-snug text-foreground sm:text-2xl">
              এক জায়গায় টিম, টুর্নামেন্ট ও ওয়ালেট পরিচালনা করুন
            </h3>
          </div>
          <div className="home-tools-grid mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:gap-5">
            {platformTools.map((feature) => (
              <article
                key={feature.number}
                data-home-reveal
                className="home-feature-card group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0c0d11]/85 p-5 transition duration-300 hover:border-orange-500/35 sm:rounded-3xl sm:p-6 lg:p-7"
              >
                <span className="home-feature-orbit" aria-hidden="true" />
                <span className="home-feature-number pointer-events-none absolute -right-2 -top-5 font-bold text-7xl leading-none text-white/[0.035] transition-colors group-hover:text-orange-400/[0.08] sm:text-8xl">
                  {feature.number}
                </span>
                <div className="relative">
                  <div className="home-feature-topline">
                    <p className="text-[10px] font-bold tracking-[0.2em] text-orange-300 sm:text-xs">
                      {feature.number}
                    </p>
                    <FeatureIcon name={feature.icon} />
                  </div>
                  <h4 className="mt-2 text-lg font-semibold leading-snug text-foreground sm:text-xl lg:text-2xl">
                    {feature.title}
                  </h4>
                  <p className="mt-3 text-sm leading-7 text-foreground/60 sm:text-base sm:leading-8">
                    {feature.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div data-home-reveal className="home-cta mt-10 sm:mt-14">
          <div className="home-cta-copy">
            <p className="home-section-kicker">
              <span className="home-kicker-line" />
              SQUAD UP
            </p>
            <p className="mt-3 text-xl font-bold text-foreground sm:text-2xl">
              আপনার Team কি প্রস্তুত?
            </p>
            <p className="mt-2 text-sm leading-7 text-orange-100/80 sm:text-base">
              ময়দানে নামুন। নিজের শক্তি দেখান। জয়ের গল্প লিখুন।
            </p>
            <p className="mt-5 text-[9px] font-semibold tracking-[0.16em] text-foreground/40 sm:text-[10px]">
              CORE STRIKE ESPORTS ORG — PLAY TO COMPETE, COMPETE TO WIN.
            </p>
          </div>
          <div className="home-cta-actions">
            {showSignUpCta && (
              <Link
                href="/sign-up"
                className="home-primary-cta inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-950/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
              >
                অ্যাকাউন্ট তৈরি করুন
              </Link>
            )}
            <Link
              href="/tournaments"
              className="home-outline-cta inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-foreground/80 transition hover:border-orange-400/30 hover:bg-orange-400/[0.06] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
            >
              টুর্নামেন্ট দেখুন
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
