import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  AdminPageHeading,
  AdminSummaryCard,
  AdminUiNotice,
  adminButtonClass,
} from "@/components/admin-workspace-ui";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: "Tournament Overview | Core Strike Admin",
};

const deadlineFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

type RegistrationSummary = {
  tournament_id: string;
  team_count: number;
};

export default async function TournamentOverviewPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) {
    console.error("Could not verify access to tournament overview:", authError.message);
    throw new Error("Unable to load tournament overview.");
  }
  if (!user) redirect("/sign-in");

  const countQuery = () =>
    supabase
      .from("tournaments")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null);

  const [
    roleResult,
    total,
    drafts,
    open,
    full,
    closed,
    inProgress,
    completed,
    openTournamentsResult,
    registrationSummaryResult,
  ] = await Promise.all([
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle(),
    countQuery(),
    countQuery().eq("status", "draft"),
    countQuery().eq("status", "open"),
    countQuery().eq("status", "full"),
    countQuery().eq("status", "closed"),
    countQuery().eq("status", "in_progress"),
    countQuery().eq("status", "completed"),
    supabase
      .from("tournaments")
      .select("id, name, category, serial_number, team_slots, registration_closes_at")
      .eq("status", "open")
      .is("archived_at", null)
      .order("registration_closes_at", { ascending: true })
      .limit(6),
    supabase.rpc("get_tournament_registration_summary"),
  ]);

  if (roleResult.error) {
    console.error("Could not load tournament overview role:", roleResult.error.message);
  }

  const canViewArchive =
    roleResult.data?.role === "admin" || roleResult.data?.role === "founder";
  const archived = canViewArchive
    ? await supabase
        .from("tournaments")
        .select("id", { count: "exact", head: true })
        .eq("status", "cancelled")
        .not("archived_at", "is", null)
    : null;

  const metricsError =
    total.error ??
    drafts.error ??
    open.error ??
    full.error ??
    closed.error ??
    inProgress.error ??
    completed.error;
  const archiveError = roleResult.error ?? archived?.error;
  if (metricsError) {
    console.error("Could not load tournament overview:", metricsError.message);
  }
  if (openTournamentsResult.error) {
    console.error(
      "Could not load open tournaments for the overview:",
      openTournamentsResult.error.message
    );
  }
  if (registrationSummaryResult.error) {
    console.error(
      "Could not load tournament registration summary:",
      registrationSummaryResult.error.message
    );
  }

  const registrationCounts = new Map(
    ((registrationSummaryResult.data ?? []) as RegistrationSummary[]).map(
      (summary) => [summary.tournament_id, Number(summary.team_count)]
    )
  );
  const now = getRequestTimestamp();
  const closingSoonAt = now + 48 * 60 * 60 * 1000;

  return (
    <div className="mx-auto max-w-[1400px]">
      <AdminPageHeading
        title="Tournament Overview"
        description="A quick view of tournament activity and the registrations that need attention."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/tournament-lists"
              className="inline-flex items-center justify-center rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:border-orange-400/30 hover:text-orange-200"
            >
              View lists
            </Link>
            <Link href="/admin/tournaments/analytics" className={adminButtonClass}>
              Tournament analytics
            </Link>
            <Link href="/admin/tournaments/new" className={adminButtonClass}>
              <span aria-hidden="true" className="mr-2 text-base leading-none">+</span>
              Create tournament
            </Link>
          </div>
        }
      />

      <section
        aria-label="Tournament summary"
        className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
      >
        {metricsError ? (
          <div role="alert" className="col-span-full">
            <AdminUiNotice>
              Tournament summary could not be loaded. Confirm your account can read
              tournament records and try again.
            </AdminUiNotice>
          </div>
        ) : (
          <>
            <AdminSummaryCard
              label="Total tournaments"
              value={total.count ?? 0}
              tone="orange"
              icon="tournaments"
            />
            <AdminSummaryCard
              label="Drafts"
              value={drafts.count ?? 0}
              tone="amber"
              icon="draft"
            />
            <AdminSummaryCard
              label="Open registrations"
              value={open.count ?? 0}
              tone="green"
              icon="open"
            />
            <AdminSummaryCard
              label="Full tournaments"
              value={full.count ?? 0}
              tone="violet"
              icon="locked"
            />
            <AdminSummaryCard
              label="Closed registrations"
              value={closed.count ?? 0}
              tone="rose"
              icon="closed"
            />
            <AdminSummaryCard
              label="In progress"
              value={inProgress.count ?? 0}
              tone="blue"
              icon="activity"
            />
            <AdminSummaryCard
              label="Finished tournaments"
              value={completed.count ?? 0}
              tone="blue"
              icon="finished"
            />
            {canViewArchive && archived && (
              <AdminSummaryCard
                label="Archived tournaments"
                value={archived.count ?? 0}
                tone="zinc"
                icon="archive"
              />
            )}
          </>
        )}
        {archiveError && (
          <div role="alert" className="col-span-full">
            <AdminUiNotice>
              Archived tournament totals could not be loaded. Confirm your account
              permissions and try again.
            </AdminUiNotice>
          </div>
        )}
      </section>

      <section
        aria-labelledby="open-registrations-heading"
        className="admin-management-section mt-7"
      >
        <header className="admin-management-section-header">
          <div>
            <p>Registration watch</p>
            <h2 id="open-registrations-heading">Open tournaments</h2>
            <p className="mt-1 text-sm leading-6 text-foreground/50">
              The six earliest registration deadlines, with capacity and closing alerts.
            </p>
          </div>
          <Link
            href="/admin/tournament-lists"
            className="shrink-0 text-xs font-semibold text-orange-200 transition hover:text-orange-100"
          >
            Manage all tournaments
          </Link>
        </header>

        {openTournamentsResult.error ? (
          <div role="alert" className="mt-4">
            <AdminUiNotice>
              Open tournaments could not be loaded. Confirm your account can read
              tournament records and try again.
            </AdminUiNotice>
          </div>
        ) : openTournamentsResult.data?.length ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {openTournamentsResult.data.map((tournament) => {
              const registeredCount = registrationSummaryResult.error
                ? null
                : registrationCounts.get(tournament.id) ?? 0;
              const fillPercent =
                registeredCount === null || tournament.team_slots <= 0
                  ? null
                  : Math.min(
                      100,
                      Math.round((registeredCount / tournament.team_slots) * 100)
                    );
              const deadline = new Date(tournament.registration_closes_at);
              const deadlineTime = deadline.getTime();
              const deadlineLabel =
                deadlineTime <= now
                  ? "Deadline passed"
                  : deadlineTime <= closingSoonAt
                    ? "Closing soon"
                    : "Registration open";
              const capacityLabel =
                registeredCount === null
                  ? "Registration count unavailable"
                  : registeredCount >= tournament.team_slots
                    ? "Capacity reached"
                    : fillPercent !== null && fillPercent >= 80
                      ? "Nearly full"
                      : "Slots available";
              const hasAlert =
                deadlineTime <= closingSoonAt ||
                (fillPercent !== null && fillPercent >= 80);

              return (
                <article
                  key={tournament.id}
                  className="rounded-xl border border-white/[0.08] bg-[#111217] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-200/75">
                        {tournament.category}
                        {tournament.serial_number ? ` · #${tournament.serial_number}` : ""}
                      </p>
                      <h3 className="mt-1 truncate text-base font-semibold text-foreground">
                        {tournament.name}
                      </h3>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                        hasAlert
                          ? "border-amber-300/20 bg-amber-300/[0.07] text-amber-100"
                          : "border-emerald-300/15 bg-emerald-300/[0.05] text-emerald-100/80"
                      }`}
                    >
                      {deadlineTime <= now ? "Deadline passed" : capacityLabel}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 text-xs">
                    <span className="text-foreground/45">Registration closes</span>
                    <span className="text-right font-medium text-foreground/75">
                      {deadlineFormatter.format(deadline)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                    <span className="text-foreground/45">{deadlineLabel}</span>
                    <span className="font-medium tabular-nums text-foreground/75">
                      {registeredCount === null
                        ? `— / ${tournament.team_slots} teams`
                        : `${registeredCount} / ${tournament.team_slots} teams`}
                    </span>
                  </div>

                  {fillPercent !== null && (
                    <div
                      role="progressbar"
                      aria-label={`Registration capacity for ${tournament.name}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={fillPercent}
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
                    >
                      <div
                        className={`h-full rounded-full ${
                          fillPercent >= 80 ? "bg-amber-300" : "bg-orange-400"
                        }`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
                    <span className="text-[11px] text-foreground/45">
                      {deadlineTime <= now ? "Registration deadline has passed" : capacityLabel}
                    </span>
                    <Link
                      href={`/admin/tournament-lists/control/${tournament.id}`}
                      className="shrink-0 text-xs font-semibold text-orange-200 transition hover:text-orange-100"
                    >
                      Open control
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-white/[0.12] px-5 py-8 text-center">
            <h3 className="font-semibold text-foreground">No open registrations</h3>
            <p className="mt-1 text-sm text-foreground/45">
              Create or publish a tournament to see registration activity here.
            </p>
          </div>
        )}

        {registrationSummaryResult.error && (
          <p role="alert" className="mt-3 text-xs text-amber-100/75">
            Registration counts could not be loaded. Capacity indicators are unavailable.
          </p>
        )}
      </section>
    </div>
  );
}

function getRequestTimestamp() {
  return Date.now();
}
