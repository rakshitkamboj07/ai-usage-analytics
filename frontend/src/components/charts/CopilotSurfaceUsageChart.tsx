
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
  CopilotSurfaceUsageItem,
} from "../../types/copilotChat.types";

interface CopilotSurfaceUsageChartProps {
  data: CopilotSurfaceUsageItem[];
  annualPeriodLabel: string;
  recentPeriodLabel: string;
  isIllustrative?: boolean;
}

export default function CopilotSurfaceUsageChart({
  data,
  annualPeriodLabel,
  recentPeriodLabel,
  isIllustrative = false,
}: CopilotSurfaceUsageChartProps) {

  /* Sort without modifying original data */

  const chartData = [...data].sort(
    (a, b) =>
      b.annualActiveUsers - a.annualActiveUsers
  );

  const formatNumber = (value: number) =>
    value.toLocaleString("en-US");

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
          <h2 className="text-[15px] font-bold
            text-slate-900">
            Where People Use Copilot
          </h2>

          <p className="mt-1 text-xs
            leading-relaxed text-slate-500">
            Annual and recent active users
            across Copilot surfaces.
          </p>
        </div>

        {isIllustrative && (
          <span className="rounded-md border
            border-amber-200 bg-amber-50
            px-2 py-1 text-[10px]
            font-medium text-amber-700">
            Illustrative
          </span>
        )}

      </div>

      {/* Dynamic Horizontal Bar Chart */}

      <div className="w-full min-w-0"
        style={{
          height: Math.max(
            280,
            chartData.length * 25 + 55
          ),
        }}
      >

        {chartData.length === 0 ? (

          <div className="flex h-full
            items-center justify-center
            text-sm text-slate-500">
            No surface usage data available.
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
                right: 12,
                left: 0,
                bottom: 5,
              }}
              barGap={2}
              barCategoryGap="20%"
            >

              <CartesianGrid
                horizontal={false}
                stroke="#E2E8F0"
              />

              <XAxis
                type="number"
                domain={[0, "auto"]}
                allowDecimals={false}
                tickLine={false}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={formatNumber}
              />

              <YAxis
                type="category"
                dataKey="surfaceName"
                width={125}
                interval={0}
                tickLine={false}
                axisLine={false}
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  String(value).length > 24
                    ? `${String(value).slice(0, 22)}...`
                    : String(value)
                }
              />

              <Tooltip
                formatter={(value, name) => [
                  formatNumber(Number(value)),
                  name,
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  fontSize: "11px",
                  padding: "8px 12px",
                }}
                cursor={{
                  fill: "#F1F5F9",
                }}
              />

              <Legend
                verticalAlign="top"
                align="center"
                iconType="square"
                iconSize={9}
                wrapperStyle={{
                  fontSize: "10px",
                  paddingBottom: "12px",
                }}
              />

              {/* Annual Active Users */}

              <Bar
                dataKey="annualActiveUsers"
                name={annualPeriodLabel}
                fill="#C8DFE1"
                stroke="#82B7BB"
                strokeWidth={0.7}
                radius={[0, 2, 2, 0]}
                maxBarSize={11}
                animationDuration={700}
              />

              {/* Recently Active Users */}

              <Bar
                dataKey="recentActiveUsers"
                name={recentPeriodLabel}
                fill="#0E7078"
                radius={[0, 2, 2, 0]}
                maxBarSize={11}
                animationDuration={700}
              />

            </BarChart>

          </ResponsiveContainer>

        )}

      </div>
    </section>
  );
}
