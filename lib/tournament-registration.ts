export type TournamentTeamSnapshot = {
  team_name: string;
  team_tag: string;
  players: {
    slot: number;
    full_name: string;
    game_uid: string;
    in_game_name: string;
    role: string;
    whatsapp_number: string;
    email: string;
  }[];
};
