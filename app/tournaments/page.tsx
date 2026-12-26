import type { Metadata } from "next";
import { connection } from "next/server";
import TournamentListing from "@/components/tournament-listing";
import {
  isProfileComplete,
  type PlayerProfile,
  type TeamProfile,
} from "@/lib/profile";
import type { Tournament } from "@/lib/tournament-types";
import { createClient } from "@/lib/supabase/server";

function getExpiredTournamentIds(tournaments: Tournament[]) {
  const now = Date.now();
  return tournaments
    .filter((tournament) => new Date(tournament.registrationClosesAt).getTime() <= now)
    .map((tournament) => tournament.id);
}

export const metadata: Metadata = {
  title: "Tournaments | Core Strike Esports",
};

export const instant = false;

export default async function TournamentsPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) {
    console.warn(
      "Could not verify tournament listing session; continuing without service access:",
      authError.message
    );
  }

  let canUseTournamentServices = false;
  let profileReadError = false;
  let profileTeam: TeamProfile | null = null;
  let profilePlayers: PlayerProfile[] = [];
  if (user) {
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("*")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (teamError) {
      console.error("Could not verify tournament service profile:", teamError.message);
      profileReadError = true;
    } else {
      profileTeam = team;
      const { data: players, error: playersError } = team
        ? await supabase.from("players").select("*").eq("team_id", team.id)
        : { data: [], error: null };
      if (playersError) {
        console.error("Could not verify tournament service players:", playersError.message);
        profileReadError = true;
      } else {
        profilePlayers = players ?? [];
        canUseTournamentServices = isProfileComplete(team, profilePlayers);
      }
    }
  }
  const expirationResult = canUseTournamentServices
    ? await supabase.rpc("close_expired_tournament_registrations")
    : { error: null };
  if (expirationResult.error) {
    console.error("Could not close expired tournament registrations:", expirationResult.error.message);
  }
  const loadTournamentList = () =>
    supabase
      .from("tournaments")
      .select(
        "id, category, serial_number, name, entry_fee, prize_money, team_slots, registration_closes_at, banner_file, details, rules, status"
      )
      .neq("status", "draft")
      .neq("status", "cancelled");
  let tournamentResult = await loadTournamentList();
  if (tournamentResult.error?.message.startsWith("TypeError: fetch failed")) {
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
    tournamentResult = await loadTournamentList();
  }
  const { data, error } = tournamentResult;

  if (error) {
    console.error("Could not load tournaments:", error.message);
  }

  let joinedTournamentIds: string[] = [];
  let registrationError: string | undefined;
  let summaryRows: {
    tournament_id: string;
    team_count: number;
    team_names: string[] | null;
  }[] = [];

  if (profileReadError) {
    registrationError =
      "Tournament services are unavailable until your profile can be verified.";
  }

  if (canUseTournamentServices && profileTeam) {
    const [
      { data: registrations, error: registrationsError },
      { data: summary, error: summaryError },
    ] = await Promise.all([
      supabase.from("tournament_registrations").select("tournament_id"),
      supabase.rpc("get_tournament_registration_summary"),
    ]);

    if (registrationsError) {
      console.error("Could not load joined tournament IDs:", registrationsError.message);
    }
    if (summaryError) {
      console.error("Could not load tournament registration summaries:", summaryError.message);
    }

    joinedTournamentIds = (registrations ?? []).map(
      (registration) => registration.tournament_id
    );
    summaryRows = (summary ?? []) as typeof summaryRows;
    registrationError =
      expirationResult.error || registrationsError || summaryError
        ? "Tournament joining is not ready. An administrator must apply supabase/migrations/core/202611180004_core_tournament_registration.sql."
        : undefined;
  } else {
    const { data: summary, error: summaryError } = await supabase.rpc(
      "get_tournament_registration_summary"
    );
    if (summaryError) {
      console.error("Could not load public tournament registration summaries:", summaryError.message);
      registrationError =
        "Joined-team details are temporarily unavailable.";
    }
    summaryRows = (summary ?? []) as typeof summaryRows;
  }

  const tournaments: Tournament[] = (data ?? []).map((row) => ({
    id: row.id,
    category: row.category,
    serialNumber: row.serial_number,
    name: row.name,
    entryFee: Number(row.entry_fee),
    teamSlots: row.team_slots,
    registrationClosesAt: row.registration_closes_at,
    prizeMoney: Number(row.prize_money),
    bannerFile: row.banner_file,
    details: row.details,
    rules: row.rules,
    status: row.status,
  }));
  const registrationSummaries: Record<string, { count: number; teamNames: string[] }> = Object.fromEntries(
    summaryRows.map((row) => [
      row.tournament_id,
      { count: Number(row.team_count), teamNames: row.team_names ?? [] },
    ])
  );
  const expiredTournamentIds = getExpiredTournamentIds(tournaments);

  return (
    <TournamentListing
      tournaments={tournaments}
      serviceAccess={
        canUseTournamentServices
          ? "ready"
          : profileReadError
            ? "unavailable"
            : user
            ? "profile-incomplete"
            : "signed-out"
      }
      joinedTournamentIds={joinedTournamentIds}
      registrationSummaries={registrationSummaries}
      expiredTournamentIds={expiredTournamentIds}
      registrationError={registrationError}
      loadError={
        error
          ? "Public tournament access is not configured. Apply the prerequisite tournament migrations, then run supabase/migrations/core/202611180005_core_public_tournament_list.sql in Supabase SQL Editor."
          : undefined
      }
    />
  );
}
