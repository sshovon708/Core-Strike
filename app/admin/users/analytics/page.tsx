import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminUserAnalytics, {
  type ActivityPoint,
  type RetentionPoint,
  type RolePoint,
  type SignupPoint,
  type StatusPoint,
  type WeekdayPoint,
} from "@/components/admin-user-analytics";
import {
  AdminPageHeading,
  AdminUiNotice,
} from "@/components/admin-workspace-ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Users Analytics | Core Strike Admin",
};

export const instant = false;

export default async function AdminUsersAnalyticsPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the user analytics user:", authError.message);
    throw new Error("Unable to verify user analytics access.");
  }
  if (!user) redirect("/sign-in");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not load the user analytics role:", roleError.message);
    throw new Error("Unable to verify user analytics access.");
  }
  if (
    role?.role !== "founder"
    && role?.role !== "admin"
  ) redirect("/admin");

  const adminClient = createAdminClient();
  if (!adminClient) {
    return (
      <div className="mx-auto max-w-[1600px]">
        <AdminPageHeading
          title="User Analytics"
          description="Understand user growth, distribution, and engagement."
        />
        <AdminUiNotice>
          User analytics is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server
          environment (never to a NEXT_PUBLIC variable), then restart the app.
        </AdminUiNotice>
      </div>
    );
  }

  const { data, error } = await adminClient.rpc("admin_user_analytics");
  if (error) {
    console.error("Could not load user analytics:", error.message);
    throw new Error("Unable to load user analytics.");
  }
  if (!data || typeof data !== "object") {
    throw new Error("Unable to load user analytics.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") {
    throw new Error("Unable to load user analytics.");
  }
  const analytics = row as Record<string, unknown>;
  const toArray = (key: string): unknown[] =>
    Array.isArray(analytics[key]) ? analytics[key] as unknown[] : [];

  const signupTrend = toArray("signup_trend").flatMap((item): SignupPoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    return typeof value.date === "string" && Number.isSafeInteger(Number(value.count))
      ? [{ date: value.date, count: Number(value.count) }]
      : [];
  });
  const roleDistribution = toArray("role_distribution").flatMap((item): RolePoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    return typeof value.role === "string" && Number.isSafeInteger(Number(value.count))
      ? [{ role: value.role, count: Number(value.count) }]
      : [];
  });
  const statusDistribution = toArray("status_distribution").flatMap((item): StatusPoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    return typeof value.status === "string" && Number.isSafeInteger(Number(value.count))
      ? [{ status: value.status, count: Number(value.count) }]
      : [];
  });
  const activityTrend = toArray("activity_trend").flatMap((item): ActivityPoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    return typeof value.date === "string"
      && Number.isSafeInteger(Number(value.dau))
      && Number.isSafeInteger(Number(value.wau))
      && Number.isSafeInteger(Number(value.mau))
      ? [{
          date: value.date,
          dau: Number(value.dau),
          wau: Number(value.wau),
          mau: Number(value.mau),
        }]
      : [];
  });
  const weekdayRegistrations = toArray("weekday_registrations").flatMap((item): WeekdayPoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    return Number.isSafeInteger(Number(value.weekday))
      && Number.isSafeInteger(Number(value.count))
      ? [{
          weekday: Number(value.weekday),
          count: Number(value.count),
          average: typeof value.average === "number" ? value.average : Number(value.average),
        }]
      : [];
  });
  const retentionCohorts = toArray("retention_cohorts").flatMap((item): RetentionPoint[] => {
    if (!item || typeof item !== "object") return [];
    const value = item as Record<string, unknown>;
    if (typeof value.cohort !== "string" || !Number.isSafeInteger(Number(value.size)) || !Array.isArray(value.weeks)) {
      return [];
    }
    const weeks = value.weeks.flatMap((weekItem): RetentionPoint["weeks"] => {
      if (!weekItem || typeof weekItem !== "object") return [];
      const weekValue = weekItem as Record<string, unknown>;
      if (!Number.isSafeInteger(Number(weekValue.week)) || !Number.isSafeInteger(Number(weekValue.retained))) {
        return [];
      }
      const percentage =
        typeof weekValue.percentage === "number"
          ? weekValue.percentage
          : weekValue.percentage === null
            ? null
            : Number(weekValue.percentage);
      return [{
        week: Number(weekValue.week),
        retained: Number(weekValue.retained),
        percentage: percentage,
      }];
    });
    return [{ cohort: value.cohort, size: Number(value.size), weeks }];
  });

  return (
    <div className="mx-auto max-w-[1600px]">
      <AdminPageHeading
        title="User Analytics"
        description="Understand user growth, distribution, and engagement."
      />
      <AdminUserAnalytics
        data={{
          signupTrend,
          roleDistribution,
          statusDistribution,
          activityTrend,
          weekdayRegistrations,
          retentionCohorts,
        }}
      />
    </div>
  );
}
