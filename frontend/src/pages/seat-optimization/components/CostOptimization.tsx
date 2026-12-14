
import {
  Wallet,
  ShieldCheck,
  Info,
  CircleDollarSign,
} from "lucide-react";

import type {
  CostOptimizationAssessment,
} from "../seatOptimization.types";

interface Props {
  readonly data: CostOptimizationAssessment;
}

function formatCurrency(
  value: number | null,
  currency: string | null,
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0 ||
    !currency
  ) {
    return "Unavailable";
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return "Unavailable";
  }
}

export default function CostOptimization({
  data,
}: Props) {

  const authorized =
    data.status !== "unauthorized";

  const hasPricing =
    data.status === "available" &&
    data.pricingAvailable &&
    data.products.some(
      product =>
        product.pricingAvailable &&
        product.pricingVerified,
    );

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* Header */}

      <div className="flex items-start gap-3 border-b border-slate-100 p-5">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          <Wallet size={20} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Cost Optimization
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Assess financial opportunities using verified
            license pricing and subscription terms.
          </p>
        </div>

      </div>

      {/* Financial assessment */}

      {!authorized ? (

        <div className="p-5">

          <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">

            <ShieldCheck
              size={22}
              className="mt-0.5 shrink-0 text-teal-700"
            />

            <div>

              <h3 className="text-sm font-semibold text-slate-800">
                Restricted financial analytics
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Actual license pricing and financial
                assessments require authorized access.
                Hypothetical cost scenarios can be
                evaluated in the Optimization Scenario Planner.
              </p>

            </div>

          </div>

        </div>

      ) : !hasPricing ? (

        <div className="p-5">

          <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">

            <CircleDollarSign
              size={24}
              className="mt-0.5 shrink-0 text-slate-400"
            />

            <div>

              <h3 className="text-sm font-semibold text-slate-800">
                Verified pricing unavailable
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Financial optimization requires approved
                product pricing, billing terms and
                confirmed purchasing conditions.
              </p>

            </div>

          </div>

        </div>

      ) : (

        <div className="overflow-x-auto p-5">

          <table className="w-full min-w-[600px] text-left">

            <thead>

              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">

                <th className="px-3 py-3">
                  License product
                </th>

                <th className="px-3 py-3">
                  Monthly unit cost
                </th>

                <th className="px-3 py-3">
                  Available capacity cost / month
                </th>

                <th className="px-3 py-3">
                  Available capacity cost / year
                </th>

              </tr>

            </thead>

            <tbody className="divide-y divide-slate-100">

              {data.products.map(product => {

                const verified =
                  product.pricingAvailable &&
                  product.pricingVerified;

                return (
                  <tr
                    key={product.toolId}
                    className="text-xs text-slate-600"
                  >

                    <td className="px-3 py-4 font-medium text-slate-800">
                      {product.toolName.replace(/_/g, " ")}
                    </td>

                    <td className="px-3 py-4 tabular-nums">
                      {verified
                        ? formatCurrency(
                            product.monthlyUnitCost,
                            product.currency,
                          )
                        : "Unavailable"}
                    </td>

                    <td className="px-3 py-4 tabular-nums">
                      {verified
                        ? formatCurrency(
                            product.availableCapacityMonthlyCost,
                            product.currency,
                          )
                        : "Unavailable"}
                    </td>

                    <td className="px-3 py-4 tabular-nums">
                      {verified
                        ? formatCurrency(
                            product.availableCapacityAnnualCost,
                            product.currency,
                          )
                        : "Unavailable"}
                    </td>

                  </tr>
                );
              })}

            </tbody>

          </table>

          {!data.pricingComplete && (
            <p className="mt-3 text-xs text-amber-700">
              Pricing coverage is incomplete.
              A complete portfolio cost assessment
              cannot currently be established.
            </p>
          )}

        </div>

      )}

      {/* Financial decision framework */}

      <div className="grid gap-4 border-t border-slate-100 p-5 md:grid-cols-3">

        <div>

          <h3 className="text-xs font-semibold text-slate-800">
            Pricing validation
          </h3>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Confirm approved product-specific
            pricing and billing currency.
          </p>

        </div>

        <div>

          <h3 className="text-xs font-semibold text-slate-800">
            Contract assessment
          </h3>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Review renewal dates, minimum commitments
            and permitted seat reductions.
          </p>

        </div>

        <div>

          <h3 className="text-xs font-semibold text-slate-800">
            Financial opportunity
          </h3>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Quantify potential savings only after
            validating eligible capacity adjustments.
          </p>

        </div>

      </div>

      {/* Methodology */}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <div className="space-y-1 text-[11px] leading-relaxed text-slate-500">

          <p>
            Available capacity cost does not represent
            confirmed recoverable expenditure or realized
            savings.
          </p>

          {data.sourceLimitations.map((limitation, index) => (
            <p key={index}>
              {limitation}
            </p>
          ))}

        </div>

      </div>

    </section>
  );
}
