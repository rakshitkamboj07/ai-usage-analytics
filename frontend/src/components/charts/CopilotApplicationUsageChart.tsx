
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
  ResponsiveContainer,
} from "recharts";

import type {
  ApplicationUsageItem,
} from "../../types/employeeAnalytics.types";

/* =========================================
   SECTION 01 - Component Props
   ========================================= */

interface CopilotApplicationUsageChartProps {
  data: ApplicationUsageItem[];

  isIllustrative?: boolean;

  reportRefreshDate?: string | null;

  unavailableReason?: string | null;

  isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Application Colors
   ========================================= */

const APPLICATION_COLORS: Readonly<
  Record<string, string>
> = {
  copilot_chat: "#6366F1",
  copilot_chat_work: "#475569",
  copilot_chat_web: "#0F8B8D",
  microsoft_365_app: "#5965B5",
  microsoft_teams_copilot: "#6264A7",
  word_copilot: "#185ABD",
  excel_copilot: "#107C41",
  powerpoint_copilot: "#C43E1C",
  outlook_copilot: "#0078D4",
  onenote_copilot: "#7719AA",
  loop_copilot: "#8064C6",
  edge_copilot: "#078B9B",
};

function getApplicationColor(
  applicationId: string,
): string {
  return (
    APPLICATION_COLORS[applicationId] ??
    "#64748B"
  );
}

/* =========================================
   SECTION 03 - Formatting Helpers
   ========================================= */

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function formatReportDate(
  value: string | null,
): string | null {
  if (
    value === null ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* =========================================
   SECTION 04 - Application Usage Chart
   ========================================= */

export default function CopilotApplicationUsageChart({
  data,
  isIllustrative = false,
  reportRefreshDate = null,
  unavailableReason = null,
  isLoading = false,
}: CopilotApplicationUsageChartProps) {

  const minimumGroupSize = 10;

  const seenApplications = new Set<string>();

  const isValidData = data.every((item) => {
    const name = item.applicationName.trim();

    if (
      name.length === 0 ||
      seenApplications.has(name.toLowerCase()) ||
      !Number.isSafeInteger(item.activeUsers) ||
      item.activeUsers < 0
    ) {
      return false;
    }

    seenApplications.add(name.toLowerCase());

    return true;
  });

  const formattedRefreshDate =
    formatReportDate(reportRefreshDate);

  /* =========================================
     SECTION 05 - Validated Chart Data
     ========================================= */

  const chartData =
    isValidData &&
    !isLoading &&
    unavailableReason === null &&
    (isIllustrative || formattedRefreshDate !== null)
      ? data
          .filter(
            (item) =>
              isIllustrative ||
              item.activeUsers >= minimumGroupSize,
          )
          .sort(
            (first, second) =>
              second.activeUsers - first.activeUsers ||
              first.applicationName.localeCompare(
                second.applicationName,
              ),
          )
      : [];

  const metricLabel = isIllustrative
    ? "Active Users"
    : "Observed Active Users";

  const maximumUsers = chartData.reduce(
    (maximum, item) =>
      Math.max(maximum, item.activeUsers),
    0,
  );

  /* =========================================
     Compact Dynamic Chart Height

     Reduce unnecessary vertical spacing.
     Allow additional applications to fit
     without clipping or hiding records.
     ========================================= */

  const chartHeight = Math.max(
    240,
    chartData.length * 30 + 48,
  );

  const axisMaximum = Math.max(
    10,
    Math.min(
      Number.MAX_SAFE_INTEGER,
      Math.ceil(maximumUsers * 1.15),
    ),
  );

  const emptyMessage = isLoading
    ? "Loading application usage analytics..."
    : !isValidData
      ? "Application usage data is invalid."
      : unavailableReason !== null
        ? unavailableReason
        : !isIllustrative &&
            formattedRefreshDate === null
          ? "A verified reporting date is unavailable."
          : "Application usage is unavailable or privacy-suppressed.";

  /* =========================================
     SECTION 06 - Compact Chart Layout
     ========================================= */

  return (
    <section
      aria-label="Copilot Usage by Application"
      aria-busy={isLoading}
      className="
        relative flex min-h-[460px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-blue-200
        hover:shadow-[0_4px_24px_rgba(37,99,235,0.10)]
        motion-reduce:transition-none
      "
    >

      {/* =================================
          Compact Chart Heading
          ================================= */}

      <div
        className="
          mb-2 flex shrink-0 flex-wrap
          items-start justify-between gap-2
        "
      >
        <div className="min-w-0">

          <h2 className="
            text-base font-bold
            text-[#0F172A]
          ">
            Copilot Usage by Application
          </h2>

          <p className="
            mt-1 text-xs text-[#475569]
          ">
            {isIllustrative
              ? "Active users across Microsoft 365 applications"
              : "Observed active users across Microsoft 365 applications"}
          </p>

          {!isIllustrative &&
            formattedRefreshDate !== null && (
              <p className="
                mt-1 text-[10px]
                text-slate-500
              ">
                90-day report · Refreshed{" "}
                {formattedRefreshDate}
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
          Loading and Unavailable States
          ================================= */}

      {chartData.length === 0 ? (

        <div
          role="status"
          className="
            flex min-h-[240px] flex-1
            flex-col items-center
            justify-center px-4 text-center
          "
        >

          <p className="
            text-sm font-medium
            text-slate-600
          ">
            {isLoading
              ? "Loading application usage..."
              : "No application usage available"}
          </p>

          {!isLoading && (
            <p className="
              mt-2 max-w-xs text-xs
              leading-relaxed text-slate-500
            ">
              {emptyMessage}
            </p>
          )}

        </div>

      ) : (

        /* =================================
           Compact Horizontal Bar Chart
           ================================= */

        <div
          className="
            relative w-full min-w-0
            shrink-0
          "
          style={{
            height: chartHeight,
          }}
        >

          <ResponsiveContainer
            width="100%"
            height={chartHeight}
            minWidth={0}
          >

            <BarChart
              data={chartData}
              layout="vertical"
              barCategoryGap="25%"
              margin={{
                top: 6,
                right: 42,
                left: 0,
                bottom: 12,
              }}
            >

              {/* Vertical Gridlines */}

              <CartesianGrid
                horizontal={false}
                vertical={true}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
              />

              {/* Numerical Axis */}

              <XAxis
                type="number"
                domain={[0, axisMaximum]}
                allowDecimals={false}
                tickCount={5}
                tickLine={false}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickMargin={6}
                height={38}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={(value) =>
                  formatNumber(Number(value))
                }
                label={{
                  value: metricLabel,
                  position: "insideBottom",
                  offset: -3,
                  fill: "#64748B",
                  fontSize: 10,
                }}
              />

              {/* Application Names */}

              <YAxis
                type="category"
                dataKey="applicationName"
                tickLine={false}
                axisLine={false}
                interval={0}
                width={105}
                tickMargin={8}
                tick={{
                  fontSize: 11,
                  fontWeight: 500,
                  fill: "#334155",
                }}
              />

              {/* Interactive Tooltip */}

              <Tooltip
                cursor={{
                  fill: "#F1F5F9",
                  opacity: 0.7,
                }}
                formatter={(value) => [
                  formatNumber(Number(value)),
                  metricLabel,
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  fontSize: "12px",
                  boxShadow:
                    "0 4px 15px rgba(15,23,42,0.08)",
                }}
              />

              {/* Application-Specific Bars */}

              <Bar
                dataKey="activeUsers"
                name={metricLabel}
                radius={[0, 5, 5, 0]}
                maxBarSize={18}
                isAnimationActive={isIllustrative}
                animationDuration={700}
                animationEasing="ease-out"
              >

                {chartData.map((item) => (
                  <Cell
                    key={item.applicationId}
                    fill={getApplicationColor(
                      item.applicationId,
                    )}
                  />
                ))}

                <LabelList
                  dataKey="activeUsers"
                  position="right"
                  offset={6}
                  fill="#0F172A"
                  fontSize={11}
                  fontWeight={600}
                  formatter={(value) =>
                    formatNumber(Number(value))
                  }
                />

              </Bar>

            </BarChart>

          </ResponsiveContainer>

        </div>

      )}

      {/* =========================================
          SECTION 07 - Reporting Limitations
          ========================================= */}

      <div className="mt-auto pt-3">

        <div
          className="
            shrink-0 space-y-1
            border-t border-slate-100
            pt-3 text-[10px]
            leading-relaxed text-slate-500
          "
        >

          <p>
            Users may appear in multiple applications.
            Application-level counts are not additive
            measures of unique users.
          </p>

          {!isIllustrative && (
            <p>
              Counts represent observed activity and may
              understate actual usage. Unavailable or
              privacy-suppressed categories are omitted,
              not treated as zero.
            </p>
          )}

        </div>

      </div>

    </section>
  );
}

/* =========================================
   Design and Data Integrity Notes

   - Minimum card height: 460px.
   - Compact dynamic plotting height.
   - Application row spacing: 30px.
   - Maximum bar thickness: 18px.
   - Reduced internal margins.
   - Bottom-aligned reporting notes.
   - Subtle blue hover glow.
   - Smooth 300ms hover transitions.
   - All eligible applications retained.
   - Original application colors preserved.
   - Original data validation preserved.
   - Minimum group size remains unchanged.
   - No additional API requests.
   - No changes to backend calculations.

   ========================================= */
