"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  deleteTournamentPhaseAction,
  updateTournamentGroupAction,
  updateTournamentGrandFinalSetupAction,
  type TournamentPhaseMergeRecord,
} from "@/app/admin/control/actions";
import type { TournamentPhaseRecord } from "@/components/admin-tournament-phase-structure";
import AdminTournamentPhaseMergeControl, {
  type TournamentPhaseStandings,
} from "@/components/admin-tournament-phase-merge-control";
import AdminTournamentGroupResults, {
  type TournamentGroupPublishedResults,
} from "@/components/admin-tournament-group-results";
import { adminFieldClass } from "@/components/admin-workspace-ui";

export type TournamentGroupRecord = {
  id: string;
  phase_id: string | null;
  group_name: string;
  group_order: number;
  capacity: number;
  advancing_slots: number;
  scheduled_at: string | null;
  room_id: string | null;
  room_password: string | null;
  team_names: string[];
};

export type TournamentRegistrationAssignment = {
  registration_id: string;
  team_name: string;
  phase_id: string | null;
  group_id: string | null;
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
  return formatDateTimeInput(`${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`);
}

function formatDateTimeInput(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return "";
  const [, year, month, day, hourText, minute] = match;
  const hour = Number(hourText);
  const displayHour = String(hour % 12 || 12).padStart(2, "0");
  return `${day}/${month}/${year} ${displayHour}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
}

function parseDhakaDateTime(value: string) {
  if (!value.trim()) return "";
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value.trim());
  if (!match) return null;

  const [, dayText, monthText, yearText, hourText, minuteText, period] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year
    || parsedDate.getUTCMonth() !== month - 1
    || parsedDate.getUTCDate() !== day
    || hour < 1
    || hour > 12
    || minute > 59
  ) {
    return null;
  }

  const hour24 = (hour % 12) + (period.toUpperCase() === "PM" ? 12 : 0);
  return `${yearText}-${monthText}-${dayText}T${String(hour24).padStart(2, "0")}:${minuteText}`;
}

function getMatchCountdown(scheduledAt: string, now: number) {
  const remaining = new Date(scheduledAt).getTime() - now;
  if (!Number.isFinite(remaining)) return null;
  if (remaining <= 0) return "Match time reached";

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export default function AdminTournamentGroupControl({
  tournamentId,
  groups,
  phases,
  shortCategory,
  registrations = [],
  publishedResultsByGroup = {},
  mergesByPhase = {},
  publishedResultsByMerge = {},
  phaseStandingsById = {},
}: {
  tournamentId: string;
  groups: TournamentGroupRecord[];
  phases: TournamentPhaseRecord[];
  shortCategory: boolean;
  registrations?: TournamentRegistrationAssignment[];
  publishedResultsByGroup?: Record<string, TournamentGroupPublishedResults>;
  mergesByPhase?: Record<string, TournamentPhaseMergeRecord[]>;
  publishedResultsByMerge?: Record<string, TournamentGroupPublishedResults>;
  phaseStandingsById?: Record<string, TournamentPhaseStandings>;
}) {
  const unphasedGroups = groups.filter((group) => !group.phase_id);
  const initialQualifyPhase = [...phases]
    .filter((phase) => phase.phase_type === "qualify")
    .sort((a, b) => a.phase_order - b.phase_order)[0];
  const unassignedRegistrations = initialQualifyPhase
    ? registrations.filter(
        (registration) => registration.phase_id === initialQualifyPhase.id && !registration.group_id
      )
    : [];
  const phasesInFlow = [...phases].sort((left, right) => {
    if (left.phase_type === "grand_final") return 1;
    if (right.phase_type === "grand_final") return -1;
    return left.phase_order - right.phase_order;
  });
  const finalSourcePhase = phasesInFlow
    .filter((phase) => phase.phase_type !== "grand_final")
    .at(-1);
  const finalQualifiedCapacity = finalSourcePhase?.phase_type === "league"
    ? finalSourcePhase.advancing_slots
    : finalSourcePhase
      ? groups
        .filter((group) => group.phase_id === finalSourcePhase.id)
        .reduce((total, group) => total + group.advancing_slots, 0)
      : 0;
  const Container = shortCategory ? "section" : "div";

  return (
    <Container className={shortCategory
      ? "admin-management-section mt-6 xl:grid xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-stretch xl:gap-x-4"
      : "mt-6"}
    >
      {shortCategory && (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-300/75 xl:col-span-2">
            Room setup
          </p>
          <h2 className="mt-1 text-lg font-bold text-foreground xl:col-span-2">
            Tournament room
          </h2>
        </>
      )}

      {shortCategory ? (
        unphasedGroups.length ? (
          unphasedGroups.map((group) => (
            <GroupCard
              key={group.id}
              tournamentId={tournamentId}
              group={group}
              registrations={registrations.filter((registration) => registration.group_id === group.id)}
              phase={null}
              publishedResults={publishedResultsByGroup[group.id] ?? { matches: [], standings: [] }}
              shortFormat
            />
          ))
        ) : (
          <p className="mt-5 rounded-xl border border-white/[0.07] bg-black/20 p-4 text-sm text-foreground/55 xl:col-span-2">
            No room record is available. Apply supabase/migrations/admin/202611210001_admin_tournament_groups_and_rooms.sql.
          </p>
        )
      ) : phasesInFlow.some((phase) => phase.phase_type !== "grand_final") ? (
        <div className="space-y-5">
          {phasesInFlow.map((phase, phaseIndex) => {
            const phaseGroups = phase.phase_type === "grand_final"
              ? []
              : groups.filter((group) => group.phase_id === phase.id);
            const phaseRegistrations = registrations.filter(
              (registration) => registration.phase_id === phase.id
            );
            const finalQualifiedTeams = phase.phase_type === "grand_final"
              ? phaseRegistrations.filter((registration) => registration.group_id === null)
              : [];
            const assignedTeamCount = phaseRegistrations.filter((entry) => entry.group_id).length;
            const phaseTeamCapacity = phaseGroups.reduce((total, group) => total + group.capacity, 0);
            const finalNeedsPreviousPhase = phase.phase_type === "grand_final"
              && !phasesInFlow.some((item) => item.phase_type !== "grand_final");
            return (
              <section key={phase.id} className="rounded-xl border border-white/[0.07] bg-black/15 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="admin-phase-title text-xl font-bold text-foreground">
                      {phase.phase_type === "grand_final" ? "Grand Final" : phase.phase_name}
                    </h3>
                    {phase.phase_type !== "grand_final" && (
                      <p className="mt-2 inline-flex rounded-full border border-orange-400/20 bg-orange-400/[0.08] px-2.5 py-0.5 text-xs font-medium text-orange-100">
                        {phaseGroups.length} Groups - {assignedTeamCount}/{phaseTeamCapacity} Teams Assigned
                      </p>
                    )}
                    {phaseIndex > 0 && phaseGroups.length > 0
                      && assignedTeamCount === 0 && (
                        <p className="mt-2 text-[11px] text-amber-200/65">
                          Teams will be randomized into these groups after the previous phase results are complete and group capacity is sufficient.
                        </p>
                      )}
                  </div>
                  {phase.phase_type !== "grand_final" && (
                    <DeletePhaseButton tournamentId={tournamentId} phase={phase} />
                  )}
                </div>

                {phase.phase_type === "grand_final" ? (
                  <div className="mt-4">
                    <GroupCard
                      tournamentId={tournamentId}
                      group={null}
                      registrations={finalQualifiedTeams}
                      phase={phase}
                      allowResults={false}
                      publishedResults={{ matches: [], standings: [] }}
                      teamListCapacity={finalQualifiedCapacity}
                    />
                  </div>
                ) : phaseGroups.length ? (
                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    {phaseGroups.map((group) => (
                      <GroupCard
                        key={group.id}
                        tournamentId={tournamentId}
                        group={group}
                        registrations={phaseRegistrations.filter(
                          (registration) => registration.group_id === group.id
                        )}
                        phase={phase}
                        allowResults={!finalNeedsPreviousPhase}
                        publishedResults={publishedResultsByGroup[group.id] ?? { matches: [], standings: [] }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg border border-white/[0.06] bg-black/20 p-3 text-xs text-foreground/40">
                    {finalNeedsPreviousPhase
                      ? "Add the Qualify phase first. Grand Final stays at the end."
                      : "No groups are configured for this phase."}
                  </p>
                )}
                {finalNeedsPreviousPhase && phaseGroups.length > 0 && (
                  <p className="mt-3 text-xs text-amber-200/65">
                    Add a Qualify phase before publishing Final results.
                  </p>
                )}

                {phase.phase_type === "league" && (
                  <AdminTournamentPhaseMergeControl
                    tournamentId={tournamentId}
                    phaseId={phase.id}
                    groups={phaseGroups}
                    registrations={registrations}
                    merges={mergesByPhase[phase.id] ?? []}
                    publishedResultsByMerge={publishedResultsByMerge}
                    phaseStandings={phaseStandingsById[phase.id] ?? { complete: false, advancing_slots: 0, standings: [] }}
                  />
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.045] p-4 text-sm text-amber-100/75">
          Add a Qualify phase above to begin. Grand Final stays at the end and does not use groups.
        </p>
      )}

      {!shortCategory && initialQualifyPhase && unassignedRegistrations.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-400/15 bg-amber-400/[0.035] p-4">
          <h3 className="text-sm font-semibold text-foreground">
            Waiting for group capacity ({unassignedRegistrations.length})
          </h3>
          <p className="mt-1 text-xs text-foreground/45">
            These teams will be balanced into the first Qualify groups when group capacity is available.
          </p>
        </div>
      )}
    </Container>
  );
}

function GroupCard({
  tournamentId,
  group,
  registrations,
  phase,
  allowResults = true,
  publishedResults,
  teamListCapacity,
  shortFormat = false,
}: {
  tournamentId: string;
  group: TournamentGroupRecord | null;
  registrations: TournamentRegistrationAssignment[];
  phase: TournamentPhaseRecord | null;
  allowResults?: boolean;
  publishedResults: TournamentGroupPublishedResults;
  teamListCapacity?: number;
  shortFormat?: boolean;
}) {
  const router = useRouter();
  const dateTimePickerRef = useRef<HTMLInputElement>(null);
  const isGrandFinal = phase?.phase_type === "grand_final";
  const phaseId = phase?.id ?? "";
  const phaseType = phase?.phase_type ?? null;
  const groupId = group?.id ?? "";
  const groupAdvancingSlots = group?.advancing_slots ?? 0;
  const groupName = group?.group_name ?? "Grand Final";
  const scheduledAtSource = isGrandFinal
    ? phase?.scheduled_at ?? null
    : group?.scheduled_at ?? null;
  const savedRoomId = isGrandFinal
    ? phase?.room_id ?? ""
    : group?.room_id ?? "";
  const savedRoomPassword = isGrandFinal
    ? phase?.room_password ?? ""
    : group?.room_password ?? "";
  const [schedulePending, startScheduleTransition] = useTransition();
  const [roomPending, startRoomTransition] = useTransition();
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const [scheduledAt, setScheduledAt] = useState(toDhakaDateTime(scheduledAtSource));
  const [roomId, setRoomId] = useState(savedRoomId);
  const [roomPassword, setRoomPassword] = useState(savedRoomPassword);
  const [error, setError] = useState("");
  const [scheduleStatus, setScheduleStatus] = useState("");
  const [roomStatus, setRoomStatus] = useState("");
  const controlsDisabled = isGrandFinal && registrations.length === 0;
  const displayedTeamCapacity = teamListCapacity ?? group?.capacity ?? 0;
  const dateTimePickerValue = parseDhakaDateTime(scheduledAt) || "";
  const cleanRoomId = roomId.trim();
  const cleanRoomPassword = roomPassword.trim();
  const roomValuesChanged = cleanRoomId !== savedRoomId || cleanRoomPassword !== savedRoomPassword;
  const roomCredentialsArePaired = Boolean(cleanRoomId) === Boolean(cleanRoomPassword);
  const roomStatusMessage = roomValuesChanged
    ? roomCredentialsArePaired
      ? roomPending ? "Publishing room details..." : "Room details will publish automatically."
      : "Enter both room ID and password to publish room details."
    : roomStatus;
  const usesGroupAdvancement = Boolean(
    phaseId && groupId && phaseType !== "league" && phaseType !== "grand_final"
  );
  const countdown = scheduledAtSource && currentTime !== null
    && (!isGrandFinal || registrations.length > 0)
    ? getMatchCountdown(scheduledAtSource, currentTime)
    : null;

  useEffect(() => {
    if (!scheduledAtSource) return;
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [scheduledAtSource]);

  function saveSchedule() {
    if (controlsDisabled) return;
    setError("");
    setScheduleStatus("");
    const scheduledAtForSave = parseDhakaDateTime(scheduledAt);
    if (!scheduledAtForSave) {
      setError("Use DD/MM/YYYY HH:MM AM/PM for the match date and time.");
      return;
    }

    startScheduleTransition(async () => {
      const draftRoomId = roomId.trim();
      const draftRoomPassword = roomPassword.trim();
      const roomValuesAreComplete = Boolean(draftRoomId) === Boolean(draftRoomPassword);
      const finalRoomId = roomValuesAreComplete ? draftRoomId : savedRoomId;
      const finalRoomPassword = roomValuesAreComplete ? draftRoomPassword : savedRoomPassword;
      const result = isGrandFinal && phaseId
        ? await updateTournamentGrandFinalSetupAction(
          tournamentId,
          phaseId,
          scheduledAtForSave,
          finalRoomId,
          finalRoomPassword
        )
        : groupId
          ? await updateTournamentGroupAction(
            tournamentId,
            groupId,
            groupName,
            scheduledAtForSave,
            finalRoomId,
            finalRoomPassword,
            usesGroupAdvancement ? groupAdvancingSlots : 0
          )
          : { error: "A valid tournament group is required." };
      if (result.error) {
        setError(result.error);
        return;
      }
      setScheduleStatus("Match time saved.");
      router.refresh();
    });
  }

  useEffect(() => {
    if (controlsDisabled) return;
    if (cleanRoomId === savedRoomId && cleanRoomPassword === savedRoomPassword) {
      return;
    }

    if (Boolean(cleanRoomId) !== Boolean(cleanRoomPassword)) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setRoomStatus("Publishing room details...");
      startRoomTransition(async () => {
        const result = isGrandFinal && phaseId
          ? await updateTournamentGrandFinalSetupAction(
            tournamentId,
            phaseId,
            toDhakaDateTime(scheduledAtSource),
            cleanRoomId,
            cleanRoomPassword
          )
          : groupId
            ? await updateTournamentGroupAction(
              tournamentId,
              groupId,
              groupName,
              toDhakaDateTime(scheduledAtSource),
              cleanRoomId,
              cleanRoomPassword,
              usesGroupAdvancement ? groupAdvancingSlots : 0
            )
            : { error: "A valid tournament group is required." };
        if (result.error) {
          setError(result.error);
          setRoomStatus("");
          return;
        }
        setError("");
        setRoomStatus(cleanRoomId
          ? "Room details updated automatically."
          : "Room details cleared.");
        router.refresh();
      });
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [
    cleanRoomId,
    cleanRoomPassword,
    controlsDisabled,
    groupAdvancingSlots,
    groupId,
    groupName,
    isGrandFinal,
    phaseId,
    roomId,
    roomPassword,
    router,
    savedRoomId,
    savedRoomPassword,
    scheduledAt,
    scheduledAtSource,
    startRoomTransition,
    tournamentId,
    usesGroupAdvancement,
  ]);

  const cardContents = (
    <>
      {!shortFormat && (
        <div className="flex items-start justify-between gap-3">
          {!isGrandFinal && <h4 className="text-sm font-semibold text-foreground">{groupName}</h4>}
          {countdown && (
            <span className="rounded-full border border-orange-400/20 bg-orange-400/[0.07] px-2.5 py-1 text-xs font-semibold tabular-nums text-orange-200">
              {countdown === "Match time reached" ? countdown : `Starts in ${countdown}`}
            </span>
          )}
        </div>
      )}

      <section
        aria-label={`${isGrandFinal ? "Qualified" : "Joined"} teams, ${registrations.length} of ${displayedTeamCapacity}`}
        className={`mt-3 overflow-hidden rounded-xl border border-white/[0.08] bg-black/20 ${
          shortFormat ? "xl:row-span-2 xl:mt-0 xl:flex xl:flex-col" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-3.5 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/65">
            {isGrandFinal ? "Qualified Teams" : "Joined Teams"}
          </h3>
          <span className="rounded-full border border-orange-400/20 bg-orange-400/[0.07] px-2.5 py-1 text-xs font-semibold tabular-nums text-orange-200">
            {registrations.length}/{displayedTeamCapacity}
          </span>
        </div>
        {registrations.length > 0 ? (
          <ol className={`max-h-40 divide-y divide-white/[0.06] overflow-y-auto px-3.5 ${
            shortFormat ? "xl:min-h-0 xl:max-h-none xl:flex-1" : ""
          }`}>
            {registrations.map((registration, index) => (
              <li
                key={registration.registration_id}
                className="flex min-w-0 items-center gap-3 py-2.5 text-sm"
              >
                <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-orange-300/75">
                  {index + 1}.
                </span>
                <span className="truncate font-medium text-foreground/80">
                  {registration.team_name}
                </span>
              </li>
            ))}
          </ol>
        ) : shortFormat ? (
          <div className="px-3.5 py-4 text-center text-xs text-foreground/40 xl:flex xl:flex-1 xl:flex-col xl:items-center xl:justify-center xl:gap-2">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="mx-auto h-8 w-8 text-foreground/20"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="10" cy="7" r="4" />
              <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <p>No teams have joined yet.</p>
          </div>
        ) : (
          <p className="px-3.5 py-4 text-center text-xs text-foreground/40">
            {isGrandFinal ? "No teams have qualified yet." : "No teams have joined yet."}
          </p>
        )}
      </section>

      <div className={`mt-4 space-y-3 ${shortFormat ? "xl:mt-0" : ""}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <label className="relative block text-xs font-medium text-foreground/75">
            Match date & time
            <input
              type="text"
              inputMode="text"
              autoComplete="off"
              placeholder="DD/MM/YYYY --:-- --"
              value={scheduledAt}
              disabled={controlsDisabled}
              onChange={(event) => {
                setScheduledAt(event.target.value);
                setScheduleStatus("");
                setError("");
              }}
              className={`${adminFieldClass} pr-12 disabled:cursor-not-allowed disabled:opacity-45`}
            />
            <input
              ref={dateTimePickerRef}
              type="datetime-local"
              value={dateTimePickerValue}
              disabled={controlsDisabled}
              onChange={(event) => {
                setScheduledAt(formatDateTimeInput(event.target.value));
                setScheduleStatus("");
                setError("");
              }}
              aria-hidden="true"
              tabIndex={-1}
              className="sr-only"
            />
            <button
              type="button"
              aria-label="Select match date and time"
              title="Select match date and time"
              disabled={controlsDisabled}
              onClick={() => {
                const input = dateTimePickerRef.current;
                if (!input) return;
                if (input.showPicker) {
                  input.showPicker();
                } else {
                  input.focus();
                  input.click();
                }
              }}
              className="absolute bottom-2 right-2.5 grid h-8 w-8 place-items-center border-0 bg-transparent p-0 text-orange-300 transition hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
                <path d="M7 2.5v4M17 2.5v4M3 9h18" />
                <circle cx="16.5" cy="15.5" r="3.5" fill="#09090b" />
                <path d="M16.5 13.8v1.9l1.2.8" />
              </svg>
            </button>
          </label>
          <button
            type="button"
            onClick={saveSchedule}
            disabled={controlsDisabled || schedulePending || roomPending}
            aria-label="Save match date and time"
            title="Save match date and time"
            className="mb-0.5 grid h-11 w-11 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300 transition hover:border-emerald-300/50 hover:bg-emerald-400/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {schedulePending ? (
              <span className="text-sm">…</span>
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
            )}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-medium text-foreground/75">
            Custom room ID
            <input
              autoComplete="off"
              maxLength={120}
              value={roomId}
              disabled={controlsDisabled}
              onChange={(event) => {
                setRoomId(event.target.value);
                setRoomStatus("");
                setError("");
              }}
              className={`${adminFieldClass} disabled:cursor-not-allowed disabled:opacity-45`}
            />
          </label>
          <label className="block text-xs font-medium text-foreground/75">
            Room password
            <input
              autoComplete="new-password"
              maxLength={120}
              value={roomPassword}
              disabled={controlsDisabled}
              onChange={(event) => {
                setRoomPassword(event.target.value);
                setRoomStatus("");
                setError("");
              }}
              className={`${adminFieldClass} disabled:cursor-not-allowed disabled:opacity-45`}
            />
          </label>
        </div>
        {scheduleStatus && <p role="status" className="text-xs text-emerald-300">{scheduleStatus}</p>}
        {roomStatusMessage && <p role="status" className="text-xs text-foreground/55">{roomStatusMessage}</p>}
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      </div>

      {allowResults && phase?.phase_type !== "league" && group && (
        <AdminTournamentGroupResults
          tournamentId={tournamentId}
          groupId={group.id}
          groupName={groupName}
          registrations={registrations}
          publishedResults={publishedResults}
        />
      )}
      {!allowResults && !isGrandFinal && (
        <p className="mt-4 border-t border-white/[0.07] pt-4 text-xs text-amber-200/65">
          Add a Qualify phase before entering Final results.
        </p>
      )}
    </>
  );
  return shortFormat ? cardContents : (
    <article className="min-w-0 rounded-xl border border-white/[0.08] bg-black/20 p-4">
      {cardContents}
    </article>
  );
}

function DeletePhaseButton({
  tournamentId,
  phase,
}: {
  tournamentId: string;
  phase: TournamentPhaseRecord;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function removePhase() {
    if (!window.confirm(
      `Delete ${phase.phase_name}? Teams assigned to this and later phases will be unassigned. Phases with published results cannot be removed.`
    )) return;
    setError("");
    startTransition(async () => {
      const result = await deleteTournamentPhaseAction(tournamentId, phase.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={removePhase}
        aria-label={`Delete ${phase.phase_name}`}
        title={`Delete ${phase.phase_name}`}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-red-400/20 text-red-300/75 transition hover:border-red-400/40 hover:bg-red-400/[0.08] hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 7h16M10 11v6m4-6v6M5 7l1 13h12l1-13M9 7V4h6v3" />
        </svg>
      </button>
      {pending && <span className="text-[10px] text-foreground/40">Deleting...</span>}
      {error && <p role="alert" className="max-w-48 text-right text-[10px] text-red-300">{error}</p>}
    </div>
  );
}
