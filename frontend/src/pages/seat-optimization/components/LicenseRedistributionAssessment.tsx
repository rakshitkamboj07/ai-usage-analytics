
import {
  ArrowLeftRight,
  ShieldCheck,
  TriangleAlert,
  Info,
  ArrowRight,
} from "lucide-react";

import type {
  RedistributionOpportunity,
} from "../seatOptimization.types";

interface Props {
  readonly data: readonly RedistributionOpportunity[];
}

export default function LicenseRedistributionAssessment({
  data,
}: Props) {

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex items-start gap-3 border-b border-slate-100 p-5">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <ArrowLeftRight size={20} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900">
            License Redistribution Assessment
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Evaluate potential allocation adjustments
            and product-specific eligibility.
          </p>
        </div>

      </div>

      {data.length === 0 ? (

        <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Info
            size={26}
            className="text-slate-300"
          />

          <p className="text-sm font-medium text-slate-600">
            No redistribution opportunities identified
          </p>

          <p className="text-xs text-slate-400">
            No assessment can be made without
            eligible inventory observations.
          </p>

        </div>

      ) : (

        <div className="divide-y divide-slate-100">

          {data.map((item) => {

            const hasException =
              item.overallocatedSeats > 0;

            return (
              <article
                key={item.id}
                className="p-5"
              >

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <h3 className="text-sm font-semibold text-slate-800">
                    {item.toolName.replace(/_/g, " ")}
                  </h3>

                  <span
                    className={
                      hasException
                        ? "rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-700"
                        : "rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-medium text-blue-700"
                    }
                  >
                    {hasException
                      ? "Priority review"
                      : "Allocation opportunity"}
                  </span>

                </div>

                <div className="mt-4 grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_32px_minmax(0,1.5fr)]">

                  {/* Current position */}

                  <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">

                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Current position
                    </p>

                    <div className="mt-2 flex items-center gap-2">

                      {hasException ? (
                        <TriangleAlert
                          size={18}
                          className="shrink-0 text-amber-600"
                        />
                      ) : (
                        <ArrowLeftRight
                          size={18}
                          className="shrink-0 text-blue-600"
                        />
                      )}

                      <span
                        className={`text-xl font-semibold tabular-nums ${
                          hasException
                            ? "text-amber-700"
                            : "text-slate-800"
                        }`}
                      >
                        {(
                          hasException
                            ? item.overallocatedSeats
                            : item.availableSeats
                        ).toLocaleString("en-US")}
                      </span>

                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      {hasException
                        ? "Seats above enabled capacity"
                        : "Available product capacity"}
                    </p>

                  </div>

                  <div className="hidden justify-center md:flex">

                    <ArrowRight
                      size={20}
                      className="text-slate-300"
                    />

                  </div>

                  {/* Proposed assessment */}

                  <div className="rounded-lg border border-slate-200 p-4">

                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Recommended assessment
                    </p>

                    <p className="mt-2 text-sm font-medium text-slate-800">
                      {hasException
                        ? "Reconcile existing assignments"
                        : "Evaluate eligible business demand"}
                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {item.assessment}
                    </p>

                  </div>

                </div>

                <div className="mt-3 flex items-start gap-2">

                  <ShieldCheck
                    size={15}
                    className="mt-0.5 shrink-0 text-teal-600"
                  />

                  <p className="text-[11px] leading-relaxed text-slate-500">

                    Confirmed transferable seats:{" "}

                    <span className="font-medium text-slate-700">
                      {item.confirmedTransferableSeats === null
                        ? "Not verified"
                        : item.confirmedTransferableSeats.toLocaleString(
                            "en-US",
                          )}
                    </span>

                    {item.requiresEligibilityReview &&
                      " — entitlement and assignment eligibility review required."}

                  </p>

                </div>

              </article>
            );
          })}

        </div>

      )}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Redistribution assessments are advisory.
          Different license products are not automatically
          interchangeable. No employee assignments or
          subscription entitlements are modified.
        </p>

      </div>

    </section>
  );
}
