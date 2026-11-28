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
  CostCentrePromptItem,
} from "../../pages/copilot-paid/copilotPaid.types";

interface CostCentrePromptsChartProps {
  data: CostCentrePromptItem[];
  isIllustrative?: boolean;
}

export default function CostCentrePromptsChart({
  data,
  isIllustrative = false,
}: CostCentrePromptsChartProps) {

  const chartData = [...data]
    .sort(
      (a, b) => b.totalPrompts - a.totalPrompts
    )
    .map((item) => ({
      ...item,
      displayLabel:
        `${item.costCentre} (${item.seatsHeld})`,
    }));

  const chartHeight = Math.max(
    270,
    chartData.length * 25 + 35
  );

  return (
    <section className="
      flex h-full min-w-0 flex-col
      rounded-xl border border-[#D7E0ED]
      bg-white p-5 shadow-sm
    ">

      {/* Chart Header */}

      <div className="
        mb-5 flex flex-wrap
        items-start justify-between gap-2
      ">
        <div>
          <h2 className="
            text-[15px] font-bold text-slate-900
          ">
            Prompts by Cost Centre
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Total prompts across all applications;
            labels show seats held.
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

      {/* Dynamic Cost Centre Chart */}

      {chartData.length === 0 ? (
        <div className="
          flex min-h-[270px] items-center
          justify-center text-sm text-slate-500
        ">
          No cost centre data available.
        </div>
      ) : (
        <div
          className="w-full overflow-x-auto"
        >
          <div
            className="min-w-[420px] w-full"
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
                  left: 0,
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
                    fontSize: 10,
                    fill: "#64748B",
                  }}
                  tickFormatter={(value) =>
                    Number(value).toLocaleString("en-US")
                  }
                />

                <YAxis
                  type="category"
                  dataKey="displayLabel"
                  width={195}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  tick={{
                    fontSize: 10,
                    fill: "#475569",
                  }}
                />

                <Tooltip
                  cursor={{ fill: "#F1F5F9" }}
                  formatter={(value) => [
                    Number(value).toLocaleString("en-US"),
                    "Total prompts",
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />

                <Bar
                  dataKey="totalPrompts"
                  name="Total Prompts"
                  fill="#B77912"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={19}
                  animationDuration={700}
                />

              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}