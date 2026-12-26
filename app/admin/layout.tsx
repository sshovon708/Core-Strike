import type { ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminPanelShell from "@/components/admin-panel-shell";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (!user) redirect("/sign-in");
  if (authError) {
    console.error("Could not verify access to the Admin Panel:", authError.message);
    return <AdminAccessError />;
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify Admin Panel role:", roleError.message);
    return <AdminAccessError />;
  }
  if (
    role?.role !== "founder" &&
    role?.role !== "admin" &&
    role?.role !== "moderator"
  ) {
    redirect("/tournaments");
  }

  return <AdminPanelShell role={role.role}>{children}</AdminPanelShell>;
}

function AdminAccessError() {
  return (
    <main className="admin-panel grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-red-400/20 bg-gradient-to-br from-red-400/[0.07] via-white/[0.025] to-transparent p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.35)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-300">
          Core Strike · Control center
        </p>
        <h1 className="mt-3 text-2xl font-bold">Admin Panel unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/55">
          We could not verify your account permissions. Please refresh or contact an administrator.
        </p>
      </div>
    </main>
  );
}
