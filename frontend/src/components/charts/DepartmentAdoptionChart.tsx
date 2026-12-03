import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  DepartmentAdoptionItem,
} from "../../types/department.types";

interface DepartmentAdoptionChartProps {
  data: DepartmentAdoptionItem[];
  isIllustrative?: boolean;
}

export default function DepartmentAdoptionChart({
  data,
  isIllustrative = false,
}: DepartmentAdoptionChartProps) {

  const chartData = data
    .filter(
      (item) =>
        typeof item.adoptionRate === "number" &&
        Number.isFinite(item.adoptionRate) &&
        item.adoptionRate >= 0 &&
        item.adoptionRate <= 100
    )
    .sort(
      (a, b) => b.adoptionRate - a.adoptionRate
    );

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 shadow-sm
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
            Copilot Usage by Department
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Active Copilot users as a percentage
            of reported users
          </p>
        </div>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2 py-1
              text-[10px] font-medium text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {/* Department Usage Chart */}

      <div
        className="w-full min-w-0"
        style={{
          height: Math.max(
            280,
            chartData.length * 44 + 40
          ),
        }}
      >
        {chartData.length === 0 ? (
          <div
            className="
              flex h-full flex-col items-center
              justify-center gap-2 px-6 text-center
            "
          >
            <p className="text-sm font-medium text-slate-600">
              Department usage data unavailable
            </p>

            <p className="max-w-sm text-xs text-slate-400">
              Usage metrics may be unavailable from
              the source or restricted under the
              privacy policy.
            </p>
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{
                top: 5,
                right: 20,
                left: 5,
                bottom: 5,
              }}
            >
              <CartesianGrid
                horizontal={false}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />

              <XAxis
                type="number"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(value) => `${value}%`}
                tick={{
                  fontSize: 11,
                  fill: "#64748B",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                type="category"
                dataKey="department"
                width={110}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                formatter={(value) => [
                  `${Number(value).toFixed(1)}%`,
                  "Copilot usage",
                ]}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #D7E0ED",
                  fontSize: "12px",
                }}
              />

              <Bar
                dataKey="adoptionRate"
                name="Copilot Usage"
                fill="#60A5FA"
                barSize={28}
                radius={[5, 5, 5, 5]}
                animationDuration={700}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}