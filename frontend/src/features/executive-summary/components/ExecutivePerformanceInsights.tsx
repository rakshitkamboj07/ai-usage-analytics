
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Lightbulb,
  Target,
  Users,
  Activity,
  Ticket,
  Layers,
  AlertTriangle,
  ChartPie,
  Info,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import type {
  ExecutivePerformanceMovement,
  ExecutiveProduct,
} from "../executive.types";

import {
  createExecutiveMovement,
  formatExecutiveValue,
  formatExecutiveDate,
  isValidExecutiveCount,
  isValidExecutiveDate,
  isValidExecutivePercentage,
} from "../executive.mapper";

import {
  mapCopilotAdoptionTrend,
} from "../../dashboard/dashboard.charts.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutivePerformanceInsightsProps {
  readonly executive: ExecutiveSummaryController;
}

interface MovementItem {
  readonly movement: ExecutivePerformanceMovement;
  readonly icon: LucideIcon;
}

interface ProductPerformance {
  readonly product: ExecutiveProduct;
  readonly title: string;
  readonly description: string;
  readonly items: readonly MovementItem[];
  readonly interpretation: string;
  readonly isLoading: boolean;
}

/* =========================================
   SECTION 02 - Product Styling
   ========================================= */

const PRODUCT_STYLES = {
  paid_copilot: {
    icon: "bg-blue-50 text-blue-600",
    accent: "text-blue-700",
  },

  teams_premium: {
    icon: "bg-violet-50 text-violet-600",
    accent: "text-violet-700",
  },
} as const;

/* =========================================
   SECTION 03 - Copilot Historical Movement
   ========================================= */

function buildCopilotMovement(
  executive: ExecutiveSummaryController,
): readonly MovementItem[] {

  const trend =
    mapCopilotAdoptionTrend(executive.data);

  const historical =
    executive.data?.trends
      ?.historical_copilot_trend;

  const validHistory =
    trend.unavailableReason === null &&
    historical !== undefined &&
    historical.data_available === true &&
    historical.period_code === "D90" &&
    trend.items.length === 90 &&
    historical.observations.length ===
      trend.items.length;

  const first = validHistory
    ? trend.items[0]
    : undefined;

  const latest = validHistory
    ? trend.items[trend.items.length - 1]
    : undefined;

  const firstObservation =
    validHistory && historical
      ? historical.observations[0]
      : undefined;

  const latestObservation =
    validHistory && historical
      ? historical.observations[
          historical.observations.length - 1
        ]
      : undefined;

  const comparable =
    validHistory &&
    first !== undefined &&
    latest !== undefined &&
    isValidExecutiveDate(first.date) &&
    isValidExecutiveDate(latest.date) &&
    first.date < latest.date &&
    first.date === firstObservation?.report_date &&
    latest.date === latestObservation?.report_date;

  const adoptionComparable =
    comparable &&
    isValidExecutivePercentage(
      first?.adoptionRate,
    ) &&
    isValidExecutivePercentage(
      latest?.adoptionRate,
    );

  const activeComparable =
    adoptionComparable &&
    isValidExecutiveCount(
      firstObservation?.active_users,
    ) &&
    isValidExecutiveCount(
      latestObservation?.active_users,
    );

  return [
    {
      icon: Users,

      movement: createExecutiveMovement({
        id: "copilot-adoption-movement",

        product: "paid_copilot",

        label: "Reported Adoption",

        previousValue:
          first?.adoptionRate ?? null,

        currentValue:
          latest?.adoptionRate ?? null,

        previousDate:
          first?.date ?? null,

        currentDate:
          latest?.date ?? null,

        unit: "percent",

        comparable: adoptionComparable,

        unavailableReason:
          trend.unavailableReason ??
          "Released adoption values are required at both reporting endpoints.",
      }),
    },

    {
      icon: Activity,

      movement: createExecutiveMovement({
        id: "copilot-active-user-movement",

        product: "paid_copilot",

        label: "Reported Active Users",

        previousValue:
          firstObservation?.active_users ?? null,

        currentValue:
          latestObservation?.active_users ?? null,

        previousDate:
          first?.date ?? null,

        currentDate:
          latest?.date ?? null,

        unit: "count",

        comparable: activeComparable,

        unavailableReason:
          trend.unavailableReason ??
          "Released active-user and adoption observations are required at both reporting endpoints.",
      }),
    },
  ];
}

/* =========================================
   SECTION 04 - Teams Premium Movement
   ========================================= */

function buildPremiumMovement(
  executive: ExecutiveSummaryController,
): readonly MovementItem[] {

  const definitions = [
    {
      id: "premium-rate-movement",
      icon: ChartPie,
    },

    {
      id: "premium-assigned-movement",
      icon: Ticket,
    },

    {
      id: "premium-available-movement",
      icon: Layers,
    },

    {
      id: "premium-excess-movement",
      icon: AlertTriangle,
    },
  ] as const;

  return definitions.flatMap((definition) => {

    const movement =
      executive.performanceMovement.find(
        (item) => item.id === definition.id,
      );

    if (!movement) {
      return [];
    }

    return [
      {
        movement,
        icon: definition.icon,
      },
    ];

  });
}

/* =========================================
   SECTION 05 - Movement Formatting
   ========================================= */

function formatMovement(
  movement: ExecutivePerformanceMovement,
): string {

  if (
    movement.change === null ||
    movement.direction === "unavailable"
  ) {
    return "Unavailable";
  }

  if (movement.change === 0) {
    return "Unchanged";
  }

  const prefix =
    movement.change > 0 &&
    movement.changeUnit !== "percentage_points"
      ? "+"
      : "";

  return prefix + formatExecutiveValue(
    movement.change,
    movement.changeUnit,
  );
}

function formatComparison(
  movement: ExecutivePerformanceMovement,
): string {

  if (
    movement.direction === "unavailable" ||
    movement.previousValue === null ||
    movement.currentValue === null
  ) {
    return (
      movement.unavailableReason ??
      "Historical comparison unavailable."
    );
  }

  return (
    formatExecutiveValue(
      movement.previousValue,
      movement.unit,
    ) +
    " → " +
    formatExecutiveValue(
      movement.currentValue,
      movement.unit,
    )
  );
}

/* =========================================
   SECTION 06 - Copilot Interpretation
   ========================================= */

function buildCopilotInterpretation(
  items: readonly MovementItem[],
): string {

  const adoption = items.find(
    (item) =>
      item.movement.id ===
      "copilot-adoption-movement",
  )?.movement;

  const active = items.find(
    (item) =>
      item.movement.id ===
      "copilot-active-user-movement",
  )?.movement;

  const findings: string[] = [];

  if (
    adoption &&
    adoption.change !== null &&
    adoption.direction !== "unavailable"
  ) {
    findings.push(adoption.interpretation);
  }

  if (
    active &&
    active.change !== null &&
    active.direction !== "unavailable"
  ) {
    findings.push(active.interpretation);
  }

  if (findings.length === 0) {
    return (
      "Verified historical comparisons are " +
      "currently unavailable. Continue monitoring " +
      "released adoption observations."
    );
  }

  return (
    findings.join(" ") +
    " Changes describe reported observations, " +
    "not verified changes in a fixed employee cohort."
  );
}

/* =========================================
   SECTION 07 - Teams Premium Interpretation
   ========================================= */

function buildPremiumInterpretation(
  items: readonly MovementItem[],
): string {

  const rate = items.find(
    (item) =>
      item.movement.id ===
      "premium-rate-movement",
  )?.movement;

  const excess = items.find(
    (item) =>
      item.movement.id ===
      "premium-excess-movement",
  )?.movement;

  const findings: string[] = [];

  if (
    rate &&
    rate.change !== null &&
    rate.direction !== "unavailable"
  ) {
    findings.push(rate.interpretation);
  }

  if (
    excess &&
    excess.change !== null &&
    excess.currentValue !== null &&
    excess.direction !== "unavailable"
  ) {

    if (excess.currentValue > 0) {

      findings.push(
        excess.change === 0
          ? "Aggregate overallocation is unchanged between the compared snapshots."
          : excess.change > 0
            ? "Reported overallocation has increased."
            : "Reported overallocation has decreased, but capacity exceptions remain.",
      );

    } else {

      findings.push(
        excess.previousValue !== null &&
        excess.previousValue > 0
          ? "No overallocation is recorded in the latest compared snapshot."
          : "No overallocation is recorded in either compared snapshot.",
      );

    }

  }

  if (findings.length === 0) {
    return (
      "Comparable historical inventory " +
      "observations are currently unavailable."
    );
  }

  return findings.join(" ");
}

/* =========================================
   SECTION 08 - Management Takeaway

   Dynamic evidence-based business rules.
   No generative AI dependency.
   ========================================= */

function buildManagementTakeaway(
  executive: ExecutiveSummaryController,
  copilot: readonly MovementItem[],
  premium: readonly MovementItem[],
): string {

  const currentInventory =
    executive.products;

  const hasCurrentException =
    currentInventory.unavailableReason === null &&
    isValidExecutiveCount(
      currentInventory.totalOverallocatedSeats,
    ) &&
    currentInventory.totalOverallocatedSeats > 0;

  const recurringRisk =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "persistent-allocation-risk" &&
        item.status !== "unavailable",
    );

  const affectedSnapshots =
    recurringRisk?.detail.metrics.find(
      (item) => item.id === "affected-snapshots",
    )?.value ?? null;

  const adoption = copilot.find(
    (item) =>
      item.movement.id ===
      "copilot-adoption-movement",
  )?.movement;

  const excess = premium.find(
    (item) =>
      item.movement.id ===
      "premium-excess-movement",
  )?.movement;

  if (hasCurrentException) {

    if (
      isValidExecutiveCount(affectedSnapshots) &&
      affectedSnapshots >= 2
    ) {
      return (
        "Review current product-specific license " +
        "capacity exceptions and investigate recurring " +
        "historical overallocation before additional " +
        "procurement."
      );
    }

    return (
      "Review current product-specific license " +
      "capacity exceptions before making further " +
      "assignment or procurement decisions."
    );
  }

  if (
    excess &&
    excess.change !== null &&
    excess.direction !== "unavailable" &&
    excess.change > 0
  ) {
    return (
      "Review the increase in historical " +
      "overallocation against the latest " +
      "available product inventory."
    );
  }

  if (
    adoption &&
    adoption.change !== null &&
    adoption.direction !== "unavailable" &&
    adoption.change < 0
  ) {
    return (
      "Investigate the decline in reported " +
      "Copilot adoption, including changes in " +
      "reporting population and enablement needs."
    );
  }

  const hasMovement = [
    ...copilot,
    ...premium,
  ].some(
    (item) =>
      item.movement.change !== null &&
      item.movement.direction !== "unavailable",
  );

  return hasMovement
    ? "Continue monitoring historical movements and review changes against current business requirements."
    : "Continue collecting verified historical observations before establishing performance-related management priorities.";
}

/* =========================================
   SECTION 09 - Individual Movement Row
   ========================================= */

function MovementRow({
  item,
  isLoading,
}: {
  readonly item: MovementItem;
  readonly isLoading: boolean;
}) {

  const { movement } = item;

  const Icon = item.icon;

  const styles =
    PRODUCT_STYLES[movement.product];

  const unavailable =
    movement.direction === "unavailable" ||
    movement.change === null;

  const DirectionIcon =
    movement.direction === "increased"
      ? TrendingUp
      : movement.direction === "decreased"
        ? TrendingDown
        : Minus;

  const capacityWarning =
    !unavailable &&
    movement.id === "premium-excess-movement" &&
    movement.currentValue !== null &&
    movement.currentValue > 0;

  return (
    <div className="
      flex min-w-0 items-start
      gap-3 py-3
    ">

      <div className={`
        flex h-9 w-9 shrink-0
        items-center justify-center
        rounded-lg ${styles.icon}
      `}>

        <Icon
          size={17}
          aria-hidden="true"
        />

      </div>

      <div className="min-w-0 flex-1">

        <p className="
          text-xs font-semibold
          leading-relaxed text-slate-700
        ">
          {movement.label}
        </p>

        {isLoading ? (

          <div className="
            mt-2 h-3 w-24 animate-pulse
            rounded bg-slate-100
            motion-reduce:animate-none
          "/>

        ) : (

          <>

            <p className="
              mt-1 text-[11px]
              leading-relaxed text-slate-500
            ">
              {formatComparison(movement)}
            </p>

            {!unavailable &&
              movement.previousDate !== null &&
              movement.currentDate !== null && (

              <p className="
                mt-1 text-[10px]
                leading-relaxed text-slate-500
              ">
                {formatExecutiveDate(
                  movement.previousDate,
                )}
                {" – "}
                {formatExecutiveDate(
                  movement.currentDate,
                )}
              </p>

            )}

          </>

        )}

      </div>

      {isLoading ? (

        <div className="
          mt-1 h-5 w-16 shrink-0
          animate-pulse rounded
          bg-slate-100
          motion-reduce:animate-none
        "/>

      ) : (

        <div className={`
          flex max-w-[42%] shrink-0
          items-center gap-1.5
          text-right text-xs
          font-semibold tabular-nums
          ${
            unavailable
              ? "text-slate-500"
              : capacityWarning
                ? "text-amber-700"
                : styles.accent
          }
        `}>

          {!unavailable && (

            <DirectionIcon
              size={15}
              className="shrink-0"
              aria-hidden="true"
            />

          )}

          <span>
            {unavailable
              ? "—"
              : formatMovement(movement)}
          </span>

        </div>

      )}

    </div>
  );
}

/* =========================================
   SECTION 10 - Product Performance Card
   ========================================= */

function ProductPerformanceCard({
  performance,
}: {
  readonly performance: ProductPerformance;
}) {

  const styles =
    PRODUCT_STYLES[performance.product];

  return (
    <article
      aria-busy={performance.isLoading}
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
      "
    >

      {/* Product Header */}

      <header className="
        flex items-center gap-3
        border-b border-slate-100 pb-4
      ">

        <ExecutiveProductLogo
          product={performance.product}
          size={34}
        />

        <div className="min-w-0">

          <h3 className="
            text-sm font-semibold
            text-slate-900
          ">
            {performance.title}
          </h3>

          <p className="
            mt-1 text-[11px]
            leading-relaxed text-slate-500
          ">
            {performance.description}
          </p>

        </div>

      </header>

      {/* Historical Comparisons */}

      <div className="
        divide-y divide-slate-100
      ">

        {performance.items.map((item) => (

          <MovementRow
            key={item.movement.id}
            item={item}
            isLoading={performance.isLoading}
          />

        ))}

        {performance.items.length === 0 && (

          <p className="
            py-5 text-xs leading-relaxed
            text-slate-500
          ">
            {performance.isLoading
              ? "Loading historical observations..."
              : "Verified historical comparisons are unavailable."}
          </p>

        )}

      </div>

      {/* Copilot Historical Coverage */}

      {performance.product ===
        "paid_copilot" && (

        <div className="
          mt-3 flex items-start gap-2
          rounded-lg border border-slate-100
          bg-slate-50 p-3
        ">

          <Info
            size={15}
            className="
              mt-0.5 shrink-0
              text-slate-500
            "
            aria-hidden="true"
          />

          <p className="
            text-[11px] leading-relaxed
            text-slate-500
          ">
            Historical Copilot reporting supports
            adoption and active-user observations.
            Historical prompt and engagement
            comparisons are not supplied by this
            reporting contract.
          </p>

        </div>

      )}

      {/* Business Interpretation */}

      <div className="mt-auto pt-4">

        <div className="
          border-t border-slate-100 pt-3
        ">

          <div className="
            flex items-center gap-2
          ">

            <Lightbulb
              size={16}
              className={styles.accent}
              aria-hidden="true"
            />

            <h4 className="
              text-xs font-semibold
              text-slate-700
            ">
              Business Interpretation
            </h4>

          </div>

          <p className="
            mt-2 text-xs leading-relaxed
            text-slate-500
          ">

            {performance.isLoading
              ? "Loading verified historical observations..."
              : performance.interpretation}

          </p>

        </div>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 11 - Main Performance Insights

   Default export required by
   ExecutiveSummary.tsx.
   ========================================= */

export default function ExecutivePerformanceInsights({
  executive,
}: ExecutivePerformanceInsightsProps) {

  if (!executive.accessEnabled) {
    return null;
  }

  const copilot =
    buildCopilotMovement(executive);

  const premium =
    buildPremiumMovement(executive);

  const products: readonly ProductPerformance[] = [
    {
      product: "paid_copilot",

      title: "Microsoft 365 Copilot",

      description:
        "Reported adoption and active-user movement",

      items: copilot,

      interpretation:
        buildCopilotInterpretation(copilot),

      isLoading:
        executive.dashboardStatus === "loading",
    },

    {
      product: "teams_premium",

      title: "Microsoft Teams Premium",

      description:
        "License and capacity movement",

      items: premium,

      interpretation:
        buildPremiumInterpretation(premium),

      isLoading:
        executive.historyStatus === "loading",
    },
  ];

  const managementTakeaway =
    buildManagementTakeaway(
      executive,
      copilot,
      premium,
    );

  return (
    <section
      aria-label="Performance Insights"
      aria-busy={executive.isLoading}
      className="
        @container w-full min-w-0
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        @min-[800px]:p-5
      "
    >

      {/* Section Header */}

      <header className="
        mb-5 flex items-start gap-3
      ">

        <div className="
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-lg bg-blue-50
          text-blue-600
        ">

          <TrendingUp
            size={22}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0">

          <h2 className="
            text-lg font-bold
            tracking-tight text-slate-900
          ">
            Performance Insights
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Historical movements and
            their business implications.
          </p>

        </div>

      </header>

      {/* Product Performance Grid */}

      <div className="
        grid grid-cols-1 items-stretch
        gap-4
        @min-[760px]:grid-cols-2
      ">

        {products.map((performance) => (

          <ProductPerformanceCard
            key={performance.product}
            performance={performance}
          />

        ))}

      </div>

      {/* Management Takeaway */}

      <div className="
        mt-4 flex items-start gap-3
        rounded-lg border border-slate-200
        bg-slate-50 p-4
      ">

        <div className="
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-lg bg-blue-50
          text-blue-600
        ">

          <Target
            size={19}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0">

          <h3 className="
            text-xs font-semibold
            text-slate-800
          ">
            Management Takeaway
          </h3>

          <p className="
            mt-1.5 text-xs leading-relaxed
            text-slate-600
          ">

            {executive.isLoading
              ? "Evaluating available historical observations..."
              : managementTakeaway}

          </p>

        </div>

      </div>

      {/* Reporting Methodology */}

      <footer className="
        mt-4 flex items-start gap-2
        border-t border-slate-100 pt-3
        text-[11px] leading-relaxed
        text-slate-500
      ">

        <Info
          size={14}
          className="mt-0.5 shrink-0"
          aria-hidden="true"
        />

        <p>
          Comparisons use released historical
          observations and display their actual
          comparison dates. Copilot historical
          observations are independent of the
          current D90 aggregate summary.
          Teams Premium movements describe
          aggregate inventory, not active usage
          or verified same-product growth.
          Changes in percentage rates are expressed
          in percentage points.
        </p>

      </footer>

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Default component export.
   - Existing historical mappers reused.
   - Existing authorized APIs reused.
   - No additional API requests.
   - No additional AI credentials.
   - Dynamic rule-based interpretations.
   - Actual comparison dates displayed.
   - No hardcoded organizational metrics.
   - No fabricated historical engagement.
   - No reconstruction of suppressed values.
   - No unsupported productivity claims.
   - No automatic positive classification
     of increasing license allocation.
   - Existing privacy controls retained.
   - Missing comparisons remain unavailable.
   - Responsive product card layout.

   ========================================= */
