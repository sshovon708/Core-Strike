import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminUserDirectory from "@/components/admin-user-directory";
import { AdminUserKpis } from "@/components/admin-overview";
import {
  AdminPageHeading,
  AdminUiNotice,
} from "@/components/admin-workspace-ui";
import type { AdminOverviewMetricRow } from "@/lib/admin-overview";
import { PROFILE_IMAGE_BUCKET } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Users Overview | Core Strike Admin",
};

export const instant = false;

const PAGE_SIZE = 25;

type UserKpiSnapshot = {
  snapshot_date: string;
  total_users: number;
  active_users: number;
  restricted_users: number;
};

function isAccountBanned(bannedUntil: string | null) {
  return Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
}

function parseUserKpiSnapshot(value: unknown): UserKpiSnapshot | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("snapshot_date" in value) ||
    !("total_users" in value) ||
    !("active_users" in value) ||
    !("restricted_users" in value)
  ) {
    return null;
  }

  const totalUsers = Number(value.total_users);
  const activeUsers = Number(value.active_users);
  const restrictedUsers = Number(value.restricted_users);
  if (
    typeof value.snapshot_date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.snapshot_date) ||
    !Number.isSafeInteger(totalUsers) ||
    !Number.isSafeInteger(activeUsers) ||
    !Number.isSafeInteger(restrictedUsers) ||
    totalUsers !== activeUsers + restrictedUsers
  ) {
    return null;
  }

  return {
    snapshot_date: value.snapshot_date,
    total_users: totalUsers,
    active_users: activeUsers,
    restricted_users: restrictedUsers,
  };
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const { page: pageParam } = await searchParams;
  const parsedPage = Number(pageParam);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 100_000)
      : 1;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user?.id ?? "")
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify user management access:", roleError.message);
    throw new Error("Unable to verify user management access.");
  }
  if (
    role?.role !== "founder" &&
    role?.role !== "admin" &&
    role?.role !== "moderator"
  ) {
    redirect("/admin");
  }

  const isFounder = role.role === "founder";
  const isAdmin = isFounder || role.role === "admin";
  const heading = (
    <AdminPageHeading
      title={isAdmin ? "Users Overview" : "Team directory"}
      description={
        isAdmin
          ? "Review accounts, access status, roles, teams, and player profiles."
          : "Review registered team profiles and roster information."
      }
    />
  );
  const adminClient = createAdminClient();

  if (!adminClient) {
    return (
      <div className="mx-auto max-w-[1600px]">
        {heading}
        <AdminUiNotice>
          User directory is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server environment (never to a NEXT_PUBLIC variable), then restart the app. This key is required to read Auth accounts and must remain server-only.
        </AdminUiNotice>
      </div>
    );
  }

  if (isAdmin) {
    const [
      { data: authData, error: authUsersError },
      { data: snapshotRows, error: snapshotError },
      { data: overviewMetricsData, error: overviewMetricsError },
    ] = await Promise.all([
      adminClient.auth.admin.listUsers({ page, perPage: PAGE_SIZE }),
      adminClient.rpc("admin_record_user_kpi_snapshot"),
      adminClient.rpc("admin_overview_kpi_metrics", { p_include_financial: false }),
    ]);
    const snapshots = Array.isArray(snapshotRows)
      ? snapshotRows
          .map((snapshot: unknown) => parseUserKpiSnapshot(snapshot))
          .filter((snapshot): snapshot is UserKpiSnapshot => snapshot !== null)
      : [];
    if (authUsersError) {
      console.error("Could not load Auth users for Admin:", authUsersError.message);
      throw new Error("Unable to load user accounts.");
    }
    if (snapshotError) {
      console.error("Could not record daily user KPI snapshot:", snapshotError.message);
      throw new Error("Unable to load user status trends.");
    }
    if (!Array.isArray(snapshotRows) || snapshots.length !== snapshotRows.length || !snapshots.length) {
      console.error("Daily user KPI snapshot data was empty.");
      throw new Error("Unable to load user status trends.");
    }
    if (overviewMetricsError) {
      console.error("Could not load User Management KPI data:", overviewMetricsError.message);
      throw new Error("Unable to load user metrics.");
    }
    const overviewMetrics = Array.isArray(overviewMetricsData)
      ? overviewMetricsData[0] as AdminOverviewMetricRow | undefined
      : overviewMetricsData as AdminOverviewMetricRow | null;
    if (!overviewMetrics) {
      console.error("User Management KPI data was empty.");
      throw new Error("Unable to load user metrics.");
    }
    const latestSnapshot = snapshots[snapshots.length - 1];
    const previousWeekDate = new Date(`${latestSnapshot.snapshot_date}T12:00:00Z`);
    previousWeekDate.setUTCDate(previousWeekDate.getUTCDate() - 7);
    const previousWeekDateKey = previousWeekDate.toISOString().slice(0, 10);
    const previousWeekSnapshot = snapshots.find(
      (snapshot) => snapshot.snapshot_date === previousWeekDateKey
    );
    const recentSnapshots = snapshotRows.slice(-7);

    const authUsers = authData.users;
    const userIds = authUsers.map((authUser) => authUser.id);
    const [teamsResult, rolesResult, accessResult] = userIds.length
      ? await Promise.all([
          adminClient
            .from("teams")
            .select("id, owner_id, team_name, team_tag, social_link, logo_path")
            .in("owner_id", userIds),
          adminClient
            .from("user_roles")
            .select("user_id, role")
            .in("user_id", userIds),
          adminClient
            .from("user_account_access")
            .select("user_id, status")
            .in("user_id", userIds),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [], error: null },
        ];

    if (teamsResult.error) {
      console.error("Could not load Admin team profiles:", teamsResult.error.message);
      throw new Error("Unable to load team profiles.");
    }
    if (rolesResult.error) {
      console.error("Could not load Admin account roles:", rolesResult.error.message);
      throw new Error("Unable to load account roles.");
    }
    if (accessResult.error) {
      console.error("Could not load Admin account access statuses:", accessResult.error.message);
      return (
        <div className="mx-auto max-w-[1600px]">
          {heading}
          <AdminUiNotice>
            Account status management is not available because Supabase cannot find the
            {" "}user_account_access table. Run{" "}
            <code>supabase/migrations/admin/202611180009_admin_user_platform_access.sql</code> in the Supabase SQL
            Editor. If you already ran it, refresh the Supabase API schema cache and
            reload this page. Platform access remains blocked until account status can
            be verified.
          </AdminUiNotice>
        </div>
      );
    }

    const teamIds = teamsResult.data.map((team) => team.id);
    const [playersResult, managersResult] = teamIds.length
      ? await Promise.all([
          adminClient
            .from("players")
            .select("team_id, slot, full_name, game_uid, in_game_name, role, whatsapp_number, email, image_path")
            .in("team_id", teamIds)
            .order("slot"),
          adminClient
            .from("managers")
            .select("team_id, full_name, whatsapp_number, phone_number, email")
            .in("team_id", teamIds),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
        ];

    if (playersResult.error) {
      console.error("Could not load Admin player details:", playersResult.error.message);
      throw new Error("Unable to load player details.");
    }
    if (managersResult.error) {
      console.error("Could not load Admin manager details:", managersResult.error.message);
      throw new Error("Unable to load manager details.");
    }

    const teamsByOwner = new Map(teamsResult.data.map((team) => [team.owner_id, team]));
    const teamsById = new Map(teamsResult.data.map((team) => [team.id, team]));
    const profileImagePaths = new Set<string>();
    const addProfileImagePath = (
      path: string | null,
      ownerId: string,
      folder: "team" | "players"
    ) => {
      if (!path) return;

      const prefix = `${ownerId}/${folder}/`;
      if (
        !path.startsWith(prefix) ||
        !/^[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$/i.test(path.slice(prefix.length))
      ) {
        console.error("Skipping an invalid profile image path in user management.");
        return;
      }

      profileImagePaths.add(path);
    };
    for (const team of teamsResult.data) {
      addProfileImagePath(team.logo_path, team.owner_id, "team");
    }
    for (const player of playersResult.data) {
      const team = teamsById.get(player.team_id);
      if (team) addProfileImagePath(player.image_path, team.owner_id, "players");
    }

    const profileImageUrls = new Map<
      string,
      { previewUrl: string | null; downloadUrl: string | null }
    >();
    const imagePaths = [...profileImagePaths];
    if (imagePaths.length) {
      const profileImageStorage = adminClient.storage.from(PROFILE_IMAGE_BUCKET);
      const [previewResult, downloadResult] = await Promise.all([
        profileImageStorage.createSignedUrls(imagePaths, 60 * 60),
        profileImageStorage.createSignedUrls(imagePaths, 60 * 60, { download: true }),
      ]);
      if (previewResult.error) {
        console.error("Could not create Admin profile image preview URLs:", previewResult.error.message);
        throw new Error("Unable to load team and player images.");
      }
      if (downloadResult.error) {
        console.error("Could not create Admin profile image download URLs:", downloadResult.error.message);
        throw new Error("Unable to prepare team and player image downloads.");
      }

      imagePaths.forEach((path, index) => {
        const preview = previewResult.data[index];
        const download = downloadResult.data[index];
        if (preview?.error) {
          console.error("Could not create an Admin profile image preview:", preview.error);
        }
        if (download?.error) {
          console.error("Could not create an Admin profile image download:", download.error);
        }
        profileImageUrls.set(path, {
          previewUrl: preview?.error ? null : preview?.signedUrl ?? null,
          downloadUrl: download?.error ? null : download?.signedUrl ?? null,
        });
      });
    }
    const getProfileImage = (path: string | null) =>
      path ? profileImageUrls.get(path) ?? { previewUrl: null, downloadUrl: null } : null;

    const rolesByUser = new Map(rolesResult.data.map((item) => [item.user_id, item.role]));
    const accessByUser = new Map(accessResult.data.map((item) => [item.user_id, item.status]));
    const playersByTeam = new Map<string, typeof playersResult.data>();
    for (const player of playersResult.data) {
      const current = playersByTeam.get(player.team_id) ?? [];
      current.push(player);
      playersByTeam.set(player.team_id, current);
    }
    const managersByTeam = new Map(
      managersResult.data.map((manager) => [manager.team_id, manager])
    );
    const { data: nextUsers, error: nextUsersError } =
      await adminClient.auth.admin.listUsers({ page: page + 1, perPage: PAGE_SIZE });
    if (nextUsersError) {
      console.error("Could not check the next user directory page:", nextUsersError.message);
      throw new Error("Unable to load user directory pagination.");
    }

    const directoryUsers = authUsers.map((authUser) => {
      const team = teamsByOwner.get(authUser.id);
      const bannedUntil = authUser.banned_until ?? null;
      const assignedRole = rolesByUser.get(authUser.id);
      const accessStatus = accessByUser.get(authUser.id);
      return {
        id: authUser.id,
        email: authUser.email ?? null,
        displayName:
          (typeof authUser.user_metadata?.full_name === "string" &&
            authUser.user_metadata.full_name) ||
          (typeof authUser.user_metadata?.name === "string" &&
            authUser.user_metadata.name) ||
          null,
        created_at: authUser.created_at,
        last_sign_in_at: authUser.last_sign_in_at ?? null,
        email_confirmed_at: authUser.email_confirmed_at ?? null,
        banned_until: bannedUntil,
        suspended: accessStatus === "suspended",
        banned:
          accessStatus === "banned" ||
          (accessStatus !== "suspended" && isAccountBanned(bannedUntil)),
        role:
          assignedRole === "founder" ||
          assignedRole === "moderator" ||
          assignedRole === "admin"
            ? assignedRole
            : "user",
        team: team
          ? {
              id: team.id,
              team_name: team.team_name,
              team_tag: team.team_tag,
              social_link: team.social_link,
              logoImage: getProfileImage(team.logo_path),
            }
          : null,
        players: team
          ? (playersByTeam.get(team.id) ?? []).map((player) => ({
              slot: player.slot,
              full_name: player.full_name,
              game_uid: player.game_uid,
              in_game_name: player.in_game_name,
              role: player.role,
              whatsapp_number: player.whatsapp_number,
              email: player.email,
              image: getProfileImage(player.image_path),
            }))
          : [],
        manager: team ? managersByTeam.get(team.id) ?? null : null,
      };
    });

    return (
      <div className="mx-auto max-w-[1600px]">
        {heading}
        <div className="mt-8">
          <AdminUserKpis
            totalUsers={Number(overviewMetrics.total_users)}
            newUsersThisWeek={Number(overviewMetrics.new_users_weekly)}
            activeUsers={Number(latestSnapshot.active_users)}
            restrictedUsers={Number(latestSnapshot.restricted_users)}
            cumulativeUserGrowth={overviewMetrics.cumulative_user_growth.map((point) =>
              Number(point.count)
            )}
            dailySignups={overviewMetrics.daily_signups.map((point) => Number(point.count))}
            previousNewUsersThisWeek={Number(overviewMetrics.previous_new_users_weekly)}
            activeUserHistory={recentSnapshots.map((snapshot) =>
              Number(snapshot.active_users)
            )}
            restrictedUserHistory={recentSnapshots.map((snapshot) =>
              Number(snapshot.restricted_users)
            )}
            activeUsersPreviousWeek={
              previousWeekSnapshot ? Number(previousWeekSnapshot.active_users) : null
            }
            restrictedUsersPreviousWeek={
              previousWeekSnapshot ? Number(previousWeekSnapshot.restricted_users) : null
            }
          />
        </div>
        <AdminUserDirectory
          admin
          actorRole={role.role}
          actorId={user?.id ?? ""}
          users={directoryUsers}
          teams={[]}
          page={page}
          hasNextPage={nextUsers.users.length > 0}
        />
      </div>
    );
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const { data: teams, count, error: teamsError } = await adminClient
    .from("teams")
    .select("id, team_name, team_tag, social_link, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (teamsError) {
    console.error("Could not load Moderator team directory:", teamsError.message);
    throw new Error("Unable to load the team directory.");
  }

  const teamIds = teams.map((team) => team.id);
  const { data: rosterRows, error: rosterError } = teamIds.length
    ? await adminClient.from("players").select("team_id").in("team_id", teamIds)
    : { data: [], error: null };
  if (rosterError) {
    console.error("Could not load team roster counts:", rosterError.message);
    throw new Error("Unable to load team roster counts.");
  }

  const playerCounts = new Map<string, number>();
  for (const player of rosterRows) {
    playerCounts.set(player.team_id, (playerCounts.get(player.team_id) ?? 0) + 1);
  }

  return (
    <div className="mx-auto max-w-[1600px]">
      {heading}
      <AdminUserDirectory
        admin={false}
        actorRole="moderator"
        actorId={user?.id ?? ""}
        users={[]}
        teams={teams.map((team) => ({
          ...team,
          player_count: playerCounts.get(team.id) ?? 0,
        }))}
        page={page}
        hasNextPage={to + 1 < (count ?? 0)}
      />
    </div>
  );
}

