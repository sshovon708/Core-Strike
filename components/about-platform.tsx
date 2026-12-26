"use client";

import AboutLanguageToggle from "@/components/about-language-toggle";

const platformCopy = {
  bn: {
    title: "আমরা কারা",
    description:
      "Core Strike Esports Org. স্থানীয় ও অনানুষ্ঠানিক টুর্নামেন্টের মাধ্যমে Garena Free Fire-এর খেলোয়াড় ও দলগুলোকে একত্র করে। আমরা কমিউনিটির জন্য এমন একটি সুসংগঠিত পরিবেশ তৈরি করি, যেখানে সবাই প্রতিযোগিতা করতে, যোগাযোগ গড়ে তুলতে এবং প্রতিটি টুর্নামেন্টের অগ্রগতি অনুসরণ করতে পারে।",
    cards: [
      { title: "ইস্পোর্টস", description: "Garena Free Fire-কেন্দ্রিক" },
      { title: "টুর্নামেন্ট", description: "স্থানীয় ও অনানুষ্ঠানিক প্রতিযোগিতা" },
    ],
  },
  en: {
    title: "Who we are",
    description:
      "Core Strike Esports Org. brings together Garena Free Fire players and teams through local, unofficial tournaments. We create an organized space for the community to compete, connect, and follow each competition.",
    cards: [
      { title: "Esports", description: "Focused on Garena Free Fire" },
      { title: "Tournaments", description: "Local and unofficial competitions" },
    ],
  },
} as const;

export default function AboutPlatform({
  language,
  onToggle,
}: {
  language: "bn" | "en";
  onToggle: () => void;
}) {
  const copy = platformCopy[language];

  return (
    <section id="platform" className="scroll-mt-28">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="home-section-kicker">
            <span aria-hidden="true" className="home-kicker-line" />
            02 / OUR PLATFORM
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {copy.title}
          </h2>
        </div>
        <AboutLanguageToggle
          language={language}
          onToggle={onToggle}
        />
      </div>
      <div className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(135deg,#14161b_0%,#0b0c10_52%,#11100e_100%)] shadow-[0_24px_70px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.035)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-orange-400/[0.075] blur-3xl" />
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.65fr)] lg:gap-8 lg:p-9">
          <div className="flex flex-col justify-center">
            <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.2em] text-orange-200/55">
              COMMUNITY FIRST / COMPETITIVE ALWAYS
            </p>
            <p className="max-w-3xl border-l border-orange-300/35 pl-4 text-sm leading-7 text-foreground/75 sm:text-base sm:leading-8">
              {copy.description}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {copy.cards.map((card, index) => (
              <article
                key={card.title}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-black/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition duration-200 hover:border-orange-300/25 hover:bg-orange-300/[0.035] sm:p-5"
              >
                <span aria-hidden="true" className="absolute right-4 top-3 font-mono text-[10px] font-semibold text-white/20 transition group-hover:text-orange-200/50">
                  0{index + 1}
                </span>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-100/85">
                  {card.title}
                </p>
                <p className="mt-2 text-sm leading-6 text-foreground/60">
                  {card.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
