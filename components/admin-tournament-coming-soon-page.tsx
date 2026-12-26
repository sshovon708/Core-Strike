import { AdminPageHeading } from "@/components/admin-workspace-ui";

export default function AdminTournamentComingSoonPage({
  title,
}: {
  title: string;
}) {
  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeading title={title} description="Tournament reporting and analytics workspace status." />
      <section className="admin-management-section mt-7">
        <header className="admin-management-section-header">
          <div>
            <p>Workspace status</p>
            <h2>Analytics unavailable</h2>
          </div>
          <span>Coming soon</span>
        </header>
        <div className="rounded-lg border border-white/[0.075] bg-[#111217] p-6">
          <p className="text-sm leading-6 text-foreground/55">
            Reporting tools are not connected in this release. Existing tournament, registration, and wallet records remain available in their management pages.
          </p>
        </div>
      </section>
    </div>
  );
}
