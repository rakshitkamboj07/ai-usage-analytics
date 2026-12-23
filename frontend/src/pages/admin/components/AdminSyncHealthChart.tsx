import { useState } from "react";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { Activity } from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  ADMIN_COLORS,
  formatAdminNumber,
  formatAdminPercentage,
} from "../admin.utils";

interface AdminSyncHealthChartProps {
  data: AdminOverview;
}

type HealthPeriod = "all" | "24h";

export default function AdminSyncHealthChart({
  data,
}: AdminSyncHealthChartProps) {
  const [period, setPeriod] =
    useState<HealthPeriod>("all");

  const statistics =
    period === "all"
      ? data.live_sync
      : data.last_24_hours;

  const chartData = [
    {
      name: "Successful",
      value: statistics.successful_runs,
      color: ADMIN_COLORS.success,
    },
    {
      name: "Failed",
      value: statistics.failed_runs,
      color: ADMIN_COLORS.failed,
    },
    {
      name: "Interrupted",
      value: statistics.interrupted_runs,
      color: ADMIN_COLORS.interrupted,
    },
    {
      name: "Running",
      value: statistics.running_runs,
      color: ADMIN_COLORS.running,
    },
  ];

  const visibleData = chartData.filter(
    (item) => item.value > 0,
  );

  return (
    <section
      className="
        min-w-0 rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-3
        "
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Synchronization Health
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Execution results by status.
          </p>
        </div>

        <div
          className="
            inline-flex rounded-lg bg-slate-100 p-1
          "
        >
          {(
            [
              { key: "all", label: "All time" },
              { key: "24h", label: "Last 24h" },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={period === option.key}
              onClick={() => setPeriod(option.key)}
              className={`
                rounded-md px-3 py-1.5 text-xs
                font-medium transition-colors
                ${
                  period === option.key
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }
              `}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {statistics.total_runs === 0 ? (
        <div
          className="
            flex h-64 flex-col items-center
            justify-center gap-3 text-slate-400
          "
        >
          <Activity size={32} />

          <p className="text-sm text-slate-500">
            No executions available for this period.
          </p>
        </div>
      ) : (
        <div className="relative mt-3 h-64">
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <PieChart>
              <Pie
                data={visibleData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius="66%"
                outerRadius="88%"
                paddingAngle={
                  visibleData.length > 1 ? 2 : 0
                }
                stroke="none"
                isAnimationActive={false}
              >
                {visibleData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.color}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>

          <div
            className="
              pointer-events-none absolute inset-0
              flex flex-col items-center justify-center
            "
          >
            <span className="text-2xl font-bold text-slate-900">
              {formatAdminPercentage(
                statistics.success_rate_percent,
              )}
            </span>

            <span className="mt-1 text-xs text-slate-500">
              Success rate
            </span>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        {chartData.map((item) => (
          <div
            key={item.name}
            className="
              flex items-center justify-between
              gap-2 rounded-xl bg-slate-50 p-3
            "
          >
            <span className="flex items-center gap-2 text-xs text-slate-600">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: item.color,
                }}
              />

              {item.name}
            </span>

            <span className="text-sm font-semibold text-slate-900">
              {formatAdminNumber(item.value)}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-400">
        Success rate is calculated using completed
        executions. Running executions are excluded.
      </p>
    </section>
  );
}