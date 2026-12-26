"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  publishTournamentMergeResultsAction,
  publishTournamentGroupResultsAction,
  type TournamentGroupMatchInput,
} from "@/app/admin/control/actions";
import type { TournamentRegistrationAssignment } from "@/components/admin-tournament-group-control";
import { adminFieldClass } from "@/components/admin-workspace-ui";
import StyledSelect from "@/components/styled-select";

type ResultTeam = {
  registration_id: string;
  team_name: string;
  position: number;
  player_1_kills: number;
  player_2_kills: number;
  player_3_kills: number;
  player_4_kills: number;
};

export type TournamentGroupPublishedResults = {
  matches: {
    match_number: number;
    published_at: string;
    teams: ResultTeam[];
  }[];
  standings?: {
    rank: number;
    registration_id: string;
    team_name: string;
    position_points: number;
    kill_points: number;
    total_points: number;
    booyah_count: number;
    last_match_position_points: number;
  }[];
};

type EditableTeam = {
  registration_id: string;
  position: string;
  player_1_kills: string;
  player_2_kills: string;
  player_3_kills: string;
  player_4_kills: string;
};

type EditableMatch = { teams: EditableTeam[] };

const resultFieldClass =
  `${adminFieldClass} mt-0 min-w-0`;
const POSITION_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: `#${index + 1}`,
}));

function createEmptyMatch(
  registrations: TournamentRegistrationAssignment[],
  existing?: TournamentGroupPublishedResults["matches"][number]
): EditableMatch {
  return {
    teams: registrations.map((registration) => {
      const saved = existing?.teams.find(
        (team) => team.registration_id === registration.registration_id
      );
      return {
        registration_id: registration.registration_id,
        position: saved ? String(saved.position) : "",
        player_1_kills: saved ? String(saved.player_1_kills) : "",
        player_2_kills: saved ? String(saved.player_2_kills) : "",
        player_3_kills: saved ? String(saved.player_3_kills) : "",
        player_4_kills: saved ? String(saved.player_4_kills) : "",
      };
    }),
  };
}

function createPreviewMatch(existing?: TournamentGroupPublishedResults["matches"][number]): EditableMatch {
  return {
    teams: Array.from({ length: 12 }, (_, index) => ({
      registration_id: `preview-team-${index + 1}`,
      position: existing?.teams[index] ? String(existing.teams[index].position) : "",
      player_1_kills: existing?.teams[index] ? String(existing.teams[index].player_1_kills) : "",
      player_2_kills: existing?.teams[index] ? String(existing.teams[index].player_2_kills) : "",
      player_3_kills: existing?.teams[index] ? String(existing.teams[index].player_3_kills) : "",
      player_4_kills: existing?.teams[index] ? String(existing.teams[index].player_4_kills) : "",
    })),
  };
}

function createResultMatches(
  registrations: TournamentRegistrationAssignment[],
  publishedResults: TournamentGroupPublishedResults
) {
  const createMatch = (existing?: TournamentGroupPublishedResults["matches"][number]) =>
    registrations.length === 0
      ? createPreviewMatch(existing)
      : createEmptyMatch(registrations, existing);
  return publishedResults.matches.length
    ? publishedResults.matches.map(createMatch)
    : [createMatch()];
}

export default function AdminTournamentGroupResults({
  tournamentId,
  groupId,
  mergeId,
  groupName,
  registrations,
  publishedResults,
  standalone = false,
}: {
  tournamentId: string;
  groupId?: string;
  mergeId?: string;
  groupName: string;
  registrations: TournamentRegistrationAssignment[];
  publishedResults: TournamentGroupPublishedResults;
  standalone?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<EditableMatch[]>(() =>
    createResultMatches(registrations, publishedResults)
  );
  const exactlyTwelveTeams = registrations.length === 12;

  function updateTeam(
    matchIndex: number,
    teamIndex: number,
    field: keyof Omit<EditableTeam, "registration_id">,
    value: string
  ) {
    setMatches((current) => current.map((match, currentMatchIndex) => (
      currentMatchIndex === matchIndex
        ? {
            teams: match.teams.map((team, currentTeamIndex) => (
              currentTeamIndex === teamIndex ? { ...team, [field]: value } : team
            )),
          }
        : match
    )));
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!exactlyTwelveTeams) {
      setError("Preview only: exactly 12 assigned teams are required to publish results.");
      return;
    }

    const payload: TournamentGroupMatchInput[] = [];
    for (const [matchIndex, match] of matches.entries()) {
      const teams: TournamentGroupMatchInput["teams"] = [];
      const usedPositions = new Set<number>();
      for (const [teamIndex, team] of match.teams.entries()) {
        const values = [
          team.position,
          team.player_1_kills,
          team.player_2_kills,
          team.player_3_kills,
          team.player_4_kills,
        ];
        if (values.some((value) => value === "")) {
          setError(`Complete the position and all four player kill fields for every team in match ${matchIndex + 1}.`);
          return;
        }
        const [position, ...kills] = values.map(Number);
        if (!Number.isInteger(position) || position < 1 || position > 12) {
          const teamName = registrations[teamIndex]?.team_name ?? `Preview team ${teamIndex + 1}`;
          setError(`Select a valid position for ${teamName} in match ${matchIndex + 1}.`);
          return;
        }
        if (usedPositions.has(position)) {
          setError(`Each position from 1 to 12 can be used once in match ${matchIndex + 1}.`);
          return;
        }
        if (kills.some((count) => !Number.isInteger(count) || count < 0 || count > 9999)) {
          setError(`Kills must be whole numbers from 0 to 9,999 in match ${matchIndex + 1}.`);
          return;
        }
        usedPositions.add(position);
        teams.push({
          registration_id: team.registration_id,
          position,
          player_1_kills: kills[0],
          player_2_kills: kills[1],
          player_3_kills: kills[2],
          player_4_kills: kills[3],
        });
      }
      payload.push({ match_number: matchIndex + 1, teams });
    }

    startTransition(async () => {
      const result = mergeId
        ? await publishTournamentMergeResultsAction(tournamentId, mergeId, payload)
        : groupId
          ? await publishTournamentGroupResultsAction(tournamentId, groupId, payload)
          : { error: "A result group is required." };
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push(`/admin/tournament-lists/control/${tournamentId}`);
    });
  }

  return (
    <section className={standalone ? "mt-2" : "mt-4 border-t border-white/[0.07] pt-4"}>
      {!standalone && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Match results</h3>
            {publishedResults.matches.length > 0 && (
              <p className="mt-1 text-[11px] text-emerald-300/75">Results published</p>
            )}
          </div>
          {exactlyTwelveTeams ? (
            <Link
              href={groupId
                ? `/admin/tournament-lists/control/${tournamentId}/results/groups/${groupId}`
                : `/admin/tournament-lists/control/${tournamentId}/results/merges/${mergeId}`}
              aria-label={`${publishedResults.matches.length ? "Edit" : "Enter"} ${groupName} results`}
              className="inline-flex items-center gap-2 rounded-lg border border-orange-400/20 px-3 py-2 text-xs font-semibold text-orange-200 transition hover:bg-orange-400/[0.08]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 19h14M7 16l9.8-9.8a1.7 1.7 0 0 1 2.4 2.4L9.4 18.4 6 19l1-3Z" />
                <path d="m15.5 7.5 2.4 2.4" />
              </svg>
              {publishedResults.matches.length ? "Edit results" : "Enter results"}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-label="Assign exactly 12 teams to unlock results"
              title="Exactly 12 assigned teams are required to enter results."
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2 text-xs font-semibold text-foreground/30"
            >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 19h14M7 16l9.8-9.8a1.7 1.7 0 0 1 2.4 2.4L9.4 18.4 6 19l1-3Z" />
              <path d="m15.5 7.5 2.4 2.4" />
            </svg>
              Enter results
            </button>
          )}
        </div>
      )}

      {!standalone && !exactlyTwelveTeams && (
        <p className="mt-2 text-xs text-foreground/40">
          Assign exactly 12 teams to unlock result entry ({registrations.length}/12 assigned).
        </p>
      )}

      {!standalone && (publishedResults.standings?.length ?? 0) > 0 && (
        <div className="mt-3 overflow-x-auto rounded-lg border border-white/[0.07]">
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
              {publishedResults.standings?.map((standing) => (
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
      )}

      {standalone && (
        <form onSubmit={publish} className="mt-3 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Tournament Result Input Form
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {publishedResults.matches.length > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-200/80">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Results published
                </span>
              )}
              <button
                type="button"
                disabled={pending || matches.length >= 50}
                onClick={() => setMatches((current) => [
                  ...current,
                  registrations.length === 0
                    ? createPreviewMatch()
                    : createEmptyMatch(registrations),
                ])}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-950/20 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M10 4v12M4 10h12" />
                </svg>
                Add match
              </button>
            </div>
          </div>
          {!exactlyTwelveTeams && (
            <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs text-amber-100/65">
              Preview mode — exactly 12 assigned teams are required to publish results.
            </p>
          )}
          {matches.map((match, matchIndex) => (
            <section
              key={matchIndex}
              role="group"
              aria-labelledby={`match-heading-${matchIndex}`}
              className="relative min-w-0 rounded-lg border border-white/[0.1] bg-[#111217] p-3 sm:p-5"
            >
              <h2 id={`match-heading-${matchIndex}`} className="text-center text-base font-bold text-foreground sm:text-lg">
                Match - {matchIndex + 1}
              </h2>
              <div aria-hidden="true" className="mb-4 mt-2 border-t border-white/[0.14]" />
              {matches.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove match ${matchIndex + 1}`}
                  title={`Remove match ${matchIndex + 1}`}
                  onClick={() => setMatches((current) => current.filter((_, index) => index !== matchIndex))}
                  className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-zinc-950/70 text-foreground/45 transition hover:border-red-400/30 hover:bg-red-400/[0.08] hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40 sm:right-4 sm:top-4"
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
                    <path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 14h11l1-14M9 7V4h6v3" />
                  </svg>
                </button>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {match.teams.map((team, teamIndex) => (
                  <div
                    key={team.registration_id}
                    className="min-w-0 rounded-lg border border-white/[0.08] bg-[#0b0c10] p-3.5 transition-colors hover:border-orange-400/20 sm:p-4"
                  >
                    <h4
                      title={registrations[teamIndex]?.team_name ?? `Preview team ${teamIndex + 1}`}
                      className="truncate border-b border-white/[0.08] pb-3 text-center text-sm font-semibold text-foreground"
                    >
                      {registrations[teamIndex]?.team_name ?? `Preview team ${teamIndex + 1}`}
                    </h4>
                    <div className="mt-3 space-y-2.5">
                      <div className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2 text-sm font-semibold text-foreground/75">
                        <span>Position</span>
                        <div className="min-w-0">
                          <StyledSelect
                            ariaLabel={`Position for ${registrations[teamIndex]?.team_name ?? `Preview team ${teamIndex + 1}`}`}
                            required
                            value={team.position}
                            onChange={(value) => updateTeam(matchIndex, teamIndex, "position", value)}
                            placeholder="Select position"
                            options={POSITION_OPTIONS}
                            variant="default"
                          />
                        </div>
                      </div>
                      {([
                        ["player_1_kills", "Player 1 kills"],
                        ["player_2_kills", "Player 2 kills"],
                        ["player_3_kills", "Player 3 kills"],
                        ["player_4_kills", "Player 4 kills"],
                      ] as const).map(([field, label], playerIndex) => {
                        const teamName =
                          registrations[teamIndex]?.team_name ?? `Preview team ${teamIndex + 1}`;
                        return (
                          <label key={field} className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2 text-sm font-semibold text-foreground/75">
                            <span>Player-{playerIndex + 1}:</span>
                            <input
                              required
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={4}
                              aria-label={`${label} for ${teamName}`}
                              value={team[field]}
                              onChange={(event) => updateTeam(matchIndex, teamIndex, field, event.target.value)}
                              className={resultFieldClass}
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <p className="max-w-3xl text-[11px] leading-5 text-foreground/40">
              Positions must be unique in each match. Each kill adds 1 point; standings are ordered by total points, Booyahs, total kills, then the last match&apos;s placement points.
            </p>
            <button
              type="submit"
              disabled={pending || registrations.length !== 12}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-lg shadow-orange-950/20 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Publishing..." : "Publish match results"}
            </button>
          </div>
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </form>
      )}

      {standalone && (publishedResults.standings?.length ?? 0) > 0 && (
        <div className="admin-data-table mt-8 overflow-x-auto rounded-lg border border-white/[0.08]">
          <h2 className="border-b border-white/[0.07] px-4 py-3 text-sm font-semibold text-foreground">
            Published standings
          </h2>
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
              {publishedResults.standings?.map((standing) => (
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
      )}
    </section>
  );
}
