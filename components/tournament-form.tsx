"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  TOURNAMENT_BANNERS,
  TOURNAMENT_CATEGORIES,
  type TournamentBanner,
  type TournamentCategory,
} from "@/lib/tournament-constants";
import {
  saveTournamentAction,
  type TournamentFormState,
} from "@/app/admin/tournaments/new/actions";
import { BackLink } from "@/components/back-link";
import StyledSelect from "@/components/styled-select";
import type { Tournament } from "@/lib/tournament-types";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import { AdminPageHeading } from "@/components/admin-workspace-ui";

const initialState: TournamentFormState = {};
const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, minute) =>
  String(minute).padStart(2, "0")
);
const PERIODS = ["AM", "PM"];
const DISABLED_CATEGORY_OPTIONS = ["Lone Wolf", "Clash Squad"] as const;

function toBangladeshInputValue(value: string) {
  return new Date(new Date(value).getTime() + 6 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16);
}

function formatDeadlineDisplay(value: string) {
  if (!value) return "Select date & time";
  const [datePart, timePart = ""] = value.split("T");
  const [year, month, day] = datePart.split("-");
  const [hourPart = "", minute = ""] = timePart.split(":");
  const hourNumber = Number(hourPart);
  const hour12 = hourNumber % 12 || 12;
  const period = hourNumber >= 12 ? "PM" : "AM";
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthName = monthNames[Number(month) - 1];
  return monthName && day && year
    ? `${day} ${monthName} ${year}${timePart ? `, ${hour12}:${minute} ${period}` : ""}`
    : value;
}

function ScrollPickerColumn({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [manualDraft, setManualDraft] = useState<string | null>(null);

  useEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement) return;
    const selectedIndex = options.indexOf(value);
    if (selectedIndex >= 0) scrollElement.scrollTop = selectedIndex * 36;
  }, [options, value]);

  useEffect(
    () => () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    },
    []
  );

  const commitManualValue = () => {
    const trimmedValue = (manualDraft ?? value).trim();
    const normalizedValue =
      label === "AM/PM"
        ? trimmedValue.toUpperCase()
        : label === "Minute"
          ? String(Number(trimmedValue)).padStart(2, "0")
          : String(Number(trimmedValue));
    if (trimmedValue && options.includes(normalizedValue)) {
      onChange(normalizedValue);
    }
    setManualDraft(null);
  };

  return (
    <div className="min-w-0 flex-1">
      <span className="mb-1 block text-center text-[10px] font-medium text-foreground/45">
        {label}
      </span>
      <div className="relative">
        <div
          ref={scrollRef}
          aria-label={label}
          className="h-52 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-zinc-950/80 pt-[86px] pb-[86px] [scrollbar-width:thin] [scrollbar-color:#71320f_transparent]"
          onScroll={(event) => {
            if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
            const element = event.currentTarget;
            scrollTimerRef.current = setTimeout(() => {
              const centerIndex = Math.floor(
                (element.scrollTop + 18) / 36
              );
              const selectedOption = options[centerIndex];
              if (selectedOption) onChange(selectedOption);
            }, 100);
          }}
        >
          {options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={value === option}
              onClick={() => onChange(option)}
              className={`flex h-9 w-full snap-center items-center justify-center text-sm transition ${
                value === option
                  ? "font-semibold text-orange-300"
                  : "text-foreground/45 hover:text-foreground/80"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10 rounded-t-xl bg-gradient-to-b from-zinc-950 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 rounded-b-xl bg-gradient-to-t from-zinc-950 to-transparent" />
        <div className="pointer-events-none absolute inset-x-1 top-1/2 h-9 -translate-y-1/2 rounded-lg border-y border-orange-400/20 bg-orange-400/[0.06]" />
      </div>
      <input
        aria-label={`${label} manual input`}
        type="text"
        inputMode={label === "AM/PM" ? "text" : "numeric"}
        maxLength={2}
        value={manualDraft ?? value}
        onChange={(event) => {
          const nextValue =
            label === "AM/PM"
              ? event.currentTarget.value.replace(/[^a-z]/gi, "").toUpperCase()
              : event.currentTarget.value.replace(/\D/g, "");
          setManualDraft(nextValue.slice(0, 2));
        }}
        onBlur={commitManualValue}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className="mt-2 h-9 w-full rounded-lg border border-white/10 bg-zinc-950 px-2 text-center text-xs text-foreground outline-none transition placeholder:text-foreground/30 focus:border-orange-500/70 focus:ring-2 focus:ring-orange-500/20"
      />
    </div>
  );
}

function RegistrationDeadlinePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const [year, month] = value.split("T")[0].split("-").map(Number);
    return year && month ? new Date(year, month - 1, 1) : new Date();
  });
  const pickerRef = useRef<HTMLDivElement>(null);
  const [datePart = "", timePart = ""] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [selectedTime, setSelectedTime] = useState(timePart || "12:00");
  const [hour24 = "12", minute = "00"] = selectedTime.split(":");
  const hour24Number = Number(hour24);
  const hour = String(hour24Number % 12 || 12);
  const period = hour24Number >= 12 ? "PM" : "AM";
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);
  const firstWeekday = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth(),
    1
  ).getDay();
  const daysInMonth = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth() + 1,
    0
  ).getDate();
  const calendarDays: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectDay = (selectedDay: number) => {
    const nextDate = [
      visibleMonth.getFullYear(),
      String(visibleMonth.getMonth() + 1).padStart(2, "0"),
      String(selectedDay).padStart(2, "0"),
    ].join("-");
    onChange(`${nextDate}T${selectedTime}`);
  };

  const updateTime = (
    nextHour: string,
    nextMinute: string,
    nextPeriod: string
  ) => {
    const nextHour24 =
      (Number(nextHour) % 12) + (nextPeriod === "PM" ? 12 : 0);
    const nextTime = `${String(nextHour24).padStart(2, "0")}:${nextMinute}`;
    setSelectedTime(nextTime);
    if (datePart) onChange(`${datePart}T${nextTime}`);
  };

  return (
    <div ref={pickerRef} className="relative h-[3.25rem] w-full">
      <input
        type="hidden"
        name="registrationCloseDateTime"
        value={value}
      />
      <button
        type="button"
        aria-label="Select registration close date and time"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-[3.25rem] w-full items-center justify-between rounded-full border border-white/10 bg-zinc-950 px-4 py-3 text-left text-sm outline-none transition hover:border-white/20 focus-visible:border-orange-500/70 focus-visible:ring-2 focus-visible:ring-orange-500/20"
      >
        <span className={value ? "truncate text-foreground" : "truncate text-foreground/55"}>
          {formatDeadlineDisplay(value)}
        </span>
        <span className="ml-2 grid h-8 w-8 shrink-0 place-items-center text-orange-300">
          <CalendarClockIcon />
        </span>
      </button>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose registration close date and time"
            className="relative max-h-[calc(100dvh-2rem)] w-full max-w-[42rem] overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 p-4 shadow-2xl shadow-black/60"
          >
            <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-3">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setVisibleMonth(
                        new Date(
                          visibleMonth.getFullYear(),
                          visibleMonth.getMonth() - 1,
                          1
                        )
                      )
                    }
                    className="grid h-8 w-8 place-items-center rounded-full text-foreground/70 transition hover:bg-white/[0.06] hover:text-foreground"
                  >
                    ‹
                  </button>
                  <span className="text-sm font-semibold text-foreground">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setVisibleMonth(
                        new Date(
                          visibleMonth.getFullYear(),
                          visibleMonth.getMonth() + 1,
                          1
                        )
                      )
                    }
                    className="grid h-8 w-8 place-items-center rounded-full text-foreground/70 transition hover:bg-white/[0.06] hover:text-foreground"
                  >
                    ›
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-foreground/45">
                  {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((weekday) => (
                    <span key={weekday} className="py-1">
                      {weekday}
                    </span>
                  ))}
                  {calendarDays.map((calendarDay, index) =>
                    calendarDay === null ? (
                      <span key={`empty-${index}`} />
                    ) : (
                      <button
                        key={calendarDay}
                        type="button"
                        aria-label={`${monthLabel.split(" ")[0]} ${calendarDay}, ${visibleMonth.getFullYear()}`}
                        aria-pressed={
                          year === visibleMonth.getFullYear() &&
                          month === visibleMonth.getMonth() + 1 &&
                          day === calendarDay
                        }
                        onClick={() => selectDay(calendarDay)}
                        className={`grid aspect-square place-items-center rounded-lg text-xs transition ${
                          year === visibleMonth.getFullYear() &&
                          month === visibleMonth.getMonth() + 1 &&
                          day === calendarDay
                            ? "bg-orange-500 font-semibold text-white"
                            : "text-foreground/75 hover:bg-orange-500/15 hover:text-orange-200"
                        }`}
                      >
                        {calendarDay}
                      </button>
                    )
                  )}
                </div>
              </div>
              <div className="border-l border-white/10 pl-3">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-foreground/55">
                <ClockIcon />
                Registration closes at
                <span className="ml-auto text-[11px] text-foreground/40">
                  Bangladesh time
                </span>
              </div>
              <div className="flex gap-2">
                <ScrollPickerColumn
                  label="Hour"
                  options={HOURS}
                  value={hour}
                  onChange={(nextHour) =>
                    updateTime(nextHour, minute, period)
                  }
                />
                <ScrollPickerColumn
                  label="Minute"
                  options={MINUTES}
                  value={minute}
                  onChange={(nextMinute) =>
                    updateTime(hour, nextMinute, period)
                  }
                />
                <ScrollPickerColumn
                  label="AM/PM"
                  options={PERIODS}
                  value={period}
                  onChange={(nextPeriod) =>
                    updateTime(hour, minute, nextPeriod)
                  }
                />
              </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TournamentForm({
  tournament,
}: {
  tournament?: Tournament;
}) {
  const bangladeshDeadline = tournament
    ? toBangladeshInputValue(tournament.registrationClosesAt)
    : "";
  const [registrationDeadline, setRegistrationDeadline] =
    useState(bangladeshDeadline);
  const canChooseStatus =
    !tournament || ["draft", "open"].includes(tournament.status);
  const [status, setStatus] = useState<"draft" | "open">(
    tournament?.status === "open" ? "open" : "draft"
  );
  const [teamSlots, setTeamSlots] = useState(
    String(tournament?.teamSlots ?? "")
  );
  const [selectedBanner, setSelectedBanner] = useState<TournamentBanner>(
    TOURNAMENT_BANNERS.find((banner) => banner.file === tournament?.bannerFile) ??
      TOURNAMENT_BANNERS[0]
  );
  const [category, setCategory] = useState<TournamentCategory | "">(
    TOURNAMENT_CATEGORIES.find((option) => option === tournament?.category) ?? ""
  );
  const [state, formAction, pending] = useActionState(
    saveTournamentAction,
    initialState
  );

  const handleCategoryChange = (option: TournamentCategory) => {
    setCategory(option);
    if (option === "Scrim" || option === "Blast") {
      setTeamSlots("12");
    } else if (category === "Scrim" || category === "Blast") {
      setTeamSlots("");
    }
  };

  const categoryLabelClass = (option: TournamentCategory) => {
    const active = category === option;
    return `inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors duration-200 has-[:focus-visible]:outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-500/70 sm:w-fit sm:text-sm ${
      active
        ? "border-orange-400/50 bg-orange-400/10 text-orange-200"
        : "border-white/10 bg-zinc-950 text-foreground/60 hover:border-white/20"
    }`;
  };

  const categoryOptions = (options: readonly TournamentCategory[]) =>
    options.map((option) => (
      <label key={option} className={categoryLabelClass(option)}>
        <input
          className="h-4 w-4 shrink-0 accent-orange-500"
          type="radio"
          name="category"
          value={option}
          checked={category === option}
          onChange={() => handleCategoryChange(option)}
          required={option === TOURNAMENT_CATEGORIES[0]}
        />
        <span>{option}</span>
      </label>
    ));

  const disabledCategoryOptions = () =>
    DISABLED_CATEGORY_OPTIONS.map((option) => (
      <label
        key={option}
        title={`${option} will be available once it is added to the database.`}
        className="inline-flex h-10 w-full cursor-not-allowed items-center justify-between gap-2 rounded-full border border-dashed border-white/10 bg-zinc-950/60 px-3 text-xs font-medium text-foreground/45 sm:w-fit sm:text-sm"
      >
        <input
          className="h-4 w-4 shrink-0 accent-orange-500"
          type="radio"
          disabled
          aria-label={`${option}, coming soon`}
        />
        <span>{option}</span>
      </label>
    ));

  return (
    <div className="mx-auto w-full max-w-6xl">
      <BackLink href="/admin/tournament-lists">Back to tournament lists</BackLink>
      <div className="mt-4">
        <AdminPageHeading
          title={tournament ? "Edit tournament" : "Post a tournament"}
          description="Configure tournament presentation, capacity, deadline, rules, and publishing status."
        />
      </div>

      <form
        action={formAction}
        className="mt-6 space-y-5"
      >
        {tournament && (
          <input type="hidden" name="tournamentId" value={tournament.id} />
        )}
        {state.error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/25 bg-red-500/[0.07] px-4 py-3 text-sm text-red-200"
          >
            {state.error}
          </div>
        )}
        <section className="admin-management-section">
          <header className="admin-management-section-header">
            <div>
              <p>Tournament identity</p>
              <h2>Presentation & details</h2>
            </div>
            <span>16:9 preview</span>
          </header>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.95fr)]">
            <span
              aria-hidden="true"
              className="block aspect-video w-full rounded-lg border border-white/10 bg-zinc-950 bg-cover bg-center"
              style={{ backgroundImage: `url("${selectedBanner.src}")` }}
            />
            <div className="grid content-start gap-5">
              <FloatingField id="tournament-name" label="Tournament name">
                <input
                  id="tournament-name"
                  name="name"
                  type="text"
                  maxLength={120}
                  required
                  defaultValue={tournament?.name}
                  placeholder=" "
                  className={`${floatingControlClass} min-h-[3.25rem] rounded-lg py-3 text-left`}
                />
              </FloatingField>
              <FloatingField id="banner-file" label="Banner image">
                <StyledSelect
                  id="banner-file"
                  name="bannerFile"
                  required
                  value={selectedBanner.file}
                  onChange={(file) => {
                    const nextBanner = TOURNAMENT_BANNERS.find(
                      (banner) => banner.file === file
                    );
                    if (nextBanner) setSelectedBanner(nextBanner);
                  }}
                  variant="floating"
                  options={TOURNAMENT_BANNERS.map((banner) => ({
                    value: banner.file,
                    label: banner.file,
                  }))}
                />
              </FloatingField>
            </div>
          </div>
        </section>


        <section className="admin-management-section">
          <header className="admin-management-section-header">
            <div>
              <p>Classification</p>
              <h2>Tournament category</h2>
            </div>
          </header>
          <fieldset>
            <legend className="sr-only">Tournament category</legend>
          <div className="space-y-2 sm:hidden">
            <div className="grid grid-cols-2 gap-2">
              {categoryOptions(["Scrim", "Blast"])}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {categoryOptions(["Weekly Series", "Monthly Series"])}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {categoryOptions(["Tier-1", "Tier-2", "Tier-3"])}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {disabledCategoryOptions()}
            </div>
          </div>
          <div className="hidden w-full flex-wrap items-center justify-between gap-2 sm:flex">
            {categoryOptions(TOURNAMENT_CATEGORIES)}
            {disabledCategoryOptions()}
          </div>
          </fieldset>
        </section>

        <section className="admin-management-section">
          <header className="admin-management-section-header">
            <div>
              <p>Operations</p>
              <h2>Entry, prize & registration</h2>
            </div>
          </header>
          <div className="tournament-metrics-grid grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_16rem]">
          <FloatingField id="tournament-entry-fee" label="Entry fee (৳)">
            <input
              id="tournament-entry-fee"
              name="entryFee"
              type="text"
              inputMode="decimal"
              maxLength={13}
              required
              defaultValue={tournament?.entryFee}
              placeholder=" "
              className={`${floatingControlClass} min-h-[3.25rem] rounded-full py-3 text-left`}
            />
          </FloatingField>
          <FloatingField id="tournament-prize-money" label="Prize money (৳)">
            <input
              id="tournament-prize-money"
              name="prizeMoney"
              type="text"
              inputMode="decimal"
              maxLength={13}
              required
              defaultValue={tournament?.prizeMoney}
              placeholder=" "
              className={`${floatingControlClass} min-h-[3.25rem] rounded-full py-3 text-left`}
            />
          </FloatingField>
          <FloatingField id="tournament-team-slots" label="Team slots">
            <input
              id="tournament-team-slots"
              name="teamSlots"
              type="text"
              inputMode="numeric"
              maxLength={5}
              pattern="[0-9]{1,5}"
              required
              value={teamSlots}
              onChange={(event) => setTeamSlots(event.currentTarget.value)}
              placeholder=" "
              className={`${floatingControlClass} min-h-[3.25rem] rounded-full py-3 text-left`}
            />
          </FloatingField>
          <RegistrationDeadlinePicker
            value={registrationDeadline}
            onChange={setRegistrationDeadline}
          />
          </div>
        </section>
        <section className="admin-management-section">
          <header className="admin-management-section-header">
            <div>
              <p>Rules & information</p>
              <h2>Public tournament content</h2>
            </div>
          </header>
        <FloatingField id="tournament-details" label="Tournament details">
          <textarea
            id="tournament-details"
            name="details"
            rows={5}
            maxLength={10000}
            required
            defaultValue={tournament?.details}
            placeholder=" "
            className={`${floatingControlClass} resize-y`}
          />
        </FloatingField>
        </section>

        <FloatingField id="tournament-rules" label="Tournament rules">
          <textarea
            id="tournament-rules"
            name="rules"
            rows={6}
            maxLength={10000}
            required
            defaultValue={tournament?.rules}
            placeholder=" "
            className={`${floatingControlClass} resize-y`}
          />
        </FloatingField>

        <div className="flex flex-col gap-4 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {canChooseStatus ? (
              <fieldset className="flex flex-wrap items-center gap-2">
                <legend className="mr-1 text-xs font-medium text-foreground/45">
                  Initial status
                </legend>
                {(["draft", "open"] as const).map((option) => {
                  const active = status === option;
                  return (
                    <label key={option} className="cursor-pointer">
                      <input
                        className="peer sr-only"
                        type="radio"
                        name="status"
                        value={option}
                        checked={active}
                        onChange={() => setStatus(option)}
                      />
                      <span className="inline-flex rounded-full border border-white/10 bg-white/[0.025] px-4 py-2 text-sm font-medium capitalize text-foreground/60 transition hover:border-white/20 hover:text-foreground peer-checked:border-orange-500/50 peer-checked:bg-orange-500/15 peer-checked:text-orange-200 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-orange-500/70">
                        {option}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            ) : (
              <>
                <input type="hidden" name="status" value={status} />
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium capitalize text-foreground/65">
                  Status: {tournament.status.replace("_", " ")}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Link
              href="/admin/tournament-lists"
              className="rounded-xl border border-white/10 px-5 py-3 text-center text-sm font-semibold text-foreground/75 transition hover:bg-white/[0.04]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={pending}
              className="rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-950/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending
                ? "Saving tournament..."
                : tournament
                  ? "Save changes"
                  : "Create tournament"}
            </button>
          </div>
        </div>
      </form>
      {state.success && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-4 py-3 text-sm text-emerald-200"
        >
          {state.success}{" "}
          <Link href="/admin/tournament-lists" className="font-semibold underline underline-offset-4">
            View tournaments
          </Link>
        </div>
      )}
    </div>
  );
}

function CalendarClockIcon() {
  return (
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
  );
}

function ClockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
