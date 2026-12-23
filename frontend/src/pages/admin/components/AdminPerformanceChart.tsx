import { useId, useMemo } from "react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { BarChart3 } from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  ADMIN_COLORS,
  formatAdminChartTime,
  formatAdminDuration,
} from "../admin.utils";

interface AdminPerformanceChartProps {
  data: AdminOverview;
}

export default function AdminPerformanceChart({
  data,
}: AdminPerformanceChartProps) {
  const gradientId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    "",
  );

  const chartData = useMemo(() => {
    return [...data.recent_runs]
      .filter(
        (run) =>
          run.status === "succeeded" &&
          run.duration_seconds != null,
      )
      .sort(
        (first, second) =>
          new Date(first.started_at).getTime() -
            new Date(second.started_at).getTime() ||
          first.id - second.id,
      )
      .map((run) => ({
        id: run.id,

        time: formatAdminChartTime(
          run.started_at,
        ),

        duration: run.duration_seconds,
      }));
  }, [data.recent_runs]);

  const statistics = [
    {
      label: "Minimum",
      value:
        data.performance.minimum_success_duration_seconds,
      color: "text-emerald-600",
    },
    {
      label: "Average",
      value:
        data.performance.average_success_duration_seconds,
      color: "text-teal-700",
    },
    {
      label: "Maximum",
      value:
        data.performance.maximum_success_duration_seconds,
      color: "text-amber-600",
    },
  ];

  return (
    <section
      className="
        min-w-0 rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Synchronization Performance
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Duration of recent successful executions.
          </p>
        </div>

        <span
          className="
            rounded-full border border-teal-100
            bg-teal-50 px-3 py-1.5
            text-xs font-medium text-teal-700
          "
        >
          {chartData.length} executions
        </span>
      </div>

      <div className="mt-6 h-64">
        {chartData.length > 0 ? (
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={chartData}
              margin={{
                top: 10,
                right: 15,
                left: 0,
                bottom: 10,
              }}
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor={ADMIN_COLORS.secondary}
                    stopOpacity={0.28}
                  />

                  <stop
                    offset="95%"
                    stopColor={ADMIN_COLORS.secondary}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke={ADMIN_COLORS.grid}
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                tick={{
                  fill: ADMIN_COLORS.text,
                  fontSize: 10,
                }}
                tickLine={false}
                axisLine={false}
                minTickGap={45}
                tickMargin={10}
              />

              <YAxis
                width={48}
                tick={{
                  fill: ADMIN_COLORS.text,
                  fontSize: 11,
                }}
                tickLine={false}
                axisLine={false}
                domain={[0, "auto"]}
                tickFormatter={(value: number) =>
                  `${value}s`
                }
              />

              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />

              <Area
                type="linear"
                dataKey="duration"
                name="Duration"
                unit="s"
                stroke={ADMIN_COLORS.primary}
                strokeWidth={2.5}
                fill={`url(#${gradientId})`}
                dot={
                  chartData.length <= 10
                    ? {
                        r: 3,
                        fill: ADMIN_COLORS.primary,
                      }
                    : false
                }
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div
            className="
              flex h-full flex-col items-center
              justify-center gap-3
            "
          >
            <BarChart3
              size={32}
              className="text-slate-300"
            />

            <p className="text-sm text-slate-500">
              No successful execution durations available.
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {statistics.map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-slate-50 p-3"
          >
            <p className="text-xs text-slate-500">
              {item.label}
            </p>

            <p
              className={`
                mt-2 text-lg font-semibold tabular-nums
                ${item.color}
              `}
            >
              {formatAdminDuration(item.value)}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-400">
        The chart uses recent execution history. Summary
        statistics cover all recorded successful runs.
      </p>
    </section>
  );
}