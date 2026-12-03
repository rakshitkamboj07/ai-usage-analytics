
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

  const hasAvailableData = chartData.some(
    (item) => item.adoptionRate !== null,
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
      (item) => item.adoptionRate === null,
    ).length;

  return (
    <section
      className="
        flex h-[340px] min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* Chart heading */}

      <div className="mb-3 shrink-0">
        <h2 className="text-base font-bold text-[#0F172A]">
          Copilot Adoption Rate Trend
        </h2>

        <p className="mt-1 text-xs text-[#475569]">
          Historical active users as a percentage
          of enabled Copilot users
        </p>

        {canDisplayChart &&
          data.periodStart !== null &&
          data.periodEnd !== null && (
            <p className="mt-1 text-[10px] text-slate-500">
              {formatDate(data.periodStart, true)}
              {" – "}
              {formatDate(data.periodEnd, true)}
            </p>
          )}
      </div>

      {/* Historical adoption chart */}

      <div className="relative min-h-0 min-w-0 w-full flex-1">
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
            <p className="text-sm font-medium text-slate-600">
              No adoption trend available
            </p>

            <p className="mt-2 max-w-xs text-xs text-slate-500">
              {data.unavailableReason ??
                "Historical adoption percentages are unavailable or privacy-suppressed."}
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <LineChart
              data={chartData}
              margin={{
                top: 12,
                right: 15,
                left: 0,
                bottom: 5,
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
                height={28}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  formatDate(String(value))
                }
              />

              <YAxis
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={52}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  `${value}%`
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
                  isValidPercentage(value)
                    ? `${value.toFixed(1)}%`
                    : "Unavailable",
                  "Adoption rate",
                ]}
              />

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

      {/* Reporting metadata */}

      {canDisplayChart && (
        <div
          className="
            mt-2 shrink-0 border-t border-slate-100
            pt-2 text-[10px] leading-relaxed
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
            This metric does not represent
            company-wide AI adoption.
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
