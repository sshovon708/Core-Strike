"use server";

import { revalidatePath } from "next/cache";
import { isProfileComplete, PLAYER_ROLES } from "@/lib/profile";
import type { TournamentTeamSnapshot } from "@/lib/tournament-registration";
import { createClient } from "@/lib/supabase/server";

export type TournamentJoinState = {
  error?: string;
  registrationId?: string;
};

function readSnapshot(value: unknown): TournamentTeamSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.team_name !== "string" ||
    typeof candidate.team_tag !== "string" ||
    !Array.isArray(candidate.players)
  ) {
    return null;
  }

  const teamName = candidate.team_name.trim();
  const teamTag = candidate.team_tag.trim();
  if (!teamName || teamName.length > 120 || !teamTag || teamTag.length > 30) return null;
  if (candidate.players.length < 4 || candidate.players.length > 5) return null;

  const players: TournamentTeamSnapshot["players"] = [];
  const slots = new Set<number>();
  for (const value of candidate.players) {
    if (!value || typeof value !== "object") return null;
    const player = value as Record<string, unknown>;
    const slot = player.slot;
    if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 1 || slot > 5 || slots.has(slot)) {
      return null;
    }

    const fields = [
      player.full_name,
      player.game_uid,
      player.in_game_name,
      player.role,
      player.whatsapp_number,
      player.email,
    ];
    if (fields.some((field) => typeof field !== "string" || !field.trim())) return null;
    const [fullName, gameUid, inGameName, role, whatsapp, email] = fields as string[];
    if (
      fullName.trim().length > 120 ||
      gameUid.trim().length > 80 ||
      inGameName.trim().length > 80 ||
      whatsapp.trim().length > 40 ||
      email.trim().length > 254 ||
      !PLAYER_ROLES.some((allowedRole) => allowedRole === role.trim()) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return null;
    }

    slots.add(slot);
    players.push({
      slot,
      full_name: fullName.trim(),
      game_uid: gameUid.trim(),
      in_game_name: inGameName.trim(),
      role: role.trim(),
      whatsapp_number: whatsapp.trim(),
      email: email.trim(),
    });
  }

  if ([1, 2, 3, 4].some((slot) => !slots.has(slot))) return null;
  return { team_name: teamName, team_tag: teamTag, players };
}

export async function joinTournamentAction(
  _previousState: TournamentJoinState,
  formData: FormData
): Promise<TournamentJoinState> {
  const tournamentId = formData.get("tournamentId");
  const snapshotValue = formData.get("teamSnapshot");
  const expectedEntryFeeText = formData.get("expectedEntryFee");
  const expectedRules = formData.get("expectedRules");
  const rulesAgreed = formData.get("rulesAgreed") === "true";
  const termsAgreed = formData.get("termsAgreed") === "true";
  const idempotencyKey = formData.get("idempotencyKey");

  if (typeof tournamentId !== "string" || !/^[0-9a-f-]{36}$/i.test(tournamentId)) {
    return { error: "This tournament could not be identified. Please refresh and try again." };
  }
  if (typeof idempotencyKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return { error: "Refresh this form and try again." };
  }
  if (typeof snapshotValue !== "string") {
    return { error: "Review your tournament team information and try again." };
  }
  const expectedEntryFee = typeof expectedEntryFeeText === "string" ? Number(expectedEntryFeeText) : Number.NaN;
  if (!Number.isFinite(expectedEntryFee) || expectedEntryFee < 0 || typeof expectedRules !== "string") {
    return { error: "The tournament payment or rules could not be verified. Please refresh and try again." };
  }

  let parsedSnapshot: unknown;
  try {
    parsedSnapshot = JSON.parse(snapshotValue);
  } catch {
    return { error: "Tournament team information is invalid. Please review it and try again." };
  }
  const snapshot = readSnapshot(parsedSnapshot);
  if (!snapshot) {
    return { error: "Complete all required team and player fields before joining." };
  }
  if (!rulesAgreed || !termsAgreed) {
    return { error: "Agree to the tournament rules and Terms & Conditions to continue." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) console.error("Could not verify the tournament join session:", authError.message);
    return { error: "Sign in and complete your team profile before joining." };
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify tournament service access:", accountAccessError.message);
    return { error: "Unable to verify platform access. Please try again later." };
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return { error: "This account cannot use platform services right now." };
  }

  const { data: team, error: teamError } = await supabase
    .from("teams")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (teamError) {
    console.error("Could not verify the team profile for tournament registration:", teamError.message);
    return { error: "Unable to verify your team profile. Please try again." };
  }
  const { data: players, error: playersError } = team
    ? await supabase.from("players").select("*").eq("team_id", team.id)
    : { data: [], error: null };
  if (playersError) {
    console.error("Could not verify the player roster for tournament registration:", playersError.message);
    return { error: "Unable to verify your player roster. Please try again." };
  }
  if (!isProfileComplete(team, players ?? [])) {
    return { error: "Complete your team profile before joining a tournament." };
  }

  const { data: registrationId, error: joinError } = await supabase.rpc("join_tournament_idempotent", {
    p_tournament_id: tournamentId,
    p_team_snapshot: snapshot,
    p_expected_entry_fee: expectedEntryFee,
    p_expected_rules: expectedRules,
    p_rules_agreed: rulesAgreed,
    p_terms_agreed: termsAgreed,
    p_idempotency_key: idempotencyKey,
  });
  if (joinError) {
    console.error("Could not complete tournament registration:", joinError.message);
    const failureCode = joinError.message.toLowerCase().includes("insufficient")
      ? "insufficient_funds"
      : joinError.message.toLowerCase().includes("already")
        ? "duplicate"
        : joinError.message.toLowerCase().includes("changed") || joinError.message.toLowerCase().includes("closed")
          ? "state_conflict"
          : "processing_error";
    const { error: auditError } = await supabase.rpc("record_wallet_failed_attempt", {
      p_operation: "tournament",
      p_failure_code: failureCode,
    });
    if (auditError) console.error("Could not record the tournament payment failure:", auditError.message);
    if (joinError.message.includes("Insufficient wallet balance")) {
      return { error: "Your wallet balance is not enough to pay this tournament's entry fee." };
    }
    if (joinError.message.includes("changed")) {
      return { error: `${joinError.message} Refresh the page to review the latest details.` };
    }
    if (joinError.message.includes("already joined")) {
      return { error: "Your team has already joined this tournament." };
    }
    if (joinError.message.includes("slots") || joinError.message.includes("closed")) {
      return { error: joinError.message };
    }
    if (joinError.code === "PGRST202" || joinError.code === "42883") {
      return { error: "Tournament registration is not configured yet. Ask an administrator to apply the registration SQL migration." };
    }
    return { error: "Registration could not be completed. Please try again or contact an administrator." };
  }

  revalidatePath("/tournaments");
  revalidatePath("/joined-tournaments");
  revalidatePath("/wallet");
  revalidatePath("/admin");
  return { registrationId };
}
