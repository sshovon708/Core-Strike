import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminHomepageSlides from "@/components/admin-homepage-slides";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  AdminPageHeading,
  AdminUiNotice,
} from "@/components/admin-workspace-ui";

export const metadata: Metadata = {
  title: "Homepage Slider | Core Strike Admin",
};

export const instant = false;

export default async function AdminSlidesPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: role, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user?.id ?? "")
    .maybeSingle();

  if (error) {
    console.error("Could not verify homepage slider access:", error.message);
    throw new Error("Unable to verify homepage content access.");
  }
  if (role?.role !== "founder") redirect("/admin");

  const heading = (
    <AdminPageHeading
      title="Advertisement slider"
      description="Manage homepage slide order, destination links, images, and visibility."
    />
  );
  const adminClient = createAdminClient();
  if (!adminClient) {
    return (
      <div className="mx-auto max-w-5xl">
        {heading}
        <AdminUiNotice>
          Slide uploads require <code>SUPABASE_SERVICE_ROLE_KEY</code> in the server
          environment. Keep this key server-only, then restart the app.
        </AdminUiNotice>
      </div>
    );
  }

  const { data: slideRows, error: slidesError } = await supabase
    .from("homepage_slides")
    .select("id, image_path, destination_url, position, is_active")
    .order("position");
  if (slidesError) {
    console.error("Could not load homepage slides for administration:", slidesError.message);
  }

  return (
    <div className="mx-auto max-w-5xl">
      {heading}
      {slidesError ? (
        <AdminUiNotice>
          Homepage slides are not configured. Run{" "}
          <code>supabase/migrations/misc/202611180015_misc_homepage_slides.sql</code> in the Supabase SQL Editor,
          then refresh this page.
        </AdminUiNotice>
      ) : (
        <AdminHomepageSlides
          slides={(slideRows ?? []).map((slide) => ({
            ...slide,
            image_url: adminClient.storage
              .from("homepage-slides")
              .getPublicUrl(slide.image_path).data.publicUrl,
          }))}
        />
      )}
    </div>
  );
}
