import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  AdminWalletAnalytics,
  type WalletAnalyticsData,
} from "@/components/admin-wallet-analytics";
import { AdminPageHeading, AdminUiNotice } from "@/components/admin-workspace-ui";
import {
  loadWalletAnalytics,
  parseWalletHistoryFilters,
} from "@/lib/admin-wallet-analytics";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Wallet Analytics | Core Strike Admin",
};

export const instant = false;

export default async function AdminWalletAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const filters = parseWalletHistoryFilters(await searchParams);
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the wallet analytics user:", authError.message);
    throw new Error("Unable to verify wallet analytics access.");
  }
  if (!user) redirect("/sign-in");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not load the wallet analytics role:", roleError.message);
    throw new Error("Unable to verify wallet analytics access.");
  }
  if (role?.role !== "founder" && role?.role !== "admin") redirect("/admin");

  const adminClient = createAdminClient();
  const analytics: WalletAnalyticsData | null = adminClient
    ? await loadWalletAnalytics(adminClient, filters)
    : null;

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeading
        title="Wallet Analytics"
        description="Monitor wallet performance, transactions, deposits, and withdrawals."
      />
      {analytics ? (
        <AdminWalletAnalytics data={analytics} />
      ) : (
        <AdminUiNotice>
          Wallet analytics need the server-only{" "}
          <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-foreground/65">
            SUPABASE_SERVICE_ROLE_KEY
          </code>{" "}
          setting. No sample values are shown.
        </AdminUiNotice>
      )}
    </div>
  );
}
