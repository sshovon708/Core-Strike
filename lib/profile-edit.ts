export const PROFILE_EDIT_SECTIONS = [
  "team",
  "player-1",
  "player-2",
  "player-3",
  "player-4",
  "player-5",
  "manager",
] as const;

export type ProfileEditSection = (typeof PROFILE_EDIT_SECTIONS)[number];

export function isProfileEditSection(
  value: string
): value is ProfileEditSection {
  return PROFILE_EDIT_SECTIONS.some((section) => section === value);
}

export function getProfileEditSectionLabel(
  section: ProfileEditSection
): string {
  if (section === "team") return "Team Information";
  if (section === "manager") return "Manager";
  const slot = Number(section.slice("player-".length));
  return slot === 1 ? "Player 1 (IGL)" : `Player ${slot}`;
}
