"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FeaturedTournamentsState = {
  error?: string;
  success?: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function saveFeaturedTournamentsAction(
  _previousState: FeaturedTournamentsState,
  formData: FormData
): Promise<FeaturedTournamentsState> {
  const tournamentIds: string[] = [];
  for (const value of formData.getAll("tournament_id")) {
    if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
      return { error: "The selected tournament list is invalid." };
    }
    tournamentIds.push(value);
  }
  if (tournamentIds.length > 5) {
    return { error: "You can feature up to five tournaments." };
  }
  if (new Set(tournamentIds).size !== tournamentIds.length) {
    return { error: "A tournament can only be selected once." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) {
      console.error("Could not verify the featured tournament session:", authError.message);
    }
    return { error: "Sign in with the Founder account to manage featured tournaments." };
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify featured tournament role:", roleError.message);
    return { error: "Unable to verify featured tournament access." };
  }
  if (role?.role !== "founder") {
    return { error: "Only the Founder can manage featured tournaments." };
  }

  const { error: saveError } = await supabase.rpc("save_featured_tournaments", {
    p_tournament_ids: tournamentIds,
  });
  if (saveError) {
    console.error("Could not save featured tournaments:", saveError.message);
    if (
      saveError.code === "PGRST202" ||
      saveError.message.toLowerCase().includes("schema cache")
    ) {
      return {
        error:
          "Supabase cannot find the save_featured_tournaments function in its API schema cache. Run NOTIFY pgrst, 'reload schema'; in the SQL Editor, then try again.",
      };
    }
    if (saveError.code === "42501") {
      return {
        error:
          "Supabase denied this save. Confirm the signed-in account has the Founder role and the migration granted function access.",
      };
    }
    if (saveError.message.includes("Selected tournaments must exist and not be cancelled")) {
      return { error: "Cancelled or deleted tournaments cannot be featured." };
    }
    return {
      error: `Featured tournaments could not be saved (${saveError.code ?? "database error"}): ${saveError.message}`,
    };
  }

  revalidatePath("/");
  revalidatePath("/admin/homepage/featured");
  return { success: "Featured tournaments updated." };
}
