
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import type {
  SurfaceDefinition,
  SurfaceActivityPoint,
} from "../../types/surfaceAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface SurfaceActivityChartProps {
  data: SurfaceActivityPoint[];
  surfaces: SurfaceDefinition[];
  year: number;
  isIllustrative?: boolean;
}

/* =========================================
   Reporting Period Formatter
   ========================================= */

function formatPeriod(period: string) {
  const date = new Date(`${period}-01T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return period;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    timeZone: "UTC",
  });
}

/* =========================================
   AI Usage Pulse - Surface Activity Chart
   ========================================= */

export default function SurfaceActivityChart({
  data,
  surfaces,
  year,
  isIllustrative = false,
}: SurfaceActivityChartProps) {

  /* =================================
     Validate Incoming Data
     ================================= */

  const isValidData = data.every((point) =>
    surfaces.every((surface) => {
      const value =
        point.activeUsersBySurface[surface.surfaceId];

      return (
        value === undefined ||
        value === null ||
        (
          Number.isSafeInteger(value) &&
          value >= 0
        )
      );
    })
  );

  /* =================================
     Prepare Dynamic Chart Data

     Missing values remain null.
     Missing data is not treated as zero.
     ================================= */

  const chartData = isValidData
    ? [...data]
        .sort((a, b) =>
          a.period.localeCompare(b.period)
        )
        .map((point) => ({
          period: point.period,

          values: Object.fromEntries(
            surfaces.map((surface) => [
              surface.surfaceId,

              point.activeUsersBySurface[
                surface.surfaceId
              ] ?? null,
            ])
          ),
        }))
    : [];

  /* Dynamic Number Formatter */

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

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-2
        "
      >

        <div>

          <h2
            className="
              text-[15px] font-bold
              text-slate-900
            "
          >
            Surface Activity Across {year}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Users by month of last activity per surface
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
          Dynamic Multi-Line Chart
          ================================= */}

      {chartData.length === 0 ||
      surfaces.length === 0 ? (

        <div
          className="
            flex min-h-[340px] flex-1
            items-center justify-center
            text-center text-sm text-slate-500
          "
        >
          {!isValidData
            ? "Surface activity data is invalid."
            : "No surface activity data available."}
        </div>

      ) : (

        <div
          className="
            w-full min-w-0 flex-1
            overflow-x-auto
          "
        >

          <div className="h-[340px] w-full min-w-[320px]">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <LineChart
                data={chartData}
                margin={{
                  top: 12,
                  right: 18,
                  left: 0,
                  bottom: 8,
                }}
              >

                {/* Horizontal Grid Lines */}

                <CartesianGrid
                  vertical={false}
                  stroke="#E2E8F0"
                />

                {/* Dynamic Month Labels */}

                <XAxis
                  dataKey="period"
                  tickFormatter={formatPeriod}
                  tickLine={false}
                  tickMargin={10}
                  minTickGap={8}
                  axisLine={{
                    stroke: "#CBD5E1",
                  }}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                />

                {/* Dynamic Active User Axis */}

                <YAxis
                  domain={[0, "auto"]}
                  allowDecimals={false}
                  tickCount={6}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                  tickFormatter={(value) =>
                    formatNumber(Number(value))
                  }
                />

                {/* Interactive Tooltip */}

                <Tooltip
                  labelFormatter={(label) =>
                    formatPeriod(String(label))
                  }
                  formatter={(value, name) => [
                    value == null
                      ? "Unavailable"
                      : `${formatNumber(Number(value))} users`,
                    name,
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "10px 12px",
                    fontSize: "12px",
                    boxShadow:
                      "0 4px 15px rgba(15,23,42,0.08)",
                  }}
                />

                {/* Dynamic Surface Legend */}

                <Legend
                  verticalAlign="top"
                  align="center"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: "11px",
                    paddingBottom: "18px",
                  }}
                />

                {/* =================================
                    Dynamic Surface Lines

                    Automatically generates one
                    line for each available surface.
                    ================================= */}

                {surfaces.map((surface) => (

                  <Line
                    key={surface.surfaceId}
                    type="linear"
                    dataKey={(
                      point: (typeof chartData)[number]
                    ) =>
                      point.values[surface.surfaceId]
                    }
                    name={surface.surfaceName}
                    stroke={surface.color}
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={{
                      r: 2.5,
                      fill: surface.color,
                      strokeWidth: 0,
                    }}
                    activeDot={{
                      r: 5,
                      stroke: "#FFFFFF",
                      strokeWidth: 2,
                    }}
                    animationDuration={700}
                    isAnimationActive={true}
                  />

                ))}

              </LineChart>

            </ResponsiveContainer>

          </div>

        </div>

      )}

      {/* =================================
          Chart Information
          ================================= */}

      <p
        className="
          mt-auto border-t border-slate-100
          pt-3 text-[11px] text-slate-500
        "
      >
        Monthly distribution of users by their
        last recorded activity on each AI surface.
        Missing activity records are not treated
        as zero usage.
      </p>

    </section>
  );
}
