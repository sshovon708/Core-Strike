export const TOURNAMENT_CATEGORIES = [
  "Scrim",
  "Blast",
  "Weekly Series",
  "Monthly Series",
  "Tier-1",
  "Tier-2",
  "Tier-3",
] as const;

export const TOURNAMENT_BANNERS = [
  {
    file: "Blast35.jpg",
    label: "Blast35.jpg",
    src: "/TB/Blast35.jpg",
  },
  {
    file: "Blast45.jpg",
    label: "Blast45.jpg",
    src: "/TB/Blast45.jpg",
  },
  {
    file: "Blast50.jpg",
    label: "Blast50.jpg",
    src: "/TB/Blast50.jpg",
  },
] as const;

export type TournamentBanner = (typeof TOURNAMENT_BANNERS)[number];
export const TOURNAMENT_STATUSES = [
  "draft",
  "open",
  "full",
  "closed",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type TournamentCategory = (typeof TOURNAMENT_CATEGORIES)[number];
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
