"use client";

const overviewCopy = {
  bn: {
    title: "আমাদের ভাবনা",
    description:
      "প্রতিটি দলের নিজস্ব শক্তি তুলে ধরার সুযোগ থাকা দরকার। সেই বিশ্বাস থেকেই Core Strike স্থানীয় Free Fire কমিউনিটির পাশে আছে—যাতে দলগুলো সুশৃঙ্খল প্রতিযোগিতায় অংশ নিতে পারে এবং নিজেদের অর্জন সবার সঙ্গে ভাগ করে নিতে পারে।",
    values: [
      {
        title: "ন্যায্য প্রতিযোগিতা",
        description: "স্পষ্ট নিয়ম ও পারস্পরিক সম্মানের ভিত্তিতে প্রতিযোগিতার পরিবেশ গড়ে তোলা।",
      },
      {
        title: "একসঙ্গে এগিয়ে যাওয়া",
        description: "খেলোয়াড়, দল ও esports কমিউনিটির মধ্যে ইতিবাচক সংযোগ তৈরি করা।",
      },
      {
        title: "দক্ষতা ও অর্জন",
        description: "প্রতিযোগিতার মাধ্যমে দলগুলোকে নিজেদের সামর্থ্য তুলে ধরার ও নতুন অভিজ্ঞতা অর্জনের সুযোগ দেওয়া।",
      },
      {
        title: "সবার অংশগ্রহণ",
        description: "স্থানীয় Free Fire খেলোয়াড় ও দলগুলোর জন্য প্রতিযোগিতায় যুক্ত হওয়ার আরও সুযোগ তৈরি করা।",
      },
    ],
  },
  en: {
    title: "Our Vision",
    description:
      "Every team deserves the opportunity to showcase its strengths. With this belief, Core Strike supports the local Free Fire community—helping teams take part in organized competitions and share their achievements with others.",
    values: [
      {
        title: "Fair Competition",
        description: "Build a competitive environment based on clear rules and mutual respect.",
      },
      {
        title: "Growing Together",
        description: "Create positive connections among players, teams, and the esports community.",
      },
      {
        title: "Skill and Achievement",
        description: "Give teams opportunities to showcase their abilities and gain new experience through competition.",
      },
      {
        title: "Participation for All",
        description: "Create more opportunities for local Free Fire players and teams to take part in competitions.",
      },
    ],
  },
} as const;

export default function AboutOverview({ language }: { language: "bn" | "en" }) {
  const copy = overviewCopy[language];

  return (
    <section id="overview" className="scroll-mt-28">
      <div className="mb-5">
        <p className="home-section-kicker">
          <span aria-hidden="true" className="home-kicker-line" />
          03 / WHAT GUIDES US
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {copy.title}
        </h2>
      </div>
      <div className="relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(135deg,#14161b_0%,#0b0c10_52%,#11100e_100%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.035)] sm:p-7 lg:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-32 h-72 w-72 rounded-full bg-cyan-400/[0.045] blur-3xl" />
        <div className="relative">
          <p className="max-w-3xl border-l border-orange-300/35 pl-4 text-sm leading-7 text-foreground/75 sm:text-base sm:leading-8">
            {copy.description}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {copy.values.map((value, index) => (
            <article
              key={value.title}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-300/25 hover:bg-orange-300/[0.035] sm:p-5"
            >
              <span aria-hidden="true" className="font-mono text-[10px] font-bold tracking-[0.16em] text-orange-200/65">
                0{index + 1}
              </span>
              <h3 className="mt-3 text-sm font-bold text-white/90">
                  {value.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-foreground/55">
                  {value.description}
              </p>
            </article>
          ))}
          </div>
        </div>
      </div>
    </section>
  );
}
