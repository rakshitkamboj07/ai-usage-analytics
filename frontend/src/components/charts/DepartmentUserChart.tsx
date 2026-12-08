/* =========================================
   AI Usage Pulse
   Department-wise Copilot Users Chart
   ========================================= */

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LabelList,
} from "recharts";

import {
  Building2,
  Info,
  AlertCircle,
  Loader2,
} from "lucide-react";

import type {
  DepartmentUserChartProps,
} from "../../pages/users-departments/usersDepartments.types";

/* =========================================
   SECTION 01 - Date Formatting
   ========================================= */

function formatDate(value: string | null): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/* =========================================
   SECTION 02 - Main Chart Component
   ========================================= */

export default function DepartmentUserChart({
  data,
  status,
  periodStart,
  periodEnd,
}: DepartmentUserChartProps) {

  /* =======================================
     Prepare Dynamic Chart Data
     ======================================= */

  const chartData = data
    .filter(
      (item) =>
        item.reportedUsers !== null ||
        item.activeUsers !== null,
    )
    .map((item) => ({
      ...item,
    }));

  const hasAvailableData = chartData.length > 0;

  const hasReportedData = chartData.some(
    (item) => item.reportedUsers !== null,
  );

  const hasActiveData = chartData.some(
    (item) => item.activeUsers !== null,
  );

  const hasMissingReportedData = chartData.some(
    (item) => item.reportedUsers === null,
  );

  const hasMissingActiveData = chartData.some(
    (item) => item.activeUsers === null,
  );

  /* =======================================
     Compact Dynamic Chart Height

     Height automatically increases when
     additional departments become available.
     ======================================= */

  const chartHeight = Math.max(
    200,
    chartData.length *
      (hasReportedData && hasActiveData ? 65 : 45) +
      50,
  );

  /* =======================================
     Render Chart Card
     ======================================= */

  return (
    <section
      className="
        min-w-0 w-full rounded-xl
        border border-slate-200
        bg-white p-4 shadow-sm
        transition-shadow duration-200
        hover:shadow-md
      "
      aria-label="Department-wise Copilot users"
    >

      {/* =================================
          Chart Header
          ================================= */}

      <div className="flex items-start gap-3">

        <div
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-blue-50
            text-blue-600
          "
        >
          <Building2 size={22} />
        </div>

        <div className="min-w-0">

          <h2
            className="
              text-base font-semibold
              text-slate-900
            "
          >
            Department-wise Copilot Users
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Microsoft 365 Copilot department analytics
          </p>

        </div>

      </div>

      {/* =================================
          Reporting Period
          ================================= */}

      <div
        className="
          mt-3 border-t border-slate-100
          pt-2 text-xs text-slate-500
        "
      >
        Reporting period:{" "}
        {status === "success"
          ? formatDate(periodStart)
          : "N/A"}
        {" – "}
        {status === "success"
          ? formatDate(periodEnd)
          : "N/A"}
      </div>

      {/* =================================
          Loading State
          ================================= */}

      {status === "loading" && (
        <div
          className="
            flex h-[200px] items-center
            justify-center gap-2
            text-sm text-slate-500
          "
          role="status"
        >
          <Loader2
            size={20}
            className="animate-spin text-blue-600"
          />

          Loading department analytics...
        </div>
      )}

      {/* =================================
          Disabled State
          ================================= */}

      {status === "disabled" && (
        <div
          className="
            flex h-[200px] flex-col
            items-center justify-center
            gap-3 text-center
          "
        >
          <Info
            size={28}
            className="text-slate-400"
          />

          <p className="text-sm text-slate-500">
            Authorized analytics access is required.
          </p>
        </div>
      )}

      {/* =================================
          Error State
          ================================= */}

      {status === "error" && (
        <div
          className="
            flex h-[200px] flex-col
            items-center justify-center
            gap-3 text-center
          "
          role="alert"
        >
          <AlertCircle
            size={28}
            className="text-red-500"
          />

          <p className="text-sm text-slate-600">
            Unable to load department analytics.
          </p>
        </div>
      )}

      {/* =================================
          Unavailable Data State
          ================================= */}

      {status === "success" &&
        !hasAvailableData && (
          <div
            className="
              flex h-[200px] flex-col
              items-center justify-center
              gap-3 text-center
            "
          >
            <Info
              size={28}
              className="text-slate-400"
            />

            <p
              className="
                text-sm font-medium
                text-slate-600
              "
            >
              Department data is unavailable
            </p>

            <p className="text-xs text-slate-500">
              Department records may be unavailable
              or restricted by privacy controls.
            </p>
          </div>
        )}

      {/* =================================
          Department Summary
          ================================= */}

      {status === "success" &&
        hasAvailableData && (
          <>

            <div
              className="
                mt-3 grid grid-cols-1
                gap-2 sm:grid-cols-2
              "
            >

              {/* Available Departments */}

              <div
                className="
                  rounded-lg border border-slate-100
                  bg-slate-50 p-2
                "
              >
                <p className="text-xs text-slate-500">
                  Available Departments
                </p>

                <p
                  className="
                    mt-1 text-xl font-semibold
                    text-slate-900
                  "
                >
                  {chartData.length}
                </p>
              </div>

              {/* Active User Data Coverage */}

              <div
                className="
                  rounded-lg border border-slate-100
                  bg-slate-50 p-2
                "
              >
                <p className="text-xs text-slate-500">
                  Active User Data Coverage
                </p>

                <p
                  className="
                    mt-1 text-xl font-semibold
                    text-slate-900
                  "
                >
                  {hasActiveData
                    ? `${
                        chartData.filter(
                          (item) =>
                            item.activeUsers !== null,
                        ).length
                      } / ${chartData.length}`
                    : "N/A"}
                </p>
              </div>

            </div>

            {/* =============================
                Dynamic Horizontal Bar Chart
                ============================= */}

            <div
              className="mt-3 w-full"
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
                  margin={{
                    top: 5,
                    right: 40,
                    left: 10,
                    bottom: 5,
                  }}
                  barCategoryGap="30%"
                  barGap={4}
                >

                  {/* Chart Grid */}

                  <CartesianGrid
                    strokeDasharray="4 4"
                    stroke="#E2E8F0"
                    horizontal={false}
                  />

                  {/* Horizontal Axis */}

                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    domain={[0, "auto"]}
                    tick={{
                      fill: "#64748B",
                      fontSize: 11,
                    }}
                  />

                  {/* Department Names */}

                  <YAxis
                    type="category"
                    dataKey="department"
                    width={120}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#475569",
                      fontSize: 11,
                    }}
                    tickFormatter={(value: string) =>
                      value.length > 18
                        ? `${value.slice(0, 15)}...`
                        : value
                    }
                  />

                  {/* Interactive Tooltip */}

                  <Tooltip
                    cursor={{
                      fill: "#F1F5F9",
                    }}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #E2E8F0",
                      backgroundColor: "#FFFFFF",
                      boxShadow:
                        "0 4px 12px rgba(0,0,0,0.08)",
                      fontSize: "12px",
                    }}
                  />

                  {/* Chart Legend */}

                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    wrapperStyle={{
                      fontSize: "12px",
                      paddingTop: "8px",
                    }}
                  />

                  {/* Reported Copilot Users */}

                  {hasReportedData && (
                    <Bar
                      dataKey="reportedUsers"
                      name="Reported Users"
                      fill="#2563EB"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={28}
                      animationDuration={600}
                    >
                      <LabelList
                        dataKey="reportedUsers"
                        position="right"
                        fill="#334155"
                        fontSize={11}
                        fontWeight={600}
                      />
                    </Bar>
                  )}

                  {/* Active Copilot Users */}

                  {hasActiveData && (
                    <Bar
                      dataKey="activeUsers"
                      name="Active Users"
                      fill="#0D9488"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={28}
                      animationDuration={600}
                    >
                      <LabelList
                        dataKey="activeUsers"
                        position="right"
                        fill="#334155"
                        fontSize={11}
                        fontWeight={600}
                      />
                    </Bar>
                  )}

                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* =============================
                Data Availability Notice
                ============================= */}

            {(!hasActiveData ||
              hasMissingActiveData ||
              hasMissingReportedData) && (
              <div
                className="
                  mt-2 flex items-start gap-2
                  rounded-lg bg-amber-50 p-2
                  text-xs leading-relaxed
                  text-amber-700
                "
              >
                <Info
                  size={15}
                  className="mt-0.5 shrink-0"
                />

                <div className="space-y-1">

                  {!hasActiveData ? (
                    <p>
                      Department-level active user
                      counts are currently unavailable.
                      Only available reported user
                      counts are displayed.
                    </p>
                  ) : hasMissingActiveData ? (
                    <p>
                      Active user counts are
                      unavailable for some departments.
                    </p>
                  ) : null}

                  {hasMissingReportedData && (
                    <p>
                      Reported user counts are
                      unavailable for some departments.
                    </p>
                  )}

                  <p>
                    Missing values are not treated
                    as zero.
                  </p>

                </div>
              </div>
            )}

          </>
        )}

      {/* =================================
          Chart Footer
          ================================= */}

      <div
        className="
          mt-3 flex items-start gap-2
          rounded-lg bg-slate-50
          px-3 py-2
        "
      >
        <Info
          size={15}
          className="
            mt-0.5 shrink-0 text-slate-400
          "
        />

        <div
          className="
            space-y-1 text-[11px]
            leading-relaxed text-slate-500
          "
        >
          <p>
            Source: Microsoft Graph via FastAPI.
          </p>

          <p>
            Reported Copilot users do not represent
            total department headcount or assigned
            license seats.
          </p>

          <p>
            Department visibility is subject to
            backend privacy controls.
          </p>
        </div>
      </div>

    </section>
  );
}