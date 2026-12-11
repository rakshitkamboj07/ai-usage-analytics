/* =========================================================
   AI Usage Pulse
   License Utilization - Intelligence & Action Center
   ========================================================= */

import { useId, useState } from "react";

import {
  Lightbulb,
  ShieldAlert,
  TriangleAlert,
  UserPlus,
  ClipboardCheck,
  CircleAlert,
  ArrowUpRight,
  LoaderCircle,
  Info,
  CheckCircle2,
  Target,
  ListChecks,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import type {
  LicenseActionCenterProps,
  LicenseAction,
  LicensePriority,
  LicenseActionCategory,
} from "../licenseUtilization.types";

import {
  formatCount,
  getPriorityClasses,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

type PriorityFilter =
  | "all"
  | LicensePriority;

const PRIORITY_ORDER: Record<
  LicensePriority,
  number
> = {
  high: 0,
  medium: 1,
  low: 2,
  info: 3,
};

const PRIORITY_FILTERS: readonly {
  value: PriorityFilter;
  label: string;
}[] = [
  { value: "all", label: "All Actions" },
  { value: "high", label: "High Priority" },
  { value: "medium", label: "Medium Priority" },
  { value: "low", label: "Low Priority" },
  { value: "info", label: "Information" },
];

const PRIORITY_LABELS: Record<
  LicensePriority,
  string
> = {
  high: "High Priority",
  medium: "Medium Priority",
  low: "Low Priority",
  info: "Information",
};


/* =========================================================
   SECTION 02 - Action Category Presentation
   ========================================================= */

const ACTION_CATEGORIES = {

  overallocation: {
    label: "Overallocation Risk",
    icon: ShieldAlert,
    color: "#DC2626",
    classes: "bg-red-50 text-red-600",
  },

  capacity_planning: {
    label: "Capacity Planning",
    icon: TriangleAlert,
    color: "#D97706",
    classes: "bg-amber-50 text-amber-600",
  },

  allocation_opportunity: {
    label: "Allocation Opportunity",
    icon: UserPlus,
    color: "#059669",
    classes: "bg-emerald-50 text-emerald-600",
  },

  inventory_review: {
    label: "Inventory Review",
    icon: ClipboardCheck,
    color: "#2563EB",
    classes: "bg-blue-50 text-blue-600",
  },

  data_availability: {
    label: "Data Availability",
    icon: Info,
    color: "#64748B",
    classes: "bg-slate-100 text-slate-600",
  },

} as const;


/* =========================================================
   SECTION 03 - Action Helpers
   ========================================================= */

function getActionCategory(
  category: LicenseActionCategory,
) {
  return ACTION_CATEGORIES[category];
}


function getPriorityBorder(
  priority: LicensePriority,
): string {

  switch (priority) {

    case "high":
      return "border-red-200";

    case "medium":
      return "border-amber-200";

    case "low":
      return "border-emerald-200";

    default:
      return "border-slate-200";
  }
}


function getAffectedSeatsLabel(
  category: LicenseActionCategory,
): string {

  switch (category) {

    case "overallocation":
      return "Excess Assignments";

    case "allocation_opportunity":
      return "Available Seats";

    case "capacity_planning":
      return "Remaining Capacity";

    default:
      return "Affected Seats";
  }
}


/* =========================================================
   SECTION 04 - Individual Action Card
   ========================================================= */

interface ActionCardProps {
  readonly action: LicenseAction;
}

function ActionCard({
  action,
}: ActionCardProps) {

  const detailsId = useId();

  const [expanded, setExpanded] =
    useState(true);

  const category = getActionCategory(
    action.category,
  );

  const CategoryIcon = category.icon;

  return (

    <article
      className={`
        relative flex h-full min-w-0
        flex-col overflow-hidden
        rounded-xl border bg-white
        transition-shadow hover:shadow-sm
        ${getPriorityBorder(action.priority)}
      `}
    >

      {/* Priority Accent */}

      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={{
          backgroundColor: category.color,
        }}
      />


      <div className="
        flex flex-1 flex-col
        gap-4 p-4 sm:p-5
      ">

        {/* Action Identity */}

        <div className="
          flex items-start gap-3
        ">

          <div className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl
            ${category.classes}
          `}>

            <CategoryIcon
              size={22}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0 flex-1">

            <p
              className="
                text-[10px] font-semibold
                uppercase tracking-wide
              "
              style={{
                color: category.color,
              }}
            >
              {category.label}
            </p>

            <h3 className="
              mt-1 break-words
              text-sm font-semibold
              leading-relaxed text-slate-900
            ">
              {action.title}
            </h3>

            <span className={`
              mt-2 inline-flex
              rounded-md px-2 py-1
              text-[10px] font-semibold
              ${getPriorityClasses(
                action.priority,
              )}
            `}>

              {PRIORITY_LABELS[action.priority]}

            </span>

          </div>

        </div>


        {/* Associated Product */}

        {action.productName !== null && (

          <div className="
            rounded-lg border
            border-slate-100
            bg-slate-50 px-3 py-2
          ">

            <p className="
              text-[10px] text-slate-500
            ">
              Associated Product
            </p>

            <p className="
              mt-1 break-words
              text-xs font-medium
              text-slate-700
            ">
              {action.productName}
            </p>

          </div>

        )}


        {/* Dynamic Finding */}

        <div>

          <p className="
            text-[11px] font-semibold
            text-slate-700
          ">
            Inventory Finding
          </p>

          <p className="
            mt-2 text-xs leading-relaxed
            text-slate-500
          ">
            {action.description}
          </p>

        </div>


        {/* Affected Capacity */}

        {action.affectedSeats !== null && (

          <div className="
            flex items-center
            justify-between gap-3
            rounded-xl border
            border-slate-200 p-3
          ">

            <div>

              <p className="
                text-[11px] font-medium
                text-slate-500
              ">
                {getAffectedSeatsLabel(
                  action.category,
                )}
              </p>

              <p className="
                mt-1 text-[10px]
                text-slate-400
              ">
                Recorded inventory
              </p>

            </div>

            <p
              className="
                text-2xl font-bold
                tracking-tight tabular-nums
              "
              style={{
                color: category.color,
              }}
            >
              {formatCount(
                action.affectedSeats,
              )}
            </p>

          </div>

        )}


        {/* Recommendation Toggle */}

        <div className="
          mt-auto border-t
          border-slate-100 pt-3
        ">

          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() =>
              setExpanded((previous) => !previous)
            }
            className="
              flex w-full items-center
              justify-between gap-2
              rounded-md py-1
              text-left text-xs
              font-semibold text-slate-700
              hover:text-blue-700
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
            "
          >

            <span className="
              flex items-center gap-2
            ">

              <ArrowUpRight
                size={15}
                className="text-blue-600"
                aria-hidden="true"
              />

              Recommended Action

            </span>

            {expanded ? (

              <ChevronUp
                size={16}
                aria-hidden="true"
              />

            ) : (

              <ChevronDown
                size={16}
                aria-hidden="true"
              />

            )}

          </button>


          <div
            id={detailsId}
            hidden={!expanded}
            className="
              mt-3 rounded-lg
              bg-slate-50 p-3
            "
          >

            <p className="
              text-xs leading-relaxed
              text-slate-600
            ">
              {action.recommendation}
            </p>

            <div className="
              mt-3 flex items-center
              gap-1.5 text-[10px]
              text-slate-500
            ">

              <ClipboardCheck
                size={13}
                aria-hidden="true"
              />

              Administrator review required

            </div>

          </div>

        </div>

      </div>

    </article>

  );
}


/* =========================================================
   SECTION 05 - Main Action Center Component
   ========================================================= */

export default function LicenseActionCenter({
  actions,
  status,
}: LicenseActionCenterProps) {

  const headingId = useId();

  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("all");

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const isSuccess = status === "success";

  const availableActions =
    isSuccess ? actions : [];


  /* =======================================================
     SECTION 06 - Dynamic Priority Metrics
     ======================================================= */

  const highPriorityCount =
    availableActions.filter(
      (action) => action.priority === "high",
    ).length;

  const mediumPriorityCount =
    availableActions.filter(
      (action) => action.priority === "medium",
    ).length;

  const lowPriorityCount =
    availableActions.filter(
      (action) => action.priority === "low",
    ).length;

  const informationCount =
    availableActions.filter(
      (action) => action.priority === "info",
    ).length;

  const hasUnavailableInventory =
    availableActions.some(
      (action) =>
        action.category === "data_availability",
    );

  const filteredActions = availableActions
    .filter(
      (action) =>
        priorityFilter === "all" ||
        action.priority === priorityFilter,
    )
    .sort(
      (first, second) =>
        PRIORITY_ORDER[first.priority] -
        PRIORITY_ORDER[second.priority],
    );


  /* =======================================================
     SECTION 07 - Summary Configuration
     ======================================================= */

  const summaryMetrics = [
    {
      id: "high",
      label: "High Priority",
      value: highPriorityCount,
      icon: ShieldAlert,
      classes: "bg-red-50 text-red-600",
    },
    {
      id: "medium",
      label: "Medium Priority",
      value: mediumPriorityCount,
      icon: TriangleAlert,
      classes: "bg-amber-50 text-amber-600",
    },
    {
      id: "low",
      label: "Low Priority",
      value: lowPriorityCount,
      icon: Target,
      classes: "bg-emerald-50 text-emerald-600",
    },
    {
      id: "info",
      label: "Information",
      value: informationCount,
      icon: Info,
      classes: "bg-slate-100 text-slate-600",
    },
  ];


  /* =======================================================
     SECTION 08 - Main Layout
     ======================================================= */

  return (

    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        min-w-0 rounded-2xl
        border border-slate-200
        bg-white p-5 shadow-sm
        sm:p-6
      "
    >

      {/* Section Header */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div className="
          flex min-w-0 items-start gap-3
        ">

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-amber-50
            text-amber-600
          ">

            <Lightbulb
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
              License Intelligence &amp; Action Center
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Inventory-driven recommendations
              for license governance and
              capacity planning.
            </p>

          </div>

        </div>

        {isSuccess && (

          <div className="
            inline-flex items-center gap-2
            rounded-lg border border-slate-200
            bg-slate-50 px-3 py-2
            text-xs text-slate-600
          ">

            <ListChecks
              size={16}
              aria-hidden="true"
            />

            {formatCount(
              availableActions.length,
            )}

            {" "}recommendations

          </div>

        )}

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
            className="animate-spin text-amber-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Evaluating license inventory...
          </p>

        </div>

      )}


      {/* Error and Disabled States */}

      {(isError || isDisabled) && (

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
              ? "Unable to generate license recommendations"
              : "License recommendations unavailable for this session"}

          </p>

          <p className="
            max-w-md text-xs leading-relaxed
            text-slate-500
          ">
            Recommendations require an
            authorized and validated
            inventory response.
          </p>

        </div>

      )}


      {/* Available Action Center */}

      {isSuccess && (

        <div className="mt-6 space-y-5">

          {/* Priority Summary */}

          <div className="
            grid grid-cols-2 gap-3
            xl:grid-cols-4
          ">

            {summaryMetrics.map((metric) => {

              const Icon = metric.icon;

              return (

                <div
                  key={metric.id}
                  className="
                    min-w-0 rounded-xl
                    border border-slate-200
                    bg-white p-4
                  "
                >

                  <div className={`
                    flex h-9 w-9
                    items-center justify-center
                    rounded-lg
                    ${metric.classes}
                  `}>

                    <Icon
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />

                  </div>

                  <p className="
                    mt-3 text-2xl font-bold
                    tracking-tight tabular-nums
                    text-slate-900
                  ">

                    {hasUnavailableInventory
                      ? "N/A"
                      : formatCount(metric.value)}

                  </p>

                  <p className="
                    mt-1 text-[11px]
                    text-slate-500
                  ">
                    {metric.label}
                  </p>

                </div>

              );

            })}

          </div>


          {/* Priority Assessment */}

          {hasUnavailableInventory ? (

            <div className="
              flex items-start gap-3
              rounded-xl border
              border-slate-200
              bg-slate-50 p-4
            ">

              <Info
                size={21}
                className="
                  mt-0.5 shrink-0
                  text-slate-500
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-slate-700
                ">
                  Inventory Assessment Unavailable
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-slate-500
                ">
                  Capacity risks cannot be
                  assessed until validated
                  inventory becomes available.
                </p>

              </div>

            </div>

          ) : highPriorityCount > 0 ? (

            <div className="
              flex items-start gap-3
              rounded-xl border
              border-red-200 bg-red-50 p-4
            ">

              <ShieldAlert
                size={21}
                className="
                  mt-0.5 shrink-0 text-red-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-red-700
                ">
                  Priority Review Required
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-red-600
                ">

                  {formatCount(highPriorityCount)}
                  {" "}high-priority recommendation(s)
                  require license administrator review.

                </p>

              </div>

            </div>

          ) : (

            <div className="
              flex items-start gap-3
              rounded-xl border
              border-emerald-200
              bg-emerald-50 p-4
            ">

              <CheckCircle2
                size={21}
                className="
                  mt-0.5 shrink-0
                  text-emerald-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-emerald-700
                ">
                  No High-Priority Findings
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-emerald-600
                ">
                  No high-priority recommendation
                  was generated from the available
                  inventory assessment.
                </p>

              </div>

            </div>

          )}


          {/* Priority Filter Controls */}

          <div
            role="group"
            aria-label="Filter recommendations by priority"
            className="flex flex-wrap gap-2"
          >

            {PRIORITY_FILTERS.map((filter) => {

              const active =
                priorityFilter === filter.value;

              return (

                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setPriorityFilter(filter.value)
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

                  {filter.label}

                </button>

              );

            })}

          </div>


          {/* Recommendations Header */}

          <div className="
            flex items-center
            justify-between gap-3
          ">

            <h3 className="
              text-sm font-semibold
              text-slate-800
            ">
              Recommended Actions
            </h3>

            <span
              aria-live="polite"
              className="
                text-[11px] text-slate-500
              "
            >

              {formatCount(filteredActions.length)}

              {" "}of{" "}

              {formatCount(availableActions.length)}

              {" "}actions

            </span>

          </div>


          {/* Recommendation Cards */}

          {filteredActions.length > 0 ? (

            <div className="
              grid grid-cols-1 gap-4
              lg:grid-cols-2
              2xl:grid-cols-3
            ">

              {filteredActions.map((action) => (

                <ActionCard
                  key={action.id}
                  action={action}
                />

              ))}

            </div>

          ) : (

            <div className="
              flex min-h-40 flex-col
              items-center justify-center
              gap-3 rounded-xl
              border border-dashed
              border-slate-200
              bg-slate-50 p-6 text-center
            ">

              <ListChecks
                size={28}
                className="text-slate-400"
                aria-hidden="true"
              />

              <p className="
                text-xs text-slate-500
              ">

                {availableActions.length === 0
                  ? "No recommendations were generated from the supplied inventory."
                  : "No recommendations match the selected priority."}

              </p>

            </div>

          )}

        </div>

      )}


      {/* Governance and Interpretation */}

      <div className="
        mt-6 flex items-start gap-3
        rounded-xl border
        border-slate-200
        bg-slate-50 p-4
      ">

        <Info
          size={19}
          className="
            mt-0.5 shrink-0
            text-slate-500
          "
          aria-hidden="true"
        />

        <div className="min-w-0">

          <p className="
            text-xs font-semibold
            text-slate-700
          ">
            Recommendation Methodology
          </p>

          <p className="
            mt-1 text-[11px]
            leading-relaxed text-slate-500
          ">
            Recommendations are generated using
            inventory-based allocation rules.
            They do not identify inactive employees,
            estimate unverified financial savings
            or automatically modify subscriptions.
            All suggested actions require
            appropriate administrator review
            and business approval.
          </p>

        </div>

      </div>

    </section>

  );
}