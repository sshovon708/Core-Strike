import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy Draft | Core Strike Esports",
};

const sections = [
  {
    title: "1. Information used by the platform",
    body: "Depending on the features you use, the platform may process your account email; team name, tag, logo, and social link; player names, game UID, in-game name, role, email, WhatsApp number, and image; optional manager contact details; tournament registrations; and wallet request details such as amount, payment method, account number, transaction reference, and submitted payment screenshot.",
  },
  {
    title: "2. How information is used",
    body: "Information is used to provide and secure accounts, maintain team profiles, administer tournament registration and operations, communicate match and result updates, review wallet requests, investigate duplicate or suspicious submissions, and respond to support requests.",
  },
  {
    title: "3. Access and service providers",
    body: "Information may be accessed by authorized organization staff when needed to operate the platform, tournaments, or wallet review. The site uses Supabase services for authentication, database, and file storage. The organization must confirm applicable provider terms, processing locations, and any other recipients before this draft is finalized.",
  },
  {
    title: "4. Images and payment evidence",
    body: "Team and player images are used with profile information. A payment screenshot and transaction reference may be reviewed by administrators to process a wallet request and help prevent repeated or fraudulent requests. Do not include unrelated sensitive information in an uploaded image.",
  },
  {
    title: "5. Security and retention",
    body: "The platform applies access controls to account, profile, and wallet features, but no online service can promise absolute security. This draft does not set a verified retention period or explain a complete deletion process; the organization must define these before publication.",
  },
  {
    title: "6. Your choices and requests",
    body: "You can update profile information through the available profile tools. For questions or requests about your information, contact the organization using its official support channel. The organization must add a verified privacy contact and define how identity and deletion requests are handled before this policy is final.",
  },
  {
    title: "7. Cookies, age, and legal details to confirm",
    body: "This draft does not make claims about analytics, advertising, or cookie use. Before publication, the organization must verify any such technologies, its participant age policy, applicable legal jurisdiction, data retention periods, and the rights available to users in relevant locations.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">
        Core Strike Esports Org.
      </p>
      <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
        Privacy Policy
      </h1>
      <div className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm leading-6 text-amber-100/80">
        <strong className="font-semibold text-amber-200">Draft — not a final policy.</strong>{" "}
        This summary is based on current platform features and needs owner and legal
        review. Data retention, contact details, service-provider terms, and applicable
        jurisdiction still need confirmation.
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
