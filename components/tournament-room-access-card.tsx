"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export type TournamentRoomAccess = {
  group_name: string;
  scheduled_at: string | null;
  room_id: string | null;
  room_password: string | null;
  team_names: string[];
  access_available: boolean;
};

function formatDhakaDateTime(value: string) {
  return new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  });
}

export default function TournamentRoomAccessCard({
  access,
  accesses,
  shortCategory,
  compact = false,
}: {
  access?: TournamentRoomAccess | null;
  accesses?: TournamentRoomAccess[];
  shortCategory: boolean;
  compact?: boolean;
}) {
  const resolvedAccesses = accesses ?? (access ? [access] : []);
  if (!resolvedAccesses.length) {
    return <TournamentRoomAccessItem access={null} shortCategory={shortCategory} compact={compact} />;
  }
  return (
    <div className={compact ? "space-y-3" : "space-y-5"}>
      {resolvedAccesses.map((item, index) => (
        <TournamentRoomAccessItem
          key={`${item.group_name}-${item.scheduled_at ?? index}`}
          access={item}
          shortCategory={shortCategory}
          compact={compact}
        />
      ))}
    </div>
  );
}

function TournamentRoomAccessItem({
  access,
  shortCategory,
  compact,
}: {
  access: TournamentRoomAccess | null;
  shortCategory: boolean;
  compact: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState("");

  useEffect(() => {
    if (!access?.scheduled_at || access.access_available) return;
    const revealAt = new Date(access.scheduled_at).getTime() - 10 * 60 * 1000;
    if (!Number.isFinite(revealAt) || Date.now() >= revealAt) return;

    const timer = window.setInterval(() => {
      if (Date.now() >= revealAt) router.refresh();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [access?.access_available, access?.scheduled_at, router]);

  async function copy(label: string, value: string) {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(""), 1800);
    } catch (error) {
      console.error("Could not copy tournament room details:", error);
      setCopyError("Copy was blocked by your browser. Select and copy the value manually.");
    }
  }

  return (
    <section className={compact
      ? "relative isolate overflow-hidden rounded-xl border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,0.04),rgba(8,145,178,0.025)_52%,rgba(249,115,22,0.035))] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
      : "relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.11] bg-[linear-gradient(145deg,#14161b_0%,#0b0c10_58%,#17100b_100%)] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.045)] sm:p-7"}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-300/75">
        Match room
      </p>
      <h2 className={compact ? "mt-1 text-sm font-bold text-foreground" : "mt-2 text-xl font-bold text-foreground sm:text-2xl"}>
        {access?.group_name ?? (shortCategory ? "Tournament room" : "Group assignment")}
      </h2>
      {access?.scheduled_at && (
        <p className="mt-2 text-sm text-foreground/55">
          Scheduled for {formatDhakaDateTime(access.scheduled_at)} (Bangladesh time)
        </p>
      )}

      {access?.access_available && access.room_id && access.room_password ? (
        <div className={compact ? "mt-3 grid gap-2" : "mt-5 grid gap-3 sm:grid-cols-2"}>
          {[
            ["Room ID", access.room_id],
            ["Room password", access.room_password],
          ].map(([label, value]) => (
            <div key={label} className={compact
              ? "min-w-0 rounded-lg border border-orange-400/15 bg-orange-400/[0.045] p-3"
              : "min-w-0 rounded-xl border border-orange-400/15 bg-orange-400/[0.045] p-4"}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{label}</p>
              <div className="mt-2 flex min-w-0 items-center gap-2">
                <code className="min-w-0 flex-1 break-all text-base font-semibold text-foreground">{value}</code>
                <button
                  type="button"
                  onClick={() => copy(label, value)}
                  className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
                >
                  {copied === label ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={compact
          ? "mt-3 rounded-lg border border-white/[0.07] bg-black/20 p-3"
          : "mt-5 rounded-xl border border-white/[0.07] bg-black/20 p-4"}>
          <p className="text-sm font-semibold text-foreground/75">
            Room details are not available yet.
          </p>
          <p className="mt-1 text-xs leading-5 text-foreground/45">
            {shortCategory
              ? "The tournament manager has not published the room ID and password."
              : access?.scheduled_at
                ? "The room ID and password will appear here 10 minutes before the match."
                : "Your group match time has not been scheduled yet."}
          </p>
        </div>
      )}
      {copyError && <p role="alert" className="mt-3 text-xs text-red-300">{copyError}</p>}

      {!compact && !shortCategory && access?.team_names.length ? (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/55">Group teams</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {access.team_names.map((name, index) => (
              <li key={`${name}-${index}`} className="rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-xs text-foreground/70">
                {name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
