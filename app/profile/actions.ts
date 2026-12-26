"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  PLAYER_ROLES,
  PROFILE_IMAGE_BUCKET,
  type PlayerRole,
} from "@/lib/profile";

export type ProfileFormState = {
  error?: string;
  success?: string;
};

type PlayerFormData = {
  slot: number;
  full_name: string;
  game_uid: string;
  in_game_name: string;
  role: string;
  whatsapp_number: string;
  email: string;
  image_path: string;
};

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readPlayer(
  formData: FormData,
  slot: number,
  optional: boolean
): PlayerFormData | null | string {
  const prefix = `player${slot}`;
  const player = {
    slot,
    full_name: readText(formData, `${prefix}FullName`),
    game_uid: readText(formData, `${prefix}GameUid`),
    in_game_name: readText(formData, `${prefix}InGameName`),
    role: readText(formData, `${prefix}Role`),
    whatsapp_number: readText(formData, `${prefix}Whatsapp`),
    email: readText(formData, `${prefix}Email`),
    image_path: readText(formData, `${prefix}ImagePath`),
  };

  const hasAnyValue = Object.entries(player).some(
    ([key, value]) => key !== "slot" && value !== ""
  );
  if (optional && !hasAnyValue) return null;

  if (
    !player.full_name ||
    !player.game_uid ||
    !player.in_game_name ||
    !player.role ||
    !player.whatsapp_number ||
    !player.email ||
    !player.image_path
  ) {
    return `Complete every field for Player ${slot}, including the image.`;
  }

  if (!isEmail(player.email)) {
    return `Enter a valid email address for Player ${slot}.`;
  }

  if (!PLAYER_ROLES.some((role: PlayerRole) => role === player.role)) {
    return `Choose a valid role for Player ${slot}.`;
  }

  return player;
}

function isOwnedProfileImagePath(
  path: string,
  userId: string,
  expectedFolder: "team" | "players"
): boolean {
  const parts = path.split("/");
  if (
    parts.length !== 3 ||
    parts[0] !== userId ||
    parts[1] !== expectedFolder
  ) {
    return false;
  }

  const match = /^([0-9a-f-]{36})\.(png|jpe?g|webp)$/i.exec(parts[2]);
  return Boolean(match);
}

async function verifyProfileImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  path: string,
  expectedFolder: "team" | "players"
): Promise<boolean> {
  if (!isOwnedProfileImagePath(path, userId, expectedFolder)) return false;

  const filename = path.split("/").at(-1);
  if (!filename) return false;
  const folder = path.slice(0, path.lastIndexOf("/"));
  const { data, error } = await supabase.storage
    .from(PROFILE_IMAGE_BUCKET)
    .list(folder, { limit: 100, search: filename });

  if (error) {
    console.error("Could not verify uploaded profile image:", error.message);
    return false;
  }

  return data.some((file) => file.name === filename);
}

async function ensureTeamId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("teams")
    .upsert({ owner_id: userId }, { onConflict: "owner_id" })
    .select("id")
    .single();

  if (error) {
    console.error("Could not prepare the team profile:", error.message);
    return null;
  }
  return data.id;
}

async function removeProfileImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string,
  context: string
) {
  const { error } = await supabase.storage
    .from(PROFILE_IMAGE_BUCKET)
    .remove([path]);
  if (error) {
    console.error(`Could not remove ${context}:`, error.message);
  }
}

function revalidateProfile(section: string) {
  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  revalidatePath(`/profile/edit/${section}`);
  revalidatePath("/", "layout");
}

export async function saveProfileSectionAction(
  _previousState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const section = readText(formData, "section");
  const isTeam = section === "team";
  const playerMatch = /^player-([1-5])$/.exec(section);
  const isManager = section === "manager";
  if (!isTeam && !playerMatch && !isManager) {
    return { error: "Choose a valid profile section." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the profile owner:", authError.message);
    return { error: "Your session could not be verified. Please sign in again." };
  }
  if (!user) {
    return { error: "Please sign in before editing your profile." };
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify profile service access:", accountAccessError.message);
    return { error: "Unable to verify platform access. Please try again later." };
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return { error: "This account cannot use platform services right now." };
  }

  if (isTeam) {
    const team = {
      team_name: readText(formData, "teamName"),
      team_tag: readText(formData, "teamTag"),
      logo_path: readText(formData, "logoPath"),
      social_link: readText(formData, "socialLink"),
    };
    if (Object.values(team).some((value) => !value)) {
      return { error: "Complete every required team field, including the team logo." };
    }
    if (!(await verifyProfileImage(supabase, user.id, team.logo_path, "team"))) {
      return { error: "Upload a valid team logo before saving." };
    }

    const { data: oldTeam, error: oldTeamError } = await supabase
      .from("teams")
      .select("logo_path")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (oldTeamError) {
      console.error("Could not load the existing team logo:", oldTeamError.message);
      return { error: "Unable to load your current profile. Please try again." };
    }

    const { error: saveError } = await supabase
      .from("teams")
      .upsert({ owner_id: user.id, ...team }, { onConflict: "owner_id" });
    if (saveError) {
      console.error("Could not save the team profile:", saveError.message);
      if (oldTeam?.logo_path !== team.logo_path) {
        await removeProfileImage(supabase, team.logo_path, "the unused team logo");
      }
      return { error: "Your team information could not be saved. Please try again." };
    }
    if (oldTeam?.logo_path && oldTeam.logo_path !== team.logo_path) {
      await removeProfileImage(supabase, oldTeam.logo_path, "the replaced team logo");
    }
  } else if (playerMatch) {
    const slot = Number(playerMatch[1]);
    const player = readPlayer(formData, slot, slot === 5);
    if (typeof player === "string") return { error: player };

    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (teamError) {
      console.error("Could not load the team for a player update:", teamError.message);
      return { error: "Unable to load your current profile. Please try again." };
    }

    if (!player) {
      if (!team) {
        revalidateProfile(section);
        return { success: "Player information saved." };
      }
      const { data: oldPlayer, error: oldPlayerError } = await supabase
        .from("players")
        .select("image_path")
        .eq("team_id", team.id)
        .eq("slot", slot)
        .maybeSingle();
      if (oldPlayerError) {
        console.error("Could not load the optional player profile:", oldPlayerError.message);
        return { error: "Unable to load the player profile. Please try again." };
      }
      const { error: deleteError } = await supabase
        .from("players")
        .delete()
        .eq("team_id", team.id)
        .eq("slot", slot);
      if (deleteError) {
        console.error("Could not remove the optional player:", deleteError.message);
        return { error: "The optional player could not be removed. Please try again." };
      }
      if (oldPlayer?.image_path) {
        await removeProfileImage(supabase, oldPlayer.image_path, "the removed player image");
      }
    } else {
      if (!(await verifyProfileImage(supabase, user.id, player.image_path, "players"))) {
        return { error: "Upload a valid player image before saving." };
      }
      if (!isEmail(player.email)) {
        return { error: `Enter a valid email address for Player ${slot}.` };
      }

      const teamId = team?.id ?? (await ensureTeamId(supabase, user.id));
      if (!teamId) {
        return { error: "Unable to prepare your team profile. Please try again." };
      }
      const { data: oldPlayer, error: oldPlayerError } = await supabase
        .from("players")
        .select("image_path")
        .eq("team_id", teamId)
        .eq("slot", slot)
        .maybeSingle();
      if (oldPlayerError) {
        console.error("Could not load the existing player profile:", oldPlayerError.message);
        return { error: "Unable to load the player profile. Please try again." };
      }

      const { error: saveError } = await supabase
        .from("players")
        .upsert({ ...player, team_id: teamId }, { onConflict: "team_id,slot" });
      if (saveError) {
        console.error("Could not save the player profile:", saveError.message);
        if (oldPlayer?.image_path !== player.image_path) {
          await removeProfileImage(supabase, player.image_path, "the unused player image");
        }
        return { error: `Player ${slot} could not be saved. Please try again.` };
      }
      if (oldPlayer?.image_path && oldPlayer.image_path !== player.image_path) {
        await removeProfileImage(supabase, oldPlayer.image_path, "the replaced player image");
      }
    }
  } else {
    const manager = {
      full_name: readText(formData, "managerName") || null,
      whatsapp_number: readText(formData, "managerWhatsapp") || null,
      phone_number: readText(formData, "managerPhone") || null,
      email: readText(formData, "managerEmail") || null,
    };
    const hasManagerData = Object.values(manager).some(Boolean);
    if (manager.email && !isEmail(manager.email)) {
      return { error: "Enter a valid manager email address." };
    }

    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (teamError) {
      console.error("Could not load the team for a manager update:", teamError.message);
      return { error: "Unable to load your current profile. Please try again." };
    }

    if (!hasManagerData && !team) {
      revalidateProfile(section);
      return { success: "Manager information saved." };
    }
    const teamId = team?.id ?? (await ensureTeamId(supabase, user.id));
    if (!teamId) {
      return { error: "Unable to prepare your team profile. Please try again." };
    }

    const result = hasManagerData
      ? await supabase
          .from("managers")
          .upsert({ team_id: teamId, ...manager }, { onConflict: "team_id" })
      : await supabase.from("managers").delete().eq("team_id", teamId);
    if (result.error) {
      console.error("Could not save the manager profile:", result.error.message);
      return { error: "Manager information could not be saved. Please try again." };
    }
  }

  revalidateProfile(section);
  return { success: "Profile section saved successfully." };
}

export async function saveProfileAction(
  _previousState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the profile owner:", authError.message);
    return { error: "Your session could not be verified. Please sign in again." };
  }
  if (!user) {
    return { error: "Please sign in before completing your profile." };
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify profile service access:", accountAccessError.message);
    return { error: "Unable to verify platform access. Please try again later." };
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return { error: "This account cannot use platform services right now." };
  }

  const team = {
    team_name: readText(formData, "teamName"),
    team_tag: readText(formData, "teamTag"),
    logo_path: readText(formData, "logoPath"),
    social_link: readText(formData, "socialLink"),
  };
  const requiredTeamField = Object.values(team).find((value) => !value);
  if (requiredTeamField) {
    return { error: "Complete every required team field, including the team logo." };
  }

  const players: PlayerFormData[] = [];
  for (let slot = 1; slot <= 4; slot += 1) {
    const player = readPlayer(formData, slot, false);
    if (!player || typeof player === "string") {
      return { error: typeof player === "string" ? player : `Complete Player ${slot}.` };
    }
    players.push(player);
  }

  const optionalPlayer = readPlayer(formData, 5, true);
  if (typeof optionalPlayer === "string") {
    return { error: optionalPlayer };
  }
  if (optionalPlayer) players.push(optionalPlayer);

  const managerFields = {
    full_name: readText(formData, "managerName"),
    whatsapp_number: readText(formData, "managerWhatsapp"),
    phone_number: readText(formData, "managerPhone"),
    email: readText(formData, "managerEmail"),
  };
  const managerHasData = Object.values(managerFields).some(Boolean);
  if (managerFields.email && !isEmail(managerFields.email)) {
    return { error: "Enter a valid manager email address." };
  }

  const imagePaths = [
    { path: team.logo_path, folder: "team" as const },
    ...players.map((player) => ({ path: player.image_path, folder: "players" as const })),
  ];
  for (const { path, folder } of imagePaths) {
    if (!(await verifyProfileImage(supabase, user.id, path, folder))) {
      return {
        error: "Upload each required image again before saving your profile.",
      };
    }
  }

  const { data: oldTeam, error: oldTeamError } = await supabase
    .from("teams")
    .select("id, logo_path")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (oldTeamError) {
    console.error("Could not load the existing team profile:", oldTeamError.message);
    return { error: "Unable to load your current profile. Please try again." };
  }

  let oldImagePaths: string[] = oldTeam?.logo_path ? [oldTeam.logo_path] : [];
  if (oldTeam) {
    const { data: oldPlayers, error: oldPlayersError } = await supabase
      .from("players")
      .select("image_path")
      .eq("team_id", oldTeam.id);

    if (oldPlayersError) {
      console.error("Could not load existing player images:", oldPlayersError.message);
      return { error: "Unable to load your current profile. Please try again." };
    }
    oldImagePaths = oldImagePaths.concat(
      oldPlayers.flatMap((player) => (player.image_path ? [player.image_path] : []))
    );
  }

  const { error: saveError } = await supabase.rpc("save_my_profile", {
    p_team_name: team.team_name,
    p_team_tag: team.team_tag,
    p_logo_path: team.logo_path,
    p_social_link: team.social_link,
    p_players: players,
    p_manager: managerHasData ? managerFields : null,
  });

  if (saveError) {
    console.error("Could not save the team profile:", saveError.message);
    const newImages = imagePaths
      .map((image) => image.path)
      .filter((path) => !oldImagePaths.includes(path));
    if (newImages.length > 0) {
      const { error: cleanupError } = await supabase.storage
        .from(PROFILE_IMAGE_BUCKET)
        .remove(newImages);
      if (cleanupError) {
        console.error("Could not clean up unused profile images:", cleanupError.message);
      }
    }
    return {
      error: "Your profile could not be saved. Check the Supabase profile SQL and try again.",
    };
  }

  const savedImagePaths = imagePaths.map((image) => image.path);
  const replacedImages = oldImagePaths.filter((path) => !savedImagePaths.includes(path));
  if (replacedImages.length > 0) {
    const { error: cleanupError } = await supabase.storage
      .from(PROFILE_IMAGE_BUCKET)
      .remove(replacedImages);
    if (cleanupError) {
      console.error("Could not remove replaced profile images:", cleanupError.message);
    }
  }

  revalidatePath("/profile");
  revalidatePath("/profile/edit");
  revalidatePath("/", "layout");
  return { success: "Profile saved successfully." };
}
