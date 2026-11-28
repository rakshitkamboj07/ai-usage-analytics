
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* =========================================
   AI Usage Pulse - Dynamic Donut Chart
   ========================================= */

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

export default function DonutChart({
  data,
  totalUsers,
  isIllustrative = true,
}: UsageMixChartProps) {

  /* Calculate total usage */

  const total = data.reduce(
    (sum, item) => sum + item.value,
    0
  );

  /* Calculate dynamic percentages */

  const chartData = data.map((item) => ({
    ...item,
    percentage:
      total > 0
        ? (item.value / total) * 100
        : 0,
  }));

  return (
    <section
      className="
        @container flex min-w-0
        min-h-[300px] flex-col
        rounded-xl
        border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* =================================
          Chart Header
          ================================= */}

      <div
        className="
          mb-3 flex flex-wrap
          items-start justify-between gap-2
        "
      >
        <h2 className="text-base font-bold text-[#0F172A]">
          Overall AI Usage Mix
        </h2>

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
          Empty State
          ================================= */}

      {total <= 0 ? (
        <div
          className="
            flex min-h-0 flex-1
            items-center justify-center
            text-sm text-slate-500
          "
        >
          No usage data available.
        </div>
      ) : (
        <div
          className="
            grid min-h-0 flex-1
            grid-cols-1 items-center gap-4
            @min-[360px]:grid-cols-[1fr_1.15fr]
          "
        >
          {/* =================================
              Dynamic Donut Chart
              ================================= */}

          <div
            className="
              relative h-[210px]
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
                  innerRadius="59%"
                  outerRadius="88%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={1.5}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  isAnimationActive={true}
                  animationDuration={700}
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
                  formatter={(value) => [
                    `${(
                      (Number(value) / total) * 100
                    ).toFixed(1)}%`,
                    "Usage share",
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    boxShadow:
                      "0 4px 15px rgba(15,23,42,0.08)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* =================================
                Center User Count
                ================================= */}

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
                  text-slate-900
                  tabular-nums
                "
              >
                {totalUsers.toLocaleString("en-US")}
              </span>

              <span
                className="
                  mt-0.5 text-[11px]
                  text-slate-500
                "
              >
                Users
              </span>
            </div>
          </div>

          {/* =================================
              Dynamic Chart Legend
              ================================= */}

          <div className="min-w-0 space-y-4">
            {chartData.map((item) => (
              <div
                key={item.name}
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
                      rounded-full
                    "
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <span
                    className="
                      text-xs font-medium
                      leading-relaxed
                      text-slate-700
                    "
                  >
                    {item.name}
                  </span>
                </div>

                <span
                  className="
                    shrink-0 text-xs
                    font-bold text-slate-900
                    tabular-nums
                  "
                >
                  {Number(
                    item.percentage.toFixed(1)
                  )}
                  %
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
