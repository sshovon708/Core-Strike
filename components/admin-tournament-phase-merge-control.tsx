"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  createTournamentPhaseMergeAction,
  updateTournamentPhaseMergeAction,
  type TournamentPhaseMergeRecord,
} from "@/app/admin/control/actions";
import type {
  TournamentGroupRecord,
  TournamentRegistrationAssignment,
} from "@/components/admin-tournament-group-control";
import AdminTournamentGroupResults, {
  type TournamentGroupPublishedResults,
} from "@/components/admin-tournament-group-results";
import { adminButtonClass, adminFieldClass } from "@/components/admin-workspace-ui";

export type TournamentPhaseStandings = {
  complete: boolean;
  advancing_slots: number;
  standings: NonNullable<TournamentGroupPublishedResults["standings"]>;
};

function toDhakaDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export default function AdminTournamentPhaseMergeControl({
  tournamentId,
  phaseId,
  groups,
  registrations,
  merges,
  publishedResultsByMerge,
  phaseStandings,
}: {
  tournamentId: string;
  phaseId: string;
  groups: TournamentGroupRecord[];
  registrations: TournamentRegistrationAssignment[];
  merges: TournamentPhaseMergeRecord[];
  publishedResultsByMerge: Record<string, TournamentGroupPublishedResults>;
  phaseStandings: TournamentPhaseStandings;
}) {
  const router = useRouter();
  const [groupAId, setGroupAId] = useState(groups[0]?.id ?? "");
  const [groupBId, setGroupBId] = useState(groups[1]?.id ?? "");
  const [mergeName, setMergeName] = useState(`Merge Group ${merges.length + 1}`);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const expectedMergeCount = (groups.length * (groups.length - 1)) / 2;

  function createMerge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await createTournamentPhaseMergeAction(
        tournamentId,
        phaseId,
        groupAId,
        groupBId,
        mergeName
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setMergeName(`Merge Group ${merges.length + 2}`);
      router.refresh();
    });
  }

  return (
    <section className="mt-6 rounded-xl border border-sky-400/15 bg-sky-400/[0.025] p-4 sm:p-5">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-200/65">
          League match pairings
        </p>
        <h3 className="mt-1 text-base font-bold text-foreground">Merge groups</h3>
        <p className="mt-1 text-xs leading-5 text-foreground/45">
          Each merge combines two 6-team League groups into one 12-team match pool. Enter every match for each pairing; the 18-team League table is published only after all merge groups have results.
        </p>
        <p className="mt-2 text-[11px] text-sky-100/55">
          {merges.length}/{expectedMergeCount} group pairings configured. Every unique pair is required before the League result advances.
        </p>
      </div>

      <form onSubmit={createMerge} className="mt-4 grid gap-3 rounded-lg border border-white/[0.07] bg-black/20 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="text-xs font-medium text-foreground/55">
          First group
          <select
            required
            value={groupAId}
            onChange={(event) => setGroupAId(event.target.value)}
            className={adminFieldClass}
          >
            <option value="">Select a group</option>
            {groups.map((group) => <option key={group.id} value={group.id}>{group.group_name}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-foreground/55">
          Second group
          <select
            required
            value={groupBId}
            onChange={(event) => setGroupBId(event.target.value)}
            className={adminFieldClass}
          >
            <option value="">Select a group</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id} disabled={group.id === groupAId}>
                {group.group_name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-foreground/55">
          Merge group name
          <input
            required
            maxLength={80}
            value={mergeName}
            onChange={(event) => setMergeName(event.target.value)}
            className={adminFieldClass}
          />
        </label>
        <button type="submit" disabled={pending || groups.length < 2 || merges.length >= expectedMergeCount} className={adminButtonClass}>
          {pending ? "Creating..." : "Create merge"}
        </button>
        {error && <p role="alert" className="text-xs text-red-300 sm:col-span-4">{error}</p>}
      </form>

      {phaseStandings.complete ? (
        <div className="mt-5 overflow-x-auto rounded-lg border border-emerald-400/15">
          <div className="border-b border-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200">
            Final League standings · top {phaseStandings.advancing_slots} advance to Final
          </div>
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-white/[0.035] text-foreground/50">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Team</th>
                <th className="px-3 py-2 text-right">Placement</th>
                <th className="px-3 py-2 text-right">Kills</th>
                <th className="px-3 py-2 text-right">Booyahs</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {phaseStandings.standings.map((standing) => (
                <tr key={standing.registration_id} className="border-t border-white/[0.06] text-foreground/75">
                  <td className="px-3 py-2 font-semibold">{standing.rank}</td>
                  <td className="max-w-[180px] truncate px-3 py-2">{standing.team_name}</td>
                  <td className="px-3 py-2 text-right">{standing.position_points}</td>
                  <td className="px-3 py-2 text-right">{standing.kill_points}</td>
                  <td className="px-3 py-2 text-right">{standing.booyah_count}</td>
                  <td className="px-3 py-2 text-right font-bold text-orange-200">{standing.total_points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-amber-400/10 bg-amber-400/[0.035] px-3 py-2 text-xs text-amber-100/65">
          The combined 18-team result card will appear when every merge group has at least one published match.
        </p>
      )}

      {merges.length ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {merges.map((merge) => (
            <MergeCard
              key={merge.id}
              tournamentId={tournamentId}
              merge={merge}
              registrations={registrations.filter(
                (registration) => registration.phase_id === phaseId
                  && [merge.group_a_id, merge.group_b_id].includes(registration.group_id ?? "")
              )}
              publishedResults={publishedResultsByMerge[merge.id] ?? { matches: [] }}
            />
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-foreground/40">Create each required group pairing above.</p>
      )}
    </section>
  );
}

function MergeCard({
  tournamentId,
  merge,
  registrations,
  publishedResults,
}: {
  tournamentId: string;
  merge: TournamentPhaseMergeRecord;
  registrations: TournamentRegistrationAssignment[];
  publishedResults: TournamentGroupPublishedResults;
}) {
  const router = useRouter();
  const [name, setName] = useState(merge.merge_name);
  const [scheduledAt, setScheduledAt] = useState(toDhakaDateTime(merge.scheduled_at));
  const [roomId, setRoomId] = useState(merge.room_id ?? "");
  const [roomPassword, setRoomPassword] = useState(merge.room_password ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaved(false);
    startTransition(async () => {
      const result = await updateTournamentPhaseMergeAction(
        tournamentId,
        merge.id,
        name,
        scheduledAt,
        roomId,
        roomPassword
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <article className="min-w-0 rounded-xl border border-white/[0.08] bg-black/20 p-4">
      <h4 className="text-sm font-bold text-foreground">{merge.merge_name}</h4>
      <p className="mt-1 text-xs text-sky-100/65">
        {merge.group_a_name} vs {merge.group_b_name} · {registrations.length}/12 teams
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {registrations.map((registration) => (
          <span key={registration.registration_id} className="rounded-full border border-white/[0.07] px-2 py-1 text-[10px] text-foreground/65">
            {registration.team_name}
          </span>
        ))}
      </div>
      <form onSubmit={save} className="mt-4 space-y-3">
        <label className="block text-xs font-medium text-foreground/55">
          Merge group name
          <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className={adminFieldClass} />
        </label>
        <label className="block text-xs font-medium text-foreground/55">
          Match date & time (Bangladesh time)
          <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className={adminFieldClass} />
        </label>
        <label className="block text-xs font-medium text-foreground/55">
          Custom room ID
          <input autoComplete="off" maxLength={120} value={roomId} onChange={(event) => setRoomId(event.target.value)} className={adminFieldClass} />
        </label>
        <label className="block text-xs font-medium text-foreground/55">
          Room password
          <input autoComplete="new-password" maxLength={120} value={roomPassword} onChange={(event) => setRoomPassword(event.target.value)} className={adminFieldClass} />
        </label>
        <button type="submit" disabled={pending} className={adminButtonClass}>
          {pending ? "Saving..." : "Save merge setup"}
        </button>
        {saved && <p role="status" className="text-xs text-emerald-300">Merge group saved.</p>}
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      </form>
      <AdminTournamentGroupResults
        tournamentId={tournamentId}
        mergeId={merge.id}
        groupName={merge.merge_name}
        registrations={registrations}
        publishedResults={publishedResults}
      />
    </article>
  );
}
