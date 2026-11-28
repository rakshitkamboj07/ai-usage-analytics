
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  LicenseActivitySummary,
} from "../../types/licenseAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface LicenseUtilizationDonutChartProps {
  data: LicenseActivitySummary | null;
  isIllustrative?: boolean;
}

/* =========================================
   License Utilization Donut Chart
   ========================================= */

export default function LicenseUtilizationDonutChart({
  data,
  isIllustrative = false,
}: LicenseUtilizationDonutChartProps) {

  /* Dynamic License Metrics */

  const totalLicenses = data?.assignedLicenses ?? 0;

  const activeLicenses = data?.activeLicenses ?? 0;

  const inactiveLicenses = data?.inactiveLicenses ?? 0;

  /* Validate Backend Data */

  const isValidData =
    data !== null &&
    [
      totalLicenses,
      activeLicenses,
      inactiveLicenses,
    ].every(
      (value) =>
        Number.isInteger(value) && value >= 0
    ) &&
    activeLicenses + inactiveLicenses === totalLicenses;

  /* Dynamic Utilization Rate */

  const utilizationRate =
    isValidData && totalLicenses > 0
      ? (activeLicenses / totalLicenses) * 100
      : 0;

  /* Dynamic Chart Data */

  const chartData = [
    {
      name: "Active Licenses",
      value: activeLicenses,
      color: "#2563EB",
    },
    {
      name: "Inactive Licenses",
      value: inactiveLicenses,
      color: "#DDE4ED",
    },
  ];

  return (
    <section
      className="
        @container flex h-full min-w-0
        flex-col rounded-xl
        border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-2
        "
      >
        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            License Utilization Overview
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Active vs. inactive assigned licenses
          </p>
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
          Empty or Invalid Data State
          ================================= */}

      {!isValidData || totalLicenses === 0 ? (

        <div
          className="
            flex min-h-[244px]
            items-center justify-center
            text-center text-sm text-slate-500
          "
        >
          {data !== null && !isValidData
            ? "License activity data is inconsistent."
            : "No license activity data available."}
        </div>

      ) : (

        <div
          className="
            grid min-h-[244px]
            grid-cols-1 items-center gap-4
            @min-[360px]:grid-cols-[1.1fr_1fr]
          "
        >

          {/* =================================
              Dynamic Donut Chart
              ================================= */}

          <div
            className="
              relative h-[220px]
              w-full min-w-0
            "
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>

                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="60%"
                  outerRadius="90%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                  animationDuration={700}
                  isAnimationActive={true}
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                {/* Interactive Tooltip */}

                <Tooltip
                  formatter={(value) => {
                    const count = Number(value);

                    const percentage =
                      (count / totalLicenses) * 100;

                    return [
                      `${count.toLocaleString("en-US")} (${percentage.toFixed(1)}%)`,
                      "Licenses",
                    ];
                  }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                  }}
                />

              </PieChart>
            </ResponsiveContainer>

            {/* Donut Center Content */}

            <div
              className="
                pointer-events-none
                absolute inset-0
                flex flex-col items-center
                justify-center
              "
            >
              <span
                className="
                  text-2xl font-bold
                  tracking-tight
                  text-slate-900 tabular-nums
                "
              >
                {Math.round(utilizationRate)}%
              </span>

              <span className="mt-1 text-[11px] text-slate-500">
                Utilization
              </span>
            </div>
          </div>

          {/* =================================
              Dynamic License Legend
              ================================= */}

          <div className="space-y-4">

            {chartData.map((item) => {

              const percentage =
                (item.value / totalLicenses) * 100;

              return (
                <div
                  key={item.name}
                  className="space-y-1"
                >
                  <div
                    className="
                      flex items-center
                      justify-between gap-2
                    "
                  >
                    <div className="flex min-w-0 items-center gap-2">

                      <span
                        className="
                          h-2.5 w-2.5 shrink-0
                          rounded-full
                        "
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      <span className="text-xs font-medium text-slate-600">
                        {item.name}
                      </span>

                    </div>

                    <span className="text-xs font-bold text-slate-900">
                      {Math.round(percentage)}%
                    </span>
                  </div>

                  <p
                    className="
                      pl-[18px] text-lg
                      font-bold text-slate-900
                      tabular-nums
                    "
                  >
                    {item.value.toLocaleString("en-US")}
                  </p>
                </div>
              );
            })}

            {/* Total Assigned Licenses */}

            <div
              className="
                flex items-center justify-between
                gap-2 border-t border-slate-200 pt-3
              "
            >
              <span className="text-xs text-slate-500">
                Total Assigned
              </span>

              <span className="text-sm font-bold text-slate-900">
                {totalLicenses.toLocaleString("en-US")}
              </span>
            </div>

          </div>
        </div>
      )}
    </section>
  );
}
