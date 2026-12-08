/* =========================================
   AI Usage Pulse
   User Activity Distribution Chart
   ========================================= */

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";

import {
  UsersRound,
  Info,
  AlertCircle,
  Loader2,
} from "lucide-react";

import type {
  UserActivityChartProps,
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

export default function UserActivityChart({
  data,
  status,
  periodStart,
  periodEnd,
}: UserActivityChartProps) {

  const chartData = data.map((item) => ({
    ...item,
  }));

  const hasAvailableData = chartData.some(
    (item) => item.value !== null,
  );

  const hasUnavailableData = chartData.some(
    (item) => item.value === null,
  );

  return (
    <section
      className="
        min-w-0 w-full rounded-xl
        border border-slate-200
        bg-white p-5 shadow-sm
        transition-shadow duration-200
        hover:shadow-md
      "
      aria-label="User activity distribution"
    >

      {/* =================================
          Chart Header
          ================================= */}

      <div className="flex items-start gap-3">

        <div
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-sky-50
            text-sky-600
          "
        >
          <UsersRound size={22} />
        </div>

        <div className="min-w-0">

          <h2
            className="
              text-base font-semibold
              text-slate-900
            "
          >
            User Activity Distribution
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Microsoft 365 Copilot engagement
          </p>

        </div>

      </div>

      {/* =================================
          Reporting Period
          ================================= */}

      <div
        className="
          mt-4 border-t border-slate-100
          pt-3 text-xs text-slate-500
        "
      >
        Reporting period:{" "}
        {formatDate(periodStart)}
        {" – "}
        {formatDate(periodEnd)}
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
            className="animate-spin text-teal-600"
          />

          Loading user analytics...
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
          <Info size={28} className="text-slate-400" />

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
            Unable to load user analytics.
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
              User activity data is unavailable
            </p>

            <p className="text-xs text-slate-500">
              Data may be unavailable or
              restricted by privacy controls.
            </p>
          </div>
        )}

      {/* =================================
          Dynamic Recharts Bar Chart
          ================================= */}

      {status === "success" &&
        hasAvailableData && (
          <>
            <div className="mt-4 h-[200px] w-full">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={chartData}
                  margin={{
                    top: 25,
                    right: 15,
                    left: 0,
                    bottom: 10,
                  }}
                  barCategoryGap="35%"
                >

                  <CartesianGrid
                    strokeDasharray="4 4"
                    stroke="#E2E8F0"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#64748B",
                      fontSize: 12,
                    }}
                  />

                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "#64748B",
                      fontSize: 11,
                    }}
                    domain={[0, "auto"]}
                  />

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

                  <Bar
                    dataKey="value"
                    name="Users"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={90}
                    animationDuration={600}
                  >

                    {chartData.map((item) => (
                      <Cell
                        key={item.name}
                        fill={item.color}
                      />
                    ))}

                    <LabelList
                      dataKey="value"
                      position="top"
                      fill="#334155"
                      fontSize={12}
                      fontWeight={600}
                    />

                  </Bar>

                </BarChart>
              </ResponsiveContainer>

            </div>

            {/* =============================
                Chart Legend
                ============================= */}

            <div
              className="
                mt-3 flex flex-wrap
                items-center justify-center
                gap-5
              "
            >

              {chartData.map((item) => (
                <div
                  key={item.name}
                  className="
                    flex items-center gap-2
                    text-xs text-slate-600
                  "
                >
                  <span
                    className="h-3 w-3 rounded-sm"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span>
                    {item.name}
                    {item.value === null
                      ? " (N/A)"
                      : ""}
                  </span>
                </div>
              ))}

            </div>

            {/* =============================
                Partial Availability Notice
                ============================= */}

            {hasUnavailableData && (
              <p
                className="
                  mt-4 rounded-lg bg-amber-50
                  p-3 text-xs text-amber-700
                "
              >
                Some user activity metrics are
                unavailable. Missing values are
                not treated as zero.
              </p>
            )}

          </>
        )}

      {/* =================================
          Chart Footer
          ================================= */}

      <div
        className="
          mt-5 flex items-start gap-2
          rounded-lg bg-slate-50
          px-3 py-3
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
            Inactive users represent reported
            Copilot users without recorded activity
            during the reporting period.
          </p>
        </div>
      </div>

    </section>
  );
}