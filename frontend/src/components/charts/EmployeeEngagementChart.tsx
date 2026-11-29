
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  EngagementLevel,
  EmployeeEngagementItem,
} from "../../types/employeeAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface EmployeeEngagementChartProps {
  data: EmployeeEngagementItem[];
  isIllustrative?: boolean;
}

/* =========================================
   Engagement Display Configuration
   ========================================= */

const engagementConfig: Record<
  EngagementLevel,
  {
    label: string;
    color: string;
  }
> = {
  high: {
    label: "High",
    color: "#2563EB",
  },
  moderate: {
    label: "Moderate",
    color: "#0D9488",
  },
  low: {
    label: "Low",
    color: "#F59E0B",
  },
  inactive: {
    label: "Inactive",
    color: "#DDE4ED",
  },
};

const engagementOrder: EngagementLevel[] = [
  "high",
  "moderate",
  "low",
  "inactive",
];

/* =========================================
   AI Usage Pulse - Employee Engagement
   ========================================= */

export default function EmployeeEngagementChart({
  data,
  isIllustrative = false,
}: EmployeeEngagementChartProps) {

  /* Validate Incoming Backend Data */

  const isValidData = data.every(
    (item) =>
      engagementOrder.includes(item.level) &&
      Number.isSafeInteger(item.employeeCount) &&
      item.employeeCount >= 0
  );

  /* Prepare Dynamic Chart Data */

  const chartData = engagementOrder.map((level) => ({
    level,

    name: engagementConfig[level].label,

    color: engagementConfig[level].color,

    value: data
      .filter((item) => item.level === level)
      .reduce(
        (sum, item) =>
          sum + item.employeeCount,
        0
      ),
  }));

  /* Calculate Total Employees */

  const totalEmployees = chartData.reduce(
    (sum, item) => sum + item.value,
    0
  );

  /* Calculate Dynamic Percentages */

  const getPercentage = (value: number) =>
    totalEmployees > 0
      ? (value / totalEmployees) * 100
      : 0;

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* =================================
          Chart Heading
          ================================= */}

      <div className="mb-2">

        <h2
          className="
            text-[15px] font-bold
            leading-snug text-slate-900
          "
        >
          Employee Engagement Distribution
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Employee activity segmentation
        </p>

        {isIllustrative && (
          <span
            className="
              mt-2 inline-flex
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

      {!isValidData || totalEmployees === 0 ? (

        <div
          className="
            flex min-h-[230px] flex-1
            items-center justify-center
            text-center text-xs text-slate-500
          "
        >
          {!isValidData
            ? "Employee engagement data is invalid."
            : "No employee engagement data available."}
        </div>

      ) : (

        <div
          className="
            flex min-w-0 flex-1
            flex-col justify-center
          "
        >

          {/* =================================
              Compact Dynamic Donut Chart
              ================================= */}

          <div
            className="
              relative mx-auto h-[160px]
              w-full max-w-[220px]
              min-w-0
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
                  innerRadius="61%"
                  outerRadius="92%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  animationDuration={700}
                  isAnimationActive={true}
                >

                  {chartData.map((item) => (
                    <Cell
                      key={item.level}
                      fill={item.color}
                    />
                  ))}

                </Pie>

                {/* Interactive Tooltip */}

                <Tooltip
                  formatter={(value, name) => [
                    `${Number(value).toLocaleString("en-US")} (${getPercentage(Number(value)).toFixed(1)}%)`,
                    name,
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "8px",
                    fontSize: "11px",
                  }}
                />

              </PieChart>
            </ResponsiveContainer>

            {/* Center Employee Count */}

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
                  text-xl font-bold
                  tracking-tight text-slate-900
                  tabular-nums
                "
              >
                {totalEmployees.toLocaleString("en-US")}
              </span>

              <span className="mt-0.5 text-[10px] text-slate-500">
                Employees
              </span>

            </div>

          </div>

          {/* =================================
              Compact Dynamic Legend
              ================================= */}

          <div className="mt-2 space-y-2">

            {chartData.map((item) => (

              <div
                key={item.level}
                className="
                  flex items-center
                  justify-between gap-2
                "
              >

                <div
                  className="
                    flex min-w-0
                    items-center gap-2
                  "
                >

                  <span
                    className="
                      h-2.5 w-2.5 shrink-0
                      rounded-sm
                    "
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span
                    className="
                      text-[11px] font-medium
                      text-slate-700
                    "
                  >
                    {item.name}
                  </span>

                </div>

                <div
                  className="
                    flex shrink-0
                    items-center gap-2
                  "
                >

                  <span
                    className="
                      text-[11px] text-slate-600
                      tabular-nums
                    "
                  >
                    {item.value.toLocaleString("en-US")}
                  </span>

                  <span
                    className="
                      w-9 text-right
                      text-[11px] font-bold
                      text-slate-900 tabular-nums
                    "
                  >
                    {Math.round(
                      getPercentage(item.value)
                    )}
                    %
                  </span>

                </div>

              </div>

            ))}

          </div>

        </div>
      )}

    </section>
  );
}
