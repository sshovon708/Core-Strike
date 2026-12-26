"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { usePathname } from "next/navigation";
import { PROFILE_IMAGE_BUCKET } from "@/lib/profile";
import { createClient } from "@/lib/supabase/browser";
import { getSupabaseConfig } from "@/lib/supabase/config";

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Tournaments", href: "/tournaments" },
  { name: "Joined Tournaments", href: "/joined-tournaments" },
  { name: "About Us", href: "/about-us" },
  { name: "Contact Us", href: "/contact-us" },
];

const navIconPaths: Record<string, string> = {
  "/": "m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6",
  "/tournaments": "M8 21h8m-4-4v4m-7-16h14l-1 9H8L7 5Zm0 0L5 3m14 2 2-2",
  "/joined-tournaments": "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  "/about-us": "M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  "/contact-us": "M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.1-4.1A8.5 8.5 0 1 1 21 11.5Z",
  "/admin": "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z",
};

export default function Header() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isTournamentManager, setIsTournamentManager] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string>();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const notificationTriggerRef = useRef<HTMLButtonElement>(null);
  const notificationPanelRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : href.startsWith("/#") ? false : pathname?.startsWith(href);

  useEffect(() => {
    if (!getSupabaseConfig()) return;

    const supabase = createClient();
    let currentUserId: string | null = null;

    async function loadProfileBadge(userId: string) {
      const { data: team, error: teamError } = await supabase
        .from("teams")
        .select("logo_path")
        .eq("owner_id", userId)
        .maybeSingle();

      if (teamError) {
        console.error("Could not load the profile badge:", teamError.message);
        return;
      }

      let logoUrl: string | undefined;
      if (team?.logo_path) {
        const { data, error } = await supabase.storage
          .from(PROFILE_IMAGE_BUCKET)
          .createSignedUrl(team.logo_path, 60 * 60);
        if (error) {
          console.error("Could not create the profile badge URL:", error.message);
        } else {
          logoUrl = data.signedUrl;
        }
      }

      if (currentUserId === userId) {
        setProfileImageUrl(logoUrl);
      }
    }

    const refreshProfileBadge = () => {
      if (currentUserId) void loadProfileBadge(currentUserId);
    };
    window.addEventListener("core-strike-profile-updated", refreshProfileBadge);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      currentUserId = session?.user.id ?? null;
      setIsSignedIn(Boolean(session?.user));
      setIsTournamentManager(false);
      setProfileImageUrl(undefined);
      if (session?.user) {
        const userId = session.user.id;
        window.setTimeout(() => {
          void loadProfileBadge(userId);
          void supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", userId)
            .maybeSingle()
            .then(({ data, error }) => {
              if (error) {
                console.error("Could not check Admin Panel navigation access:", error.message);
                return;
              }
              if (currentUserId === userId) {
                setIsTournamentManager(
                  data?.role === "founder" ||
                  data?.role === "admin" ||
                  data?.role === "moderator"
                );
              }
            });
        }, 0);
      }
    });

    return () => {
      currentUserId = null;
      window.removeEventListener("core-strike-profile-updated", refreshProfileBadge);
      subscription.unsubscribe();
    };
  }, []);

  // Scroll হলে header এর shadow/background গাঢ় হবে
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu খোলা থাকলে page scroll বন্ধ + Esc দিয়ে বন্ধ
  useEffect(() => {
    if (!isMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isNotificationOpen) return;
    const previousOverflow = document.body.style.overflow;
    const trigger = notificationTriggerRef.current;
    document.body.style.overflow = "hidden";
    notificationPanelRef.current?.querySelector<HTMLButtonElement>("button")?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsNotificationOpen(false);
        return;
      }
      if (event.key !== "Tab" || !notificationPanelRef.current) return;

      const focusable = notificationPanelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [isNotificationOpen]);

  const iconBtn =
    "relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-foreground/75 transition hover:border-orange-400/25 hover:bg-orange-400/[0.08] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 xl:h-11 xl:w-11";
  const visibleNavLinks = isTournamentManager
    ? [...navLinks, { name: "Admin Panel", href: "/admin" }]
    : navLinks;

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          scrolled
            ? "border-b border-white/[0.09] bg-[#090a0e]/90 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            : "border-b border-white/[0.045] bg-[#090a0e]/75 backdrop-blur-lg"
        }`}
      >
      {/* উপরের পাতলা accent লাইন */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-orange-400 to-cyan-300/70" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 xl:h-20 xl:gap-4 xl:px-6">
        {/* Left: menu button + logo */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsNotificationOpen(false);
              setIsMenuOpen(true);
            }}
            className={`${iconBtn} xl:hidden`}
            aria-label="Open navigation menu"
            aria-expanded={isMenuOpen}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 7h16M4 12h10M4 17h16"
              />
            </svg>
          </button>

          <Link
            href="/"
            className="group relative flex h-12 w-32 shrink-0 items-center sm:h-16 sm:w-40 xl:h-16 xl:w-56"
          >
            <span className="absolute inset-0 rounded-full bg-orange-500/0 blur-xl transition group-hover:bg-orange-500/30" />
            <img
              src="/core-strike-esports-logo.svg"
              alt="Core Strike Logo"
              width={1200}
              height={438}
              className="relative h-full w-full object-contain"
              decoding="async"
            />
          </Link>
        </div>

        {/* Center: desktop nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 font-serif xl:flex">
          {visibleNavLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.name}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`group relative whitespace-nowrap rounded-lg px-2.5 py-2.5 text-sm tracking-wide transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 ${
                  active
                    ? "bg-orange-400/[0.07] font-semibold text-orange-100"
                    : "font-medium text-foreground/65 hover:bg-white/[0.035] hover:text-white"
                }`}
              >
                <span className="relative z-10">{link.name}</span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 left-1/2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-orange-200/80 transition-[width] duration-300 ease-out group-hover:w-3/5"
                />
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 left-1/2 h-0.5 w-3/5 -translate-x-1/2 rounded-full bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.45)]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: auth / user actions */}
        <div className="flex items-center gap-1 md:gap-3">
          {isSignedIn ? (
            <>
              <button
                ref={notificationTriggerRef}
                type="button"
                className={`group relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border text-foreground/70 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 xl:h-12 xl:w-12 ${
                  isNotificationOpen
                    ? "border-orange-300/35 bg-orange-400/[0.09] text-orange-100 shadow-[0_0_22px_rgba(249,115,22,0.12)]"
                    : "border-white/[0.09] bg-white/[0.025] hover:border-orange-300/30 hover:bg-orange-400/[0.07] hover:text-orange-100"
                }`}
                aria-label="Notifications"
                aria-haspopup="dialog"
                aria-expanded={isNotificationOpen}
                aria-controls="notification-sidebar"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsNotificationOpen(true);
                }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 transition-transform duration-200 group-hover:scale-110"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
              </button>

              <Link
                href="/wallet"
                aria-label="Wallet"
                aria-current={isActive("/wallet") ? "page" : undefined}
                title="Wallet"
                className={`group flex h-11 w-11 shrink-0 items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 xl:h-12 xl:w-auto xl:gap-2 xl:rounded-xl xl:border xl:p-1 xl:pl-1.5 xl:pr-3 ${
                  isActive("/wallet")
                    ? "text-orange-100 xl:border-orange-300/35 xl:bg-orange-400/[0.08] xl:shadow-[0_0_22px_rgba(249,115,22,0.1)]"
                    : "text-white/70 xl:border-white/[0.09] xl:bg-white/[0.025] xl:hover:border-orange-300/30 xl:hover:bg-orange-400/[0.06] xl:hover:text-orange-100"
                }`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-orange-300/15 bg-orange-400/[0.055] text-orange-200 transition-colors group-hover:border-orange-300/30 group-hover:bg-orange-300/[0.1] xl:h-8 xl:w-8">
                  <svg
                    aria-hidden="true"
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M3.75 6.75A2.25 2.25 0 016 4.5h12A2.25 2.25 0 0120.25 6.75v10.5A2.25 2.25 0 0118 19.5H6a2.25 2.25 0 01-2.25-2.25V6.75z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M3.75 8.25h14.5a2 2 0 012 2v3.5h-5a2.75 2.75 0 010-5.5h5"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.25 11.5h.01"
                    />
                  </svg>
                </span>
                <span className="hidden text-sm font-semibold tracking-wide text-white/80 transition-colors group-hover:text-white xl:inline">Wallet</span>
              </Link>

              <Link
                href="/profile"
                aria-label="Team profile"
                aria-current={isActive("/profile") ? "page" : undefined}
                title="Team profile"
                className={`group relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border p-[2px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 xl:h-12 xl:w-12 ${
                  isActive("/profile")
                    ? "border-orange-300/50 bg-gradient-to-br from-orange-300/35 via-orange-400/15 to-cyan-300/20 shadow-[0_0_22px_rgba(249,115,22,0.12)]"
                    : "border-white/[0.1] bg-gradient-to-br from-white/[0.08] via-white/[0.02] to-orange-400/[0.08] hover:border-orange-300/40 hover:shadow-[0_0_20px_rgba(249,115,22,0.1)]"
                }`}
              >
                <span className="grid h-full w-full place-items-center overflow-hidden rounded-[9px] border border-black/40 bg-[#0d0e12] text-orange-200" aria-hidden="true">
                  {profileImageUrl ? (
                    // Private bucket previews use expiring signed URLs.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profileImageUrl} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 21a8 8 0 00-16 0m8-8a4 4 0 100-8 4 4 0 000 8z" />
                    </svg>
                  )}
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-foreground transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="hidden items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 sm:inline-flex"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>

      <div
        className={`fixed inset-0 z-[70] ${
          isNotificationOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!isNotificationOpen}
        inert={!isNotificationOpen}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close notifications"
          onClick={() => setIsNotificationOpen(false)}
          className={`absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${
            isNotificationOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          id="notification-sidebar"
          ref={notificationPanelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-sidebar-title"
          aria-describedby="notification-sidebar-description"
          className={`absolute right-0 top-0 flex h-full w-full max-w-[min(100vw,28rem)] flex-col border-l border-white/10 bg-[radial-gradient(ellipse_at_top_right,rgba(249,115,22,0.1),transparent_38%),linear-gradient(180deg,#101115_0%,#090a0d_52%,#0b0c10_100%)] text-foreground shadow-2xl transition-transform duration-300 ease-out ${
            isNotificationOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="h-[2px] w-full bg-gradient-to-r from-orange-300 via-orange-500 to-cyan-400/40" />
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-orange-300/20 bg-[linear-gradient(145deg,rgba(249,115,22,0.16),rgba(255,255,255,0.025))] text-orange-100 shadow-[0_8px_28px_rgba(249,115,22,0.1),inset_0_1px_0_rgba(255,255,255,0.07)]">
                <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M15 17h5l-1.4-1.4a2 2 0 0 1-.6-1.4V11a6 6 0 0 0-4.5-5.8V5a1.5 1.5 0 0 0-3 0v.2A6 6 0 0 0 6 11v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0v1a3 3 0 0 1-6 0v-1m6 0H9" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-orange-200/65">
                  Activity center
                </p>
                <h2 id="notification-sidebar-title" className="mt-1 text-lg font-bold tracking-tight text-white sm:text-xl">
                  Notifications
                </h2>
                <p className="mt-1 text-xs leading-5 text-foreground/50">Updates from your Core Strike activity.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsNotificationOpen(false)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.035] text-foreground/60 transition hover:border-orange-300/25 hover:bg-orange-300/[0.07] hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70"
              aria-label="Close notifications"
            >
              <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-6">
            <div className="relative isolate flex min-h-[min(54vh,30rem)] flex-col items-center justify-center overflow-hidden rounded-[1.75rem] border border-white/[0.09] bg-[linear-gradient(155deg,rgba(255,255,255,0.035),rgba(255,255,255,0.008)_58%,rgba(249,115,22,0.025))] px-6 py-10 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]">
              <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-56 w-56 -translate-x-1/2 -translate-y-[62%] rounded-full border border-orange-200/[0.07] shadow-[0_0_90px_rgba(249,115,22,0.045)]">
                <span className="absolute inset-5 rounded-full border border-white/[0.035]" />
              </div>
              <span className="relative grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.5rem] border border-orange-200/[0.18] bg-[linear-gradient(145deg,rgba(249,115,22,0.12),rgba(255,255,255,0.025))] text-orange-100/80 shadow-[0_14px_38px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.07)]">
                <svg aria-hidden="true" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.4} d="M15 17h5l-1.4-1.4a2 2 0 0 1-.6-1.4V11a6 6 0 0 0-4.5-5.8V5a1.5 1.5 0 0 0-3 0v.2A6 6 0 0 0 6 11v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0v1a3 3 0 0 1-6 0v-1m6 0H9" />
                </svg>
              </span>
              <p className="mt-6 text-[9px] font-bold uppercase tracking-[0.22em] text-orange-200/60">
                Inbox clear
              </p>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-white">
                You&apos;re all caught up
              </h3>
              <p id="notification-sidebar-description" className="mt-2 max-w-xs text-sm leading-6 text-foreground/55">
                When new updates arrive, you&apos;ll find them here.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-[60] xl:hidden ${
          isMenuOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen}
      >
      {/* Backdrop */}
      <div
        onClick={() => setIsMenuOpen(false)}
        className={`absolute inset-0 bg-black/10 backdrop-blur-[2px] transition-opacity duration-300 ${
          isMenuOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Panel */}
      <aside
        className={`absolute left-0 top-0 flex h-full w-[min(76%,18rem)] flex-col border-r border-white/10 bg-zinc-950 text-zinc-100 shadow-2xl transition-transform duration-300 ease-out ${
          isMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-[2px] w-full bg-gradient-to-r from-orange-500 via-red-500 to-transparent" />

        <div className="flex items-center justify-between border-b border-white/[0.08] bg-gradient-to-r from-white/[0.035] to-transparent px-5 py-4">
          <div className="relative h-14 w-40">
            <img
              src="/core-strike-esports-logo.svg"
              alt="Core Strike Logo"
              width={1200}
              height={438}
              className="h-full w-full object-contain"
              decoding="async"
            />
          </div>
          <button
            onClick={() => setIsMenuOpen(false)}
            className={iconBtn}
            aria-label="Close navigation menu"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <nav
          aria-label="Main navigation"
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4 font-serif"
        >
          <div className="mb-4 flex items-center gap-2 px-2">
            <span className="h-px w-5 bg-orange-300/70" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-100/65">
              Arena Explore
            </p>
          </div>
          <div className="space-y-1.5">
          {visibleNavLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center justify-between rounded-2xl border px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 ${
                  active
                    ? "border-orange-300/20 bg-gradient-to-r from-orange-400/[0.13] via-orange-500/[0.07] to-cyan-400/[0.035] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_24px_rgba(0,0,0,0.18)]"
                    : "border-transparent text-zinc-300 hover:border-white/[0.07] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition ${
                    active
                      ? "border-orange-300/20 bg-orange-300/[0.1] text-orange-100 shadow-[0_0_18px_rgba(249,115,22,0.08)]"
                      : "border-white/[0.07] bg-white/[0.025] text-zinc-400 group-hover:border-white/10 group-hover:text-zinc-200"
                  }`}>
                    <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={navIconPaths[link.href] ?? navIconPaths["/"]} />
                    </svg>
                  </span>
                  <span className="truncate">
                    {link.href === "/tournaments" ? "Tournaments Lists" : link.name}
                  </span>
                </span>
                {active && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-300 shadow-[0_0_10px_rgba(253,186,116,0.75)]" />}
              </Link>
            );
          })}
          </div>
        </nav>

        <div className="space-y-3 border-t border-white/10 p-4">
          {isSignedIn ? (
            <Link
              href="/profile"
              onClick={() => setIsMenuOpen(false)}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-base font-medium text-foreground transition hover:bg-white/10"
            >
              <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full border border-orange-500/60 bg-black/30 text-orange-300" aria-hidden="true">
                {profileImageUrl ? (
                  // Private bucket previews use expiring signed URLs.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profileImageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20 21a8 8 0 00-16 0m8-8a4 4 0 100-8 4 4 0 000 8z" />
                  </svg>
                )}
              </span>
              Profile
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-xl border border-white/15 px-4 py-3 text-center text-base font-medium text-foreground transition hover:bg-white/10"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 px-4 py-3 text-center text-base font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:brightness-110"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </aside>
      </div>
    </>
  );
}