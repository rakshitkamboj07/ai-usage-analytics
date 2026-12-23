/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - KPI Cards
   ========================================================= */

import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleAlert,
  ClipboardList,
  Layers3,
  Ticket,
  UserMinus,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  RecommendationDashboard,
} from "../recommendations.mapper";

import {
  formatNumber,
} from "../recommendations.utils";

/* =========================================================
   SECTION 01 - KPI Identifiers
   ========================================================= */

export type RecommendationKpiId =
  | "all"
  | "high"
  | "medium"
  | "excess"
  | "available"
  | "inactive";

/* =========================================================
   SECTION 02 - Component Properties
   ========================================================= */

interface RecommendationKpiCardsProps {

  readonly metrics:
    RecommendationDashboard["metrics"] | null;

  readonly loading?: boolean;

  readonly selectedKpi?:
    RecommendationKpiId | null;

  readonly onSelect?: (
    id: RecommendationKpiId,
  ) => void;

}

/* =========================================================
   SECTION 03 - KPI Card Configuration
   ========================================================= */

interface KpiCardConfig {

  readonly id: RecommendationKpiId;

  readonly label: string;

  readonly description: string;

  readonly value: number | null;

  readonly icon: LucideIcon;

  readonly iconClass: string;

  readonly valueClass: string;

  readonly selectedClass: string;

  readonly hoverClass: string;

  readonly indicatorClass: string;

  readonly tooltip: string;

}

/* =========================================================
   SECTION 04 - Dynamic KPI Configuration
   ========================================================= */

function buildKpiCards(
  metrics: RecommendationDashboard["metrics"] | null,
): readonly KpiCardConfig[] {

  return [

    /* Total recommendations */

    {
      id: "all",

      label: "Total Recommendations",

      description: "Across all categories",

      value: metrics?.total ?? null,

      icon: ClipboardList,

      iconClass:
        "bg-blue-50 text-blue-600",

      valueClass:
        "text-slate-950",

      selectedClass:
        "border-blue-400 bg-blue-50/50 ring-1 ring-blue-100",

      hoverClass:
        "hover:border-blue-300 hover:bg-blue-50/30",

      indicatorClass:
        "text-blue-500",

      tooltip:
        "View all recommendations generated from the latest available analytics.",
    },

    /* High priority */

    {
      id: "high",

      label: "High Priority",

      description: "Requires prompt review",

      value: metrics?.high ?? null,

      icon: AlertTriangle,

      iconClass:
        "bg-red-50 text-red-600",

      valueClass:
        "text-red-600",

      selectedClass:
        "border-red-400 bg-red-50/50 ring-1 ring-red-100",

      hoverClass:
        "hover:border-red-300 hover:bg-red-50/30",

      indicatorClass:
        "text-red-500",

      tooltip:
        "View high-priority recommendations requiring prompt attention.",
    },

    /* Medium priority */

    {
      id: "medium",

      label: "Medium Priority",

      description: "Review opportunities",

      value: metrics?.medium ?? null,

      icon: CircleAlert,

      iconClass:
        "bg-amber-50 text-amber-600",

      valueClass:
        "text-amber-700",

      selectedClass:
        "border-amber-400 bg-amber-50/50 ring-1 ring-amber-100",

      hoverClass:
        "hover:border-amber-300 hover:bg-amber-50/30",

      indicatorClass:
        "text-amber-600",

      tooltip:
        "View medium-priority adoption and optimization opportunities.",
    },

    /* Excess assignments */

    {
      id: "excess",

      label: "Excess Assignments",

      description: "Seats above enabled capacity",

      value: metrics?.excessSeats ?? null,

      icon: Layers3,

      iconClass:
        "bg-violet-50 text-violet-600",

      valueClass:
        "text-violet-700",

      selectedClass:
        "border-violet-400 bg-violet-50/50 ring-1 ring-violet-100",

      hoverClass:
        "hover:border-violet-300 hover:bg-violet-50/30",

      indicatorClass:
        "text-violet-500",

      tooltip:
        "Review license assignments that exceed the reported enabled capacity.",
    },

    /* Available seats */

    {
      id: "available",

      label: "Available Seats",

      description: "Unassigned seats for review",

      value: metrics?.availableSeats ?? null,

      icon: Ticket,

      iconClass:
        "bg-emerald-50 text-emerald-600",

      valueClass:
        "text-emerald-700",

      selectedClass:
        "border-emerald-400 bg-emerald-50/50 ring-1 ring-emerald-100",

      hoverClass:
        "hover:border-emerald-300 hover:bg-emerald-50/30",

      indicatorClass:
        "text-emerald-600",

      tooltip:
        "Available seats identified by the recommendation service. Financial savings are not guaranteed.",
    },

    /* Copilot adoption opportunity */

    {
      id: "inactive",

      label: "Users Without Activity",

      description: "No recorded Copilot activity",

      value:
        metrics?.inactiveReportedUsers ?? null,

      icon: UserMinus,

      iconClass:
        "bg-cyan-50 text-cyan-600",

      valueClass:
        "text-cyan-700",

      selectedClass:
        "border-cyan-400 bg-cyan-50/50 ring-1 ring-cyan-100",

      hoverClass:
        "hover:border-cyan-300 hover:bg-cyan-50/30",

      indicatorClass:
        "text-cyan-600",

      tooltip:
        "Reported Copilot users without recorded activity during the available reporting period.",
    },

  ];
}

/* =========================================================
   SECTION 05 - Loading Skeleton
   ========================================================= */

function RecommendationKpiSkeleton() {

  return (

    <div
      role="status"
      aria-label="Loading recommendation metrics"
      className="
        grid grid-cols-1
        gap-3
        sm:grid-cols-2
        lg:grid-cols-3
      "
    >

      {Array.from({ length: 6 }).map((_, index) => (

        <div
          key={index}
          aria-hidden="true"
          className="
            flex min-h-[80px]
            items-center gap-3
            rounded-xl
            border border-slate-200
            bg-white
            px-3.5 py-3
            shadow-sm
          "
        >

          <div
            className="
              h-9 w-9
              shrink-0
              motion-safe:animate-pulse
              rounded-lg
              bg-slate-100
            "
          />

          <div className="flex-1 space-y-2">

            <div
              className="
                h-5 w-14
                motion-safe:animate-pulse
                rounded
                bg-slate-100
              "
            />

            <div
              className="
                h-3 w-32
                max-w-full
                motion-safe:animate-pulse
                rounded
                bg-slate-100
              "
            />

            <div
              className="
                h-2.5 w-40
                max-w-full
                motion-safe:animate-pulse
                rounded
                bg-slate-100
              "
            />

          </div>

        </div>

      ))}

    </div>

  );
}

/* =========================================================
   SECTION 06 - Individual KPI Card Properties
   ========================================================= */

interface IndividualKpiCardProps {

  readonly card: KpiCardConfig;

  readonly selected: boolean;

  readonly onSelect?:
    | ((id: RecommendationKpiId) => void)
    | undefined;

}

/* =========================================================
   SECTION 07 - Individual KPI Card
   ========================================================= */

function IndividualKpiCard({
  card,
  selected,
  onSelect,
}: IndividualKpiCardProps) {

  const Icon = card.icon;

  const available =
    card.value !== null;

  const interactive =
    available && Boolean(onSelect);

  const formattedValue =
    formatNumber(card.value);

  const accessibleLabel = available
    ? `${card.label}, ${formattedValue}. ${card.description}`
    : `${card.label}, data unavailable`;

  const tooltip = available
    ? card.tooltip
    : "This metric is unavailable in the current recommendation report.";

  return (

    <button
      type="button"
      disabled={!interactive}
      aria-pressed={
        interactive ? selected : undefined
      }
      aria-label={accessibleLabel}
      title={tooltip}
      onClick={() => {

        if (interactive) {
          onSelect?.(card.id);
        }

      }}
      className={[
        "group relative flex w-full",
        "min-h-[80px] min-w-0",
        "items-center gap-3",
        "rounded-xl border",
        "px-3.5 py-2.5",
        "text-left shadow-sm",
        "transition-all duration-200",
        "motion-reduce:transition-none",

        "focus-visible:outline-none",
        "focus-visible:ring-2",
        "focus-visible:ring-blue-500",
        "focus-visible:ring-offset-2",

        selected && interactive
          ? card.selectedClass
          : "border-slate-200 bg-white",

        interactive
          ? `${card.hoverClass} cursor-pointer hover:shadow-md`
          : "cursor-default",

      ].join(" ")}
    >

      {/* =====================================
          Product / Metric Icon
          ===================================== */}

      <div
        className={[
          "flex h-9 w-9",
          "shrink-0",
          "items-center justify-center",
          "rounded-lg",
          card.iconClass,
        ].join(" ")}
      >

        <Icon
          size={18}
          strokeWidth={1.9}
          aria-hidden="true"
        />

      </div>

      {/* =====================================
          KPI Value and Description
          ===================================== */}

      <div className="min-w-0 flex-1">

        <div
          className={[
            "text-xl font-bold",
            "leading-6 tracking-tight",
            "tabular-nums",

            available
              ? card.valueClass
              : "text-slate-400",

          ].join(" ")}
        >

          {formattedValue}

        </div>

        <div
          className="
            mt-0.5
            text-xs
            font-semibold
            leading-4
            text-slate-800
          "
        >

          {card.label}

        </div>

        <div
          className="
            mt-0.5
            text-[11px]
            font-normal
            leading-4
            text-slate-500
          "
        >

          {available
            ? card.description
            : "Data unavailable"}

        </div>

      </div>

      {/* =====================================
          Interactive Selection Indicator
          ===================================== */}

      {interactive && (

        <div
          className={[
            "flex h-5 w-5",
            "shrink-0",
            "items-center justify-center",
            "rounded-full",
            "transition-colors",
            card.indicatorClass,

            selected
              ? "bg-white shadow-sm"
              : "",

          ].join(" ")}
        >

          {selected ? (

            <Check
              size={13}
              strokeWidth={2.5}
              aria-hidden="true"
            />

          ) : (

            <ArrowRight
              size={14}
              strokeWidth={2}
              aria-hidden="true"
              className="
                opacity-60
                transition-transform
                group-hover:translate-x-0.5
                group-hover:opacity-100
                motion-reduce:transform-none
              "
            />

          )}

        </div>

      )}

    </button>

  );
}

/* =========================================================
   SECTION 08 - Main Recommendation KPI Component
   ========================================================= */

export default function RecommendationKpiCards({
  metrics,
  loading = false,
  selectedKpi = null,
  onSelect,
}: RecommendationKpiCardsProps) {

  /* Loading state */

  if (loading) {

    return <RecommendationKpiSkeleton />;

  }

  /* Build cards from current backend metrics */

  const cards = buildKpiCards(metrics);

  return (

    <section
      aria-label="Recommendation overview"
      className="w-full"
    >

      <div
        className="
          grid grid-cols-1
          gap-3
          sm:grid-cols-2
          lg:grid-cols-3
        "
      >

        {cards.map(card => (

          <IndividualKpiCard
            key={card.id}
            card={card}
            selected={selectedKpi === card.id}
            onSelect={onSelect}
          />

        ))}

      </div>

    </section>

  );
}