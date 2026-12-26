import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminTournamentDirectory from "@/components/admin-tournament-directory";
import {
  AdminPageHeading,
  AdminUiNotice,
  adminButtonClass,
} from "@/components/admin-workspace-ui";
import { createClient } from "@/lib/supabase/server";
import {
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_STATUSES,
  type TournamentCategory,
  type TournamentStatus,
} from "@/lib/tournament-constants";

export const metadata: Metadata = {
  title: "Tournament Lists | Core Strike Admin",
};

export const instant = false;

const PAGE_SIZE = 12;

type TournamentListFilters = {
  search: string;
  category: TournamentCategory | "all";
  status: TournamentStatus | "all";
};

export default async function AdminTournamentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    q?: string | string[];
    category?: string | string[];
    status?: string | string[];
  }>;
}) {
  await connection();
  const params = await searchParams;
  const search = readSearchParam(params.q).trim().slice(0, 100);
  const categoryValue = readSearchParam(params.category);
  const statusValue = readSearchParam(params.status);
  const category =
    TOURNAMENT_CATEGORIES.find((item) => item === categoryValue) ?? "all";
  const status =
    TOURNAMENT_STATUSES.find((item) => item === statusValue) ?? "all";
  const filters: TournamentListFilters = { search, category, status };
  const parsedPage = Number(readSearchParam(params.page));
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) {
    console.error("Could not verify access to tournament management:", authError.message);
    throw new Error("Unable to load tournament management.");
  }
  if (!user) redirect("/sign-in");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not load tournament management role:", roleError.message);
    throw new Error("Unable to verify tournament management access.");
  }

  const managerRole =
    role?.role === "founder" || role?.role === "admin" || role?.role === "moderator"
      ? role.role
      : undefined;
  if (!managerRole) redirect("/admin");

  const { error: expirationError } = await supabase.rpc(
    "close_expired_tournament_registrations"
  );
  if (expirationError) {
    console.error("Could not close expired tournament registrations:", expirationError.message);
  }

  const tournamentsQuery = supabase
    .from("tournaments")
    .select(
      "id, name, category, serial_number, banner_file, status, entry_fee, prize_money, team_slots, registration_closes_at, updated_at",
      { count: "exact" }
    )
    .is("archived_at", null)
    .order("updated_at", { ascending: false });
  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, "\\$&");
    tournamentsQuery.ilike("name", `%${escapedSearch}%`);
  }
  if (category !== "all") tournamentsQuery.eq("category", category);
  if (status !== "all") tournamentsQuery.eq("status", status);

  const from = (page - 1) * PAGE_SIZE;
  const [
    { data: tournaments, count, error: tournamentsError },
    { data: registrationSummaryRows, error: registrationSummaryError },
  ] = await Promise.all([
    tournamentsQuery.range(from, from + PAGE_SIZE - 1),
    supabase.rpc("get_tournament_registration_summary"),
  ]);
  const tournamentRows = tournaments ?? [];
  const registrationSummaries = Object.fromEntries(
    ((registrationSummaryRows ?? []) as {
      tournament_id: string;
      team_count: number;
      team_names: string[] | null;
    }[]).map((summary) => [
      summary.tournament_id,
      {
        count: Number(summary.team_count),
        teamNames: summary.team_names ?? [],
      },
    ])
  );

  if (tournamentsError) {
    console.error("Could not load Admin Panel tournament data:", tournamentsError.message);
  }
  if (registrationSummaryError) {
    console.error("Could not load joined tournament teams:", registrationSummaryError.message);
  }

  const pageCount = Math.ceil((count ?? 0) / PAGE_SIZE);
  if (!tournamentsError && pageCount > 0 && page > pageCount) {
    redirect(buildPageHref(pageCount, filters));
  }

  return (
    <div className="mx-auto max-w-[1400px]">
      <AdminPageHeading
        title="Tournament Lists"
        description="Manage tournament lifecycle, registration capacity, groups, results, and archived records."
        actions={
          <div className="flex flex-wrap gap-2">
            {(managerRole === "admin" || managerRole === "founder") && (
              <Link
                href="/admin/tournaments/archive"
                className="inline-flex items-center justify-center rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:border-orange-400/30 hover:text-orange-200"
              >
                Archive
              </Link>
            )}
            <Link href="/admin/tournaments/new" className={adminButtonClass}>
              <span aria-hidden="true" className="mr-2 text-base leading-none">+</span>
              Create tournament
            </Link>
          </div>
        }
      />

      {tournamentsError ? (
        <div role="alert" className="mt-7">
          <AdminUiNotice>
            Tournaments could not be loaded. Confirm the current tournament migrations
            are applied and your account can read tournament records.
          </AdminUiNotice>
        </div>
      ) : (
        <>
          <AdminTournamentDirectory
            key={JSON.stringify([search, category, status])}
            tournaments={tournamentRows}
            registrationSummaries={registrationSummaries}
            registrationSummaryError={registrationSummaryError?.message}
            role={managerRole}
            search={search}
            category={category}
            status={status}
            totalCount={count ?? 0}
            page={page}
            pageSize={PAGE_SIZE}
          />

          {pageCount > 1 && (
            <nav
              aria-label="Tournament pages"
              className="mt-7 flex items-center justify-between border-t border-white/[0.08] pt-5"
            >
              {page > 1 ? (
                <Link
                  href={buildPageHref(page - 1, filters)}
                  className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-200"
                >
                  Previous
                </Link>
              ) : <span />}
              <span className="text-[11px] text-foreground/40">
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={buildPageHref(page + 1, filters)}
                  className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-200"
                >
                  Next
                </Link>
              ) : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function readSearchParam(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

function buildPageHref(page: number, filters: TournamentListFilters) {
  const params = new URLSearchParams({ page: String(page) });
  if (filters.search) params.set("q", filters.search);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.status !== "all") params.set("status", filters.status);
  return `/admin/tournament-lists?${params.toString()}`;
}


