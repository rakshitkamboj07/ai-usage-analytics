/* =========================================================
   AI Usage Pulse
   License Utilization - Product License Intelligence
   ========================================================= */

import {
  Package,
  Users,
  UserCheck,
  UserPlus,
  ShieldCheck,
  TriangleAlert,
  CircleAlert,
  CalendarDays,
  Sparkles,
  Video,
  Building2,
  Info,
} from "lucide-react";

import type {
  ProductLicenseCardProps,
  ProductLicense,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  formatSnapshotDate,
  calculateProgressWidth,
  getLicenseHealthLabel,
  getLicenseHealthClasses,
  getLicenseHealthColor,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Product Icon
   ========================================================= */

function getProductIcon(product: ProductLicense) {

  const name = product.productName.toLowerCase();

  if (
    name.includes("teams") &&
    name.includes("department")
  ) {
    return Building2;
  }

  if (product.productCategory === "paid_copilot") {
    return Sparkles;
  }

  if (product.productCategory === "teams_premium") {
    return Video;
  }

  return Package;
}


/* =========================================================
   SECTION 02 - Dynamic Product Insights
   ========================================================= */

function getProductInsight(
  product: ProductLicense,
): string {

  switch (product.healthStatus) {

    case "overallocated":
      return (
        `${formatCount(product.overallocatedSeats)} ` +
        "license assignments exceed enabled capacity. " +
        "Review the subscription inventory."
      );

    case "fully_allocated":
      return (
        "All enabled seats are assigned. " +
        "Review future capacity requirements."
      );

    case "near_capacity":
      return (
        `Only ${formatCount(product.availableSeats)} ` +
        "seats remain available. Monitor upcoming demand."
      );

    case "healthy":
      return (
        `${formatCount(product.availableSeats)} ` +
        "seats remain available within enabled capacity."
      );

    case "available":
      return (
        `${formatCount(product.availableSeats)} ` +
        "seats are available for potential future allocation."
      );

    default:
      return (
        "Allocation health cannot be determined " +
        "from the available inventory."
      );
  }
}


/* =========================================================
   SECTION 03 - Main Product License Card
   ========================================================= */

export default function ProductLicenseCard({
  product,
}: ProductLicenseCardProps) {

  const ProductIcon = getProductIcon(product);

  const healthLabel = getLicenseHealthLabel(
    product.healthStatus,
  );

  const healthClasses = getLicenseHealthClasses(
    product.healthStatus,
  );

  const healthColor = getLicenseHealthColor(
    product.healthStatus,
  );

  const progressWidth = calculateProgressWidth(
    product.utilizationPercent,
  );

  const hasOverallocation =
    product.overallocatedSeats > 0;

  const isCapacityRisk =
    product.healthStatus === "fully_allocated" ||
    product.healthStatus === "near_capacity";

  const isUnavailable =
    product.healthStatus === "unavailable";

  const InsightIcon = hasOverallocation
    ? CircleAlert
    : isCapacityRisk
      ? TriangleAlert
      : isUnavailable
        ? Info
        : ShieldCheck;

  const insightClasses = hasOverallocation
    ? "border-red-100 bg-red-50 text-red-700"
    : isCapacityRisk
      ? "border-amber-100 bg-amber-50 text-amber-700"
      : isUnavailable
        ? "border-slate-200 bg-slate-50 text-slate-600"
        : "border-emerald-100 bg-emerald-50 text-emerald-700";


  /* =======================================================
     SECTION 04 - Product Metrics
     ======================================================= */

  const metrics = [

    {
      id: "enabled",

      label: "Enabled Seats",

      value: product.enabledSeats,

      icon: Users,

      iconClasses: "text-blue-500",

      valueClasses: "text-slate-900",
    },

    {
      id: "assigned",

      label: "Assigned Seats",

      value: product.assignedSeats,

      icon: UserCheck,

      iconClasses: "text-violet-500",

      valueClasses: "text-slate-900",
    },

    {
      id: "available",

      label: "Available Seats",

      value: product.availableSeats,

      icon: UserPlus,

      iconClasses: "text-emerald-500",

      valueClasses: "text-emerald-700",
    },

    {
      id: "overallocated",

      label: "Overallocated",

      value: product.overallocatedSeats,

      icon: TriangleAlert,

      iconClasses: hasOverallocation
        ? "text-red-500"
        : "text-slate-400",

      valueClasses: hasOverallocation
        ? "text-red-600"
        : "text-slate-900",
    },
  ];


  /* =======================================================
     SECTION 05 - Component Layout
     ======================================================= */

  return (

    <article
      aria-label={`${product.productName} license inventory`}
      className={`
        relative flex h-full min-w-0
        flex-col overflow-hidden
        rounded-2xl border bg-white
        shadow-sm transition-shadow
        duration-200 hover:shadow-md
        ${
          hasOverallocation
            ? "border-red-200"
            : "border-slate-200"
        }
      `}
    >

      {/* Product Accent */}

      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{
          backgroundColor: product.color,
        }}
      />


      <div className="
        flex flex-1 flex-col
        gap-3 p-3
      ">

        {/* Product Identity */}

        <div className="
          flex items-start gap-2
        ">

          <div
            className="
              flex h-9 w-9
              shrink-0 items-center
              justify-center rounded-xl
            "
            style={{
              color: product.color,
              backgroundColor: `${product.color}14`,
            }}
          >

            <ProductIcon
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0 flex-1">

            <h3 className="
              break-words text-sm
              font-semibold leading-relaxed
              text-slate-900
            ">
              {product.productName}
            </h3>

            <p className="
              mt-1 text-[11px]
              text-slate-500
            ">
              Enterprise license inventory
            </p>

            <span
              className={`
                mt-1 inline-flex
                max-w-full items-center
                gap-1.5 rounded-full
                border px-2 py-0.5
                text-[10px] font-semibold
                ${healthClasses}
              `}
            >

              <span
                aria-hidden="true"
                className="
                  h-1.5 w-1.5 shrink-0
                  rounded-full
                "
                style={{
                  backgroundColor: healthColor,
                }}
              />

              {healthLabel}

            </span>

          </div>

        </div>


        {/* Primary Allocation Metric */}

        <div className="
          rounded-xl border
          border-slate-100
          bg-slate-50/70 p-2.5
        ">

          <div className="
            flex flex-wrap items-end
            justify-between gap-2
          ">

            <div className="min-w-0">

              <p className="
                text-[11px] font-medium
                text-slate-500
              ">
                Assigned / Enabled
              </p>

              <div className="
                mt-1 flex flex-wrap
                items-baseline gap-1.5
              ">

                <span className="
                  break-all text-xl
                  font-bold tracking-tight
                  tabular-nums text-slate-900
                ">
                  {formatCount(
                    product.assignedSeats,
                  )}
                </span>

                <span className="
                  text-lg font-medium
                  tabular-nums text-slate-400
                ">
                  / {formatCount(
                    product.enabledSeats,
                  )}
                </span>

              </div>

            </div>

            <div className="text-right">

              <p className="
                text-base font-bold
                tracking-tight tabular-nums
              "
                style={{
                  color: healthColor,
                }}
              >
                {formatPercentage(
                  product.utilizationPercent,
                )}
              </p>

              <p className="
                mt-1 text-[10px]
                text-slate-500
              ">
                Allocation rate
              </p>

            </div>

          </div>


          {/* Dynamic Capacity Indicator */}

          <div className="mt-2">

            {product.utilizationPercent !== null ? (

              <div
                role="meter"
                aria-label="License capacity allocation"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressWidth}
                aria-valuetext={
                  formatPercentage(
                    product.utilizationPercent,
                  )
                }
                className="
                  h-1.5 w-full overflow-hidden
                  rounded-full bg-slate-200
                "
              >

                <div
                  className="
                    h-full rounded-full
                    transition-all duration-500
                    motion-reduce:transition-none
                  "
                  style={{
                    width: `${progressWidth}%`,

                    backgroundColor:
                      hasOverallocation
                        ? "#DC2626"
                        : product.color,
                  }}
                />

              </div>

            ) : (

              <div className="
                h-1.5 w-full rounded-full
                bg-slate-200
              " />

            )}

            <div className="
              mt-1 flex items-center
              justify-between gap-2
              text-[10px] text-slate-500
            ">

              <span>0%</span>

              <span>100% capacity</span>

            </div>

            {hasOverallocation && (

              <p className="
                mt-1 text-[11px]
                font-medium text-red-600
              ">

                {formatCount(
                  product.overallocatedSeats,
                )}{" "}
                seats above enabled capacity

              </p>

            )}

          </div>

        </div>


        {/* Product Inventory Matrix */}

        <div className="
          grid grid-cols-2
          gap-3
        ">

          {metrics.map((metric) => {

            const Icon = metric.icon;

            return (

              <div
                key={metric.id}
                className="
                  min-w-0 rounded-lg
                  border border-slate-100
                  bg-white p-1.5
                "
              >

                <div className="
                  flex items-center gap-1.5
                ">

                  <Icon
                    size={14}
                    strokeWidth={1.8}
                    className={`
                      shrink-0
                      ${metric.iconClasses}
                    `}
                    aria-hidden="true"
                  />

                  <span className="
                    text-[11px]
                    leading-relaxed
                    text-slate-500
                  ">
                    {metric.label}
                  </span>

                </div>

                <p className={`
                  mt-1 break-words
                  text-base font-semibold
                  tracking-tight tabular-nums
                  ${metric.valueClasses}
                `}>
                  {formatCount(metric.value)}
                </p>

              </div>

            );

          })}

        </div>


        {/* Dynamic Product Insight */}

        <div className={`
          flex items-start gap-2
          rounded-lg border p-2
          ${insightClasses}
        `}>

          <InsightIcon
            size={15}
            strokeWidth={1.8}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />

          <div className="min-w-0">

            <p className="
              text-[11px] font-semibold
            ">
              Capacity Insight
            </p>

            <p className="
              mt-1 text-[11px]
              leading-relaxed
            ">
              {getProductInsight(product)}
            </p>

          </div>

        </div>


        {/* Inventory Snapshot Footer */}

        <div className="
          mt-auto flex flex-wrap
          items-center justify-between
          gap-2 border-t
          border-slate-100 pt-3
        ">

          <div className="
            flex items-center gap-1.5
            text-[10px] text-slate-500
          ">

            <CalendarDays
              size={13}
              aria-hidden="true"
            />

            <span>
              {formatSnapshotDate(
                product.snapshotDate,
              )}
            </span>

          </div>

          <span className="
            text-[10px] font-medium
            text-slate-500
          ">
            Inventory snapshot
          </span>

        </div>

      </div>

    </article>

  );
}