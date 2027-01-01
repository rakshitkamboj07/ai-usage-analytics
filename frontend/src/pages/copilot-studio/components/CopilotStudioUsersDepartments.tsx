import {
  Fragment,
  useId,
  useMemo,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Activity,
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Info,
  MessageSquare,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CopilotStudioDashboardResponse,
} from "../../../schemas/copilotStudioDashboard.schema";

// ============================================================
// SECTION 01 - Component Types
// ============================================================

interface CopilotStudioUsersDepartmentsProps {
  readonly data: CopilotStudioDashboardResponse;
}

type EmployeeRecord =
  CopilotStudioDashboardResponse[
    "employee_analytics"
  ]["employees"][number];

type DepartmentRecord =
  CopilotStudioDashboardResponse[
    "department_analytics"
  ]["departments"][number];

type AnalyticsView =
  | "employees"
  | "departments";

type SortKey =
  | "conversations"
  | "sessions"
  | "tokens"
  | "cost"
  | "lastActivity"
  | "name";

type Currency =
  | "INR"
  | "USD";

const PAGE_SIZE = 12;

const PANEL_CLASS =
  "min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900";

const CONTROL_CLASS =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";

// ============================================================
// SECTION 02 - Formatting Utilities
// ============================================================

const numberFormatter =
  new Intl.NumberFormat("en-IN");

const percentageFormatter =
  new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 1,
  });

function formatNumber(
  value: number | null | undefined,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "N/A";
  }

  return numberFormatter.format(value);
}

function formatPercentage(
  value: number | null | undefined,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "N/A";
  }

  return `${percentageFormatter.format(value)}%`;
}

function toNumericValue(
  value: string | number | null | undefined,
): number | null {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const numeric = Number(value);

  return Number.isFinite(numeric)
    ? numeric
    : null;
}

function groupInteger(
  value: string,
  currency: Currency,
): string {
  const digits = value.replace(
    /^0+(?=\d)/,
    "",
  );

  if (currency === "USD") {
    return digits.replace(
      /\B(?=(\d{3})+(?!\d))/g,
      ",",
    );
  }

  if (digits.length <= 3) {
    return digits;
  }

  const finalGroup = digits.slice(-3);

  const preceding = digits
    .slice(0, -3)
    .replace(
      /\B(?=(\d{2})+(?!\d))/g,
      ",",
    );

  return `${preceding},${finalGroup}`;
}

function formatMoney(
  value: string | number | null | undefined,
  currency: Currency,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return "N/A";
  }

  // Preserve decimal-string precision when displaying
  // modeled costs returned by the backend.

  const raw = String(value).trim();

  const match = /^(\d+)(?:\.(\d+))?$/.exec(
    raw,
  );

  if (match) {
    const integer = groupInteger(
      match[1],
      currency,
    );

    const fraction = (
      match[2] ?? ""
    ).padEnd(2, "0");

    const symbol =
      currency === "INR"
        ? "\u20B9"
        : "$";

    return `${symbol}${integer}.${fraction}`;
  }

  const numeric = toNumericValue(value);

  if (numeric === null) {
    return "N/A";
  }

  return new Intl.NumberFormat(
    currency === "INR"
      ? "en-IN"
      : "en-US",
    {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  ).format(numeric);
}

function formatDate(
  value: string | null | undefined,
  short = false,
): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (
    Number.isNaN(date.getTime())
  ) {
    return "N/A";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      ...(short
        ? {}
        : { year: "numeric" }),
      timeZone: "Asia/Kolkata",
    },
  ).format(date);
}

function displayText(
  value: string | null | undefined,
  fallback = "Not available",
): string {
  return value?.trim()
    ? value
    : fallback;
}

function formatLabel(
  value: string,
): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(
      /\b\w/g,
      (character) =>
        character.toUpperCase(),
    );
}

function getInitials(
  name: string,
): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) =>
      part.charAt(0).toUpperCase(),
    )
    .join("");
}

// ============================================================
// SECTION 03 - Sorting Utilities
// ============================================================

function getSortValue(
  row: EmployeeRecord | DepartmentRecord,
  sort: SortKey,
): number | null {
  switch (sort) {
    case "conversations":
      return row.total_conversations;

    case "sessions":
      return row.total_sessions;

    case "tokens":
      return row.total_selected_tokens;

    case "cost":
      return toNumericValue(
        row.modeled_cost_inr,
      );

    case "lastActivity": {
      if (!row.last_activity_at) {
        return null;
      }

      const timestamp = Date.parse(
        row.last_activity_at,
      );

      return Number.isFinite(timestamp)
        ? timestamp
        : null;
    }

    default:
      return null;
  }
}

function compareRows(
  left: EmployeeRecord | DepartmentRecord,
  right: EmployeeRecord | DepartmentRecord,
  leftName: string,
  rightName: string,
  sort: SortKey,
): number {
  if (sort === "name") {
    return leftName.localeCompare(
      rightName,
    );
  }

  const a = getSortValue(
    left,
    sort,
  );

  const b = getSortValue(
    right,
    sort,
  );

  // Missing values appear after measured values.

  if (a === null && b !== null) {
    return 1;
  }

  if (b === null && a !== null) {
    return -1;
  }

  if (a !== null && b !== null && a !== b) {
    return b - a;
  }

  return leftName.localeCompare(
    rightName,
  );
}

// ============================================================
// SECTION 04 - Shared Presentation Components
// ============================================================

interface PanelProps {
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
}

function Panel({
  title,
  description,
  children,
}: PanelProps) {
  return (
    <section className={PANEL_CLASS}>
      <div className="px-5 pb-4 pt-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </h3>

        {description && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>

      <div className="px-5 pb-5">
        {children}
      </div>
    </section>
  );
}

interface KpiCardProps {
  readonly label: string;
  readonly value: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly accent: string;
  readonly iconClass: string;
}

function KpiCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  iconClass,
}: KpiCardProps) {
  return (
    <div
      className={[
        PANEL_CLASS,
        "border-l-4 p-4",
        accent,
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {label}
          </p>

          <p className="mt-2 break-words text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        </div>

        <div
          className={[
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            iconClass,
          ].join(" ")}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

interface MetricProps {
  readonly label: string;
  readonly value: string;
}

function Metric({
  label,
  value,
}: MetricProps) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {label}
      </p>

      <p className="mt-1 break-words text-base font-semibold text-slate-900 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <div className="flex min-h-[160px] flex-col items-center justify-center px-6 py-8 text-center">
      <div className="mb-3 rounded-xl bg-slate-100 p-3 text-slate-400 dark:bg-slate-800">
        <Users className="h-5 w-5" />
      </div>

      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {title}
      </p>

      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

function CostAmount({
  inr,
  usd,
}: {
  readonly inr: string | number | null | undefined;
  readonly usd: string | number | null | undefined;
}) {
  return (
    <div className="min-w-0">
      <p className="break-words text-sm font-semibold text-slate-900 dark:text-slate-100">
        {formatMoney(inr, "INR")}
      </p>

      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        {formatMoney(usd, "USD")}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 05 - Employee Activity Trend
// ============================================================

function EmployeeActivityTrend({
  data,
}: CopilotStudioUsersDepartmentsProps) {
  const trend = useMemo(
    () =>
      data.employee_analytics.daily_trend.map(
        (record) => ({
          dateLabel: formatDate(
            record.activity_date,
            true,
          ),
          activeEmployees:
            record.active_employees,
        }),
      ),
    [data.employee_analytics.daily_trend],
  );

  return (
    <Panel
      title="Employee Activity Trend"
      description="Daily active employees with verified directory identities."
    >
      {trend.length === 0 ? (
        <EmptyState
          title="Activity trend unavailable"
          description="No employee activity observations were returned for this reporting period."
        />
      ) : (
        <div className="h-[230px] w-full">
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={trend}
              margin={{
                top: 12,
                right: 15,
                left: -18,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e2e8f0"
                vertical={false}
              />

              <XAxis
                dataKey="dateLabel"
                tick={{
                  fontSize: 11,
                  fill: "#64748b",
                }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />

              <YAxis
                allowDecimals={false}
                tick={{
                  fontSize: 11,
                  fill: "#64748b",
                }}
                tickLine={false}
                axisLine={false}
              />

              <Tooltip />

              <Line
                type="monotone"
                dataKey="activeEmployees"
                name="Active employees"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

// ============================================================
// SECTION 06 - Usage Frequency Distribution
// ============================================================

function UsageFrequency({
  data,
}: CopilotStudioUsersDepartmentsProps) {
  const frequency =
    data.employee_analytics.usage_frequency;

  return (
    <Panel
      title="Employee Usage Frequency"
      description="Distribution of employees by reported activity frequency."
    >
      {frequency.length === 0 ? (
        <EmptyState
          title="Frequency data unavailable"
          description="No usage frequency categories were reported."
        />
      ) : (
        <div className="space-y-5 py-2">
          {frequency.map((item) => {
            const width =
              item.percentage === null
                ? 0
                : Math.max(
                    0,
                    Math.min(
                      100,
                      item.percentage,
                    ),
                  );

            return (
              <div key={item.label}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {formatLabel(item.label)}
                  </span>

                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatNumber(item.employees)} employees
                    {"  -  "}
                    {formatPercentage(item.percentage)}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  {item.percentage !== null && (
                    <div
                      style={{
                        width: `${width}%`,
                      }}
                      className="h-full rounded-full bg-teal-600"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

// ============================================================

// ============================================================
// Employee Activity Calendar
// ============================================================

const HEATMAP_DAY_MS = 86400000;

const HEATMAP_WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const HEATMAP_COLORS = [
  "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
  "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  "bg-green-200 text-green-950 dark:bg-green-900 dark:text-green-100",
  "bg-green-400 text-green-950",
  "bg-green-700 text-white",
  "bg-green-900 text-white",
] as const;

interface HeatmapDay {
  readonly date: string;
  readonly count: number | null;
  readonly weekday: number;
}

function heatmapDateKey(
  value: string,
): string {
  return value.slice(0, 10);
}

function heatmapDateLabel(
  value: string,
  short = false,
): string {
  return new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      ...(short ? {} : { year: "numeric" }),
      timeZone: "UTC",
    },
  ).format(
    new Date(`${value}T00:00:00Z`),
  );
}

function EmployeeActivityHeatmap({
  data,
}: CopilotStudioUsersDepartmentsProps) {

  const [selectedDate, setSelectedDate] =
    useState<string | null>(null);

  const calendar = useMemo(() => {

    const observations = new Map<
      string,
      number | null
    >();

    for (
      const record of
      data.employee_analytics.daily_trend
    ) {

      const date = heatmapDateKey(
        record.activity_date,
      );

      const count = record.active_employees;

      observations.set(
        date,
        typeof count === "number" &&
          Number.isFinite(count) &&
          count >= 0
          ? count
          : null,
      );
    }

    const start = Date.parse(
      `${heatmapDateKey(data.period_start)}T00:00:00Z`,
    );

    const end = Date.parse(
      `${heatmapDateKey(data.period_end)}T00:00:00Z`,
    );

    const days: HeatmapDay[] = [];

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start > end
    ) {
      return days;
    }

    // Reporting dates are interpreted in UTC.
    // Missing observations remain unavailable.

    for (
      let timestamp = start;
      timestamp <= end;
      timestamp += HEATMAP_DAY_MS
    ) {

      const date = new Date(timestamp);

      const key = date
        .toISOString()
        .slice(0, 10);

      days.push({
        date: key,
        count: observations.get(key) ?? null,
        weekday: (date.getUTCDay() + 6) % 7,
      });
    }

    return days;

  }, [
    data.period_start,
    data.period_end,
    data.employee_analytics.daily_trend,
  ]);

  const measuredDays = calendar.filter(
    (
      day,
    ): day is HeatmapDay & { count: number } =>
      day.count !== null,
  );

  const peakDay = measuredDays.reduce<
    (HeatmapDay & { count: number }) | null
  >(
    (best, day) =>
      best === null || day.count > best.count
        ? day
        : best,
    null,
  );

  const maximum = peakDay?.count ?? 0;

  const average =
    measuredDays.length > 0
      ? measuredDays.reduce(
          (sum, day) => sum + day.count,
          0,
        ) / measuredDays.length
      : null;

  const weekdayStats = HEATMAP_WEEKDAYS.map(
    (label, weekday) => {

      const matchingDays = measuredDays.filter(
        (day) => day.weekday === weekday,
      );

      return {
        label,
        observations: matchingDays.length,
        average:
          matchingDays.length > 0
            ? matchingDays.reduce(
                (sum, day) => sum + day.count,
                0,
              ) / matchingDays.length
            : null,
      };
    },
  );

  const rankedWeekdays = weekdayStats
    .filter(
      (
        item,
      ): item is typeof item & { average: number } =>
        item.average !== null,
    )
    .sort(
      (a, b) => b.average - a.average,
    );

  const bestWeekday = rankedWeekdays[0];

  const topWeekdays = bestWeekday
    ? rankedWeekdays.filter(
        (item) =>
          item.average === bestWeekday.average,
      )
    : [];

  const weekdayLabel =
    !bestWeekday || bestWeekday.average === 0
      ? "Not available"
      : topWeekdays.length > 1
        ? "Multiple weekdays"
        : bestWeekday.label;

  const selected =
    calendar.find(
      (day) => day.date === selectedDate,
    ) ??
    peakDay ??
    calendar[0] ??
    null;

  const activityMonths = useMemo(() => {

    const grouped = new Map<string, HeatmapDay[]>();

    for (const day of calendar) {

      const key = day.date.slice(0, 7);

      const existing = grouped.get(key);

      if (existing) {
        existing.push(day);
      } else {
        grouped.set(key, [day]);
      }

    }

    const formatter = new Intl.DateTimeFormat(
      "en-GB",
      {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      },
    );

    return Array.from(grouped.entries())
      .sort(([first], [second]) =>
        first.localeCompare(second),
      )
      .map(([key, days]) => {

        const monthStart = new Date(
          `${key}-01T00:00:00Z`,
        );

        const firstDayOffset =
          (monthStart.getUTCDay() + 6) % 7;

        const daysInMonth = new Date(
          Date.UTC(
            monthStart.getUTCFullYear(),
            monthStart.getUTCMonth() + 1,
            0,
          ),
        ).getUTCDate();

        const dailyRecords = new Map(
          days.map((day) => [
            Number(day.date.slice(8, 10)),
            day,
          ] as const),
        );

        const cells: (HeatmapDay | null)[] = [];

        for (
          let index = 0;
          index < firstDayOffset;
          index++
        ) {
          cells.push(null);
        }

        for (
          let dayNumber = 1;
          dayNumber <= daysInMonth;
          dayNumber++
        ) {

          cells.push(
            dailyRecords.get(dayNumber) ?? null,
          );

        }

        while (cells.length % 7 !== 0) {
          cells.push(null);
        }

        return {
          key,
          label: formatter.format(monthStart),
          cells,
        };

      });

  }, [calendar]);

  function getIntensity(
    count: number,
  ): number {

    if (count === 0 || maximum === 0) {
      return 0;
    }

    return Math.max(
      1,
      Math.min(
        5,
        Math.ceil((count / maximum) * 5),
      ),
    );
  }

  return (

    <Panel
      title="Employee Activity Calendar"
      description="Daily activity intensity of directory-matched employees across the selected reporting period."
    >

      {calendar.length === 0 ||
      measuredDays.length === 0 ? (

        <EmptyState
          title="Employee activity unavailable"
          description="No measured daily employee activity is available for the selected reporting period."
        />

      ) : (

        <div className="space-y-5">

          {/* Calendar summary */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

            <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-4 dark:border-teal-900 dark:bg-teal-950/20">

              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Peak Daily Activity
              </p>

              <p className="mt-2 text-2xl font-semibold text-teal-800 dark:text-teal-300">
                {formatNumber(peakDay?.count)}
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {peakDay
                  ? heatmapDateLabel(peakDay.date)
                  : "Not available"}
              </p>

            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-900 dark:bg-blue-950/20">

              <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                Average Daily Activity
              </p>

              <p className="mt-2 text-2xl font-semibold text-blue-800 dark:text-blue-300">
                {average === null
                  ? "N/A"
                  : percentageFormatter.format(average)}
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Active employees per measured day
              </p>

            </div>

            <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4 dark:border-violet-900 dark:bg-violet-950/20">

              <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
                Most Active Weekday
              </p>

              <p className="mt-2 text-xl font-semibold text-violet-800 dark:text-violet-300">
                {weekdayLabel}
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Based on average measured activity
              </p>

            </div>

          </div>

          {/* GitHub-style activity calendar */}

          <div className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Daily Usage Intensity
                </p>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Select a day to view employee activity.
                </p>
              </div>

              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                {measuredDays.length} of {calendar.length} days measured
              </span>

            </div>

            {/* Monthly activity calendars */}

            <div
              className="grid justify-center gap-4 py-3"
              style={{
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 224px), 248px))",
              }}
            >

              {activityMonths.map((month) => (

                <section
                  key={month.key}
                  className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/40 p-3 dark:border-slate-700 dark:bg-slate-900/40"
                  aria-label={month.label}
                >

                  {/* Month heading */}

                  <h4 className="mb-3 text-center text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {month.label}
                  </h4>

                  {/* Weekdays */}

                  <div className="mb-2 grid grid-cols-7 gap-1">

                    {HEATMAP_WEEKDAYS.map((weekday) => (

                      <div
                        key={weekday}
                        className="text-center text-[10px] font-medium text-slate-600 dark:text-slate-400"
                      >
                        {weekday.slice(0, 3)}
                      </div>

                    ))}

                  </div>

                  {/* Monthly calendar */}

                  <div className="grid grid-cols-7 gap-1">

                    {month.cells.map((day, index) => {

                      if (day === null) {

                        return (

                          <div
                            key={`empty-${month.key}-${index}`}
                            className="aspect-square"
                            aria-hidden="true"
                          />

                        );

                      }

                      const active =
                        selected?.date === day.date;

                      const dayNumber = Number(
                        day.date.slice(8, 10),
                      );

                      const color =
                        day.count === null
                          ? "border border-dashed border-slate-300 bg-slate-50 text-slate-400 dark:border-slate-600 dark:bg-slate-800"
                          : HEATMAP_COLORS[
                              getIntensity(day.count)
                            ];

                      const tooltip =
                        `${HEATMAP_WEEKDAYS[day.weekday]}, ` +
                        `${heatmapDateLabel(day.date)}: ` +
                        (day.count === null
                          ? "Activity unavailable"
                          : `${formatNumber(day.count)} active employees`);

                      return (

                        <button
                          key={day.date}
                          type="button"
                          title={tooltip}
                          aria-label={tooltip}
                          aria-pressed={active}
                          onClick={() =>
                            setSelectedDate(day.date)
                          }
                          className={[
                            "flex aspect-square w-full",
                            "items-center justify-center",
                            "rounded-md text-xs font-medium",
                            "tabular-nums",
                            "transition-all duration-150",
                            "hover:scale-105 hover:shadow-sm",
                            "focus-visible:outline-none",
                            "focus-visible:ring-2",
                            "focus-visible:ring-emerald-600",
                            color,
                            active
                              ? "ring-2 ring-slate-700 ring-offset-1 dark:ring-white dark:ring-offset-slate-900"
                              : "",
                          ].join(" ")}
                        >

                          {dayNumber}

                        </button>

                      );

                    })}

                  </div>

                </section>

              ))}

            </div>

            {/* Heatmap legend */}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">

              <div className="flex flex-wrap items-center gap-2">

                <span className="text-[11px] text-slate-500">
                  Zero
                </span>

                {HEATMAP_COLORS.map((color, index) => (

                  <span
                    key={index}
                    className={`h-4 w-4 rounded-sm ${color}`}
                    aria-hidden="true"
                  />

                ))}

                <span className="text-[11px] text-slate-500">
                  Peak
                </span>

              </div>

              <div className="flex items-center gap-2">

                <span className="h-4 w-4 rounded-sm border border-dashed border-slate-400 bg-slate-50 dark:bg-slate-900" />

                <span className="text-[11px] text-slate-500">
                  Unavailable
                </span>

              </div>

            </div>

          </div>

          {/* Interactive selected-date summary */}

          {selected && (

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-teal-100 bg-teal-50/40 p-4 dark:border-teal-900 dark:bg-teal-950/20">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-300">
                  <Activity className="h-5 w-5" />
                </div>

                <div>

                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Selected Date
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">

                    {HEATMAP_WEEKDAYS[selected.weekday]}
                    {", "}
                    {heatmapDateLabel(selected.date)}

                  </p>

                </div>

              </div>

              <div className="text-right">

                <p className="text-xl font-semibold text-teal-700 dark:text-teal-300">

                  {selected.count === null
                    ? "Unavailable"
                    : formatNumber(selected.count)}

                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active employees
                </p>

              </div>

            </div>

          )}

          {/* Reporting methodology */}

          <div className="flex items-start gap-2">

            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">

              Calendar dates follow UTC reporting dates.
              Color intensity is relative to the highest
              measured daily employee count in the selected
              period. Missing observations are excluded
              from averages and are not treated as zero.
              Recorded activity does not measure employee
              productivity.

            </p>

          </div>

        </div>

      )}

    </Panel>

  );
}


// ============================================================
// SECTION 07 - Employee Profile
// ============================================================

interface EmployeeProfileProps {
  readonly employee: EmployeeRecord;
  readonly id: string;
  readonly onClose: () => void;
}

function EmployeeProfile({
  employee,
  id,
  onClose,
}: EmployeeProfileProps) {
  const agents = useMemo(
    () =>
      [...employee.agent_usage].sort(
        (left, right) =>
          right.conversations -
          left.conversations,
      ),
    [employee.agent_usage],
  );

  return (
    <section
      id={id}
      aria-label={`${employee.employee_name} employee analytics`}
      className="rounded-xl border border-teal-100 bg-white p-5 dark:border-teal-900/60 dark:bg-slate-900"
    >
      {/* Employee identity */}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-base font-semibold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
            {getInitials(
              employee.employee_name,
            )}
          </div>

          <div className="min-w-0">
            <h4 className="break-words text-base font-semibold text-slate-900 dark:text-slate-100">
              {employee.employee_name}
            </h4>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {displayText(employee.job_title)}
              {"  -  "}
              {displayText(employee.department)}
            </p>

            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
              <UserCheck className="h-3 w-3" />
              Directory-matched employee
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close employee profile"
          className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Activity summary */}

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric
          label="Conversations"
          value={formatNumber(
            employee.total_conversations,
          )}
        />

        <Metric
          label="Sessions"
          value={formatNumber(
            employee.total_sessions,
          )}
        />

        <Metric
          label="Active days"
          value={formatNumber(
            employee.active_days,
          )}
        />

        <Metric
          label="Agents used"
          value={formatNumber(
            employee.agents_used,
          )}
        />

        <Metric
          label="User messages"
          value={formatNumber(
            employee.user_messages,
          )}
        />

        <Metric
          label="Agent messages"
          value={formatNumber(
            employee.agent_messages,
          )}
        />

        <Metric
          label="Engagement rate"
          value={formatPercentage(
            employee.engagement_rate,
          )}
        />

        <Metric
          label="Resolution rate"
          value={formatPercentage(
            employee.resolution_rate,
          )}
        />
      </div>

      {/* Activity dates and environments */}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Metric
          label="First activity"
          value={formatDate(
            employee.first_activity_at,
          )}
        />

        <Metric
          label="Last activity"
          value={formatDate(
            employee.last_activity_at,
          )}
        />

        <Metric
          label="Usage frequency"
          value={formatLabel(
            employee.usage_frequency,
          )}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Environments:
        </span>

        {employee.environments.length > 0 ? (
          employee.environments.map(
            (environment) => (
              <span
                key={environment}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {environment}
              </span>
            ),
          )
        ) : (
          <span className="text-xs text-slate-400">
            Not available
          </span>
        )}
      </div>

      {/* Token usage and estimated costs */}

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-600" />

            <h5 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Token Usage
            </h5>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Metric
              label="Total selected tokens"
              value={formatNumber(
                employee.total_selected_tokens,
              )}
            />

            <Metric
              label="Reported tokens"
              value={formatNumber(
                employee.reported_tokens,
              )}
            />

            <Metric
              label="Estimated tokens"
              value={formatNumber(
                employee.estimated_tokens,
              )}
            />

            <Metric
              label="Token coverage"
              value={formatPercentage(
                employee.token_coverage_percentage,
              )}
            />
          </div>

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Conversations with token measurements:{" "}
            {formatNumber(
              employee.measured_conversations,
            )}
          </p>
        </div>

        <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
          <div className="mb-4 flex items-center gap-2">
            <Coins className="h-4 w-4 text-teal-600" />

            <h5 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Estimated Cost
            </h5>
          </div>

          <p className="break-words text-2xl font-semibold tracking-tight text-teal-700 dark:text-teal-300">
            {formatMoney(
              employee.modeled_cost_inr,
              "INR",
            )}
          </p>

          <p className="mt-2 text-base font-medium text-slate-600 dark:text-slate-300">
            {formatMoney(
              employee.modeled_cost_usd,
              "USD",
            )}
          </p>

          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Modeled from available reported and estimated
            token usage. This is not an official
            Microsoft billing amount.
          </p>
        </div>
      </div>

      {/* Employee agent activity */}

      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="border-b border-slate-100 p-4 dark:border-slate-800">
          <h5 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Agents Used
          </h5>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Agent-level activity for this employee.
          </p>
        </div>

        {agents.length === 0 ? (
          <EmptyState
            title="No agent activity available"
            description="No attributable agent records were returned for this employee."
          />
        ) : (
          <div className="max-h-[320px] overflow-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    Agent
                  </th>

                  <th className="px-4 py-3 font-medium">
                    Environment
                  </th>

                  <th className="px-4 py-3 text-right font-medium">
                    Conversations
                  </th>

                  <th className="px-4 py-3 text-right font-medium">
                    Sessions
                  </th>

                  <th className="px-4 py-3 font-medium">
                    Last activity
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {agents.map((agent) => (
                  <tr
                    key={`${agent.environment}:${agent.agent_id}`}
                    className="text-xs text-slate-600 dark:text-slate-300"
                  >
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                      {agent.agent_name}
                    </td>

                    <td className="px-4 py-3">
                      {agent.environment}
                    </td>

                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(
                        agent.conversations,
                      )}
                    </td>

                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatNumber(
                        agent.sessions,
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {formatDate(
                        agent.last_activity_at,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================
// SECTION 08 - Employee Directory Table
// ============================================================

interface EmployeeTableProps {
  readonly employees: readonly EmployeeRecord[];
  readonly expandedEmployeeId: string | null;
  readonly onSelectEmployee: (
    employeeId: string,
  ) => void;
  readonly onCloseEmployee: () => void;
}

function EmployeeTable({
  employees,
  expandedEmployeeId,
  onSelectEmployee,
  onCloseEmployee,
}: EmployeeTableProps) {
  const profileId = useId();

  if (employees.length === 0) {
    return (
      <EmptyState
        title="No matching employees"
        description="Try a different employee name, designation, or department filter."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] text-left">
        <thead className="border-y border-slate-100 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
          <tr>
            <th
              scope="col"
              className="px-3 py-3 font-medium"
            >
              Employee
            </th>

            <th
              scope="col"
              className="px-2 py-3 font-medium"
            >
              Department
            </th>

            <th
              scope="col"
              className="px-2 py-3 text-right font-medium"
            >
              Conversations
            </th>

            <th
              scope="col"
              className="px-2 py-3 text-right font-medium"
            >
              Sessions
            </th>

            <th
              scope="col"
              className="px-2 py-3 text-right font-medium"
            >
              Active days
            </th>

            <th
              scope="col"
              className="px-2 py-3 text-right font-medium"
            >
              Selected tokens
            </th>

            <th
              scope="col"
              className="px-2 py-3 font-medium"
            >
              Estimated cost
            </th>

            <th
              scope="col"
              className="px-3 py-3 font-medium"
            >
              Last activity
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {employees.map((employee) => {
            const expanded =
              expandedEmployeeId ===
              employee.employee_id;

            return (
              <Fragment
                key={employee.employee_id}
              >
                <tr
                  className={[
                    "transition",
                    expanded
                      ? "bg-teal-50/70 dark:bg-teal-950/20"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40",
                  ].join(" ")}
                >
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={
                        expanded
                          ? profileId
                          : undefined
                      }
                      onClick={() =>
                        onSelectEmployee(
                          employee.employee_id,
                        )
                      }
                      className="flex items-center gap-3 text-left"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                        {getInitials(
                          employee.employee_name,
                        )}
                      </div>

                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400">
                          {employee.employee_name}
                        </span>

                        <p className="mt-1 max-w-[200px] truncate text-xs text-slate-500 dark:text-slate-400">
                          {displayText(
                            employee.job_title,
                          )}
                        </p>
                      </div>

                      <ChevronDown
                        aria-hidden="true"
                        className={[
                          "h-4 w-4 shrink-0 text-slate-400 transition-transform",
                          expanded
                            ? "rotate-180"
                            : "",
                        ].join(" ")}
                      />
                    </button>
                  </td>

                  <td className="px-2 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {displayText(
                      employee.department,
                    )}
                  </td>

                  <td className="px-2 py-3 text-right text-sm font-medium tabular-nums text-slate-700 dark:text-slate-200">
                    {formatNumber(
                      employee.total_conversations,
                    )}
                  </td>

                  <td className="px-2 py-3 text-right text-sm tabular-nums text-slate-600 dark:text-slate-300">
                    {formatNumber(
                      employee.total_sessions,
                    )}
                  </td>

                  <td className="px-2 py-3 text-right text-sm tabular-nums text-slate-600 dark:text-slate-300">
                    {formatNumber(
                      employee.active_days,
                    )}
                  </td>

                  <td className="px-2 py-3 text-right text-sm font-medium tabular-nums text-slate-800 dark:text-slate-200">
                    {formatNumber(
                      employee.total_selected_tokens,
                    )}
                  </td>

                  <td className="whitespace-nowrap px-2 py-3">
                    <CostAmount
                      inr={employee.modeled_cost_inr}
                      usd={employee.modeled_cost_usd}
                    />
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatDate(
                      employee.last_activity_at,
                    )}
                  </td>
                </tr>

                {expanded && (
                  <tr className="bg-slate-50 dark:bg-slate-950/30">
                    <td
                      colSpan={8}
                      className="p-4"
                    >
                      <EmployeeProfile
                        employee={employee}
                        id={profileId}
                        onClose={onCloseEmployee}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ============================================================
// SECTION 09 - Department Analytics Card
// ============================================================

interface DepartmentCardProps {
  readonly department: DepartmentRecord;
  readonly employeeDetailsAvailable: boolean;
  readonly onViewEmployees: (
    department: string,
  ) => void;
}

function DepartmentCard({
  department,
  employeeDetailsAvailable,
  onViewEmployees,
}: DepartmentCardProps) {
  return (
    <article className={`${PANEL_CLASS} flex flex-col p-4`}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
          <Building2 className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="break-words text-sm font-semibold text-slate-900 dark:text-slate-100">
            {department.department}
          </h4>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatNumber(
              department.active_employees,
            )} active employees
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Metric
          label="Conversations"
          value={formatNumber(
            department.total_conversations,
          )}
        />

        <Metric
          label="Sessions"
          value={formatNumber(
            department.total_sessions,
          )}
        />

        <Metric
          label="Active agents"
          value={formatNumber(
            department.active_agents,
          )}
        />

        <Metric
          label="Selected tokens"
          value={formatNumber(
            department.total_selected_tokens,
          )}
        />
      </div>

      <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/50 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
        <p className="mb-1 text-xs font-medium text-teal-700 dark:text-teal-400">
          Estimated cost
        </p>

        <CostAmount
          inr={department.modeled_cost_inr}
          usd={department.modeled_cost_usd}
        />
      </div>

      <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs">
        <div>
          <p className="text-slate-500 dark:text-slate-400">
            Engagement
          </p>

          <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
            {formatPercentage(
              department.engagement_rate,
            )}
          </p>
        </div>

        <div>
          <p className="text-slate-500 dark:text-slate-400">
            Resolution
          </p>

          <p className="mt-1 font-semibold text-slate-700 dark:text-slate-200">
            {formatPercentage(
              department.resolution_rate,
            )}
          </p>
        </div>
      </div>

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {formatDate(
              department.last_activity_at,
            )}
          </span>

          {employeeDetailsAvailable && (
            <button
              type="button"
              onClick={() =>
                onViewEmployees(
                  department.department,
                )
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              Employees
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ============================================================
// SECTION 10 - Pagination
// ============================================================

interface PaginationProps {
  readonly page: number;
  readonly pageCount: number;
  readonly total: number;
  readonly label: string;
  readonly onChange: (page: number) => void;
}

function Pagination({
  page,
  pageCount,
  total,
  label,
  onChange,
}: PaginationProps) {
  if (total === 0) {
    return null;
  }

  const first =
    page * PAGE_SIZE + 1;

  const last = Math.min(
    (page + 1) * PAGE_SIZE,
    total,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Showing {formatNumber(first)}{" to "}{formatNumber(last)} of{" "}
        {formatNumber(total)} {label}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page === 0}
          onClick={() => onChange(page - 1)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="px-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          {page + 1} / {pageCount}
        </span>

        <button
          type="button"
          aria-label="Next page"
          disabled={
            page + 1 >= pageCount
          }
          onClick={() => onChange(page + 1)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ============================================================
// SECTION 11 - Main Users and Departments Dashboard
// ============================================================


export function CopilotStudioUsersDepartments({
  data,
}: CopilotStudioUsersDepartmentsProps) {
  const [view, setView] =
    useState<AnalyticsView>(
      "employees",
    );

  const [search, setSearch] =
    useState("");

  const [
    departmentFilter,
    setDepartmentFilter,
  ] = useState("");

  const [sort, setSort] =
    useState<SortKey>(
      "conversations",
    );

  const [page, setPage] =
    useState(0);

  const [
    expandedEmployeeId,
    setExpandedEmployeeId,
  ] = useState<string | null>(
    null,
  );

  // ==========================================================
  // Backend authorization and release metadata
  // ==========================================================

  const employeeDetailsAvailable =
    data.data_policy.employee_details_included;

  const departmentDetailsAvailable =
    data.data_policy.department_details_included;

  const employeeKpis =
    data.employee_analytics.kpis;

  const departmentAnalytics =
    data.department_analytics;

  const costConfiguration =
    data.cost_analytics.configuration;

  const employeeRecords = useMemo(
    () =>
      employeeDetailsAvailable
        ? data.employee_analytics.employees
        : [],
    [
      employeeDetailsAvailable,
      data.employee_analytics.employees,
    ],
  );

  // Use only backend-released department records.
  // Never reconstruct suppressed department totals
  // from individual employee records.

  const departmentRecords = useMemo(
    () =>
      departmentDetailsAvailable
        ? departmentAnalytics.departments
        : [],
    [
      departmentDetailsAvailable,
      departmentAnalytics.departments,
    ],
  );

  // ==========================================================
  // Department filter options
  // ==========================================================

  const departmentOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...employeeRecords
            .map((employee) =>
              employee.department,
            )
            .filter(Boolean),

          ...(departmentFilter
            ? [departmentFilter]
            : []),
        ]),
      ).sort((a, b) =>
        a.localeCompare(b),
      ),
    [
      employeeRecords,
      departmentFilter,
    ],
  );

  // ==========================================================
  // Search and sorting
  // ==========================================================

  const normalizedSearch =
    search.trim().toLocaleLowerCase();

  const filteredEmployees = useMemo(
    () =>
      employeeRecords
        .filter((employee) => {
          if (
            departmentFilter &&
            employee.department !==
              departmentFilter
          ) {
            return false;
          }

          if (!normalizedSearch) {
            return true;
          }

          const searchable = [
            employee.employee_name,
            employee.department,
            employee.job_title ?? "",
          ]
            .join(" ")
            .toLocaleLowerCase();

          return searchable.includes(
            normalizedSearch,
          );
        })
        .sort((left, right) =>
          compareRows(
            left,
            right,
            left.employee_name,
            right.employee_name,
            sort,
          ),
        ),
    [
      employeeRecords,
      departmentFilter,
      normalizedSearch,
      sort,
    ],
  );

  const filteredDepartments = useMemo(
    () =>
      departmentRecords
        .filter((department) =>
          department.department
            .toLocaleLowerCase()
            .includes(normalizedSearch),
        )
        .sort((left, right) =>
          compareRows(
            left,
            right,
            left.department,
            right.department,
            sort,
          ),
        ),
    [
      departmentRecords,
      normalizedSearch,
      sort,
    ],
  );

  // ==========================================================
  // Pagination
  // ==========================================================

  const total =
    view === "employees"
      ? filteredEmployees.length
      : filteredDepartments.length;

  const pageCount = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE),
  );

  const currentPage = Math.min(
    page,
    pageCount - 1,
  );

  const start =
    currentPage * PAGE_SIZE;

  const end =
    start + PAGE_SIZE;

  const displayedEmployees =
    filteredEmployees.slice(
      start,
      end,
    );

  const displayedDepartments =
    filteredDepartments.slice(
      start,
      end,
    );

  // ==========================================================
  // Local interactions
  // ==========================================================

  function selectView(
    nextView: AnalyticsView,
  ) {
    setView(nextView);
    setSearch("");
    setDepartmentFilter("");
    setPage(0);
    setExpandedEmployeeId(null);
  }

  function resetFilters() {
    setSearch("");
    setDepartmentFilter("");
    setSort("conversations");
    setPage(0);
    setExpandedEmployeeId(null);
  }

  function viewDepartmentEmployees(
    department: string,
  ) {
    setView("employees");
    setDepartmentFilter(department);
    setSearch("");
    setPage(0);
    setExpandedEmployeeId(null);
  }

  function toggleEmployee(
    employeeId: string,
  ) {
    setExpandedEmployeeId(
      (current) =>
        current === employeeId
          ? null
          : employeeId,
    );
  }

  // ==========================================================
  // Render dashboard
  // ==========================================================

  return (
    <div className="min-w-0 space-y-5">
      {/* Section header */}

      <div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          Users &amp; Departments
        </h2>

        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Employee activity, department engagement,
          token measurements and estimated costs
          across the selected reporting period.
        </p>
      </div>

      {/* KPI cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Employees"
          value={formatNumber(
            data.overview.active_employees,
          )}
          description="Directory-matched active employees"
          icon={Users}
          accent="border-l-teal-500"
          iconClass="bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400"
        />

        <KpiCard
          label="Reportable Departments"
          value={formatNumber(
            data.overview.reportable_departments,
          )}
          description="Departments meeting the reporting policy"
          icon={Building2}
          accent="border-l-blue-500"
          iconClass="bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
        />

        <KpiCard
          label="Attributed Conversations"
          value={formatNumber(
            employeeKpis.attributed_conversations,
          )}
          description="Conversations matched to employees"
          icon={MessageSquare}
          accent="border-l-violet-500"
          iconClass="bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
        />

        <KpiCard
          label="Identity Attribution"
          value={formatPercentage(
            employeeKpis.attribution_percentage,
          )}
          description="Conversation identity matching coverage"
          icon={UserCheck}
          accent="border-l-amber-500"
          iconClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
      </div>

      {/* Employee activity analytics */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <EmployeeActivityTrend data={data} />

        <UsageFrequency data={data} />
      </div>

      

      {/* Employee activity calendar */}

      <EmployeeActivityHeatmap data={data} />

      {/* Employee and department analytics */}

      <section className={PANEL_CLASS}>
        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Employee &amp; Department Analytics
              </h3>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Select an employee name to inspect detailed activity.
              </p>
            </div>

            <div
              aria-label="Analytics view"
              className="inline-flex rounded-lg border border-slate-100 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-800"
            >
              <button
                type="button"
                aria-pressed={
                  view === "employees"
                }
                onClick={() =>
                  selectView("employees")
                }
                className={[
                  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition",
                  view === "employees"
                    ? "bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-400"
                    : "text-slate-500 dark:text-slate-400",
                ].join(" ")}
              >
                <Users className="h-4 w-4" />
                Employees
              </button>

              <button
                type="button"
                aria-pressed={
                  view === "departments"
                }
                onClick={() =>
                  selectView("departments")
                }
                className={[
                  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition",
                  view === "departments"
                    ? "bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-400"
                    : "text-slate-500 dark:text-slate-400",
                ].join(" ")}
              >
                <Building2 className="h-4 w-4" />
                Departments
              </button>
            </div>
          </div>

          {/* Search and filters */}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />

              <input
                type="search"
                aria-label={
                  view === "employees"
                    ? "Search employees"
                    : "Search departments"
                }
                value={search}
                placeholder={
                  view === "employees"
                    ? "Search employee or designation..."
                    : "Search departments..."
                }
                onChange={(event) => {
                  setSearch(
                    event.target.value,
                  );
                  setPage(0);
                  setExpandedEmployeeId(null);
                }}
                className={`${CONTROL_CLASS} w-full pl-9`}
              />
            </div>

            {view === "employees" && (
              <select
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(event) => {
                  setDepartmentFilter(
                    event.target.value,
                  );
                  setPage(0);
                  setExpandedEmployeeId(null);
                }}
                className={`${CONTROL_CLASS} max-w-[260px]`}
              >
                <option value="">
                  All departments
                </option>

                {departmentOptions.map(
                  (department) => (
                    <option
                      key={department}
                      value={department}
                    >
                      {department}
                    </option>
                  ),
                )}
              </select>
            )}

            <select
              aria-label="Sort analytics"
              value={sort}
              onChange={(event) => {
                setSort(
                  event.target.value as SortKey,
                );
                setPage(0);
                setExpandedEmployeeId(null);
              }}
              className={CONTROL_CLASS}
            >
              <option value="conversations">
                Most conversations
              </option>

              <option value="sessions">
                Most sessions
              </option>

              <option value="tokens">
                Most tokens
              </option>

              <option value="cost">
                Highest estimated cost
              </option>

              <option value="lastActivity">
                Latest activity
              </option>

              <option value="name">
                Name A to Z
              </option>
            </select>

            {(search ||
              departmentFilter ||
              sort !== "conversations") && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2 py-2 text-xs font-medium text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-400"
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Employee table */}

        {view === "employees" ? (
          employeeDetailsAvailable ? (
            <EmployeeTable
              employees={displayedEmployees}
              expandedEmployeeId={
                expandedEmployeeId
              }
              onSelectEmployee={
                toggleEmployee
              }
              onCloseEmployee={() =>
                setExpandedEmployeeId(null)
              }
            />
          ) : (
            <EmptyState
              title="Employee details unavailable"
              description="Individual employee records have not been released for this analytics response."
            />
          )
        ) : /* Department cards */ departmentDetailsAvailable ? (
          displayedDepartments.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-3">
              {displayedDepartments.map(
                (department) => (
                  <DepartmentCard
                    key={department.department}
                    department={department}
                    employeeDetailsAvailable={
                      employeeDetailsAvailable
                    }
                    onViewEmployees={
                      viewDepartmentEmployees
                    }
                  />
                ),
              )}
            </div>
          ) : (
            <EmptyState
              title="No reportable departments"
              description="No matching department records are available under the current reporting filters and privacy policy."
            />
          )
        ) : (
          <EmptyState
            title="Department details unavailable"
            description="Department-level analytics have not been released for this response."
          />
        )}

        {/* Pagination */}

        <Pagination
          page={currentPage}
          pageCount={pageCount}
          total={total}
          label={
            view === "employees"
              ? "employees"
              : "departments"
          }
          onChange={(nextPage) => {
            setPage(nextPage);
            setExpandedEmployeeId(null);
          }}
        />
      </section>

      {/* Department reporting policy */}

      {departmentAnalytics.suppressed_departments > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />

          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Department reporting coverage
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {formatNumber(
                departmentAnalytics.suppressed_departments,
              )} departments are suppressed under the
              reporting policy. Department aggregates
              require at least{" "}
              {formatNumber(
                departmentAnalytics.minimum_group_size,
              )} eligible active employees. Suppressed
              totals are not reconstructed.
            </p>
          </div>
        </div>
      )}

      {/* Cost methodology */}

      <div className="flex items-start gap-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
        <Coins className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />

        <div>
          <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
            Token and Cost Methodology
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Selected tokens include available reported
            and estimated measurements. Modeled costs use
            the configured rate of{" "}
            ${String(
              costConfiguration.cost_per_token_usd,
            )} per selected token and a configured
            conversion rate of {"\u20B9"}{String(
              costConfiguration.usd_to_inr_rate,
            )} per USD, dated{" "}
            {formatDate(
              costConfiguration.exchange_rate_date,
            )}.
          </p>

          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Estimated costs are not Microsoft invoices
            or actual Copilot Credits consumption.
            A dash indicates unavailable data rather
            than zero usage or zero cost.
          </p>
        </div>
      </div>
    </div>
  );
}

export default CopilotStudioUsersDepartments;