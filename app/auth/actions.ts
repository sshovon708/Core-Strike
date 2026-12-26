"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export type AuthFormState = {
  error?: string;
  success?: boolean;
};

const initialError =
  "Authentication is not configured. Add the Supabase URL and anon key to your environment.";

function getCredentials(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return { error: "Enter a valid email address." } as const;
  }

  if (typeof password !== "string" || password.length === 0) {
    return { error: "Enter your password." } as const;
  }

  return { email: email.trim(), password } as const;
}

export async function signInAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  if (!getSupabaseConfig()) {
    return { error: initialError };
  }

  const credentials = getCredentials(formData);
  if ("error" in credentials) {
    return credentials;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(credentials);

  if (error) {
    console.error("Supabase sign-in failed:", error.message);
    return { error: "Unable to sign in with those credentials. Check your email and password." };
  }

  const { data: accountAccess, error: accountAccessError } = await supabase
    .from("user_account_access")
    .select("status")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (accountAccessError) {
    console.error("Could not verify account access after sign-in:", accountAccessError.message);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not sign out after account access verification failed:", signOutError.message);
    }
    return { error: "Unable to verify account access. Please try again later." };
  }
  if (accountAccess?.status === "suspended") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not sign out a suspended account:", signOutError.message);
    }
    return { error: "This account is suspended and cannot sign in. Contact support for help." };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function signUpAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  if (!getSupabaseConfig()) {
    return { error: initialError };
  }

  const credentials = getCredentials(formData);
  if ("error" in credentials) {
    return credentials;
  }

  const confirmPassword = formData.get("confirmPassword");
  if (
    typeof confirmPassword !== "string" ||
    confirmPassword.length === 0 ||
    confirmPassword !== credentials.password
  ) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(credentials);

  if (error) {
    console.error("Supabase sign-up failed:", error.message);
    return { error: "Unable to create an account with those details." };
  }

  if (!data.session) {
    console.error(
      "Supabase sign-up returned no session. Check that email confirmation is disabled."
    );
    return {
      error:
        "Your account was created, but automatic sign-in did not complete. Check that email confirmation is disabled in Supabase.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/profile/edit");
}
