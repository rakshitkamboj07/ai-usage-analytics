import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  EngagementIntensityChartData,
} from "../../features/dashboard/dashboard.trend.mapper";

/* =========================================
   AI Usage Pulse
   Copilot Engagement Intensity Trend
   ========================================= */

interface CopilotEngagementIntensityTrendChartProps {
  readonly data: EngagementIntensityChartData;
  readonly isLoading?: boolean;
}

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

const intensityFormatter =
  new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

/* =========================================
   Formatting Helpers
   ========================================= */

function formatDate(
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

function isValidIntensity(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

/* =========================================
   Chart Component
   ========================================= */

export default function CopilotEngagementIntensityTrendChart({
  data,
  isLoading = false,
}: CopilotEngagementIntensityTrendChartProps) {
  const chartData = data.items.map((item) => ({
    date: item.date,

    intensity: isValidIntensity(
      item.intensity,
    )
      ? item.intensity
      : null,
  }));

  const hasAvailableData = chartData.some(
    (item) => item.intensity !== null,
  );

  const canDisplayChart =
    !isLoading &&
    data.unavailableReason === null &&
    data.periodStart !== null &&
    data.periodEnd !== null &&
    data.reportRefreshDate !== null &&
    hasAvailableData;

  const unavailableObservations =
    chartData.filter(
      (item) => item.intensity === null,
    ).length;

  return (
    <section
      className="
        flex min-h-[400px] w-full min-w-0
        flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* Chart heading */}

      <div className="mb-3 shrink-0">
        <h2 className="text-base font-bold text-[#0F172A]">
          Copilot Engagement Intensity Trend
        </h2>

        <p className="mt-1 text-xs text-[#475569]">
          Historical prompts submitted per active
          Copilot user
        </p>

        {canDisplayChart &&
          data.periodStart !== null &&
          data.periodEnd !== null && (
            <p className="mt-1 text-[10px] text-slate-500">
              {formatDate(data.periodStart, true)}
              {" \u2013 "}
              {formatDate(data.periodEnd, true)}
            </p>
          )}
      </div>

      {/* Fixed-height engagement intensity chart */}

      <div
        className="
          relative h-[240px] min-h-[240px]
          w-full min-w-0 shrink-0
        "
      >
        {isLoading ? (
          <div
            role="status"
            className="
              flex h-full items-center
              justify-center text-sm text-slate-500
            "
          >
            Loading engagement intensity trend...
          </div>
        ) : !canDisplayChart ? (
          <div
            role="status"
            className="
              flex h-full flex-col items-center
              justify-center px-4 text-center
            "
          >
            <p className="text-sm font-medium text-slate-600">
              No engagement intensity trend available
            </p>

            <p className="mt-2 max-w-xs text-xs text-slate-500">
              {data.unavailableReason ??
                "Historical engagement intensity is unavailable or privacy-suppressed."}
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height={240}
            minWidth={0}
          >
            <LineChart
              data={chartData}
              margin={{
                top: 12,
                right: 15,
                left: 0,
                bottom: 10,
              }}
            >
              <CartesianGrid
                stroke="#E2E8F0"
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="date"
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={20}
                height={30}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  formatDate(String(value))
                }
              />

              <YAxis
                domain={[
                  0,
                  (dataMax: number) =>
                    Math.max(
                      1,
                      Math.ceil(dataMax * 1.1),
                    ),
                ]}
                allowDecimals={true}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={60}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  isValidIntensity(value)
                    ? intensityFormatter.format(value)
                    : ""
                }
              />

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
                  formatDate(String(label), true)
                }
                formatter={(value) => [
                  isValidIntensity(value)
                    ? intensityFormatter.format(value)
                    : "Unavailable",
                  "Prompts per active user",
                ]}
              />

              <Line
                type="linear"
                dataKey="intensity"
                name="Engagement Intensity"
                stroke="#2563EB"
                strokeWidth={2.5}
                connectNulls={false}
                isAnimationActive={false}
                dot={{
                  r: 2,
                  fill: "#2563EB",
                  stroke: "#1D4ED8",
                  strokeWidth: 1,
                }}
                activeDot={{
                  r: 5,
                  fill: "#2563EB",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Reporting metadata */}

      {canDisplayChart && (
        <div
          className="
            mt-auto shrink-0
            border-t border-slate-100
            pt-3 text-[10px] leading-relaxed
            text-slate-500
          "
        >
          {data.reportRefreshDate !== null && (
            <p>
              Report refreshed:{" "}
              {formatDate(
                data.reportRefreshDate,
                true,
              )}
            </p>
          )}

          <p>
            Organization-level aggregate.
            Not an individual productivity measure.
          </p>

          <p>
            Individual contributor dominance cannot
            be independently verified from this report.
          </p>

          {unavailableObservations > 0 && (
            <p>
              {unavailableObservations} unavailable
              observations. Gaps indicate missing
              or privacy-suppressed data.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses backend-calculated intensity.
   - No frontend metric calculation.
   - No mock or fabricated data.
   - Missing observations remain null.
   - Suppressed observations are not connected.
   - Confirmed zero values remain zero.
   - No employee-level analytics.
   - Backend privacy controls remain
     authoritative.
   - Fixed plotting height prevents shrinking.
   - Card expands to accommodate metadata.
   ========================================= */