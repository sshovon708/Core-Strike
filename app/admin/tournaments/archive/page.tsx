import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { AdminPageHeading } from "@/components/admin-workspace-ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Tournament Archive | Core Strike Esports",
};

export const instant = false;

export default async function TournamentArchivePage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify access to the tournament archive:", authError.message);
    return <ArchiveError message="Your session could not be verified. Please sign in again." />;
  }
  if (!user) redirect("/sign-in");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify tournament archive permissions:", roleError.message);
    return <ArchiveError message="Could not verify your Admin or Founder access." />;
  }
  if (role?.role !== "admin" && role?.role !== "founder") {
    redirect("/admin/tournament-lists");
  }

  const { data: tournaments, error } = await supabase
    .from("tournaments")
    .select("id, name, category, serial_number, archived_at, entry_fee, prize_money")
    .eq("status", "cancelled")
    .not("archived_at", "is", null)
    .order("archived_at", { ascending: false });

  if (error) {
    console.error("Could not load archived tournaments:", error.message);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink href="/admin/tournament-lists">Tournament Lists</BackLink>
      <div className="mt-4">
        <AdminPageHeading
          title="Tournament archive"
          description="Archived cancellations remain here with their tournament records preserved."
        />
      </div>

      {error ? (
        <div role="alert" className="mt-7 rounded-lg border border-red-500/25 bg-red-500/[0.06] p-5">
          <h2 className="font-semibold">Tournament archive unavailable</h2>
          <p className="mt-1 text-sm text-foreground/55">
            Apply the tournament cancellation and archive SQL update, then try again.
          </p>
        </div>
      ) : tournaments?.length ? (
        <section className="admin-management-section mt-7">
          <header className="admin-management-section-header">
            <div>
              <p>Archived records</p>
              <h2>Cancelled tournaments</h2>
            </div>
            <span>{tournaments.length} records</span>
          </header>
          <div className="space-y-2">
            {tournaments.map((tournament) => (
              <article
                key={tournament.id}
                className="rounded-lg border border-white/[0.075] bg-[#111217] p-4 sm:p-5"
              >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-orange-400/20 bg-orange-400/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-orange-200">
                      {tournament.category}
                    </span>
                    <span className="font-mono text-xs text-foreground/45">
                      {tournament.serial_number ? `#${tournament.serial_number}` : "Serial pending"}
                    </span>
                    <span className="rounded-full border border-red-500/20 bg-red-500/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-red-300">
                      Cancelled
                    </span>
                  </div>
                  <h2 className="mt-2 truncate text-base font-semibold sm:text-lg">
                    {tournament.name}
                  </h2>
                  <p className="mt-1 text-xs text-foreground/45">
                    Archived {tournament.archived_at
                      ? new Date(tournament.archived_at).toLocaleDateString("en-BD", {
                          dateStyle: "medium",
                          timeZone: "Asia/Dhaka",
                        })
                      : "date unavailable"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-5 text-sm">
                  <p>
                    <span className="block text-xs text-foreground/40">Entry fee</span>
                    <span className="mt-1 block font-semibold">{Number(tournament.entry_fee).toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳</span>
                  </p>
                  <p>
                    <span className="block text-xs text-foreground/40">Prize pool</span>
                    <span className="mt-1 block font-semibold">{Number(tournament.prize_money).toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳</span>
                  </p>
                </div>
              </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <div className="mt-7 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-5 py-14 text-center">
          <h2 className="font-semibold">No archived tournaments</h2>
          <p className="mt-2 text-sm text-foreground/45">
            Tournaments archived after cancellation will appear here.
          </p>
        </div>
      )}
    </div>
  );
}

function ArchiveError({ message }: { message: string }) {
  return (
    <div role="alert" className="mx-auto max-w-3xl rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-5 text-sm text-red-200">
      Tournament archive unavailable: {message}
    </div>
  );
}
