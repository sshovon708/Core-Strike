"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  addTournamentPhaseAction,
  createTournamentPhaseSetupAction,
  deleteTournamentPhaseAction,
  setTournamentPhaseAdvancingSlotsAction,
  type TournamentPhaseType,
} from "@/app/admin/control/actions";
import { adminButtonClass, adminFieldClass } from "@/components/admin-workspace-ui";
import StyledSelect from "@/components/styled-select";

export type TournamentPhaseRecord = {
  id: string;
  phase_type: TournamentPhaseType;
  phase_name: string;
  phase_order: number;
  advancing_slots: number;
  scheduled_at: string | null;
  room_id: string | null;
  room_password: string | null;
};

export type TournamentPhaseGroupRecord = {
  id: string;
  phase_id: string | null;
  group_order: number;
  advancing_slots: number;
};

const phaseOptions: {
  type: TournamentPhaseType;
  label: string;
  description: string;
  order: number;
}[] = [
  {
    type: "qualify",
    label: "Qualify Phase",
    description: "Teams compete in one or more qualifying phases.",
    order: 1,
  },
  {
    type: "knockout",
    label: "Knockout Stage",
    description: "Add another knockout stage when the tournament needs it.",
    order: 2,
  },
  {
    type: "league",
    label: "League Stage",
    description: "One league stage may be configured per tournament.",
    order: 3,
  },
  {
    type: "grand_final",
    label: "Grand Final",
    description: "The final phase; no phases can be added after it.",
    order: 4,
  },
];

export default function AdminTournamentPhaseStructure({
  tournamentId,
  phases,
  loadError,
  excludedCategory,
}: {
  tournamentId: string;
  phases: TournamentPhaseRecord[];
  loadError?: string;
  excludedCategory: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [addingPhase, setAddingPhase] = useState(false);
  const [selectedPhaseType, setSelectedPhaseType] = useState<TournamentPhaseType>("qualify");

  const availablePhases = useMemo(
    () => getAvailablePhases(phases, excludedCategory),
    [excludedCategory, phases]
  );
  const phasesInFlow = [...phases].sort((left, right) => {
    if (left.phase_type === "grand_final") return 1;
    if (right.phase_type === "grand_final") return -1;
    return left.phase_order - right.phase_order;
  });

  function addPhase(phaseType: TournamentPhaseType) {
    setError("");
    startTransition(async () => {
      const result = await addTournamentPhaseAction(tournamentId, phaseType);
      if (result.error) {
        setError(result.error);
        return;
      }
      setAddingPhase(false);
      router.refresh();
    });
  }

  function removePhase(phase: TournamentPhaseRecord) {
    if (!window.confirm(`Remove ${phase.phase_name}? Teams assigned to this and later phases will be unassigned. Phases with published results cannot be removed.`)) return;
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

  function saveLeagueAdvancingSlots(phaseId: string, value: number) {
    setError("");
    startTransition(async () => {
      const result = await setTournamentPhaseAdvancingSlotsAction(
        tournamentId,
        phaseId,
        value
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="admin-management-section mt-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-300/75">
            01 · Structure
          </p>
          <h2 className="mt-1 text-lg font-bold text-foreground">Tournament phases</h2>
        </div>
      </div>

      {excludedCategory ? (
        <div className="mt-5 rounded-xl border border-sky-400/15 bg-sky-400/[0.045] p-4">
          <p className="text-sm font-semibold text-sky-100">Separate tournament format</p>
          <p className="mt-1 text-xs leading-5 text-sky-100/60">
            Scrim and Blast use their single tournament room and skip the standard phase structure.
          </p>
        </div>
      ) : loadError ? (
        <div role="alert" className="mt-5 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-200">
          {loadError}
        </div>
      ) : (
        <>
          <p className="mt-2 text-xs leading-5 text-foreground/45">
            Start with Qualify, then add optional Knockout and League stages in order. Final is kept at the end automatically. Qualified teams advance after every group result in a phase is published.
          </p>

          {phases.length ? (
            <ol className="mt-5 space-y-3">
              {phasesInFlow.map((phase, index) => (
                <li
                  key={phase.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-black/20 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-orange-400/15 bg-orange-400/[0.06] font-mono text-sm font-semibold text-orange-200">
                      {phase.phase_type === "grand_final"
                        ? "FIN"
                        : String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {phase.phase_type === "grand_final" ? "Grand Final" : phase.phase_name}
                      </p>
                      <p className="mt-0.5 text-xs text-foreground/40">
                        {phaseOptions.find((option) => option.type === phase.phase_type)?.label}
                      </p>
                      {phase.phase_type === "league" && (
                        <form
                          className="mt-3 flex flex-wrap items-end gap-2"
                          action={(formData) => saveLeagueAdvancingSlots(
                            phase.id,
                            Number(formData.get("advancing_slots"))
                          )}
                        >
                          <label className="text-[10px] font-medium text-foreground/55">
                            Teams advancing to Final
                            <input
                              required
                              name="advancing_slots"
                              type="number"
                              min="0"
                              max="12"
                              step="1"
                              defaultValue={phase.advancing_slots ?? 0}
                              className={`${adminFieldClass} mt-1 max-w-36`}
                            />
                          </label>
                          <button type="submit" disabled={pending} className={`${adminButtonClass} px-3 py-2 text-xs`}>
                            {pending ? "Saving..." : "Save"}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                  {phase.phase_type !== "grand_final" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => removePhase(phase)}
                      className="shrink-0 rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-300 transition hover:border-red-500/40 hover:bg-red-500/[0.07] disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/20 px-4 py-8 text-center">
              <h3 className="text-sm font-semibold text-foreground/75">No phases configured</h3>
              <p className="mt-1 text-xs text-foreground/40">
                Add a Qualify phase to begin. The required Final phase will remain at the end.
              </p>
            </div>
          )}

          {availablePhases.length ? (
            <div className="mt-5">
              {!addingPhase ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setSelectedPhaseType(availablePhases[0].type);
                    setAddingPhase(true);
                    setError("");
                  }}
                  className={`${adminButtonClass} justify-center disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  + Add Phase
                </button>
              ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-4 sm:flex-row sm:items-end">
                  <label className="flex-1 text-xs font-medium text-foreground/55">
                    Phase type
                    <select
                      value={availablePhases.some((option) => option.type === selectedPhaseType)
                        ? selectedPhaseType
                        : availablePhases[0].type}
                      onChange={(event) => setSelectedPhaseType(event.target.value as TournamentPhaseType)}
                      className={adminFieldClass}
                    >
                      {availablePhases.map((option) => (
                        <option key={option.type} value={option.type}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => addPhase(
                      availablePhases.some((option) => option.type === selectedPhaseType)
                        ? selectedPhaseType
                        : availablePhases[0].type
                    )}
                    className={`${adminButtonClass} justify-center disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    {pending ? "Adding..." : "Add phase"}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setAddingPhase(false);
                      setError("");
                    }}
                    className="rounded-lg border border-white/10 px-4 py-2.5 text-xs font-semibold text-foreground/65 transition hover:bg-white/[0.04] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ) : !loadError && !excludedCategory ? (
            <p className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.045] px-4 py-3 text-xs text-emerald-200/75">
              All configured stages are set. The Final phase remains last.
            </p>
          ) : null}
          {pending && <p className="mt-3 text-xs text-foreground/45">Saving phase structure...</p>}
          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] px-4 py-3 text-xs text-red-200">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function getAvailablePhases(
  phases: TournamentPhaseRecord[],
  excludedCategory: boolean
) {
  if (excludedCategory) return [];
  const configurablePhases = phases.filter((phase) => phase.phase_type !== "grand_final");
  if (!configurablePhases.some((phase) => phase.phase_type === "qualify")) {
    return phaseOptions.filter((option) => option.type === "qualify");
  }
  const lastPhase = configurablePhases[configurablePhases.length - 1];
  const lastOrder = phaseOptions.find((option) => option.type === lastPhase?.phase_type)?.order ?? 0;
  return phaseOptions.filter((option) => {
    if (option.type === "grand_final") return false;
    if (option.order < lastOrder) return false;
    if (option.type === "league" && phases.some((phase) => phase.phase_type === "league")) return false;
    return true;
  });
}

export function AdminTournamentAddPhaseButton({
  tournamentId,
  phases,
  groups,
  teamSlots,
  joinedCount,
}: {
  tournamentId: string;
  phases: TournamentPhaseRecord[];
  groups: TournamentPhaseGroupRecord[];
  teamSlots: number;
  joinedCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [addingPhase, setAddingPhase] = useState(false);
  const [selectedPhaseType, setSelectedPhaseType] = useState<TournamentPhaseType>("qualify");
  const [selectedAdvancingSlots, setSelectedAdvancingSlots] = useState("");
  const [error, setError] = useState("");
  const availablePhases = getAvailablePhases(phases, false).map((option) => ({
    type: option.type,
    label: option.label,
  }));
  const previousPhase = phases
    .filter((phase) => phase.phase_type !== "grand_final")
    .at(-1);
  const precedingEntrants = previousPhase
    ? previousPhase.phase_type === "league"
      ? previousPhase.advancing_slots
      : groups
        .filter((group) => group.phase_id === previousPhase.id)
        .reduce((total, group) => total + group.advancing_slots, 0)
    : teamSlots;
  const selectedPhase = availablePhases.find(
    (option) => option.type === selectedPhaseType
  );
  const phaseSelectOptions = availablePhases.map((option) => {
    const phaseNumber = phases.filter((phase) => phase.phase_type === option.type).length + 1;
    return {
      value: option.type,
      label: option.type === "league" ? option.label : `${option.label} ${phaseNumber}`,
    };
  });
  const entrantCount = precedingEntrants;
  const topNOptions = !selectedPhase
    ? []
    : Array.from({ length: 12 }, (_, index) => index + 1);
  const leagueNeeds18Teams = selectedPhase?.type === "league" && entrantCount !== 18;

  function submitPhaseSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPhase) return;
    setError("");
    startTransition(async () => {
      const result = await createTournamentPhaseSetupAction(
        tournamentId,
        selectedPhase.type,
        Number(selectedAdvancingSlots)
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setAddingPhase(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={pending || availablePhases.length === 0}
        onClick={() => {
          const suggestedPhaseType = availablePhases[0]?.type ?? "qualify";
          setSelectedPhaseType(suggestedPhaseType);
          setSelectedAdvancingSlots(suggestedPhaseType === "league" ? "12" : "");
          setAddingPhase(true);
          setError("");
        }}
        className={`${adminButtonClass} justify-center disabled:cursor-not-allowed disabled:opacity-50`}
      >
        + Add Phase
      </button>
      {addingPhase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-tournament-phase-title"
            className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-zinc-950 p-5 shadow-2xl shadow-black/50 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="add-tournament-phase-title" className="text-lg font-bold text-foreground">
                Tournament setup
              </h2>
              <button
                type="button"
                aria-label="Close"
                disabled={pending}
                onClick={() => {
                  setAddingPhase(false);
                  setError("");
                }}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-foreground/60 hover:bg-white/[0.05] disabled:opacity-50"
              >
                ×
              </button>
            </div>
            <form onSubmit={submitPhaseSetup} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3" aria-label="Tournament registration status">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-4 text-center">
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground sm:text-3xl">
                    {teamSlots}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground/45">
                    Total slots
                  </p>
                </div>
                <div className="rounded-xl border border-orange-400/15 bg-orange-400/[0.04] px-3.5 py-4 text-center">
                  <p className="mt-1 text-2xl font-bold tabular-nums text-orange-100 sm:text-3xl">
                    {joinedCount}
                    <span className="ml-1 text-sm font-medium text-foreground/40">/ {teamSlots}</span>
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-200/60">
                    Joined teams
                  </p>
                </div>
              </div>
              <StyledSelect
                label="Select phase"
                required
                value={selectedPhase?.type ?? ""}
                onChange={(value) => {
                  const phaseType = value as TournamentPhaseType;
                  setSelectedPhaseType(phaseType);
                  setSelectedAdvancingSlots(phaseType === "league" ? "12" : "");
                }}
                options={phaseSelectOptions}
                placeholder="Choose a phase"
                variant="default"
              />
              <StyledSelect
                label="Top-N qualify"
                required
                menuColumns={2}
                value={selectedAdvancingSlots}
                onChange={setSelectedAdvancingSlots}
                disabled={!topNOptions.length}
                options={topNOptions.map((count) => ({
                  value: String(count),
                  label: `Top ${count}`,
                }))}
                placeholder="Select advancing teams"
                variant="default"
              />
              {leagueNeeds18Teams && (
                <p className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] px-3 py-2 text-xs text-amber-100/75">
                  League Stage requires exactly 18 qualified teams. The previous phase currently advances {entrantCount}.
                </p>
              )}
              {error && (
                <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/[0.05] px-3 py-2 text-xs text-red-200">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setAddingPhase(false);
                    setError("");
                  }}
                  className="rounded-lg border border-white/10 px-4 py-2.5 text-xs font-semibold text-foreground/65 transition hover:bg-white/[0.04] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    pending
                    || !selectedPhase
                    || leagueNeeds18Teams
                    || selectedAdvancingSlots === ""
                  }
                  className={`${adminButtonClass} justify-center disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {pending ? "Submitting..." : "Submit"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
