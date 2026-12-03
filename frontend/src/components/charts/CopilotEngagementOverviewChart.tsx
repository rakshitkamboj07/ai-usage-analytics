
import {
  Activity,
  CalendarDays,
  MessagesSquare,
} from "lucide-react";

import type {
  CopilotEngagementOverviewData,
} from "../../features/dashboard/dashboard.charts.mapper";

interface CopilotEngagementOverviewChartProps {
  readonly report: CopilotEngagementOverviewData;
  readonly isLoading?: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

function formatMetric(value: number | null): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "Unavailable";
  }

  return numberFormatter.format(value);
}

export default function CopilotEngagementOverviewChart({
  report,
  isLoading = false,
}: CopilotEngagementOverviewChartProps) {
  const metrics = [
    {
      id: "prompts-per-user",
      label: "Prompts per User",
      description:
        "Average prompts submitted by an active Copilot user.",
      value: report.averagePromptsPerActiveUser,
      icon: MessagesSquare,
      iconClass: "bg-blue-50 text-blue-600",
      valueClass: "text-blue-600",
    },
    {
      id: "days-used",
      label: "Days Used",
      description:
        "Average number of days an active user used Copilot.",
      value: report.averageActiveDaysPerUser,
      icon: CalendarDays,
      iconClass: "bg-teal-50 text-teal-600",
      valueClass: "text-teal-600",
    },
    {
      id: "prompts-per-day",
      label: "Prompts per Active Day",
      description:
        "Average prompts submitted per active user-day.",
      value: report.averagePromptsPerActiveUserDay,
      icon: Activity,
      iconClass: "bg-violet-50 text-violet-600",
      valueClass: "text-violet-600",
    },
  ];

  const hasData =
    !isLoading &&
    report.unavailableReason === null &&
    metrics.some(
      (metric) =>
        metric.value !== null &&
        Number.isFinite(metric.value) &&
        metric.value >= 0,
    );

  return (
    <section
      aria-label="Copilot Engagement Overview"
      aria-busy={isLoading}
      className="flex h-full min-h-[340px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="mb-5">
        <h2 className="text-base font-semibold text-slate-900">
          Copilot Engagement Overview
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          How employees are using Copilot over the last 90 days
        </p>

        {hasData &&
          report.periodStart &&
          report.periodEnd && (
            <p className="mt-2 text-xs text-slate-400">
              {report.periodStart} to {report.periodEnd}
            </p>
          )}
      </header>

      {isLoading ? (
        <div
          role="status"
          className="flex flex-1 items-center justify-center text-sm text-slate-500"
        >
          Loading engagement insights...
        </div>
      ) : hasData ? (
        <div className="flex flex-1 flex-col justify-center divide-y divide-slate-100">
          {metrics.map((metric) => {
            const Icon = metric.icon;

            return (
              <div
                key={metric.id}
                className="flex flex-wrap items-center gap-4 py-5"
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${metric.iconClass}`}
                >
                  <Icon
                    size={23}
                    aria-hidden="true"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-800">
                    {metric.label}
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {metric.description}
                  </p>
                </div>

                <div
                  className={`text-right font-semibold tabular-nums ${
                    metric.value === null
                      ? "text-xs text-slate-400"
                      : `text-2xl ${metric.valueClass}`
                  }`}
                >
                  {formatMetric(metric.value)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center px-4 text-center"
        >
          <Activity
            size={32}
            className="mb-3 text-slate-300"
            aria-hidden="true"
          />

          <p className="text-sm font-medium text-slate-600">
            Engagement insights unavailable
          </p>

          <p className="mt-2 text-xs text-slate-400">
            {report.unavailableReason ??
              "Verified engagement data is unavailable."}
          </p>
        </div>
      )}

      <footer className="mt-4 border-t border-slate-100 pt-3">
        <p className="text-xs leading-relaxed text-slate-400">
          Organization-level averages. These metrics do not
          measure individual employee performance.
        </p>
      </footer>
    </section>
  );
}
