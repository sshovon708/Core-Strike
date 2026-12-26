"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  TOURNAMENT_BANNERS,
  TOURNAMENT_CATEGORIES,
  type TournamentStatus,
} from "@/lib/tournament-constants";

export type TournamentFormState = {
  error?: string;
  success?: string;
};

type TournamentInput = {
  category: string;
  bannerFile: string;
  name: string;
  entryFee: number;
  prizeMoney: number;
  teamSlots: number;
  registrationClosesAt: Date;
  details: string;
  rules: string;
  status: TournamentStatus;
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseAmount(value: string) {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function parseBangladeshDateTime(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const localDate = new Date(Date.UTC(year, month - 1, day, hour, minute));

  if (
    localDate.getUTCFullYear() !== year ||
    localDate.getUTCMonth() !== month - 1 ||
    localDate.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }

  return new Date(localDate.getTime() - 6 * 60 * 60 * 1000);
}

function readTournamentInput(formData: FormData):
  | { input: TournamentInput }
  | { error: string } {
  const category = readText(formData, "category");
  const bannerFile = readText(formData, "bannerFile");
  const name = readText(formData, "name");
  const entryFee = parseAmount(readText(formData, "entryFee"));
  const prizeMoney = parseAmount(readText(formData, "prizeMoney"));
  const teamSlotsValue = readText(formData, "teamSlots");
  const teamSlots = /^\d{1,5}$/.test(teamSlotsValue)
    ? Number(teamSlotsValue)
    : Number.NaN;
  const registrationClosesAt = parseBangladeshDateTime(
    readText(formData, "registrationCloseDateTime")
  );
  const details = readText(formData, "details");
  const rules = readText(formData, "rules");
  const status = readText(formData, "status") as TournamentStatus;

  if (!TOURNAMENT_CATEGORIES.some((item) => item === category)) {
    return { error: "Choose a valid tournament category." };
  }
  if (!TOURNAMENT_BANNERS.some((item) => item.file === bannerFile)) {
    return { error: "Choose a valid tournament banner." };
  }
  if (!name || name.length > 120) {
    return { error: "Tournament name must be between 1 and 120 characters." };
  }
  if (entryFee === null || prizeMoney === null) {
    return { error: "Entry fee and prize money must be valid ৳ amounts with up to 2 decimals." };
  }
  if (!Number.isSafeInteger(teamSlots) || teamSlots < 1 || teamSlots > 10000) {
    return { error: "Team slots must be a whole number between 1 and 10,000." };
  }
  if (!registrationClosesAt || registrationClosesAt.getTime() <= Date.now()) {
    return { error: "Choose a valid registration deadline in the future (Bangladesh time)." };
  }
  if (!details || details.length > 10000) {
    return { error: "Tournament details are required and must be at most 10,000 characters." };
  }
  if (!rules || rules.length > 10000) {
    return { error: "Tournament rules are required and must be at most 10,000 characters." };
  }
  if (status !== "draft" && status !== "open") {
    return { error: "Choose Draft or Open as the initial tournament status." };
  }

  return {
    input: {
      category,
      bannerFile,
      name,
      entryFee,
      prizeMoney,
      teamSlots,
      registrationClosesAt,
      details,
      rules,
      status,
    },
  };
}

async function getTournamentManager() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify tournament manager:", authError.message);
    return { error: "Your session could not be verified. Please sign in again." } as const;
  }
  if (!user) {
    return { error: "Please sign in with an Admin, Founder or Moderator account." } as const;
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify tournament manager role:", roleError.message);
    return { error: "Could not verify your Admin/Moderator role. Apply the latest tournament SQL migration." } as const;
  }
  if (!role || !["founder", "admin", "moderator"].includes(role.role)) {
    return { error: "Only an Admin, Founder or Moderator can manage tournaments." } as const;
  }

  return { supabase, user, role: role.role } as const;
}

function reportSaveError(message: string, code?: string): TournamentFormState {
  console.error("Could not save tournament:", message);
  if (code === "PGRST202") {
    return {
      error: "A tournament database function is missing or not loaded. Apply the required tournament migrations and supabase/tournament-management-final-update.sql, then reload the database API schema.",
    };
  }
  if (code === "42501") {
    return { error: "The database rejected this action. Apply the latest tournament SQL updates and check your role." };
  }
  if (code === "42P10") {
    return {
      error: "Tournament room-group setup needs a database update. Apply supabase/tournament-management-final-update.sql, then try again.",
    };
  }
  if (code === "23505") {
    return { error: "A serial conflict occurred. Please submit again; the category serial is assigned automatically." };
  }
  if (message.includes("Cancelled tournaments cannot be edited")) {
    return { error: "Cancelled tournaments cannot be edited." };
  }
  return {
    error: `Tournament could not be saved${code ? ` (${code})` : ""}: ${message}`,
  };
}

export async function saveTournamentAction(
  _previousState: TournamentFormState,
  formData: FormData
): Promise<TournamentFormState> {
  const manager = await getTournamentManager();
  if ("error" in manager) return { error: manager.error };

  const parsed = readTournamentInput(formData);
  if ("error" in parsed) return { error: parsed.error };

  const tournamentId = readText(formData, "tournamentId");
  const { input } = parsed;
  if (tournamentId) {
    const { data: serialNumber, error } = await manager.supabase.rpc("update_tournament", {
      p_id: tournamentId,
      p_category: input.category,
      p_banner_file: input.bannerFile,
      p_name: input.name,
      p_entry_fee: input.entryFee,
      p_prize_money: input.prizeMoney,
      p_team_slots: input.teamSlots,
      p_registration_closes_at: input.registrationClosesAt.toISOString(),
      p_details: input.details,
      p_rules: input.rules,
      p_status: input.status,
    });

    if (error) return reportSaveError(error.message, error.code);
    revalidateTournamentPaths(tournamentId);
    if (input.status === "open" && serialNumber == null) {
      return {
        error: "Tournament was updated without a category serial. Apply supabase/tournament-management-final-update.sql and try again.",
      };
    }
    return {
      success: serialNumber != null
        ? `Tournament updated successfully. Its category serial is #${serialNumber}.`
        : "Draft updated. A category serial will be assigned when it is opened.",
    };
  }

  const { data, error } = await manager.supabase.rpc("create_tournament", {
    p_category: input.category,
    p_banner_file: input.bannerFile,
    p_name: input.name,
    p_entry_fee: input.entryFee,
    p_prize_money: input.prizeMoney,
    p_team_slots: input.teamSlots,
    p_registration_closes_at: input.registrationClosesAt.toISOString(),
    p_details: input.details,
    p_rules: input.rules,
    p_status: input.status,
  });

  if (error) return reportSaveError(error.message, error.code);
  revalidateTournamentPaths();
  const createdTournament = Array.isArray(data) ? data[0] : null;
  if (!createdTournament) {
    return { error: "Tournament was saved without a result. Refresh the list before trying again." };
  }
  if (input.status === "open" && createdTournament.serial_number == null) {
    return {
      error: "Tournament was created without a category serial. Apply supabase/tournament-management-final-update.sql and check the tournament list.",
    };
  }
  redirect("/admin/tournament-lists");
}

export type TournamentManagementResult = { error?: string };

export async function manageTournamentAction(
  action: "publish" | "cancel" | "delete-draft" | "archive-cancelled",
  tournamentId: string
): Promise<TournamentManagementResult> {
  const manager = await getTournamentManager();
  if ("error" in manager) return { error: manager.error };
  if (!tournamentId) return { error: "A tournament ID is required." };
  const adminOnlyAction = action === "cancel" || action === "archive-cancelled";
  if (
    action === "delete-draft" &&
    manager.role !== "admin" &&
    manager.role !== "founder"
  ) {
    return {
      error: "Only an Admin or Founder can delete a draft tournament.",
    };
  }
  if (
    adminOnlyAction &&
    manager.role !== "admin" &&
    manager.role !== "founder"
  ) {
    return {
      error: action === "cancel"
        ? "Only an Admin or Founder can cancel a tournament."
        : "Only an Admin or Founder can delete a cancelled tournament.",
    };
  }

  const rpcName = {
    publish: "publish_draft_tournament",
    cancel: "cancel_tournament",
    "delete-draft": "delete_draft_tournament",
    "archive-cancelled": "archive_cancelled_tournament",
  }[action];
  const { error } = await manager.supabase.rpc(rpcName, { p_id: tournamentId });
  if (error) {
    console.error(`Could not ${action} tournament:`, error.message);
    if (error.code === "PGRST202") {
      const migration =
        action === "publish"
          ? "supabase/migrations/core/202611180017_core_tournament_serial_assignment.sql"
          : action === "cancel"
            ? "supabase/migrations/admin/202611180013_admin_tournament_cancellation_refunds_archive.sql"
            : action === "archive-cancelled"
              ? "supabase/tournament-management-final-update.sql"
              : "supabase/migrations/core/202611180003_core_tournaments.sql";
      return {
        error: `The required tournament database function is missing. Apply ${migration}.`,
      };
    }
    return {
      error:
        action === "publish"
          ? "Draft tournament could not be opened. Check its current status and apply the latest tournament SQL migration."
          : action === "cancel"
          ? "Tournament could not be cancelled or refunded. Apply the required tournament SQL updates and try again."
          : action === "archive-cancelled"
            ? "Cancelled tournament could not be archived. Apply the required tournament SQL updates and try again."
            : "Draft tournament could not be deleted. Check its status and apply the latest tournament SQL migration.",
    };
  }

  revalidateTournamentPaths(tournamentId);
  return {};
}

function revalidateTournamentPaths(tournamentId?: string) {
  revalidatePath("/tournaments");
  revalidatePath("/joined-tournaments");
  revalidatePath("/wallet");
  revalidatePath("/admin/tournaments/new");
  revalidatePath("/admin/tournaments");
  revalidatePath("/admin/tournament-lists");
  if (tournamentId) revalidatePath(`/admin/tournaments/${tournamentId}/edit`);
}
