import {
  BarChart3,
  Building2,
  CalendarDays,
  Database,
  FileChartColumn,
  TrendingUp,
} from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  formatAdminDate,
  formatAdminDatasetAge,
  getAdminDatasetAge,
} from "../admin.utils";

interface AdminDatasetFreshnessProps {
  data: AdminOverview;
}

export default function AdminDatasetFreshness({
  data,
}: AdminDatasetFreshnessProps) {
  const { datasets } = data;

  const items = [
    {
      title: "License Inventory",
      description: "Microsoft subscription inventory",
      date: datasets.license_inventory,
      icon: Database,
      iconClass: "bg-blue-50 text-blue-600",
    },

    {
      title: "Department Licenses",
      description: "Department license allocations",
      date: datasets.department_licenses,
      icon: Building2,
      iconClass: "bg-violet-50 text-violet-600",
    },

    {
      title: "Copilot Usage",
      description: "90-day usage report",
      date: datasets.copilot_usage_d90,
      icon: FileChartColumn,
      iconClass: "bg-teal-50 text-teal-600",
    },

    {
      title: "Copilot Trends",
      description: "Latest trend refresh",
      date: datasets.copilot_trends_refresh,
      icon: TrendingUp,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <section
      className="
        rounded-2xl border border-slate-200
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
            Dataset Freshness
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Latest available analytics data.
          </p>
        </div>

        <span
          className={`
            rounded-full border px-3 py-1.5
            text-xs font-medium
            ${
              datasets.available_dataset_count ===
              items.length
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }
          `}
        >
          {datasets.available_dataset_count}/{items.length}{" "}
          available
        </span>
      </div>

      <div className="mt-5 divide-y divide-slate-100">
        {items.map((item) => {
          const Icon = item.icon;

          const age = getAdminDatasetAge(
            item.date,
            data.generated_at,
          );

          return (
            <div
              key={item.title}
              className="
                flex flex-wrap items-center
                justify-between gap-3 py-4
              "
            >
              <div className="flex items-center gap-3">
                <div
                  className={`
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-xl ${item.iconClass}
                  `}
                >
                  <Icon size={19} />
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {item.title}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div
                  className="
                    flex items-center justify-end
                    gap-1.5 text-sm font-medium
                    text-slate-700
                  "
                >
                  <CalendarDays
                    size={14}
                    className="text-slate-400"
                  />

                  {formatAdminDate(item.date)}
                </div>

                <p
                  className={`
                    mt-1 text-xs
                    ${
                      age == null || age < 0
                        ? "text-amber-600"
                        : age === 0
                          ? "text-emerald-600"
                          : "text-slate-500"
                    }
                  `}
                >
                  {formatAdminDatasetAge(age)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="
          mt-4 flex flex-wrap items-center
          justify-between gap-3 rounded-xl
          bg-slate-50 p-4
        "
      >
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <BarChart3
            size={17}
            className="text-slate-400"
          />

          Latest trend observation
        </div>

        <span className="text-sm font-semibold text-slate-800">
          {formatAdminDate(
            datasets.copilot_trends_latest_observation,
          )}
        </span>
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-400">
        Dataset dates reflect the information available
        from each source and may differ from the latest
        synchronization time.
      </p>
    </section>
  );
}