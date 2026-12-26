"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { manageTournamentAction } from "@/app/admin/tournaments/new/actions";

type ManagementAction = "publish" | "cancel" | "delete-draft" | "archive-cancelled";

type Props = {
  id: string;
  status: string;
  role: "founder" | "admin" | "moderator";
};

export default function TournamentManagementActions({
  id,
  status,
  role,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<ManagementAction | null>(null);

  useEffect(() => {
    if (!confirmation || pending) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmation(null);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmation, pending]);

  function run() {
    if (!confirmation) return;
    const action = confirmation;
    startTransition(async () => {
      const result = await manageTournamentAction(action, id);
      if (result.error) {
        setError(result.error);
        setConfirmation(null);
        return;
      }
      setConfirmation(null);
      router.refresh();
    });
  }

  const confirmationCopy = confirmation
    ? {
        publish: {
          title: "Open this draft tournament?",
          message: "It will become visible in the public tournament listing.",
          confirm: "Open tournament",
        },
        cancel: {
          title: "Cancel this tournament?",
          message: "Entry fees will be refunded to registered teams, and the tournament will be hidden from the public listing.",
          confirm: "Cancel tournament",
        },
        "delete-draft": {
          title: "Delete this draft tournament?",
          message: "This action cannot be undone.",
          confirm: "Delete draft",
        },
        "archive-cancelled": {
          title: "Delete this cancelled tournament?",
          message: "It will move to the archive, and its serial number and history will be preserved.",
          confirm: "Delete tournament",
        },
      }[confirmation]
    : null;

  return (
    <div className="mt-4 sm:mt-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {status === "cancelled" ? (
          (role === "admin" || role === "founder") && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setError("");
                setConfirmation("archive-cancelled");
              }}
              aria-label="Delete cancelled tournament"
              title="Delete"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/20 text-red-300 transition hover:border-red-500/40 hover:bg-red-500/[0.08] disabled:opacity-50"
            >
              <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 20 20" fill="none">
                <path d="M3.5 8.5h13v7.75H3.5V8.5Zm-1.25 0L10 3.75l7.75 4.75M7.5 11.5h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )
        ) : (
          <>
            <Link
              href={`/admin/tournament-lists/control/${id}`}
              aria-label="Tournament Control Room"
              title="Tournament Control Room"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/[0.06] text-sky-200 transition hover:border-sky-500/45 hover:bg-sky-500/[0.1]"
            >
              <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M3 9h18M7.5 13h.01M7.5 16h.01M11 13h.01M11 16h.01M15 13h2.5v3H15z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link
              href={`/admin/tournaments/${id}/edit`}
              aria-label="Edit"
              title="Edit"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-orange-500/25 bg-orange-500/[0.07] text-orange-200 transition hover:border-orange-500/50 hover:bg-orange-500/[0.12]"
            >
              <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 20 20" fill="none">
                <path d="m12.9 3.6 3.5 3.5M4 16l3.2-.7L16 6.5a1.7 1.7 0 0 0-2.4-2.4l-8.8 8.8L4 16Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            {(role === "admin" || role === "founder" || role === "moderator") &&
              status === "draft" && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setError("");
                    setConfirmation("publish");
                  }}
                  aria-label="Open tournament"
                  title="Open tournament"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-200 transition hover:border-emerald-500/40 hover:bg-emerald-500/[0.1] disabled:opacity-50"
                >
                  <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="none">
                    <path d="m8 12.5 2.5 2.5 5.5-6M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            {status === "draft" && (role === "admin" || role === "founder") && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError("");
                  setConfirmation("delete-draft");
                }}
                aria-label="Delete draft"
                title="Delete draft"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/20 text-red-300 transition hover:border-red-500/40 hover:bg-red-500/[0.08] disabled:opacity-50"
              >
                <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 20 20" fill="none">
                  <path d="M3.75 5.5h12.5M8 5.5V3.75h4V5.5m2.5 0-.65 10.1a1.5 1.5 0 0 1-1.5 1.4h-4.7a1.5 1.5 0 0 1-1.5-1.4L5.5 5.5m2.75 3v5m3.5-5v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {(role === "admin" || role === "founder") &&
              ["open", "full", "closed"].includes(status) && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError("");
                  setConfirmation("cancel");
                }}
                aria-label="Cancel tournament"
                title="Cancel tournament"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-foreground/65 transition hover:border-white/20 hover:bg-white/[0.04] disabled:opacity-50"
              >
                <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 20 20" fill="none">
                  <path d="m6 6 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
              )}
          </>
        )}
        {pending && <span className="text-xs text-foreground/45">Working...</span>}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {error}
        </p>
      )}
      {confirmation && confirmationCopy && typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
            onClick={(event) => {
              if (event.target === event.currentTarget && !pending) {
                setConfirmation(null);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby={`tournament-confirm-title-${id}`}
              aria-describedby={`tournament-confirm-description-${id}`}
              className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-zinc-950 p-5 shadow-2xl shadow-black/50 sm:p-6"
            >
              <h2
                id={`tournament-confirm-title-${id}`}
                className="text-lg font-bold text-foreground"
              >
                {confirmationCopy.title}
              </h2>
              <p
                id={`tournament-confirm-description-${id}`}
                className="mt-2 text-sm leading-6 text-foreground/65"
              >
                {confirmationCopy.message}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmation(null)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/75 transition hover:bg-white/[0.05] disabled:opacity-50"
                >
                  Go back
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={run}
                  className="rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:cursor-wait disabled:opacity-60"
                >
                  {pending ? "Working..." : confirmationCopy.confirm}
                </button>
              </div>
            </section>
          </div>,
          document.body
        )}
    </div>
  );
}
