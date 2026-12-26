import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import type { TournamentPhaseMergeRecord } from "@/app/admin/control/actions";
import { BackLink } from "@/components/back-link";
import type {
  TournamentGroupRecord,
  TournamentRegistrationAssignment,
} from "@/components/admin-tournament-group-control";
import AdminTournamentGroupResults, {
  type TournamentGroupPublishedResults,
} from "@/components/admin-tournament-group-results";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Enter Tournament Results | Core Strike Admin",
};

export const instant = false;

type TournamentResultsPageProps = {
  params: Promise<{ id: string; kind: string; resultId: string }>;
};

export default async function TournamentResultsPage({ params }: TournamentResultsPageProps) {
  await connection();
  const { id, kind, resultId } = await params;
  const supabase = await createClient();
  const { data: tournament, error: tournamentError } = await supabase
    .from("tournaments")
    .select("id, name, status")
    .eq("id", id)
    .maybeSingle();

  if (tournamentError) {
    console.error("Could not load tournament for result entry:", tournamentError.message);
    throw new Error("Unable to load this tournament.");
  }
  if (!tournament || tournament.status === "cancelled") notFound();

  let groupId: string | undefined;
  let mergeId: string | undefined;
  let resultName: string;
  let registrations: TournamentRegistrationAssignment[];
  let publishedResults: TournamentGroupPublishedResults;

  if (kind === "groups") {
    const { data: groupRows, error: groupError } = await supabase.rpc(
      "get_tournament_group_control",
      { p_tournament_id: tournament.id }
    );
    if (groupError) {
      console.error("Could not load the result group:", groupError.message);
      throw new Error("Unable to load this result group.");
    }
    const group = ((groupRows ?? []) as TournamentGroupRecord[]).find(
      (row) => row.id === resultId
    );
    if (!group) notFound();

    const [
      { data: assignmentRows, error: assignmentError },
      { data: resultData, error: resultError },
    ] = await Promise.all([
      supabase.rpc("get_tournament_group_assignments", { p_tournament_id: tournament.id }),
      supabase.rpc("get_tournament_group_results", { p_group_id: group.id }),
    ]);
    if (assignmentError) {
      console.error("Could not load team assignments for result entry:", assignmentError.message);
      throw new Error("Unable to load this group's team assignments.");
    }
    if (resultError) {
      console.error("Could not load published group results:", resultError.message);
      throw new Error("Unable to load this group's results.");
    }

    groupId = group.id;
    resultName = group.group_name;
    registrations = ((assignmentRows ?? []) as TournamentRegistrationAssignment[]).filter(
      (registration) => registration.group_id === group.id
    );
    publishedResults = (resultData ?? { matches: [], standings: [] }) as TournamentGroupPublishedResults;
  } else if (kind === "merges") {
    const { data: phaseRows, error: phaseError } = await supabase
      .from("tournament_phases")
      .select("id")
      .eq("tournament_id", tournament.id)
      .eq("phase_type", "league");
    if (phaseError) {
      console.error("Could not load League phases for result entry:", phaseError.message);
      throw new Error("Unable to load this tournament's League phases.");
    }

    const phaseMergeRows = await Promise.all((phaseRows ?? []).map(async (phase) => {
      const { data, error } = await supabase.rpc(
        "get_tournament_phase_merge_control",
        { p_phase_id: phase.id }
      );
      if (error) {
        console.error("Could not load League merge groups for result entry:", error.message);
        throw new Error("Unable to load League merge groups.");
      }
      return (data ?? []) as TournamentPhaseMergeRecord[];
    }));
    const merge = phaseMergeRows.flat().find((row) => row.id === resultId);
    if (!merge) notFound();

    const [
      { data: assignmentRows, error: assignmentError },
      { data: resultData, error: resultError },
    ] = await Promise.all([
      supabase.rpc("get_tournament_group_assignments", { p_tournament_id: tournament.id }),
      supabase.rpc("get_tournament_phase_merge_results", { p_merge_id: merge.id }),
    ]);
    if (assignmentError) {
      console.error("Could not load team assignments for League result entry:", assignmentError.message);
      throw new Error("Unable to load this merge group's team assignments.");
    }
    if (resultError) {
      console.error("Could not load published League merge results:", resultError.message);
      throw new Error("Unable to load this merge group's results.");
    }

    mergeId = merge.id;
    resultName = merge.merge_name;
    registrations = ((assignmentRows ?? []) as TournamentRegistrationAssignment[]).filter(
      (registration) => registration.phase_id === merge.phase_id
        && [merge.group_a_id, merge.group_b_id].includes(registration.group_id ?? "")
    );
    publishedResults = (resultData ?? { matches: [] }) as TournamentGroupPublishedResults;
  } else {
    notFound();
  }

  if (registrations.length !== 12) {
    redirect(`/admin/tournament-lists/control/${tournament.id}`);
  }

  return (
    <main className="mx-auto w-full max-w-[1400px]">
      <BackLink href={`/admin/tournament-lists/control/${tournament.id}`}>
        Back to control room
      </BackLink>
      <AdminTournamentGroupResults
        tournamentId={tournament.id}
        groupId={groupId}
        mergeId={mergeId}
        groupName={resultName}
        registrations={registrations}
        publishedResults={publishedResults}
        standalone
      />
    </main>
  );
}
