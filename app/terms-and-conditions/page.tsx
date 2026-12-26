import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions Draft | Core Strike Esports",
};

const sections = [
  {
    title: "1. About the platform",
    body: "Core Strike Esports Org. is an independent organization that operates local, unofficial Garena Free Fire tournaments. It is not affiliated with or endorsed by Garena. The game and related marks belong to their respective owners.",
  },
  {
    title: "2. Accounts and team information",
    body: "Use accurate account, team, and player information, and keep your sign-in credentials secure. You are responsible for activity carried out through your account. Tell the organization if you believe your account has been accessed without permission.",
  },
  {
    title: "3. Tournament participation",
    body: "Each tournament may have its own eligibility requirements, schedule, format, entry fee, rules, and result process. Review the tournament details and rules before registering. Tournament-specific rules and instructions apply to that tournament.",
  },
  {
    title: "4. Fair play and conduct",
    body: "Participants are expected to follow the tournament rules, provide truthful information, respect other participants and organizers, and not interfere with the platform or competition. The organization may review reported conduct and take action under the applicable tournament rules.",
  },
  {
    title: "5. Fees, wallet requests, and results",
    body: "Wallet deposits and withdrawals are manually reviewed. Submitting a request or payment proof does not by itself mean that it has been approved. Tournament fees, refunds, prize distribution, result disputes, and review timelines must follow the published tournament rules and the organization's confirmed policies.",
  },
  {
    title: "6. Room and match information",
    body: "Room credentials and other match information are provided for participating teams' use. Do not share private match details beyond the people who need them to participate, or use them to disrupt a match.",
  },
  {
    title: "7. Availability and changes",
    body: "The platform and tournament schedules may change or become temporarily unavailable. The organization will publish material tournament updates through the available platform channels. These draft terms do not yet define a formal notice period or service-availability commitment.",
  },
  {
    title: "8. Items to confirm before publication",
    body: "The organization must finalize participant age and eligibility rules, refund and prize procedures, dispute deadlines, suspension and appeal process, governing law, and the legal name and contact details of the operator before these terms are treated as final.",
  },
];

export default function TermsAndConditionsPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">
        Core Strike Esports Org.
      </p>
      <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
        Terms &amp; Conditions
      </h1>
      <div className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm leading-6 text-amber-100/80">
        <strong className="font-semibold text-amber-200">Draft — not final terms.</strong>{" "}
        This page is for review only. The organization must confirm the highlighted policy
        details and obtain appropriate legal review before publishing it as binding terms.
      </div>

      <div className="mt-8 space-y-7">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold text-foreground">{section.title}</h2>
            <p className="mt-2 text-sm leading-7 text-foreground/65 sm:text-base sm:leading-8">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </main>
  );
}
