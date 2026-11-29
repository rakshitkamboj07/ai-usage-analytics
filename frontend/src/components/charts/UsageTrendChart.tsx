
import { useId } from "react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* =========================================
   AI Usage Pulse - Usage Trend Data Model
   ========================================= */

export interface UsageTrendPoint {
  month: string;
  users: number;
}

interface UsageTrendChartProps {
  data: UsageTrendPoint[];
  year: number;
  isIllustrative?: boolean;
}

/* =========================================
   AI Usage Trend Chart
   ========================================= */

export default function UsageTrendChart({
  data,
  year,
  isIllustrative = true,
}: UsageTrendChartProps) {
  const gradientId = useId();

  return (
    <section
      className="
        flex h-[300px] min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-3 flex shrink-0 flex-wrap
          items-start justify-between gap-2
        "
      >
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            AI Usage Trend ({year})
          </h2>

          <p className="mt-1 text-xs text-[#475569]">
            Monthly active Copilot users
            {isIllustrative ? " (Illustrative)" : ""}
          </p>
        </div>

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
          Dynamic Area Chart

          Automatically adjusts to available
          card height and incoming data.
          ================================= */}

      <div
        className="
          relative min-h-0 min-w-0
          w-full flex-1
        "
      >
        {data.length === 0 ? (
          <div
            className="
              flex h-full items-center
              justify-center text-sm
              text-slate-500
            "
          >
            No usage data available.
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={data}
              margin={{
                top: 8,
                right: 10,
                left: 0,
                bottom: 4,
              }}
            >
              {/* =================================
                  Purple Gradient
                  ================================= */}

              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <stop
                    offset="0%"
                    stopColor="#4F46E5"
                    stopOpacity={0.28}
                  />

                  <stop
                    offset="100%"
                    stopColor="#4F46E5"
                    stopOpacity={0.05}
                  />
                </linearGradient>
              </defs>

              {/* =================================
                  Horizontal Grid Lines
                  ================================= */}

              <CartesianGrid
                stroke="#E2E8F0"
                vertical={false}
              />

              {/* =================================
                  Month Labels
                  ================================= */}

              <XAxis
                dataKey="month"
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={8}
                height={28}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
              />

              {/* =================================
                  Dynamic User Count Axis
                  ================================= */}

              <YAxis
                domain={[
                  0,
                  (dataMax: number) =>
                    Math.max(
                      1000,
                      Math.ceil(dataMax / 200) * 200
                    ),
                ]}
                tickCount={6}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={45}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  Number(value).toLocaleString("en-US")
                }
              />

              {/* =================================
                  Interactive Tooltip
                  ================================= */}

              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  fontSize: "12px",
                  boxShadow:
                    "0 4px 15px rgba(15,23,42,0.08)",
                }}
                formatter={(value) => [
                  Number(value).toLocaleString("en-US"),
                  "Active users",
                ]}
              />

              {/* =================================
                  Dynamic Usage Trend
                  ================================= */}

              <Area
                type="linear"
                dataKey="users"
                name="Active Users"
                stroke="#4338CA"
                strokeWidth={2.4}
                fill={`url(#${gradientId})`}
                animationDuration={700}
                isAnimationActive={true}
                dot={{
                  r: 3,
                  fill: "#6366F1",
                  stroke: "#4338CA",
                  strokeWidth: 1.3,
                }}
                activeDot={{
                  r: 5,
                  fill: "#4338CA",
                  stroke: "#FFFFFF",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
