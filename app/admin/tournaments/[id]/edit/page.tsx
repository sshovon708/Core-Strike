import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import TournamentForm from "@/components/tournament-form";
import { createClient } from "@/lib/supabase/server";
import type { Tournament } from "@/lib/tournament-types";

type EditTournamentPageProps = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = {
  title: "Edit Tournament | Core Strike Esports",
};

export const instant = false;

export default async function EditTournamentPage({
  params,
}: EditTournamentPageProps) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify access to tournament editing:", authError.message);
    return <AccessMessage message="Your session could not be verified. Please sign in again." />;
  }
  if (!user) redirect("/sign-in");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify tournament editing permission:", roleError.message);
    return <AccessMessage message="Could not verify your Admin/Moderator role. Apply the latest tournaments SQL migration." />;
  }
  if (!role || !["founder", "admin", "moderator"].includes(role.role)) {
    return <AccessMessage message="Only Admins, the Founder and Moderators can edit tournaments." />;
  }

  const { data, error } = await supabase
    .from("tournaments")
    .select(
      "id, category, serial_number, name, entry_fee, prize_money, team_slots, registration_closes_at, banner_file, details, rules, status"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Could not load tournament for editing:", error.message);
    return <AccessMessage message="Tournament could not be loaded. Apply the latest tournaments SQL migration and try again." />;
  }
  if (!data || data.status === "cancelled") notFound();

  const tournament: Tournament = {
    id: data.id,
    category: data.category,
    serialNumber: data.serial_number,
    name: data.name,
    entryFee: Number(data.entry_fee),
    teamSlots: data.team_slots,
    registrationClosesAt: data.registration_closes_at,
    prizeMoney: Number(data.prize_money),
    bannerFile: data.banner_file,
    details: data.details,
    rules: data.rules,
    status: data.status,
  };

  return <TournamentForm tournament={tournament} />;
}

function AccessMessage({ message }: { message: string }) {
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-3xl items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-white/10 bg-zinc-900/60 p-6 text-center sm:p-10">
        <h1 className="text-xl font-bold text-foreground">Tournament editing unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/60">{message}</p>
        <Link
          href="/tournaments"
          className="mt-6 inline-flex rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/80 transition hover:bg-white/[0.05]"
        >
          Return to tournaments
        </Link>
      </div>
    </div>
  );
}
