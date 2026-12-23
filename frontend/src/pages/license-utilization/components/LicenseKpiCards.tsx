/* =========================================================
   AI Usage Pulse
   License Utilization - Compact KPI Cards
   ========================================================= */

import {
  Layers3,
  UserCheck,
  UserPlus,
  ChartPie,
  TriangleAlert,
  Package,
  CalendarDays,
  LoaderCircle,
  CircleAlert,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type {
  LicenseKpiCardsProps,
  NullableNumber,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  formatSnapshotDate,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - KPI Configuration
   ========================================================= */

interface KpiCardConfig {
  readonly id: string;
  readonly title: string;
  readonly value: NullableNumber;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly iconClasses: string;
  readonly valueClasses: string;
  readonly percentage?: boolean;
}


/* =========================================================
   SECTION 02 - Main Component
   ========================================================= */

export default function LicenseKpiCards({
  data,
  status,
}: LicenseKpiCardsProps) {

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const isAvailable =
    status === "success" &&
    data.dataAvailable;

  const hasOverallocation =
    isAvailable &&
    data.totalOverallocatedSeats !== null &&
    data.totalOverallocatedSeats > 0;


  /* =======================================================
     SECTION 03 - Dynamic KPI Definitions
     ======================================================= */

  const cards: readonly KpiCardConfig[] = [

    {
      id: "enabled-seats",

      title: "Enabled Licenses",

      value: data.totalEnabledSeats,

      description: "Total enabled seat capacity",

      icon: Layers3,

      iconClasses:
        "bg-blue-100 text-blue-600",

      valueClasses:
        "text-slate-900",
    },

    {
      id: "assigned-seats",

      title: "Assigned Licenses",

      value: data.totalAssignedSeats,

      description: "Current license assignments",

      icon: UserCheck,

      iconClasses:
        "bg-violet-100 text-violet-600",

      valueClasses:
        "text-slate-900",
    },

    {
      id: "available-seats",

      title: "Available Licenses",

      value: data.totalAvailableSeats,

      description: "Unassigned enabled capacity",

      icon: UserPlus,

      iconClasses:
        "bg-emerald-100 text-emerald-600",

      valueClasses:
        "text-slate-900",
    },

    {
      id: "allocation-rate",

      title: "License Utilization",

      value: data.utilizationPercent,

      description: "Assigned seats / enabled seats",

      icon: ChartPie,

      iconClasses:
        "bg-teal-100 text-teal-600",

      valueClasses:
        "text-slate-900",

      percentage: true,
    },

    {
      id: "overallocated-seats",

      title: "Overallocated Seats",

      value: data.totalOverallocatedSeats,

      description: "Assignments above capacity",

      icon: TriangleAlert,

      iconClasses: hasOverallocation
        ? "bg-red-100 text-red-600"
        : "bg-orange-100 text-orange-600",

      valueClasses: hasOverallocation
        ? "text-red-600"
        : "text-slate-900",
    },

    {
      id: "licensed-products",

      title: "Licensed Products",

      value: data.totalLicensedProducts,

      description: "Products in current inventory",

      icon: Package,

      iconClasses:
        "bg-sky-100 text-sky-600",

      valueClasses:
        "text-slate-900",
    },
  ];


  /* =======================================================
     SECTION 04 - Status Handling
     ======================================================= */

  const statusMessage = isLoading
    ? "Loading license inventory..."
    : isError
      ? "Unable to retrieve license inventory."
      : isDisabled
        ? "License analytics are unavailable for this session."
        : !isAvailable
          ? "A validated license inventory is unavailable."
          : null;


  /* =======================================================
     SECTION 05 - Main Layout
     ======================================================= */

  return (

    <section
      aria-labelledby="license-overview-heading"
      aria-busy={isLoading}
      className="w-full space-y-3"
    >

      {/* Compact Section Header */}

      <div
        className="
          flex flex-col gap-2
          sm:flex-row
          sm:items-center
          sm:justify-between
        "
      >

        <div className="min-w-0">

          <h2
            id="license-overview-heading"
            className="
              text-base font-semibold
              tracking-tight text-slate-900
            "
          >
            License Overview
          </h2>

          <p
            className="
              mt-0.5 text-xs
              leading-4 text-slate-500
            "
          >
            Organization-level license allocation
            and capacity metrics.
          </p>

        </div>


        {/* Inventory Snapshot */}

        <div
          className="
            inline-flex w-fit shrink-0
            items-center gap-1.5
            rounded-lg border border-slate-200
            bg-white px-2.5 py-1.5
            text-[11px] font-medium
            text-slate-600 shadow-sm
          "
        >

          <CalendarDays
            size={13}
            strokeWidth={1.8}
            className="shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <span>

            Snapshot:{" "}

            <span className="text-slate-800">

              {isAvailable
                ? formatSnapshotDate(data.snapshotDate)
                : "N/A"}

            </span>

          </span>

        </div>

      </div>


      {/* ===================================================
          SECTION 06 - Loading and Error States
          =================================================== */}

      {statusMessage && (

        <div
          role={isError ? "alert" : "status"}
          className={`
            flex items-center gap-2
            rounded-lg border
            px-3 py-2 text-xs
            ${
              isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }
          `}
        >

          {isLoading ? (

            <LoaderCircle
              size={15}
              className="shrink-0 animate-spin"
              aria-hidden="true"
            />

          ) : (

            <CircleAlert
              size={15}
              className="shrink-0"
              aria-hidden="true"
            />

          )}

          <span>{statusMessage}</span>

        </div>

      )}


      {/* ===================================================
          SECTION 07 - Compact Responsive KPI Grid
          =================================================== */}

      <div
        className="
          grid grid-cols-1
          gap-3
          sm:grid-cols-2
          lg:grid-cols-3
        "
      >

        {cards.map((card) => {

          const Icon = card.icon;

          const displayValue = !isAvailable
            ? "N/A"
            : card.percentage
              ? formatPercentage(card.value)
              : formatCount(card.value);

          const isOverallocationCard =
            card.id === "overallocated-seats" &&
            hasOverallocation;

          return (

            <article
              key={card.id}
              className={`
                group relative
                flex min-h-[78px] min-w-0
                items-center gap-3
                rounded-lg border
                bg-white px-3 py-2.5
                shadow-sm
                transition-all duration-200
                hover:shadow-md
                ${
                  isOverallocationCard
                    ? "border-red-200 hover:border-red-300"
                    : "border-slate-200 hover:border-blue-200"
                }
              `}
            >

              {/* Left Icon */}

              <div
                className={`
                  flex h-9 w-9
                  shrink-0 items-center
                  justify-center rounded-lg
                  transition-transform duration-200
                  group-hover:scale-105
                  ${card.iconClasses}
                `}
              >

                <Icon
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />

              </div>


              {/* Metric Content */}

              <div className="min-w-0 flex-1">

                {/* Dynamic Value */}

                <div
                  className="
                    flex min-h-6
                    flex-wrap items-center
                    gap-x-2 gap-y-0.5
                  "
                >

                  {isLoading ? (

                    <div
                      aria-label="Loading metric"
                      className="
                        h-5 w-16
                        animate-pulse rounded
                        bg-slate-200
                      "
                    />

                  ) : (

                    <p
                      className={`
                        break-words text-xl
                        font-bold leading-6
                        tracking-tight tabular-nums
                        ${
                          isAvailable
                            ? card.valueClasses
                            : "text-slate-400"
                        }
                      `}
                    >

                      {displayValue}

                    </p>

                  )}


                  {/* Compact Overallocation Warning */}

                  {isOverallocationCard && (

                    <span
                      className="
                        inline-flex items-center
                        gap-1 rounded-full
                        bg-red-50 px-1.5 py-0.5
                        text-[10px] font-medium
                        leading-3 text-red-700
                      "
                    >

                      <span
                        aria-hidden="true"
                        className="
                          h-1.5 w-1.5
                          rounded-full bg-red-500
                        "
                      />

                      Capacity exceeded

                    </span>

                  )}

                </div>


                {/* Metric Title */}

                <h3
                  className="
                    text-xs font-semibold
                    leading-4 text-slate-800
                  "
                >

                  {card.title}

                </h3>


                {/* Supporting Description */}

                <p
                  className="
                    mt-0.5 text-[11px]
                    leading-[14px]
                    text-slate-500
                  "
                >

                  {card.description}

                </p>

              </div>

            </article>

          );

        })}

      </div>


      {/* ===================================================
          SECTION 08 - Metric Interpretation
          =================================================== */}

      <p
        className="
          text-[11px] leading-4
          text-slate-500
        "
      >

        License utilization measures seat allocation.
        Employee activity is measured separately.
        Available and overallocated seats are
        calculated independently for each product.

      </p>

    </section>

  );

}