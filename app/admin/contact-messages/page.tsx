import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import AdminContactMessageDeleteButton from "@/components/admin-contact-message-delete-button";
import { AdminPageHeading } from "@/components/admin-workspace-ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Contact Messages | Core Strike Admin",
};

export const instant = false;

const PAGE_SIZE = 20;

export default async function AdminContactMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await connection();
  const { page: pageParam } = await searchParams;
  const parsedPage = Number(pageParam);
  const pageNumber =
    Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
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
    console.error("Could not verify contact message access:", roleError.message);
    throw new Error("Unable to verify contact message access.");
  }
  if (role?.role !== "founder") redirect("/admin");

  const { data: messages, count, error: messagesError } = await supabase
    .from("contact_messages")
    .select("id, name, email, whatsapp, subject, message, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE - 1);

  if (messagesError) {
    console.error("Could not load contact messages:", messagesError.message);
    throw new Error(
      "Unable to load contact messages. Confirm the contact messages SQL migration has been applied."
    );
  }

  const pageCount = Math.ceil((count ?? 0) / PAGE_SIZE);
  if (pageCount > 0 && pageNumber > pageCount) {
    redirect(`/admin/contact-messages?page=${pageCount}`);
  }

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeading
        title="Contact messages"
        description="Review inbound support requests and respond through email or WhatsApp."
      />

      {messages.length === 0 ? (
        <div className="mt-8 rounded-lg border border-white/[0.08] bg-[#111217] p-6">
          <h2 className="font-semibold">No messages yet</h2>
          <p className="mt-1 text-sm text-foreground/50">
            New contact form submissions will appear here.
          </p>
        </div>
      ) : (
        <section className="admin-management-section mt-8">
          <header className="admin-management-section-header">
            <div>
              <p>Support inbox</p>
              <h2>{messages.length} message{messages.length === 1 ? "" : "s"} on this page</h2>
            </div>
            <span>Page {pageNumber} of {pageCount || 1}</span>
          </header>
          <div className="space-y-3">
          {messages.map((contactMessage) => (
            <article
              key={contactMessage.id}
              className="rounded-lg border border-white/[0.08] bg-[#111217] p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <h2 className="text-lg font-semibold">{contactMessage.subject}</h2>
                  <p className="mt-1 text-xs text-foreground/40">
                    {new Intl.DateTimeFormat("en-BD", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Dhaka",
                    }).format(new Date(contactMessage.created_at))}
                  </p>
                </div>
                <div className="flex items-start justify-between gap-3 sm:justify-end">
                  <p className="text-sm font-medium text-foreground/75 sm:pt-2">
                    {contactMessage.name}
                  </p>
                  {role.role === "founder" && (
                    <AdminContactMessageDeleteButton messageId={contactMessage.id} />
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <a
                  href={`mailto:${contactMessage.email}`}
                  className="break-all text-orange-200 underline decoration-orange-200/30 underline-offset-4 hover:decoration-orange-200"
                >
                  {contactMessage.email}
                </a>
                {contactMessage.whatsapp && (
                  <a
                    href={`https://wa.me/${contactMessage.whatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-foreground/65 transition hover:text-orange-200"
                  >
                    WhatsApp: {contactMessage.whatsapp}
                  </a>
                )}
              </div>

              <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-foreground/70">
                {contactMessage.message}
              </p>
            </article>
          ))}
          </div>
        </section>
      )}
      {pageCount > 1 && (
        <nav
          aria-label="Contact message pages"
          className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-5"
        >
          {pageNumber > 1 ? (
            <Link
              href={`/admin/contact-messages?page=${pageNumber - 1}`}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-200"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-foreground/45">
            Page {pageNumber} of {pageCount}
          </span>
          {pageNumber < pageCount ? (
            <Link
              href={`/admin/contact-messages?page=${pageNumber + 1}`}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-200"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
