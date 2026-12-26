import type { Metadata } from "next";
import TournamentDetailsContent from "@/components/tournament-details-page";

export const metadata: Metadata = {
  title: "Tournament | Core Strike Esports",
};

export const instant = false;

export default async function TournamentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TournamentDetailsContent id={id} />;
}
