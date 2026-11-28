import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface UsageMixItem {
  name: string;
  value: number;
  color: string;
}

interface UsageMixChartProps {
  data: UsageMixItem[];
  totalUsers: number;
  isIllustrative?: boolean;
}

export default function UsageMixChart({
  data,
  totalUsers,
  isIllustrative = true,
}: UsageMixChartProps) {
  const total = data.reduce(
    (sum, item) => sum + item.value,
    0
  );

  const chartData = data.map((item) => ({
    ...item,
    percentage:
      total > 0 ? (item.value / total) * 100 : 0,
  }));

  return (
    <section
      className="
        @container flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-6
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* Chart Heading */}
      <div
        className="
          mb-7 flex flex-wrap
          items-start justify-between gap-3
        "
      >
        <h2 className="text-lg font-bold text-[#0F172A]">
          Overall AI Usage Mix
        </h2>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2.5 py-1
              text-[11px] font-medium
              text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {total <= 0 ? (
        <div
          className="
            flex min-h-[320px] items-center
            justify-center text-sm text-slate-500
          "
        >
          No usage data available.
        </div>
      ) : (
        <div
          className="
            grid min-h-[320px]
            grid-cols-1 items-center gap-6
            @min-[420px]:grid-cols-[1fr_1fr]
          "
        >
          {/* Donut Chart */}
          <div className="relative h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="59%"
                  outerRadius="92%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={1.5}
                  stroke="#FFFFFF"
                  strokeWidth={1}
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

                <Tooltip
                  formatter={(value) => [
                    `${(
                      (Number(value) / total) * 100
                    ).toFixed(1)}%`,
                    "Usage share",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #D7E0ED",
                    backgroundColor: "#FFFFFF",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center User Count */}
            <div
              className="
                pointer-events-none
                absolute inset-0 flex flex-col
                items-center justify-center
              "
            >
              <span
                className="
                  text-3xl font-bold
                  tracking-tight text-[#0F172A]
                  tabular-nums
                "
              >
                {totalUsers.toLocaleString("en-US")}
              </span>

              <span className="mt-1 text-xs text-[#475569]">
                Users
              </span>
            </div>
          </div>

          {/* Chart Legend */}
          <div className="space-y-6">
            {chartData.map((item) => (
              <div
                key={item.name}
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span
                    className="
                      text-xs font-medium
                      leading-relaxed text-[#334155]
                    "
                  >
                    {item.name}
                  </span>
                </div>

                <span
                  className="
                    shrink-0 text-sm
                    font-bold text-[#0F172A]
                    tabular-nums
                  "
                >
                  {Number(item.percentage.toFixed(1))}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}