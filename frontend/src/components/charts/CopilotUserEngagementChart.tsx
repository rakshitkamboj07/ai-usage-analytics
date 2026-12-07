
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  EngagementReport,
} from "./EngagementChart";

/* =========================================
   AI Usage Pulse - Copilot User Engagement
   ========================================= */

interface CopilotUserEngagementChartProps {
  readonly report: EngagementReport | null;
  readonly isLoading?: boolean;
  readonly unavailableReason?: string | null;
}

/* =========================================
   Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const percentageFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const MINIMUM_GROUP_SIZE = 10;

/* =========================================
   Validate Report Population
   ========================================= */

function isValidCount(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isValidReport(
  report: EngagementReport,
): boolean {
  return (
    isValidCount(report.reportedUsers) &&
    isValidCount(report.activeUsers) &&
    isValidCount(report.inactiveUsers) &&

    report.reportedUsers >=
      MINIMUM_GROUP_SIZE &&

    report.activeUsers <=
      report.reportedUsers &&

    report.inactiveUsers ===
      report.reportedUsers -
        report.activeUsers &&

    (
      report.activeUsers === 0 ||
      report.activeUsers >= MINIMUM_GROUP_SIZE
    ) &&

    (
      report.inactiveUsers === 0 ||
      report.inactiveUsers >= MINIMUM_GROUP_SIZE
    )
  );
}

/* =========================================
   Main Chart Component
   ========================================= */

export default function CopilotUserEngagementChart({
  report,
  isLoading = false,
  unavailableReason = null,
}: CopilotUserEngagementChartProps) {

  const validReport =
    !isLoading &&
    unavailableReason === null &&
    report !== null &&
    isValidReport(report)
      ? report
      : null;

  const chartData =
    validReport !== null
      ? [
          {
            id: "active-users",
            name: "Active users",
            value: validReport.activeUsers,

            percentage:
              (
                validReport.activeUsers /
                validReport.reportedUsers
              ) * 100,

            color: "#0D9488",
          },

          {
            id: "inactive-users",
            name: "Inactive reported users",
            value: validReport.inactiveUsers,

            percentage:
              (
                validReport.inactiveUsers /
                validReport.reportedUsers
              ) * 100,

            color: "#94A3B8",
          },
        ]
      : [];

  const activePercentage =
    validReport !== null
      ? (
          validReport.activeUsers /
          validReport.reportedUsers
        ) * 100
      : null;

  return (
    <section
      aria-label="Copilot User Engagement"
      aria-busy={isLoading}
      className="
        @container relative flex
        min-h-[460px] w-full min-w-0
        flex-col rounded-xl
        border border-[#D7E0ED]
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
          Compact Chart Heading
          ================================= */}

      <div className="mb-2 shrink-0">

        <h2 className="
          text-base font-bold
          text-[#0F172A]
        ">
          Copilot User Engagement
        </h2>

        <p className="
          mt-1 text-xs text-[#475569]
        ">
          Active vs inactive reported users
          · Last 90 days
        </p>

      </div>

      {/* =================================
          Loading State
          ================================= */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[240px] flex-1
            items-center justify-center
            px-4 text-center
            text-sm text-slate-500
          "
        >
          Loading Copilot engagement...
        </div>

      ) : validReport === null ? (

        /* =================================
           Unavailable State
           ================================= */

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
            No engagement data available
          </p>

          <p className="
            mt-2 max-w-xs text-xs
            leading-relaxed text-slate-500
          ">
            {unavailableReason ??
              "Verified Copilot engagement data is unavailable."}
          </p>

        </div>

      ) : (

        <>

          {/* =================================
              Compact Donut Chart
              ================================= */}

          <div className="
            relative mx-auto
            h-[200px] min-h-[200px]
            w-full max-w-[280px]
            shrink-0
          ">

            <ResponsiveContainer
              width="100%"
              height={200}
              minWidth={0}
            >

              <PieChart>

                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="65%"
                  outerRadius="90%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={0}
                  stroke="none"
                  isAnimationActive={false}
                >

                  {chartData.map((item) => (
                    <Cell
                      key={item.id}
                      fill={item.color}
                    />
                  ))}

                </Pie>

                {/* Interactive Tooltip */}

                <Tooltip
                  formatter={(value) => {
                    if (
                      typeof value !== "number" ||
                      !isValidCount(value)
                    ) {
                      return "Unavailable";
                    }

                    const percentage =
                      (
                        value /
                        validReport.reportedUsers
                      ) * 100;

                    return (
                      `${numberFormatter.format(value)} users ` +
                      `(${percentageFormatter.format(percentage)}%)`
                    );
                  }}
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

              </PieChart>

            </ResponsiveContainer>

            {/* =================================
                Center Engagement Percentage
                ================================= */}

            <div className="
              pointer-events-none
              absolute inset-0 flex
              flex-col items-center
              justify-center
            ">

              <span className="
                text-[28px] font-bold
                leading-8 tracking-tight
                text-slate-900 tabular-nums
              ">
                {activePercentage !== null
                  ? `${percentageFormatter.format(activePercentage)}%`
                  : "—"}
              </span>

              <span className="
                mt-1 text-[11px]
                text-slate-500
              ">
                Active users
              </span>

            </div>

          </div>

          {/* =================================
              Side-by-Side Engagement Metrics
              ================================= */}

          <div className="
            mt-2 grid min-w-0
            grid-cols-1 gap-3
            @min-[300px]:grid-cols-2
          ">

            {chartData.map((item) => (

              <div
                key={item.id}
                className="
                  min-w-0 rounded-lg
                  border border-slate-100
                  bg-slate-50 px-3 py-2.5
                  transition-[background-color,border-color]
                  duration-300
                  hover:border-slate-200
                  hover:bg-slate-100
                  motion-reduce:transition-none
                "
              >

                {/* Metric Label */}

                <div className="
                  flex min-h-[28px]
                  items-center gap-2
                ">

                  <span
                    aria-hidden="true"
                    className="
                      h-2.5 w-2.5 shrink-0
                      rounded-full
                    "
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span className="
                    text-[11px] font-medium
                    leading-4 text-slate-600
                  ">
                    {item.name}
                  </span>

                </div>

                {/* Count and Percentage */}

                <div className="
                  mt-1 flex flex-wrap
                  items-center
                  justify-between gap-1
                ">

                  <span className="
                    text-xl font-bold
                    leading-6
                    text-slate-900
                    tabular-nums
                  ">
                    {numberFormatter.format(
                      item.value,
                    )}
                  </span>

                  <span
                    className="
                      text-xs font-semibold
                      tabular-nums
                    "
                    style={{
                      color:
                        item.id === "active-users"
                          ? "#0D9488"
                          : "#475569",
                    }}
                  >
                    {percentageFormatter.format(
                      item.percentage,
                    )}
                    %
                  </span>

                </div>

              </div>

            ))}

          </div>

          {/* =================================
              Compact Total Reported Users
              ================================= */}

          <div className="
            mt-3 flex shrink-0
            items-center justify-between
            gap-3 border-t
            border-slate-100 pt-2
          ">

            <span className="
              text-xs font-medium
              text-slate-600
            ">
              Total reported users
            </span>

            <span className="
              text-lg font-bold
              text-slate-900
              tabular-nums
            ">
              {numberFormatter.format(
                validReport.reportedUsers,
              )}
            </span>

          </div>

          {/* =================================
              Bottom-Aligned Reporting Notes
              ================================= */}

          <div className="mt-auto pt-3">

            <div className="
              space-y-1 border-t
              border-slate-100 pt-3
              text-[10px] leading-relaxed
              text-slate-500
            ">

              <p>
                Engagement is calculated within
                the reported Copilot population
                over the 90-day reporting period.
              </p>

              <p>
                Inactive reported users do not
                represent unused licenses or
                inactive employees across the
                organization.
              </p>

            </div>

          </div>

        </>

      )}

    </section>
  );
}

/* =========================================
   Design and Data Integrity Notes

   - Minimum card height: 460px.
   - Compact donut plotting height: 200px.
   - Responsive side-by-side metric cards.
   - Reduced internal spacing.
   - Bottom-aligned reporting notes.
   - Subtle teal hover glow.
   - Smooth 300ms transitions.
   - Reduced-motion transition support.
   - Uses validated aggregate report counts.
   - Preserves genuine zero counts.
   - Rejects inconsistent populations.
   - Enforces minimum group size of 10.
   - Preserves backend privacy controls.
   - No mock data.
   - No employee-level information.
   - No additional API requests.

   ========================================= */
