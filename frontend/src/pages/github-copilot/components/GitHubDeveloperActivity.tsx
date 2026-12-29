import { useState } from "react";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartColumn,
  AlertCircle,
} from "lucide-react";

/* ============================================================
   01 - Developer Activity Types
   ============================================================ */

export interface GitHubActivityObservation {

  readonly day: string;

  readonly observed: boolean;

  readonly daily_active_users: number | null;

  readonly monthly_active_users: number | null;

}

interface GitHubDeveloperActivityProps {

  readonly observations:
    readonly GitHubActivityObservation[];

  readonly reportEnd: string;

}

interface TrendRow {

  day: string;

  date: string;

  daily: number | null;

  monthly: number | null;

}

/* ============================================================
   02 - Formatting Helpers
   ============================================================ */

function formatNumber(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "?";
  }

  return new Intl.NumberFormat(
    "en-IN",
    {
      maximumFractionDigits: 2,
    },
  ).format(value);

}

function formatDate(
  value: string,
): string {

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "?";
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
   03 - Chart Styling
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
   04 - Chart Heading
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
   05 - Empty Chart State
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
        No developer activity data available.
      </p>

    </div>

  );

}

/* ============================================================
   06 - Developer Activity Analysis
   ============================================================ */

function DeveloperActivityAnalysis({

  trend,

  activityView,

  onViewChange,

}: {

  trend: TrendRow[];

  activityView: "daily" | "monthly";

  onViewChange: (
    view: "daily" | "monthly",
  ) => void;

}) {

  const chartData = trend.map(
    (item, index) => {

      const window = trend.slice(
        Math.max(0, index - 6),
        index + 1,
      );

      const values = window
        .map((row) => row[activityView])
        .filter(
          (value): value is number =>
            value !== null,
        );

      const movingAverage =
        window.length === 7 &&
        values.length === 7

          ? Number(
              (
                values.reduce(
                  (sum, value) =>
                    sum + value,
                  0,
                ) / 7
              ).toFixed(2),
            )

          : null;

      return {

        ...item,

        activity: item[activityView],

        movingAverage,

      };

    },
  );

  const available = chartData.filter(
    (item) => item.activity !== null,
  );

  const values = chartData
    .map((item) => item.activity)
    .filter(
      (value): value is number =>
        value !== null,
    );

  const average = values.length > 0

    ? values.reduce(
        (sum, value) =>
          sum + value,
        0,
      ) / values.length

    : null;

  const peak = values.length > 0
    ? Math.max(...values)
    : null;

  const minimum = values.length > 0
    ? Math.min(...values)
    : null;

  const latest = available[
    available.length - 1
  ];

  const peakDay = available.find(
    (item) => item.activity === peak,
  );

  const minimumDay = available.find(
    (item) => item.activity === minimum,
  );

  const summary = [

    {

      label: "Latest Activity",

      value: latest?.activity ?? null,

      description: latest
        ? formatDate(latest.day)
        : "Unavailable",

      color: "text-blue-700",

      background: "bg-blue-50",

    },

    {

      label: "Average Activity",

      value: average,

      description:
        `${values.length} reported days`,

      color: "text-teal-700",

      background: "bg-teal-50",

    },

    {

      label: "Peak Activity",

      value: peak,

      description: peakDay
        ? formatDate(peakDay.day)
        : "Unavailable",

      color: "text-violet-700",

      background: "bg-violet-50",

    },

    {

      label: "Lowest Activity",

      value: minimum,

      description: minimumDay
        ? formatDate(minimumDay.day)
        : "Unavailable",

      color: "text-amber-700",

      background: "bg-amber-50",

    },

  ];

  return (

    <section className={`${panelClass} p-5`}>

      {/* Chart header */}

      <div
        className="
          flex flex-wrap items-start
          justify-between gap-4
        "
      >

        <ChartHeading
          title="Developer Activity Analysis"
          description={
            activityView === "daily"
              ? "Daily active developers compared with the seven-day rolling average."
              : "Monthly active developer counts reported each day, compared with their seven-day rolling average."
          }
        />

        <div
          className="
            flex items-center rounded-lg
            border border-slate-200
            bg-slate-50 p-1
          "
        >

          {(["daily", "monthly"] as const).map(
            (view) => (

              <button
                key={view}
                type="button"
                aria-pressed={activityView === view}
                onClick={() => onViewChange(view)}
                className={`
                  rounded-md px-4 py-2
                  text-xs font-medium
                  transition-all duration-200

                  ${
                    activityView === view
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }
                `}
              >
                {view === "daily"
                  ? "Daily"
                  : "Monthly"}
              </button>

            ),
          )}

        </div>

      </div>

      {/* Activity summary */}

      <div
        className="
          mb-6 grid grid-cols-2
          gap-3 lg:grid-cols-4
        "
      >

        {summary.map((item) => (

          <div
            key={item.label}
            className={`
              rounded-xl p-4
              ${item.background}
            `}
          >

            <p
              className={`
                text-xs font-medium
                ${item.color}
              `}
            >
              {item.label}
            </p>

            <p
              className="
                mt-2 text-2xl
                font-bold tracking-tight
                tabular-nums text-slate-900
              "
            >
              {formatNumber(item.value)}
            </p>

            <p
              className="
                mt-1 text-[11px]
                text-slate-500
              "
            >
              {item.description}
            </p>

          </div>

        ))}

      </div>

      {/* Combination chart */}

      {values.length > 0 ? (

        <ResponsiveContainer
          width="100%"
          height={340}
        >

          <ComposedChart
            data={chartData}
            margin={{
              top: 15,
              right: 20,
              left: -10,
              bottom: 10,
            }}
          >

            <defs>

              <linearGradient
                id="githubDeveloperActivityBars"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >

                <stop
                  offset="0%"
                  stopColor="#3b82f6"
                  stopOpacity={1}
                />

                <stop
                  offset="100%"
                  stopColor="#93c5fd"
                  stopOpacity={0.95}
                />

              </linearGradient>

            </defs>

            <CartesianGrid
              vertical={false}
              stroke="#e2e8f0"
              strokeDasharray="3 4"
            />

            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={axisTick}
              minTickGap={24}
              tickMargin={10}
            />

            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={axisTick}
            />

            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{
                fill: "#f8fafc",
              }}
            />

            <Legend
              wrapperStyle={{
                fontSize: "12px",
                paddingTop: "16px",
              }}
            />

            <Bar
              dataKey="activity"
              name={
                activityView === "daily"
                  ? "Daily active developers"
                  : "Monthly active developers"
              }
              fill="url(#githubDeveloperActivityBars)"
              radius={[5, 5, 0, 0]}
              maxBarSize={30}
              isAnimationActive={false}
            />

            <Line
              type="linear"
              dataKey="movingAverage"
              name="7-day rolling average"
              stroke="#f59e0b"
              strokeWidth={3}
              dot={{
                r: 3,
                strokeWidth: 2,
                fill: "#ffffff",
              }}
              activeDot={{ r: 6 }}
              connectNulls={false}
              isAnimationActive={false}
            />

          </ComposedChart>

        </ResponsiveContainer>

      ) : (

        <EmptyChart />

      )}

      {/* Chart methodology */}

      <div
        className="
          mt-4 flex items-start gap-2
          border-t border-slate-100
          pt-4
        "
      >

        <AlertCircle
          size={15}
          className="
            mt-0.5 shrink-0
            text-slate-400
          "
        />

        <p
          className="
            text-[11px] leading-5
            text-slate-500
          "
        >
          The rolling average uses seven consecutive
          reporting days with available observations.
          Missing data creates gaps in the trend.
          Monthly values represent the reported monthly
          active population on each observation date.
        </p>

      </div>

    </section>

  );

}


/* ============================================================
   07 - Public Chart Component
   ============================================================ */

export default function GitHubDeveloperActivity({

  observations,

  reportEnd,

}: GitHubDeveloperActivityProps) {

  const [activityView, setActivityView] =
    useState<"daily" | "monthly">("daily");

  const records = new Map(

    observations.map(
      (item) => [item.day, item] as const,
    ),

  );

  const trend: TrendRow[] = Array.from(

    { length: 28 },

    (_, index) => {

      const day = shiftDate(
        reportEnd,
        index - 27,
      );

      const record = records.get(day);

      return {

        day,

        date: shortDate(day),

        daily: record?.observed
          ? record.daily_active_users
          : null,

        monthly: record?.observed
          ? record.monthly_active_users
          : null,

      };

    },

  );

  return (

    <DeveloperActivityAnalysis
      trend={trend}
      activityView={activityView}
      onViewChange={setActivityView}
    />

  );

}
