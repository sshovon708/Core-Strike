"use server";

import { createClient } from "@/lib/supabase/server";

export type ContactFormState = {
  error?: string;
  success?: string;
};

function readText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function submitContactMessageAction(
  _previousState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  const name = readText(formData, "name");
  const email = readText(formData, "email");
  const whatsapp = readText(formData, "whatsapp");
  const subject = readText(formData, "subject");
  const message = readText(formData, "message");

  if (!name || name.length > 100) {
    return { error: "Enter your name using no more than 100 characters." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!whatsapp || whatsapp.length > 40 || !/^[+()\d\s.-]+$/.test(whatsapp)) {
    return { error: "Enter a valid WhatsApp number." };
  }
  if (!subject || subject.length > 160) {
    return { error: "Enter a subject using no more than 160 characters." };
  }
  if (!message || message.length > 5000) {
    return { error: "Enter a message using no more than 5,000 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_contact_message", {
    p_name: name,
    p_email: email,
    p_whatsapp: whatsapp,
    p_subject: subject,
    p_message: message,
  });

  if (error) {
    console.error("Could not save contact form submission:", error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return {
        error: "Contact messages are not configured yet. Apply the contact messages SQL migration.",
      };
    }
    if (error.message.includes("Please wait before submitting")) {
      return {
        error: "Please wait a few minutes before sending another message with this email.",
      };
    }
    return { error: "Your message could not be submitted. Please try again later." };
  }

  return { success: "Your message has been sent to the Core Strike team." };
}
