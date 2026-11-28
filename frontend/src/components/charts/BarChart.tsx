
import {
  BarChart as RechartsBarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";

export interface PlatformUsageItem {
  id: string;
  name: string;
  users: number;
  color: string;
}

interface BarChartProps {
  data: PlatformUsageItem[];
  isIllustrative?: boolean;
}

export default function BarChart({
  data,
  isIllustrative = true,
}: BarChartProps) {
  return (
    <section
      className="
        h-full min-w-0 rounded-xl
        border border-[#D7E0ED]
        bg-white p-5 shadow-sm
      "
    >
      {/* Chart Heading */}

      <div className="mb-5 flex flex-wrap
        items-start justify-between gap-2">

        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Platform Comparison
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Active users
            {isIllustrative ? " (Illustrative)" : ""}
          </p>
        </div>

        {isIllustrative && (
          <span className="rounded-md border border-amber-200
            bg-amber-50 px-2 py-1 text-[10px]
            font-medium text-amber-700">
            Illustrative
          </span>
        )}
      </div>

      {/* Dynamic Bar Chart */}

      <div className="h-[220px] w-full min-w-0">

        {data.length === 0 ? (
          <div className="flex h-full items-center
            justify-center text-sm text-slate-500">
            No platform usage data available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">

            <RechartsBarChart
              data={data}
              margin={{
                top: 25,
                right: 5,
                left: 5,
                bottom: 15,
              }}
              barCategoryGap="25%"
            >

              <CartesianGrid
                stroke="#E2E8F0"
                vertical={false}
              />

              <XAxis
                dataKey="name"
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
                interval={0}
                tickMargin={10}
                height={42}
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
              />

              <YAxis
                hide={true}
                allowDecimals={false}
                domain={[
                  0,
                  (dataMax: number) =>
                    Math.max(
                      100,
                      Math.ceil((dataMax * 1.15) / 100) * 100
                    ),
                ]}
              />

              <Tooltip
                cursor={{
                  fill: "rgba(148,163,184,0.08)",
                }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "10px",
                  padding: "12px",
                }}
                formatter={(value) => [
                  Number(value).toLocaleString("en-US"),
                  "Active users",
                ]}
              />

              <Bar
                dataKey="users"
                maxBarSize={55}
                radius={[5, 5, 0, 0]}
                isAnimationActive={true}
                animationDuration={700}
              >

                {data.map((item) => (
                  <Cell
                    key={item.id}
                    fill={item.color}
                  />
                ))}

                <LabelList
                  dataKey="users"
                  position="top"
                  fill="#0F172A"
                  fontSize={12}
                  fontWeight={700}
                />

              </Bar>

            </RechartsBarChart>

          </ResponsiveContainer>
        )}

      </div>
    </section>
  );
}
