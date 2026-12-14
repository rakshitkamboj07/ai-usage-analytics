/* =========================================================
   AI Usage Pulse
   License Utilization - License Health Monitor
   ========================================================= */

import { useId, useState } from "react";

import {
  ShieldCheck,
  ShieldAlert,
  CircleAlert,
  TriangleAlert,
  CheckCircle2,
  UserPlus,
  LoaderCircle,
  Info,
  Activity,
  ArrowUpRight,
} from "lucide-react";

import type {
  LicenseHealthMonitorProps,
  LicenseHealthStatus,
  LicenseHealthItem,
} from "../licenseUtilization.types";

import {
  formatCount,
  getLicenseHealthLabel,
  getLicenseHealthClasses,
  getLicenseHealthColor,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

type HealthFilter =
  | "all"
  | "attention"
  | "available"
  | "unavailable";

const FILTERS: readonly {
  value: HealthFilter;
  label: string;
}[] = [
  { value: "all", label: "All Products" },
  { value: "attention", label: "Needs Attention" },
  { value: "available", label: "Capacity Available" },
  { value: "unavailable", label: "Unavailable" },
];

const PRIORITY_ORDER = {
  high: 0,
  medium: 1,
  low: 2,
  info: 3,
} as const;


/* =========================================================
   SECTION 02 - Health Classification Helpers
   ========================================================= */

function needsAttention(
  status: LicenseHealthStatus,
): boolean {
  return (
    status === "overallocated" ||
    status === "fully_allocated" ||
    status === "near_capacity"
  );
}

function hasAvailableCapacity(
  status: LicenseHealthStatus,
): boolean {
  return (
    status === "healthy" ||
    status === "available"
  );
}

function getHealthIcon(
  status: LicenseHealthStatus,
) {
  switch (status) {
    case "overallocated":
      return ShieldAlert;

    case "fully_allocated":
    case "near_capacity":
      return TriangleAlert;

    case "healthy":
      return ShieldCheck;

    case "available":
      return UserPlus;

    default:
      return CircleAlert;
  }
}

function getHealthAction(
  status: LicenseHealthStatus,
): string {
  switch (status) {
    case "overallocated":
      return "Review subscription capacity";

    case "fully_allocated":
      return "Plan additional capacity";

    case "near_capacity":
      return "Monitor upcoming demand";

    case "healthy":
      return "Continue capacity monitoring";

    case "available":
      return "Review allocation opportunities";

    default:
      return "Verify inventory availability";
  }
}

function matchesFilter(
  item: LicenseHealthItem,
  filter: HealthFilter,
): boolean {
  switch (filter) {
    case "attention":
      return needsAttention(item.status);

    case "available":
      return hasAvailableCapacity(item.status);

    case "unavailable":
      return item.status === "unavailable";

    default:
      return true;
  }
}


/* =========================================================
   SECTION 03 - Main Component
   ========================================================= */

export default function LicenseHealthMonitor({
  items,
  status,
}: LicenseHealthMonitorProps) {

  const headingId = useId();

  const [filter, setFilter] =
    useState<HealthFilter>("all");

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const validItems =
    status === "success" ? items : [];

  const hasData = validItems.length > 0;

  const criticalCount = validItems.filter(
    (item) => item.status === "overallocated",
  ).length;

  const attentionCount = validItems.filter(
    (item) => needsAttention(item.status),
  ).length;

  const availableCount = validItems.filter(
    (item) => hasAvailableCapacity(item.status),
  ).length;

  const unavailableCount = validItems.filter(
    (item) => item.status === "unavailable",
  ).length;

  const filteredItems = validItems
    .filter((item) => matchesFilter(item, filter))
    .sort(
      (first, second) =>
        PRIORITY_ORDER[first.priority] -
        PRIORITY_ORDER[second.priority],
    );


  /* =======================================================
     SECTION 04 - Overall Health Status
     ======================================================= */

  const overallStatus = !hasData
    ? {
        title: "Health status unavailable",
        description:
          "Validated license inventory is required.",
        icon: CircleAlert,
        classes:
          "border-slate-200 bg-slate-50 text-slate-600",
      }
    : criticalCount > 0
      ? {
          title: "Capacity Review Required",
          description:
            `${formatCount(criticalCount)} product(s) ` +
            "have assignments exceeding enabled capacity.",
          icon: ShieldAlert,
          classes:
            "border-red-200 bg-red-50 text-red-700",
        }
      : attentionCount > 0
        ? {
            title: "Capacity Planning Recommended",
            description:
              "One or more products are approaching " +
              "or have reached full allocation.",
            icon: TriangleAlert,
            classes:
              "border-amber-200 bg-amber-50 text-amber-700",
          }
        : unavailableCount > 0
          ? {
              title: "Incomplete Health Assessment",
              description:
                "Some product health information is unavailable.",
              icon: Info,
              classes:
                "border-slate-200 bg-slate-50 text-slate-600",
            }
          : {
              title: "Capacity Available",
              description:
                "No capacity pressure or overallocation " +
                "was detected in the available inventory.",
              icon: ShieldCheck,
              classes:
                "border-emerald-200 bg-emerald-50 text-emerald-700",
            };

  const OverallIcon = overallStatus.icon;


  /* =======================================================
     SECTION 05 - Summary Metrics
     ======================================================= */

  const summaryMetrics = [
    {
      id: "monitored",
      label: "Monitored Products",
      value: validItems.length,
      icon: Activity,
      classes: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      id: "attention",
      label: "Needs Attention",
      value: attentionCount,
      icon: TriangleAlert,
      classes: "text-amber-600",
      background: "bg-amber-50",
    },
    {
      id: "available",
      label: "Capacity Available",
      value: availableCount,
      icon: CheckCircle2,
      classes: "text-emerald-600",
      background: "bg-emerald-50",
    },
    {
      id: "critical",
      label: "Overallocated Products",
      value: criticalCount,
      icon: ShieldAlert,
      classes: "text-red-600",
      background: "bg-red-50",
    },
  ];


  /* =======================================================
     SECTION 06 - Main Layout
     ======================================================= */

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        flex h-full min-w-0 flex-col
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >

      {/* Section Header */}

      <div className="flex items-start gap-3">

        <div className="
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-xl bg-emerald-50
          text-emerald-600
        ">
          <ShieldCheck
            size={23}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </div>

        <div className="min-w-0">

          <h2
            id={headingId}
            className="
              text-base font-semibold
              tracking-tight text-slate-900
            "
          >
            License Health Monitor
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Subscription capacity, allocation
            risks and inventory health.
          </p>

        </div>

      </div>


      {/* Loading State */}

      {isLoading && (
        <div
          role="status"
          className="
            flex min-h-64 flex-col
            items-center justify-center
            gap-3 text-slate-500
          "
        >
          <LoaderCircle
            size={28}
            className="animate-spin text-blue-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Evaluating license health...
          </p>
        </div>
      )}


      {/* Error and Unavailable States */}

      {!isLoading && !hasData && (
        <div
          role={isError ? "alert" : "status"}
          className="
            mt-5 flex min-h-64 flex-col
            items-center justify-center gap-3
            rounded-xl border border-dashed
            border-slate-200 bg-slate-50
            p-6 text-center
          "
        >
          <CircleAlert
            size={30}
            className="text-slate-400"
            aria-hidden="true"
          />

          <p className="
            text-sm font-medium text-slate-700
          ">
            {isError
              ? "Unable to evaluate license health"
              : isDisabled
                ? "License health unavailable for this session"
                : "No validated license inventory available"}
          </p>

          <p className="
            max-w-sm text-xs leading-relaxed
            text-slate-500
          ">
            Health assessments will appear when
            an authorized inventory response
            becomes available.
          </p>
        </div>
      )}


      {/* Available Health Content */}

      {hasData && (
        <div className="mt-5 space-y-5">

          {/* Overall Health Assessment */}

          <div className={`
            flex items-start gap-3
            rounded-xl border p-4
            ${overallStatus.classes}
          `}>

            <OverallIcon
              size={23}
              strokeWidth={1.8}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />

            <div className="min-w-0">

              <p className="text-sm font-semibold">
                {overallStatus.title}
              </p>

              <p className="
                mt-1 text-xs leading-relaxed
              ">
                {overallStatus.description}
              </p>

            </div>

          </div>


          {/* Health Summary Grid */}

          <div className="grid grid-cols-2 gap-3">

            {summaryMetrics.map((metric) => {

              const Icon = metric.icon;

              return (
                <div
                  key={metric.id}
                  className="
                    min-w-0 rounded-xl
                    border border-slate-200
                    bg-white p-3
                  "
                >

                  <div className={`
                    flex h-8 w-8 items-center
                    justify-center rounded-lg
                    ${metric.background}
                    ${metric.classes}
                  `}>
                    <Icon
                      size={16}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </div>

                  <p className={`
                    mt-3 text-2xl font-bold
                    tracking-tight tabular-nums
                    ${metric.classes}
                  `}>
                    {formatCount(metric.value)}
                  </p>

                  <p className="
                    mt-1 text-[11px]
                    leading-relaxed text-slate-500
                  ">
                    {metric.label}
                  </p>

                </div>
              );
            })}

          </div>

          <p className="
            text-[10px] leading-relaxed
            text-slate-500
          ">
            Overallocated products are included
            in the Needs Attention count.
          </p>


          {/* Interactive Health Filters */}

          <div
            role="group"
            aria-label="Filter product health"
            className="flex flex-wrap gap-2"
          >

            {FILTERS.map((option) => {

              const active =
                filter === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setFilter(option.value)
                  }
                  className={`
                    rounded-lg border
                    px-3 py-2 text-[11px]
                    font-medium transition-colors
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                    ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }
                  `}
                >
                  {option.label}
                </button>
              );
            })}

          </div>


          {/* Product Health List */}

          <div className="space-y-3">

            <div className="
              flex items-center justify-between
              gap-2
            ">
              <h3 className="
                text-xs font-semibold
                text-slate-700
              ">
                Product Health Assessment
              </h3>

              <span
                aria-live="polite"
                className="
                  text-[11px] text-slate-500
                "
              >
                {formatCount(filteredItems.length)}
                {" "}products
              </span>
            </div>

            {filteredItems.length === 0 ? (

              <div className="
                rounded-xl border border-dashed
                border-slate-200 bg-slate-50
                p-6 text-center
              ">
                <p className="
                  text-xs text-slate-500
                ">
                  No products match the
                  selected health filter.
                </p>
              </div>

            ) : (

              filteredItems.map((item) => {

                const Icon =
                  getHealthIcon(item.status);

                const healthColor =
                  getLicenseHealthColor(
                    item.status,
                  );

                return (
                  <article
                    key={item.id}
                    className="
                      rounded-xl border
                      border-slate-200 bg-white
                      p-4 transition-shadow
                      hover:shadow-sm
                    "
                  >

                    <div className="
                      flex items-start gap-3
                    ">

                      <div
                        className="
                          flex h-10 w-10 shrink-0
                          items-center justify-center
                          rounded-xl
                        "
                        style={{
                          color: healthColor,
                          backgroundColor:
                            `${healthColor}14`,
                        }}
                      >
                        <Icon
                          size={20}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="
                        min-w-0 flex-1
                      ">

                        <h4 className="
                          break-words text-xs
                          font-semibold
                          leading-relaxed
                          text-slate-900
                        ">
                          {item.title}
                        </h4>

                        <span className={`
                          mt-2 inline-flex
                          items-center gap-1.5
                          rounded-full border
                          px-2 py-1
                          text-[10px] font-medium
                          ${getLicenseHealthClasses(
                            item.status,
                          )}
                        `}>

                          <span
                            aria-hidden="true"
                            className="
                              h-1.5 w-1.5
                              shrink-0 rounded-full
                            "
                            style={{
                              backgroundColor:
                                healthColor,
                            }}
                          />

                          {getLicenseHealthLabel(
                            item.status,
                          )}

                        </span>

                        <p className="
                          mt-2 text-[11px]
                          leading-relaxed
                          text-slate-500
                        ">
                          {item.description}
                        </p>

                      </div>

                    </div>


                    {/* Recommended Next Action */}

                    <div className="
                      mt-3 flex items-start gap-2
                      border-t border-slate-100
                      pt-3
                    ">

                      <ArrowUpRight
                        size={14}
                        className="
                          mt-0.5 shrink-0
                          text-slate-400
                        "
                        aria-hidden="true"
                      />

                      <div>

                        <p className="
                          text-[10px] font-medium
                          text-slate-500
                        ">
                          Suggested action
                        </p>

                        <p className="
                          mt-1 text-[11px]
                          font-medium
                          text-slate-700
                        ">
                          {getHealthAction(
                            item.status,
                          )}
                        </p>

                      </div>

                    </div>

                  </article>
                );
              })

            )}

          </div>


          {/* Interpretation Note */}

          <div className="
            flex items-start gap-2
            border-t border-slate-100 pt-4
          ">

            <Info
              size={15}
              className="
                mt-0.5 shrink-0 text-slate-400
              "
              aria-hidden="true"
            />

            <p className="
              text-[11px] leading-relaxed
              text-slate-500
            ">
              Health assessments are based on
              license allocation and enabled
              capacity. They do not establish
              employee activity, subscription
              costs or service availability.
              Suggested actions require
              administrator review.
            </p>

          </div>

        </div>
      )}

    </section>
  );
}