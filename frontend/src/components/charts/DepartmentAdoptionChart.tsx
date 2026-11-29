
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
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
            Department-wise AI Adoption
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            AI adoption across departments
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

      {/* Dynamic Horizontal Bar Chart */}

      <div
        className="w-full min-w-0"
        style={{
          height: Math.max(240, data.length * 34 + 40),
        }}
      >
        {data.length === 0 ? (
          <div className="flex h-full items-center
            justify-center text-sm text-slate-500">
            No department adoption data available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{
                top: 5,
                right: 35,
                left: 0,
                bottom: 5,
              }}
            >
              <CartesianGrid
                horizontal={false}
                stroke="#E2E8F0"
              />

              <XAxis
                type="number"
                domain={[0, 100]}
                ticks={[0, 20, 40, 60, 80, 100]}
                tickFormatter={(value) => `${value}%`}
                tick={{ fontSize: 10, fill: "#64748B" }}
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
              />

              <YAxis
                type="category"
                dataKey="department"
                width={85}
                tick={{ fontSize: 11, fill: "#475569" }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                formatter={(value) => [
                  `${Number(value)}%`,
                  "Adoption rate",
                ]}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #D7E0ED",
                  fontSize: "12px",
                }}
              />

              <Bar
                dataKey="adoptionRate"
                name="Adoption Rate"
                fill="#2563EB"
                barSize={20}
                radius={[0, 4, 4, 0]}
                animationDuration={700}
              >
                <LabelList
                  dataKey="adoptionRate"
                  position="right"
                  formatter={(value) => `${value}%`}
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    fill: "#334155",
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
