"use client";

import { useMemo, useState, type ReactNode } from "react";

export type SignupPoint = { date: string; count: number };
export type RolePoint = { role: string; count: number };
export type StatusPoint = { status: string; count: number };
export type ActivityPoint = { date: string; dau: number; wau: number; mau: number };
export type WeekdayPoint = { weekday: number; count: number; average: number };
export type RetentionPoint = {
  cohort: string;
  size: number;
  weeks: Array<{ week: number; retained: number; percentage: number | null }>;
};

type AnalyticsData = {
  signupTrend: SignupPoint[];
  roleDistribution: RolePoint[];
  statusDistribution: StatusPoint[];
  activityTrend: ActivityPoint[];
  weekdayRegistrations: WeekdayPoint[];
  retentionCohorts: RetentionPoint[];
};

type DateRange = "7D" | "30D" | "90D" | "1Y";

const weekdayNames = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00+06:00`);
}

function formatDate(key: string, range: DateRange) {
  const date = dateFromKey(key);
  if (range === "1Y" || key.length === 7) {
    return date.toLocaleDateString("en-BD", { month: "short", year: "2-digit" });
  }
  return date.toLocaleDateString("en-BD", { day: "2-digit", month: "short" });
}

function aggregateSignups(points: SignupPoint[], range: DateRange) {
  if (range !== "1Y" && range !== "90D") return points;
  const buckets = new Map<string, number>();
  for (const point of points) {
    const key = range === "1Y" ? point.date.slice(0, 7) : point.date;
    buckets.set(key, (buckets.get(key) ?? 0) + point.count);
  }
  if (range === "90D") {
    const weekly = new Map<string, number>();
    points.forEach((point, index) => {
      const bucketIndex = Math.floor(index / 7);
      weekly.set(String(bucketIndex), (weekly.get(String(bucketIndex)) ?? 0) + point.count);
    });
    return [...weekly.entries()].map((entry, index) => ({
      date: points[index * 7]?.date ?? points.at(-1)?.date ?? "",
      count: entry[1],
    }));
  }
  return [...buckets.entries()].map(([date, count]) => ({ date, count }));
}

function percentageChange(current: number, previous: number) {
  if (previous <= 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function Card({
  title,
  description,
  className = "",
  children,
  actions,
}: {
  title: string;
  description: string;
  className?: string;
  children: ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className={`admin-user-analytics-card ${className}`}>
      <div className="admin-user-analytics-card-header">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {actions}
      </div>
      <div className="admin-user-analytics-card-body">{children}</div>
    </section>
  );
}

function SignupTrend({ points, range }: { points: SignupPoint[]; range: DateRange }) {
  const data = useMemo(() => aggregateSignups(points, range), [points, range]);
  const width = 1000;
  const height = 280;
  const max = Math.max(4, ...data.map((point) => point.count));
  const xAt = (index: number) => data.length <= 1 ? 0 : (index / (data.length - 1)) * width;
  const yAt = (value: number) => height - (value / max) * (height - 18) - 9;
  const line = data.map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index)} ${yAt(point.count)}`).join(" ");
  const area = data.length ? `${line} L ${width} ${height} L 0 ${height} Z` : "";
  const ticks = data.filter((_, index) => index === 0 || index === data.length - 1 || index % Math.max(1, Math.ceil(data.length / 6)) === 0);

  return (
    <div className="admin-signup-chart">
      {data.length === 0 ? (
        <div className="admin-user-analytics-empty">No sign-up records in this period</div>
      ) : (
        <>
          <div className="admin-signup-y-axis">
            {[max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0].map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
          <div className="admin-signup-plot">
            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="User sign-up trend">
              <defs>
                <linearGradient id="signupArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fb923c" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3, 4].map((tick) => (
                <line key={tick} x1="0" x2={width} y1={(height / 4) * tick} y2={(height / 4) * tick} className="admin-chart-grid" />
              ))}
              <path d={area} fill="url(#signupArea)" />
              <path d={line} fill="none" stroke="#fb923c" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
              {data.map((point, index) => (
                <circle key={point.date} cx={xAt(index)} cy={yAt(point.count)} r="3" fill="#fdba74">
                  <title>{`${formatDate(point.date, range)}: ${point.count} new user${point.count === 1 ? "" : "s"}`}</title>
                </circle>
              ))}
            </svg>
            <div className="admin-signup-x-axis">
              {ticks.map((point) => (
                <span key={point.date}>{formatDate(point.date, range)}</span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function DonutChart({ data }: { data: RolePoint[] }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const colors: Record<string, string> = {
    founder: "#f97316",
    admin: "#38bdf8",
    moderator: "#a78bfa",
    user: "#94a3b8",
  };
  const stops = data.reduce<{ cumulative: number; values: string[] }>(
    (result, item) => {
      const start = total ? (result.cumulative / total) * 100 : 0;
      const cumulative = result.cumulative + item.count;
      const end = total ? (cumulative / total) * 100 : 0;
      return {
        cumulative,
        values: [...result.values, `${colors[item.role] ?? "#64748b"} ${start}% ${end}%`],
      };
    },
    { cumulative: 0, values: [] }
  ).values;

  return (
    <div className="admin-role-layout">
      <div className="admin-role-donut" style={{ background: `conic-gradient(${stops.join(",")})` }}>
        <div className="admin-role-donut-center">
          <strong>{total.toLocaleString("en-US")}</strong>
          <span>Accounts</span>
        </div>
      </div>
      <div className="admin-role-legend">
        {data.map((item) => (
          <div key={item.role}>
            <span className="admin-role-dot" style={{ background: colors[item.role] ?? "#64748b" }} />
            <span className="admin-role-name">{item.role[0].toUpperCase() + item.role.slice(1)}</span>
            <strong>{item.count.toLocaleString("en-US")}</strong>
            <small>{total ? ((item.count / total) * 100).toFixed(1) : "0.0"}%</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusChart({ data }: { data: StatusPoint[] }) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const colors: Record<string, string> = { active: "#34d399", suspended: "#f59e0b", banned: "#f87171" };
  return (
    <div className="admin-status-chart">
      {data.map((item) => {
        const percentage = total ? (item.count / total) * 100 : 0;
        return (
          <div className="admin-status-row" key={item.status}>
            <div className="admin-status-label">
              <span>{item.status[0].toUpperCase() + item.status.slice(1)}</span>
              <strong>{item.count.toLocaleString("en-US")} <small>{percentage.toFixed(1)}%</small></strong>
            </div>
            <div className="admin-status-track">
              <div style={{ width: `${percentage}%`, background: colors[item.status] ?? "#94a3b8" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActivityChart({ points, range }: { points: ActivityPoint[]; range: DateRange }) {
  const data = useMemo(() => {
    const cutoffDays = range === "7D" ? 7 : range === "30D" ? 30 : range === "90D" ? 90 : 365;
    const latest = points.at(-1)?.date;
    if (!latest) return [];
    const cutoff = dateFromKey(latest);
    cutoff.setUTCDate(cutoff.getUTCDate() - cutoffDays + 1);
    const key = `${cutoff.getUTCFullYear()}-${String(cutoff.getUTCMonth() + 1).padStart(2, "0")}-${String(cutoff.getUTCDate()).padStart(2, "0")}`;
    return points.filter((point) => point.date >= key);
  }, [points, range]);
  if (!data.length) return <div className="admin-user-analytics-empty">No historical activity records</div>;
  const width = 1000;
  const height = 260;
  const max = Math.max(4, ...data.flatMap((point) => [point.dau, point.wau, point.mau]));
  const xAt = (index: number) => data.length <= 1 ? 0 : (index / (data.length - 1)) * width;
  const yAt = (value: number) => height - (value / max) * (height - 16) - 8;
  const series = [
    { key: "dau" as const, label: "DAU", color: "#22d3ee" },
    { key: "wau" as const, label: "WAU", color: "#a78bfa" },
    { key: "mau" as const, label: "MAU", color: "#fb923c" },
  ];
  return (
    <div className="admin-activity-chart">
      <div className="admin-activity-legend">
        {series.map((item) => <span key={item.key}><i style={{ background: item.color }} />{item.label}</span>)}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="DAU, WAU, and MAU activity">
        {[0, 1, 2, 3, 4].map((tick) => (
          <line key={tick} x1="0" x2={width} y1={(height / 4) * tick} y2={(height / 4) * tick} className="admin-chart-grid" />
        ))}
        {series.map((item) => (
          <path
            key={item.key}
            d={data.map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index)} ${yAt(point[item.key])}`).join(" ")}
            fill="none"
            stroke={item.color}
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  );
}

function WeekdayChart({ data }: { data: WeekdayPoint[] }) {
  const ordered = [...data].sort((a, b) => a.weekday - b.weekday);
  const weekdayIndex = (dow: number) => (dow + 1) % 7;
  const normalized = Array.from({ length: 7 }, (_, index) => {
    const source = ordered.find((item) => weekdayIndex(item.weekday) === index);
    return source ? { ...source, index } : { weekday: index, count: 0, average: 0, index };
  });
  const max = Math.max(1, ...normalized.map((item) => item.average));
  const highest = normalized.reduce((best, item) => item.average > best.average ? item : best, normalized[0]);
  return (
    <div className="admin-weekday-chart">
      {normalized.map((item) => (
        <div className="admin-weekday-column" key={item.index} title={`${weekdayNames[item.index]}: ${item.average.toFixed(2)} average registrations`}>
          <div className="admin-weekday-bar-track">
            <div
              className={item.index === highest.index ? "highlight" : ""}
              style={{ height: `${(item.average / max) * 100}%` }}
            />
          </div>
          <span>{weekdayNames[item.index].slice(0, 3)}</span>
        </div>
      ))}
    </div>
  );
}

function RetentionTable({ data }: { data: RetentionPoint[] }) {
  if (!data.length) {
    return <div className="admin-user-analytics-empty">Retention unavailable: no reliable post-registration activity records</div>;
  }
  const cohortLabel = (value: string) => dateFromKey(value).toLocaleDateString("en-BD", { day: "2-digit", month: "short" });
  return (
    <div className="admin-retention-scroll">
      <table className="admin-retention-table">
        <thead>
          <tr>
            <th>Cohort</th>
            {Array.from({ length: 12 }, (_, week) => <th key={week}>W{week}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.slice(0, 12).map((row) => (
            <tr key={row.cohort}>
              <td><strong>{cohortLabel(row.cohort)}</strong><small>{row.size} users</small></td>
              {row.weeks.map((week) => {
                const value = week.percentage;
                const color = value === null
                  ? "transparent"
                  : `rgb(249 115 22 / ${0.08 + (value / 100) * 0.55})`;
                return (
                  <td key={week.week}>
                    {value === null ? <span className="retention-na">—</span> : (
                      <div className="retention-cell" style={{ background: color }} title={`${week.retained} of ${row.size} users (${value.toFixed(1)}%)`}>
                        {value.toFixed(0)}%
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminUserAnalytics({ data }: { data: AnalyticsData }) {
  const [range, setRange] = useState<DateRange>("30D");
  const signupSelection = useMemo(() => {
    const latest = data.signupTrend.at(-1)?.date;
    if (!latest) return { current: [], previous: [], currentTotal: 0, previousTotal: 0 };
    const latestDate = dateFromKey(latest);
    const days = range === "7D" ? 7 : range === "30D" ? 30 : range === "90D" ? 90 : 365;
    const currentCutoff = new Date(latestDate);
    currentCutoff.setUTCDate(currentCutoff.getUTCDate() - days + 1);
    const previousCutoff = new Date(currentCutoff);
    previousCutoff.setUTCDate(previousCutoff.getUTCDate() - days);
    const key = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    const currentStart = key(currentCutoff);
    const previousStart = key(previousCutoff);
    const previousEnd = key(new Date(currentCutoff.getTime() - 86400000));
    const current = data.signupTrend.filter((point) => point.date >= currentStart && point.date <= latest);
    const previous = data.signupTrend.filter((point) => point.date >= previousStart && point.date <= previousEnd);
    return {
      current,
      previous,
      currentTotal: current.reduce((sum, point) => sum + point.count, 0),
      previousTotal: previous.reduce((sum, point) => sum + point.count, 0),
    };
  }, [data.signupTrend, range]);
  const change = percentageChange(signupSelection.currentTotal, signupSelection.previousTotal);

  return (
    <div className="admin-user-analytics">
      <div className="admin-user-analytics-global-filter" aria-label="Analytics date range">
        {(["7D", "30D", "90D", "1Y"] as DateRange[]).map((option) => (
          <button key={option} type="button" className={range === option ? "active" : ""} aria-pressed={range === option} onClick={() => setRange(option)}>
            {option}
          </button>
        ))}
      </div>

      <Card
        title="User Sign-up Trend"
        description="New account registrations over the selected period"
        className="admin-signup-card"
        actions={
          <div className="admin-signup-summary">
            <strong>{signupSelection.currentTotal.toLocaleString("en-US")}</strong>
            <span>new sign-ups</span>
            {change !== null && <small className={change >= 0 ? "up" : "down"}>{change >= 0 ? "↑" : "↓"} {Math.abs(change).toFixed(1)}% vs previous period</small>}
          </div>
        }
      >
        <SignupTrend points={signupSelection.current} range={range} />
      </Card>

      <div className="admin-user-composition-grid">
        <Card title="User Role Distribution" description="Current account population by platform role">
          {data.roleDistribution.length ? <DonutChart data={data.roleDistribution} /> : <div className="admin-user-analytics-empty">No account role data</div>}
        </Card>
        <Card title="Account Status Distribution" description="Current accounts by active, suspended, or banned status">
          {data.statusDistribution.length ? <StatusChart data={data.statusDistribution} /> : <div className="admin-user-analytics-empty">No account status data</div>}
        </Card>
      </div>

      <Card title="User Activity Overview" description="Unique users with tournament registrations; DAU 1 day, WAU 7 rolling days, MAU 30 rolling days" className="admin-activity-card" actions={<div className="admin-activity-range">{range}</div>}>
        <ActivityChart points={data.activityTrend} range={range} />
      </Card>

      <Card title="Registration Activity by Day" description="Average registrations per weekday over the last 90 days">
        {data.weekdayRegistrations.length ? <WeekdayChart data={data.weekdayRegistrations} /> : <div className="admin-user-analytics-empty">No weekday registration records</div>}
      </Card>

      <Card title="User Retention Analysis" description="Registration cohorts returning through tournament participation in subsequent weeks" className="admin-retention-card">
        <RetentionTable data={data.retentionCohorts} />
      </Card>
    </div>
  );
}
