export const PLAYER_ROLES = [
  "Rusher",
  "Bomber",
  "Supporter",
  "Sniper",
  "Rifler",
] as const;

export const PROFILE_IMAGE_BUCKET = "profile-images";
export const PROFILE_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type PlayerRole = (typeof PLAYER_ROLES)[number];

export type TeamProfile = {
  id: string;
  owner_id: string;
  team_name: string | null;
  team_tag: string | null;
  logo_path: string | null;
  social_link: string | null;
};

export type PlayerProfile = {
  id: string;
  team_id: string;
  slot: number;
  full_name: string | null;
  game_uid: string | null;
  in_game_name: string | null;
  role: string | null;
  whatsapp_number: string | null;
  email: string | null;
  image_path: string | null;
};

export type ManagerProfile = {
  team_id: string;
  full_name: string | null;
  whatsapp_number: string | null;
  phone_number: string | null;
  email: string | null;
};

function isPlayerRole(value: string | null): value is PlayerRole {
  return value !== null && PLAYER_ROLES.some((role) => role === value);
}

function hasValue(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function isProfileComplete(
  team: TeamProfile | null,
  players: PlayerProfile[]
): boolean {
  if (
    !team ||
    !hasValue(team.team_name) ||
    !hasValue(team.team_tag) ||
    !hasValue(team.logo_path) ||
    !hasValue(team.social_link)
  ) {
    return false;
  }

  const playersBySlot = new Map(players.map((player) => [player.slot, player]));

  for (let slot = 1; slot <= 4; slot += 1) {
    const player = playersBySlot.get(slot);
    if (
      !player ||
      !hasValue(player.full_name) ||
      !hasValue(player.game_uid) ||
      !hasValue(player.in_game_name) ||
      !hasValue(player.whatsapp_number) ||
      !hasValue(player.email) ||
      !hasValue(player.image_path) ||
      !isPlayerRole(player.role)
    ) {
      return false;
    }
  }

  return true;
}
