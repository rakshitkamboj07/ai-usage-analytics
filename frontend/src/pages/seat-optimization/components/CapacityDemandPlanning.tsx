
import { useState } from "react";

import {
  TrendingUp,
  Info,
  CircleCheck,
  TriangleAlert,
  CalendarDays,
} from "lucide-react";

import type {
  ProductCapacityAssessment,
} from "../seatOptimization.types";

interface Props {
  readonly products:
    readonly ProductCapacityAssessment[];
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

export default function CapacityDemandPlanning({
  products,
}: Props) {

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [demand, setDemand] = useState(10);

  const product =
    products.find(p => p.toolId === selectedId) ??
    products[0] ??
    null;

  const scenarios = [5, 10, 15, 20, 25];

  const projectedAssignments = product
    ? product.assignedSeats + demand
    : 0;

  const remainingCapacity = product
    ? Math.max(
        product.purchasedSeats - projectedAssignments,
        0,
      )
    : 0;

  const additionalRequired = product
    ? Math.max(
        projectedAssignments - product.purchasedSeats,
        0,
      )
    : 0;

  const demandCoverage = product && demand > 0
    ? Math.min(product.availableSeats / demand, 1) * 100
    : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex items-start gap-3 border-b border-slate-100 p-5">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <TrendingUp size={20} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Capacity Planning &amp; Demand Analysis
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Evaluate license readiness for additional
            business requirements and future procurement.
          </p>
        </div>

      </div>

      {!product ? (

        <div className="p-8 text-center text-sm text-slate-500">
          Validated license inventory is unavailable.
        </div>

      ) : (

        <>

          <div className="grid gap-5 border-b border-slate-100 p-5 lg:grid-cols-2">

            <div>

              <label
                htmlFor="demand-product"
                className="mb-2 block text-xs font-medium text-slate-600"
              >
                Select license product
              </label>

              <select
                id="demand-product"
                value={product.toolId}
                onChange={event =>
                  setSelectedId(Number(event.target.value))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500"
              >
                {products.map(item => (
                  <option
                    key={item.toolId}
                    value={item.toolId}
                  >
                    {item.toolName.replace(/_/g, " ")}
                  </option>
                ))}
              </select>

              <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
                <CalendarDays size={14} />
                Inventory snapshot: {product.snapshotDate}
              </div>

            </div>

            <div>

              <div className="flex items-center justify-between">

                <label
                  htmlFor="additional-demand"
                  className="text-xs font-medium text-slate-600"
                >
                  Expected additional demand
                </label>

                <span className="text-lg font-semibold tabular-nums text-teal-700">
                  {demand} seats
                </span>

              </div>

              <input
                id="additional-demand"
                type="range"
                min={0}
                max={100}
                step={1}
                value={demand}
                onChange={event =>
                  setDemand(Number(event.target.value))
                }
                className="mt-4 w-full accent-teal-600"
              />

              <div className="flex justify-between text-[11px] text-slate-400">
                <span>0 seats</span>
                <span>100 seats</span>
              </div>

            </div>

          </div>

          {/* Demand assessment */}

          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">

            {[
              {
                label: "Projected assignments",
                value: formatCount(projectedAssignments),
                color: "text-slate-900",
              },
              {
                label: "Remaining capacity",
                value: formatCount(remainingCapacity),
                color: "text-emerald-700",
              },
              {
                label: "Additional capacity required",
                value: formatCount(additionalRequired),
                color: additionalRequired > 0
                  ? "text-amber-700"
                  : "text-slate-900",
              },
              {
                label: "New demand coverage",
                value: demandCoverage === null
                  ? "—"
                  : `${demandCoverage.toFixed(1)}%`,
                color: "text-teal-700",
              },
            ].map(item => (

              <div
                key={item.label}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
              >

                <p className="text-[11px] text-slate-500">
                  {item.label}
                </p>

                <p className={`mt-2 text-2xl font-semibold tabular-nums ${item.color}`}>
                  {item.value}
                </p>

              </div>

            ))}

          </div>

          {/* Capacity assessment */}

          <div className="px-5 pb-5">

            <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">

              {additionalRequired > 0 ? (

                <TriangleAlert
                  size={20}
                  className="shrink-0 text-amber-600"
                />

              ) : (

                <CircleCheck
                  size={20}
                  className="shrink-0 text-emerald-600"
                />

              )}

              <div>

                <h3 className="text-sm font-semibold text-slate-800">
                  {additionalRequired > 0
                    ? "Additional capacity assessment required"
                    : "Existing capacity covers modeled demand"}
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {additionalRequired > 0
                    ? `The modeled demand and existing assignments exceed enabled capacity by ${formatCount(additionalRequired)} seat(s). Review entitlements and procurement requirements.`
                    : `The selected demand scenario can be accommodated with ${formatCount(remainingCapacity)} seat(s) remaining, subject to assignment eligibility.`}
                </p>

              </div>

            </div>

          </div>

          {/* Demand sensitivity analysis */}

          <div className="border-t border-slate-100 p-5">

            <h3 className="text-sm font-semibold text-slate-800">
              Demand Sensitivity Analysis
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Compare capacity readiness across different
              hypothetical demand levels.
            </p>

            <div className="mt-4 overflow-x-auto">

              <table className="w-full min-w-[580px] text-left">

                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="px-3 py-3 font-medium">
                      Additional demand
                    </th>
                    <th className="px-3 py-3 font-medium">
                      Projected assignments
                    </th>
                    <th className="px-3 py-3 font-medium">
                      Remaining capacity
                    </th>
                    <th className="px-3 py-3 font-medium">
                      Additional required
                    </th>
                    <th className="px-3 py-3 font-medium">
                      Assessment
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {scenarios.map(value => {

                    const projected =
                      product.assignedSeats + value;

                    const remaining = Math.max(
                      product.purchasedSeats - projected,
                      0,
                    );

                    const shortage = Math.max(
                      projected - product.purchasedSeats,
                      0,
                    );

                    return (
                      <tr
                        key={value}
                        className="text-xs text-slate-600 hover:bg-slate-50"
                      >

                        <td className="px-3 py-3 font-medium">
                          +{value} seats
                        </td>

                        <td className="px-3 py-3 tabular-nums">
                          {formatCount(projected)}
                        </td>

                        <td className="px-3 py-3 tabular-nums">
                          {formatCount(remaining)}
                        </td>

                        <td className="px-3 py-3 tabular-nums">
                          {formatCount(shortage)}
                        </td>

                        <td className="px-3 py-3">

                          <span className={`font-medium ${
                            shortage > 0
                              ? "text-amber-700"
                              : remaining === 0
                                ? "text-slate-600"
                                : "text-emerald-700"
                          }`}>
                            {shortage > 0
                              ? "Capacity shortfall"
                              : remaining === 0
                                ? "Capacity exhausted"
                                : "Demand covered"}
                          </span>

                        </td>

                      </tr>
                    );
                  })}

                </tbody>

              </table>

            </div>

          </div>

          {/* Product readiness */}

          <div className="border-t border-slate-100 p-5">

            <h3 className="text-sm font-semibold text-slate-800">
              Capacity Readiness by Product
            </h3>

            <div className="mt-3 divide-y divide-slate-100">

              {products.map(item => (

                <div
                  key={item.toolId}
                  className="flex items-center justify-between gap-3 py-4"
                >

                  <div>

                    <p className="text-sm font-medium text-slate-800">
                      {item.toolName.replace(/_/g, " ")}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {item.overallocatedSeats > 0
                        ? `Resolve existing shortfall of ${formatCount(item.overallocatedSeats)} seat(s) before expansion.`
                        : item.availableSeats > 0
                          ? `Capacity for up to ${formatCount(item.availableSeats)} additional eligible assignments.`
                          : "No spare capacity for additional assignments."}
                    </p>

                  </div>

                  {item.availableSeats > 0 ? (

                    <CircleCheck
                      size={19}
                      className="shrink-0 text-emerald-600"
                    />

                  ) : (

                    <TriangleAlert
                      size={19}
                      className="shrink-0 text-amber-600"
                    />

                  )}

                </div>

              ))}

            </div>

          </div>

        </>

      )}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Demand scenarios are hypothetical and use validated
          product-specific inventory as their baseline.
          They do not represent predicted employee demand
          or approved procurement requirements.
          No actual license assignments are modified.
        </p>

      </div>

    </section>
  );
}
