
import { useState } from "react";

import {
  Calculator,
  ArrowRight,
  RotateCcw,
  Info,
  TriangleAlert,
} from "lucide-react";

import {
  calculateOptimizationScenario,
} from "../seatOptimization.mapper";

import type {
  ProductCapacityAssessment,
  ScenarioMode,
} from "../seatOptimization.types";

interface Props {
  readonly products:
    readonly ProductCapacityAssessment[];
}

function formatCount(value: number | null): string {
  return value === null
    ? "—"
    : value.toLocaleString("en-US");
}

function formatPercent(value: number | null): string {
  return value === null
    ? "—"
    : `${value.toFixed(1)}%`;
}

function formatMoney(
  value: number | null,
  currency: string,
): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
}

export default function OptimizationScenarioPlanner({
  products,
}: Props) {

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [mode, setMode] =
    useState<ScenarioMode>("reduce");

  const [adjustment, setAdjustment] =
    useState(0);

  const [price, setPrice] =
    useState("");

  const [currency, setCurrency] =
    useState("USD");

  const product =
    products.find(p => p.toolId === selectedId) ??
    products[0] ??
    null;

  const maximumAdjustment =
    product === null
      ? 0
      : mode === "reduce"
        ? product.availableSeats
        : Math.min(
            1000,
            Number.MAX_SAFE_INTEGER -
              product.purchasedSeats,
          );

  const effectiveAdjustment = Math.min(
    adjustment,
    maximumAdjustment,
  );

  const scenario = product
    ? calculateOptimizationScenario(product, {
        toolId: product.toolId,
        mode,
        seatAdjustment: effectiveAdjustment,
        assumedMonthlyUnitCost:
          price.trim() === ""
            ? null
            : Number(price),
        currency,
      })
    : null;

  function resetScenario() {
    setSelectedId(null);
    setMode("reduce");
    setAdjustment(0);
    setPrice("");
    setCurrency("USD");
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* Header */}

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">

        <div className="flex items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
            <Calculator size={20} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Optimization Scenario Planner
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Evaluate capacity adjustments and their
              potential financial impact.
            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={resetScenario}
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw size={14} />
          Reset scenario
        </button>

      </div>

      {!product || !scenario ? (

        <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Calculator
            size={28}
            className="text-slate-300"
          />

          <p className="text-sm font-medium text-slate-600">
            Scenario planning unavailable
          </p>

          <p className="text-xs text-slate-400">
            A validated license inventory is required.
          </p>

        </div>

      ) : (

        <>

          <div className="grid gap-6 p-5 xl:grid-cols-2">

            {/* Scenario configuration */}

            <div className="min-w-0 space-y-5">

              <h3 className="text-sm font-semibold text-slate-800">
                Scenario Configuration
              </h3>

              <div>

                <label
                  htmlFor="optimization-product"
                  className="mb-2 block text-xs font-medium text-slate-600"
                >
                  License product
                </label>

                <select
                  id="optimization-product"
                  value={product.toolId}
                  onChange={event => {
                    setSelectedId(
                      Number(event.target.value),
                    );
                    setAdjustment(0);
                    setPrice("");
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-violet-500"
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

              </div>

              {/* Current capacity */}

              <div className="grid grid-cols-2 gap-3">

                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">

                  <p className="text-[11px] text-slate-500">
                    Current enabled seats
                  </p>

                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    {formatCount(product.purchasedSeats)}
                  </p>

                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">

                  <p className="text-[11px] text-slate-500">
                    Current assigned seats
                  </p>

                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    {formatCount(product.assignedSeats)}
                  </p>

                </div>

              </div>

              {/* Adjustment mode */}

              <div>

                <p className="mb-2 text-xs font-medium text-slate-600">
                  Adjustment type
                </p>

                <div className="grid grid-cols-2 gap-2">

                  {(["reduce", "increase"] as const).map(
                    option => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={mode === option}
                        onClick={() => {
                          setMode(option);
                          setAdjustment(0);
                        }}
                        className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                          mode === option
                            ? "border-violet-300 bg-violet-50 text-violet-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {option === "reduce"
                          ? "Reduce capacity"
                          : "Increase capacity"}
                      </button>
                    ),
                  )}

                </div>

              </div>

              {/* Seat adjustment */}

              <div>

                <div className="flex items-center justify-between">

                  <label
                    htmlFor="optimization-adjustment"
                    className="text-xs font-medium text-slate-600"
                  >
                    {mode === "reduce"
                      ? "Seats to reduce"
                      : "Additional seats"}
                  </label>

                  <span className="text-lg font-semibold tabular-nums text-violet-700">
                    {formatCount(effectiveAdjustment)}
                  </span>

                </div>

                <input
                  id="optimization-adjustment"
                  type="range"
                  min={0}
                  max={maximumAdjustment}
                  step={1}
                  disabled={maximumAdjustment === 0}
                  value={effectiveAdjustment}
                  onChange={event =>
                    setAdjustment(
                      Number(event.target.value),
                    )
                  }
                  className="mt-3 w-full accent-violet-600"
                />

                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>0</span>
                  <span>{maximumAdjustment} seats</span>
                </div>

                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  {mode === "reduce"
                    ? "Reductions are limited to currently available capacity."
                    : "Additional capacity is hypothetical and requires procurement approval."}
                </p>

              </div>

              {/* Optional scenario pricing */}

              <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-3">

                <div>

                  <label
                    htmlFor="optimization-currency"
                    className="mb-2 block text-xs font-medium text-slate-600"
                  >
                    Currency
                  </label>

                  <select
                    id="optimization-currency"
                    value={currency}
                    onChange={event =>
                      setCurrency(event.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>

                </div>

                <div>

                  <label
                    htmlFor="optimization-price"
                    className="mb-2 block text-xs font-medium text-slate-600"
                  >
                    Assumed monthly price per seat
                  </label>

                  <input
                    id="optimization-price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={event =>
                      setPrice(event.target.value)
                    }
                    placeholder="Optional scenario price"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-violet-500"
                  />

                </div>

              </div>

            </div>

            {/* Projected outcomes */}

            <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/60 p-5">

              <h3 className="text-sm font-semibold text-slate-800">
                Projected Outcome
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Compare existing capacity with your proposed scenario.
              </p>

              {!scenario.valid ? (

                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
                >
                  <TriangleAlert
                    size={16}
                    className="shrink-0"
                  />
                  {scenario.validationMessage}
                </div>

              ) : (

                <>

                  <div className="mt-5 space-y-4">

                    {[
                      {
                        label: "Enabled seats",
                        current: formatCount(
                          product.purchasedSeats,
                        ),
                        projected: formatCount(
                          scenario.projectedPurchasedSeats,
                        ),
                      },
                      {
                        label: "Assigned seats",
                        current: formatCount(
                          product.assignedSeats,
                        ),
                        projected: formatCount(
                          scenario.projectedAssignedSeats,
                        ),
                      },
                      {
                        label: "Available capacity",
                        current: formatCount(
                          product.availableSeats,
                        ),
                        projected: formatCount(
                          scenario.projectedAvailableSeats,
                        ),
                      },
                      {
                        label: "Overallocated seats",
                        current: formatCount(
                          product.overallocatedSeats,
                        ),
                        projected: formatCount(
                          scenario.projectedOverallocatedSeats,
                        ),
                      },
                      {
                        label: "Allocation rate",
                        current: formatPercent(
                          scenario.currentAllocationPercent,
                        ),
                        projected: formatPercent(
                          scenario.projectedAllocationPercent,
                        ),
                      },
                    ].map(item => (

                      <div
                        key={item.label}
                        className="border-b border-slate-200 pb-3"
                      >

                        <p className="text-[11px] font-medium text-slate-500">
                          {item.label}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-3">

                          <span className="text-lg font-medium tabular-nums text-slate-500">
                            {item.current}
                          </span>

                          <ArrowRight
                            size={17}
                            className="text-slate-300"
                          />

                          <span className="text-lg font-semibold tabular-nums text-violet-700">
                            {item.projected}
                          </span>

                        </div>

                      </div>

                    ))}

                  </div>

                  <div className="mt-5 flex items-start gap-2">

                    {(scenario.projectedOverallocatedSeats ?? 0) > 0 ? (

                      <TriangleAlert
                        size={17}
                        className="shrink-0 text-amber-600"
                      />

                    ) : (

                      <Info
                        size={17}
                        className="shrink-0 text-teal-600"
                      />

                    )}

                    <p className="text-xs leading-relaxed text-slate-600">
                      {(scenario.projectedOverallocatedSeats ?? 0) > 0
                        ? "The proposed scenario does not resolve the existing capacity shortfall."
                        : "The proposed capacity covers current assignments. Future demand must still be evaluated."}
                    </p>

                  </div>

                </>

              )}

            </div>

          </div>

          {/* Financial impact */}

          <div className="border-t border-slate-100 p-5">

            <h3 className="text-sm font-semibold text-slate-800">
              Modeled Financial Impact
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Calculated using your manually entered
              hypothetical unit price.
            </p>

            <div className="mt-4 grid gap-3 md:grid-cols-2">

              <div className="rounded-lg border border-slate-200 p-4">

                <p className="text-xs text-slate-500">
                  {mode === "reduce"
                    ? "Modeled monthly cost reduction"
                    : "Modeled additional monthly cost"}
                </p>

                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(
                    scenario.modeledMonthlyCostChange,
                    currency,
                  )}
                </p>

              </div>

              <div className="rounded-lg border border-slate-200 p-4">

                <p className="text-xs text-slate-500">
                  {mode === "reduce"
                    ? "Modeled annual cost reduction"
                    : "Modeled additional annual cost"}
                </p>

                <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                  {formatMoney(
                    scenario.modeledAnnualCostChange,
                    currency,
                  )}
                </p>

              </div>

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
          All scenarios are hypothetical. Financial results
          exclude contractual restrictions, taxes and future
          demand. No actual license assignments, purchases
          or subscriptions are modified.
        </p>

      </div>

    </section>
  );
}
