import {
  GitHubKpiCard,
} from "./components/GitHubKpiCard";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChartColumn,
  CheckCircle2,
  Code2,
  Database,
  Lightbulb,
  LockKeyhole,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,

  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { z } from "zod";

import {
  apiClient,
} from "../../services/apiClient";

import {
  GH_ROUTE,
  useGitHubScope,
} from "../admin/AdminIntegration";

import GitHubCopilotFooter from
  "./components/GitHubCopilotFooter";

/* ============================================================
   SECTION 01 - Response Validation
   ============================================================ */

const countSchema = z
  .number()
  .int()
  .nonnegative()
  .nullable();

const numberSchema = z
  .number()
  .finite()
  .nonnegative()
  .nullable();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/);

const dailyUsageSchema = z.object({

  day: dateSchema,

  observed: z.boolean(),

  daily_active_users: countSchema,

  monthly_active_users: countSchema,

  monthly_active_chat_users:
    countSchema.optional(),

  monthly_active_agent_users:
    countSchema.optional(),

  monthly_active_cli_users:
    countSchema.optional(),

  code_generation_activity_count:
    countSchema,

  code_acceptance_activity_count:
    countSchema,

  loc_added_sum: countSchema,

  loc_deleted_sum: countSchema,

});

const featureAdoptionSchema = z.object({

  feature: z.string(),

  label: z.string(),

  active_users: countSchema,

  adoption_percentage: z
    .number()
    .min(0)
    .max(100)
    .nullable(),

});

const qualitySchema = z.object({

  reporting_days: z.literal(28),

  observed_days: z.number().int().min(0).max(28),

  missing_days: z.number().int().min(0).max(28),

  complete_reporting_period: z.boolean(),

  reporting_coverage_percentage:
    z.number().min(0).max(100),

  latest_observation_date: dateSchema,

  last_synchronized_at: z
    .string()
    .datetime({ offset: true }),

});

const dashboardSchema = z.discriminatedUnion(
  "data_available",
  [

    z.object({

      data_available: z.literal(false),

      platform: z.literal("GitHub Copilot"),

    }),

    z.object({

      data_available: z.literal(true),

      platform: z.literal("GitHub Copilot"),

      enterprise: z.string(),

      period_code: z.literal("D28"),

      report_start: dateSchema,

      report_end: dateSchema,

      kpis: z.object({

        assigned_seats: z.number().int().nonnegative(),

        monthly_active_users: countSchema,

        daily_active_users: countSchema,

        monthly_active_chat_users: countSchema,

        monthly_active_agent_users: countSchema,

        monthly_active_cli_users: countSchema,

        average_daily_active_users: numberSchema,

        peak_daily_active_users: countSchema,

      }),

      engagement: z.object({

        average_daily_active_users: numberSchema,

        peak_daily_active_users: countSchema,

        peak_activity_date: dateSchema.nullable(),

        minimum_daily_active_users: countSchema,

        days_with_activity: countSchema,

        days_without_activity: countSchema,

        available_days: z.number().int().nonnegative(),

      }),

      productivity: z.object({

        code_generation_activity_count:
          countSchema,

        code_acceptance_activity_count:
          countSchema,

        lines_added: countSchema,

        lines_deleted: countSchema,

        suggested_lines_to_add: countSchema,

        suggested_lines_to_delete: countSchema,

      }).nullable(),

      feature_adoption: z.array(
        featureAdoptionSchema,
      ),

      daily_trend: z.array(
        dailyUsageSchema,
      ).max(28),

      data_quality: qualitySchema,

      source_limitations: z
        .array(z.string())
        .optional(),

    }),

  ],
);

type DailyUsage = z.infer<
  typeof dailyUsageSchema
>;

type FeatureAdoptionItem = z.infer<
  typeof featureAdoptionSchema
>;

type DashboardData = Extract<
  z.infer<typeof dashboardSchema>,
  { data_available: true }
>;

/* ============================================================
   SECTION 02 - Formatting Helpers
   ============================================================ */

function formatNumber(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return value.toLocaleString(
    "en-IN",
    {
      maximumFractionDigits: 2,
    },
  );

}

function formatPercentage(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${formatNumber(value)}%`;

}

function formatDate(
  value: string | null | undefined,
): string {

  if (!value) {
    return "—";
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  );

}

function shortDate(
  value: string,
): string {

  return new Date(
    `${value}T00:00:00Z`,
  ).toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    },
  );

}

function formatTimestamp(
  value: string,
): string {

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    },
  );

}

function shiftDate(
  value: string,
  offset: number,
): string {

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  date.setUTCDate(
    date.getUTCDate() + offset,
  );

  return date.toISOString().slice(0, 10);

}

/* ============================================================
   SECTION 03 - Metric Calculation Helpers
   ============================================================ */

function percentage(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
): number | null {

  if (
    numerator === null ||
    numerator === undefined ||
    denominator === null ||
    denominator === undefined ||
    denominator <= 0
  ) {
    return null;
  }

  return (numerator / denominator) * 100;

}

function percentageChange(
  current: number | null,
  previous: number | null,
): number | null {

  if (
    current === null ||
    previous === null ||
    previous <= 0
  ) {
    return null;
  }

  return ((current - previous) / previous) * 100;

}

/* ============================================================
   SECTION 04 - Daily Reporting Normalization
   ============================================================ */

function createReportingTrend(
  data: DashboardData,
) {

  const observations = new Map(
    data.daily_trend.map(
      (item) => [item.day, item] as const,
    ),
  );

  return Array.from(
    { length: 28 },
    (_, index) => {

      const day = shiftDate(
        data.report_end,
        index - 27,
      );

      const observation = observations.get(day);

      const row: DailyUsage | undefined =
        observation?.observed
          ? observation
          : undefined;

      const daily =
        row?.daily_active_users ?? null;

      const monthly =
        row?.monthly_active_users ?? null;

      return {

        day,

        date: shortDate(day),

        observed: Boolean(row),

        daily,

        monthly,

        chat:
          row?.monthly_active_chat_users ?? null,

        agent:
          row?.monthly_active_agent_users ?? null,

        cli:
          row?.monthly_active_cli_users ?? null,

        generated:
          row?.code_generation_activity_count ?? null,

        accepted:
          row?.code_acceptance_activity_count ?? null,

        added:
          row?.loc_added_sum ?? null,

        deleted:
          row?.loc_deleted_sum ?? null,

        stickiness: percentage(
          daily,
          monthly,
        ),

      };

    },
  );

}

type TrendRow = ReturnType<
  typeof createReportingTrend
>[number];

/* ============================================================
   SECTION 05 - Week-over-Week Calculations
   ============================================================ */

type ComparisonMetric =
  | "daily"
  | "generated"
  | "accepted"
  | "added";

function weeklyMetric(
  rows: TrendRow[],
  metric: ComparisonMetric,
): number | null {

  if (rows.length !== 7) {
    return null;
  }

  let total = 0;

  for (const row of rows) {

    const value = row[metric];

    if (!row.observed || value === null) {
      return null;
    }

    total += value;

  }

  return metric === "daily"
    ? total / 7
    : total;

}

function createWeeklyComparison(
  trend: TrendRow[],
) {

  const currentWeek = trend.slice(-7);

  const previousWeek = trend.slice(-14, -7);

  const definitions: {

    label: string;

    key: ComparisonMetric;

  }[] = [

    {
      label: "Average Daily Developers",
      key: "daily",
    },

    {
      label: "Code Generation Activities",
      key: "generated",
    },

    {
      label: "Code Acceptance Activities",
      key: "accepted",
    },

    {
      label: "Lines Added",
      key: "added",
    },

  ];

  return definitions.map((item) => {

    const current = weeklyMetric(
      currentWeek,
      item.key,
    );

    const previous = weeklyMetric(
      previousWeek,
      item.key,
    );

    return {

      ...item,

      current,

      previous,

      change: percentageChange(
        current,
        previous,
      ),

    };

  });

}

type WeeklyComparison = ReturnType<
  typeof createWeeklyComparison
>;

/* ============================================================
   SECTION 06 - Shared Styling
   ============================================================ */

const panelClass = `
  min-w-0
  rounded-xl
  border border-slate-200
  bg-white
  shadow-sm
`;

const tooltipStyle = {

  borderRadius: "12px",

  border: "1px solid #e2e8f0",

  backgroundColor: "#ffffff",

  fontSize: "12px",

  boxShadow:
    "0 4px 16px rgba(15,23,42,0.08)",

};

const axisTick = {

  fontSize: 11,

  fill: "#64748b",

};

/* ============================================================
   SECTION 07 - KPI Card
   ============================================================ */

interface KpiCardProps {

  title: string;

  value: string;

  description: string;

  icon: LucideIcon;

  iconStyle: string;

}

function KpiCard({

  title,

  value,

  description,

  icon: Icon,

  iconStyle,

}: KpiCardProps) {

  return (

    <div
      className={`
        ${panelClass}
        p-5 transition-shadow
        duration-200 hover:shadow-md
      `}
    >

      <div className="flex items-center justify-between gap-3">

        <p className="text-xs font-medium text-slate-600">
          {title}
        </p>

        <div
          className={`
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg
            ${iconStyle}
          `}
        >

          <Icon
            size={18}
            aria-hidden="true"
          />

        </div>

      </div>

      <p
        className="
          mt-3 text-3xl
          font-bold tracking-tight
          tabular-nums text-slate-900
        "
      >
        {value}
      </p>

      <p className="mt-2 text-xs leading-5 text-slate-500">
        {description}
      </p>

    </div>

  );

}

/* ============================================================
   SECTION 08 - Chart Heading
   ============================================================ */

function ChartHeading({

  title,

  description,

}: {

  title: string;

  description: string;

}) {

  return (

    <div className="mb-5">

      <h2 className="text-base font-semibold text-slate-900">
        {title}
      </h2>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        {description}
      </p>

    </div>

  );

}

/* ============================================================
   SECTION 09 - Empty Chart
   ============================================================ */

function EmptyChart() {

  return (

    <div
      className="
        flex min-h-56 flex-col
        items-center justify-center
        gap-3 rounded-lg
        bg-slate-50
        text-slate-400
      "
    >

      <ChartColumn size={32} />

      <p className="text-sm">
        No reported activity data available.
      </p>

    </div>

  );

}

/* ============================================================
   SECTION 10 - Loading State
   ============================================================ */

function LoadingState() {

  return (

    <div
      className="space-y-5 p-4 sm:p-6"
      role="status"
      aria-label="Loading GitHub engagement analytics"
    >

      <div
        className="
          h-14 w-72 max-w-full
          animate-pulse rounded-xl
          bg-slate-200
        "
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {[1, 2, 3, 4].map((item) => (

          <div
            key={item}
            className="
              h-36 animate-pulse
              rounded-xl bg-slate-200
            "
          />

        ))}

      </div>

      <div className="grid gap-5 xl:grid-cols-2">

        {[1, 2].map((item) => (

          <div
            key={item}
            className="
              h-80 animate-pulse
              rounded-xl bg-slate-200
            "
          />

        ))}

      </div>

      <div
        className="
          h-56 animate-pulse
          rounded-xl bg-slate-200
        "
      />

    </div>

  );

}

/* ============================================================
   SECTION 11 - Feature Adoption
   ============================================================ */

const featureColors: Record<string, string> = {

  chat: "#0d9488",

  agent: "#2563eb",

  cli: "#7c3aed",

  copilot_app: "#ea580c",

  cloud_agent: "#0891b2",

  code_review: "#059669",

};

function FeatureAdoption({

  features,

}: {

  features: FeatureAdoptionItem[];

}) {

  const radius = 38;

  const circumference =
    2 * Math.PI * radius;

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title="Feature Adoption Breakdown"
        description="Monthly active developers and adoption percentage for each GitHub Copilot feature."
      />

      {features.length === 0 ? (

        <EmptyChart />

      ) : (

        <div
          className="
            grid grid-cols-1
            gap-4 sm:grid-cols-2
            lg:grid-cols-3
            2xl:grid-cols-6
          "
        >

          {features.map((feature) => {

            const color =
              featureColors[feature.feature] ??
              "#0d9488";

            const value =
              feature.adoption_percentage;

            const progress =
              value === null
                ? 0
                : Math.min(
                    100,
                    Math.max(0, value),
                  );

            const offset =
              circumference -
              (progress / 100) * circumference;

            return (

              <article
                key={feature.feature}
                className="
                  flex flex-col
                  items-center justify-center
                  rounded-xl border
                  border-slate-200
                  bg-white px-4 py-5
                  transition-all duration-200
                  hover:border-slate-300
                  hover:shadow-md
                "
              >

                <div
                  className="
                    mb-4 flex items-center
                    justify-center gap-2
                  "
                >

                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: color,
                    }}
                  />

                  <h3
                    className="
                      text-center text-xs
                      font-semibold text-slate-700
                    "
                  >
                    {feature.label}
                  </h3>

                </div>

                {/* Circular adoption indicator */}

                <div
                  className="
                    relative flex h-28 w-28
                    items-center justify-center
                  "
                  role="img"
                  aria-label={
                    `${feature.label}: ${
                      formatPercentage(value)
                    } adoption`
                  }
                >

                  <svg
                    viewBox="0 0 100 100"
                    className="
                      h-full w-full
                      -rotate-90
                    "
                    aria-hidden="true"
                  >

                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="#f1f5f9"
                      strokeWidth="9"
                    />

                    {value !== null && value > 0 && (

                      <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke={color}
                        strokeWidth="9"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        className="
                          transition-all
                          duration-700
                        "
                      />

                    )}

                  </svg>

                  <div
                    className="
                      absolute inset-0
                      flex flex-col
                      items-center justify-center
                    "
                  >

                    <span
                      className="
                        text-base font-bold
                        tracking-tight
                        tabular-nums
                        text-slate-900
                      "
                    >
                      {formatPercentage(value)}
                    </span>

                    <span
                      className="
                        mt-0.5 text-[10px]
                        text-slate-400
                      "
                    >
                      Adoption
                    </span>

                  </div>

                </div>

                <div className="mt-3 text-center">

                  <p
                    className="
                      text-xl font-bold
                      tabular-nums text-slate-900
                    "
                  >
                    {formatNumber(feature.active_users)}
                  </p>

                  <p
                    className="
                      mt-1 text-[11px]
                      text-slate-500
                    "
                  >
                    Active developers
                  </p>

                </div>

              </article>

            );

          })}

        </div>

      )}

      <div
        className="
          mt-5 flex items-start gap-2
          rounded-lg bg-slate-50
          px-4 py-3
        "
      >

        <AlertCircle
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p
          className="
            text-[11px] leading-5
            text-slate-500
          "
        >
          Adoption is calculated against monthly active
          developers. A developer may use multiple features,
          so percentages may overlap.
        </p>

      </div>

    </section>

  );

}

/* ============================================================
   SECTION 12 - Week-over-Week Comparison
   ============================================================ */

function WeeklyComparisonPanel({

  comparison,

  reportEnd,

}: {

  comparison: WeeklyComparison;

  reportEnd: string;

}) {

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title="Week-over-Week Comparison"
        description="Latest seven reporting days compared with the preceding seven days."
      />

      <div className="overflow-x-auto">

        <table className="w-full min-w-[620px] text-left">

          <thead>

            <tr
              className="
                border-b border-slate-200
                bg-slate-50 text-xs
                text-slate-500
              "
            >

              <th className="rounded-tl-lg px-4 py-3 font-medium">
                Metric
              </th>

              <th className="px-4 py-3 text-right font-medium">

                <p>Previous 7 days</p>

                <p className="mt-1 text-[10px] text-slate-400">

                  {shortDate(shiftDate(reportEnd, -13))}
                  {" – "}
                  {shortDate(shiftDate(reportEnd, -7))}

                </p>

              </th>

              <th className="px-4 py-3 text-right font-medium">

                <p>Latest 7 days</p>

                <p className="mt-1 text-[10px] text-slate-400">

                  {shortDate(shiftDate(reportEnd, -6))}
                  {" – "}
                  {shortDate(reportEnd)}

                </p>

              </th>

              <th
                className="
                  rounded-tr-lg px-4 py-3
                  text-right font-medium
                "
              >
                Change
              </th>

            </tr>

          </thead>

          <tbody>

            {comparison.map((item) => {

              const positive =
                item.change !== null &&
                item.change > 0;

              const negative =
                item.change !== null &&
                item.change < 0;

              const newActivity =
                item.previous === 0 &&
                item.current !== null &&
                item.current > 0;

              return (

                <tr
                  key={item.key}
                  className="
                    border-b border-slate-100
                    text-sm last:border-0
                    hover:bg-slate-50
                  "
                >

                  <td
                    className="
                      px-4 py-4 text-xs
                      font-medium text-slate-700
                    "
                  >
                    {item.label}
                  </td>

                  <td
                    className="
                      px-4 py-4 text-right
                      text-xs tabular-nums
                      text-slate-500
                    "
                  >
                    {formatNumber(item.previous)}
                  </td>

                  <td
                    className="
                      px-4 py-4 text-right
                      text-xs font-semibold
                      tabular-nums text-slate-900
                    "
                  >
                    {formatNumber(item.current)}
                  </td>

                  <td className="px-4 py-4 text-right">

                    <span
                      className={`
                        inline-flex items-center gap-1
                        rounded-full px-2.5 py-1
                        text-[11px] font-medium

                        ${
                          positive || newActivity
                            ? "bg-emerald-50 text-emerald-700"
                            : negative
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-600"
                        }
                      `}
                    >

                      {positive && (
                        <TrendingUp size={13} />
                      )}

                      {negative && (
                        <TrendingDown size={13} />
                      )}

                      {newActivity
                        ? "New activity"
                        : item.previous === 0 &&
                            item.current === 0
                          ? "No change"
                          : item.change === null
                            ? "—"
                            : `${positive ? "+" : ""}${formatPercentage(
                                item.change,
                              )}`}

                    </span>

                  </td>

                </tr>

              );

            })}

          </tbody>

        </table>

      </div>

      <p className="mt-4 text-[11px] leading-5 text-slate-500">
        Comparisons require seven complete observations per
        metric in each period. Percentage change is unavailable
        when the previous value is zero.
      </p>

    </section>

  );

}

/* ============================================================
   SECTION 13 - Developer Activity Heatmap
   ============================================================ */

function heatmapColor(
  value: number | null,
  maximum: number,
): string {

  if (value === null) {
    return "bg-slate-100 text-slate-400";
  }

  if (value === 0) {
    return "bg-slate-50 text-slate-600";
  }

  const intensity = maximum > 0
    ? value / maximum
    : 0;

  if (intensity <= 0.25) {
    return "bg-teal-100 text-teal-900";
  }

  if (intensity <= 0.5) {
    return "bg-teal-200 text-teal-900";
  }

  if (intensity <= 0.75) {
    return "bg-teal-500 text-white";
  }

  return "bg-teal-700 text-white";

}

function ActivityHeatmap({

  trend,

}: {

  trend: TrendRow[];

}) {

  const maximum = Math.max(
    0,
    ...trend.map((item) => item.daily ?? 0),
  );

  const firstDay = trend[0];

  const offset = firstDay
    ? (
        new Date(
          `${firstDay.day}T00:00:00Z`,
        ).getUTCDay() + 6
      ) % 7
    : 0;

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title="Developer Activity Heatmap"
        description="Daily active developers across the latest 28 reporting days."
      />

      <div className="grid grid-cols-7 gap-2">

        {[
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat",
          "Sun",
        ].map((day) => (

          <div
            key={day}
            className="
              pb-1 text-center
              text-[10px] font-medium
              text-slate-500
            "
          >
            {day}
          </div>

        ))}

        {Array.from(
          { length: offset },
          (_, index) => (

            <div
              key={`empty-${index}`}
              aria-hidden="true"
            />

          ),
        )}

        {trend.map((item) => (

          <div
            key={item.day}
            title={
              `${formatDate(item.day)} — ${
                item.daily === null
                  ? "Unavailable"
                  : `${item.daily} active developers`
              }`
            }
            aria-label={
              `${formatDate(item.day)}, ${
                item.daily === null
                  ? "Unavailable"
                  : `${item.daily} active developers`
              }`
            }
            className={`
              flex min-h-14 flex-col
              items-center justify-center
              rounded-lg border border-slate-100
              transition-transform
              hover:scale-105
              ${heatmapColor(item.daily, maximum)}
            `}
          >

            <span className="text-[10px] opacity-80">
              {item.day.slice(-2)}
            </span>

            <span className="mt-1 text-sm font-semibold">
              {formatNumber(item.daily)}
            </span>

          </div>

        ))}

      </div>

      <div
        className="
          mt-5 flex flex-wrap
          items-center justify-between
          gap-3 text-[11px] text-slate-500
        "
      >

        <span>
          Peak: {formatNumber(
            trend.some((item) => item.daily !== null)
              ? maximum
              : null,
          )} developers
        </span>

        <div className="flex items-center gap-1.5">

          <span>Less</span>

          {[
            "bg-slate-50",
            "bg-teal-100",
            "bg-teal-200",
            "bg-teal-500",
            "bg-teal-700",
          ].map((color) => (

            <span
              key={color}
              className={`
                h-3 w-3 rounded-sm
                border border-slate-100
                ${color}
              `}
            />

          ))}

          <span>More</span>

        </div>

      </div>

      <p className="mt-3 text-[11px] text-slate-500">
        A dash indicates unavailable activity.
        Zero represents a reported day without active developers.
      </p>

    </section>

  );

}

/* ============================================================
   SECTION 14 - Developer Stickiness
   ============================================================ */

function StickinessPanel({

  trend,

  latestDate,

}: {

  trend: TrendRow[];

  latestDate: string;

}) {

  const latest = trend.find(
    (item) => item.day === latestDate,
  );

  const available = trend.filter(
    (item) => item.stickiness !== null,
  );

  const average = available.length > 0
    ? available.reduce(
        (sum, item) =>
          sum + (item.stickiness ?? 0),
        0,
      ) / available.length
    : null;

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title="Developer Stickiness"
        description="Daily active developers as a share of monthly active developers."
      />

      <div className="mb-5 grid grid-cols-2 gap-3">

        <div className="rounded-xl bg-violet-50 p-4">

          <p className="text-xs font-medium text-violet-700">
            Latest DAU / MAU
          </p>

          <p className="mt-2 text-2xl font-bold text-violet-900">
            {formatPercentage(latest?.stickiness)}
          </p>

          <p className="mt-1 text-[11px] text-violet-600">
            {formatDate(latestDate)}
          </p>

        </div>

        <div className="rounded-xl bg-blue-50 p-4">

          <p className="text-xs font-medium text-blue-700">
            Average Stickiness
          </p>

          <p className="mt-2 text-2xl font-bold text-blue-900">
            {formatPercentage(average)}
          </p>

          <p className="mt-1 text-[11px] text-blue-600">
            {available.length} valid days
          </p>

        </div>

      </div>

      {available.length > 0 ? (

        <ResponsiveContainer width="100%" height={200}>

          <AreaChart
            data={trend}
            margin={{
              top: 10,
              right: 10,
              left: -10,
              bottom: 0,
            }}
          >

            <defs>

              <linearGradient
                id="githubStickinessGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >

                <stop
                  offset="0%"
                  stopColor="#7c3aed"
                  stopOpacity={0.25}
                />

                <stop
                  offset="100%"
                  stopColor="#7c3aed"
                  stopOpacity={0.02}
                />

              </linearGradient>

            </defs>

            <CartesianGrid
              vertical={false}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
            />

            <XAxis
              dataKey="date"
              tick={axisTick}
              minTickGap={25}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              tick={axisTick}
              tickFormatter={(value: number) =>
                `${value}%`
              }
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value) =>
                formatPercentage(Number(value))
              }
            />

            <Area
              type="linear"
              dataKey="stickiness"
              name="DAU / MAU"
              stroke="#7c3aed"
              strokeWidth={2.5}
              fill="url(#githubStickinessGradient)"
              connectNulls={false}
              dot={{ r: 2 }}
              activeDot={{ r: 5 }}
            />

          </AreaChart>

        </ResponsiveContainer>

      ) : (

        <EmptyChart />

      )}

      <p className="mt-4 text-[11px] leading-5 text-slate-500">
        Calculated as DAU divided by MAU for the same
        observation date. Days without a valid monthly
        denominator are excluded.
      </p>

    </section>

  );

}

/* ============================================================
   SECTION 15 - Feature Adoption Trends
   ============================================================ */

function FeatureTrend({

  trend,

}: {

  trend: TrendRow[];

}) {

  const hasData = trend.some(
    (item) =>
      item.chat !== null ||
      item.agent !== null ||
      item.cli !== null,
  );

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title="Feature Adoption Trends"
        description="Reported monthly active developers using Chat, Agent Mode and CLI on each observation date."
      />

      {hasData ? (

        <ResponsiveContainer width="100%" height={300}>

          <LineChart
            data={trend}
            margin={{
              top: 10,
              right: 15,
              left: -15,
              bottom: 5,
            }}
          >

            <CartesianGrid
              vertical={false}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
            />

            <XAxis
              dataKey="date"
              tick={axisTick}
              minTickGap={25}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              tick={axisTick}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip contentStyle={tooltipStyle} />

            <Legend
              wrapperStyle={{
                fontSize: "12px",
              }}
            />

            <Line
              type="linear"
              dataKey="chat"
              name="Copilot Chat"
              stroke="#0d9488"
              strokeWidth={2.5}
              dot={{ r: 2 }}
              connectNulls={false}
            />

            <Line
              type="linear"
              dataKey="agent"
              name="Agent Mode"
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={{ r: 2 }}
              connectNulls={false}
            />

            <Line
              type="linear"
              dataKey="cli"
              name="Copilot CLI"
              stroke="#7c3aed"
              strokeWidth={2.5}
              dot={{ r: 2 }}
              connectNulls={false}
            />

          </LineChart>

        </ResponsiveContainer>

      ) : (

        <EmptyChart />

      )}

      <p className="mt-3 text-[11px] leading-5 text-slate-500">
        Each point represents a monthly active-user count
        reported on that date. These values should not be
        summed across days.
      </p>

    </section>

  );

}

/* ============================================================
   SECTION 16 - Automatic Engagement Insights
   ============================================================ */

interface Insight {

  title: string;

  description: string;

  icon: LucideIcon;

  style: string;

}

function createInsights(
  data: DashboardData,
  comparison: WeeklyComparison,
): Insight[] {

  const insights: Insight[] = [];

  const activity = comparison.find(
    (item) => item.key === "daily",
  );

  if (
    activity &&
    activity.change !== null
  ) {

    const change = activity.change;

    insights.push({

      title:
        change > 0
          ? "Developer activity increased"
          : change < 0
            ? "Developer activity decreased"
            : "Developer activity remained stable",

      description:
        `Average daily active developers changed from ${
          formatNumber(activity.previous)
        } to ${
          formatNumber(activity.current)
        }, a ${
          formatPercentage(Math.abs(change))
        } ${
          change > 0
            ? "increase"
            : change < 0
              ? "decrease"
              : "change"
        } compared with the preceding seven days.`,

      icon:
        change > 0
          ? TrendingUp
          : change < 0
            ? TrendingDown
            : Activity,

      style:
        change < 0
          ? "bg-amber-50 text-amber-700"
          : "bg-emerald-50 text-emerald-700",

    });

  } else if (
    activity?.previous === 0 &&
    activity.current !== null &&
    activity.current > 0
  ) {

    insights.push({

      title: "Developer activity resumed",

      description:
        `The latest week averaged ${
          formatNumber(activity.current)
        } active developers per day after a week with no reported activity.`,

      icon: TrendingUp,

      style: "bg-emerald-50 text-emerald-700",

    });

  }

  const engagement = data.engagement;

  if (
    engagement.peak_daily_active_users !== null &&
    engagement.peak_daily_active_users > 0 &&
    engagement.peak_activity_date
  ) {

    insights.push({

      title: "Peak developer activity",

      description:
        `${
          formatNumber(
            engagement.peak_daily_active_users,
          )
        } developers used GitHub Copilot on ${
          formatDate(
            engagement.peak_activity_date,
          )
        }, the highest reported daily activity in this period.`,

      icon: Zap,

      style: "bg-violet-50 text-violet-700",

    });

  }

  const topFeature = [...data.feature_adoption]
    .filter(
      (item) =>
        item.active_users !== null &&
        item.active_users > 0,
    )
    .sort(
      (first, second) =>
        (second.active_users ?? 0) -
        (first.active_users ?? 0),
    )[0];

  if (topFeature) {

    insights.push({

      title: "Leading Copilot feature",

      description:
        `${topFeature.label} recorded ${
          formatNumber(topFeature.active_users)
        } monthly active developers${
          topFeature.adoption_percentage !== null
            ? `, representing ${
                formatPercentage(
                  topFeature.adoption_percentage,
                )
              } of monthly active users`
            : ""
        }.`,

      icon: Activity,

      style: "bg-blue-50 text-blue-700",

    });

  }

  if (
    engagement.days_with_activity !== null &&
    engagement.days_without_activity !== null
  ) {

    const total =
      engagement.days_with_activity +
      engagement.days_without_activity;

    if (total > 0) {

      insights.push({

        title: "Activity consistency",

        description:
          `Copilot activity was reported on ${
            engagement.days_with_activity
          } of ${total} days with known activity, covering ${
            formatPercentage(
              percentage(
                engagement.days_with_activity,
                total,
              ),
            )
          } of those days.`,

        icon: CalendarDays,

        style: "bg-teal-50 text-teal-700",

      });

    }

  }

  if (
    data.data_quality.missing_days > 0
  ) {

    insights.push({

      title: "Incomplete reporting coverage",

      description:
        `${
          data.data_quality.missing_days
        } reporting days are unavailable. Weekly comparisons may be incomplete.`,

      icon: AlertCircle,

      style: "bg-amber-50 text-amber-700",

    });

  }

  return insights;

}

function EngagementInsights({

  insights,

}: {

  insights: Insight[];

}) {

  return (

    <section className={`${panelClass} p-5`}>

      <div className="mb-5 flex items-center gap-3">

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-amber-50
            text-amber-600
          "
        >
          <Lightbulb size={20} />
        </div>

        <div>

          <h2 className="text-base font-semibold text-slate-900">
            Engagement Insights
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Automatically calculated from synchronized metrics.
          </p>

        </div>

      </div>

      {insights.length === 0 ? (

        <p className="text-sm text-slate-500">
          Insufficient observations to generate insights.
        </p>

      ) : (

        <div className="grid gap-4 lg:grid-cols-2">

          {insights.map((item) => {

            const Icon = item.icon;

            return (

              <div
                key={item.title}
                className="
                  flex items-start gap-3
                  rounded-xl border border-slate-100
                  bg-slate-50/60 p-4
                "
              >

                <div
                  className={`
                    flex h-9 w-9 shrink-0
                    items-center justify-center
                    rounded-lg
                    ${item.style}
                  `}
                >
                  <Icon size={18} />
                </div>

                <div>

                  <h3 className="text-sm font-semibold text-slate-800">
                    {item.title}
                  </h3>

                  <p
                    className="
                      mt-1 text-xs
                      leading-5 text-slate-500
                    "
                  >
                    {item.description}
                  </p>

                </div>

              </div>

            );

          })}

        </div>

      )}

    </section>

  );

}

/* ============================================================
   SECTION 17 - Reusable Coding Activity Chart
   ============================================================ */

interface CodingChartProps {

  title: string;

  description: string;

  trend: TrendRow[];

  firstKey: "generated" | "added";

  secondKey: "accepted" | "deleted";

  firstLabel: string;

  secondLabel: string;

  firstColor: string;

  secondColor: string;

}

function CodingChart({

  title,

  description,

  trend,

  firstKey,

  secondKey,

  firstLabel,

  secondLabel,

  firstColor,

  secondColor,

}: CodingChartProps) {

  const hasData = trend.some(
    (item) =>
      item[firstKey] !== null ||
      item[secondKey] !== null,
  );

  return (

    <section className={`${panelClass} p-5`}>

      <ChartHeading
        title={title}
        description={description}
      />

      {hasData ? (

        <ResponsiveContainer width="100%" height={280}>

          <BarChart data={trend}>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />

            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              minTickGap={30}
              tick={axisTick}
            />

            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={axisTick}
            />

            <Tooltip contentStyle={tooltipStyle} />

            <Legend
              wrapperStyle={{ fontSize: "12px" }}
            />

            <Bar
              dataKey={firstKey}
              name={firstLabel}
              fill={firstColor}
              radius={[3, 3, 0, 0]}
            />

            <Bar
              dataKey={secondKey}
              name={secondLabel}
              fill={secondColor}
              radius={[3, 3, 0, 0]}
            />

          </BarChart>

        </ResponsiveContainer>

      ) : (

        <EmptyChart />

      )}

    </section>

  );

}

/* ============================================================
   SECTION 18 - Main Dashboard and API Integration
   ============================================================ */

export default function GitHubAdoptionEngagement() {

  const githubScope = useGitHubScope();

  

  const dashboardQuery = useQuery({

    queryKey: [
      "analytics",
      githubScope ?? "disabled",
      "github-copilot",
      "adoption-engagement",
      "D28",
    ],

    queryFn: async ({ signal }) => {

      if (!githubScope) {

        throw new Error(
          "Administrator verification required.",
        );

      }

      const response = await apiClient.get(
        GH_ROUTE,
        { signal },
      );

      return dashboardSchema.parse(
        response.data,
      );

    },

    enabled: Boolean(githubScope),

    staleTime: 60_000,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    placeholderData: undefined,

  });

  /* ==========================================================
     SECTION 19 - Authorization
     ========================================================== */

  if (!githubScope) {

    return (

      <div className="p-6">

        <div className={`${panelClass} p-10 text-center`}>

          <LockKeyhole
            size={36}
            className="mx-auto text-slate-400"
          />

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Administrator access required
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Switch to Admin Preview to view GitHub Copilot
            engagement analytics.
          </p>

        </div>

      </div>

    );

  }

  /* ==========================================================
     SECTION 20 - Loading and Error States
     ========================================================== */

  if (dashboardQuery.isPending) {
    return <LoadingState />;
  }

  if (dashboardQuery.isError) {

    return (

      <div className="p-6">

        <div
          role="alert"
          className="
            rounded-xl border border-red-200
            bg-red-50 p-10 text-center
          "
        >

          <AlertCircle
            size={36}
            className="mx-auto text-red-500"
          />

          <h2 className="mt-4 font-semibold text-red-900">
            Unable to load engagement analytics
          </h2>

          <p className="mt-2 text-sm text-red-700">
            Check your administrator session and backend connection.
          </p>

          <button
            type="button"
            onClick={() => void dashboardQuery.refetch()}
            disabled={dashboardQuery.isFetching}
            className="
              mt-5 rounded-lg border border-red-200
              bg-white px-4 py-2 text-sm
              font-medium text-red-700
              hover:bg-red-100
              disabled:opacity-50
            "
          >
            Try again
          </button>

        </div>

      </div>

    );

  }

  const data = dashboardQuery.data;

  if (!data.data_available) {

    return (

      <div className="p-6">

        <div className={`${panelClass} p-10 text-center`}>

          <Database
            size={36}
            className="mx-auto text-slate-400"
          />

          <h2 className="mt-4 font-semibold text-slate-900">
            No engagement data available
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            GitHub Copilot usage data has not been synchronized
            for this reporting period.
          </p>

          <button
            type="button"
            onClick={() => void dashboardQuery.refetch()}
            className="
              mt-5 rounded-lg border border-slate-200
              px-4 py-2 text-sm text-slate-700
              hover:bg-slate-50
            "
          >
            Refresh
          </button>

        </div>

      </div>

    );

  }

  /* ==========================================================
     SECTION 21 - Dashboard Calculations
     ========================================================== */

  const kpis = data.kpis;

  const engagement = data.engagement;

  const productivity = data.productivity;

  const quality = data.data_quality;

  const trend = createReportingTrend(data);

  const comparison = createWeeklyComparison(
    trend,
  );

  const insights = createInsights(
    data,
    comparison,
  );



  const knownActivityDays =

    engagement.days_with_activity !== null &&
    engagement.days_without_activity !== null

      ? engagement.days_with_activity +
        engagement.days_without_activity

      : null;

  const activeDayPercentage = percentage(
    engagement.days_with_activity,
    knownActivityDays,
  );

  const reportingLimitations = Array.from(

    new Set([

      "Weekly comparisons require complete seven-day observations for each metric.",

      "Developer stickiness is calculated using daily and monthly active users from the same reporting date.",

      "Missing observations are excluded from activity calculations.",

      "Feature adoption categories may overlap.",

      "Engagement insights are calculated automatically from reported metrics.",

      "Refreshing retrieves the latest synchronized database snapshot.",

      ...(data.source_limitations ?? []),

    ]),

  );

  /* ==========================================================
     SECTION 22 - Dashboard Header
     ========================================================== */

  return (

    <main className="min-w-0 space-y-5 p-4 sm:p-6 xl:p-7">

      <header
        className="
          flex flex-col gap-4
          lg:flex-row lg:items-center
          lg:justify-between
        "
      >

        <div className="flex items-center gap-3">

          <div
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-violet-100
              text-violet-700
            "
          >

            <Activity size={24} />

          </div>

          <div>

            <p
              className="
                mb-1 text-[10px]
                font-semibold uppercase
                tracking-wider text-slate-500
              "
            >
              GitHub Copilot
            </p>

            <h1
              className="
                text-xl font-bold tracking-tight
                text-slate-900 sm:text-2xl
              "
            >
              Adoption &amp; Engagement
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              Developer activity, feature adoption and coding trends.
            </p>

          </div>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <div
            className="
              flex items-center gap-2
              rounded-lg border border-slate-200
              bg-white px-3 py-2.5
              text-xs font-medium text-slate-600
            "
          >

            <CalendarDays size={15} />

            Latest 28 days

          </div>

          <button
            type="button"
            disabled={dashboardQuery.isFetching}
            onClick={() => void dashboardQuery.refetch()}
            className="
              flex items-center gap-2
              rounded-lg border border-slate-200
              bg-white px-4 py-2.5
              text-xs font-medium
              text-slate-700
              hover:bg-slate-50
              disabled:opacity-50
            "
          >

            <RefreshCw
              size={15}
              className={
                dashboardQuery.isFetching
                  ? "animate-spin"
                  : ""
              }
            />

            {dashboardQuery.isFetching
              ? "Refreshing..."
              : "Refresh Analytics"}

          </button>

        </div>

      </header>

      {/* Reporting Metadata */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          text-xs text-slate-500
        "
      >

        <div className="flex flex-wrap items-center gap-3">

          <span className="flex items-center gap-2">

            <span className="h-2 w-2 rounded-full bg-emerald-500" />

            {data.enterprise}

          </span>

          <span>
            {formatDate(data.report_start)}
            {" – "}
            {formatDate(data.report_end)}
          </span>

        </div>

        <span>
          Last sync: {formatTimestamp(
            quality.last_synchronized_at,
          )} IST
        </span>

      </div>

      {!quality.complete_reporting_period && (

        <div
          role="status"
          className="
            flex items-start gap-3
            rounded-xl border border-amber-200
            bg-amber-50 p-4
            text-xs leading-5 text-amber-800
          "
        >

          <AlertCircle size={17} className="shrink-0" />

          <p>
            Data is available for {quality.observed_days} of{" "}
            {quality.reporting_days} reporting days.
            Missing observations are excluded from activity
            calculations.
          </p>

        </div>

      )}

      {/* ======================================================
          SECTION 23 - Primary KPI Cards
          ====================================================== */}

      <section
        aria-label="Developer adoption metrics"
        className="
          grid grid-cols-1 gap-3
          sm:grid-cols-2 lg:grid-cols-4
        "
      >
        <GitHubKpiCard
          label="Monthly Active Developers"
          value={formatNumber(
            kpis.monthly_active_users,
          )}
          description="Latest monthly activity"
          icon={Users}
          tone="blue"
        />

        <GitHubKpiCard
          label="Daily Active Developers"
          value={formatNumber(
            kpis.daily_active_users,
          )}
          description={`As of ${formatDate(
            quality.latest_observation_date,
          )}`}
          icon={Activity}
          tone="teal"
        />

        <GitHubKpiCard
          label="Average Daily Activity"
          value={formatNumber(
            engagement.average_daily_active_users,
          )}
          description="Developers per reported day"
          icon={TrendingUp}
          tone="purple"
        />

        <GitHubKpiCard
          label="Peak Daily Activity"
          value={formatNumber(
            engagement.peak_daily_active_users,
          )}
          description={formatDate(
            engagement.peak_activity_date,
          )}
          icon={Zap}
          tone="amber"
        />
      </section>

      {/* ======================================================
          SECTION 24 - Coding Activity Charts
          ====================================================== */}

      <div className="grid min-w-0 gap-5 xl:grid-cols-2">

        <CodingChart
          title="Code Generation vs Acceptance"
          description="Daily GitHub Copilot generation and acceptance activity counts."
          trend={trend}
          firstKey="generated"
          secondKey="accepted"
          firstLabel="Generation"
          secondLabel="Acceptance"
          firstColor="#3b82f6"
          secondColor="#0d9488"
        />

        <CodingChart
          title="Lines of Code Activity"
          description="Reported daily additions and deletions."
          trend={trend}
          firstKey="added"
          secondKey="deleted"
          firstLabel="Lines added"
          secondLabel="Lines deleted"
          firstColor="#10b981"
          secondColor="#f59e0b"
        />

      </div>

      

      {/* ======================================================
          SECTION 26 - Feature Adoption Breakdown
          ====================================================== */}

      <FeatureAdoption
        features={data.feature_adoption}
      />

      {/* ======================================================
          SECTION 27 - Heatmap and Developer Stickiness
          ====================================================== */}

      <div className="grid min-w-0 gap-5 xl:grid-cols-2">

        <ActivityHeatmap trend={trend} />

        <StickinessPanel
          trend={trend}
          latestDate={quality.latest_observation_date}
        />

      </div>

      {/* ======================================================
          SECTION 28 - Feature Adoption Trends
          ====================================================== */}

      <FeatureTrend trend={trend} />

      {/* ======================================================
          SECTION 29 - Engagement Summary
          ====================================================== */}

      <section className={`${panelClass} p-5`}>

        <ChartHeading
          title="Engagement Summary"
          description="Frequency of enterprise-wide Copilot activity during the reporting period."
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <div className="rounded-xl bg-emerald-50 p-4">

            <p className="text-xs font-medium text-emerald-700">
              Days With Activity
            </p>

            <p className="mt-2 text-2xl font-bold text-emerald-900">
              {formatNumber(engagement.days_with_activity)}
            </p>

          </div>

          <div className="rounded-xl bg-amber-50 p-4">

            <p className="text-xs font-medium text-amber-700">
              Days Without Activity
            </p>

            <p className="mt-2 text-2xl font-bold text-amber-900">
              {formatNumber(engagement.days_without_activity)}
            </p>

          </div>

          <div className="rounded-xl bg-blue-50 p-4">

            <p className="text-xs font-medium text-blue-700">
              Active Day Percentage
            </p>

            <p className="mt-2 text-2xl font-bold text-blue-900">
              {formatPercentage(activeDayPercentage)}
            </p>

          </div>

          <div className="rounded-xl bg-violet-50 p-4">

            <p className="text-xs font-medium text-violet-700">
              Reporting Coverage
            </p>

            <p className="mt-2 text-2xl font-bold text-violet-900">
              {formatPercentage(
                quality.reporting_coverage_percentage,
              )}
            </p>

          </div>

        </div>

      </section>

      {/* ======================================================
          SECTION 30 - Coding Activity KPIs
          ====================================================== */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <KpiCard
          title="Code Generation Activities"
          value={formatNumber(
            productivity?.code_generation_activity_count,
          )}
          description="Reported generation events"
          icon={Code2}
          iconStyle="bg-blue-50 text-blue-600"
        />

        <KpiCard
          title="Code Acceptance Activities"
          value={formatNumber(
            productivity?.code_acceptance_activity_count,
          )}
          description="Reported acceptance events"
          icon={CheckCircle2}
          iconStyle="bg-emerald-50 text-emerald-600"
        />

        <KpiCard
          title="Lines Added"
          value={formatNumber(
            productivity?.lines_added,
          )}
          description="Reported lines of code added"
          icon={ArrowUpRight}
          iconStyle="bg-teal-50 text-teal-600"
        />

        <KpiCard
          title="Lines Deleted"
          value={formatNumber(
            productivity?.lines_deleted,
          )}
          description="Reported lines of code deleted"
          icon={ArrowDownLeft}
          iconStyle="bg-orange-50 text-orange-600"
        />

      </section>

      {/* ======================================================
          SECTION 31 - Week-over-Week Comparison
          ====================================================== */}

      <WeeklyComparisonPanel
        comparison={comparison}
        reportEnd={data.report_end}
      />

      {/* ======================================================
          SECTION 32 - Automatic Engagement Insights
          ====================================================== */}

      <EngagementInsights insights={insights} />

      {/* ======================================================
          SECTION 33 - Shared GitHub Copilot Footer
          ====================================================== */}

      <GitHubCopilotFooter
        quality={quality}
        reportStart={data.report_start}
        reportEnd={data.report_end}
        source="GitHub Copilot Enterprise Metrics"
        description={
          "Developer adoption, engagement, weekly comparisons, " +
          "feature utilization, developer stickiness and coding activity."
        }
        limitations={reportingLimitations}
      />

    </main>

  );

}