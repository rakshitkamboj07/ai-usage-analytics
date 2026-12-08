
import {
  Lightbulb,
  AlertTriangle,
  Ticket,
  TrendingUp,
  TrendingDown,
  Minus,
  CalendarClock,
  CheckCircle,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type {
  TeamsPremiumProductData,
} from "../../features/dashboard/dashboard.teams-premium.mapper";

import type {
  LicenseHistoryReport,
} from "../../types/analytics";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface TeamsPremiumBusinessInsightsProps {
  readonly products: TeamsPremiumProductData;
  readonly history: LicenseHistoryReport | null;
  readonly isLoading?: boolean;
}

type InsightTone =
  | "warning"
  | "success"
  | "info"
  | "neutral";

interface BusinessInsight {
  readonly id: string;
  readonly title: string;
  readonly value: string;
  readonly description: string;
  readonly action: string;
  readonly icon: LucideIcon;
  readonly tone: InsightTone;
}

/* =========================================
   SECTION 02 - Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const percentageFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function formatCount(value: number): string {
  return numberFormatter.format(value);
}

function formatPercentage(value: number): string {
  return `${percentageFormatter.format(value)}%`;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function isValidCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

/* =========================================
   SECTION 03 - Insight Styling
   ========================================= */

const TONE_STYLES = {
  warning: {
    icon: "bg-amber-50 text-amber-600",
    value: "text-amber-700",
    border: "hover:border-amber-200",
  },

  success: {
    icon: "bg-emerald-50 text-emerald-600",
    value: "text-emerald-700",
    border: "hover:border-emerald-200",
  },

  info: {
    icon: "bg-violet-50 text-violet-600",
    value: "text-violet-700",
    border: "hover:border-violet-200",
  },

  neutral: {
    icon: "bg-slate-100 text-slate-500",
    value: "text-slate-600",
    border: "hover:border-slate-300",
  },
} as const;

/* =========================================
   SECTION 04 - Dynamic Insight Generator
   ========================================= */

function buildBusinessInsights(
  products: TeamsPremiumProductData,
  history: LicenseHistoryReport | null,
): BusinessInsight[] {

  const insights: BusinessInsight[] = [];

  const validInventory =
    products.unavailableReason === null &&
    products.snapshotDate !== null &&
    products.items.length > 0 &&
    products.items.every(
      (item) =>
        isValidCount(item.availableSeats) &&
        isValidCount(item.overallocatedSeats),
    );

  /* =======================================
     Insight 01 - Allocation Risk
     ======================================= */

  if (validInventory) {

    const overallocatedProducts =
      products.items.filter(
        (item) => item.overallocatedSeats > 0,
      );

    const totalOverallocated =
      overallocatedProducts.reduce(
        (total, item) =>
          total + item.overallocatedSeats,
        0,
      );

    if (totalOverallocated > 0) {

      insights.push({
        id: "allocation-risk",

        title: "Allocation Risk",

        value:
          `${formatCount(totalOverallocated)} ` +
          `${totalOverallocated === 1 ? "seat" : "seats"}`,

        description:
          overallocatedProducts
            .map(
              (item) =>
                `${item.productName}: ` +
                `${formatCount(item.overallocatedSeats)} ` +
                "above enabled capacity",
            )
            .join(". ") + ".",

        action:
          "Review product-specific license capacity and assignment requirements.",

        icon: AlertTriangle,

        tone: "warning",
      });

    } else {

      insights.push({
        id: "allocation-risk",

        title: "Allocation Risk",

        value: "No overallocation",

        description:
          "All reported Teams Premium products are within their enabled capacity.",

        action:
          "Continue monitoring product-level license assignments.",

        icon: CheckCircle,

        tone: "success",
      });

    }

    /* =====================================
       Insight 02 - Available Capacity
       ===================================== */

    const availableProducts =
      products.items.filter(
        (item) => item.availableSeats > 0,
      );

    const totalAvailable =
      availableProducts.reduce(
        (total, item) =>
          total + item.availableSeats,
        0,
      );

    insights.push({
      id: "available-capacity",

      title: "Available Capacity",

      value:
        `${formatCount(totalAvailable)} ` +
        `${totalAvailable === 1 ? "seat" : "seats"}`,

      description:
        totalAvailable > 0
          ? availableProducts
              .map(
                (item) =>
                  `${item.productName}: ` +
                  `${formatCount(item.availableSeats)} available`,
              )
              .join(". ") + "."
          : "No available capacity exists in the reported products.",

      action:
        totalAvailable > 0
          ? "Review available seats within each product before additional procurement."
          : "Review future license demand and capacity requirements.",

      icon: Ticket,

      tone:
        totalAvailable > 0
          ? "success"
          : "warning",
    });

  } else {

    insights.push({
      id: "allocation-risk",
      title: "Allocation Risk",
      value: "Unavailable",
      description:
        "Verified product inventory is unavailable.",
      action:
        "Verify the latest inventory synchronization.",
      icon: AlertTriangle,
      tone: "neutral",
    });

    insights.push({
      id: "available-capacity",
      title: "Available Capacity",
      value: "Unavailable",
      description:
        "Available license capacity cannot currently be verified.",
      action:
        "Review inventory data availability.",
      icon: Ticket,
      tone: "neutral",
    });

  }

  /* =======================================
     Insight 03 - Historical Allocation Growth
     ======================================= */

  const observations =
    history?.data_available === true
      ? history.observations
      : [];

  const first = observations[0];

  const latest =
    observations[observations.length - 1];

  const canCompare =
    observations.length >= 2 &&
    first !== undefined &&
    latest !== undefined &&
    first.allocation_percent !== null &&
    latest.allocation_percent !== null;

  if (
    canCompare &&
    first.allocation_percent !== null &&
    latest.allocation_percent !== null
  ) {

    const change =
      Math.round(
        (
          latest.allocation_percent -
          first.allocation_percent
        ) * 100,
      ) / 100;

    const changeLabel =
      `${change > 0 ? "+" : change < 0 ? "-" : ""}` +
      `${percentageFormatter.format(Math.abs(change))} pp`;

    insights.push({
      id: "allocation-growth",

      title: "Allocation Growth",

      value: changeLabel,

      description:
        `Allocation changed from ` +
        `${formatPercentage(first.allocation_percent)} to ` +
        `${formatPercentage(latest.allocation_percent)}. ` +
        `Assigned seats changed from ` +
        `${formatCount(first.assigned_seats)} to ` +
        `${formatCount(latest.assigned_seats)}.`,

      action:
        change > 0
          ? "Monitor assignment growth against enabled capacity."
          : change < 0
            ? "Review changes in assignments and enabled capacity."
            : "Continue monitoring future inventory snapshots.",

      icon:
        change > 0
          ? TrendingUp
          : change < 0
            ? TrendingDown
            : Minus,

      tone: "info",
    });

  } else {

    insights.push({
      id: "allocation-growth",

      title: "Allocation Growth",

      value: "Unavailable",

      description:
        "At least two verified snapshots with valid allocation rates are required.",

      action:
        "Continue collecting historical inventory snapshots.",

      icon: TrendingUp,

      tone: "neutral",
    });

  }

  /* =======================================
     Insight 04 - Persistent Overallocation
     ======================================= */

  if (observations.length > 0) {

    const overallocatedSnapshots =
      observations.filter(
        (item) => item.overallocated_seats > 0,
      ).length;

    insights.push({
      id: "persistent-overallocation",

      title: "Historical Overallocation",

      value:
        `${formatCount(overallocatedSnapshots)} of ` +
        `${formatCount(observations.length)}`,

      description:
        overallocatedSnapshots === 0
          ? "No overallocation was detected in the recorded snapshots."
          : `Overallocation was detected in ` +
            `${formatCount(overallocatedSnapshots)} of ` +
            `${formatCount(observations.length)} ` +
            "recorded inventory snapshots.",

      action:
        overallocatedSnapshots > 0
          ? "Investigate recurring product-level capacity shortages."
          : "Maintain regular inventory monitoring.",

      icon: CalendarClock,

      tone:
        overallocatedSnapshots > 0
          ? "warning"
          : "success",
    });

  } else {

    insights.push({
      id: "persistent-overallocation",

      title: "Historical Overallocation",

      value: "Unavailable",

      description:
        "Verified historical inventory is unavailable.",

      action:
        "Continue collecting daily inventory snapshots.",

      icon: CalendarClock,

      tone: "neutral",
    });

  }

  return insights;
}

/* =========================================
   SECTION 05 - Individual Insight Card
   ========================================= */

function InsightCard({
  insight,
}: {
  readonly insight: BusinessInsight;
}) {

  const Icon = insight.icon;

  const styles = TONE_STYLES[insight.tone];

  return (
    <article
      className={`
        group flex min-w-0 flex-col
        rounded-lg border border-slate-200
        bg-white px-3 py-2.5
        transition-[border-color,box-shadow]
        duration-300
        
        hover:shadow-sm
        
        motion-reduce:transition-none
        ${styles.border}
      `}
    >

      <div className="flex items-center gap-2">

        <div className={`
          flex h-8 w-8 shrink-0
          items-center justify-center
          rounded-lg
          ${styles.icon}
        `}>
          <Icon size={17} aria-hidden="true" />
        </div>

        <h3 className="
          text-xs font-semibold
          text-slate-700
        ">
          {insight.title}
        </h3>

      </div>

      <p className={`
        mt-2 text-xl font-bold
        tracking-tight tabular-nums
        ${styles.value}
      `}>
        {insight.value}
      </p>

      <p className="
        mt-1.5 text-xs leading-relaxed
        text-slate-600
      ">
        {insight.description}
      </p>

      <div className="mt-auto pt-2">

        <p className="
          border-t border-slate-100
          pt-2 text-[11px] leading-relaxed
          text-slate-500
        ">

          <span className="
            font-semibold text-slate-700
          ">
            Action:{" "}
          </span>

          {insight.action}

        </p>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 06 - Main Business Insights
   ========================================= */

export default function TeamsPremiumBusinessInsights({
  products,
  history,
  isLoading = false,
}: TeamsPremiumBusinessInsightsProps) {

  const insights =
    buildBusinessInsights(products, history);

  return (
    <section
      aria-label="Teams Premium Business Insights"
      aria-busy={isLoading}
      className="
        @container w-full min-w-0
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* Section Heading */}

      <header className="
        mb-3 flex flex-wrap
        items-start justify-between gap-3
      ">

        <div className="flex items-start gap-3">

          <div className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg bg-violet-50
            text-violet-600
          ">
            <Lightbulb
              size={19}
              aria-hidden="true"
            />
          </div>

          <div>

            <h2 className="
              text-[15px] font-bold
              text-slate-900
            ">
              Key Business Insights
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Data-driven findings and recommended
              license management actions.
            </p>

          </div>

        </div>

        {products.unavailableReason === null &&
          products.snapshotDate !== null && (

          <p className="
            text-[11px] font-medium
            text-slate-500
          ">
            Inventory:{" "}
            {formatDate(products.snapshotDate)}
          </p>

        )}

      </header>

      {/* Insight Grid */}

      {isLoading ? (

        <div
          role="status"
          className="
            grid grid-cols-1 gap-2.5
            @min-[460px]:grid-cols-2
            @min-[900px]:grid-cols-4
          "
        >

          {[1, 2, 3, 4].map((item) => (

            <div
              key={item}
              className="
                h-[130px] animate-pulse
                rounded-lg bg-slate-100
                motion-reduce:animate-none
              "
            />

          ))}

          <span className="sr-only">
            Loading business insights.
          </span>

        </div>

      ) : (

        <div className="
          grid grid-cols-1
          items-stretch gap-2.5
          @min-[460px]:grid-cols-2
          @min-[900px]:grid-cols-4
        ">

          {insights.map((insight) => (

            <InsightCard
              key={insight.id}
              insight={insight}
            />

          ))}

        </div>

      )}

      {/* Methodology */}

      <footer className="
        mt-3 border-t border-slate-100
        pt-2.5 text-[11px] leading-relaxed
        text-slate-500
      ">

        <p>
          Insights use validated inventory and historical
          snapshots. License allocation does not
          represent active usage or verified
          financial savings.
        </p>

        {history?.data_available === true &&
          history.period_start !== null &&
          history.period_end !== null && (

          <p className="mt-1">
            Historical coverage:{" "}
            {formatDate(history.period_start)}
            {" \u2013 "}
            {formatDate(history.period_end)}
            {" \u00b7 "}
            {history.observations.length} recorded
            snapshots.
          </p>

        )}

      </footer>

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - No mock data.
   - No hardcoded business metric values.
   - Dynamic product-level allocation alerts.
   - Historical comparisons use recorded data.
   - Missing metrics remain unavailable.
   - No employee-level information.
   - No unsupported financial savings claims.
   - No additional API requests.
   - Existing privacy controls remain unchanged.

   ========================================= */
