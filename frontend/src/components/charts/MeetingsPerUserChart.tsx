
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import type {
  UserMeetingItem,
} from "../../pages/teams-premium/teamsPremium.types";

/* =========================================
   Meetings Per User Chart Properties
   ========================================= */

interface MeetingsPerUserChartProps {
  data: UserMeetingItem[];
  isIllustrative?: boolean;
}

/* =========================================
   Dynamic Meetings Per User Chart
   ========================================= */

export default function MeetingsPerUserChart({
  data,
  isIllustrative = false,
}: MeetingsPerUserChartProps) {

  const chartData = [...data].sort(
    (a, b) => b.meetings - a.meetings
  );

  const idleUsers = chartData.filter(
    (item) => item.meetings === 0
  ).length;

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
            Meetings per User
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            {chartData.length.toLocaleString("en-US")}
            {" "}user records, highest activity first.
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

      {/* Dynamic Meeting Distribution */}

      {chartData.length === 0 ? (
        <div className="
          flex h-[260px] items-center
          justify-center text-sm text-slate-500
        ">
          No user meeting data available.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">

          <div
            className="h-[260px] w-full"
            style={{
              minWidth: Math.max(
                280,
                chartData.length * 6
              ),
            }}
          >

            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={chartData}
                margin={{
                  top: 8,
                  right: 8,
                  left: 0,
                  bottom: 5,
                }}
                barCategoryGap="15%"
              >

                <CartesianGrid
                  stroke="#E2E8F0"
                  vertical={false}
                />

                {/* User Names Hidden on Axis */}

                <XAxis
                  dataKey="userName"
                  tick={false}
                  tickLine={false}
                  axisLine={{
                    stroke: "#CBD5E1",
                  }}
                  height={10}
                />

                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={35}
                  tickCount={6}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                />

                {/* Employee Meeting Details */}

                <Tooltip
                  cursor={{ fill: "#F1F5F9" }}
                  formatter={(value) => [
                    Number(value).toLocaleString("en-US"),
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
                  dataKey="meetings"
                  name="Meetings"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={16}
                  minPointSize={(value) =>
                    value === 0 ? 3 : 0
                  }
                  animationDuration={700}
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.id}
                      fill={
                        item.meetings === 0
                          ? "#DC2626"
                          : "#0E7078"
                      }
                    />
                  ))}
                </Bar>

              </BarChart>
            </ResponsiveContainer>

          </div>
        </div>
      )}

      {/* Dynamic Chart Legend */}

      <div className="
        mt-3 flex flex-wrap items-center
        justify-center gap-4
      ">

        <div className="flex items-center gap-2">
          <span className="
            h-2.5 w-2.5 rounded-sm
            bg-[#0E7078]
          "/>

          <span className="text-[11px] text-slate-500">
            Users with meetings
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="
            h-2.5 w-2.5 rounded-sm bg-red-600
          "/>

          <span className="text-[11px] text-slate-500">
            No meetings ({idleUsers})
          </span>
        </div>

      </div>

    </section>
  );
}
