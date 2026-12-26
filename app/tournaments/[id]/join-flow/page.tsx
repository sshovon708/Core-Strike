import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import TournamentJoinFlow from "@/components/tournament-join-flow";
import { isProfileComplete } from "@/lib/profile";
import type { TournamentTeamSnapshot } from "@/lib/tournament-registration";
import type { Tournament } from "@/lib/tournament-types";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Join Tournament | Core Strike Esports",
};

export const instant = false;

type RegistrationSummary = {
  tournament_id: string;
  team_count: number;
  team_names: string[] | null;
};

function isRegistrationExpired(closesAt: string) {
  return new Date(closesAt).getTime() <= Date.now();
}

function JoinFlowNotice({ message }: { message: string }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div role="alert" className="rounded-3xl border border-white/[0.09] bg-gradient-to-br from-zinc-900/80 via-zinc-950 to-orange-950/15 p-6 text-center sm:p-10">
        <p className="text-sm leading-6 text-foreground/65">{message}</p>
        <BackLink href="/tournaments" className="mt-5">
          Back to tournaments
        </BackLink>
      </div>
    </main>
  );
}

export default async function TournamentJoinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify tournament join page session:", authError.message);
  }
  if (!user) redirect("/sign-in");

  const { data: row, error: tournamentError } = await supabase
    .from("tournaments")
    .select(
      "id, category, serial_number, name, entry_fee, prize_money, team_slots, registration_closes_at, banner_file, details, rules, status"
    )
    .eq("id", id)
    .maybeSingle();

  if (tournamentError) {
    console.error("Could not load tournament for registration:", tournamentError.message);
    return <JoinFlowNotice message="Tournament details could not be loaded. Please try again later." />;
  }
  if (!row || row.status === "draft" || row.status === "cancelled") notFound();

  const { data: team, error: teamError } = await supabase
    .from("teams")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (teamError) {
    console.error("Could not load team profile for tournament registration:", teamError.message);
    return <JoinFlowNotice message="Your team profile could not be verified. Please try again later." />;
  }
  if (!team) redirect("/profile/edit");

  const [
    { data: players, error: playersError },
    { data: wallet, error: walletError },
    { data: summaryRows, error: summaryError },
    { data: registration, error: registrationError },
  ] = await Promise.all([
    supabase.from("players").select("*").eq("team_id", team.id),
    supabase.from("wallets").select("balance").maybeSingle(),
    supabase.rpc("get_tournament_registration_summary"),
    supabase
      .from("tournament_registrations")
      .select("id")
      .eq("tournament_id", id)
      .maybeSingle(),
  ]);

  if (playersError || walletError || summaryError || registrationError) {
    if (playersError) console.error("Could not load tournament registration roster:", playersError.message);
    if (walletError) console.error("Could not load tournament registration wallet:", walletError.message);
    if (summaryError) console.error("Could not load tournament registration summary:", summaryError.message);
    if (registrationError) console.error("Could not check existing tournament registration:", registrationError.message);
    return <JoinFlowNotice message="Tournament registration details are temporarily unavailable. Please try again later." />;
  }

  const roster = players ?? [];
  if (!isProfileComplete(team, roster)) redirect("/profile/edit");
  if (registration) redirect(`/joined-tournaments/${id}`);

  const tournament: Tournament = {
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
  };
  const summary = ((summaryRows ?? []) as RegistrationSummary[]).find(
    (item) => item.tournament_id === id
  );
  const isFull = Number(summary?.team_count ?? 0) >= tournament.teamSlots;
  const registrationClosed =
    tournament.status !== "open" ||
    isRegistrationExpired(tournament.registrationClosesAt) ||
    isFull;

  if (registrationClosed) {
    return <JoinFlowNotice message="Registration for this tournament is no longer available." />;
  }

  const initialSnapshot: TournamentTeamSnapshot = {
    team_name: team.team_name ?? "",
    team_tag: team.team_tag ?? "",
    players: roster
      .slice()
      .sort((left, right) => left.slot - right.slot)
      .map((player) => ({
        slot: player.slot,
        full_name: player.full_name ?? "",
        game_uid: player.game_uid ?? "",
        in_game_name: player.in_game_name ?? "",
        role: player.role ?? "",
        whatsapp_number: player.whatsapp_number ?? "",
        email: player.email ?? "",
      })),
  };

  return (
    <TournamentJoinFlow
      tournament={tournament}
      initialSnapshot={initialSnapshot}
      walletBalance={Number(wallet?.balance ?? 0)}
    />
  );
}
