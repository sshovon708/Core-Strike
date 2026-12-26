"use server";

import { revalidatePath } from "next/cache";
import { isImageUploadSizeError, MAX_IMAGE_UPLOAD_BYTES } from "@/lib/image-upload";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type HomepageSlideActionState = {
  error?: string;
  success?: string;
};

const HOMEPAGE_SLIDE_BUCKET = "homepage-slides";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function getFounderContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    if (authError) {
      console.error("Could not verify homepage slider session:", authError.message);
    }
    return { error: "Sign in with the Founder account to manage homepage slides." } as const;
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify homepage slider role:", roleError.message);
    return { error: "Unable to verify homepage slider access." } as const;
  }
  if (role?.role !== "founder") {
    return { error: "Only the Founder can manage homepage slides." } as const;
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      error: "Homepage slider uploads require SUPABASE_SERVICE_ROLE_KEY on the server.",
    } as const;
  }

  return { supabase, admin } as const;
}

function revalidateHomepageSlides() {
  revalidatePath("/");
  revalidatePath("/admin/homepage/slides");
}

export async function addHomepageSlideAction(
  _previousState: HomepageSlideActionState,
  formData: FormData
): Promise<HomepageSlideActionState> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an image for the slide." };
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { error: "Slide image size must be 100 KB or less." };
  }
  const extension = EXTENSION_BY_TYPE[file.type];
  if (!extension) {
    return { error: "Choose a PNG, JPEG, or WebP image." };
  }

  const destinationUrl = readText(formData, "destination_url");
  if (!destinationUrl || destinationUrl.length > 2048) {
    return { error: "Enter a destination URL up to 2048 characters." };
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(destinationUrl);
  } catch {
    return { error: "Enter a valid destination URL beginning with http:// or https://." };
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return { error: "Destination links must use http:// or https://." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };

  const imagePath = `slides/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await context.admin.storage
    .from(HOMEPAGE_SLIDE_BUCKET)
    .upload(imagePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  if (uploadError) {
    console.error("Could not upload homepage slide image:", uploadError.message);
    return {
      error: isImageUploadSizeError(uploadError.message)
        ? "Slide image size must be 100 KB or less."
        : `Could not upload the slide image: ${uploadError.message}`,
    };
  }

  const { error: createError } = await context.supabase.rpc("create_homepage_slide", {
    p_image_path: imagePath,
    p_destination_url: parsedUrl.toString(),
  });
  if (createError) {
    console.error("Could not save homepage slide:", createError.message);
    const { error: cleanupError } = await context.admin.storage
      .from(HOMEPAGE_SLIDE_BUCKET)
      .remove([imagePath]);
    if (cleanupError) {
      console.error("Could not clean up an unsaved homepage slide image:", cleanupError.message);
      return {
        error: `Slide could not be saved (${createError.code ?? "database error"}): ${createError.message}. Its uploaded image may need manual cleanup.`,
      };
    }
    return {
      error: `Slide could not be saved (${createError.code ?? "database error"}): ${createError.message}`,
    };
  }

  revalidateHomepageSlides();
  return { success: "Homepage slide added and activated." };
}

export async function manageHomepageSlideAction(
  _previousState: HomepageSlideActionState,
  formData: FormData
): Promise<HomepageSlideActionState> {
  const slideId = readText(formData, "slide_id");
  const operation = readText(formData, "operation");
  if (!UUID_PATTERN.test(slideId)) return { error: "Invalid homepage slide." };
  if (!["activate", "deactivate", "move-up", "move-down", "delete"].includes(operation)) {
    return { error: "Choose a valid slide action." };
  }

  const context = await getFounderContext();
  if ("error" in context) return { error: context.error };

  if (operation === "delete") {
    const { data: imagePath, error: deleteError } = await context.supabase.rpc(
      "delete_homepage_slide",
      { p_slide_id: slideId }
    );
    if (deleteError) {
      console.error("Could not delete homepage slide:", deleteError.message);
      return {
        error: `Slide could not be deleted (${deleteError.code ?? "database error"}): ${deleteError.message}`,
      };
    }
    if (!imagePath) {
      return { error: "Slide record was deleted but no image path was returned for cleanup." };
    }

    const { error: storageError } = await context.admin.storage
      .from(HOMEPAGE_SLIDE_BUCKET)
      .remove([imagePath]);
    revalidateHomepageSlides();
    if (storageError) {
      console.error("Could not remove homepage slide image:", storageError.message);
      return {
        error: `Slide was removed, but its storage image could not be deleted: ${storageError.message}`,
      };
    }
    return { success: "Homepage slide deleted." };
  }

  if (operation === "activate" || operation === "deactivate") {
    const { error } = await context.supabase.rpc("set_homepage_slide_active", {
      p_slide_id: slideId,
      p_is_active: operation === "activate",
    });
    if (error) {
      console.error("Could not update homepage slide activation:", error.message);
      return {
        error: `Slide activation could not be updated (${error.code ?? "database error"}): ${error.message}`,
      };
    }
    revalidateHomepageSlides();
    return {
      success: operation === "activate" ? "Homepage slide activated." : "Homepage slide deactivated.",
    };
  }

  const { error } = await context.supabase.rpc("move_homepage_slide", {
    p_slide_id: slideId,
    p_direction: operation === "move-up" ? "up" : "down",
  });
  if (error) {
    console.error("Could not reorder homepage slides:", error.message);
    return {
      error: `Slide order could not be updated (${error.code ?? "database error"}): ${error.message}`,
    };
  }
  revalidateHomepageSlides();
  return { success: "Homepage slide order updated." };
}
