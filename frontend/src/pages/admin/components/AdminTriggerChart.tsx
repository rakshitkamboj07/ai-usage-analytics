import {
  CalendarClock,
  MousePointerClick,
} from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  formatAdminNumber,
  formatAdminPercentage,
} from "../admin.utils";

interface AdminTriggerChartProps {
  data: AdminOverview;
}

export default function AdminTriggerChart({
  data,
}: AdminTriggerChartProps) {
  const {
    scheduled_runs,
    manual_runs,
    total_runs,
  } = data.live_sync;

  const scheduledPercentage =
    total_runs > 0
      ? (scheduled_runs / total_runs) * 100
      : null;

  const manualPercentage =
    total_runs > 0
      ? (manual_runs / total_runs) * 100
      : null;

  const triggers = [
    {
      label: "Scheduled",
      value: scheduled_runs,
      percentage: scheduledPercentage,
      recent: data.last_24_hours.scheduled_runs,
      icon: CalendarClock,
      iconClass: "bg-blue-50 text-blue-600",
      barClass: "bg-blue-500",
    },

    {
      label: "Manual",
      value: manual_runs,
      percentage: manualPercentage,
      recent: data.last_24_hours.manual_runs,
      icon: MousePointerClick,
      iconClass: "bg-violet-50 text-violet-600",
      barClass: "bg-violet-500",
    },
  ];

  return (
    <section
      className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Execution Triggers
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Scheduled and manually initiated
          synchronizations.
        </p>
      </div>

      <div
        className="
          mt-6 rounded-xl border border-blue-100
          bg-blue-50/60 p-4
        "
      >
        <p className="text-xs font-medium text-blue-700">
          Scheduled execution share
        </p>

        <p className="mt-2 text-3xl font-bold text-blue-700">
          {formatAdminPercentage(
            scheduledPercentage,
          )}
        </p>

        <p className="mt-2 text-xs text-blue-600">
          {formatAdminNumber(scheduled_runs)} of{" "}
          {formatAdminNumber(total_runs)} recorded
          executions
        </p>
      </div>

      <div className="mt-6 space-y-6">
        {triggers.map((trigger) => {
          const Icon = trigger.icon;

          return (
            <div key={trigger.label}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`
                      flex h-9 w-9 items-center
                      justify-center rounded-xl
                      ${trigger.iconClass}
                    `}
                  >
                    <Icon size={18} />
                  </div>

                  <div>
                    <p className="text-sm font-medium text-slate-700">
                      {trigger.label}
                    </p>

                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatAdminNumber(trigger.recent)} in
                      the last 24 hours
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-lg font-semibold text-slate-900">
                    {formatAdminNumber(trigger.value)}
                  </p>

                  <p className="text-xs text-slate-500">
                    {formatAdminPercentage(
                      trigger.percentage,
                    )}
                  </p>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="
                  mt-3 h-2.5 overflow-hidden
                  rounded-full bg-slate-100
                "
              >
                <div
                  className={`
                    h-full rounded-full
                    ${trigger.barClass}
                  `}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        0,
                        trigger.percentage ?? 0,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {total_runs === 0 && (
        <p className="mt-5 text-sm text-slate-500">
          Execution history is unavailable.
        </p>
      )}
    </section>
  );
}