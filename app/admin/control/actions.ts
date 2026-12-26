"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type TournamentPhaseType = "qualify" | "knockout" | "league" | "grand_final";
export type TournamentPhaseActionResult = { error?: string };

export type TournamentGroupMatchInput = {
  match_number: number;
  teams: {
    registration_id: string;
    position: number;
    player_1_kills: number;
    player_2_kills: number;
    player_3_kills: number;
    player_4_kills: number;
  }[];
};

export type TournamentPhaseMergeRecord = {
  id: string;
  phase_id: string;
  merge_name: string;
  merge_order: number;
  group_a_id: string;
  group_a_name: string;
  group_b_id: string;
  group_b_name: string;
  scheduled_at: string | null;
  room_id: string | null;
  room_password: string | null;
  team_names: string[];
};

export async function publishTournamentGroupResultsAction(
  tournamentId: string,
  groupId: string,
  matches: TournamentGroupMatchInput[]
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(groupId)) {
    return { error: "A valid tournament and group are required." };
  }
  if (!Array.isArray(matches) || matches.length < 1 || matches.length > 50) {
    return { error: "Add at least one match and no more than 50 matches." };
  }
  for (const [index, match] of matches.entries()) {
    if (
      !match
      || !Array.isArray(match.teams)
      || match.match_number !== index + 1
      || match.teams.length !== 12
    ) {
      return { error: `Match ${index + 1} must contain exactly 12 teams.` };
    }
    const registrationIds = new Set<string>();
    const positions = new Set<number>();
    for (const team of match.teams) {
      if (!team || !isUuid(team.registration_id)) {
        return { error: `Choose a valid team in match ${index + 1}.` };
      }
      if (registrationIds.has(team.registration_id)) {
        return { error: `A team appears more than once in match ${index + 1}.` };
      }
      if (!Number.isInteger(team.position) || team.position < 1 || team.position > 12) {
        return { error: `Select a position from 1 to 12 in match ${index + 1}.` };
      }
      if (positions.has(team.position)) {
        return { error: `Each team must have a different position in match ${index + 1}.` };
      }
      const kills = [
        team.player_1_kills,
        team.player_2_kills,
        team.player_3_kills,
        team.player_4_kills,
      ];
      if (kills.some((count) => !Number.isInteger(count) || count < 0 || count > 9999)) {
        return { error: `Player kills must be whole numbers from 0 to 9,999 in match ${index + 1}.` };
      }
      registrationIds.add(team.registration_id);
      positions.add(team.position);
    }
    if (positions.size !== 12) {
      return { error: `Use each position from 1 to 12 once in match ${index + 1}.` };
    }
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("publish_tournament_group_results", {
    p_group_id: groupId,
    p_matches: matches,
  });
  if (error) {
    console.error("Could not publish tournament group results:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Tournament results are not configured. Apply supabase/migrations/admin/202611220002_admin_tournament_group_results.sql."
        : error.message,
    };
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function publishTournamentMergeResultsAction(
  tournamentId: string,
  mergeId: string,
  matches: TournamentGroupMatchInput[]
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(mergeId)) {
    return { error: "A valid tournament and league merge group are required." };
  }
  const validationError = validateTournamentMatches(matches);
  if (validationError) return { error: validationError };

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("publish_tournament_merge_results", {
    p_merge_id: mergeId,
    p_matches: matches,
  });
  if (error) {
    console.error("Could not publish league merge results:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase progression and League results are not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

function validateTournamentMatches(matches: TournamentGroupMatchInput[]) {
  if (!Array.isArray(matches) || matches.length < 1 || matches.length > 50) {
    return "Add at least one match and no more than 50 matches.";
  }
  for (const [index, match] of matches.entries()) {
    if (
      !match
      || !Array.isArray(match.teams)
      || match.match_number !== index + 1
      || match.teams.length !== 12
    ) {
      return `Match ${index + 1} must contain exactly 12 teams.`;
    }
    const registrationIds = new Set<string>();
    const positions = new Set<number>();
    for (const team of match.teams) {
      if (!team || !isUuid(team.registration_id)) {
        return `Choose a valid team in match ${index + 1}.`;
      }
      if (registrationIds.has(team.registration_id)) {
        return `A team appears more than once in match ${index + 1}.`;
      }
      if (!Number.isInteger(team.position) || team.position < 1 || team.position > 12) {
        return `Select a position from 1 to 12 in match ${index + 1}.`;
      }
      if (positions.has(team.position)) {
        return `Each team must have a different position in match ${index + 1}.`;
      }
      const kills = [
        team.player_1_kills,
        team.player_2_kills,
        team.player_3_kills,
        team.player_4_kills,
      ];
      if (kills.some((count) => !Number.isInteger(count) || count < 0 || count > 9999)) {
        return `Player kills must be whole numbers from 0 to 9,999 in match ${index + 1}.`;
      }
      registrationIds.add(team.registration_id);
      positions.add(team.position);
    }
    if (positions.size !== 12) {
      return `Use each position from 1 to 12 once in match ${index + 1}.`;
    }
  }
  return "";
}

export async function createTournamentGroupAction(
  tournamentId: string,
  phaseId: string,
  groupName: string,
  capacity: number,
  advancingSlots: number
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(phaseId)) {
    return { error: "A valid tournament and phase are required." };
  }
  const cleanName = groupName.trim();
  if (!cleanName || cleanName.length > 80) {
    return { error: "Group name must be between 1 and 80 characters." };
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
    return { error: "Group capacity must be between 1 and 10,000 teams." };
  }
  if (!Number.isInteger(advancingSlots) || advancingSlots < 0 || advancingSlots > capacity) {
    return { error: "The number advancing must be between zero and group capacity." };
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("create_tournament_group", {
    p_tournament_id: tournamentId,
    p_phase_id: phaseId,
    p_group_name: cleanName,
    p_capacity: capacity,
    p_advancing_slots: advancingSlots,
  });
  if (error) {
    console.error("Could not create tournament group:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase-specific groups are not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function createTournamentPhaseSetupAction(
  tournamentId: string,
  phaseType: TournamentPhaseType,
  advancingSlots: number
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId)) return { error: "A valid tournament is required." };
  if (!["qualify", "knockout", "league", "grand_final"].includes(phaseType)) {
    return { error: "Choose a valid phase type." };
  }
  if (!Number.isInteger(advancingSlots) || advancingSlots < 0) {
    return { error: "Choose a valid number of teams to advance." };
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { data: tournament, error: tournamentError } = await manager.supabase
    .from("tournaments")
    .select("category, status, team_slots")
    .eq("id", tournamentId)
    .maybeSingle();
  if (tournamentError) {
    console.error("Could not load tournament for phase setup:", tournamentError.message);
    return { error: "Could not load this tournament's setup." };
  }
  if (!tournament || tournament.status === "cancelled") {
    return { error: "This tournament is unavailable." };
  }
  if (["Blast", "Scrim"].includes(tournament.category)) {
    return { error: "Scrim and Blast do not use standard tournament phases." };
  }

  const { data: phaseRows, error: phaseError } = await manager.supabase
    .from("tournament_phases")
    .select("id, phase_type, phase_order, advancing_slots")
    .eq("tournament_id", tournamentId)
    .order("phase_order", { ascending: true });
  if (phaseError) {
    console.error("Could not load phases for phase setup:", phaseError.message);
    return { error: "Could not load this tournament's phases." };
  }

  const { data: groupRows, error: groupError } = await manager.supabase.rpc(
    "get_tournament_group_control",
    { p_tournament_id: tournamentId }
  );
  if (groupError) {
    console.error("Could not load groups for phase setup:", groupError.message);
    return {
      error: groupError.code === "PGRST202"
        ? "Phase groups are not configured. Apply the phase progression migration first."
        : groupError.message,
    };
  }

  const phases = (phaseRows ?? []) as {
    id: string;
    phase_type: TournamentPhaseType;
    phase_order: number;
    advancing_slots: number;
  }[];
  const groups = (groupRows ?? []) as {
    id: string;
    phase_id: string | null;
    group_order: number;
    advancing_slots: number;
  }[];
  const regularPhases = phases.filter((phase) => phase.phase_type !== "grand_final");
  const previousPhase = regularPhases.at(-1);
  const phaseOrder = { qualify: 1, knockout: 2, league: 3 } as const;

  if (phaseType === "grand_final") {
    if (!previousPhase) return { error: "Add and configure a Qualify phase before the Final." };
  } else {
    if (!regularPhases.some((phase) => phase.phase_type === "qualify") && phaseType !== "qualify") {
      return { error: "The Qualify phase must be added first." };
    }
    if (
      previousPhase
      && phaseOrder[phaseType] < phaseOrder[previousPhase.phase_type as keyof typeof phaseOrder]
    ) {
      return { error: "Add phases in Qualify, Knockout, then League order." };
    }
    if (phaseType === "league" && regularPhases.some((phase) => phase.phase_type === "league")) {
      return { error: "Only one League Stage can be configured." };
    }
  }

  let entrantCount = tournament.team_slots;
  if (previousPhase) {
    if (previousPhase.phase_type === "league") {
      entrantCount = previousPhase.advancing_slots;
    } else {
      const previousGroups = groups.filter((group) => group.phase_id === previousPhase.id);
      if (!previousGroups.length) {
        return { error: "Configure groups for the previous phase before adding another phase." };
      }
      entrantCount = previousGroups.reduce((total, group) => total + group.advancing_slots, 0);
    }
  }

  const existingFinal = phaseType === "grand_final"
    ? phases.find((phase) => phase.phase_type === "grand_final")
    : undefined;
  if (phaseType === "grand_final" && !existingFinal) {
    return { error: "The required Final phase is missing." };
  }
  if (phaseType === "grand_final" && advancingSlots !== 0) {
    return { error: "Teams do not advance from the Final phase." };
  }

  const groupCapacity = phaseType === "league" ? 6 : 12;
  let groupCount = 0;
  if (phaseType === "league") {
    if (entrantCount !== 18) {
      return { error: "League Stage requires exactly 18 qualified teams for three groups of six." };
    }
    groupCount = 3;
  } else if (phaseType !== "grand_final") {
    if (entrantCount < 1 || entrantCount % groupCapacity !== 0) {
      return {
        error: `This phase needs a team count divisible by 12. Update the previous phase's advancing settings first.`,
      };
    }
    groupCount = entrantCount / groupCapacity;
    if (groupCount > 1000) {
      return { error: "This phase cannot contain more than 1,000 groups." };
    }
  }

  if (phaseType === "league" && (advancingSlots < 1 || advancingSlots > 12)) {
    return { error: "League Stage can advance between 1 and 12 teams to Grand Final." };
  }
  if (
    phaseType !== "league"
    && phaseType !== "grand_final"
    && (advancingSlots < 1 || advancingSlots > groupCapacity)
  ) {
    return { error: `Choose between 1 and ${groupCapacity} teams to advance from each group.` };
  }

  let phaseId = existingFinal?.id;
  let createdPhase = false;
  if (!phaseId) {
    const { data: newPhaseRows, error: createPhaseError } = await manager.supabase.rpc(
      "add_tournament_phase",
      { p_tournament_id: tournamentId, p_phase_type: phaseType }
    );
    if (createPhaseError) {
      console.error("Could not create tournament phase:", createPhaseError.message);
      return { error: createPhaseError.message };
    }
    phaseId = (newPhaseRows as { id: string }[] | null)?.[0]?.id;
    if (!phaseId) return { error: "The phase could not be created." };
    createdPhase = true;
  }

  const rollbackCreatedPhase = async () => {
    const { error: rollbackError } = await manager.supabase.rpc("delete_tournament_phase", {
      p_phase_id: phaseId,
    });
    if (rollbackError) {
      console.error("Could not roll back incomplete tournament phase setup:", rollbackError.message);
      return ` The phase could not be rolled back: ${rollbackError.message}`;
    }
    return "";
  };

  for (let index = 0; index < groupCount; index += 1) {
    const groupOrder = index + 1;
    const groupName = phaseType === "league"
      ? `Group ${String.fromCharCode(65 + index)}`
      : `Group ${groupOrder}`;
    const { error: createGroupError } = await manager.supabase.rpc("create_tournament_group", {
      p_tournament_id: tournamentId,
      p_phase_id: phaseId,
      p_group_name: groupName,
      p_capacity: groupCapacity,
      p_advancing_slots: phaseType === "league"
        ? 0
        : advancingSlots,
    });
    if (createGroupError) {
      console.error(`Could not create group ${groupOrder} for tournament phase:`, createGroupError.message);
      const rollbackMessage = createdPhase
        ? await rollbackCreatedPhase()
        : " Some groups may already have been created; refresh the page to continue setup.";
      return { error: `Could not create Group ${groupOrder}: ${createGroupError.message}${rollbackMessage}` };
    }
  }

  if (phaseType === "league") {
    const { error: advancementError } = await manager.supabase.rpc(
      "set_tournament_phase_advancing_slots",
      {
        p_tournament_id: tournamentId,
        p_phase_id: phaseId,
        p_advancing_slots: advancingSlots,
      }
    );
    if (advancementError) {
      console.error("Could not save League advancement settings:", advancementError.message);
      const rollbackMessage = createdPhase
        ? await rollbackCreatedPhase()
        : "";
      return { error: `Could not save League advancement settings: ${advancementError.message}${rollbackMessage}` };
    }
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function updateTournamentGroupAction(
  tournamentId: string,
  groupId: string,
  groupName: string,
  scheduledAt: string,
  roomId: string,
  roomPassword: string,
  advancingSlots: number
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(groupId)) {
    return { error: "A valid tournament and group are required." };
  }
  const cleanName = groupName.trim();
  const cleanRoomId = roomId.trim();
  const cleanRoomPassword = roomPassword.trim();
  if (!cleanName || cleanName.length > 80) {
    return { error: "Group name must be between 1 and 80 characters." };
  }
  if (cleanRoomId.length > 120 || cleanRoomPassword.length > 120) {
    return { error: "Room ID and password must each be no more than 120 characters." };
  }
  if (Boolean(cleanRoomId) !== Boolean(cleanRoomPassword)) {
    return { error: "Enter both the room ID and password, or clear both fields." };
  }
  if (!Number.isInteger(advancingSlots) || advancingSlots < 0 || advancingSlots > 10000) {
    return { error: "Enter a valid number of teams to advance." };
  }

  let scheduledAtIso: string | null = null;
  if (scheduledAt) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(scheduledAt);
    if (!match) return { error: "Choose a valid match date and time." };
    const [, yearText, monthText, dayText, hourText, minuteText] = match;
    const date = new Date(Date.UTC(
      Number(yearText),
      Number(monthText) - 1,
      Number(dayText),
      Number(hourText),
      Number(minuteText)
    ));
    if (
      date.getUTCFullYear() !== Number(yearText)
      || date.getUTCMonth() !== Number(monthText) - 1
      || date.getUTCDate() !== Number(dayText)
      || Number(hourText) > 23
      || Number(minuteText) > 59
    ) {
      return { error: "Choose a valid match date and time." };
    }
    scheduledAtIso = new Date(date.getTime() - 6 * 60 * 60 * 1000).toISOString();
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("update_tournament_group", {
    p_tournament_id: tournamentId,
    p_group_id: groupId,
    p_group_name: cleanName,
    p_scheduled_at: scheduledAtIso,
    p_room_id: cleanRoomId,
    p_room_password: cleanRoomPassword,
    p_advancing_slots: advancingSlots,
  });
  if (error) {
    console.error("Could not save tournament group setup:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase group management is not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function updateTournamentGrandFinalSetupAction(
  tournamentId: string,
  phaseId: string,
  scheduledAt: string,
  roomId: string,
  roomPassword: string
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(phaseId)) {
    return { error: "A valid tournament and Grand Final phase are required." };
  }
  const cleanRoomId = roomId.trim();
  const cleanRoomPassword = roomPassword.trim();
  if (cleanRoomId.length > 120 || cleanRoomPassword.length > 120) {
    return { error: "Room ID and password must each be no more than 120 characters." };
  }
  if (Boolean(cleanRoomId) !== Boolean(cleanRoomPassword)) {
    return { error: "Enter both the room ID and password, or clear both fields." };
  }

  let scheduledAtIso: string | null = null;
  if (scheduledAt) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(scheduledAt);
    if (!match) return { error: "Choose a valid match date and time." };
    const [, yearText, monthText, dayText, hourText, minuteText] = match;
    const date = new Date(Date.UTC(
      Number(yearText),
      Number(monthText) - 1,
      Number(dayText),
      Number(hourText),
      Number(minuteText)
    ));
    if (
      date.getUTCFullYear() !== Number(yearText)
      || date.getUTCMonth() !== Number(monthText) - 1
      || date.getUTCDate() !== Number(dayText)
      || Number(hourText) > 23
      || Number(minuteText) > 59
    ) {
      return { error: "Choose a valid match date and time." };
    }
    scheduledAtIso = new Date(date.getTime() - 6 * 60 * 60 * 1000).toISOString();
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("update_tournament_grand_final_setup", {
    p_tournament_id: tournamentId,
    p_phase_id: phaseId,
    p_scheduled_at: scheduledAtIso,
    p_room_id: cleanRoomId,
    p_room_password: cleanRoomPassword,
  });
  if (error) {
    console.error("Could not save Grand Final setup:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Grand Final room setup is not configured. Apply the Grand Final phase-fields migration."
        : error.message,
    };
  }

  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function createTournamentPhaseMergeAction(
  tournamentId: string,
  phaseId: string,
  groupAId: string,
  groupBId: string,
  mergeName: string
): Promise<TournamentPhaseActionResult> {
  if (![tournamentId, phaseId, groupAId, groupBId].every(isUuid)) {
    return { error: "Choose a valid tournament, phase and two groups." };
  }
  const cleanName = mergeName.trim();
  if (!cleanName || cleanName.length > 80) {
    return { error: "Merge group name must be between 1 and 80 characters." };
  }
  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("create_tournament_phase_merge", {
    p_phase_id: phaseId,
    p_group_a_id: groupAId,
    p_group_b_id: groupBId,
    p_merge_name: cleanName,
  });
  if (error) {
    console.error("Could not create League merge group:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "League merge groups are not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }
  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function updateTournamentPhaseMergeAction(
  tournamentId: string,
  mergeId: string,
  mergeName: string,
  scheduledAt: string,
  roomId: string,
  roomPassword: string
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(mergeId)) {
    return { error: "A valid tournament and League merge group are required." };
  }
  const cleanName = mergeName.trim();
  const cleanRoomId = roomId.trim();
  const cleanRoomPassword = roomPassword.trim();
  if (!cleanName || cleanName.length > 80) {
    return { error: "Merge group name must be between 1 and 80 characters." };
  }
  if (cleanRoomId.length > 120 || cleanRoomPassword.length > 120) {
    return { error: "Room ID and password must each be no more than 120 characters." };
  }
  if (Boolean(cleanRoomId) !== Boolean(cleanRoomPassword)) {
    return { error: "Enter both the room ID and password, or clear both fields." };
  }

  let scheduledAtIso: string | null = null;
  if (scheduledAt) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(scheduledAt);
    if (!match) return { error: "Choose a valid match date and time." };
    const [, yearText, monthText, dayText, hourText, minuteText] = match;
    const date = new Date(Date.UTC(
      Number(yearText),
      Number(monthText) - 1,
      Number(dayText),
      Number(hourText),
      Number(minuteText)
    ));
    if (
      date.getUTCFullYear() !== Number(yearText)
      || date.getUTCMonth() !== Number(monthText) - 1
      || date.getUTCDate() !== Number(dayText)
      || Number(hourText) > 23
      || Number(minuteText) > 59
    ) {
      return { error: "Choose a valid match date and time." };
    }
    scheduledAtIso = new Date(date.getTime() - 6 * 60 * 60 * 1000).toISOString();
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };
  const { error } = await manager.supabase.rpc("update_tournament_phase_merge", {
    p_tournament_id: tournamentId,
    p_merge_id: mergeId,
    p_merge_name: cleanName,
    p_scheduled_at: scheduledAtIso,
    p_room_id: cleanRoomId,
    p_room_password: cleanRoomPassword,
  });
  if (error) {
    console.error("Could not save League merge setup:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "League merge groups are not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }
  revalidateTournamentControlPaths(tournamentId);
  return {};
}

export async function setTournamentPhaseAdvancingSlotsAction(
  tournamentId: string,
  phaseId: string,
  advancingSlots: number
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(phaseId)) {
    return { error: "A valid tournament and phase are required." };
  }
  if (!Number.isInteger(advancingSlots) || advancingSlots < 0 || advancingSlots > 12) {
    return { error: "League Stage can advance no more than 12 teams to Grand Final." };
  }
  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };
  const { error } = await manager.supabase.rpc("set_tournament_phase_advancing_slots", {
    p_tournament_id: tournamentId,
    p_phase_id: phaseId,
    p_advancing_slots: advancingSlots,
  });
  if (error) {
    console.error("Could not save League advancement settings:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase progression is not configured. Apply supabase/migrations/admin/202611220003_admin_phase_group_progression.sql."
        : error.message,
    };
  }
  revalidateTournamentControlPaths(tournamentId);
  return {};
}

function revalidateTournamentControlPaths(tournamentId: string) {
  revalidatePath(`/admin/tournament-lists/control/${tournamentId}`);
  revalidatePath("/admin/tournament-lists");
  revalidatePath("/admin/tournaments");
  revalidatePath(`/joined-tournaments/${tournamentId}`);
  revalidatePath("/joined-tournaments");
}

async function getPhaseManager() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify tournament phase manager:", authError.message);
    return { error: "Your session could not be verified. Please sign in again." } as const;
  }
  if (!user) {
    return { error: "Sign in with a Founder, Admin or Moderator account." } as const;
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify tournament phase permissions:", roleError.message);
    return { error: "Could not verify your tournament management role." } as const;
  }
  if (!role || !["founder", "admin", "moderator"].includes(role.role)) {
    return { error: "Only a Founder, Admin or Moderator can manage tournament phases." } as const;
  }

  return { supabase } as const;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function addTournamentPhaseAction(
  tournamentId: string,
  phaseType: TournamentPhaseType
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId)) return { error: "A valid tournament is required." };
  if (!["qualify", "knockout", "league", "grand_final"].includes(phaseType)) {
    return { error: "Choose a valid phase type." };
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("add_tournament_phase", {
    p_tournament_id: tournamentId,
    p_phase_type: phaseType,
  });
  if (error) {
    console.error("Could not add tournament phase:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase management is not configured. Apply supabase/migrations/admin/202611180012_admin_tournament_phase_structure.sql."
        : error.message,
    };
  }

  revalidatePath(`/admin/tournament-lists/control/${tournamentId}`);
  return {};
}

export async function deleteTournamentPhaseAction(
  tournamentId: string,
  phaseId: string
): Promise<TournamentPhaseActionResult> {
  if (!isUuid(tournamentId) || !isUuid(phaseId)) {
    return { error: "A valid tournament and phase are required." };
  }

  const manager = await getPhaseManager();
  if ("error" in manager) return { error: manager.error };

  const { error } = await manager.supabase.rpc("delete_tournament_phase", {
    p_phase_id: phaseId,
  });
  if (error) {
    console.error("Could not remove tournament phase:", error.message);
    return {
      error: error.code === "PGRST202"
        ? "Phase management is not configured. Apply supabase/migrations/admin/202611180012_admin_tournament_phase_structure.sql."
        : error.message,
    };
  }

  revalidatePath(`/admin/tournament-lists/control/${tournamentId}`);
  return {};
}
