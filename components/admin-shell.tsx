"use client";

import Link from "next/link";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const links: {
  label: string;
  href: string;
  founderOnly?: boolean;
  adminOnly?: boolean;
}[] = [
  { label: "Overview", href: "/admin" },
  { label: "Tournaments", href: "/admin/tournament-lists" },
  { label: "Tournament archive", href: "/admin/tournaments/archive", adminOnly: true },
  { label: "Create tournament", href: "/admin/tournaments/new" },
  { label: "Slider", href: "/admin/homepage/slides", founderOnly: true },
  { label: "Featured", href: "/admin/homepage/featured", founderOnly: true },
  { label: "User management", href: "/admin/users" },
  { label: "Wallet management", href: "/admin/wallets", adminOnly: true },
  { label: "Contact messages", href: "/admin/contact-messages", founderOnly: true },
];

export default function AdminShell({
  children,
  role,
}: {
  children: ReactNode;
  role: "founder" | "admin" | "moderator";
}) {
  const pathname = usePathname();
  const visibleLinks = links.filter(
    (link) =>
      (!link.founderOnly || role === "founder") &&
      (!link.adminOnly || role !== "moderator")
  );
  const activeHref = [...visibleLinks]
    .filter(
      (link) =>
        pathname === link.href ||
        (link.href !== "/admin" && pathname.startsWith(`${link.href}/`))
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="min-h-screen bg-[#09090b] text-foreground">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090b]/90 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)] backdrop-blur-xl">
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-orange-500 to-transparent" />
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-3 sm:px-6 xl:h-20">
          <Link
            href="/admin"
            aria-label="Core Strike Admin overview"
            className="group relative flex h-12 w-28 shrink-0 items-center sm:w-36 xl:h-14 xl:w-40"
          >
            <span className="absolute inset-0 rounded-full bg-orange-500/0 blur-xl transition group-hover:bg-orange-500/20" />
            <img
              src="/core-strike-esports-logo.svg"
              alt="Core Strike Esports Org."
              width={160}
              height={58}
              className="relative h-auto w-full"
              decoding="async"
            />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="rounded-full border border-orange-400/20 bg-orange-400/[0.08] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-orange-200 sm:text-xs">
              {role} panel
            </span>
            <Link
              href="/"
              className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:border-orange-400/35 hover:bg-orange-500/10 hover:text-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 sm:px-5 sm:text-sm"
            >
              Visit site
            </Link>
          </div>
        </div>
        <nav
          aria-label="Admin navigation"
          className="flex gap-1 overflow-x-auto border-t border-white/[0.06] px-3 py-2 sm:px-6 lg:hidden"
        >
          {visibleLinks.map((link) => {
            const active = activeHref === link.href;
            const label =
              link.href === "/admin/users" && role === "moderator"
                ? "Team directory"
                : link.label;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  active
                    ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-500/15"
                    : "text-foreground/55 hover:bg-white/[0.05] hover:text-foreground"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="mx-auto flex w-full max-w-[1600px]">
        <aside className="sticky top-[66px] hidden h-[calc(100vh-66px)] w-60 shrink-0 border-r border-white/[0.07] px-4 py-6 lg:block xl:top-[82px] xl:h-[calc(100vh-82px)]">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground/35">
            Workspace
          </p>
          <nav aria-label="Admin navigation" className="mt-3 space-y-1">
            {visibleLinks.map((link) => {
              const active = activeHref === link.href;
              const label =
                link.href === "/admin/users" && role === "moderator"
                  ? "Team directory"
                  : link.label;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-500/15"
                      : "text-foreground/60 hover:bg-white/[0.05] hover:text-foreground"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
            <p className="text-xs font-semibold text-foreground/75">
              {role === "founder" ? "Founder access" : "Management access"}
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground/40">
              {role === "founder"
                ? "Full access to Admin and Moderator actions. Self-lockout protections remain on your account."
                : `Actions are restricted by your ${role} role.`}
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}