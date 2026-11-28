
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
  CopilotEngagementItem,
} from "../../types/copilotChat.types";

interface CopilotEngagementChartProps {
  data: CopilotEngagementItem[];
  periodLabel: string;
  isIllustrative?: boolean;
}

export default function CopilotEngagementChart({
  data,
  periodLabel,
  isIllustrative = false,
}: CopilotEngagementChartProps) {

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
            Engagement Segments
          </h2>

          <p className="mt-1 text-xs
            leading-relaxed text-slate-500">
            Users and submitted prompts by
            engagement segment ({periodLabel}).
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

      {/* Dynamic Chart */}

      <div className="h-[280px] w-full min-w-0">

        {data.length === 0 ? (

          <div className="flex h-full
            items-center justify-center
            text-sm text-slate-500">
            No engagement data available.
          </div>

        ) : (

          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart
              data={data}
              margin={{
                top: 10,
                right: 5,
                left: 0,
                bottom: 5,
              }}
              barGap={4}
              barCategoryGap="20%"
            >

              <CartesianGrid
                vertical={false}
                stroke="#E2E8F0"
              />

              <XAxis
                dataKey="segment"
                tickLine={false}
                tickMargin={8}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
              />

              {/* Left Axis - Users */}

              <YAxis
                yAxisId="users"
                orientation="left"
                domain={[0, "auto"]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={42}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={formatNumber}
              />

              {/* Right Axis - Prompts */}

              <YAxis
                yAxisId="prompts"
                orientation="right"
                domain={[0, "auto"]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={55}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={formatNumber}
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
                  fontSize: "12px",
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
                  fontSize: "11px",
                  paddingBottom: "12px",
                }}
              />

              {/* Users Bar */}

              <Bar
                yAxisId="users"
                dataKey="users"
                name="Users"
                fill="#0E7078"
                radius={[3, 3, 0, 0]}
                maxBarSize={30}
                animationDuration={700}
              />

              {/* Prompts Bar */}

              <Bar
                yAxisId="prompts"
                dataKey="prompts"
                name="Prompts"
                fill="#B77912"
                radius={[3, 3, 0, 0]}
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
