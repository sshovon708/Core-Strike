import { redirect } from "next/navigation";
import { PROFILE_IMAGE_BUCKET } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export async function getOwnProfileData() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error("Could not verify the profile page session:", authError.message);
    redirect("/sign-in");
  }
  if (!user) redirect("/sign-in");

  const { data: team, error: teamError } = await supabase
    .from("teams")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (teamError) {
    console.error("Could not load the team profile:", teamError.message);
    throw new Error(
      "Unable to load your profile. Confirm that the profile SQL has been run in Supabase."
    );
  }

  const [playersResult, managerResult] = team
    ? await Promise.all([
        supabase.from("players").select("*").eq("team_id", team.id).order("slot"),
        supabase.from("managers").select("*").eq("team_id", team.id).maybeSingle(),
      ])
    : [{ data: [], error: null }, { data: null, error: null }];

  if (playersResult.error) {
    console.error("Could not load the player profiles:", playersResult.error.message);
    throw new Error("Unable to load the player profiles. Please try again.");
  }
  if (managerResult.error) {
    console.error("Could not load the manager profile:", managerResult.error.message);
    throw new Error("Unable to load the manager profile. Please try again.");
  }

  const players = playersResult.data ?? [];
  const imagePaths = [
    ...(team?.logo_path ? [["logo", team.logo_path] as const] : []),
    ...players.flatMap((player) =>
      player.image_path ? [[`player${player.slot}`, player.image_path] as const] : []
    ),
  ];
  const imageEntries = await Promise.all(
    imagePaths.map(async ([key, path]) => {
      const { data, error } = await supabase.storage
        .from(PROFILE_IMAGE_BUCKET)
        .createSignedUrl(path, 60 * 60);
      if (error) {
        console.error(`Could not create the ${key} image URL:`, error.message);
        return [key, undefined] as const;
      }
      return [key, data.signedUrl] as const;
    })
  );

  const imageUrls: Record<string, string> = {};
  for (const [key, url] of imageEntries) {
    if (url) imageUrls[key] = url;
  }

  return {
    user,
    team,
    players,
    manager: managerResult.data,
    imageUrls,
  };
}
