
import {
  ShoppingCart,
  Info,
  CircleCheck,
  TriangleAlert,
  Package,
} from "lucide-react";

import type {
  CapacityOptimizationSummary,
  CapacityStatus,
} from "../seatOptimization.types";

interface Props {
  readonly data: CapacityOptimizationSummary;
}

const statusConfig: Record<
  CapacityStatus,
  {
    label: string;
    className: string;
  }
> = {
  available: {
    label: "Capacity available",
    className: "bg-emerald-50 text-emerald-700",
  },
  fully_allocated: {
    label: "Fully allocated",
    className: "bg-slate-100 text-slate-600",
  },
  overallocated: {
    label: "Capacity exception",
    className: "bg-amber-50 text-amber-700",
  },
};

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function formatProductName(name: string): string {
  return name.replace(/_/g, " ");
}

export default function CapacityProcurementAssessment({
  data,
}: Props) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* Section header */}

      <div className="flex items-start gap-3 border-b border-slate-100 p-5">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <ShoppingCart size={20} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Capacity &amp; Procurement Assessment
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Evaluate product-specific capacity before
            approving additional license procurement.
          </p>
        </div>

      </div>

      {/* Product assessments */}

      {data.products.length === 0 ? (

        <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Package
            size={28}
            className="text-slate-300"
          />

          <p className="text-sm font-medium text-slate-600">
            License inventory unavailable
          </p>

          <p className="text-xs text-slate-400">
            A validated inventory snapshot is required.
          </p>

        </div>

      ) : (

        <div className="divide-y divide-slate-100">

          {data.products.map((product) => {

            const status =
              statusConfig[product.capacityStatus];

            const scale = Math.max(
              product.purchasedSeats,
              product.assignedSeats,
              1,
            );

            const assignedWidth =
              Math.min(
                product.assignedSeats,
                product.purchasedSeats,
              ) / scale * 100;

            const availableWidth =
              product.availableSeats / scale * 100;

            const exceptionWidth =
              product.overallocatedSeats / scale * 100;

            return (
              <article
                key={product.toolId}
                className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
              >

                {/* Capacity position */}

                <div className="min-w-0">

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <h3 className="text-sm font-semibold text-slate-800">
                      {formatProductName(product.toolName)}
                    </h3>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${status.className}`}
                    >
                      {status.label}
                    </span>

                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">

                    <div>
                      <span className="text-xl font-semibold tabular-nums text-slate-900">
                        {formatCount(product.assignedSeats)}
                      </span>

                      <span className="ml-1 text-sm text-slate-400">
                        / {formatCount(product.purchasedSeats)}
                      </span>

                      <p className="mt-1 text-[11px] text-slate-500">
                        Assigned / enabled seats
                      </p>
                    </div>

                    <div className="text-right">

                      <p className="text-xl font-semibold tabular-nums text-slate-800">
                        {product.allocationPercent === null
                          ? "—"
                          : `${product.allocationPercent.toFixed(1)}%`}
                      </p>

                      <p className="mt-1 text-[11px] text-slate-500">
                        Allocation
                      </p>

                    </div>

                  </div>

                  {/* Capacity visualization */}

                  <div
                    className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100"
                    role="img"
                    aria-label={
                      `${product.assignedSeats} assigned, ` +
                      `${product.availableSeats} available, ` +
                      `${product.overallocatedSeats} overallocated seats`
                    }
                  >

                    <div
                      className="bg-violet-500"
                      style={{ width: `${assignedWidth}%` }}
                    />

                    <div
                      className="bg-emerald-200"
                      style={{ width: `${availableWidth}%` }}
                    />

                    <div
                      className="bg-amber-500"
                      style={{ width: `${exceptionWidth}%` }}
                    />

                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">

                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="h-2 w-2 rounded-sm bg-violet-500" />
                      Within capacity
                    </span>

                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="h-2 w-2 rounded-sm bg-emerald-200" />
                      Available
                    </span>

                    <span className="flex items-center gap-1.5 text-slate-500">
                      <span className="h-2 w-2 rounded-sm bg-amber-500" />
                      Overallocated
                    </span>

                  </div>

                </div>

                {/* Procurement intelligence */}

                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">

                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Procurement assessment
                  </p>

                  <div className="mt-3 flex items-start gap-2">

                    {product.overallocatedSeats > 0 ? (

                      <TriangleAlert
                        size={18}
                        className="mt-0.5 shrink-0 text-amber-600"
                      />

                    ) : product.availableSeats > 0 ? (

                      <CircleCheck
                        size={18}
                        className="mt-0.5 shrink-0 text-emerald-600"
                      />

                    ) : (

                      <Info
                        size={18}
                        className="mt-0.5 shrink-0 text-slate-500"
                      />

                    )}

                    <div>

                      <p className="text-sm font-semibold text-slate-800">

                        {product.overallocatedSeats > 0
                          ? `${formatCount(product.overallocatedSeats)} seat(s) above capacity`
                          : product.availableSeats > 0
                            ? `${formatCount(product.availableSeats)} seats available`
                            : "Review future demand"}

                      </p>

                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {product.procurementAssessment}
                      </p>

                    </div>

                  </div>

                </div>

              </article>
            );
          })}

        </div>

      )}

      {/* Methodology note */}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Capacity is assessed separately for each license
          product. Available seats do not establish
          transferable capacity or confirmed financial
          savings. Procurement decisions require business
          demand and entitlement verification.
        </p>

      </div>

    </section>
  );
}
