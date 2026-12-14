
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Info,
  Database,
  TrendingDown,
} from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import type {
  ExecutiveInsight,
} from "../executive.types";

import {
  formatExecutiveDate,
} from "../executive.mapper";

import {
  mapCopilotAdoptionTrend,
} from "../../dashboard/dashboard.charts.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutiveManagementAttentionProps {
  readonly executive: ExecutiveSummaryController;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}

type AlertPriority = "High" | "Medium";

type AlertProduct =
  | "paid_copilot"
  | "teams_premium"
  | "reporting";

interface ManagementAlert {
  readonly id: string;
  readonly product: AlertProduct;
  readonly title: string;
  readonly description: string;
  readonly priority: AlertPriority;
  readonly insight: ExecutiveInsight | null;
}

/* =========================================
   SECTION 02 - Business Rule Configuration

   Proposed management review thresholds.
   These are not Microsoft-defined standards.
   ========================================= */

const COPILOT_ADOPTION_DECLINE_MEDIUM = 5;

const COPILOT_ADOPTION_DECLINE_HIGH = 10;

const PRIORITY_ORDER: Record<
  AlertPriority,
  number
> = {
  High: 0,
  Medium: 1,
};

/* =========================================
   SECTION 03 - Copilot Adoption Movement

   Reuse the existing validated historical
   adoption mapper.

   Never estimate missing endpoint values.
   ========================================= */

function buildCopilotAdoptionDecline(
  executive: ExecutiveSummaryController,
): ManagementAlert | null {

  if (executive.hasDashboardError) {
    return null;
  }

  const trend =
    mapCopilotAdoptionTrend(
      executive.data,
    );

  if (
    trend.unavailableReason !== null ||
    trend.items.length < 2
  ) {
    return null;
  }

  const previous = trend.items[0];

  const current =
    trend.items[trend.items.length - 1];

  if (
    !previous ||
    !current ||
    previous.adoptionRate === null ||
    current.adoptionRate === null ||
    previous.date >= current.date
  ) {
    return null;
  }

  const previousRate =
    previous.adoptionRate;

  const currentRate =
    current.adoptionRate;

  if (
    !Number.isFinite(previousRate) ||
    !Number.isFinite(currentRate) ||
    previousRate < 0 ||
    previousRate > 100 ||
    currentRate < 0 ||
    currentRate > 100
  ) {
    return null;
  }

  const decline =
    previousRate - currentRate;

  if (
    decline <
    COPILOT_ADOPTION_DECLINE_MEDIUM
  ) {
    return null;
  }

  const priority: AlertPriority =
    decline >= COPILOT_ADOPTION_DECLINE_HIGH
      ? "High"
      : "Medium";

  return {
    id: "copilot-adoption-decline",

    product: "paid_copilot",

    title:
      priority === "High"
        ? "Significant Reported Adoption Decline"
        : "Reported Adoption Decline",

    description:
      `Reported Copilot adoption declined by ` +
      `${decline.toFixed(1)} percentage points ` +
      `from ${previousRate.toFixed(1)}% to ` +
      `${currentRate.toFixed(1)}% between ` +
      `${formatExecutiveDate(previous.date)} and ` +
      `${formatExecutiveDate(current.date)}. ` +
      `Review reporting population changes and ` +
      `potential adoption barriers.`,

    priority,

    /*
     * Do not link a historical decline to
     * an unrelated current-period insight.
     * Supporting values are shown directly.
     */

    insight: null,
  };
}

/* =========================================
   SECTION 04 - Copilot Management Alerts
   ========================================= */

function buildCopilotAlerts(
  executive: ExecutiveSummaryController,
): readonly ManagementAlert[] {

  const alerts: ManagementAlert[] = [];

  if (executive.hasDashboardError) {
    return alerts;
  }

  const adoption =
    executive.copilot.insights.find(
      (item) =>
        item.id === "adoption-opportunity",
    );

  const decline =
    buildCopilotAdoptionDecline(
      executive,
    );

  if (decline !== null) {
    alerts.push(decline);
  }

  /*
   * Existing adoption mapper determines
   * whether a verified opportunity exists.
   */

  const hasAdoptionOpportunity =
    adoption !== undefined &&
    adoption.status !== "unavailable" &&
    adoption.tone === "info";

  if (
    hasAdoptionOpportunity &&
    adoption &&
    decline === null
  ) {

    alerts.push({
      id: "copilot-adoption-opportunity",

      product: "paid_copilot",

      title: "Adoption Enablement Opportunity",

      description:
        adoption.detail.summary,

      priority: "Medium",

      insight: adoption,
    });

  }

  /*
   * Consolidate related adoption findings.
   * When a historical decline is present,
   * avoid a second overlapping alert.
   */

  if (
    adoption === undefined ||
    adoption.status === "unavailable"
  ) {

    alerts.push({
      id: "copilot-adoption-unavailable",

      product: "paid_copilot",

      title: "Adoption Assessment Unavailable",

      description:
        adoption?.unavailableReason ??
        "Verified Copilot adoption evidence is unavailable.",

      priority: "Medium",

      insight: adoption ?? null,
    });

  }

  return alerts;
}

/* =========================================
   SECTION 05 - Teams Premium Alerts

   Preserve existing capacity and
   historical risk detection.
   ========================================= */

function buildTeamsPremiumAlerts(
  executive: ExecutiveSummaryController,
): readonly ManagementAlert[] {

  const alerts: ManagementAlert[] = [];

  const capacity =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "capacity-imbalance",
    );

  const recurring =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "persistent-allocation-risk",
    );

  const hasCurrentRisk =
    !executive.hasDashboardError &&
    capacity !== undefined &&
    capacity.status !== "unavailable" &&
    capacity.tone === "warning";

  const hasRecurringRisk =
    !executive.hasHistoryError &&
    recurring !== undefined &&
    recurring.status !== "unavailable" &&
    recurring.tone === "warning";

  if (hasCurrentRisk && capacity) {

    alerts.push({
      id: "license-capacity-exception",

      product: "teams_premium",

      title: hasRecurringRisk
        ? "Current and Recurring Capacity Exceptions"
        : "License Capacity Exception",

      description:
        hasRecurringRisk && recurring
          ? `${capacity.detail.summary} ${recurring.detail.summary}`
          : capacity.detail.summary,

      priority: "High",

      insight: capacity,
    });

  } else if (
    hasRecurringRisk &&
    recurring
  ) {

    alerts.push({
      id: "historical-capacity-risk",

      product: "teams_premium",

      title: "Historical Allocation Risk",

      description:
        recurring.detail.summary,

      priority: "Medium",

      insight: recurring,
    });

  }

  if (
    !executive.hasDashboardError &&
    (
      capacity === undefined ||
      capacity.status === "unavailable"
    )
  ) {

    alerts.push({
      id: "capacity-evidence-unavailable",

      product: "teams_premium",

      title: "Capacity Assessment Unavailable",

      description:
        capacity?.unavailableReason ??
        "Verified product capacity information is unavailable.",

      priority: "Medium",

      insight: capacity ?? null,
    });

  }

  if (
    !executive.hasHistoryError &&
    (
      recurring === undefined ||
      recurring.status === "unavailable"
    )
  ) {

    alerts.push({
      id: "historical-evidence-unavailable",

      product: "teams_premium",

      title: "Historical Risk Assessment Unavailable",

      description:
        recurring?.unavailableReason ??
        "Verified historical capacity information is unavailable.",

      priority: "Medium",

      insight: recurring ?? null,
    });

  }

  return alerts;
}

/* =========================================
   SECTION 06 - Reporting Availability
   ========================================= */

function buildReportingAlerts(
  executive: ExecutiveSummaryController,
): readonly ManagementAlert[] {

  const alerts: ManagementAlert[] = [];

  if (executive.hasDashboardError) {

    alerts.push({
      id: "dashboard-reporting-error",

      product: "reporting",

      title: "Current Analytics Unavailable",

      description:
        "Current dashboard analytics could not be retrieved. Verify reporting availability before making management decisions.",

      priority: "Medium",

      insight: null,
    });

  }

  if (executive.hasHistoryError) {

    alerts.push({
      id: "historical-reporting-error",

      product: "teams_premium",

      title: "Historical Inventory Unavailable",

      description:
        "Historical license inventory could not be retrieved. Recurring capacity risks cannot be fully evaluated.",

      priority: "Medium",

      insight: null,
    });

  }

  return alerts;
}

/* =========================================
   SECTION 07 - Consolidated Management Alerts
   ========================================= */

function buildManagementAlerts(
  executive: ExecutiveSummaryController,
): readonly ManagementAlert[] {

  return [
    ...buildTeamsPremiumAlerts(executive),
    ...buildCopilotAlerts(executive),
    ...buildReportingAlerts(executive),
  ].sort(
    (first, second) =>
      PRIORITY_ORDER[first.priority] -
      PRIORITY_ORDER[second.priority],
  );
}

/* =========================================
   SECTION 08 - Product Labels
   ========================================= */

function getProductLabel(
  product: AlertProduct,
): string {

  switch (product) {

    case "paid_copilot":
      return "Microsoft 365 Copilot";

    case "teams_premium":
      return "Microsoft Teams Premium";

    default:
      return "Reporting Availability";
  }
}

/* =========================================
   SECTION 09 - Management Alert Row
   ========================================= */

function ManagementAlertRow({
  alert,
  onExploreInsight,
}: {
  readonly alert: ManagementAlert;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}) {

  const highPriority =
    alert.priority === "High";

  const Icon =
    alert.id === "copilot-adoption-decline"
      ? TrendingDown
      : alert.insight !== null
        ? AlertTriangle
        : Database;

  return (
    <article className="
      flex min-w-0 items-start
      gap-3 py-4
    ">

      <div className={`
        flex h-10 w-10 shrink-0
        items-center justify-center
        rounded-lg
        ${
          highPriority
            ? "bg-red-50 text-red-600"
            : "bg-amber-50 text-amber-600"
        }
      `}>

        <Icon
          size={19}
          aria-hidden="true"
        />

      </div>

      <div className="min-w-0 flex-1">

        {/* Product Context */}

        <div className="
          mb-2 flex items-center gap-1.5
        ">

          {alert.product !== "reporting" && (

            <ExecutiveProductLogo
              product={alert.product}
              size={17}
            />

          )}

          <span className="
            text-[10px] font-medium
            text-slate-500
          ">
            {getProductLabel(alert.product)}
          </span>

        </div>

        {/* Alert Title and Priority */}

        <div className="
          flex flex-wrap items-center
          gap-x-3 gap-y-1
        ">

          <h3 className="
            text-sm font-semibold
            text-slate-800
          ">
            {alert.title}
          </h3>

          <span className={`
            rounded-md px-2 py-1
            text-[10px] font-semibold
            ${
              highPriority
                ? "bg-red-50 text-red-700"
                : "bg-amber-50 text-amber-700"
            }
          `}>
            {alert.priority} Priority
          </span>

        </div>

        {/* Supporting Finding */}

        <p className="
          mt-1.5 text-xs
          leading-relaxed text-slate-500
        ">
          {alert.description}
        </p>

        {/* Existing Evidence Panel */}

        {alert.insight !== null && (

          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`Review ${alert.title}`}
            onClick={() => {

              if (alert.insight !== null) {
                onExploreInsight(alert.insight);
              }

            }}
            className="
              mt-2 inline-flex items-center
              gap-1.5 text-xs font-semibold
              text-blue-700 hover:underline
              focus-visible:outline-2
              focus-visible:outline-offset-4
              focus-visible:outline-blue-600
            "
          >

            Review Evidence

            <ArrowRight
              size={14}
              aria-hidden="true"
            />

          </button>

        )}

      </div>

    </article>
  );
}

/* =========================================
   SECTION 10 - Loading State
   ========================================= */

function ManagementAttentionLoading() {

  return (
    <div
      role="status"
      className="
        space-y-4 animate-pulse
        motion-reduce:animate-none
      "
    >

      {[1, 2].map((item) => (

        <div
          key={item}
          className="
            flex items-start gap-3 py-3
          "
        >

          <div className="
            h-10 w-10 shrink-0
            rounded-lg bg-slate-100
          "/>

          <div className="
            flex-1 space-y-2
          ">

            <div className="
              h-4 w-2/5 rounded
              bg-slate-100
            "/>

            <div className="
              h-3 w-4/5 rounded
              bg-slate-100
            "/>

          </div>

        </div>

      ))}

      <span className="sr-only">
        Evaluating management exceptions.
      </span>

    </div>
  );
}

/* =========================================
   SECTION 11 - Main Management Attention
   ========================================= */

export default function ExecutiveManagementAttention({
  executive,
  onExploreInsight,
}: ExecutiveManagementAttentionProps) {

  if (!executive.accessEnabled) {
    return null;
  }

  const isLoading =
    executive.isLoading;

  const alerts =
    isLoading
      ? []
      : buildManagementAlerts(executive);

  return (
    <section
      aria-label="Management Attention"
      aria-busy={isLoading}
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
        mb-3 flex flex-wrap
        items-start justify-between gap-3
      ">

        <div className="
          flex min-w-0 items-start gap-3
        ">

          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-amber-50
            text-amber-600
          ">

            <ShieldAlert
              size={22}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2 className="
              text-lg font-bold
              tracking-tight text-slate-900
            ">
              Management Attention
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Exceptions and opportunities
              requiring management review
              across the enterprise AI portfolio.
            </p>

          </div>

        </div>

        {!isLoading && alerts.length > 0 && (

          <span className="
            rounded-md border
            border-amber-100 bg-amber-50
            px-2.5 py-1.5 text-xs
            font-semibold text-amber-700
          ">

            {alerts.length}
            {" "}
            {alerts.length === 1
              ? "Finding"
              : "Findings"}

          </span>

        )}

      </header>

      {/* Dynamic Management Findings */}

      {isLoading ? (

        <ManagementAttentionLoading />

      ) : alerts.length > 0 ? (

        <div className="
          divide-y divide-slate-100
        ">

          {alerts.map((alert) => (

            <ManagementAlertRow
              key={alert.id}
              alert={alert}
              onExploreInsight={
                onExploreInsight
              }
            />

          ))}

        </div>

      ) : (

        <div
          role="status"
          className="
            mt-4 flex items-start gap-3
            rounded-lg border
            border-slate-200 bg-slate-50
            p-4
          "
        >

          <CheckCircle2
            size={21}
            className="
              shrink-0 text-emerald-600
            "
            aria-hidden="true"
          />

          <div>

            <h3 className="
              text-sm font-semibold
              text-slate-800
            ">
              No Detected Exceptions
            </h3>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              No concerns were identified
              by the configured management
              rules within available evidence.
              Continue monitoring new reports.
            </p>

          </div>

        </div>

      )}

      {/* Reporting Methodology */}

      <footer className="
        mt-3 flex items-start gap-2
        border-t border-slate-100 pt-3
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
          Findings are automatically evaluated
          from available validated analytics.
          Copilot adoption decline thresholds
          represent configured review rules.
          Historical movements do not establish
          changes within a fixed employee cohort.
          Teams Premium allocation does not
          establish active usage. Missing or
          privacy-suppressed evidence is not
          estimated.
        </p>

      </footer>

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Supports Copilot and Teams Premium.
   - Dynamic rule-based concern detection.
   - Existing historical mapper reused.
   - Existing intelligence insights reused.
   - High-priority findings displayed first.
   - Related adoption concerns consolidated.
   - Related capacity concerns consolidated.
   - Official product logos retained.
   - No additional API requests.
   - No additional AI credentials.
   - No hardcoded organizational metrics.
   - No fabricated engagement comparisons.
   - No reconstruction of suppressed data.
   - Existing authorization retained.
   - Existing privacy controls retained.

   ========================================= */
