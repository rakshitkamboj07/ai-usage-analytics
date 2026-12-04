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
  PromptVolumeChartData,
} from "../../features/dashboard/dashboard.trend.mapper";

/* =========================================
   AI Usage Pulse - Copilot Prompt Volume Trend

   Organization-level historical prompt counts.
   No mock data.
   No employee-level information.
   ========================================= */

interface CopilotPromptVolumeTrendChartProps {
  readonly data: PromptVolumeChartData;

  readonly isLoading?: boolean;
}

/* =========================================
   Number and Date Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });

const compactNumberFormatter =
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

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

function formatDate(
  value: string,
  includeYear = false,
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Unavailable";
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return "Unavailable";
  }

  return includeYear
    ? fullDateFormatter.format(date)
    : shortDateFormatter.format(date);
}

function isValidPromptCount(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

/* =========================================
   Main Chart Component
   ========================================= */

export default function CopilotPromptVolumeTrendChart({
  data,
  isLoading = false,
}: CopilotPromptVolumeTrendChartProps) {

  /*
   * Preserve unavailable observations as null.
   * Never replace suppressed values with zero.
   */

  const chartData = data.items.map(
    (item) => ({
      date: item.date,

      prompts: isValidPromptCount(item.prompts)
        ? item.prompts
        : null,
    }),
  );

  const availableObservations =
    chartData.filter(
      (item) => item.prompts !== null,
    ).length;

  const unavailableObservations =
    chartData.length - availableObservations;

  const coveragePercent =
    chartData.length > 0
      ? (
          availableObservations /
          chartData.length
        ) * 100
      : 0;

  const canDisplayChart =
    !isLoading &&
    data.unavailableReason === null &&
    data.reportRefreshDate !== null &&
    data.periodStart !== null &&
    data.periodEnd !== null &&
    availableObservations > 0;

  return (
    <section
      aria-label="Copilot Prompt Volume Trend"
      aria-busy={isLoading}
      className="
        flex min-h-[400px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* =================================
          Chart Heading
          ================================= */}

      <div className="mb-3 shrink-0">

        <h2
          className="
            text-[15px] font-bold
            text-slate-900
          "
        >
          Copilot Prompt Volume Trend
        </h2>

        <p
          className="
            mt-1 text-xs
            text-slate-500
          "
        >
          Daily reported Copilot prompts submitted
        </p>

        {canDisplayChart &&
          data.periodStart &&
          data.periodEnd && (
            <p
              className="
                mt-1 text-[10px]
                text-slate-500
              "
            >
              {formatDate(data.periodStart, true)}
              {" – "}
              {formatDate(data.periodEnd, true)}
            </p>
          )}

      </div>

      {/* =================================
          Historical Prompt Volume Chart
          ================================= */}

      <div
        className="
          relative h-[240px]
          min-h-[240px]
          w-full min-w-0 shrink-0
        "
      >
        {isLoading ? (

          <div
            role="status"
            className="
              flex h-full items-center
              justify-center px-4
              text-center text-sm
              text-slate-500
            "
          >
            Loading historical prompt volume...
          </div>

        ) : !canDisplayChart ? (

          <div
            role="status"
            className="
              flex h-full items-center
              justify-center px-4
              text-center text-sm
              text-slate-500
            "
          >
            {data.unavailableReason ??
              "Historical prompt volume is unavailable."}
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
                vertical={false}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="date"
                tickFormatter={(value) =>
                  formatDate(String(value))
                }
                tick={{
                  fontSize: 11,
                  fill: "#64748B",
                }}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={20}
                height={30}
              />

              <YAxis
                allowDecimals={false}
                domain={[
                  0,
                  (dataMax: number) =>
                    Math.max(
                      1,
                      Math.ceil(dataMax * 1.1),
                    ),
                ]}
                tickFormatter={(value) =>
                  compactNumberFormatter.format(value)
                }
                tick={{
                  fontSize: 11,
                  fill: "#64748B",
                }}
                axisLine={false}
                tickLine={false}
                width={60}
              />

              <Tooltip
                filterNull={false}
                labelFormatter={(value) =>
                  formatDate(
                    String(value),
                    true,
                  )
                }
                formatter={(value) =>
                  isValidPromptCount(value)
                    ? numberFormatter.format(value)
                    : "Unavailable"
                }
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  fontSize: "12px",
                  boxShadow:
                    "0 4px 12px rgba(15,23,42,0.08)",
                }}
                cursor={{
                  stroke: "#CBD5E1",
                  strokeDasharray: "4 4",
                }}
              />

              <Line
                type="linear"
                dataKey="prompts"
                name="Prompts submitted"
                stroke="#7C3AED"
                strokeWidth={2.5}
                connectNulls={false}
                isAnimationActive={false}
                dot={{
                  r: 2,
                  fill: "#7C3AED",
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                  fill: "#7C3AED",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />

            </LineChart>
          </ResponsiveContainer>

        )}
      </div>

      {/* =================================
          Reporting Coverage and Limitations
          ================================= */}

      {canDisplayChart && (
        <div
          className="
            mt-auto shrink-0
            space-y-1 border-t
            border-slate-100 pt-3
            text-[11px] leading-relaxed
            text-slate-500
          "
        >
          {data.reportRefreshDate && (
            <p>
              Report refreshed:{" "}
              {formatDate(
                data.reportRefreshDate,
                true,
              )}
            </p>
          )}

          <p>
            Data coverage:{" "}
            {availableObservations} of{" "}
            {chartData.length} days
            {" "}
            ({coveragePercent.toFixed(1)}%).
          </p>

          {unavailableObservations > 0 && (
            <p>
              {unavailableObservations} unavailable
              or privacy-suppressed observations.
              Gaps do not represent zero prompts.
            </p>
          )}

          <p>
            Organization-level Microsoft Graph
            historical prompt counts.
          </p>

          <p>
            Individual contributor dominance
            cannot be independently verified
            from this report.
          </p>

          <p>
            Prompt volume is not an individual
            employee productivity measure.
          </p>

        </div>
      )}

    </section>
  );
}

/* =========================================
   Data Integrity and Security Notes

   - Uses validated backend observations.
   - Preserves original reporting dates.
   - Preserves genuine zero prompt counts.
   - Preserves suppressed values as null.
   - No interpolation across missing data.
   - No mock or fabricated observations.
   - No employee-level information.
   - No additional API requests.
   - No independent prompt reconstruction.
   - Backend privacy controls remain authoritative.

   ========================================= */