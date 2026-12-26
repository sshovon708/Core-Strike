import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import TournamentForm from "@/components/tournament-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Post a Tournament | Core Strike Esports",
};

export const instant = false;

export default async function NewTournamentPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify access to tournament creation:", authError.message);
    return <AccessMessage message="Your session could not be verified. Please sign in again." />;
  }
  if (!user) {
    redirect("/sign-in");
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify tournament creation permission:", roleError.message);
    return (
      <AccessMessage message="Could not verify your posting role. Re-run the latest tournaments SQL migration and try again." />
    );
  }
  if (!role || !["founder", "admin", "moderator"].includes(role.role)) {
    return <AccessMessage message="This page is available to Admins, the Founder and Moderators only." />;
  }

  return <TournamentForm />;
}

function AccessMessage({ message }: { message: string }) {
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-3xl items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-white/10 bg-zinc-900/60 p-6 text-center sm:p-10">
        <h1 className="text-xl font-bold text-foreground">Tournament posting unavailable</h1>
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
