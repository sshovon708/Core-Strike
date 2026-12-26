"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type DeleteContactMessageState = {
  error?: string;
};

export async function deleteContactMessageAction(
  _previousState: DeleteContactMessageState,
  formData: FormData
): Promise<DeleteContactMessageState> {
  const messageId = formData.get("message_id");
  if (
    typeof messageId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      messageId
    )
  ) {
    return { error: "Invalid contact message." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    if (authError) {
      console.error("Could not verify contact message deletion session:", authError.message);
    }
    return { error: "Sign in with a Founder account to delete messages." };
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Could not verify contact message deletion role:", roleError.message);
    return { error: "Unable to verify permission to delete this message." };
  }
  if (role?.role !== "founder") {
    return { error: "Only the Founder can delete contact messages." };
  }

  const { data, error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", messageId)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("Could not delete contact message:", error.message);
    return { error: "Could not delete this message. Please try again." };
  }
  if (!data) return { error: "This message no longer exists." };

  revalidatePath("/admin/contact-messages");
  revalidatePath("/admin");
  return {};
}
