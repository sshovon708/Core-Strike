"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import TournamentManagementActions from "@/components/tournament-management-actions";
import StyledSelect from "@/components/styled-select";
import { adminButtonClass } from "@/components/admin-workspace-ui";
import {
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_STATUSES,
  type TournamentCategory,
  type TournamentStatus,
} from "@/lib/tournament-constants";

type AdminTournament = {
  id: string;
  name: string;
  category: string;
  serial_number: number | null;
  banner_file: string;
  status: TournamentStatus;
  entry_fee: number | string;
  prize_money: number | string;
  team_slots: number;
  registration_closes_at: string;
  updated_at: string;
};

const statusLabels: Record<TournamentStatus, string> = {
  draft: "Draft",
  open: "Open",
  full: "Full",
  closed: "Closed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const deadlineFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function formatAmount(amount: number) {
  return `${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`;
}

function formatCount(count: number) {
  return count.toLocaleString("en-US");
}

function RegistrationCountdown({
  closesAt,
  isOpen,
}: {
  closesAt: string;
  isOpen: boolean;
}) {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    const updateRemaining = () => {
      setRemainingSeconds(
        Math.max(0, Math.floor((new Date(closesAt).getTime() - Date.now()) / 1000))
      );
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [closesAt]);

  const timeLeft = remainingSeconds === null
    ? "Starting timer..."
    : remainingSeconds === 0
      ? "Closed"
      : (() => {
          const days = Math.floor(remainingSeconds / 86400);
          const hours = Math.floor((remainingSeconds % 86400) / 3600);
          const minutes = Math.floor((remainingSeconds % 3600) / 60);
          const seconds = remainingSeconds % 60;
          return days > 0
            ? `${days}d ${hours}h ${minutes}m ${seconds}s`
            : `${hours}h ${minutes}m ${seconds}s`;
        })();

  return (
    <div className="shrink-0 sm:text-right">
      <p className="text-[10px] font-medium uppercase tracking-wider text-foreground/40">
        {isOpen ? "Time left" : "Registration"}
      </p>
      <p
        aria-live="off"
        className={`mt-1 whitespace-nowrap text-xs font-semibold tabular-nums sm:text-sm ${
          isOpen && remainingSeconds !== 0 ? "text-orange-200" : "text-foreground/55"
        }`}
      >
        {isOpen ? timeLeft : "Closed"}
      </p>
    </div>
  );
}

export default function AdminTournamentDirectory({
  tournaments,
  registrationSummaries,
  registrationSummaryError,
  role,
  search,
  category,
  status,
  totalCount,
  page,
  pageSize,
}: {
  tournaments: AdminTournament[];
  registrationSummaries: Record<string, { count: number; teamNames: string[] }>;
  registrationSummaryError?: string;
  role: "founder" | "admin" | "moderator";
  search: string;
  category: TournamentCategory | "all";
  status: TournamentStatus | "all";
  totalCount: number;
  page: number;
  pageSize: number;
}) {
  const hasFilters = Boolean(search) || category !== "all" || status !== "all";
  const rangeStart = totalCount > 0 ? (page - 1) * pageSize + 1 : 0;
  const rangeEnd = Math.min(page * pageSize, totalCount);

  return (
    <>
      <section
        aria-label="Filter tournaments"
        className="admin-directory-filter mt-7 rounded-lg border border-white/[0.08] p-4 sm:p-5"
      >
        <form
          action="/admin/tournament-lists"
          method="get"
          className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[minmax(220px,1.4fr)_repeat(2,minmax(140px,1fr))_auto_auto]"
        >
          <label className="col-span-2 block text-xs font-semibold tracking-wide text-foreground/60 lg:col-span-1">
            Search tournaments
            <span className="relative mt-2 block">
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/35"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
              <input
                type="search"
                name="q"
                defaultValue={search}
                maxLength={100}
                placeholder="Tournament name"
                className="w-full pl-11 pr-4 placeholder:text-foreground/35"
              />
            </span>
          </label>
          <label className="block text-xs font-semibold tracking-wide text-foreground/60">
            Category
            <StyledSelect
              name="category"
              defaultValue={category}
              ariaLabel="Category"
              options={[
                { value: "all", label: "All categories" },
                ...TOURNAMENT_CATEGORIES.map((item) => ({ value: item, label: item })),
              ]}
            />
          </label>
          <label className="block text-xs font-semibold tracking-wide text-foreground/60">
            Status
            <StyledSelect
              name="status"
              defaultValue={status}
              ariaLabel="Status"
              options={[
                { value: "all", label: "All statuses" },
                ...TOURNAMENT_STATUSES.map((item) => ({
                  value: item,
                  label: statusLabels[item],
                })),
              ]}
            />
          </label>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-orange-400/25 bg-orange-500/10 px-4 text-xs font-semibold text-orange-100 transition hover:border-orange-400/45 hover:bg-orange-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70"
          >
            Apply filters
          </button>
          <Link
            href="/admin/tournament-lists"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-white/10 px-4 text-xs font-semibold text-foreground/65 transition hover:border-orange-400/30 hover:text-orange-200"
          >
            Reset
          </Link>
        </form>
      </section>

      <div
        aria-live="polite"
        className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <p className="font-medium text-foreground/60">
          {totalCount} tournament{totalCount === 1 ? "" : "s"}
          {hasFilters ? " matching filters" : ""}
        </p>
        <p className="rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-foreground/50">
          Showing {rangeStart}–{rangeEnd} of {totalCount}
        </p>
      </div>

      {registrationSummaryError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-xs text-red-200">
          Joined team lists could not be loaded. {registrationSummaryError}
        </p>
      )}

      {tournaments.length ? (
        <div className="mt-3 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {tournaments.map((tournament) => (
            <TournamentCard
              key={tournament.id}
              tournament={tournament}
              registrationSummary={registrationSummaries[tournament.id] ?? { count: 0, teamNames: [] }}
              registrationSummaryError={Boolean(registrationSummaryError)}
              role={role}
            />
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.015] px-5 py-14 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-orange-400/15 bg-orange-400/[0.05] text-orange-200">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6" stroke="currentColor" strokeWidth="1.5">
              <path d="M5 4.75h14v14.5H5zM8 8h8M8 12h5M8 16h3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h2 className="mt-4 font-semibold text-foreground">
            {hasFilters ? "No tournaments match these filters" : "No tournaments yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-foreground/45">
            {hasFilters
              ? "Try another search, category, or status."
              : "Create a draft or publish an open tournament to get started."}
          </p>
          {!hasFilters && (
            <Link
              href="/admin/tournaments/new"
              className={`${adminButtonClass} mt-5`}
            >
              <span aria-hidden="true" className="mr-2 text-base leading-none">+</span>
              Create tournament
            </Link>
          )}
          {hasFilters && (
            <Link
              href="/admin/tournament-lists"
              className="mt-5 inline-flex rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-foreground/70 transition hover:border-orange-400/30 hover:text-orange-200"
            >
              Reset filters
            </Link>
          )}
        </div>
      )}
    </>
  );
}

function TournamentCard({
  tournament,
  registrationSummary,
  registrationSummaryError,
  role,
}: {
  tournament: AdminTournament;
  registrationSummary: { count: number; teamNames: string[] };
  registrationSummaryError: boolean;
  role: "founder" | "admin" | "moderator";
}) {
  const registeredCount = registrationSummary.count;
  const availableSlots = Math.max(tournament.team_slots - registeredCount, 0);
  const fillRate =
    tournament.team_slots > 0
      ? Math.round((registeredCount / tournament.team_slots) * 100)
      : null;

  return (
    <article className="admin-tournament-card group overflow-hidden rounded-lg border border-white/[0.09] bg-[#111217] transition duration-200 hover:border-orange-400/30">
      <div
        className="relative aspect-[1.9/1] overflow-hidden bg-zinc-900 bg-cover bg-center sm:aspect-video"
        style={{
          backgroundImage: `url("/TB/${encodeURIComponent(tournament.banner_file)}")`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-black/10 via-40% to-zinc-950 transition duration-300 group-hover:from-black/50"
        />
        <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3.5 sm:p-4">
          <span className="rounded-full border border-orange-300/25 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-100 backdrop-blur-md">
            {tournament.category}
          </span>
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider text-white/85 backdrop-blur-md">
              {statusLabels[tournament.status]}
            </span>
            {tournament.status !== "draft" && (
              <span className="shrink-0 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 font-mono text-[10px] font-semibold text-white/85 backdrop-blur-md">
                {tournament.serial_number ? `#${tournament.serial_number}` : "TBA"}
              </span>
            )}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5">
          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/60 sm:text-[10px]">
            Core Strike Esports Org.
          </p>
          <h2 className="mt-1 line-clamp-2 max-w-[90%] text-2xl font-black uppercase leading-[0.98] tracking-tight text-white drop-shadow-lg sm:text-3xl">
            {tournament.name}
          </h2>
        </div>
      </div>

      <div className="p-3.5 sm:p-5">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="relative flex h-[68px] items-center justify-center overflow-hidden rounded-xl border border-orange-400/15 bg-gradient-to-br from-orange-400/[0.07] via-white/[0.025] to-transparent px-2.5 pb-5 pt-2 sm:h-[72px] sm:rounded-2xl">
            <p className="text-center text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
              {Number(tournament.entry_fee)
                ? formatAmount(Number(tournament.entry_fee))
                : "Free"}
            </p>
            <p className="absolute inset-x-2 bottom-2 text-center text-[11px] font-medium uppercase tracking-wider text-foreground/40">
              Entry Fee
            </p>
          </div>
          <div className="relative flex h-[68px] flex-col items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-gradient-to-br from-white/[0.045] via-white/[0.02] to-transparent px-2.5 pb-5 pt-2 sm:h-[72px] sm:rounded-2xl">
            <p className="text-center text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
              {Number(tournament.prize_money)
                ? formatAmount(Number(tournament.prize_money))
                : "No prize"}
            </p>
            <p className="absolute inset-x-2 bottom-2 text-center text-[11px] font-medium uppercase tracking-wider text-foreground/40">
              Prize Pool
            </p>
          </div>
        </div>

        <dl
          aria-label={
            registrationSummaryError
              ? "Tournament registration statistics unavailable"
              : `Tournament registration statistics: ${registeredCount} teams registered`
          }
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          <RegistrationMetric
            label="Registered Teams"
            value={
              registrationSummaryError
                ? "Unavailable"
                : formatCount(registeredCount)
            }
          />
          <RegistrationMetric
            label="Total Slots"
            value={formatCount(tournament.team_slots)}
          />
          <RegistrationMetric
            label="Available Slots"
            value={
              registrationSummaryError
                ? "Unavailable"
                : formatCount(availableSlots)
            }
          />
          <RegistrationMetric
            label="Fill Rate"
            value={
              registrationSummaryError
                ? "Unavailable"
                : fillRate === null
                  ? "—"
                  : `${fillRate}%`
            }
          />
        </dl>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/20 p-3 sm:rounded-2xl sm:p-3.5">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-foreground/40">
              Registration Closes
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground/85">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-orange-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <rect x="3.75" y="5.25" width="16.5" height="15" rx="2" strokeWidth={1.6} />
                <path strokeLinecap="round" strokeWidth={1.6} d="M7.5 3.75v3m9-3v3M4 9.5h16" />
              </svg>
              <span className="min-w-0">
                {deadlineFormatter.format(new Date(tournament.registration_closes_at))}
              </span>
            </p>
          </div>
          <RegistrationCountdown
            closesAt={tournament.registration_closes_at}
            isOpen={tournament.status === "open"}
          />
        </div>

        <section
          aria-label={`Joined teams, ${registrationSummary.count} of ${tournament.team_slots}`}
          className="mt-3 overflow-hidden rounded-xl border border-white/[0.08] bg-black/20 sm:mt-4 sm:rounded-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-3.5 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/65">
              Joined Teams
            </h3>
            <span className="rounded-full border border-orange-400/20 bg-orange-400/[0.07] px-2.5 py-1 text-xs font-semibold tabular-nums text-orange-200">
              {registrationSummary.count}/{tournament.team_slots}
            </span>
          </div>
          {registrationSummaryError ? (
            <p className="px-3.5 py-4 text-center text-xs text-red-200/75">
              Joined team list is unavailable.
            </p>
          ) : registrationSummary.count > 0 ? (
            <ol className="max-h-40 divide-y divide-white/[0.06] overflow-y-auto px-3.5">
              {registrationSummary.teamNames.map((teamName, index) => (
                <li
                  key={`${tournament.id}-${index}`}
                  className="flex min-w-0 items-center gap-3 py-2.5 text-sm"
                >
                  <span className="w-6 shrink-0 text-right font-mono text-xs tabular-nums text-orange-300/75">
                    {index + 1}.
                  </span>
                  <span className="truncate font-medium text-foreground/80">
                    {teamName}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-3.5 py-4 text-center text-xs text-foreground/40">
              No teams have joined yet.
            </p>
          )}
        </section>

        <TournamentManagementActions
          id={tournament.id}
          status={tournament.status}
          role={role}
        />
      </div>
    </article>
  );
}

function RegistrationMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.08] bg-black/20 p-3">
      <dt className="text-[9px] font-medium uppercase tracking-wider text-foreground/40">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-bold tabular-nums text-foreground/85">
        {value}
      </dd>
    </div>
  );
}
