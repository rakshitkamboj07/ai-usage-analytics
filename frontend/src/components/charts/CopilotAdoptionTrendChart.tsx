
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
  CopilotAdoptionTrendData,
} from "../../features/dashboard/dashboard.charts.mapper";

/* =========================================
   AI Usage Pulse - Copilot Adoption Trend
   ========================================= */

interface CopilotAdoptionTrendChartProps {
  readonly data: CopilotAdoptionTrendData;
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

/* =========================================
   Formatting and Validation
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

function isValidPercentage(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

/* =========================================
   Copilot Adoption Trend Chart
   ========================================= */

export default function CopilotAdoptionTrendChart({
  data,
  isLoading = false,
}: CopilotAdoptionTrendChartProps) {

  const chartData = data.items.map((item) => ({
    date: item.date,

    adoptionRate: isValidPercentage(
      item.adoptionRate,
    )
      ? item.adoptionRate
      : null,
  }));

  const totalObservations = chartData.length;

  const availableObservations =
    chartData.filter(
      (item) => item.adoptionRate !== null,
    ).length;

  const unavailableObservations =
    totalObservations - availableObservations;

  const coveragePercentage =
    totalObservations > 0
      ? (
          (availableObservations /
            totalObservations) *
          100
        ).toFixed(1)
      : null;

  const canDisplayChart =
    !isLoading &&
    data.unavailableReason === null &&
    data.periodStart !== null &&
    data.periodEnd !== null &&
    data.reportRefreshDate !== null &&
    availableObservations > 0;

  return (
    <section
      className="
        relative flex min-h-[460px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-teal-200
        hover:shadow-[0_4px_24px_rgba(13,148,136,0.10)]
        motion-reduce:transition-none
      "
    >
      {/* =================================
          Standardized Chart Heading
          ================================= */}

      <div
        className="
          mb-3 min-h-[64px] shrink-0
        "
      >
        <h2
          className="
            text-base font-bold
            text-[#0F172A]
          "
        >
          Copilot Adoption Rate Trend
        </h2>

        <p className="mt-1 text-xs text-[#475569]">
          Historical active users as a percentage
          of enabled Copilot users
        </p>

        {canDisplayChart &&
          data.periodStart !== null &&
          data.periodEnd !== null && (
            <p className="
              mt-1 text-[10px]
              text-slate-500
            ">
              {formatDate(data.periodStart, true)}
              {" – "}
              {formatDate(data.periodEnd, true)}
            </p>
          )}
      </div>

      {/* =================================
          Standardized Plotting Area
          ================================= */}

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
            Loading adoption trend...
          </div>
        ) : !canDisplayChart ? (
          <div
            role="status"
            className="
              flex h-full flex-col items-center
              justify-center px-4 text-center
            "
          >
            <p className="
              text-sm font-medium
              text-slate-600
            ">
              No adoption trend available
            </p>

            <p className="
              mt-2 max-w-xs text-xs
              leading-relaxed text-slate-500
            ">
              {data.unavailableReason ??
                "Historical adoption percentages are unavailable or privacy-suppressed."}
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
              {/* Standardized Grid */}

              <CartesianGrid
                stroke="#E2E8F0"
                strokeDasharray="4 4"
                vertical={false}
              />

              {/* Reporting Date Labels */}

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

              {/* Adoption Percentage Axis */}

              <YAxis
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={60}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  `${value}%`
                }
              />

              {/* Interactive Tooltip */}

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
                  isValidPercentage(value)
                    ? `${value.toFixed(1)}%`
                    : "Unavailable",
                  "Adoption rate",
                ]}
              />

              {/* Historical Adoption Trend */}

              <Line
                type="linear"
                dataKey="adoptionRate"
                name="Adoption Rate"
                stroke="#0D9488"
                strokeWidth={2.5}
                connectNulls={false}
                isAnimationActive={false}
                dot={{
                  r: 2,
                  fill: "#0D9488",
                  stroke: "#0F766E",
                  strokeWidth: 1,
                }}
                activeDot={{
                  r: 5,
                  fill: "#0D9488",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* =================================
          Bottom-Aligned Reporting Metadata
          ================================= */}

      {canDisplayChart && (
        <div className="mt-auto pt-4">
          <div
            className="
              min-h-[80px] shrink-0
              space-y-1
              border-t border-slate-100
              pt-3 text-[10px]
              leading-relaxed text-slate-500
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

            {coveragePercentage !== null && (
              <p>
                Data coverage:{" "}
                {availableObservations} of{" "}
                {totalObservations} days
                {" ("}
                {coveragePercentage}
                {"%)."}
              </p>
            )}

            <p>
              Adoption is measured across enabled
              Copilot users, not the entire workforce.
            </p>

            {unavailableObservations > 0 && (
              <p>
                {unavailableObservations}{" "}
                unavailable observations.
                Gaps represent missing or
                privacy-suppressed data.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* =========================================
   Data Integrity and Design Notes

   - Minimum card height: 460px.
   - Fixed plotting height: 240px.
   - Standardized header height: 64px.
   - Standardized Y-axis width: 60px.
   - Bottom-aligned reporting metadata.
   - Subtle teal hover glow.
   - Smooth 300ms hover transitions.
   - Reduced-motion transition support.
   - Uses backend-calculated adoption rates.
   - Data coverage is calculated dynamically.
   - No mock or fabricated data.
   - Missing observations remain null.
   - No interpolation of suppressed values.
   - Confirmed zero values remain valid.
   - Backend privacy controls unchanged.
   ========================================= */
