
import { useId } from "react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* =========================================
   AI Usage Pulse - Usage Trend Data Models
   ========================================= */

export interface UsageTrendPoint {
  month: string;
  users: number;
}

export interface HistoricalUsageTrendPoint {
  readonly date: string;
  readonly users: number | null;
}

/* =========================================
   Chart Component Contracts

   Preserve compatibility with existing
   illustrative chart consumers.

   Historical mode accepts only validated
   organization-level observations.
   ========================================= */

interface LegacyUsageTrendChartProps {
  mode?: "legacy";

  data: UsageTrendPoint[];

  year: number;

  isIllustrative?: boolean;
}

interface HistoricalUsageTrendChartProps {
  mode: "historical";

  data: readonly HistoricalUsageTrendPoint[];

  reportRefreshDate: string | null;

  periodStart: string | null;
  periodEnd: string | null;

  unavailableReason: string | null;
}

type UsageTrendChartProps =
  | LegacyUsageTrendChartProps
  | HistoricalUsageTrendChartProps;

/* =========================================
   Internal Chart Contract
   ========================================= */

interface ChartPoint {
  readonly label: string;
  readonly users: number | null;
}

/* =========================================
   Chart Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const shortDateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

const fullDateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function formatReportDate(
  value: string,
  includeYear = false,
): string {
  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (!Number.isFinite(date.getTime())) {
    return value;
  }

  return includeYear
    ? fullDateFormatter.format(date)
    : shortDateFormatter.format(date);
}

/* =========================================
   Active User Count Validation
   ========================================= */

function isValidUserCount(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

/* =========================================
   Dynamic Axis Scaling

   Avoid a fixed minimum of 1,000 users
   for smaller organization populations.
   ========================================= */

function getAxisMaximum(
  data: readonly ChartPoint[],
): number {
  let maximum = 0;

  for (const point of data) {
    if (
      isValidUserCount(point.users) &&
      point.users > maximum
    ) {
      maximum = point.users;
    }
  }

  if (maximum === 0) {
    return 10;
  }

  const magnitude = Math.pow(
    10,
    Math.floor(
      Math.log10(maximum),
    ),
  );

  const step = Math.max(
    1,
    magnitude / 2,
  );

  return Math.max(
    10,
    Math.ceil(maximum / step) * step,
  );
}

/* =========================================
   AI Usage Trend Chart
   ========================================= */

export default function UsageTrendChart(
  props: UsageTrendChartProps,
) {
  const gradientId = useId();

  const isHistorical =
    props.mode === "historical";

  const isIllustrative =
    props.mode === "historical"
      ? false
      : props.isIllustrative ?? true;

  const chartData: ChartPoint[] =
    props.mode === "historical"
      ? props.data.map((point) => ({
          label: point.date,

          users: isValidUserCount(
            point.users,
          )
            ? point.users
            : null,
        }))
      : props.data.map((point) => ({
          label: point.month,

          users: isValidUserCount(
            point.users,
          )
            ? point.users
            : null,
        }));

  const hasAvailableData =
    chartData.some(
      (point) => point.users !== null,
    );

  const unavailableReason =
    props.mode === "historical"
      ? props.unavailableReason
      : null;

  const canDisplayChart =
    hasAvailableData &&
    unavailableReason === null;

  const unavailableObservations =
    chartData.filter(
      (point) => point.users === null,
    ).length;

  const axisMaximum =
    getAxisMaximum(chartData);

  const heading =
    props.mode === "historical"
      ? "AI Usage Trend"
      : `AI Usage Trend (${props.year})`;

  const subtitle =
    isHistorical
      ? "Reported Copilot active-user observations"
      : "Monthly active Copilot users";

  const reportingWindow =
    props.mode === "historical" &&
    props.periodStart !== null &&
    props.periodEnd !== null
      ? `${formatReportDate(
          props.periodStart,
          true,
        )} – ${formatReportDate(
          props.periodEnd,
          true,
        )}`
      : null;

  return (
    <section
      className="
        flex h-[300px] min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-3 flex shrink-0 flex-wrap
          items-start justify-between gap-2
        "
      >
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#0F172A]">
            {heading}
          </h2>

          <p className="mt-1 text-xs text-[#475569]">
            {subtitle}

            {isIllustrative
              ? " (Illustrative)"
              : ""}
          </p>

          {reportingWindow !== null &&
            canDisplayChart && (
              <p className="mt-1 text-[10px] text-slate-500">
                {reportingWindow}
              </p>
            )}
        </div>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2 py-1
              text-[10px] font-medium
              text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {/* =================================
          Dynamic Area Chart
          ================================= */}

      <div
        className="
          relative min-h-0 min-w-0
          w-full flex-1
        "
      >
        {!canDisplayChart ? (
          <div
            role="status"
            className="
              flex h-full flex-col
              items-center justify-center
              px-4 text-center
            "
          >
            <p className="text-sm font-medium text-slate-600">
              No usage trend available
            </p>

            <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
              {unavailableReason ??
                "No active-user observations are available for this reporting period."}
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={chartData}
              margin={{
                top: 8,
                right: 10,
                left: 0,
                bottom: 4,
              }}
            >
              {/* =============================
                  Purple Gradient
                  ============================= */}

              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <stop
                    offset="0%"
                    stopColor="#4F46E5"
                    stopOpacity={0.28}
                  />

                  <stop
                    offset="100%"
                    stopColor="#4F46E5"
                    stopOpacity={0.05}
                  />
                </linearGradient>
              </defs>

              {/* =============================
                  Horizontal Grid Lines
                  ============================= */}

              <CartesianGrid
                stroke="#E2E8F0"
                vertical={false}
              />

              {/* =============================
                  Reporting Date Labels
                  ============================= */}

              <XAxis
                dataKey="label"
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={18}
                height={28}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  isHistorical
                    ? formatReportDate(
                        String(value),
                      )
                    : String(value)
                }
              />

              {/* =============================
                  Dynamic User Count Axis
                  ============================= */}

              <YAxis
                domain={[
                  0,
                  axisMaximum,
                ]}
                tickCount={6}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={65}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  numberFormatter.format(
                    Number(value),
                  )
                }
              />

              {/* =============================
                  Interactive Tooltip

                  Missing observations are
                  never converted to zero.
                  ============================= */}

              <Tooltip
                filterNull={false}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  fontSize: "12px",
                  boxShadow:
                    "0 4px 15px rgba(15,23,42,0.08)",
                }}
                labelFormatter={(label) =>
                  isHistorical
                    ? formatReportDate(
                        String(label),
                        true,
                      )
                    : String(label)
                }
                formatter={(value) => [
                  isValidUserCount(value)
                    ? numberFormatter.format(
                        value,
                      )
                    : "Unavailable",
                  "Active users",
                ]}
              />

              {/* =============================
                  Historical Usage Trend

                  Never connect missing or
                  privacy-suppressed values.
                  ============================= */}

              <Area
                type="linear"
                dataKey="users"
                name="Active Users"
                stroke="#4338CA"
                strokeWidth={2.4}
                fill={`url(#${gradientId})`}
                connectNulls={false}
                animationDuration={700}
                isAnimationActive={
                  !isHistorical &&
                  isIllustrative
                }
                dot={
                  isHistorical
                    ? {
                        r: 1.8,
                        fill: "#6366F1",
                        stroke: "#4338CA",
                        strokeWidth: 1,
                      }
                    : {
                        r: 3,
                        fill: "#6366F1",
                        stroke: "#4338CA",
                        strokeWidth: 1.3,
                      }
                }
                activeDot={{
                  r: 5,
                  fill: "#4338CA",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* =================================
          Historical Reporting Metadata
          ================================= */}

      {props.mode === "historical" &&
        canDisplayChart && (
          <div
            className="
              mt-2 shrink-0 border-t
              border-slate-100 pt-2
              text-[10px] leading-relaxed
              text-slate-500
            "
          >
            {props.reportRefreshDate !== null && (
              <p>
                Report refreshed:{" "}
                {formatReportDate(
                  props.reportRefreshDate,
                  true,
                )}
              </p>
            )}

            {unavailableObservations > 0 && (
              <p>
                {unavailableObservations}{" "}
                unavailable observations.
                Gaps indicate missing or
                privacy-suppressed data.
              </p>
            )}
          </div>
        )}
    </section>
  );
}
