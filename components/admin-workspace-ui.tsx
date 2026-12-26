import type { ReactNode } from "react";
import Link from "next/link";

export function AdminPageHeading({
  title,
  description,
  actions,
  uppercase = false,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  uppercase?: boolean;
}) {
  return (
    <div className="admin-page-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="h-10 w-1 shrink-0 rounded-full bg-orange-500" />
        <div className="min-w-0">
          <h1 className={`text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl ${uppercase ? "uppercase" : ""}`}>
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-3xl text-sm leading-5 text-foreground/50">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 sm:ml-auto">{actions}</div>}
    </div>
  );
}

export type AdminSummaryIconName =
  | "users"
  | "active"
  | "suspended"
  | "banned"
  | "requests"
  | "pending"
  | "completed"
  | "rejected"
  | "balance"
  | "deposit"
  | "withdrawal"
  | "credit"
  | "tournaments"
  | "draft"
  | "open"
  | "closed"
  | "finished"
  | "archive"
  | "rate"
  | "shield"
  | "locked"
  | "activity";

export type AdminSummaryTone =
  | "orange"
  | "amber"
  | "green"
  | "blue"
  | "rose"
  | "zinc"
  | "violet";

type SummaryTrend = {
  direction: "up" | "down" | "flat";
  label: string;
};

const summaryToneStyles: Record<
  AdminSummaryTone,
  { accent: string; icon: string }
> = {
  orange: {
    accent: "bg-orange-400",
    icon: "border-orange-400/20 bg-orange-400/[0.08] text-orange-200",
  },
  amber: {
    accent: "bg-amber-400",
    icon: "border-amber-400/20 bg-amber-400/[0.08] text-amber-200",
  },
  green: {
    accent: "bg-emerald-400",
    icon: "border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-200",
  },
  blue: {
    accent: "bg-sky-400",
    icon: "border-sky-400/20 bg-sky-400/[0.08] text-sky-200",
  },
  rose: {
    accent: "bg-rose-400",
    icon: "border-rose-400/20 bg-rose-400/[0.08] text-rose-200",
  },
  zinc: {
    accent: "bg-zinc-300",
    icon: "border-zinc-300/20 bg-zinc-300/[0.08] text-zinc-200",
  },
  violet: {
    accent: "bg-violet-400",
    icon: "border-violet-400/20 bg-violet-400/[0.08] text-violet-200",
  },
};

export function AdminSummaryIcon({
  name,
  className,
}: {
  name: AdminSummaryIconName;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${
        className ?? "border-current/15 bg-black/10 text-current"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {name === "users" && (
          <>
            <circle cx="9" cy="8" r="3" />
            <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
            <path d="M16 5.4a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 5" />
          </>
        )}
        {name === "active" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12 2.5 2.5L16.5 9" />
          </>
        )}
        {name === "suspended" && (
          <>
            <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />
            <path d="M10 11v6M14 11v6" />
          </>
        )}
        {name === "banned" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m5.6 5.6 12.8 12.8" />
          </>
        )}
        {name === "requests" && (
          <>
            <path d="M7 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
            <path d="M9 9h7M9 13h7M9 17h4M5 7H4v11" />
          </>
        )}
        {name === "pending" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </>
        )}
        {name === "completed" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12 2.5 2.5L16.5 9" />
          </>
        )}
        {name === "rejected" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m9 9 6 6m0-6-6 6" />
          </>
        )}
        {name === "balance" && (
          <>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 9h18M16 14h.01" />
          </>
        )}
        {name === "deposit" && (
          <>
            <path d="M12 3v12m-4-4 4 4 4-4" />
            <path d="M4 16v4h16v-4" />
          </>
        )}
        {name === "withdrawal" && (
          <>
            <path d="M12 15V3m-4 4 4-4 4 4" />
            <path d="M4 16v4h16v-4" />
          </>
        )}
        {name === "credit" && (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v8m-4-4h8" />
          </>
        )}
        {name === "tournaments" && (
          <>
            <path d="M4 8.5 12 4l8 4.5-8 4.5-8-4.5Z" />
            <path d="m4 12.5 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
          </>
        )}
        {name === "draft" && (
          <>
            <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
            <path d="M14 3.75v4h4M8.5 12h7M8.5 15.5h7" />
          </>
        )}
        {name === "open" && (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="m8.5 12 2.25 2.25L15.75 9" />
          </>
        )}
        {name === "closed" && (
          <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M8.5 12h7" />
          </>
        )}
        {name === "finished" && (
          <>
            <path d="m8 21 4-2 4 2-1-5H9l-1 5Z" />
            <path d="M12 3.5 14.2 5l2.7-.1.7 2.6 2 1.8-1 2.5.6 2.7-2.5 1-1.5 2.2-2.6-.7-2.6.7-1.5-2.2-2.5-1 .6-2.7-1-2.5 2-1.8.7-2.6 2.7.1L12 3.5Z" />
            <path d="m9.5 10.5 1.7 1.7 3.5-3.5" />
          </>
        )}
        {name === "archive" && (
          <>
            <path d="M3 5h18v4H3zM5 9v10h14V9M9 13h6" />
          </>
        )}
        {name === "rate" && (
          <>
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M12 18l10-5-10-5-10 5z" />
          </>
        )}
        {name === "shield" && (
          <>
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M12 17l10-5-10-5-10 5z" />
            <path d="M12 12l-5-5 5-5 5 5z" />
          </>
        )}
        {name === "locked" && (
          <>
            <circle cx="12" cy="12" r="7" />
            <path d="M12 8v4m4-4v4m-4-4h-4m4-4v-4" />
          </>
        )}
        {name === "activity" && (
          <>
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </>
        )}
      </svg>
    </span>
  );
}

export function AdminSummaryCard({
  label,
  value,
  icon,
  tone = "orange",
  detail,
  trend,
  href,
}: {
  label: string;
  value: string | number;
  icon: AdminSummaryIconName;
  tone?: AdminSummaryTone;
  detail?: ReactNode;
  trend?: SummaryTrend;
  href?: string;
}) {
  const toneStyles = summaryToneStyles[tone];
  const className =
    "admin-summary-card relative isolate flex min-h-[84px] min-w-0 items-start gap-3 overflow-hidden rounded-lg border p-3.5";

  const content = (
    <>
      <span
        aria-hidden="true"
        className={`absolute inset-y-4 left-0 w-0.5 rounded-r-full ${toneStyles.accent}`}
      />
      <AdminSummaryIcon name={icon} className={toneStyles.icon} />
      <div className="relative min-w-0 flex-1">
        <p className="min-h-6 text-[9px] font-semibold uppercase leading-3.5 tracking-[0.1em] text-foreground/50 sm:text-[10px]">
          {label}
        </p>
        <p className="mt-0.5 break-words text-base font-semibold leading-tight tracking-tight text-foreground tabular-nums sm:text-lg">
          {typeof value === "number" ? value.toLocaleString("en-US") : value}
        </p>
        {detail && (
          <p className="mt-1 text-[9px] leading-4 text-foreground/40 sm:text-[10px]">
            {detail}
          </p>
        )}
        {trend && (
          <p
            className={`mt-1 text-[10px] font-medium ${
              trend.direction === "up"
                ? "text-emerald-300"
                : trend.direction === "down"
                  ? "text-rose-300"
                  : "text-foreground/40"
            }`}
          >
            {trend.direction === "up"
              ? "↑ "
              : trend.direction === "down"
                ? "↓ "
                : ""}
            {trend.label}
          </p>
        )}
      </div>
    </>
  );

  return href ? (
    <Link
      href={href}
      className={`${className} transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60`}
    >
      {content}
    </Link>
  ) : (
    <article className={className}>{content}</article>
  );
}

export function AdminUiNotice({ children }: { children: ReactNode }) {
  return (
    <div className="admin-notice mt-6 flex gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.045] p-4 sm:p-5">
      <span
        aria-hidden="true"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-amber-300/20 bg-amber-300/[0.08] text-xs font-bold text-amber-200"
      >
        !
      </span>
      <p className="pt-1 text-xs leading-5 text-amber-100/75">{children}</p>
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-white/[0.10] bg-white/[0.018] px-5 py-10 text-center sm:px-8">
      <div
        aria-hidden="true"
        className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-orange-400/20 bg-gradient-to-br from-orange-400/[0.12] to-red-500/[0.06] text-lg text-orange-200"
      >
        +
      </div>
      <h3 className="mt-4 text-sm font-semibold text-foreground/80">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-lg text-xs leading-5 text-foreground/45">
        {description}
      </p>
    </div>
  );
}

export const adminFieldClass =
  "mt-2 w-full rounded-lg border border-white/10 bg-[#0b0c10] px-3.5 py-2.5 text-sm text-foreground outline-none placeholder:text-foreground/30 transition focus:border-orange-400/55 focus:ring-2 focus:ring-orange-400/10 disabled:cursor-not-allowed disabled:opacity-50";

export const adminButtonClass =
  "inline-flex min-h-10 items-center justify-center rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-400 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 disabled:cursor-not-allowed disabled:opacity-40";

export function AdminSectionHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-management-section-header">
      <div className="min-w-0">
        {kicker && <p>{kicker}</p>}
        <h2>{title}</h2>
        {description && (
          <p className="mt-1 max-w-3xl !text-xs !font-normal !leading-5 !tracking-normal !text-foreground/45 !uppercase-none">
            {description}
          </p>
        )}
      </div>
      {actions}
    </header>
  );
}

export function AdminCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-white/[0.075] bg-[#111217] ${className}`}>
      {children}
    </section>
  );
}
