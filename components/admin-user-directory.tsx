"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import AdminUserControls, { AdminUserAccountEditor } from "@/components/admin-user-controls";
import AdminUserProfileEditor from "@/components/admin-user-profile-editor";
import { FloatingField, floatingControlClass } from "@/components/floating-field";
import StyledSelect from "@/components/styled-select";

type PlayerRecord = {
  slot: number;
  full_name: string | null;
  game_uid: string | null;
  in_game_name: string | null;
  role: string | null;
  whatsapp_number: string | null;
  email: string | null;
  image: AdminImage | null;
};

type AdminImage = {
  previewUrl: string | null;
  downloadUrl: string | null;
};

type ManagerRecord = {
  full_name: string | null;
  whatsapp_number: string | null;
  phone_number: string | null;
  email: string | null;
};

type AdminUserRecord = {
  id: string;
  email: string | null;
  displayName: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  banned_until: string | null;
  suspended: boolean;
  banned: boolean;
  role: "user" | "moderator" | "admin" | "founder";
  team: {
    id: string;
    team_name: string | null;
    team_tag: string | null;
    social_link: string | null;
    logoImage: AdminImage | null;
  } | null;
  players: PlayerRecord[];
  manager: ManagerRecord | null;
};

type ModeratorTeamRecord = {
  id: string;
  team_name: string | null;
  team_tag: string | null;
  social_link: string | null;
  player_count: number;
  created_at: string;
};

type UserFilters = {
  search: string;
  role: string;
  status: string;
  joined: string;
  joinedAfter: number | null;
};

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

export default function AdminUserDirectory({
  admin,
  actorRole,
  actorId,
  users,
  teams,
  page,
  hasNextPage,
}: {
  admin: boolean;
  actorRole: "founder" | "admin" | "moderator";
  actorId: string;
  users: AdminUserRecord[];
  teams: ModeratorTeamRecord[];
  page: number;
  hasNextPage: boolean;
}) {
  const [filters, setFilters] = useState<UserFilters>({
    search: "",
    role: "all",
    status: "all",
    joined: "all",
    joinedAfter: null,
  });
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [modalMode, setModalMode] = useState<"view" | "edit">("view");

  const visibleUsers = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesQuery =
        !query ||
        [
          user.email,
          user.displayName,
          user.id,
          user.team?.team_name,
          user.team?.team_tag,
          user.manager?.full_name,
          ...user.players.map((player) => player.full_name),
          ...user.players.map((player) => player.in_game_name),
        ]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
      const matchesRole = filters.role === "all" || user.role === filters.role;
      const userStatus = user.banned ? "banned" : user.suspended ? "suspended" : "active";
      const matchesStatus = filters.status === "all" || userStatus === filters.status;
      const joinedAt = new Date(user.created_at).getTime();
      const matchesJoined =
        filters.joinedAfter === null || joinedAt >= filters.joinedAfter;
      return matchesQuery && matchesRole && matchesStatus && matchesJoined;
    });
  }, [filters, users]);

  const visibleTeams = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return teams.filter(
      (team) =>
        !query ||
        [team.team_name, team.team_tag]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query))
    );
  }, [filters.search, teams]);

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.role !== "all" ||
    filters.status !== "all" ||
    filters.joined !== "all";

  return (
    <section className="mt-6">
      <div className="admin-directory-filter rounded-xl border border-white/[0.08] p-4 sm:p-5">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-[2.625rem] w-[2.625rem] shrink-0 place-items-center rounded-xl border border-orange-400/25 bg-gradient-to-br from-orange-500/[0.16] via-orange-400/[0.06] to-white/[0.02] text-orange-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_8px_20px_-12px_rgba(249,115,22,0.5)]">
              <svg
                aria-hidden="true"
                className="h-[1.125rem] w-[1.125rem]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
                <circle cx="9" cy="6" r="2" fill="currentColor" />
                <circle cx="15" cy="12" r="2" fill="currentColor" />
                <circle cx="10" cy="18" r="2" fill="currentColor" />
              </svg>
            </span>
            <div className="min-w-0">
              <h2 className="text-[1.0625rem] font-bold tracking-tight text-foreground">
                {admin ? "Filter users" : "Filter teams"}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-foreground/55">
                {admin
                  ? "Search by name, email, or user ID and refine by role, status, or join date."
                  : "Search registered teams by team name or tag."}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Reset filters"
            title="Reset filters"
            disabled={!hasActiveFilters}
            onClick={() =>
              setFilters({
                search: "",
                role: "all",
                status: "all",
                joined: "all",
                joinedAfter: null,
              })
            }
            className="group inline-flex h-[2.25rem] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-sm font-semibold text-foreground/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-orange-400/45 hover:bg-orange-500/10 hover:text-orange-200 active:translate-y-0 active:scale-95 active:border-orange-400/60 active:bg-orange-500/15 active:text-orange-100 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 motion-reduce:transform-none motion-reduce:transition-none"
          >
            <svg
              aria-hidden="true"
              className="h-[0.95rem] w-[0.95rem] transition-transform duration-300 group-active:-rotate-90 motion-reduce:transition-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Reset</span>
          </button>
        </div>

        <div
          className={`grid items-end gap-3 ${
            admin
              ? "grid-cols-2 lg:grid-cols-[minmax(220px,1.4fr)_repeat(3,minmax(140px,1fr))]"
              : "grid-cols-1"
          }`}
        >
          <div className={admin ? "col-span-2 lg:col-span-1" : "col-span-1"}>
            <FloatingField
              id="admin-user-directory-search"
              label={admin ? "Name, email or user ID" : "Team name or tag"}
              className="admin-directory-search-floating-field"
            >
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
                id="admin-user-directory-search"
                type="search"
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({ ...current, search: event.target.value }))
                }
                placeholder=" "
                className={`${floatingControlClass} admin-user-directory-search pl-11 pr-4`}
              />
            </FloatingField>
          </div>
          {admin && (
            <>
              <FilterSelect
                ariaLabel="Role"
                value={filters.role}
                onChange={(role) => setFilters((current) => ({ ...current, role }))}
                options={[
                  ["all", "All roles"],
                  ["user", "User"],
                  ["moderator", "Moderator"],
                  ["admin", "Admin"],
                  ["founder", "Founder"],
                ]}
              />
              <FilterSelect
                ariaLabel="Status"
                value={filters.status}
                onChange={(status) => setFilters((current) => ({ ...current, status }))}
                options={[
                  ["all", "All statuses"],
                  ["active", "Active"],
                  ["suspended", "Suspended"],
                  ["banned", "Banned"],
                ]}
              />
              <FilterSelect
                ariaLabel="Joined"
                value={filters.joined}
                onChange={(joined) => {
                  const joinedAfter =
                    joined === "7d"
                      ? Date.now() - 7 * 24 * 60 * 60 * 1000
                      : joined === "30d"
                        ? Date.now() - 30 * 24 * 60 * 60 * 1000
                        : joined === "365d"
                          ? Date.now() - 365 * 24 * 60 * 60 * 1000
                          : null;
                  setFilters((current) => ({
                    ...current,
                    joined,
                    joinedAfter,
                  }));
                }}
                options={[
                  ["all", "Any date"],
                  ["7d", "Last 7 days"],
                  ["30d", "Last 30 days"],
                  ["365d", "Last 12 months"],
                ]}
              />
            </>
          )}
        </div>
      </div>

      {admin ? (
        visibleUsers.length ? (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/45">
                Account directory
              </p>
              <p className="inline-flex items-center gap-2 rounded-full border border-orange-400/20 bg-orange-400/[0.06] px-3 py-1 text-xs font-semibold tabular-nums text-orange-100">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400" aria-hidden="true" />
                <span>{visibleUsers.length} shown</span>
                <span aria-hidden="true" className="text-orange-300/40">
                  ·
                </span>
                <span className="text-foreground/65">Page {page}</span>
              </p>
            </div>

            <div className="admin-data-table mt-3 hidden overflow-x-auto rounded-xl border border-white/[0.08] xl:block">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead className="border-b border-white/[0.07] bg-white/[0.03] text-[11px] uppercase tracking-[0.1em] text-foreground/50">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold">
                      User
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-left font-semibold">
                      Email
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold">
                      Role
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-left font-semibold">
                      Joined
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.055]">
                  {visibleUsers.map((user) => {
                    const status = user.banned
                      ? "Banned"
                      : user.suspended
                        ? "Suspended"
                        : "Active";
                    const userName =
                      user.displayName ||
                      user.team?.team_name ||
                      user.email?.split("@")[0] ||
                      "User";
                    const secondaryTeamName =
                      user.team?.team_name &&
                      user.displayName &&
                      user.team.team_name !== user.displayName
                        ? user.team.team_name
                        : null;

                    return (
                      <tr
                        key={user.id}
                        className="align-middle transition-colors hover:bg-white/[0.022]"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex min-w-44 items-center gap-3">
                            <UserAvatar name={userName} image={user.team?.logoImage ?? null} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-[0.875rem] font-semibold text-foreground/90">
                                  {userName}
                                </p>
                                {user.team?.team_tag && (
                                  <span className="shrink-0 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground/60">
                                    {user.team.team_tag}
                                  </span>
                                )}
                              </div>
                              {secondaryTeamName && (
                                <p className="mt-0.5 truncate text-[11px] text-foreground/45">
                                  {secondaryTeamName}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <CopyableEmail email={user.email} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <RoleBadge role={user.role} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <StatusBadge status={status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[0.8125rem] font-medium tabular-nums text-foreground/65">
                          {dateFormatter.format(new Date(user.created_at))}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end">
                            <AdminUserControls
                              userId={user.id}
                              role={user.role}
                              suspended={user.suspended}
                              banned={user.banned}
                              actorRole={actorRole}
                              actorId={actorId}
                              viewOpen={selectedUser?.id === user.id && modalMode === "view"}
                              onView={() => {
                                setSelectedUser(user);
                                setModalMode("view");
                              }}
                              onEdit={() => {
                                setSelectedUser(user);
                                setModalMode("edit");
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 space-y-3 xl:hidden">
              {visibleUsers.map((user) => {
                const status = user.banned
                  ? "Banned"
                  : user.suspended
                    ? "Suspended"
                    : "Active";
                const userName =
                  user.displayName ||
                  user.team?.team_name ||
                  user.email?.split("@")[0] ||
                  "User";
                const secondaryTeamName =
                  user.team?.team_name &&
                  user.displayName &&
                  user.team.team_name !== user.displayName
                    ? user.team.team_name
                    : null;

                return (
                  <article
                    key={user.id}
                    className="rounded-xl border border-white/[0.08] bg-[#101115] p-4 transition-colors hover:border-white/[0.14]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar name={userName} image={user.team?.logoImage ?? null} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-[0.9rem] font-semibold text-foreground/95">
                              {userName}
                            </p>
                            {user.team?.team_tag && (
                              <span className="shrink-0 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground/60">
                                {user.team.team_tag}
                              </span>
                            )}
                          </div>
                          {secondaryTeamName && (
                            <p className="mt-0.5 truncate text-[11px] text-foreground/45">
                              {secondaryTeamName}
                            </p>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={status} />
                    </div>

                    <div className="mt-3 border-t border-white/[0.06] pt-3">
                      <CopyableEmail email={user.email} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <RoleBadge role={user.role} />
                      <span className="text-xs font-medium tabular-nums text-foreground/50">
                        Joined {dateFormatter.format(new Date(user.created_at))}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-end border-t border-white/[0.06] pt-3">
                      <AdminUserControls
                        userId={user.id}
                        role={user.role}
                        suspended={user.suspended}
                        banned={user.banned}
                        actorRole={actorRole}
                        actorId={actorId}
                        viewOpen={selectedUser?.id === user.id && modalMode === "view"}
                        onView={() => {
                          setSelectedUser(user);
                          setModalMode("view");
                        }}
                        onEdit={() => {
                          setSelectedUser(user);
                          setModalMode("edit");
                        }}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <EmptyDirectory message="No accounts match these filters." />
        )
      ) : visibleTeams.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {visibleTeams.map((team) => (
            <article
              key={team.id}
              className="rounded-xl border border-white/[0.08] bg-[#101115] p-4 transition-colors hover:border-orange-400/25 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground/90">
                  {team.team_name || "Unnamed team"}
                </h2>
                {team.team_tag && (
                  <span className="shrink-0 rounded-md border border-orange-400/20 bg-orange-400/[0.08] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-orange-200">
                    {team.team_tag}
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-foreground/55">
                <span>{team.player_count} roster players</span>
                <span>Created {dateFormatter.format(new Date(team.created_at))}</span>
              </div>
              {team.social_link && (
                <a
                  href={team.social_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-orange-200 underline decoration-orange-200/30 underline-offset-4 transition hover:text-orange-100"
                >
                  <span>Team social link</span>
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyDirectory message="No teams match this search." />
      )}

      <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4">
        {page > 1 ? (
          <Link
            href={`/admin/users?page=${page - 1}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2 text-xs font-semibold text-foreground/75 transition hover:border-orange-400/35 hover:bg-orange-400/[0.08] hover:text-orange-200"
          >
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            Previous page
          </Link>
        ) : (
          <span />
        )}
        <span className="rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-[11px] font-medium tabular-nums text-foreground/55">
          Page {page}
        </span>
        {hasNextPage ? (
          <Link
            href={`/admin/users?page=${page + 1}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2 text-xs font-semibold text-foreground/75 transition hover:border-orange-400/35 hover:bg-orange-400/[0.08] hover:text-orange-200"
          >
            Next page
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
        ) : (
          <span />
        )}
      </div>

      {selectedUser && (
        <UserDetailsModal
          key={`${selectedUser.id}-${modalMode}`}
          user={selectedUser}
          actorRole={actorRole}
          actorId={actorId}
          mode={modalMode}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </section>
  );
}

function UserDetailsModal({
  user,
  actorRole,
  actorId,
  mode,
  onClose,
}: {
  user: AdminUserRecord;
  actorRole: "founder" | "admin" | "moderator";
  actorId: string;
  mode: "view" | "edit";
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [activeTab, setActiveTab] = useState<"account" | "team">("account");
  const status = user.banned ? "Banned" : user.suspended ? "Suspended" : "Active";
  const userName = user.displayName || user.team?.team_name || user.email?.split("@")[0] || "User";

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusableElements = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => !element.closest("[hidden]"));
      if (!focusableElements.length) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center p-3 sm:p-6">
      <button
        type="button"
        aria-label="Close user details"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`user-details-title-${user.id}`}
        tabIndex={-1}
        className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-orange-400/20 bg-gradient-to-br from-zinc-900 via-zinc-950 to-orange-950/20 shadow-2xl shadow-black/60"
      >
        <header className="flex items-start gap-3.5 border-b border-white/[0.08] bg-gradient-to-r from-white/[0.025] via-transparent to-orange-400/[0.04] px-4 py-4 sm:items-center sm:px-6">
          <UserAvatar name={userName} image={user.team?.logoImage ?? null} />
          <div className="min-w-0 flex-1">
            <h2
              id={`user-details-title-${user.id}`}
              className="truncate text-base font-bold text-foreground sm:text-lg"
            >
              {userName}
              {user.team?.team_tag && (
                <span className="ml-1.5 text-sm font-medium text-foreground/55">
                  ({user.team.team_tag})
                </span>
              )}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RoleBadge role={user.role} />
              <StatusBadge status={status} />
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/60 transition hover:border-orange-400/35 hover:bg-orange-400/10 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className="overflow-y-auto p-4 sm:p-6">
          {mode === "view" ? (
            <ProfileDetails user={user} />
          ) : (
            <>
              <div
                role="tablist"
                aria-label="User edit sections"
                className="mb-4 grid grid-cols-2 gap-2 border-b border-white/[0.08] pb-3"
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  const nextTab = activeTab === "account" ? "team" : "account";
                  setActiveTab(nextTab);
                  document.getElementById(`edit-tab-${user.id}-${nextTab}`)?.focus();
                }}
              >
                {([
                  ["account", "Account info"],
                  ["team", "Team info"],
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    id={`edit-tab-${user.id}-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    aria-controls={`edit-panel-${user.id}-${tab}`}
                    tabIndex={activeTab === tab ? 0 : -1}
                    onClick={() => setActiveTab(tab)}
                    className={`min-h-11 cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 ${
                      activeTab === tab
                        ? "border-orange-400/30 bg-gradient-to-r from-orange-400/[0.14] to-orange-400/[0.06] text-orange-100"
                        : "border-white/[0.08] bg-white/[0.02] text-foreground/55 hover:border-white/[0.16] hover:text-foreground/80"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div
                id={`edit-panel-${user.id}-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`edit-tab-${user.id}-${activeTab}`}
                tabIndex={0}
                className="min-w-0 focus-visible:outline-none"
              >
                {activeTab === "account" ? (
                  <AdminUserAccountEditor
                    userId={user.id}
                    email={user.email}
                    role={user.role}
                    actorRole={actorRole}
                    actorId={actorId}
                  />
                ) : actorRole !== "founder" ? (
                  <p className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 text-sm leading-6 text-foreground/60 sm:p-5">
                    Only the Founder can edit team, player, and manager information.
                  </p>
                ) : user.team ? (
                  <AdminUserProfileEditor
                    userId={user.id}
                    team={{
                      team_name: user.team.team_name,
                      team_tag: user.team.team_tag,
                      social_link: user.team.social_link,
                    }}
                    players={user.players}
                    manager={user.manager}
                  />
                ) : (
                  <p className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.015] p-4 text-sm leading-6 text-foreground/60 sm:p-5">
                    This user does not have a team profile to edit.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminProfileImage({
  label,
  alt,
  image,
  showDetails = true,
  showDownload = true,
  compactImage = false,
}: {
  label: string;
  alt: string;
  image: AdminImage | null;
  showDetails?: boolean;
  showDownload?: boolean;
  compactImage?: boolean;
}) {
  return (
    <div className={showDetails ? "flex items-start gap-2" : compactImage ? "w-20" : "w-24"}>
      <div
        className={`flex ${
          compactImage ? "h-20 w-20" : "h-24 w-24"
        } shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-zinc-950`}
      >
        {image?.previewUrl ? (
          <a
            href={image.previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open full-size ${label.toLowerCase()}`}
            className="h-full w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.previewUrl} alt={alt} className="h-full w-full object-contain" />
          </a>
        ) : (
          <span className="px-2 text-center text-[10px] text-foreground/35">
            {image ? "Image unavailable" : "No image uploaded"}
          </span>
        )}
      </div>
      {showDetails && (
        <div className="min-w-0 rounded-xl border border-white/[0.06] bg-black/20 p-1.5">
          <p className="text-xs font-medium text-foreground/70">{label}</p>
          {image?.previewUrl && (
            <p className="mt-1 text-[10px] text-foreground/40">
              Select the image to view full size.
            </p>
          )}
          {showDownload && image?.downloadUrl ? (
            <a
              href={image.downloadUrl}
              className="mt-2 inline-flex rounded-lg border border-orange-400/20 px-2.5 py-1.5 text-[11px] font-medium text-orange-200 transition hover:border-orange-400/40 hover:bg-orange-400/[0.06]"
            >
              Download image
            </a>
          ) : null}
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  ariaLabel,
  value,
  onChange,
  options,
}: {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <StyledSelect
      ariaLabel={ariaLabel}
      value={value}
      onChange={onChange}
      options={options.map(([optionValue, optionLabel]) => ({
        value: optionValue,
        label: optionLabel,
      }))}
    />
  );
}

function UserAvatar({ name, image }: { name: string; image: AdminImage | null }) {
  const initials = name.trim().slice(0, 1).toUpperCase() || "U";
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <span
      aria-hidden="true"
      className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-orange-400/20 bg-orange-400/[0.08] text-sm font-bold text-orange-200"
    >
      {image?.previewUrl && !imageFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.previewUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

function CopyableEmail({
  email,
  verificationStatus,
}: {
  email: string | null;
  verificationStatus?: "Verified" | "Unverified";
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copyEmail() {
    setCopyStatus("idle");
    try {
      if (!email || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable.");
      }
      await navigator.clipboard.writeText(email);
      setCopyStatus("copied");
    } catch (error) {
      console.error("Could not copy user email:", error);
      setCopyStatus("error");
    }
  }

  return (
    <>
      <div
        className={
          verificationStatus
            ? "flex min-w-0 items-center gap-2 whitespace-nowrap text-sm font-medium leading-5 text-foreground/85"
            : "inline-flex max-w-full items-center gap-2 whitespace-nowrap text-[0.8125rem] font-medium leading-5 text-foreground/75"
        }
      >
        <span className="min-w-0 truncate text-left" title={email || undefined}>
          {email || "—"}
        </span>
        {verificationStatus && (
          <span
            className={`shrink-0 text-xs font-semibold ${
              verificationStatus === "Verified" ? "text-emerald-200" : "text-amber-200"
            }`}
          >
            ({verificationStatus})
          </span>
        )}
        {email && (
          <button
            type="button"
            onClick={copyEmail}
            aria-label={copyStatus === "copied" ? "Email copied" : "Copy email to clipboard"}
            title={copyStatus === "copied" ? "Email copied" : "Copy email"}
            className={
              verificationStatus
                ? "grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg bg-orange-400/10 text-orange-100/80 transition hover:bg-orange-400/20 hover:text-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                : "grid h-[1.75rem] w-[1.75rem] shrink-0 cursor-pointer place-items-center rounded-lg border border-white/[0.07] bg-white/[0.025] text-foreground/45 transition hover:border-orange-400/35 hover:bg-orange-400/10 hover:text-orange-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
            }
          >
            {copyStatus === "copied" ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-3.5 w-3.5 text-emerald-300"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-3.5 w-3.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="8" y="8" width="13" height="13" rx="2" />
                <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </button>
        )}
      </div>
      {copyStatus === "copied" && (
        <span role="status" className="sr-only">
          Email copied to clipboard.
        </span>
      )}
      {copyStatus === "error" && (
        <span role="alert" className="mt-1 block text-[10px] text-red-300">
          Could not copy email. Check clipboard permission and try again.
        </span>
      )}
    </>
  );
}

function RoleBadge({ role }: { role: AdminUserRecord["role"] }) {
  const colors = {
    user: "border-sky-400/15 bg-sky-400/[0.06] text-sky-200",
    moderator: "border-violet-400/15 bg-violet-400/[0.06] text-violet-200",
    admin: "border-orange-400/15 bg-orange-400/[0.06] text-orange-200",
    founder: "border-amber-300/20 bg-amber-300/[0.07] text-amber-100",
  };
  const icons = {
    user: (
      <>
        <circle cx="8" cy="5" r="2.5" />
        <path d="M3.5 14c.5-2.7 2-4 4.5-4s4 1.3 4.5 4" />
      </>
    ),
    moderator: (
      <>
        <path d="M8 1.5 13 3.5v4c0 3-2.2 5.4-5 7-2.8-1.6-5-4-5-7v-4z" />
        <path d="m8 4.5.8 1.6 1.7.3-1.2 1.2.3 1.7L8 8.5l-1.6.8.3-1.7-1.2-1.2 1.7-.3L8 4.5z" />
      </>
    ),
    admin: (
      <>
        <path d="M8 1.5 13 3.5v4c0 3-2.2 5.4-5 7-2.8-1.6-5-4-5-7v-4z" />
        <path d="m5.5 7.5 1.7 1.7 3.3-3.5" />
      </>
    ),
    founder: <path d="m2 5 3.3 2.2L8 3l2.7 4.2L14 5l-1.4 7H3.4L2 5zm1.4 9h9.2" />,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${colors[role]}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5 shrink-0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icons[role]}
      </svg>
      {role}
    </span>
  );
}

function StatusBadge({ status }: { status: "Active" | "Suspended" | "Banned" }) {
  const colors = {
    Active: "border-emerald-400/15 bg-emerald-400/[0.06] text-emerald-200",
    Suspended: "border-amber-400/15 bg-amber-400/[0.06] text-amber-200",
    Banned: "border-red-400/15 bg-red-400/[0.06] text-red-200",
  };
  const dotColors = {
    Active: "bg-emerald-400",
    Suspended: "bg-amber-400",
    Banned: "bg-red-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${colors[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[status]}`} aria-hidden="true" />
      {status}
    </span>
  );
}

function ProfileDetails({ user }: { user: AdminUserRecord }) {
  const sectionClass =
    "rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-4 sm:p-5";
  const headingClass =
    "border-b border-white/[0.06] pb-2 text-xs font-bold uppercase tracking-[0.14em] text-orange-100/80";

  return (
    <div className="min-w-0">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={`${sectionClass} self-start`}>
          <h3 className={headingClass}>Account</h3>
          <div className="mt-4">
            <dl className="grid grid-cols-1 gap-2.5 text-xs">
              <EmailDetail
                email={user.email}
                verificationStatus={user.email_confirmed_at ? "Verified" : "Unverified"}
              />
              <CopyableDetail label="User ID" value={user.id} />
            </dl>
          </div>
        </section>
        {user.team ? (
          <>
            <section className={sectionClass}>
              <h3 className={headingClass}>Team profile</h3>
              <div className="mt-4 grid grid-cols-[5rem_minmax(0,1fr)] gap-3">
                <div>
                  <AdminProfileImage
                    label="Team logo"
                    alt={`${user.team.team_name || "Team"} logo`}
                    image={user.team.logoImage}
                    showDetails={false}
                    showDownload={false}
                    compactImage
                  />
                </div>
                <div className="grid min-w-0 content-start gap-2">
                  <dl className="flex min-w-0 flex-col justify-center rounded-xl border border-white/[0.08] bg-gradient-to-br from-white/[0.035] to-white/[0.015] px-3 py-2">
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground/40">
                      Team name
                    </dt>
                    <dd className="mt-1 break-words text-sm font-medium leading-5 text-foreground/85">
                      {user.team.team_name || "—"}
                      {user.team.team_tag && (
                        <span className="ml-1.5 text-xs text-foreground/50">
                          ({user.team.team_tag})
                        </span>
                      )}
                    </dd>
                  </dl>
                  {user.team.logoImage?.downloadUrl && (
                    <div className="flex min-w-0 items-center">
                      <a
                        href={user.team.logoImage.downloadUrl}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/20 px-2.5 py-1.5 text-xs font-medium text-orange-200 transition hover:border-orange-400/40 hover:bg-orange-400/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="h-3.5 w-3.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3 10.5v2A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5v-2" />
                        </svg>
                        Download image
                      </a>
                    </div>
                  )}
                </div>
                <dl className="col-span-2 min-w-0">
                  <CopyableDetail label="Social link" value={user.team.social_link} compact />
                </dl>
              </div>
            </section>
            <section className={`${sectionClass} lg:col-span-2`}>
              <h3 className={headingClass}>Players</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {user.players.map((player) => (
                  <div
                    key={`${user.id}-${player.slot}`}
                    className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-4 transition-colors hover:border-orange-400/25"
                  >
                    <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-3">
                      <AdminProfileImage
                        label="Player image"
                        alt={`${
                          player.in_game_name || player.full_name || `Player ${player.slot}`
                        } profile`}
                        image={player.image}
                        showDetails={false}
                        showDownload={false}
                        compactImage
                      />
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-foreground/90">
                          {player.in_game_name || player.full_name || `Player ${player.slot}`}
                        </p>
                        <p className="mt-1 text-xs text-foreground/45">
                          Slot {player.slot}
                          {player.role ? ` · ${player.role}` : ""}
                        </p>
                      </div>
                    </div>
                    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                      {player.full_name && (
                        <CopyableDetail label="Full name" value={player.full_name} compact />
                      )}
                      {player.game_uid && (
                        <CopyableDetail label="Game UID" value={player.game_uid} compact />
                      )}
                      {player.email && (
                        <CopyableDetail label="Email" value={player.email} compact />
                      )}
                      {player.whatsapp_number && (
                        <CopyableDetail label="WhatsApp" value={player.whatsapp_number} compact />
                      )}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
            {user.manager ? (
              <section className={`${sectionClass} lg:col-span-2`}>
                <h3 className={headingClass}>Manager</h3>
                <dl className="mt-4 grid gap-2.5 text-xs sm:grid-cols-2">
                  {user.manager.full_name && (
                    <CopyableDetail label="Name" value={user.manager.full_name} compact />
                  )}
                  {user.manager.email && (
                    <CopyableDetail label="Email" value={user.manager.email} compact />
                  )}
                  {user.manager.whatsapp_number && (
                    <CopyableDetail
                      label="WhatsApp"
                      value={user.manager.whatsapp_number}
                      compact
                    />
                  )}
                  {user.manager.phone_number && (
                    <CopyableDetail label="Phone" value={user.manager.phone_number} compact />
                  )}
                </dl>
              </section>
            ) : null}
          </>
        ) : (
          <section className={sectionClass}>
            <h3 className={headingClass}>Team profile</h3>
            <p className="mt-3 text-sm text-foreground/55">
              This user has not added team information yet.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

function EmailDetail({
  email,
  verificationStatus,
}: {
  email: string | null;
  verificationStatus: "Verified" | "Unverified";
}) {
  return (
    <CopyableDetail
      label="Email"
      value={email}
      verificationStatus={verificationStatus}
    />
  );
}

function CopyableDetail({
  label,
  value,
  verificationStatus,
  compact = false,
}: {
  label: string;
  value: string | null;
  verificationStatus?: "Verified" | "Unverified";
  compact?: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copyValue() {
    setCopyStatus("idle");
    try {
      if (!value || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable.");
      }
      await navigator.clipboard.writeText(value);
      setCopyStatus("copied");
    } catch (error) {
      console.error(`Could not copy user ${label.toLowerCase()}:`, error);
      setCopyStatus("error");
    }
  }

  return (
    <div
      className={`min-w-0 rounded-xl border border-white/[0.08] bg-gradient-to-br from-white/[0.035] to-white/[0.015] transition-colors hover:border-orange-400/20 ${
        compact ? "py-2 pl-3 pr-2" : "py-3 pl-4 pr-3"
      }`}
    >
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground/40">
        {label}
      </dt>
      <dd className="mt-1 flex min-w-0 items-center gap-2 whitespace-nowrap text-sm font-medium leading-5 text-foreground/85">
        <span className="min-w-0 truncate" title={value || undefined}>
          {value || "—"}
        </span>
        {verificationStatus && (
          <span
            className={`shrink-0 text-xs font-semibold ${
              verificationStatus === "Verified" ? "text-emerald-200" : "text-amber-200"
            }`}
          >
            ({verificationStatus})
          </span>
        )}
        {value && (
          <button
            type="button"
            onClick={copyValue}
            aria-label={
              copyStatus === "copied"
                ? `${label} copied`
                : `Copy ${label.toLowerCase()} to clipboard`
            }
            title={copyStatus === "copied" ? `${label} copied` : `Copy ${label.toLowerCase()}`}
            className={`${
              compact ? "h-7 w-7" : "h-8 w-8"
            } ml-auto grid shrink-0 cursor-pointer place-items-center rounded-lg bg-orange-400/10 text-orange-100/80 transition hover:bg-orange-400/20 hover:text-orange-50 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70`}
          >
            {copyStatus === "copied" ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-4 w-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="8" y="8" width="13" height="13" rx="2" />
                <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </button>
        )}
      </dd>
      {copyStatus === "copied" && (
        <span role="status" className="sr-only">
          {label} copied to clipboard.
        </span>
      )}
      {copyStatus === "error" && (
        <span role="alert" className="mt-1 block text-[10px] text-red-300">
          Could not copy {label.toLowerCase()}. Check clipboard permission and try again.
        </span>
      )}
    </div>
  );
}

function EmptyDirectory({ message }: { message: string }) {
  return (
    <div className="mt-4 rounded-xl border border-dashed border-white/10 px-5 py-12 text-center text-sm text-foreground/45">
      {message}
    </div>
  );
}