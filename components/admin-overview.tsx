"use client";

import { useId, useMemo, useState, type ComponentType, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import type {
  AdminOverviewMetricRow,
  AdminPerformancePoint,
  AdminRecentActivity,
} from "@/lib/admin-overview";

type SparkPoint = number;
type TrendDirection = "up" | "down" | "flat";

type KpiCardProps = {
  title: string;
  value: number;
  icon: ComponentType<{ className?: string }>;
  sparkline: SparkPoint[];
  trendPercent: number | null;
  format?: "number" | "currency";
};

function IconBase({ children }: { children: ReactNode }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-orange-200">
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
        {children}
      </svg>
    </span>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M16 5.4a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 5" /></g></IconBase>;
}

function RateIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><path d="M4 17l5-5 4 3 7-8" /><path d="M15 7h5v5" /></g></IconBase>;
}

function TournamentsIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><path d="M4 8.5 12 4l8 4.5-8 4.5-8-4.5Z" /><path d="m4 12.5 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" /></g></IconBase>;
}

function RegistrationIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><path d="M7 3h10v18H7z" /><path d="M10 8h4M10 12h4M10 16h4" /></g></IconBase>;
}

function WalletIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18M16 14h.01" /></g></IconBase>;
}

function RevenueIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><circle cx="12" cy="12" r="9" /><path d="M12 7v10M15 9.5c0-1.1-1.3-2-3-2s-3 .9-3 2 1.3 2 3 2 3 .9 3 2-1.3 2-3 2-3-.9-3-2" /></g></IconBase>;
}

function DepositIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><path d="M12 3v12m-4-4 4 4 4-4" /><path d="M4 16v4h16v-4" /></g></IconBase>;
}

function WithdrawalIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><path d="M12 15V3m-4 4 4-4 4 4" /><path d="M4 16v4h16v-4" /></g></IconBase>;
}

function ActiveUsersIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 13l2 2 3.5-4" /></g></IconBase>;
}

function RestrictedUsersIcon({ className }: { className?: string }) {
  return <IconBase><g className={className}><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 10.1-3M17 14l4 7m0-7-4 7" /></g></IconBase>;
}

function percentageChange(current: number, previous: number): number | null {
  if (previous <= 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function Sparkline({ values }: { values: SparkPoint[] }) {
  const gradientId = useId().replaceAll(":", "");

  if (values.length < 2) return null;

  const width = 160;
  const height = 42;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = range === 0 ? height / 2 : height - ((value - min) / range) * (height - 8) - 4;
    return [x, y] as const;
  });
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="admin-kpi-sparkline"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(249,115,22,0.18)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke="#fb923c"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function KpiCard({
  title,
  value,
  icon: Icon,
  sparkline,
  trendPercent,
  format = "number",
}: KpiCardProps) {
  const direction: TrendDirection =
    trendPercent === null || trendPercent === 0 ? "flat" : trendPercent > 0 ? "up" : "down";
  const formatted =
    format === "currency"
      ? `৳${value.toLocaleString("en-BD", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}`
      : value.toLocaleString("en-US");
  const badgeClass =
    direction === "up"
      ? "admin-kpi-trend-up"
      : direction === "down"
        ? "admin-kpi-trend-down"
        : "admin-kpi-trend-flat";
  const hasTrend = trendPercent !== null && sparkline.length >= 2;

  return (
    <article className="admin-kpi-card">
      <div className="admin-kpi-header">
        <p>{title}</p>
        {hasTrend && trendPercent !== null && (
          <div className={`admin-kpi-trend ${badgeClass}`}>
            {direction === "up" ? "↑" : direction === "down" ? "↓" : "—"}
            <span>
              {trendPercent === 0 ? "0.0%" : `${Math.abs(trendPercent).toFixed(1)}%`}
            </span>
          </div>
        )}
      </div>
      <div className="admin-kpi-bottom">
        <div className="admin-kpi-value-row">
          <Icon />
          <p className="admin-kpi-value" title={formatted}>
            {formatted}
          </p>
        </div>
        <Sparkline values={sparkline} />
      </div>
    </article>
  );
}

export function AdminUserKpis({
  totalUsers,
  newUsersThisWeek,
  activeUsers,
  restrictedUsers,
  cumulativeUserGrowth,
  dailySignups,
  previousNewUsersThisWeek,
  activeUserHistory,
  restrictedUserHistory,
  activeUsersPreviousWeek,
  restrictedUsersPreviousWeek,
}: {
  totalUsers: number;
  newUsersThisWeek: number;
  activeUsers: number;
  restrictedUsers: number;
  cumulativeUserGrowth: number[];
  dailySignups: number[];
  previousNewUsersThisWeek: number;
  activeUserHistory: number[];
  restrictedUserHistory: number[];
  activeUsersPreviousWeek: number | null;
  restrictedUsersPreviousWeek: number | null;
}) {
  const totalUsersPrevious = cumulativeUserGrowth[0] ?? 0;
  const cards: KpiCardProps[] = [
    {
      title: "Total Users",
      value: totalUsers,
      icon: UsersIcon,
      sparkline: cumulativeUserGrowth,
      trendPercent: percentageChange(totalUsers, totalUsersPrevious),
    },
    {
      title: "New Users",
      value: newUsersThisWeek,
      icon: RegistrationIcon,
      sparkline: dailySignups,
      trendPercent: percentageChange(newUsersThisWeek, previousNewUsersThisWeek),
    },
    {
      title: "Active Users",
      value: activeUsers,
      icon: ActiveUsersIcon,
      sparkline: activeUserHistory,
      trendPercent:
        activeUsersPreviousWeek === null
          ? null
          : percentageChange(activeUsers, activeUsersPreviousWeek),
    },
    {
      title: "Restricted Users",
      value: restrictedUsers,
      icon: RestrictedUsersIcon,
      sparkline: restrictedUserHistory,
      trendPercent:
        restrictedUsersPreviousWeek === null
          ? null
          : percentageChange(restrictedUsers, restrictedUsersPreviousWeek),
    },
  ];

  return (
    <section className="admin-dashboard-section" aria-label="User management KPI cards">
      <div className="admin-kpi-grid admin-kpi-grid-users">
        {cards.map((card, index) => (
          <div key={card.title} className="admin-kpi-enter" style={{ animationDelay: `${index * 55}ms` }}>
            <KpiCard {...card} />
          </div>
        ))}
      </div>
    </section>
  );
}

type DateRange = "7D" | "30D" | "90D" | "1Y";

const performanceSeries = [
  { key: "users" as const, label: "User Growth", color: "#60A5FA", axis: "left" as const },
  { key: "registrations" as const, label: "Registration Activity", color: "#22D3EE", axis: "left" as const },
  { key: "deposits" as const, label: "Deposit Activity", color: "#34D399", axis: "right" as const },
  { key: "withdrawals" as const, label: "Withdrawal Activity", color: "#F472B6", axis: "right" as const },
];

function aggregatePerformance(
  points: AdminPerformancePoint[],
  range: DateRange
): AdminPerformancePoint[] {
  const days = range === "7D" ? 7 : range === "30D" ? 30 : range === "90D" ? 90 : 365;
  const latest = points.at(-1)?.date;
  if (!latest) return [];
  const cutoff = new Date(`${latest}T12:00:00+06:00`);
  cutoff.setUTCDate(cutoff.getUTCDate() - days + 1);
  const cutoffKey = `${cutoff.getUTCFullYear()}-${String(cutoff.getUTCMonth() + 1).padStart(2, "0")}-${String(cutoff.getUTCDate()).padStart(2, "0")}`;
  const filtered = points.filter((point) => point.date >= cutoffKey);

  if (range !== "1Y") return filtered;

  const monthly = new Map<string, AdminPerformancePoint>();
  for (const point of filtered) {
    const month = point.date.slice(0, 7);
    const existing = monthly.get(month) ?? {
      date: month,
      users: 0,
      registrations: 0,
      deposits: 0,
      withdrawals: 0,
    };
    existing.users += point.users;
    existing.registrations += point.registrations;
    existing.deposits += point.deposits;
    existing.withdrawals += point.withdrawals;
    monthly.set(month, existing);
  }
  return [...monthly.values()];
}

function PlatformPerformanceOverview({
  performance,
  canViewFinancial,
}: {
  performance: AdminPerformancePoint[];
  canViewFinancial: boolean;
}) {
  const [range, setRange] = useState<DateRange>("30D");
  const [visible, setVisible] = useState<Record<string, boolean>>({
    users: true,
    registrations: true,
    deposits: true,
    withdrawals: true,
  });
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const gradientId = useId().replaceAll(":", "");

  const visibleSeries = performanceSeries.filter(
    (series) => (canViewFinancial || series.axis === "left") && visible[series.key]
  );
  const data = useMemo(
    () => aggregatePerformance(performance, range),
    [performance, range]
  );

  const width = 1000;
  const height = 260;

  const rawLeftMax = Math.max(
    1,
    ...data.flatMap((point) => [
      visible.users ? point.users : 0,
      visible.registrations ? point.registrations : 0,
    ])
  );
  const leftMax = Math.max(4, Math.ceil((rawLeftMax * 1.1) / 4) * 4);

  const rawRightMax = Math.max(
    1,
    ...data.flatMap((point) => [
      visible.deposits ? point.deposits : 0,
      visible.withdrawals ? point.withdrawals : 0,
    ])
  );
  const rightMax = Math.max(100, Math.ceil((rawRightMax * 1.1) / 4) * 4);

  const xAt = (index: number) =>
    data.length <= 1 ? 0 : (index / (data.length - 1)) * width;
  const yAt = (value: number, axis: "left" | "right") =>
    height - (value / (axis === "left" ? leftMax : rightMax)) * height;

  const xTicks = useMemo(() => {
    if (!data.length) return [];
    if (data.length <= 7) {
      return data.map((point, index) => ({ point, index }));
    }
    const targetCount = 6;
    const ticks: Array<{ point: AdminPerformancePoint; index: number }> = [];
    const step = (data.length - 1) / (targetCount - 1);
    for (let i = 0; i < targetCount; i += 1) {
      const idx = Math.round(i * step);
      if (!ticks.some((item) => item.index === idx)) {
        ticks.push({ point: data[idx], index: idx });
      }
    }
    return ticks;
  }, [data]);

  const toggleSeries = (key: string) => {
    const enabledCount = Object.entries(visible).filter(([name, enabled]) =>
      name === "deposits" || name === "withdrawals"
        ? canViewFinancial && enabled
        : enabled
    ).length;
    if (visible[key] && enabledCount <= 1) return;
    setVisible((current) => ({ ...current, [key]: !current[key] }));
  };

  const hasData = data.some((point) =>
    visibleSeries.some((series) => point[series.key] !== 0)
  );
  const axisTicks = [0, 1, 2, 3, 4];

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!data.length || bounds.width === 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const index = data.length <= 1 ? 0 : Math.round(ratio * (data.length - 1));
    setHoverIndex(index);
  };

  const formatDate = (date: string, long = false) =>
    range === "1Y"
      ? new Date(`${date}-01T12:00:00+06:00`).toLocaleDateString("en-BD", {
          month: long ? "long" : "short",
          ...(long ? { year: "numeric" } : {}),
        })
      : new Date(`${date}T12:00:00+06:00`).toLocaleDateString("en-BD", {
          day: long ? "numeric" : "2-digit",
          month: "short",
          ...(long ? { year: "numeric" } : {}),
        });

  return (
    <section className="admin-performance-card" aria-label="Performance Overview">
      <div className="admin-performance-header">
        <div>
          <h2>Performance Overview</h2>
          <p>Track user growth, tournament registrations and wallet activity.</p>
        </div>
        <div className="admin-performance-ranges" aria-label="Date range">
          {(["7D", "30D", "90D", "1Y"] as DateRange[]).map((option) => (
            <button
              key={option}
              type="button"
              className={range === option ? "active" : ""}
              aria-pressed={range === option}
              onClick={() => {
                setRange(option);
                setHoverIndex(null);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <hr className="admin-performance-divider" />

      <div className="admin-performance-legend" aria-label="Chart legend">
        {performanceSeries
          .filter((series) => canViewFinancial || series.axis === "left")
          .map((series) => (
            <button
              key={series.key}
              type="button"
              className={visible[series.key] ? "active" : ""}
              aria-pressed={visible[series.key]}
              onClick={() => toggleSeries(series.key)}
            >
              <span style={{ backgroundColor: series.color }} />
              {series.label}
            </button>
          ))}
      </div>

      <div className="admin-performance-chart">
        {!hasData ? (
          <div className="admin-performance-empty">No recent activity</div>
        ) : (
          <div className="admin-performance-chart-shell">
            <div
              className={`admin-performance-chart-row${canViewFinancial ? "" : " admin-performance-chart-row--single"}`}
            >
              <div className="admin-performance-y-axis admin-performance-y-axis--left" aria-hidden="true">
                {axisTicks.map((tick) => (
                  <span key={tick} className="admin-chart-axis tabular-nums">
                    {Math.round(leftMax * (1 - tick / 4)).toLocaleString("en-US")}
                  </span>
                ))}
              </div>

              <div
                className="admin-performance-svg-wrap"
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHoverIndex(null)}
              >
                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Platform performance time-series chart"
                >
                  <defs>
                    {performanceSeries.map((series) => (
                      <linearGradient key={series.key} id={`${gradientId}-${series.key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={series.color} stopOpacity="0.16" />
                        <stop offset="100%" stopColor={series.color} stopOpacity="0" />
                      </linearGradient>
                    ))}
                  </defs>

                  {axisTicks.map((tick) => {
                    const y = (tick / 4) * height;
                    return (
                      <line
                        key={tick}
                        x1={0}
                        x2={width}
                        y1={y}
                        y2={y}
                        stroke="rgba(255,255,255,0.065)"
                        strokeWidth="1"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}

                  {visibleSeries.map((series) => {
                    const points = data
                      .map(
                        (point, index) =>
                          `${index === 0 ? "M" : "L"} ${xAt(index)} ${yAt(point[series.key], series.axis)}`
                      )
                      .join(" ");
                    const area = `${points} L ${xAt(data.length - 1)} ${height} L ${xAt(0)} ${height} Z`;
                    return (
                      <g key={series.key}>
                        <path d={area} fill={`url(#${gradientId}-${series.key})`} />
                        <path
                          d={points}
                          fill="none"
                          stroke={series.color}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      </g>
                    );
                  })}

                  {hoverIndex !== null && data[hoverIndex] && (
                    <line
                      x1={xAt(hoverIndex)}
                      x2={xAt(hoverIndex)}
                      y1={0}
                      y2={height}
                      stroke="rgba(255,255,255,0.22)"
                      strokeDasharray="4 4"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>

                {hoverIndex !== null &&
                  data[hoverIndex] &&
                  visibleSeries.map((series) => {
                    const xPercent = data.length <= 1 ? 0 : (hoverIndex / (data.length - 1)) * 100;
                    const max = series.axis === "left" ? leftMax : rightMax;
                    const yPercent = (1 - data[hoverIndex][series.key] / max) * 100;
                    return (
                      <span
                        key={series.key}
                        aria-hidden="true"
                        className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#101115]"
                        style={{
                          left: `${xPercent}%`,
                          top: `${yPercent}%`,
                          backgroundColor: series.color,
                        }}
                      />
                    );
                  })}

                {hoverIndex !== null && data[hoverIndex] && (
                  <div
                    className="admin-performance-tooltip"
                    style={{
                      left: `${Math.min(78, Math.max(22, (xAt(hoverIndex) / width) * 100))}%`,
                    }}
                  >
                    <strong>{formatDate(data[hoverIndex].date, true)}</strong>
                    {performanceSeries
                      .filter((series) => (canViewFinancial || series.axis === "left") && visible[series.key])
                      .map((series) => (
                        <div key={series.key}>
                          <span style={{ backgroundColor: series.color }} />
                          <p>{series.label}</p>
                          <b>
                            {series.axis === "right"
                              ? `৳${data[hoverIndex][series.key].toLocaleString("en-BD", { maximumFractionDigits: 2 })}`
                              : data[hoverIndex][series.key].toLocaleString("en-US")}
                          </b>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {canViewFinancial && (
                <div className="admin-performance-y-axis admin-performance-y-axis--right" aria-hidden="true">
                  {axisTicks.map((tick) => {
                    const value = rightMax * (1 - tick / 4);
                    return (
                      <span key={tick} className="admin-chart-axis tabular-nums">
                        {value >= 1000
                          ? `৳${(value / 1000).toFixed(1)}k`
                          : `৳${Math.round(value)}`}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className={`admin-performance-x-axis${canViewFinancial ? "" : " admin-performance-x-axis--single"}`}
              aria-hidden="true"
            >
              {xTicks.map(({ point }) => (
                <span key={point.date} className="admin-chart-axis tabular-nums">
                  {formatDate(point.date)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function relativeActivityTime(timestamp: string) {
  const elapsed = Date.now() - new Date(timestamp).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 60_000) return "Just now";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(timestamp).toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
  });
}

function ActivityIcon({ type }: { type: AdminRecentActivity["type"] }) {
  const isWallet = type.includes("deposit") || type.includes("withdrawal");
  const isTournament = type.includes("tournament");
  const isUser = type.includes("user") || type === "team_created" || type === "account_status";
  const isContact = type === "contact_message";
  const tone = isWallet
    ? "text-emerald-300"
    : isTournament
      ? "text-violet-300"
      : isContact
        ? "text-sky-300"
        : isUser
          ? "text-orange-300"
          : "text-cyan-300";

  return (
    <span
      className={`admin-activity-icon ${tone}`}
      data-tone={
        isWallet ? "wallet" : isTournament ? "tournament" : isContact ? "message" : isUser ? "user" : "neutral"
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {type.includes("deposit") && (
          <>
            <path d="M12 3v12m-4-4 4 4 4-4" />
            <path d="M4 16v4h16v-4" />
          </>
        )}
        {type.includes("withdrawal") && (
          <>
            <path d="M12 15V3m-4 4 4-4 4 4" />
            <path d="M4 16v4h16v-4" />
          </>
        )}
        {type === "user_registered" && (
          <>
            <circle cx="9" cy="8" r="3" />
            <path d="M3.5 19a5.5 5.5 0 0 1 11 0M18 8v6m-3-3h6" />
          </>
        )}
        {(type === "team_created" || type === "account_status") && (
          <>
            <circle cx="12" cy="8" r="3" />
            <path d="M5 19a7 7 0 0 1 14 0" />
            <path d="m17 12 2 2 3-3" />
          </>
        )}
        {isTournament && (
          <>
            <path d="M8 21h8m-4-4v4M7 4h10v4a5 5 0 0 1-10 0V4Z" />
            <path d="M7 6H4v1a4 4 0 0 0 4 4M17 6h3v1a4 4 0 0 1-4 4" />
          </>
        )}
        {isContact && (
          <>
            <path d="M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9Z" />
            <path d="M8 8h8M8 12h5" />
          </>
        )}
        {type === "homepage_slide" && (
          <>
            <path d="M3 5h18v14H3z" />
            <path d="m3 16 5-5 4 4 3-3 6 5" />
          </>
        )}
      </svg>
    </span>
  );
}

function activityHref(
  activity: AdminRecentActivity,
  role: "founder" | "admin" | "moderator"
) {
  const recordId = (prefix: string) =>
    activity.id.startsWith(prefix) ? activity.id.slice(prefix.length) : "";

  switch (activity.type) {
    case "deposit_submitted":
    case "withdrawal_submitted":
    case "withdrawal_approved": {
      if (role === "moderator") return null;
      const requestId = recordId(
        activity.type === "deposit_submitted" ? "deposit-submitted-" :
          activity.type === "withdrawal_submitted" ? "withdrawal-submitted-" :
            "withdrawal-approved-"
      );
      return requestId
        ? `/admin/wallets?request=${encodeURIComponent(requestId)}#${encodeURIComponent(requestId)}`
        : null;
    }
    case "user_registered":
    case "team_created":
    case "account_status":
      return "/admin/users";
    case "tournament_created":
    case "tournament_completed": {
      const prefix = activity.type === "tournament_created"
        ? "tournament-created-"
        : "tournament-completed-";
      const tournamentId = recordId(prefix);
      return tournamentId
        ? `/admin/tournament-lists/control/${encodeURIComponent(tournamentId)}`
        : null;
    }
    case "tournament_joined":
      return "/admin/tournament-lists";
    case "contact_message":
      return role === "founder" ? "/admin/contact-messages" : null;
    case "homepage_slide":
      return role === "founder" ? "/admin/homepage/slides" : null;
    default:
      return null;
  }
}

function RecentActivityPanel({
  activities,
  role,
}: {
  activities: AdminRecentActivity[];
  role: "founder" | "admin" | "moderator";
}) {
  return (
    <section className="admin-recent-activity" aria-label="Recent Activity">
      <header className="admin-recent-header">
        <div>
          <h2>Recent Activity</h2>
          <p>Latest platform events and user activities.</p>
        </div>
      </header>
      <div className="admin-recent-list">
        {activities.length === 0 ? (
          <div className="admin-recent-empty">
            <ActivityIcon type="homepage_slide" />
            <p>No recent activity yet</p>
          </div>
        ) : (
          activities.map((activity) => {
            const href = activityHref(activity, role);
            const itemContent = (
              <>
                <ActivityIcon type={activity.type} />
                <div className="admin-recent-content">
                  <div className="admin-recent-title-row">
                    <h3>{activity.title}</h3>
                    <time dateTime={activity.timestamp}>{relativeActivityTime(activity.timestamp)}</time>
                  </div>
                  {activity.description && <p>{activity.description}</p>}
                </div>
              </>
            );
            return href ? (
              <a
                className="admin-recent-item admin-recent-item--link"
                href={href}
                key={activity.id}
              >
                {itemContent}
              </a>
            ) : (
              <article className="admin-recent-item" key={activity.id}>
                {itemContent}
              </article>
            );
          })
        )}
      </div>
      <footer className="admin-recent-footer">
        <span>Showing latest activities</span>
      </footer>
    </section>
  );
}

export function AdminOverview({
  data,
  role,
  totalDeposit = 0,
  totalWithdrawal = 0,
  performance = [],
  recentActivities = [],
}: {
  data: AdminOverviewMetricRow;
  role: "founder" | "admin" | "moderator";
  totalDeposit?: number;
  totalWithdrawal?: number;
  performance?: AdminPerformancePoint[];
  recentActivities?: AdminRecentActivity[];
}) {
  const canViewFinancial = role !== "moderator";
  const totalUsersPrevious = data.cumulative_user_growth.length
    ? (data.cumulative_user_growth[0]?.count ?? 0)
    : 0;
  const totalTournamentsPrevious = data.cumulative_tournament_growth.length
    ? (data.cumulative_tournament_growth[0]?.count ?? 0)
    : 0;
  const walletHistory = data.wallet_balance_history.map((point) => Number(point.amount));
  const revenueHistory = data.daily_tournament_revenue.map((point) => Number(point.amount));

  const cards: KpiCardProps[] = [
    {
      title: "Total Users",
      value: data.total_users,
      icon: UsersIcon,
      sparkline: data.cumulative_user_growth.map((point) => Number(point.count)),
      trendPercent: percentageChange(data.total_users, totalUsersPrevious),
    },
    {
      title: "New Users This Week",
      value: data.new_users_weekly,
      icon: RateIcon,
      sparkline: data.daily_signups.map((point) => Number(point.count)),
      trendPercent: percentageChange(data.new_users_weekly, data.previous_new_users_weekly),
    },
    {
      title: "Total Tournaments",
      value: data.total_tournaments,
      icon: TournamentsIcon,
      sparkline: data.cumulative_tournament_growth.map((point) => Number(point.count)),
      trendPercent: percentageChange(data.total_tournaments, totalTournamentsPrevious),
    },
    {
      title: "Registrations This Week",
      value: data.tournament_registrations_weekly,
      icon: RegistrationIcon,
      sparkline: data.daily_registrations.map((point) => Number(point.count)),
      trendPercent: percentageChange(
        data.tournament_registrations_weekly,
        data.previous_tournament_registrations_weekly
      ),
    },
  ];

  if (canViewFinancial) {
    cards.push(
      {
        title: "Available Balance",
        value: Number(data.available_balance ?? 0),
        icon: WalletIcon,
        sparkline: walletHistory,
        trendPercent: walletHistory.length >= 2
          ? percentageChange(walletHistory.at(-1) ?? 0, walletHistory[0] ?? 0)
          : null,
        format: "currency",
      },
      {
        title: "Tournament Revenue",
        value: Number(data.tournament_revenue ?? 0),
        icon: RevenueIcon,
        sparkline: revenueHistory,
        trendPercent: percentageChange(
          Number(data.tournament_revenue ?? 0),
          Number(data.previous_tournament_revenue ?? 0)
        ),
        format: "currency",
      }
    );
  }

  return (
    <>
      <section className="admin-overview-summary-section" aria-label="Dashboard summary">
        <section className="admin-dashboard-section" aria-label="Admin overview KPI cards">
          <div className={`admin-kpi-grid ${role === "moderator" ? "admin-kpi-grid-moderator" : ""}`}>
            {cards.map((card, index) => (
              <div key={card.title} className="admin-kpi-enter" style={{ animationDelay: `${index * 55}ms` }}>
                <KpiCard {...card} />
              </div>
            ))}
          </div>
        </section>

        {canViewFinancial && (
          <section className="admin-dashboard-section admin-wallet-summary-section" aria-label="Wallet status summary">
            <div className="admin-tournament-status-strip">
              <Link href="/admin/wallets" className="admin-status-item admin-status-item--deposit">
                <DepositIcon />
                <div>
                  <p>Total Deposit</p>
                  <strong>৳{totalDeposit.toLocaleString("en-BD", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}</strong>
                </div>
              </Link>
              <Link href="/admin/wallets" className="admin-status-item admin-status-item--withdrawal">
                <WithdrawalIcon />
                <div>
                  <p>Total Withdrawal</p>
                  <strong>৳{totalWithdrawal.toLocaleString("en-BD", { maximumFractionDigits: 2, minimumFractionDigits: 0 })}</strong>
                </div>
              </Link>
            </div>
          </section>
        )}
      </section>

      <section className="admin-overview-details-section" aria-label="Dashboard performance and activity">
        <div className="admin-overview-bottom-grid">
          <PlatformPerformanceOverview
            performance={performance}
            canViewFinancial={canViewFinancial}
          />
          <RecentActivityPanel activities={recentActivities} role={role} />
        </div>
      </section>
    </>
  );
}