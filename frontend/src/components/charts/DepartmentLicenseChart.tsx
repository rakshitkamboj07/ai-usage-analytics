
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import type {
  DepartmentLicenseItem,
} from "../../types/department.types";

interface DepartmentLicenseChartProps {
  data: DepartmentLicenseItem[];
  isIllustrative?: boolean;
}

export default function DepartmentLicenseChart({
  data,
  isIllustrative = false,
}: DepartmentLicenseChartProps) {
  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 shadow-sm
      "
    >
      {/* Chart Heading */}

      <div className="mb-4 flex flex-wrap
        items-start justify-between gap-2">

        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Department-wise License Allocation
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Assigned vs. active licenses by department
          </p>
        </div>

        {isIllustrative && (
          <span className="
            rounded-md border border-amber-200
            bg-amber-50 px-2 py-1
            text-[10px] font-medium text-amber-700
          ">
            Illustrative
          </span>
        )}
      </div>

      {/* Dynamic Grouped Bar Chart */}

      <div className="h-[244px] w-full min-w-0">
        {data.length === 0 ? (
          <div className="flex h-full items-center
            justify-center text-sm text-slate-500">
            No department license data available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              barGap={4}
              barCategoryGap="20%"
              margin={{
                top: 5,
                right: 8,
                left: 0,
                bottom: 5,
              }}
            >
              <CartesianGrid
                vertical={false}
                stroke="#E2E8F0"
              />

              <XAxis
                dataKey="department"
                tick={{ fontSize: 10, fill: "#475569" }}
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
                tickMargin={8}
                minTickGap={5}
              />

              <YAxis
                allowDecimals={false}
                domain={[0, "auto"]}
                tick={{ fontSize: 10, fill: "#64748B" }}
                axisLine={false}
                tickLine={false}
                width={35}
              />

              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #D7E0ED",
                  fontSize: "12px",
                }}
              />

              <Legend
                verticalAlign="top"
                align="right"
                iconType="square"
                iconSize={9}
                wrapperStyle={{
                  fontSize: "11px",
                  paddingBottom: "12px",
                }}
              />

              <Bar
                dataKey="assigned"
                name="Assigned"
                fill="#2563EB"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                animationDuration={700}
              />

              <Bar
                dataKey="active"
                name="Active"
                fill="#0D9488"
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                animationDuration={700}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
