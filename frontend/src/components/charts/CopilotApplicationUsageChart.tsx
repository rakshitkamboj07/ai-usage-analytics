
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

  const chartHeight = Math.max(
    250,
    chartData.length * 39 + 45,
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
     SECTION 06 - Chart Layout
     ========================================= */

  return (
    <section
      aria-label="Copilot Usage by Application"
      aria-busy={isLoading}
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* Chart Heading */}

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-2
        "
      >
        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Copilot Usage by Application
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            {isIllustrative
              ? "Active users across Microsoft 365 applications"
              : "Observed active users across Microsoft 365 applications"}
          </p>

          {!isIllustrative &&
            formattedRefreshDate !== null && (
              <p className="mt-1 text-[11px] text-slate-500">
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

      {/* Horizontal Application Usage Chart */}

      {chartData.length === 0 ? (
        <div
          role="status"
          className="
            flex min-h-[250px] flex-1
            items-center justify-center
            px-4 text-center text-sm
            text-slate-500
          "
        >
          {emptyMessage}
        </div>
      ) : (
        <div className="w-full min-w-0 flex-1">
          <div
            className="w-full min-w-0"
            style={{
              height: chartHeight,
            }}
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={chartData}
                layout="vertical"
                barCategoryGap="30%"
                margin={{
                  top: 8,
                  right: 52,
                  left: 0,
                  bottom: 18,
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
                  tickMargin={8}
                  height={40}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                  tickFormatter={(value) =>
                    formatNumber(Number(value))
                  }
                  label={{
                    value: metricLabel,
                    position: "insideBottom",
                    offset: -5,
                    fill: "#64748B",
                    fontSize: 11,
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
                  tickMargin={10}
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
                  maxBarSize={24}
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
                    offset={8}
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
        </div>
      )}

      {/* =========================================
          SECTION 07 - Reporting Limitations
          ========================================= */}

      <div
        className="
          mt-3 border-t border-slate-100
          pt-3 text-[11px] text-slate-500
        "
      >
        <p>
          Users may appear in multiple applications.
          Application-level counts are not additive
          measures of unique users.
        </p>

        {!isIllustrative && (
          <p className="mt-1">
            Counts represent observed activity and may
            understate actual usage. Unavailable or
            privacy-suppressed categories are omitted,
            not treated as zero.
          </p>
        )}
      </div>
    </section>
  );
}
