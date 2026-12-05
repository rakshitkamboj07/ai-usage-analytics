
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
        @container flex min-h-[400px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* =================================
          Chart Heading
          ================================= */}

      <div className="mb-4">

        <h2 className="
          text-[15px] font-bold
          text-slate-900
        ">
          Copilot User Engagement
        </h2>

        <p className="
          mt-1 text-xs text-slate-500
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
            items-center justify-center
            px-4 text-center text-sm
            text-slate-500
          "
        >
          {unavailableReason ??
            "Verified Copilot engagement data is unavailable."}
        </div>

      ) : (

        <>

          {/* =================================
              Donut and Legend Layout
              ================================= */}

          <div className="
            grid min-w-0 flex-1
            grid-cols-1 items-center gap-6
            @min-[500px]:grid-cols-2
          ">

            {/* =================================
                Donut Chart
                ================================= */}

            <div className="
              relative h-[240px]
              w-full min-w-0
            ">

              <ResponsiveContainer
                width="100%"
                height={240}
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

                      border:
                        "1px solid #D7E0ED",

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
                  Center Adoption Percentage
                  ================================= */}

              <div className="
                pointer-events-none
                absolute inset-0 flex
                flex-col items-center
                justify-center
              ">

                <span className="
                  text-3xl font-bold
                  tracking-tight
                  text-slate-900
                  tabular-nums
                ">
                  {activePercentage !== null
                    ? `${percentageFormatter.format(activePercentage)}%`
                    : "—"}
                </span>

                <span className="
                  mt-1 text-xs
                  text-slate-500
                ">
                  Active users
                </span>

              </div>

            </div>

            {/* =================================
                Engagement Legend
                ================================= */}

            <div className="
              min-w-0 space-y-4
            ">

              {chartData.map((item) => (

                <div
                  key={item.id}
                  className="
                    rounded-lg border
                    border-slate-100
                    bg-slate-50 p-3
                  "
                >

                  <div className="
                    flex items-center gap-2
                  ">

                    <span
                      aria-hidden="true"
                      className="
                        h-3 w-3 shrink-0
                        rounded-full
                      "
                      style={{
                        backgroundColor:
                          item.color,
                      }}
                    />

                    <span className="
                      text-xs font-medium
                      text-slate-600
                    ">
                      {item.name}
                    </span>

                  </div>

                  <div className="
                    mt-2 flex items-center
                    justify-between gap-3
                  ">

                    <span className="
                      text-2xl font-bold
                      text-slate-900
                      tabular-nums
                    ">
                      {numberFormatter.format(
                        item.value,
                      )}
                    </span>

                    <span
                      className="
                        text-sm font-semibold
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

              {/* Total Reported Users */}

              <div className="
                flex items-center
                justify-between gap-3
                border-t border-slate-200
                pt-3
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

            </div>

          </div>

          {/* =================================
              Reporting Limitations
              ================================= */}

          <div className="
            mt-4 space-y-1
            border-t border-slate-100
            pt-3 text-[11px]
            leading-relaxed text-slate-500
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

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses validated aggregate report counts.
   - Preserves genuine zero counts.
   - Rejects inconsistent populations.
   - Enforces minimum group size of 10.
   - Preserves backend privacy controls.
   - No mock data.
   - No employee-level information.
   - No additional API requests.

   ========================================= */
