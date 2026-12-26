"use client";

import { useActionState, useState } from "react";
import {
  saveFeaturedTournamentsAction,
  type FeaturedTournamentsState,
} from "@/app/admin/homepage/featured/actions";

type TournamentOption = {
  id: string;
  name: string;
  category: string;
  serial_number: number;
  status: string;
};

const initialState: FeaturedTournamentsState = {};

export default function AdminFeaturedTournaments({
  tournaments,
  selectedTournamentIds,
  hasSelectionsToClean,
}: {
  tournaments: TournamentOption[];
  selectedTournamentIds: string[];
  hasSelectionsToClean: boolean;
}) {
  const [selectedIds, setSelectedIds] = useState(selectedTournamentIds);
  const [state, formAction, pending] = useActionState(
    saveFeaturedTournamentsAction,
    initialState
  );

  const hasChanges =
    hasSelectionsToClean ||
    selectedIds.length !== selectedTournamentIds.length ||
    selectedIds.some((id, index) => id !== selectedTournamentIds[index]);

  function toggleTournament(id: string, checked: boolean) {
    setSelectedIds((current) => {
      if (checked) return current.length < 5 ? [...current, id] : current;
      return current.filter((selectedId) => selectedId !== id);
    });
  }

  return (
    <form action={formAction} className="mt-6">
      <section className="admin-management-section">
        <header className="admin-management-section-header">
          <div>
            <p>Homepage selection</p>
            <h2>Available tournaments</h2>
          </div>
          <span
            aria-live="polite"
            className="!h-7 !border-orange-400/15 !bg-orange-400/[0.06] !text-orange-200"
          >
            {selectedIds.length} / 5 selected
          </span>
        </header>

        {hasSelectionsToClean && (
          <p className="mb-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-100/80">
            A previously featured tournament is no longer available. Save to remove it from the homepage selection.
          </p>
        )}

        {tournaments.length ? (
          <div className="space-y-2">
            {tournaments.map((tournament) => {
              const checked = selectedIds.includes(tournament.id);
              const selectionLimitReached = selectedIds.length >= 5 && !checked;
              return (
                <label
                  key={tournament.id}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 transition sm:items-center ${
                    checked
                      ? "border-orange-400/30 bg-orange-400/[0.06]"
                      : "border-white/[0.07] bg-black/20 hover:border-white/15"
                  } ${selectionLimitReached ? "cursor-not-allowed opacity-45" : "cursor-pointer"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={selectionLimitReached || pending}
                    onChange={(event) =>
                      toggleTournament(tournament.id, event.currentTarget.checked)
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-orange-500 sm:mt-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold text-foreground/85">
                      {tournament.name}
                    </span>
                    <span className="mt-1 block text-xs text-foreground/45">
                      {tournament.category} · #{tournament.serial_number}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[10px] capitalize text-foreground/50">
                    {tournament.status.replaceAll("_", " ")}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-foreground/45">
            No tournaments are currently available to feature.
          </p>
        )}

        {selectedIds.map((id) => (
          <input key={id} type="hidden" name="tournament_id" value={id} />
        ))}
        {state.error && (
          <p role="alert" className="mt-4 text-sm text-red-300">
            {state.error}
          </p>
        )}
        {state.success && (
          <p role="status" className="mt-4 text-sm text-emerald-300">
            {state.success}
          </p>
        )}
        <button
          type="submit"
          disabled={pending || !hasChanges}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
        >
          {pending ? "Saving..." : "Save featured tournaments"}
        </button>
      </section>
    </form>
  );
}
