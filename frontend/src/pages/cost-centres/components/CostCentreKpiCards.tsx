import {
  Building2,
  Sparkles,
  Video,
  Layers3,
  BadgeCheck,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  CostCentreKpis,
  DepartmentFilter,
} from "../costCentres.types";

import {
  formatNumber,
  calculatePercentage,
  formatPercentage,
} from "../costCentres.utils";

/* =========================================
   Cost Centres
   Compact KPI Cards
   ========================================= */

interface CostCentreKpiCardsProps {
  readonly kpis?: CostCentreKpis | null;

  readonly selectedFilter: DepartmentFilter;

  readonly onFilterChange: (
    filter: DepartmentFilter,
  ) => void;

  readonly isLoading?: boolean;

  readonly isError?: boolean;
}

interface KpiCard {
  readonly id: DepartmentFilter;

  readonly title: string;

  readonly value: number;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconBackground: string;

  readonly iconColor: string;

  readonly selectedBorder: string;

  readonly selectedBackground: string;
}

/* =========================================
   Loading Skeleton
   ========================================= */

function LoadingCard() {
  return (
    <div
      className="
        flex
        min-h-[78px]
        items-center
        gap-3
        rounded-lg
        border
        border-slate-200
        bg-white
        px-3.5
        py-3
        shadow-sm
      "
    >
      <div
        className="
          h-9
          w-9
          shrink-0
          animate-pulse
          rounded-lg
          bg-slate-100
        "
      />

      <div className="flex-1 space-y-2">
        <div className="h-4 w-14 animate-pulse rounded bg-slate-200" />

        <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />

        <div className="h-2 w-36 max-w-full animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}

/* =========================================
   KPI Configuration
   ========================================= */

function buildKpiCards(
  kpis: CostCentreKpis,
): KpiCard[] {
  const total = kpis.totalDepartments;

  function coverage(
    value: number,
  ): string {
    const percentage =
      calculatePercentage(
        value,
        total,
      );

    return percentage === null
      ? "Coverage unavailable"
      : `${formatPercentage(percentage)} of departments`;
  }

  return [
    {
      id: "all",

      title: "Total Departments",

      value: total,

      description: "Available department inventory",

      icon: Building2,

      iconBackground: "bg-blue-100",

      iconColor: "text-blue-600",

      selectedBorder: "border-blue-400",

      selectedBackground: "bg-blue-50",
    },

    {
      id: "copilot_paid",

      title: "Copilot Paid",

      value: kpis.copilotDepartments,

      description: coverage(
        kpis.copilotDepartments,
      ),

      icon: Sparkles,

      iconBackground: "bg-violet-100",

      iconColor: "text-violet-600",

      selectedBorder: "border-violet-400",

      selectedBackground: "bg-violet-50",
    },

    {
      id: "teams_premium",

      title: "Teams Premium",

      value: kpis.teamsPremiumDepartments,

      description: coverage(
        kpis.teamsPremiumDepartments,
      ),

      icon: Video,

      iconBackground: "bg-indigo-100",

      iconColor: "text-indigo-600",

      selectedBorder: "border-indigo-400",

      selectedBackground: "bg-indigo-50",
    },

    {
      id: "both",

      title: "Both Products",

      value: kpis.bothProductDepartments,

      description: coverage(
        kpis.bothProductDepartments,
      ),

      icon: Layers3,

      iconBackground: "bg-cyan-100",

      iconColor: "text-cyan-600",

      selectedBorder: "border-cyan-400",

      selectedBackground: "bg-cyan-50",
    },

    {
      id: "any_premium",

      title: "Premium Coverage",

      value: kpis.anyPremiumDepartments,

      description: coverage(
        kpis.anyPremiumDepartments,
      ),

      icon: BadgeCheck,

      iconBackground: "bg-emerald-100",

      iconColor: "text-emerald-600",

      selectedBorder: "border-emerald-400",

      selectedBackground: "bg-emerald-50",
    },

    {
      id: "no_premium",

      title: "No Premium",

      value: kpis.noPremiumDepartments,

      description: coverage(
        kpis.noPremiumDepartments,
      ),

      icon: Building2,

      iconBackground: "bg-orange-100",

      iconColor: "text-orange-600",

      selectedBorder: "border-orange-400",

      selectedBackground: "bg-orange-50",
    },
  ];
}

/* =========================================
   Compact Individual KPI Card
   ========================================= */

interface IndividualCardProps {
  readonly card: KpiCard;

  readonly selected: boolean;

  readonly onClick: () => void;
}

function IndividualCard({
  card,
  selected,
  onClick,
}: IndividualCardProps) {
  const Icon = card.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${card.title}, ${card.value} departments`}
      className={`
        group
        flex
        min-h-[78px]
        min-w-0
        items-center
        gap-3
        rounded-lg
        border
        px-3.5
        py-2.5
        text-left
        shadow-sm
        transition-all
        duration-200
        hover:shadow-md
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-blue-500

        ${
          selected
            ? `${card.selectedBorder} ${card.selectedBackground}`
            : "border-slate-200 bg-white hover:border-slate-300"
        }
      `}
    >
      {/* Icon */}

      <div
        className={`
          flex
          h-9
          w-9
          shrink-0
          items-center
          justify-center
          rounded-lg
          ${card.iconBackground}
        `}
      >
        <Icon
          size={18}
          strokeWidth={1.9}
          aria-hidden="true"
          className={card.iconColor}
        />
      </div>

      {/* KPI Content */}

      <div className="min-w-0 flex-1">
        <p
          className="
            text-xl
            font-bold
            leading-6
            tracking-tight
            text-slate-900
            tabular-nums
          "
        >
          {formatNumber(card.value)}
        </p>

        <p
          className="
            mt-0.5
            text-xs
            font-medium
            leading-4
            text-slate-800
          "
        >
          {card.title}
        </p>

        <p
          className="
            mt-0.5
            text-[10px]
            leading-3
            text-slate-500
          "
        >
          {card.description}
        </p>
      </div>

      {/* Selection Indicator */}

      {selected ? (
        <CheckCircle2
          size={16}
          aria-hidden="true"
          className={`
            shrink-0
            ${card.iconColor}
          `}
        />
      ) : (
        <ChevronRight
          size={15}
          aria-hidden="true"
          className={`
            shrink-0
            opacity-60
            transition-transform
            group-hover:translate-x-0.5
            group-hover:opacity-100
            ${card.iconColor}
          `}
        />
      )}
    </button>
  );
}

/* =========================================
   Main KPI Component
   ========================================= */

export default function CostCentreKpiCards({
  kpis,
  selectedFilter,
  onFilterChange,
  isLoading = false,
  isError = false,
}: CostCentreKpiCardsProps) {
  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading department statistics"
        className="
          grid
          grid-cols-1
          gap-4
          sm:grid-cols-2
          lg:grid-cols-3
        "
      >
        {Array.from(
          { length: 6 },
          (_, index) => (
            <LoadingCard key={index} />
          ),
        )}
      </div>
    );
  }

  if (isError || !kpis) {
    return (
      <div
        role="status"
        className="
          rounded-xl
          border
          border-amber-200
          bg-amber-50
          p-4
          text-sm
          text-amber-800
        "
      >
        Department statistics are unavailable.
      </div>
    );
  }

  if (kpis.totalDepartments === 0) {
    return (
      <div
        role="status"
        className="
          rounded-xl
          border
          border-slate-200
          bg-white
          p-5
          text-center
          text-sm
          text-slate-500
        "
      >
        No department inventory available.
      </div>
    );
  }

  const cards = buildKpiCards(kpis);

  return (
    <section
      aria-label="Department overview"
      className="
        grid
        grid-cols-1
        gap-4
        sm:grid-cols-2
        lg:grid-cols-3
      "
    >
      {cards.map((card) => (
        <IndividualCard
          key={card.id}
          card={card}
          selected={
            selectedFilter === card.id
          }
          onClick={() =>
            onFilterChange(card.id)
          }
        />
      ))}
    </section>
  );
}