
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
  UserPromptActivityItem,
} from "../../types/surfaceAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface Top15UsersChartProps {
  data: UserPromptActivityItem[];
  periodLabel: string;
  isIllustrative?: boolean;
}

/* =========================================
   AI Usage Pulse - Top 15 Users by Prompts
   ========================================= */

export default function Top15UsersChart({
  data,
  periodLabel,
  isIllustrative = false,
}: Top15UsersChartProps) {

  /* Validate Incoming Data */

  const isValidData = data.every(
    (user) =>
      Number.isSafeInteger(user.promptCount) &&
      user.promptCount >= 0
  );

  /* Dynamic Ranking */

  const chartData = isValidData
    ? data
        .filter((user) => user.promptCount > 0)
        .sort(
          (a, b) =>
            b.promptCount - a.promptCount ||
            a.userId.localeCompare(b.userId)
        )
        .slice(0, 15)
    : [];

  /* Dynamic Number Formatting */

  const formatNumber = (value: number) =>
    value.toLocaleString("en-US");

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* =================================
          Chart Heading
          ================================= */}

      <div className="mb-4">

        <h2
          className="
            text-[15px] font-bold
            leading-snug text-slate-900
          "
        >
          Top 15 Users by Prompts
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          {periodLabel}
        </p>

        {isIllustrative && (
          <span
            className="
              mt-2 inline-flex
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
          Dynamic Horizontal Bar Chart
          ================================= */}

      <div className="h-[340px] w-full min-w-0">

        {chartData.length === 0 ? (

          <div
            className="
              flex h-full items-center
              justify-center text-center
              text-xs text-slate-500
            "
          >
            {!isValidData
              ? "User prompt data is invalid."
              : "No user prompt activity available."}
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
                right: 10,
                left: 0,
                bottom: 5,
              }}
              barCategoryGap="25%"
            >

              {/* Vertical Grid Lines */}

              <CartesianGrid
                horizontal={false}
                stroke="#E2E8F0"
              />

              {/* Dynamic Prompt Count Axis */}

              <XAxis
                type="number"
                domain={[0, "auto"]}
                allowDecimals={false}
                tickCount={4}
                tickLine={false}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={(value) =>
                  formatNumber(Number(value))
                }
              />

              {/* Employee Names */}

              <YAxis
                type="category"
                dataKey="displayName"
                width={85}
                interval={0}
                tickLine={false}
                axisLine={false}
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
                tickFormatter={(value) =>
                  String(value).length > 13
                    ? `${String(value).slice(0, 11)}...`
                    : String(value)
                }
              />

              {/* Interactive Tooltip */}

              <Tooltip
                cursor={{
                  fill: "#F1F5F9",
                }}
                formatter={(value) => [
                  formatNumber(Number(value)),
                  "Total Prompts",
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  fontSize: "11px",
                  boxShadow:
                    "0 4px 15px rgba(15,23,42,0.08)",
                }}
              />

              {/* Dynamic Prompt Activity Bars */}

              <Bar
                dataKey="promptCount"
                name="Total Prompts"
                fill="#0E7490"
                radius={[0, 3, 3, 0]}
                maxBarSize={15}
                animationDuration={700}
                isAnimationActive={true}
              />

            </BarChart>

          </ResponsiveContainer>

        )}

      </div>

      {/* Chart Information */}

      <p
        className="
          mt-auto border-t border-slate-100
          pt-3 text-[11px] text-slate-500
        "
      >
        Ranked by total prompts during the
        selected reporting period.
      </p>

    </section>
  );
}
