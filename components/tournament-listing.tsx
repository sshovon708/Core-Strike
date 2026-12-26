"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Tournament } from "@/lib/tournament-types";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import HomeAtmosphere from "@/components/home-atmosphere";

const categories = [
  "All Categories",
  "Scrim",
  "Blast",
  "Weekly Series",
  "Monthly Series",
  "Tier 1",
  "Tier 2",
  "Tier 3",
] as const;

const primaryCardActionClass =
  "group inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-orange-200/20 bg-gradient-to-r from-orange-400 via-orange-500 to-amber-600 px-3 py-2.5 text-center text-sm font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.2),inset_0_1px_0_rgba(255,255,255,0.2)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_12px_26px_rgba(249,115,22,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";
const secondaryCardActionClass =
  "group inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[linear-gradient(135deg,rgba(255,255,255,0.045),rgba(255,255,255,0.015))] px-3 py-2.5 text-center text-sm font-semibold text-foreground/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] transition duration-200 hover:-translate-y-0.5 hover:border-cyan-200/25 hover:bg-cyan-200/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";
const disabledCardActionClass =
  "inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-center text-sm font-semibold text-foreground/35";

type Category = (typeof categories)[number];

function formatAmount(amount: number) {
  return `${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`;
}

function formatEntryFee(amount: number) {
  return `${amount.toLocaleString("en-BD", { maximumFractionDigits: 2 })} ৳`;
}

function formatRegistrationClose(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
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

  let timeLeft = "Starting timer...";
  if (remainingSeconds === 0) {
    timeLeft = "Closed";
  } else if (remainingSeconds !== null) {
    const days = Math.floor(remainingSeconds / 86400);
    const hours = Math.floor((remainingSeconds % 86400) / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    const seconds = remainingSeconds % 60;
    timeLeft = days > 0
      ? `${days}d ${hours}h ${minutes}m ${seconds}s`
      : `${hours}h ${minutes}m ${seconds}s`;
  }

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

type TournamentListingProps = {
  tournaments: Tournament[];
  serviceAccess: "signed-out" | "profile-incomplete" | "ready" | "unavailable";
  joinedTournamentIds: string[];
  registrationSummaries: Record<string, { count: number; teamNames: string[] }>;
  expiredTournamentIds: string[];
  registrationError?: string;
  loadError?: string;
};

export default function TournamentListing({
  tournaments,
  serviceAccess,
  joinedTournamentIds,
  registrationSummaries,
  expiredTournamentIds,
  registrationError,
  loadError,
}: TournamentListingProps) {
  const [activeCategory, setActiveCategory] = useState<Category>("All Categories");
  const [search, setSearch] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [listingTime, setListingTime] = useState(0);

  useEffect(() => {
    const now = Date.now();
    const nextDeadline = Math.min(
      ...tournaments
        .map((tournament) => new Date(tournament.registrationClosesAt).getTime())
        .filter((deadline) => deadline > now)
    );
    if (!Number.isFinite(nextDeadline)) return;

    const timeoutId = window.setTimeout(
      () => setListingTime(Date.now()),
      Math.min(nextDeadline - now, 2_147_483_647)
    );
    return () => window.clearTimeout(timeoutId);
  }, [listingTime, tournaments]);

  const isTournamentListed = useCallback((tournament: Tournament) => {
    const registrationCount = registrationSummaries[tournament.id]?.count ?? 0;
    return (
      tournament.status !== "full" &&
      tournament.status !== "closed" &&
      registrationCount < tournament.teamSlots &&
      !expiredTournamentIds.includes(tournament.id) &&
      (!listingTime ||
        new Date(tournament.registrationClosesAt).getTime() > listingTime)
    );
  }, [expiredTournamentIds, listingTime, registrationSummaries]);

  const visibleTournaments = useMemo(() => {
    const query = search.trim().toLowerCase();
    const joinedIds = new Set(joinedTournamentIds);
    return tournaments.filter((tournament) => {
      if (joinedIds.has(tournament.id) || !isTournamentListed(tournament)) return false;
      const matchesCategory =
        activeCategory === "All Categories" ||
        tournament.category === activeCategory.replace("Tier ", "Tier-");
      const matchesSearch = !query || tournament.name.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [
    activeCategory,
    isTournamentListed,
    joinedTournamentIds,
    search,
    tournaments,
  ]);

  const suggestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];

    const joinedIds = new Set(joinedTournamentIds);
    return tournaments
      .filter((tournament) => {
        const matchesCategory =
          activeCategory === "All Categories" ||
          tournament.category === activeCategory.replace("Tier ", "Tier-");
        return (
          isTournamentListed(tournament) &&
          !joinedIds.has(tournament.id) &&
          matchesCategory &&
          tournament.name.toLowerCase().includes(query)
        );
      })
      .slice(0, 6);
  }, [
    activeCategory,
    isTournamentListed,
    joinedTournamentIds,
    search,
    tournaments,
  ]);

  const renderCategoryButtons = (items: readonly Category[]) =>
    items.map((category) => {
      const active = activeCategory === category;
      return (
        <button
          key={category}
          type="button"
          aria-pressed={active}
          onClick={() => {
            setActiveCategory(category);
            setIsMobileFiltersOpen(false);
          }}
          className={`shrink-0 rounded-xl border px-3.5 py-2 text-[13px] font-semibold tracking-wide transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 ${
            active
              ? "border-orange-300/30 bg-[linear-gradient(135deg,rgba(249,115,22,0.18),rgba(8,145,178,0.08))] text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_6px_18px_rgba(249,115,22,0.08)]"
              : "border-white/[0.07] bg-white/[0.025] text-foreground/55 hover:border-white/[0.14] hover:bg-white/[0.055] hover:text-foreground"
          }`}
        >
          {category}
        </button>
      );
    });

  return (
    <div className="homepage-page min-h-full">
      <HomeAtmosphere />
      <div className="ui-page-enter relative mx-auto w-full max-w-[88rem] px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <header className="home-hero relative isolate mb-10 overflow-hidden rounded-3xl border border-white/[0.09] shadow-2xl shadow-black/30 sm:mb-14 sm:rounded-[2rem]">
          <div aria-hidden="true" className="home-hero-grid" />
          <div aria-hidden="true" className="home-hero-glow" />
          <div className="relative z-10 grid items-end gap-8 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:px-10 lg:py-12">
            <div className="home-hero-copy">
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                THE COMPETITION FLOOR
                <span className="home-kicker-index">01 / TOURNAMENTS</span>
              </p>
              <h1 className="home-hero-title mt-5 text-[clamp(2.2rem,5vw,4rem)] font-black leading-[1.12] tracking-[-0.045em] text-white">
                Find Your <span>Tournament</span>
              </h1>
              <p className="mt-4 max-w-xl border-l border-orange-300/40 pl-4 text-sm leading-7 text-white/65 sm:text-base sm:leading-8">
                Explore the competition,{" "}
                <span className="font-semibold text-white/90">find your next match</span>, and get your squad ready.
              </p>
            </div>
            <div className="flex items-center gap-4 border-t border-white/10 pt-5 lg:min-w-64 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-orange-300/20 bg-orange-300/[0.07] text-2xl font-black tabular-nums text-orange-200 shadow-[0_0_30px_rgba(249,115,22,0.08)]">
                {visibleTournaments.length}
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                  Tournaments Available
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-white/80">
                  <span aria-hidden="true" className="home-pulse-dot" />
                  OPEN FOR REGISTRATION
                </p>
              </div>
            </div>
          </div>
        </header>

        <section aria-labelledby="tournament-filters-heading" className="mb-10 sm:mb-14">
          <div className="mb-5 flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                02 / DISCOVER THE ARENA
              </p>
              <h2 id="tournament-filters-heading" className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
                Choose your next match
              </h2>
            </div>
            <p className="hidden max-w-sm items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-xs leading-5 text-foreground/55 sm:inline-flex">
              <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
              Search by name or browse categories.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={isMobileFiltersOpen}
            aria-controls="tournament-filter-panel"
            onClick={() => setIsMobileFiltersOpen((open) => !open)}
            className="mt-4 flex w-full items-center justify-between gap-4 rounded-2xl border border-white/[0.1] bg-gradient-to-r from-[#14161b] to-[#0b0c10] px-4 py-3 text-left shadow-[0_12px_36px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.04)] transition hover:border-orange-300/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 sm:hidden"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-orange-300/[0.08] text-orange-100">
                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground/90">Search &amp; filters</span>
                <span className="block truncate text-xs text-foreground/45">Browse by name or category</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-orange-100/70">
              {isMobileFiltersOpen ? "Hide" : "Show"}
              <svg
                aria-hidden="true"
                className={`h-4 w-4 transition-transform duration-200 ${isMobileFiltersOpen ? "rotate-180" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>

        <div
          id="tournament-filter-panel"
          className={`${isMobileFiltersOpen ? "block" : "hidden"} sm:block relative isolate mt-4 overflow-hidden rounded-[1.75rem] border border-white/[0.12] bg-[linear-gradient(135deg,#14161b_0%,#0b0c10_48%,#101110_100%)] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-xl sm:mt-0 sm:p-6 lg:p-7`}
        >
        <div aria-hidden="true" className="home-hero-grid opacity-35" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-cyan-300/[0.055] blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -left-20 h-64 w-64 rounded-full bg-orange-400/[0.07] blur-3xl" />
        <div aria-hidden="true" className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-orange-300/60 to-cyan-200/35" />
        <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-300/20 bg-gradient-to-br from-orange-300/[0.12] to-cyan-300/[0.05] text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-100/75">
                Arena discovery
              </p>
              <p className="mt-1 truncate text-sm text-foreground/45">
                Find a competition that fits your squad.
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 items-center gap-2 rounded-full border border-white/[0.08] bg-black/20 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-foreground/40 sm:inline-flex">
            <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
            Tournament finder
          </span>
        </div>
        <form
          className="relative z-10 mx-auto mt-5 max-w-4xl"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(search.trim());
            setIsSearchFocused(false);
            setActiveSuggestion(-1);
            setIsMobileFiltersOpen(false);
          }}
        >
          <FloatingField
            id="tournament-search"
            label="Search tournaments by name"
            className="z-20"
          >
            <input
              id="tournament-search"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isSearchFocused && suggestions.length > 0}
              aria-controls="tournament-search-suggestions"
              aria-activedescendant={activeSuggestion >= 0 ? `tournament-suggestion-${activeSuggestion}` : undefined}
              value={search}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setActiveSuggestion(-1);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && suggestions.length) {
                  event.preventDefault();
                  setIsSearchFocused(true);
                  setActiveSuggestion((current) => (current + 1) % suggestions.length);
                } else if (event.key === "ArrowUp" && suggestions.length) {
                  event.preventDefault();
                  setActiveSuggestion((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
                } else if (event.key === "Enter" && activeSuggestion >= 0) {
                  event.preventDefault();
                  setSearch(suggestions[activeSuggestion].name);
                  setIsSearchFocused(false);
                  setActiveSuggestion(-1);
                } else if (event.key === "Escape") {
                  setIsSearchFocused(false);
                  setActiveSuggestion(-1);
                }
              }}
              placeholder=" "
              className={`${floatingControlClass} pl-5 pr-14`}
            />
            <button
              type="submit"
              aria-label="Search tournaments"
              className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/[0.08] bg-white/[0.035] text-foreground/55 transition hover:border-orange-300/20 hover:bg-orange-400/[0.08] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <circle cx="11" cy="11" r="7" strokeWidth={1.8} />
                <path strokeLinecap="round" strokeWidth={1.8} d="m16 16 4 4" />
              </svg>
            </button>
            {isSearchFocused && suggestions.length > 0 && (
              <div
                id="tournament-search-suggestions"
                role="listbox"
                aria-label="Tournament suggestions"
                className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl"
              >
                {suggestions.map((tournament, index) => (
                  <button
                    type="button"
                    key={tournament.id}
                    id={`tournament-suggestion-${index}`}
                    role="option"
                    aria-selected={activeSuggestion === index}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setSearch(tournament.name);
                      setIsSearchFocused(false);
                      setActiveSuggestion(-1);
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition ${
                      activeSuggestion === index
                        ? "bg-orange-500/15 text-orange-200"
                        : "text-foreground/75 hover:bg-white/[0.06] hover:text-foreground"
                    }`}
                  >
                    <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-foreground/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <circle cx="11" cy="11" r="7" strokeWidth={1.8} />
                      <path strokeLinecap="round" strokeWidth={1.8} d="m16 16 4 4" />
                    </svg>
                    <span className="min-w-0 flex-1 truncate">{tournament.name}</span>
                    <span className="shrink-0 rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] uppercase tracking-wide text-foreground/40">
                      {tournament.category}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </FloatingField>
        </form>

        <div className="relative z-10 mt-5 flex flex-col gap-3 border-t border-white/[0.08] pt-5 sm:mt-6 sm:flex-row sm:items-start sm:justify-between sm:gap-5" aria-label="Tournament categories">
          <p className="shrink-0 pt-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-foreground/40">
            Filter by category
          </p>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {renderCategoryButtons(categories)}
          </div>
        </div>
        </div>
        </section>

        <section aria-labelledby="available-tournaments-heading">
        {registrationError && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.045] px-4 py-3 text-sm leading-6 text-amber-100/80">
            <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.5)]" />
            {registrationError}
          </div>
        )}

        {!loadError && (
          <div className="mb-5 flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="home-section-kicker">
                <span aria-hidden="true" className="home-kicker-line" />
                03 / FIELD REPORT
              </p>
              <h2 id="available-tournaments-heading" className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Open tournaments
              </h2>
            </div>
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.025] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-foreground/55">
              <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />
              {visibleTournaments.length} {visibleTournaments.length === 1 ? "match" : "matches"} found
            </p>
          </div>
        )}

        {loadError ? (
          <div role="alert" className="home-tournament-empty border-red-400/20">
            <div aria-hidden="true" className="home-tournament-radar">
              <span />
              <i />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-bold tracking-[0.22em] text-red-200/75">
                ARENA STATUS · CONNECTION LOST
              </p>
              <h2 className="mt-2 text-base font-semibold text-foreground">
                Tournaments could not be loaded
              </h2>
              <p className="mt-1 text-sm leading-6 text-foreground/55">{loadError}</p>
            </div>
            <span aria-hidden="true" className="home-tournament-corner border-red-300/30" />
          </div>
        ) : visibleTournaments.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleTournaments.map((tournament) => {
              const summary = registrationSummaries[tournament.id];
              const joinedCount = summary?.count ?? 0;
              return (
              <article
                key={tournament.id}
                className="home-tournament-card group relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.1] bg-[linear-gradient(180deg,#111319_0%,#0a0b0f_100%)] shadow-[0_22px_64px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.035)] transition duration-300 hover:-translate-y-1 hover:border-orange-300/30 hover:shadow-[0_30px_75px_rgba(0,0,0,0.46),0_0_32px_rgba(249,115,22,0.08)]"
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-0 z-20 h-px bg-gradient-to-r from-transparent via-orange-300/45 to-cyan-200/25" />
                <div
                  className="home-tournament-image relative aspect-[1.9/1] overflow-hidden bg-zinc-900 bg-cover bg-center sm:aspect-video"
                  style={{
                    backgroundImage: `url("/TB/${encodeURIComponent(tournament.bannerFile)}")`,
                  }}
                >
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 via-35% to-black/80 transition duration-300 group-hover:from-black/45" />
                  <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3.5 sm:p-4">
                    <span className="rounded-xl border border-white/15 bg-[#090a0e]/65 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl">
                      {tournament.category}
                    </span>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#090a0e]/65 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white/85 backdrop-blur-xl">
                        {tournament.status === "open" && <span aria-hidden="true" className="home-pulse-dot home-pulse-dot--cyan" />}
                        {tournament.status.replace("_", " ")}
                      </span>
                      <span className="shrink-0 rounded-xl border border-white/15 bg-[#090a0e]/65 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-white/85 backdrop-blur-xl">
                        {tournament.serialNumber ? `#${tournament.serialNumber}` : "TBA"}
                      </span>
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/65 sm:text-[10px]">
                        Core Strike Esports Org.
                      </p>
                      <p className="mt-1.5 line-clamp-2 max-w-[90%] text-2xl font-black uppercase leading-[0.98] tracking-[-0.035em] text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.7)] sm:text-3xl">
                        {tournament.name}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 p-3.5 sm:p-5">
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                    <div className="relative flex h-[68px] items-center justify-center overflow-hidden rounded-2xl border border-orange-300/[0.14] bg-[linear-gradient(140deg,rgba(249,115,22,0.09),rgba(255,255,255,0.018)_60%,transparent)] px-2.5 pb-5 pt-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] sm:h-[76px]">
                      <p className="text-center text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
                        {tournament.entryFee ? formatEntryFee(tournament.entryFee) : "Free"}
                      </p>
                      <p className="absolute inset-x-2 bottom-2 text-center text-[9px] font-bold uppercase tracking-[0.16em] text-orange-100/45">
                        Entry Fee
                      </p>
                    </div>
                    <div
                      className="relative flex h-[68px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(140deg,rgba(255,255,255,0.045),rgba(255,255,255,0.012)_70%)] px-2.5 pb-5 pt-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] sm:h-[76px]"
                      aria-label={`${joinedCount} of ${tournament.teamSlots} teams joined`}
                    >
                      <p className="flex items-baseline justify-center gap-1.5 text-center leading-none">
                        <span className="text-lg font-bold tabular-nums tracking-tight text-foreground sm:text-2xl">
                          {joinedCount}
                        </span>
                        <span className="text-lg font-bold tabular-nums tracking-tight text-foreground/60 sm:text-2xl">
                          / {tournament.teamSlots}
                        </span>
                      </p>
                      <p className="absolute inset-x-2 bottom-2 text-center text-[9px] font-bold uppercase tracking-[0.16em] text-foreground/40">
                        Team Slots
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[linear-gradient(110deg,rgba(255,255,255,0.025),rgba(0,0,0,0.22))] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)] sm:mt-4 sm:p-4 xl:flex-nowrap xl:gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-foreground/40">Registration closes</p>
                      <p className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-foreground/85 sm:text-sm">
                        <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-orange-300/80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <rect x="3.75" y="5.25" width="16.5" height="15" rx="2" strokeWidth={1.6} />
                          <path strokeLinecap="round" strokeWidth={1.6} d="M7.5 3.75v3m9-3v3M4 9.5h16" />
                        </svg>
                        <span className="min-w-0 xl:whitespace-nowrap">{formatRegistrationClose(tournament.registrationClosesAt)}</span>
                      </p>
                    </div>
                    <RegistrationCountdown
                      closesAt={tournament.registrationClosesAt}
                      isOpen={tournament.status === "open"}
                    />
                  </div>

                  <div className="relative mt-3 flex min-h-[88px] items-center justify-between gap-4 overflow-hidden rounded-2xl border border-orange-300/[0.16] bg-[linear-gradient(110deg,rgba(249,115,22,0.1),rgba(255,255,255,0.025)_54%,rgba(8,145,178,0.055))] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:mt-4 sm:px-5">
                    <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-10 h-32 w-32 rounded-full bg-orange-400/[0.09] blur-2xl" />
                    <div className="relative z-10 min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-orange-100/55">
                        Prize pool
                      </p>
                      <p className="mt-1 text-2xl font-black tabular-nums tracking-tight text-orange-100 drop-shadow-sm sm:text-3xl">
                        {tournament.prizeMoney ? formatAmount(tournament.prizeMoney) : "No prize"}
                      </p>
                    </div>
                    <span className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-orange-200/20 bg-black/20 text-orange-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
                      <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M8 21h8m-4-4v4m-7-16h14l-1 9H8L7 5Zm0 0L5 3m14 2 2-2" />
                      </svg>
                    </span>
                  </div>

                  <section
                    aria-label={`Joined teams, ${joinedCount} of ${tournament.teamSlots}`}
                    className="mt-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090a0d]/60 sm:mt-4"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3">
                      <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-foreground/60">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-200/80 shadow-[0_0_8px_rgba(103,232,249,0.45)]" />
                        Joined teams
                      </h3>
                      <span className="rounded-lg border border-orange-300/15 bg-orange-300/[0.06] px-2.5 py-1 text-[10px] font-bold tabular-nums text-orange-100/80">
                        {joinedCount}/{tournament.teamSlots}
                      </span>
                    </div>
                    {joinedCount > 0 ? (
                      <ol className="max-h-40 divide-y divide-white/[0.055] overflow-y-auto px-4">
                        {(summary?.teamNames ?? []).map((teamName, index) => (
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
                      <p className="flex items-center justify-center gap-2 px-4 py-4 text-xs text-foreground/40">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/20" />
                        No teams have joined yet.
                      </p>
                    )}
                  </section>

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5">
                    <Link
                      href={`/tournaments/${tournament.id}`}
                      className={secondaryCardActionClass}
                    >
                      View Details
                      <span aria-hidden="true" className="text-base leading-none text-cyan-100/70 transition-transform group-hover:translate-x-0.5">↗</span>
                    </Link>
                    {tournament.status === "open" &&
                    !expiredTournamentIds.includes(tournament.id) &&
                    (registrationSummaries[tournament.id]?.count ?? 0) < tournament.teamSlots ? (
                      serviceAccess === "signed-out" ? (
                        <Link
                          href="/sign-in"
                          className={primaryCardActionClass}
                        >
                          Sign in to join
                          <span aria-hidden="true" className="text-base leading-none transition-transform group-hover:translate-x-0.5">→</span>
                        </Link>
                      ) : serviceAccess === "profile-incomplete" ? (
                        <Link
                          href="/profile/edit"
                          className={primaryCardActionClass}
                        >
                          Complete profile
                          <span aria-hidden="true" className="text-base leading-none transition-transform group-hover:translate-x-0.5">→</span>
                        </Link>
                      ) : serviceAccess === "unavailable" ? (
                        <button
                          type="button"
                          disabled
                          className={disabledCardActionClass}
                        >
                          Unavailable
                        </button>
                      ) : !registrationError ? (
                      <Link
                        href={`/tournaments/${tournament.id}/join-flow`}
                        className={primaryCardActionClass}
                      >
                        Join Now
                        <span aria-hidden="true" className="text-base leading-none transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className={disabledCardActionClass}
                        >
                          Unavailable
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled
                        className={disabledCardActionClass}
                      >
                        {tournament.status === "full" || (registrationSummaries[tournament.id]?.count ?? 0) >= tournament.teamSlots
                          ? "Full"
                          : expiredTournamentIds.includes(tournament.id) || tournament.status === "closed"
                            ? "Registration closed"
                            : "Unavailable"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="home-tournament-empty sm:min-h-44">
            <div aria-hidden="true" className="home-tournament-radar">
              <span />
              <i />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-bold tracking-[0.22em] text-orange-200/70">
                ARENA STATUS · STANDBY
              </p>
              <h2 className="mt-2 text-base font-semibold text-foreground sm:text-lg">
                {tournaments.length === 0 ? "No tournaments have been posted yet" : "No tournaments found"}
              </h2>
              <p className="mt-1 text-sm leading-6 text-foreground/55">
                {tournaments.length === 0
                  ? "Posted tournaments will appear here."
                  : "Try another search or choose a different category."}
              </p>
            </div>
            <span aria-hidden="true" className="home-tournament-corner" />
          </div>
        )}
      </section>

      </div>
    </div>
  );
}
