"use server";

import { revalidatePath } from "next/cache";
import { PLAYER_ROLES } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UserManagementState = {
  error?: string;
  success?: string;
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

async function getUserManagementContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (authError) {
      console.error("Could not verify the user management session:", authError.message);
    }
    return { error: "Sign in with an Admin or Founder account to manage users." } as const;
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Could not verify user management role:", roleError.message);
    return { error: "Unable to verify Admin access." } as const;
  }
  if (role?.role !== "admin" && role?.role !== "founder") {
    return { error: "Only Admins and the Founder can manage user accounts." } as const;
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify actor platform access:", accountAccessError.message);
    return { error: "Unable to verify account access." } as const;
  }
  if (accountAccess?.status === "suspended" || accountAccess?.status === "banned") {
    return { error: "Your account cannot use platform services right now." } as const;
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      error: "User management requires SUPABASE_SERVICE_ROLE_KEY in the server environment.",
    } as const;
  }

  return { admin, supabase, actorId: user.id, actorRole: role.role } as const;
}

async function getFounderContext() {
  const context = await getUserManagementContext();
  if ("error" in context) return context;
  if (context.actorRole !== "founder") {
    return { error: "Only the Founder can change account or Admin-role data." } as const;
  }
  return context;
}

export async function setUserRoleAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  const nextRole = readText(formData, "role");
  if (!isUuid(userId)) return { error: "Invalid user account." };
  if (nextRole !== "user" && nextRole !== "moderator" && nextRole !== "admin") {
    return { error: "Choose a valid user role." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };

  const { data: currentRole, error: currentRoleError } = await context.admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (currentRoleError) {
    console.error("Could not load target user's role:", currentRoleError.message);
    return { error: "Could not load the account role." };
  }
  if (currentRole?.role === "founder") {
    return { error: "Founder roles can only be changed by a developer through SQL." };
  }
  const { error: updateError } = await context.supabase.rpc("admin_update_user_role", {
    p_user_id: userId,
    p_role: nextRole,
  });
  if (updateError) {
    console.error("Could not update target user's role:", updateError.message);
    if (updateError.code === "PGRST202" || updateError.code === "42883") {
      return {
        error: "User-management permissions are not configured. Apply user-management-permissions.sql.",
      };
    }
    return { error: "Could not update the account role." };
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { success: `User role updated to ${nextRole}.` };
}

export async function setUserSuspensionAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  const decision = readText(formData, "decision");
  if (!isUuid(userId)) return { error: "Invalid user account." };
  if (decision !== "suspend" && decision !== "restore") {
    return { error: "Choose a valid account action." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };
  if (userId === context.actorId) {
    return { error: "You cannot suspend or restore services for your own account." };
  }
  const { data: targetRole, error: roleError } = await context.admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify target account before suspension:", roleError.message);
    return { error: "Could not verify the account before changing its status." };
  }
  if (targetRole?.role === "founder") {
    return { error: "Founder accounts can only be changed by a developer through SQL." };
  }
  const { data: targetAccess, error: accessError } = await context.admin
    .from("user_account_access")
    .select("status, suspended_before_ban")
    .eq("user_id", userId)
    .maybeSingle();
  if (accessError) {
    console.error("Could not load target account service status:", accessError.message);
    return { error: "Could not load the account service status. Apply the user-platform-access SQL migration." };
  }
  if (targetAccess?.status === "banned") {
    return { error: "Unban this account before changing its service suspension." };
  }

  if (decision === "suspend") {
    if (targetAccess?.status === "suspended") {
      return { error: "This account is already suspended." };
    }

    const { error: statusError } = await context.supabase.rpc(
      "admin_set_user_account_access",
      { p_user_id: userId, p_decision: "suspend" }
    );
    if (statusError) {
      console.error("Could not mark account as suspended:", statusError.message);
      if (statusError.code === "PGRST202" || statusError.code === "42883") {
        return {
          error: "User-management permissions are not configured. Apply user-management-permissions.sql.",
        };
      }
      return { error: "Could not suspend this account." };
    }

    const { error: authBanError } = await context.admin.auth.admin.updateUserById(userId, {
      ban_duration: "876000h",
    });
    if (authBanError) {
      console.error("Could not block suspended account sign-in:", authBanError.message);
      const { error: rollbackError } = targetAccess
        ? await context.admin
            .from("user_account_access")
            .update({
              status: targetAccess.status,
              suspended_before_ban: targetAccess.suspended_before_ban,
            })
            .eq("user_id", userId)
        : await context.admin.from("user_account_access").delete().eq("user_id", userId);
      if (rollbackError) {
        console.error("Could not roll back account suspension:", rollbackError.message);
      }
      return { error: "Could not block sign-in for this account. The suspension was rolled back." };
    }
  } else {
    if (targetAccess?.status !== "suspended") {
      return { error: "This account is not suspended." };
    }

    const { error: statusError } = await context.supabase.rpc(
      "admin_set_user_account_access",
      { p_user_id: userId, p_decision: "restore" }
    );
    if (statusError) {
      console.error("Could not restore account service access:", statusError.message);
      if (statusError.code === "PGRST202" || statusError.code === "42883") {
        return {
          error: "User-management permissions are not configured. Apply user-management-permissions.sql.",
        };
      }
      return { error: "Could not restore this account." };
    }

    const { error: authUnbanError } = await context.admin.auth.admin.updateUserById(userId, {
      ban_duration: "none",
    });
    if (authUnbanError) {
      console.error("Could not restore suspended account sign-in:", authUnbanError.message);
      const { error: rollbackError } = targetAccess
        ? await context.admin
            .from("user_account_access")
            .update({
              status: targetAccess.status,
              suspended_before_ban: targetAccess.suspended_before_ban,
            })
            .eq("user_id", userId)
        : await context.admin.from("user_account_access").delete().eq("user_id", userId);
      if (rollbackError) {
        console.error("Could not restore account suspension status:", rollbackError.message);
      }
      return { error: "Could not restore sign-in for this account. The suspension remains in place." };
    }
  }

  revalidatePath("/admin/users");
  return {
    success:
      decision === "suspend"
        ? "Account suspended. The user can no longer sign in."
        : "Account restored. The user can sign in and use platform services.",
  };
}

export async function setUserBanAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  const decision = readText(formData, "decision");
  if (!isUuid(userId)) return { error: "Invalid user account." };
  if (decision !== "ban" && decision !== "unban") {
    return { error: "Choose a valid account action." };
  }

  const context = await getUserManagementContext();
  if ("error" in context) return { error: context.error };
  if (userId === context.actorId) {
    return { error: "You cannot ban or unban your own account." };
  }

  const { data: targetRole, error: roleError } = await context.admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify target account before ban:", roleError.message);
    return { error: "Could not verify the account before changing its access." };
  }
  if (targetRole?.role === "founder") {
    return { error: "Founder accounts can only be changed by a developer through SQL." };
  }
  if (context.actorRole === "admin" && targetRole?.role === "admin") {
    return { error: "Admins cannot ban or unban another Admin." };
  }

  const [{ data: targetAccess, error: accessError }, { data: targetAuth, error: authError }] =
    await Promise.all([
      context.admin
        .from("user_account_access")
        .select("status, suspended_before_ban")
        .eq("user_id", userId)
        .maybeSingle(),
      context.admin.auth.admin.getUserById(userId),
    ]);
  if (accessError) {
    console.error("Could not load target account service status:", accessError.message);
    return { error: "Could not load the account service status. Apply the user-platform-access SQL migration." };
  }
  if (authError) {
    console.error("Could not load target account auth status:", authError.message);
    return { error: "Could not verify the account before changing its access." };
  }

  let restoredStatus: "active" | "suspended" = "active";
  if (decision === "ban") {
    if (targetAccess?.status === "banned") return { error: "This account is already banned." };

    const { error: statusError } = await context.supabase.rpc(
      "admin_set_user_account_access",
      { p_user_id: userId, p_decision: "ban" }
    );
    if (statusError) {
      console.error("Could not mark account as banned:", statusError.message);
      if (statusError.code === "PGRST202" || statusError.code === "42883") {
        return {
          error: "User-management permissions are not configured. Apply user-management-permissions.sql.",
        };
      }
      return { error: "Could not ban this account." };
    }

    const { error: banError } = await context.admin.auth.admin.updateUserById(userId, {
      ban_duration: "none",
    });
    if (banError) {
      console.error("Could not preserve account sign-in while banning platform services:", banError.message);
      const { error: rollbackError } = targetAccess
        ? await context.admin
            .from("user_account_access")
            .update({
              status: targetAccess.status,
              suspended_before_ban: targetAccess.suspended_before_ban,
            })
            .eq("user_id", userId)
        : await context.admin.from("user_account_access").delete().eq("user_id", userId);
      if (rollbackError) {
        console.error("Could not roll back account ban status:", rollbackError.message);
      }
      return { error: "Could not ban this account while preserving sign-in access." };
    }
  } else {
    if (targetAccess?.status !== "banned" && !targetAuth.user.banned_until) {
      return { error: "This account is not banned." };
    }

    const { data: nextStatus, error: statusError } = await context.supabase.rpc(
      "admin_set_user_account_access",
      { p_user_id: userId, p_decision: "unban" }
    );
    if (statusError) {
      console.error("Could not restore account service status after removing platform ban:", statusError.message);
      if (statusError.code === "PGRST202" || statusError.code === "42883") {
        return {
          error: "User-management permissions are not configured. Apply user-management-permissions.sql.",
        };
      }
      return { error: "Could not restore service access. The platform ban remains in place." };
    }
    restoredStatus = nextStatus === "suspended" ? "suspended" : "active";

    const { error: authUnbanError } = await context.admin.auth.admin.updateUserById(userId, {
      ban_duration: restoredStatus === "suspended" ? "876000h" : "none",
    });
    if (authUnbanError) {
      console.error("Could not restore account sign-in status:", authUnbanError.message);
      const { error: rollbackError } = targetAccess
        ? await context.admin
            .from("user_account_access")
            .update({
              status: targetAccess.status,
              suspended_before_ban: targetAccess.suspended_before_ban,
            })
            .eq("user_id", userId)
        : await context.admin.from("user_account_access").delete().eq("user_id", userId);
      if (rollbackError) {
        console.error("Could not reinstate platform ban after sign-in restore failed:", rollbackError.message);
      }
      return { error: "Could not remove the platform ban. Please try again." };
    }
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return {
    success:
      decision === "ban"
        ? "Platform ban applied. The user can still sign in."
        : restoredStatus === "suspended"
          ? "Platform ban removed. The prior suspension remains active."
          : "Platform ban removed. Account access has been restored.",
  };
}

export async function updateUserEmailAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  const email = readText(formData, "email");
  if (!isUuid(userId)) return { error: "Invalid user account." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };

  const { data: targetRole, error: roleError } = await context.admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify target account before email update:", roleError.message);
    return { error: "Could not verify the account before changing its email." };
  }
  if (targetRole?.role === "founder") {
    if (userId !== context.actorId) {
      return { error: "Founder account details can only be changed by the Founder." };
    }
  }

  const { error } = await context.admin.auth.admin.updateUserById(userId, { email });
  if (error) {
    console.error("Could not request an account email change:", error.message);
    return { error: "Could not update the account email. Please verify the new address and try again." };
  }

  revalidatePath("/admin/users");
  return {
    success: "Email change requested. Supabase may require confirmation at the new address.",
  };
}

export async function updateUserPasswordAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  const passwordValue = formData.get("password");
  const password = typeof passwordValue === "string" ? passwordValue : "";
  if (!isUuid(userId)) return { error: "Invalid user account." };
  if (password.length < 8 || password.length > 128) {
    return { error: "Password must be between 8 and 128 characters." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };

  const { data: targetRole, error: roleError } = await context.admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify target account before password update:", roleError.message);
    return { error: "Could not verify the account before changing its password." };
  }
  if (targetRole?.role === "founder" && userId !== context.actorId) {
    return { error: "Founder account credentials can only be changed by the Founder." };
  }

  const { error } = await context.admin.auth.admin.updateUserById(userId, { password });
  if (error) {
    console.error("Could not update account password:", error.message);
    return { error: "Could not update the account password. Please try again." };
  }

  revalidatePath("/admin/users");
  return { success: "Account password updated." };
}

export async function updateUserProfileAction(
  _previousState: UserManagementState,
  formData: FormData
): Promise<UserManagementState> {
  const userId = readText(formData, "user_id");
  if (!isUuid(userId)) return { error: "Invalid user account." };

  const teamName = readText(formData, "team_name");
  const teamTag = readText(formData, "team_tag");
  const socialLink = readText(formData, "social_link");
  if (teamName.length > 120 || teamTag.length > 32) {
    return { error: "Team name or tag is too long." };
  }
  if (socialLink.length > 2048) return { error: "Team social link is too long." };
  if (socialLink) {
    try {
      const url = new URL(socialLink);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { error: "Enter a valid team social link." };
      }
    } catch {
      return { error: "Enter a valid team social link." };
    }
  }

  const playerSlots = formData.getAll("player_slot");
  const players: {
    slot: number;
    full_name: string;
    game_uid: string;
    in_game_name: string;
    role: string;
    whatsapp_number: string;
    email: string;
  }[] = [];
  const seenSlots = new Set<number>();
  for (const rawSlot of playerSlots) {
    if (typeof rawSlot !== "string" || !/^[1-5]$/.test(rawSlot)) {
      return { error: "Invalid player slot in the submitted profile." };
    }
    const slot = Number(rawSlot);
    if (seenSlots.has(slot)) return { error: "Duplicate player slot." };
    seenSlots.add(slot);

    const prefix = `player_${slot}_`;
    const player = {
      slot,
      full_name: readText(formData, `${prefix}full_name`),
      game_uid: readText(formData, `${prefix}game_uid`),
      in_game_name: readText(formData, `${prefix}in_game_name`),
      role: readText(formData, `${prefix}role`),
      whatsapp_number: readText(formData, `${prefix}whatsapp_number`),
      email: readText(formData, `${prefix}email`),
    };
    if (
      player.full_name.length > 120 ||
      player.game_uid.length > 100 ||
      player.in_game_name.length > 120 ||
      player.whatsapp_number.length > 40 ||
      player.email.length > 254 ||
      (player.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(player.email)) ||
      (player.role && !PLAYER_ROLES.some((role) => role === player.role))
    ) {
      return { error: `Invalid details for player in roster slot ${slot}.` };
    }
    players.push(player);
  }

  const manager = {
    full_name: readText(formData, "manager_full_name"),
    whatsapp_number: readText(formData, "manager_whatsapp_number"),
    phone_number: readText(formData, "manager_phone_number"),
    email: readText(formData, "manager_email"),
  };
  if (
    manager.full_name.length > 120 ||
    manager.whatsapp_number.length > 40 ||
    manager.phone_number.length > 40 ||
    manager.email.length > 254 ||
    (manager.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(manager.email))
  ) {
    return { error: "Invalid manager profile details." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };
  const { error } = await context.admin.rpc("admin_update_user_profile", {
    p_owner_id: userId,
    p_team_name: teamName || null,
    p_team_tag: teamTag || null,
    p_social_link: socialLink || null,
    p_players: players,
    p_manager: Object.values(manager).some(Boolean) ? manager : {},
  });
  if (error) {
    console.error("Could not update user profile:", error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return {
        error: "Profile editing is not configured. Apply the admin-user-management SQL migration.",
      };
    }
    return { error: "Could not update this profile. Refresh the page and try again." };
  }

  revalidatePath("/admin/users");
  revalidatePath("/profile");
  return { success: "Profile updated." };
}

