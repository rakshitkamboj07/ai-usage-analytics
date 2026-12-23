import {
  Activity,
  CheckCircle2,
  Clock3,
  RefreshCw,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  formatAdminDuration,
  formatAdminNumber,
  formatAdminPercentage,
} from "../admin.utils";

interface AdminKpiCardsProps {
  data: AdminOverview | null;
  isLoading: boolean;
  isRestricted: boolean;
}

interface KpiCard {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  iconClass: string;
}

export default function AdminKpiCards({
  data,
  isLoading,
  isRestricted,
}: AdminKpiCardsProps) {
  if (isRestricted) {
    return null;
  }

  if (isLoading) {
    return (
      <section
        aria-label="Loading administration metrics"
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2 xl:grid-cols-4
        "
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="
              motion-safe:animate-pulse rounded-2xl
              border border-slate-200 bg-white p-5
            "
          >
            <div className="h-10 w-10 rounded-xl bg-slate-100" />

            <div className="mt-5 h-7 w-24 rounded bg-slate-100" />

            <div className="mt-3 h-3 w-40 rounded bg-slate-100" />
          </div>
        ))}
      </section>
    );
  }

  if (!data) {
    return null;
  }

  const {
    live_sync,
    last_24_hours,
    performance,
  } = data;

  const cards: KpiCard[] = [
    {
      title: "Total Synchronizations",

      value: formatAdminNumber(
        live_sync.total_runs,
      ),

      description:
        `${formatAdminNumber(live_sync.scheduled_runs)} ` +
        `scheduled · ${formatAdminNumber(live_sync.manual_runs)} manual`,

      icon: RefreshCw,

      iconClass: "bg-blue-50 text-blue-600",
    },

    {
      title: "Success Rate",

      value: formatAdminPercentage(
        live_sync.success_rate_percent,
      ),

      description:
        `${formatAdminNumber(live_sync.successful_runs)} of ` +
        `${formatAdminNumber(live_sync.completed_runs)} completed runs`,

      icon: CheckCircle2,

      iconClass: "bg-emerald-50 text-emerald-600",
    },

    {
      title: "Last 24 Hours",

      value: formatAdminNumber(
        last_24_hours.total_runs,
      ),

      description:
        `${formatAdminNumber(last_24_hours.successful_runs)} successful · ` +
        `${formatAdminNumber(last_24_hours.failed_runs)} failed`,

      icon: Activity,

      iconClass: "bg-violet-50 text-violet-600",
    },

    {
      title: "Average Duration",

      value: formatAdminDuration(
        performance.average_success_duration_seconds,
      ),

      description: "Average time per successful sync",

      icon: Clock3,

      iconClass: "bg-teal-50 text-teal-600",
    },
  ];

  return (
    <section
      aria-label="Administration key performance indicators"
      className="
        grid grid-cols-1 gap-4
        sm:grid-cols-2 xl:grid-cols-4
      "
    >
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article
            key={card.title}
            className="
              rounded-2xl border border-slate-200
              bg-white p-5 shadow-sm
              transition-shadow hover:shadow-md
            "
          >
            <div className="flex items-center gap-3">
              <div
                className={`
                  flex h-10 w-10 shrink-0 items-center
                  justify-center rounded-xl
                  ${card.iconClass}
                `}
              >
                <Icon size={20} />
              </div>

              <h2 className="text-sm font-medium text-slate-600">
                {card.title}
              </h2>
            </div>

            <p
              className="
                mt-5 text-3xl font-bold tracking-tight
                text-slate-900 tabular-nums
              "
            >
              {card.value}
            </p>

            <p className="mt-2 text-xs leading-5 text-slate-500">
              {card.description}
            </p>
          </article>
        );
      })}
    </section>
  );
}