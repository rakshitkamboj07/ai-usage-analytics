/* =========================================================
   AI Usage Pulse
   License Utilization - KPI Cards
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
   SECTION 01 - KPI Card Configuration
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
        "bg-blue-50 text-blue-600",

      valueClasses:
        "text-slate-900",
    },

    {
      id: "assigned-seats",

      title: "Assigned Licenses",

      value: data.totalAssignedSeats,

      description: "Total consumed license seats",

      icon: UserCheck,

      iconClasses:
        "bg-emerald-50 text-emerald-600",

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
        "bg-cyan-50 text-cyan-600",

      valueClasses:
        "text-cyan-700",
    },

    {
      id: "allocation-rate",

      title: "License Utilization",

      value: data.utilizationPercent,

      description: "Assigned seats / enabled seats",

      icon: ChartPie,

      iconClasses:
        "bg-violet-50 text-violet-600",

      valueClasses:
        "text-violet-700",

      percentage: true,
    },

    {
      id: "overallocated-seats",

      title: "Overallocated Seats",

      value: data.totalOverallocatedSeats,

      description: "Assignments above capacity",

      icon: TriangleAlert,

      iconClasses: hasOverallocation
        ? "bg-red-50 text-red-600"
        : "bg-slate-100 text-slate-500",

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
        "bg-indigo-50 text-indigo-600",

      valueClasses:
        "text-slate-900",
    },
  ];


  /* =======================================================
     SECTION 04 - Status Description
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
     SECTION 05 - Component Layout
     ======================================================= */

  return (

    <section
      aria-labelledby="license-overview-heading"
      aria-busy={isLoading}
      className="w-full space-y-4"
    >

      {/* Section Header */}

      <div className="
        flex flex-col gap-2
        sm:flex-row
        sm:items-center
        sm:justify-between
      ">

        <div>

          <h2
            id="license-overview-heading"
            className="
              text-lg font-semibold
              tracking-tight text-slate-900
            "
          >
            License Overview
          </h2>

          <p className="
            mt-1 text-xs
            leading-relaxed text-slate-500
          ">
            Organization-level license allocation
            and capacity metrics.
          </p>

        </div>

        <div className="
          inline-flex w-fit items-center
          gap-2 rounded-lg
          border border-slate-200
          bg-white px-3 py-2
          text-xs font-medium text-slate-500
        ">

          <CalendarDays
            size={14}
            className="shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <span>
            Snapshot:{" "}
            <span className="text-slate-700">

              {isAvailable
                ? formatSnapshotDate(data.snapshotDate)
                : "N/A"}

            </span>
          </span>

        </div>

      </div>


      {/* Loading and Availability Status */}

      {statusMessage && (

        <div
          role={isError ? "alert" : "status"}
          className={`
            flex items-center gap-2
            rounded-lg border
            px-4 py-3 text-xs
            ${
              isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }
          `}
        >

          {isLoading ? (

            <LoaderCircle
              size={16}
              className="shrink-0 animate-spin"
              aria-hidden="true"
            />

          ) : (

            <CircleAlert
              size={16}
              className="shrink-0"
              aria-hidden="true"
            />

          )}

          <span>{statusMessage}</span>

        </div>

      )}


      {/* Responsive KPI Grid */}

      <div className="
        grid grid-cols-1
        gap-4
        sm:grid-cols-2
        lg:grid-cols-3
        2xl:grid-cols-6
      ">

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
                relative min-w-0
                overflow-hidden rounded-xl
                border bg-white
                p-4 shadow-sm
                transition-shadow duration-200
                hover:shadow-md
                ${
                  isOverallocationCard
                    ? "border-red-200"
                    : "border-slate-200"
                }
              `}
            >

              {/* Card Title and Icon */}

              <div className="
                flex items-start
                justify-between gap-2
              ">

                <h3 className="
                  min-w-0 text-xs
                  font-medium leading-relaxed
                  text-slate-500
                ">
                  {card.title}
                </h3>

                <div className={`
                  flex h-9 w-9
                  shrink-0 items-center
                  justify-center rounded-lg
                  ${card.iconClasses}
                `}>

                  <Icon
                    size={18}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />

                </div>

              </div>


              {/* Dynamic Metric Value */}

              <div className="mt-3">

                {isLoading ? (

                  <div
                    aria-label="Loading metric"
                    className="
                      h-8 w-20 animate-pulse
                      rounded-md bg-slate-200
                    "
                  />

                ) : (

                  <p className={`
                    break-words text-2xl
                    font-bold tracking-tight
                    tabular-nums
                    ${
                      isAvailable
                        ? card.valueClasses
                        : "text-slate-400"
                    }
                  `}>

                    {displayValue}

                  </p>

                )}

              </div>


              {/* Metric Description */}

              <p className="
                mt-2 text-[11px]
                leading-relaxed text-slate-500
              ">

                {card.description}

              </p>


              {/* Overallocation Indicator */}

              {isOverallocationCard && (

                <div className="
                  mt-3 inline-flex
                  items-center gap-1.5
                  rounded-md bg-red-50
                  px-2 py-1
                  text-[10px] font-semibold
                  text-red-700
                ">

                  <span
                    aria-hidden="true"
                    className="
                      h-1.5 w-1.5
                      rounded-full bg-red-500
                    "
                  />

                  Capacity exceeded

                </div>

              )}

            </article>

          );

        })}

      </div>


      {/* Metric Interpretation */}

      <p className="
        text-[11px] leading-relaxed
        text-slate-500
      ">

        License utilization represents seat
        allocation, not actual employee activity.
        Available and overallocated seats are
        calculated separately for each product.

      </p>

    </section>

  );
}