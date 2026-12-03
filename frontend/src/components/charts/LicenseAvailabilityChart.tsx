
import {
  Ticket,
  Users,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import type {
  ProductLicenseComparisonData,
} from "../../features/dashboard/dashboard.charts.mapper";

interface LicenseAvailabilityChartProps {
  readonly report: ProductLicenseComparisonData;
  readonly isLoading?: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US");

function isValidCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export default function LicenseAvailabilityChart({
  report,
  isLoading = false,
}: LicenseAvailabilityChartProps) {
  const copilot = report.items.find(
    (item) => item.productId === "paid_copilot",
  );

  const teams = report.items.find(
    (item) => item.productId === "teams_premium",
  );

  const totalOverallocated =
    copilot && teams
      ? copilot.overallocatedSeats +
        teams.overallocatedSeats
      : null;

  const hasData =
    !isLoading &&
    report.unavailableReason === null &&
    report.snapshotDate !== null &&
    report.items.length === 2 &&
    copilot !== undefined &&
    teams !== undefined &&
    report.items.every(
      (item) =>
        isValidCount(item.availableSeats) &&
        isValidCount(item.overallocatedSeats),
    ) &&
    totalOverallocated !== null &&
    isValidCount(totalOverallocated);

  const metrics = [
    {
      id: "copilot-available",
      label: "Copilot Licenses Available",
      description: "Seats available for allocation.",
      value: copilot?.availableSeats ?? null,
      icon: Ticket,
      iconClass: "bg-blue-50 text-blue-600",
      valueClass: "text-blue-600",
    },
    {
      id: "teams-available",
      label: "Teams Premium Licenses Available",
      description: "Seats available for allocation.",
      value: teams?.availableSeats ?? null,
      icon: Users,
      iconClass: "bg-teal-50 text-teal-600",
      valueClass: "text-teal-600",
    },
    {
      id: "overallocated",
      label: "Overallocated Licenses",
      description:
        "Assigned seats exceeding available capacity within a license SKU.",
      value: totalOverallocated,
      icon: AlertTriangle,
      iconClass: "bg-amber-50 text-amber-600",
      valueClass:
        totalOverallocated === 0
          ? "text-emerald-600"
          : "text-amber-600",
    },
  ];

  return (
    <section
      aria-label="License Availability and Optimization"
      aria-busy={isLoading}
      className="flex h-full min-h-[340px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="mb-4">
        <h2 className="text-base font-semibold text-slate-900">
          License Availability &amp; Optimization
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Available licenses and allocation alerts
        </p>

        {hasData && (
          <p className="mt-2 text-xs text-slate-400">
            Snapshot: {report.snapshotDate}
          </p>
        )}
      </header>

      {isLoading ? (
        <div
          role="status"
          className="flex flex-1 items-center justify-center text-sm text-slate-500"
        >
          Loading license insights...
        </div>
      ) : hasData ? (
        <>
          <div className="flex flex-1 flex-col justify-center divide-y divide-slate-100">
            {metrics.map((metric) => {
              const Icon = metric.icon;

              return (
                <div
                  key={metric.id}
                  className="flex flex-wrap items-center gap-4 py-4"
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
                    className={`text-2xl font-semibold tabular-nums ${metric.valueClass}`}
                  >
                    {metric.value === null
                      ? "Unavailable"
                      : numberFormatter.format(metric.value)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            {totalOverallocated === 0 ? (
              <div className="flex items-start gap-2">
                <CheckCircle2
                  size={18}
                  className="shrink-0 text-emerald-600"
                  aria-hidden="true"
                />

                <p className="text-xs leading-relaxed text-slate-600">
                  No overallocation detected in the
                  reported license inventory.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <AlertTriangle
                  size={18}
                  className="shrink-0 text-amber-600"
                  aria-hidden="true"
                />

                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Allocation review recommended
                  </p>

                  {report.items
                    .filter(
                      (item) =>
                        item.overallocatedSeats > 0,
                    )
                    .map((item) => (
                      <p
                        key={item.productId}
                        className="mt-1 text-xs text-slate-600"
                      >
                        {item.productName}:{" "}
                        {numberFormatter.format(
                          item.overallocatedSeats,
                        )}{" "}
                        overallocated{" "}
                        {item.overallocatedSeats === 1
                          ? "seat"
                          : "seats"}
                      </p>
                    ))}
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div
          role="status"
          className="flex flex-1 flex-col items-center justify-center px-4 text-center"
        >
          <Ticket
            size={32}
            className="mb-3 text-slate-300"
            aria-hidden="true"
          />

          <p className="text-sm font-medium text-slate-600">
            License insights unavailable
          </p>

          <p className="mt-2 text-xs text-slate-400">
            {report.unavailableReason ??
              "Verified license inventory is unavailable."}
          </p>
        </div>
      )}

      <footer className="mt-4 border-t border-slate-100 pt-3">
        <p className="text-xs leading-relaxed text-slate-400">
          Availability and overallocation are calculated
          separately for each license SKU. These metrics
          represent license allocation, not active usage
          or financial savings.
        </p>
      </footer>
    </section>
  );
}
