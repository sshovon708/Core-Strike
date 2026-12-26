import type { Metadata } from "next";
import AdminTournamentComingSoonPage from "@/components/admin-tournament-coming-soon-page";

export const metadata: Metadata = {
  title: "Tournament Analytics | Core Strike Admin",
};

export default function TournamentAnalyticsPage() {
  return <AdminTournamentComingSoonPage title="Tournament Analytics" />;
}
