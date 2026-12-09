
import {
  Users,
  Activity,
  MessageSquare,
  ChartPie,
  Ticket,
  AlertTriangle,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import {
  formatExecutiveValue,
  isValidExecutiveCount,
  isValidExecutivePercentage,
  isValidExecutiveNumber,
} from "../executive.mapper";

import type {
  ExecutiveMetricUnit,
} from "../executive.types";

/* =========================================
   AI Usage Pulse - Executive Summary

   SECTION 01 - Component Properties
   ========================================= */

interface ExecutivePerformanceSnapshotProps {
  readonly executive: ExecutiveSummaryController;
}

type MetricTone =
  | "blue"
  | "sky"
  | "violet"
  | "emerald"
  | "amber"
  | "neutral";

interface PerformanceMetric {
  readonly id: string;
  readonly label: string;
  readonly value: number | null;
  readonly unit: ExecutiveMetricUnit;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly tone: MetricTone;
}

/* =========================================
   SECTION 02 - Visual Configuration
   ========================================= */

const TONE_STYLES = {
  blue: {
    icon: "bg-blue-50 text-blue-600",
    value: "text-blue-700",
    border: "hover:border-blue-200",
  },

  sky: {
    icon: "bg-sky-50 text-sky-600",
    value: "text-sky-700",
    border: "hover:border-sky-200",
  },

  violet: {
    icon: "bg-violet-50 text-violet-600",
    value: "text-violet-700",
    border: "hover:border-violet-200",
  },

  emerald: {
    icon: "bg-emerald-50 text-emerald-600",
    value: "text-emerald-700",
    border: "hover:border-emerald-200",
  },

  amber: {
    icon: "bg-amber-50 text-amber-600",
    value: "text-amber-700",
    border: "hover:border-amber-200",
  },

  neutral: {
    icon: "bg-slate-100 text-slate-500",
    value: "text-slate-500",
    border: "hover:border-slate-300",
  },
} as const;

/* =========================================
   SECTION 03 - Dynamic Metric Mapping

   Reuses validated executive intelligence
   and product inventory.

   Missing metrics remain unavailable.
   ========================================= */

function buildPerformanceMetrics(
  executive: ExecutiveSummaryController,
): readonly PerformanceMetric[] {

  /* Copilot Adoption */

  const adoptionInsight =
    executive.copilot.insights.find(
      (item) =>
        item.id === "adoption-opportunity" &&
        item.status !== "unavailable",
    );

  const adoptionValue =
    adoptionInsight?.detail.metrics.find(
      (item) =>
        item.id === "copilot-reported-adoption",
    )?.value ?? null;

  const activeValue =
    adoptionInsight?.detail.metrics.find(
      (item) =>
        item.id === "copilot-active-users",
    )?.value ?? null;

  const reportedValue =
    adoptionInsight?.detail.metrics.find(
      (item) =>
        item.id === "copilot-reported-users",
    )?.value ?? null;

  const adoption =
    isValidExecutivePercentage(adoptionValue)
      ? adoptionValue
      : null;

  const activeUsers =
    isValidExecutiveCount(activeValue)
      ? activeValue
      : null;

  const reportedUsers =
    isValidExecutiveCount(reportedValue)
      ? reportedValue
      : null;

  /* Copilot Engagement */

  const engagementInsight =
    executive.copilot.insights.find(
      (item) =>
        item.id === "engagement-depth" &&
        item.status !== "unavailable",
    );

  const engagementValue =
    engagementInsight?.detail.metrics.find(
      (item) =>
        item.id === "prompts-per-active-user",
    )?.value ?? null;

  const engagement =
    isValidExecutiveNumber(engagementValue) &&
    engagementValue >= 0
      ? engagementValue
      : null;

  /* Teams Premium Inventory */

  const products =
    executive.products;

  const validInventory =
    products.unavailableReason === null &&
    products.snapshotDate !== null &&
    products.items.length > 0;

  const allocation =
    validInventory &&
    isValidExecutivePercentage(
      products.allocationPercent,
      true,
    )
      ? products.allocationPercent
      : null;

  const available =
    validInventory &&
    isValidExecutiveCount(
      products.totalAvailableSeats,
    )
      ? products.totalAvailableSeats
      : null;

  const overallocated =
    validInventory &&
    isValidExecutiveCount(
      products.totalOverallocatedSeats,
    )
      ? products.totalOverallocatedSeats
      : null;

  /* Executive KPI Definitions */

  return [
    {
      id: "copilot-adoption",

      label: "Reported Copilot Adoption",

      value: adoption,

      unit: "percent",

      description:
        activeUsers !== null &&
        reportedUsers !== null
          ? `${formatExecutiveValue(activeUsers, "count")} of ${formatExecutiveValue(reportedUsers, "count")} reported users`
          : "Verified reported adoption",

      icon: Users,

      tone: "blue",
    },

    {
      id: "copilot-active-users",

      label: "Active Copilot Users",

      value: activeUsers,

      unit: "count",

      description:
        "Reporting-period activity",

      icon: Activity,

      tone: "sky",
    },

    {
      id: "copilot-engagement",

      label: "Copilot Engagement",

      value: engagement,

      unit: "decimal",

      description:
        "Prompts per active user",

      icon: MessageSquare,

      tone: "blue",
    },

    {
      id: "premium-allocation",

      label: "Teams Premium Allocation",

      value: allocation,

      unit: "percent",

      description:
        "Assigned vs. enabled seats",

      icon: ChartPie,

      tone:
        allocation !== null &&
        allocation > 100
          ? "amber"
          : "violet",
    },

    {
      id: "premium-available",

      label: "Available Premium Seats",

      value: available,

      unit: "count",

      description:
        "Product-specific capacity",

      icon: Ticket,

      tone: "emerald",
    },

    {
      id: "premium-overallocation",

      label: "Premium Overallocation",

      value: overallocated,

      unit: "seats",

      description:
        overallocated === null
          ? "Verified capacity exceptions"
          : overallocated > 0
            ? "Requires capacity review"
            : "No reported capacity exceptions",

      icon: AlertTriangle,

      tone:
        overallocated === null
          ? "neutral"
          : overallocated > 0
            ? "amber"
            : "emerald",
    },
  ];
}

/* =========================================
   SECTION 04 - Individual KPI Card
   ========================================= */

function PerformanceCard({
  metric,
  isLoading,
}: {
  readonly metric: PerformanceMetric;
  readonly isLoading: boolean;
}) {

  const Icon = metric.icon;

  const unavailable =
    metric.value === null;

  const styles =
    TONE_STYLES[
      unavailable && !isLoading
        ? "neutral"
        : metric.tone
    ];

  return (
    <article
      aria-busy={isLoading}
      className={`
        flex h-full min-h-[124px]
        min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-200
        hover:shadow-md
        motion-reduce:transition-none
        ${styles.border}
      `}
    >

      {/* Icon and Metric Label */}

      <div className="
        flex items-center gap-3
      ">

        <div className={`
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-lg
          ${styles.icon}
        `}>

          <Icon
            size={19}
            strokeWidth={1.9}
            aria-hidden="true"
          />

        </div>

        <h3 className="
          min-w-0 text-xs font-semibold
          leading-relaxed text-slate-700
        ">
          {metric.label}
        </h3>

      </div>

      {/* Dynamic Metric Value */}

      {isLoading ? (

        <div
          role="status"
          className="
            mt-3 h-7 w-24
            animate-pulse rounded
            bg-slate-100
            motion-reduce:animate-none
          "
        >

          <span className="sr-only">
            Loading {metric.label}
          </span>

        </div>

      ) : (

        <p
          className={`
            mt-2 text-[25px] font-bold
            leading-tight tracking-tight
            tabular-nums
            ${styles.value}
          `}
          aria-label={
            unavailable
              ? "Data unavailable"
              : undefined
          }
        >

          {unavailable
            ? "—"
            : formatExecutiveValue(
                metric.value,
                metric.unit,
              )}

        </p>

      )}

      {/* Metric Description */}

      <p className="
        mt-1 text-[11px]
        leading-relaxed text-slate-500
      ">

        {isLoading
          ? "Loading verified data..."
          : unavailable
            ? "Verified metric unavailable"
            : metric.description}

      </p>

    </article>
  );
}

/* =========================================
   SECTION 05 - Performance Snapshot
   ========================================= */

export default function ExecutivePerformanceSnapshot({
  executive,
}: ExecutivePerformanceSnapshotProps) {

  const metrics =
    buildPerformanceMetrics(executive);

  if (!executive.accessEnabled) {
    return null;
  }

  return (
    <section
      aria-label="Enterprise Performance Snapshot"
      className="
        @container w-full min-w-0
        space-y-4
      "
    >

      {/* Section Header */}

      <header>

        <h2 className="
          text-lg font-bold
          tracking-tight text-slate-900
        ">
          Enterprise Performance Snapshot
        </h2>

        <p className="
          mt-1 text-xs leading-relaxed
          text-slate-500
        ">
          Key performance indicators across
          the enterprise AI portfolio.
        </p>

      </header>

      {/* Responsive KPI Grid */}

      <div className="
        grid grid-cols-1 items-stretch
        gap-3
        @min-[480px]:grid-cols-2
        @min-[780px]:grid-cols-3
      ">

        {metrics.map((metric) => (

          <PerformanceCard
            key={metric.id}
            metric={metric}
            isLoading={
              executive.dashboardStatus ===
              "loading"
            }
          />

        ))}

      </div>

      {/* Reporting Context */}

      <p className="
        text-[11px] leading-relaxed
        text-slate-500
      ">
        Copilot metrics represent the released
        reporting population. Teams Premium
        metrics represent license inventory,
        not active employee usage.
      </p>

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Six executive-level indicators.
   - Existing validated intelligence reused.
   - No hardcoded organizational values.
   - No additional API requests.
   - Missing metrics remain unavailable.
   - Zero remains a valid observed value.
   - Allocation may exceed 100%.
   - Existing privacy controls retained.
   - Responsive and accessible KPI cards.
   - No unsupported productivity claims.

   ========================================= */
