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
  PaidAppAdoptionItem,
} from "../../pages/copilot-paid/copilotPaid.types";

interface PaidAppAdoptionChartProps {
  data: PaidAppAdoptionItem[];
  reportingPeriod: string;
  isIllustrative?: boolean;
}

export default function PaidAppAdoptionChart({
  data,
  reportingPeriod,
  isIllustrative = false,
}: PaidAppAdoptionChartProps) {

  const chartData = [...data].sort(
    (a, b) => b.activeUsers - a.activeUsers
  );

  const chartHeight = Math.max(
    270,
    chartData.length * 25 + 35
  );

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-5 shadow-sm
      "
    >
      {/* Chart Header */}

      <div className="mb-5 flex flex-wrap
        items-start justify-between gap-2">

        <div>
          <h2 className="text-[15px] font-bold
            text-slate-900">
            App Adoption Among Paid Users
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Paid users with application activity
            during {reportingPeriod}.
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

      {/* Dynamic Chart */}

      {chartData.length === 0 ? (
        <div className="
          flex min-h-[270px] items-center
          justify-center text-sm text-slate-500
        ">
          No application adoption data available.
        </div>
      ) : (
        <div
          className="w-full min-w-0"
          style={{ height: chartHeight }}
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
                right: 20,
                left: 5,
                bottom: 5,
              }}
              barCategoryGap="20%"
            >
              <CartesianGrid
                stroke="#E2E8F0"
                horizontal={false}
              />

              <XAxis
                type="number"
                allowDecimals={false}
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
                tick={{
                  fontSize: 11,
                  fill: "#64748B",
                }}
              />

              <YAxis
                type="category"
                dataKey="appName"
                width={125}
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
              />

              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                formatter={(value) => [
                  Number(value).toLocaleString("en-US"),
                  "Active users",
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />

              <Bar
                dataKey="activeUsers"
                name="Active Users"
                fill="#0E7078"
                radius={[0, 4, 4, 0]}
                maxBarSize={19}
                animationDuration={700}
              />

            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}