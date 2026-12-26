import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import AdminTournamentGroupControl, {
  type TournamentGroupRecord,
  type TournamentRegistrationAssignment,
} from "@/components/admin-tournament-group-control";
import type { TournamentGroupPublishedResults } from "@/components/admin-tournament-group-results";
import type { TournamentPhaseStandings } from "@/components/admin-tournament-phase-merge-control";
import { createClient } from "@/lib/supabase/server";
import {
  AdminPageHeading,
  AdminSummaryCard,
} from "@/components/admin-workspace-ui";
import type { TournamentPhaseMergeRecord } from "@/app/admin/control/actions";
import {
  AdminTournamentAddPhaseButton,
  type TournamentPhaseRecord,
} from "@/components/admin-tournament-phase-structure";

export const metadata: Metadata = {
  title: "Tournament Control Room | Core Strike Admin",
};

export const instant = false;

type PhaseWorkspacePageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminPhaseWorkspacePage({ params }: PhaseWorkspacePageProps) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: tournament, error } = await supabase
    .from("tournaments")
    .select("id, name, category, status, team_slots")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Could not load tournament control room heading:", error.message);
    throw new Error("Unable to load this tournament.");
  }
  if (!tournament || tournament.status === "cancelled") notFound();

  const isShortFormat = ["Blast", "Scrim"].includes(tournament.category);
  let phases: TournamentPhaseRecord[] = [];
  let groups: TournamentGroupRecord[] = [];
  let joinedCount = 0;
  let registrations: TournamentRegistrationAssignment[] = [];
  let publishedResultsByGroup: Record<string, TournamentGroupPublishedResults> = {};
  let mergesByPhase: Record<string, TournamentPhaseMergeRecord[]> = {};
  let publishedResultsByMerge: Record<string, TournamentGroupPublishedResults> = {};
  let phaseStandingsById: Record<string, TournamentPhaseStandings> = {};

  if (!isShortFormat) {
    const { data: phaseRows, error: phaseError } = await supabase
      .from("tournament_phases")
      .select("id, phase_type, phase_name, phase_order, advancing_slots, scheduled_at, room_id, room_password")
      .eq("tournament_id", tournament.id)
      .order("phase_order", { ascending: true });

    if (phaseError) {
      console.error("Could not load phases for the Add Phase action:", phaseError.message);
      throw new Error(phaseError.message.includes("scheduled_at")
        ? "Apply supabase/migrations/admin/202611240001_admin_group_less_grand_final.sql to configure Grand Final rooms."
        : "Unable to load this tournament's phases.");
    }
    phases = (phaseRows ?? []) as TournamentPhaseRecord[];
  }

  const { data: groupRows, error: groupError } = await supabase.rpc(
    "get_tournament_group_control",
    { p_tournament_id: tournament.id }
  );
  if (groupError) {
    console.error("Could not load groups for the tournament control room:", groupError.message);
    throw new Error("Unable to load this tournament's groups.");
  }
  groups = (groupRows ?? []) as TournamentGroupRecord[];

  const [
    { data: assignmentRows, error: assignmentError },
    { data: registrationRows, error: registrationError },
  ] = await Promise.all([
    supabase.rpc("get_tournament_group_assignments", {
      p_tournament_id: tournament.id,
    }),
    supabase.rpc("get_tournament_registration_summary"),
  ]);
  if (assignmentError) {
    console.error("Could not load tournament team assignments:", assignmentError.message);
    throw new Error("Unable to load this tournament's team assignments.");
  }
  if (registrationError) {
    console.error("Could not load tournament registration count:", registrationError.message);
    throw new Error("Unable to load this tournament's registration count.");
  }
  registrations = (assignmentRows ?? []) as TournamentRegistrationAssignment[];
  const registrationRow = (registrationRows ?? []).find(
    (row: { tournament_id: string; team_count: number | string }) =>
      row.tournament_id === tournament.id
  );
  joinedCount = Number(registrationRow?.team_count ?? 0);
  const availableSlots = Math.max(tournament.team_slots - joinedCount, 0);
  const fillRate =
    tournament.team_slots > 0
      ? Math.round((joinedCount / tournament.team_slots) * 100)
      : null;

  const resultRows = await Promise.all(groups.map(async (group) => {
    const { data, error: resultError } = await supabase.rpc(
      "get_tournament_group_results",
      { p_group_id: group.id }
    );
    if (resultError) {
      console.error(`Could not load results for group ${group.group_name}:`, resultError.message);
      throw new Error(`Unable to load results for ${group.group_name}.`);
    }
    return [group.id, (data ?? { matches: [], standings: [] }) as TournamentGroupPublishedResults] as const;
  }));
  publishedResultsByGroup = Object.fromEntries(resultRows);

  if (!isShortFormat) {
    const leagueRows = await Promise.all(
      phases
        .filter((phase) => phase.phase_type === "league")
        .map(async (phase) => {
          const [
            { data: mergeRows, error: mergeError },
            { data: standingsData, error: standingsError },
          ] = await Promise.all([
            supabase.rpc("get_tournament_phase_merge_control", {
              p_phase_id: phase.id,
            }),
            supabase.rpc("get_tournament_phase_standings", {
              p_phase_id: phase.id,
            }),
          ]);
          if (mergeError) {
            console.error("Could not load League merge groups:", mergeError.message);
            throw new Error("Unable to load League merge groups.");
          }
          if (standingsError) {
            console.error("Could not load League standings:", standingsError.message);
            throw new Error("Unable to load League standings.");
          }

          const phaseMerges = (mergeRows ?? []) as TournamentPhaseMergeRecord[];
          const mergeResults = await Promise.all(phaseMerges.map(async (merge) => {
            const { data, error: mergeResultError } = await supabase.rpc(
              "get_tournament_phase_merge_results",
              { p_merge_id: merge.id }
            );
            if (mergeResultError) {
              console.error(`Could not load results for ${merge.merge_name}:`, mergeResultError.message);
              throw new Error(`Unable to load results for ${merge.merge_name}.`);
            }
            return [merge.id, (data ?? { matches: [] }) as TournamentGroupPublishedResults] as const;
          }));

          return {
            phaseId: phase.id,
            merges: phaseMerges,
            mergeResults: Object.fromEntries(mergeResults),
            standings: standingsData as TournamentPhaseStandings,
          };
        })
    );
    mergesByPhase = Object.fromEntries(leagueRows.map(({ phaseId, merges }) => [phaseId, merges]));
    publishedResultsByMerge = Object.assign(
      {},
      ...leagueRows.map(({ mergeResults }) => mergeResults)
    );
    phaseStandingsById = Object.fromEntries(
      leagueRows.map(({ phaseId, standings }) => [phaseId, standings])
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink href="/admin/tournament-lists">Tournament Lists</BackLink>
      <div className="mt-4">
        <AdminPageHeading
          title={tournament.name}
          uppercase
          actions={isShortFormat
            ? undefined
            : (
              <AdminTournamentAddPhaseButton
                tournamentId={tournament.id}
                phases={phases}
                groups={groups}
                teamSlots={tournament.team_slots}
                joinedCount={joinedCount}
              />
            )}
        />
      </div>
      <section
        aria-label="Tournament registration statistics"
        className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        <AdminSummaryCard
          label="Registered Teams"
          value={joinedCount}
          icon="active"
          tone="green"
        />
        <AdminSummaryCard
          label="Total Slots"
          value={tournament.team_slots}
          icon="tournaments"
          tone="blue"
        />
        <AdminSummaryCard
          label="Available Slots"
          value={availableSlots}
          icon="pending"
          tone="amber"
        />
        <AdminSummaryCard
          label="Fill Rate"
          value={fillRate === null ? "—" : `${fillRate}%`}
          icon="requests"
          tone="violet"
        />
      </section>
      <AdminTournamentGroupControl
        tournamentId={tournament.id}
        groups={groups}
        phases={phases}
        shortCategory={isShortFormat}
        registrations={registrations}
        publishedResultsByGroup={publishedResultsByGroup}
        mergesByPhase={mergesByPhase}
        publishedResultsByMerge={publishedResultsByMerge}
        phaseStandingsById={phaseStandingsById}
      />
    </div>
  );
}
