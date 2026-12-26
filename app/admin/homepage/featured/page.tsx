import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AdminFeaturedTournaments from "@/components/admin-featured-tournaments";
import {
  AdminPageHeading,
  AdminUiNotice,
} from "@/components/admin-workspace-ui";

export const metadata: Metadata = {
  title: "Featured Tournaments | Core Strike Admin",
};

export const instant = false;

export default async function AdminFeaturedTournamentsPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user?.id ?? "")
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify featured tournament access:", roleError.message);
    throw new Error("Unable to verify homepage content access.");
  }
  if (role?.role !== "founder") redirect("/admin");

  const { data: tournaments, error } = await supabase
    .from("tournaments")
    .select("id, name, category, serial_number, status")
    .neq("status", "cancelled")
    .order("updated_at", { ascending: false });
  const {
    data: featuredRows,
    error: featuredError,
  } = await supabase
    .from("featured_tournaments")
    .select("tournament_id, position")
    .order("position");
  if (error) console.error("Could not load featured tournament candidates:", error.message);
  if (featuredError) {
    console.error("Could not load homepage featured selections:", featuredError.message);
  }
  const availableTournaments = tournaments ?? [];
  const availableTournamentIds = new Set(
    availableTournaments.map((tournament) => tournament.id)
  );
  const selectedTournamentIds = (featuredRows ?? [])
    .map((row) => row.tournament_id)
    .filter((id) => availableTournamentIds.has(id));
  const hasSelectionsToClean = (featuredRows ?? []).some(
    (row) => !availableTournamentIds.has(row.tournament_id)
  );

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeading
        title="Featured tournaments"
        description="Control which active tournaments appear prominently on the homepage."
      />

      {featuredError ? (
        <AdminUiNotice>
          Featured tournaments are not configured. Run{" "}
          <code>supabase/migrations/admin/202611180014_admin_featured_tournaments.sql</code> in the Supabase SQL Editor,
          then refresh the page.
        </AdminUiNotice>
      ) : error ? (
        <div role="alert" className="mt-6 rounded-lg border border-red-500/25 bg-red-500/[0.06] p-5 text-sm text-red-200">
          Tournament options could not be loaded. Check the tournament migration and try again.
        </div>
      ) : (
        <AdminFeaturedTournaments
          tournaments={availableTournaments}
          selectedTournamentIds={selectedTournamentIds}
          hasSelectionsToClean={hasSelectionsToClean}
        />
      )}
    </div>
  );
}
