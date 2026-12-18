
import {
  Layers,
  Info,
  TriangleAlert,
  CircleCheck,
  Clock,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";

import type {
  LicenseOptimizationMatrixItem,
  CapacityRiskLevel,
} from "../seatOptimizationHistory.types";

interface Props {
  readonly data:
    readonly LicenseOptimizationMatrixItem[];
}

const riskConfig: Record<
  CapacityRiskLevel,
  {
    label: string;
    className: string;
    icon: typeof Info;
  }
> = {
  high: {
    label: "High priority",
    className: "bg-red-50 text-red-700",
    icon: TriangleAlert,
  },
  medium: {
    label: "Review required",
    className: "bg-amber-50 text-amber-700",
    icon: Clock,
  },
  low: {
    label: "Low observed risk",
    className: "bg-emerald-50 text-emerald-700",
    icon: CircleCheck,
  },
  unavailable: {
    label: "Not assessed",
    className: "bg-slate-100 text-slate-500",
    icon: Info,
  },
};

function formatCount(value: number | null): string {
  return value === null
    ? "—"
    : value.toLocaleString("en-US");
}

function CapacityChange({
  value,
}: {
  readonly value: number | null;
}) {
  if (value === null) {
    return <span className="text-slate-400">—</span>;
  }

  const Icon =
    value > 0
      ? TrendingUp
      : value < 0
        ? TrendingDown
        : Minus;

  const color =
    value > 0
      ? "text-emerald-700"
      : value < 0
        ? "text-amber-700"
        : "text-slate-500";

  return (
    <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${color}`}>
      <Icon size={15} />
      {value > 0 ? "+" : ""}
      {formatCount(value)}
    </span>
  );
}

export default function LicenseOptimizationMatrix({
  data,
}: Props) {

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">

        <div className="flex items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Layers size={20} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">
              License Optimization Matrix
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Compare historical capacity, recurring exceptions
              and optimization priorities across license products.
            </p>
          </div>

        </div>

        {data.length > 0 && (
          <span className="text-xs text-slate-500">
            {data.length} license products
          </span>
        )}

      </div>

      {data.length === 0 ? (

        <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Layers
            size={28}
            className="text-slate-300"
          />

          <p className="text-sm font-medium text-slate-600">
            Historical optimization assessment unavailable
          </p>

          <p className="text-xs text-slate-400">
            Validated historical inventory is required.
          </p>

        </div>

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full min-w-[850px] text-left">

            <thead>

              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">

                <th scope="col" className="px-5 py-4 font-medium">
                  License product
                </th>

                <th scope="col" className="px-3 py-4 font-medium">
                  Optimization priority
                </th>

                <th scope="col" className="px-3 py-4 font-medium">
                  Minimum observed spare seats
                </th>

                <th scope="col" className="px-3 py-4 font-medium">
                  Capacity movement
                </th>

                <th scope="col" className="px-3 py-4 font-medium">
                  Overallocation observations
                </th>

                <th scope="col" className="px-5 py-4 font-medium">
                  Recommended action
                </th>

              </tr>

            </thead>

            <tbody className="divide-y divide-slate-100">

              {data.map(item => {

                const risk = riskConfig[item.riskLevel];
                const RiskIcon = risk.icon;

                return (
                  <tr
                    key={item.toolId}
                    className="align-top text-xs text-slate-600 transition-colors hover:bg-slate-50/60"
                  >

                    <td className="px-5 py-5">

                      <p className="font-semibold text-slate-800">
                        {item.toolName.replace(/_/g, " ")}
                      </p>

                      <p className="mt-1 text-[11px] text-slate-500">
                        {item.observedDays} of{" "}
                        {item.requestedDays} days observed
                      </p>

                      <p className={`mt-1 text-[10px] ${
                        item.coverageStatus === "complete"
                          ? "text-emerald-700"
                          : item.coverageStatus === "partial"
                            ? "text-amber-700"
                            : "text-slate-400"
                      }`}>
                        {item.coverageStatus === "complete"
                          ? "Complete coverage"
                          : item.coverageStatus === "partial"
                            ? "Partial coverage"
                            : "History unavailable"}
                      </p>

                    </td>

                    <td className="px-3 py-5">

                      <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] font-medium ${risk.className}`}>
                        <RiskIcon size={13} />
                        {risk.label}
                      </span>

                      <p className="mt-2 max-w-[180px] text-[11px] leading-relaxed text-slate-500">
                        {item.optimizationFocus}
                      </p>

                    </td>

                    <td className="px-3 py-5">

                      <span className="text-lg font-semibold tabular-nums text-slate-800">
                        {formatCount(
                          item.persistentSpareCapacity,
                        )}
                      </span>

                      <p className="mt-1 text-[10px] text-slate-400">
                        Across recorded snapshots
                      </p>

                    </td>

                    <td className="px-3 py-5">

                      <CapacityChange
                        value={item.capacityChange}
                      />

                      <p className="mt-1 text-[10px] text-slate-400">
                        First to latest observation
                      </p>

                    </td>

                    <td className="px-3 py-5">

                      <span className={`font-semibold tabular-nums ${
                        item.overallocationDays > 0
                          ? "text-amber-700"
                          : "text-slate-700"
                      }`}>

                        {item.observedDays === 0
                          ? "—"
                          : `${item.overallocationDays} / ${item.observedDays}`}

                      </span>

                      <p className="mt-1 text-[10px] text-slate-400">
                        Recorded days
                      </p>

                    </td>

                    <td className="max-w-[260px] px-5 py-5">

                      <p className="text-xs leading-relaxed text-slate-600">
                        {item.recommendedAction}
                      </p>

                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

        </div>

      )}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Optimization priorities are advisory and calculated
          from recorded inventory observations. Partial coverage
          does not establish continuous capacity availability.
          Product entitlements and business demand must be
          verified before license adjustments.
        </p>

      </div>

    </section>
  );
}
