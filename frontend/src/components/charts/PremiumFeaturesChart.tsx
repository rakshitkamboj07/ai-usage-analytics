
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
  PremiumFeatureItem,
} from "../../pages/teams-premium/teamsPremium.types";

/* =========================================
   Premium Features Chart Properties
   ========================================= */

interface PremiumFeaturesChartProps {
  data: PremiumFeatureItem[];
  isIllustrative?: boolean;
}

/* =========================================
   Dynamic Premium Features Chart
   ========================================= */

export default function PremiumFeaturesChart({
  data,
  isIllustrative = false,
}: PremiumFeaturesChartProps) {

  const chartData = [...data]
    .sort((a, b) => b.meetings - a.meetings)
    .map((item) => ({
      ...item,
      scaledMeetings: Math.log10(
        Math.max(0, item.meetings) + 1
      ),
    }));

  const maximum = Math.max(
    1,
    ...chartData.map((item) => item.meetings)
  );

  const axisMaximum = Math.ceil(
    Math.log10(maximum + 1)
  );

  const ticks = Array.from(
    { length: axisMaximum + 1 },
    (_, index) => index
  );

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-5 shadow-sm
      "
    >

      {/* Chart Heading */}

      <div className="
        mb-5 flex flex-wrap
        items-start justify-between gap-2
      ">
        <div>
          <h2 className="
            text-[15px] font-bold text-slate-900
          ">
            Premium Features Used
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Meetings that used each premium feature.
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

      {chartData.length === 0 ? (
        <div className="
          flex h-[260px] items-center
          justify-center text-sm text-slate-500
        ">
          No premium feature data available.
        </div>
      ) : (
        <div
          className="w-full min-w-0"
          style={{
            height: Math.max(
              260,
              chartData.length * 35 + 40
            ),
          }}
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{
                top: 8,
                right: 15,
                left: 0,
                bottom: 8,
              }}
              barCategoryGap="25%"
            >

              <CartesianGrid
                stroke="#E2E8F0"
                horizontal={false}
              />

              {/* Logarithmic-style Axis */}

              <XAxis
                type="number"
                domain={[0, axisMaximum]}
                ticks={ticks}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickFormatter={(value) =>
                  Math.round(
                    Math.pow(10, Number(value)) - 1
                  ).toLocaleString("en-US")
                }
              />

              <YAxis
                type="category"
                dataKey="featureName"
                width={110}
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
                }}
              />

              {/* Interactive Tooltip */}

              <Tooltip
                cursor={{ fill: "#F1F5F9" }}
                formatter={(value) => [
                  Math.round(
                    Math.pow(10, Number(value)) - 1
                  ).toLocaleString("en-US"),
                  "Meetings",
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />

              <Bar
                dataKey="scaledMeetings"
                name="Meetings"
                fill="#0E7078"
                radius={[0, 4, 4, 0]}
                maxBarSize={25}
                animationDuration={700}
              />

            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="
        mt-2 text-center text-[11px]
        text-slate-500
      ">
        Meetings (logarithmic scale, log10(count + 1))
      </p>

    </section>
  );
}
