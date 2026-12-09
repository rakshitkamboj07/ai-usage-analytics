
import {
  ClipboardList,
  ArrowRight,
  ShieldCheck,
  Info,
} from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import type {
  ExecutiveInsight,
  ExecutiveInsightId,
} from "../executive.types";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutiveStrategicActionPlanProps {
  readonly executive: ExecutiveSummaryController;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}

type ActionPriority =
  | "High"
  | "Medium"
  | "Low";

interface StrategicAction {
  readonly id: string;
  readonly priority: ActionPriority;
  readonly action: string;
  readonly focusArea: string;
  readonly insight: ExecutiveInsight;
}

interface ActionDefinition {
  readonly insightId: ExecutiveInsightId;
  readonly focusArea: string;
  readonly priority: ActionPriority;
}

/* =========================================
   SECTION 02 - Action Configuration

   Priorities represent suggested
   management review urgency.
   ========================================= */

const MAX_VISIBLE_ACTIONS = 5;

const PRIORITY_ORDER: Record<ActionPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

const ACTION_DEFINITIONS:
  readonly ActionDefinition[] = [
    {
      insightId: "capacity-imbalance",
      focusArea: "License Management",
      priority: "Medium",
    },

    {
      insightId: "persistent-allocation-risk",
      focusArea: "Capacity Planning",
      priority: "Medium",
    },

    {
      insightId: "adoption-opportunity",
      focusArea: "AI Adoption",
      priority: "Medium",
    },

    {
      insightId: "engagement-depth",
      focusArea: "AI Engagement",
      priority: "Low",
    },

    {
      insightId: "application-preference",
      focusArea: "Application Enablement",
      priority: "Low",
    },

    {
      insightId: "department-concentration",
      focusArea: "Department Allocation",
      priority: "Low",
    },

    {
      insightId: "capacity-assignment-movement",
      focusArea: "Procurement Planning",
      priority: "Low",
    },

    {
      insightId: "usage-behaviour",
      focusArea: "Usage Enablement",
      priority: "Low",
    },
  ];

/* =========================================
   SECTION 03 - Dynamic Priority Resolution
   ========================================= */

function resolvePriority(
  definition: ActionDefinition,
  insight: ExecutiveInsight,
): ActionPriority {

  if (
    insight.id === "capacity-imbalance" &&
    insight.tone === "warning"
  ) {
    return "High";
  }

  if (
    insight.id === "persistent-allocation-risk" &&
    insight.tone === "warning"
  ) {
    return "Medium";
  }

  if (
    insight.id === "adoption-opportunity" &&
    insight.tone === "success"
  ) {
    return "Low";
  }

  return definition.priority;
}

/* =========================================
   SECTION 04 - Normalize Recommendations

   Prevent exact duplicate recommendations.
   Related capacity findings are consolidated
   separately.
   ========================================= */

function normalizeAction(
  action: string,
): string {

  return action
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
}

/* =========================================
   SECTION 05 - Build Strategic Actions

   Reuse existing validated recommendations.
   No new organizational metrics calculated.
   ========================================= */

function buildStrategicActions(
  executive: ExecutiveSummaryController,
): readonly StrategicAction[] {

  const actions: StrategicAction[] = [];

  const seenActions = new Set<string>();

  const capacity =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "capacity-imbalance",
    );

  const currentCapacityRisk =
    capacity !== undefined &&
    capacity.status !== "unavailable" &&
    capacity.tone === "warning";

  for (const definition of ACTION_DEFINITIONS) {

    const insight =
      executive.insights.find(
        (item) =>
          item.id === definition.insightId,
      );

    if (
      !insight ||
      insight.status === "unavailable"
    ) {
      continue;
    }

    if (
      insight.product === "paid_copilot" &&
      executive.hasDashboardError
    ) {
      continue;
    }

    if (
      insight.product === "teams_premium" &&
      executive.hasDashboardError &&
      insight.id !== "persistent-allocation-risk"
    ) {
      continue;
    }

    if (
      executive.hasHistoryError &&
      (
        insight.id === "persistent-allocation-risk" ||
        insight.id === "capacity-assignment-movement"
      )
    ) {
      continue;
    }

    /*
     * Consolidate current and recurring
     * capacity exceptions into one action.
     */

    if (
      currentCapacityRisk &&
      insight.id === "persistent-allocation-risk"
    ) {
      continue;
    }

    /*
     * Select one primary recommendation
     * from each validated insight.
     */

    const recommendation =
      insight.detail.recommendedActions.find(
        (action) => action.trim().length > 0,
      );

    if (!recommendation) {
      continue;
    }

    const normalized =
      normalizeAction(recommendation);

    if (seenActions.has(normalized)) {
      continue;
    }

    seenActions.add(normalized);

    actions.push({
      id: insight.id,

      priority:
        resolvePriority(
          definition,
          insight,
        ),

      action:
        recommendation.trim(),

      focusArea:
        definition.focusArea,

      insight,
    });

  }

  return actions
    .sort(
      (first, second) =>
        PRIORITY_ORDER[first.priority] -
        PRIORITY_ORDER[second.priority],
    )
    .slice(0, MAX_VISIBLE_ACTIONS);
}

/* =========================================
   SECTION 06 - Priority Styling
   ========================================= */

const PRIORITY_STYLES:
  Record<ActionPriority, string> = {

    High:
      "bg-red-50 text-red-700 border-red-100",

    Medium:
      "bg-amber-50 text-amber-700 border-amber-100",

    Low:
      "bg-slate-50 text-slate-600 border-slate-200",
  };

function PriorityLabel({
  priority,
}: {
  readonly priority: ActionPriority;
}) {

  return (
    <span className={`
      inline-flex items-center
      rounded-md border px-2.5 py-1
      text-[10px] font-semibold
      ${PRIORITY_STYLES[priority]}
    `}>
      {priority}
    </span>
  );
}

/* =========================================
   SECTION 07 - Action Table
   ========================================= */

function StrategicActionTable({
  actions,
  onExploreInsight,
}: {
  readonly actions: readonly StrategicAction[];

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}) {

  return (
    <div
      role="region"
      aria-label="Prioritized strategic actions"
      tabIndex={0}
      className="
        overflow-x-auto rounded-lg
        border border-slate-200
        focus-visible:outline-2
        focus-visible:outline-blue-600
      "
    >

      <table className="
        w-full min-w-[680px]
        border-collapse text-left
      ">

        <thead className="
          border-b border-slate-200
          bg-slate-50
        ">

          <tr>

            <th
              scope="col"
              className="
                w-[100px] px-4 py-3
                text-[11px] font-semibold
                text-slate-600
              "
            >
              Priority
            </th>

            <th
              scope="col"
              className="
                px-4 py-3 text-[11px]
                font-semibold text-slate-600
              "
            >
              Recommended Action
            </th>

            <th
              scope="col"
              className="
                w-[180px] px-4 py-3
                text-[11px] font-semibold
                text-slate-600
              "
            >
              Focus Area
            </th>

            <th
              scope="col"
              className="
                w-[90px] px-4 py-3
                text-right text-[11px]
                font-semibold text-slate-600
              "
            >
              Details
            </th>

          </tr>

        </thead>

        <tbody className="
          divide-y divide-slate-100
        ">

          {actions.map((action) => (

            <tr
              key={action.id}
              className="
                transition-colors
                hover:bg-slate-50/70
              "
            >

              <td className="
                px-4 py-4 align-top
              ">

                <PriorityLabel
                  priority={action.priority}
                />

              </td>

              <td className="
                px-4 py-4 align-top
              ">

                <div className="
                  flex items-start gap-2.5
                ">

                  <ExecutiveProductLogo
                    product={action.insight.product}
                    size={23}
                  />

                  <div className="min-w-0">

                    <p className="
                      text-xs font-medium
                      leading-relaxed
                      text-slate-800
                    ">
                      {action.action}
                    </p>

                    <p className="
                      mt-1 text-[10px]
                      text-slate-500
                    ">

                      {action.insight.product ===
                        "paid_copilot"
                        ? "Microsoft 365 Copilot"
                        : "Microsoft Teams Premium"}

                    </p>

                  </div>

                </div>

              </td>

              <td className="
                px-4 py-4 align-top
                text-xs leading-relaxed
                text-slate-600
              ">
                {action.focusArea}
              </td>

              <td className="
                px-4 py-4 text-right
                align-top
              ">

                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={
                    `Review evidence for ${action.action}`
                  }
                  onClick={() =>
                    onExploreInsight(
                      action.insight,
                    )
                  }
                  className="
                    inline-flex items-center
                    gap-1 text-xs font-semibold
                    text-blue-700 hover:underline
                    focus-visible:outline-2
                    focus-visible:outline-offset-4
                    focus-visible:outline-blue-600
                  "
                >

                  Review

                  <ArrowRight
                    size={14}
                    aria-hidden="true"
                  />

                </button>

              </td>

            </tr>

          ))}

        </tbody>

      </table>

    </div>
  );
}

/* =========================================
   SECTION 08 - Loading State
   ========================================= */

function StrategicActionLoading() {

  return (
    <div
      role="status"
      className="
        space-y-3 animate-pulse
        motion-reduce:animate-none
      "
    >

      {[1, 2, 3].map((item) => (

        <div
          key={item}
          className="
            flex items-center gap-4
            rounded-lg border
            border-slate-100 p-4
          "
        >

          <div className="
            h-5 w-16 shrink-0
            rounded bg-slate-100
          "/>

          <div className="
            h-4 flex-1 rounded
            bg-slate-100
          "/>

          <div className="
            h-4 w-24 shrink-0
            rounded bg-slate-100
          "/>

        </div>

      ))}

      <span className="sr-only">
        Evaluating strategic actions.
      </span>

    </div>
  );
}

/* =========================================
   SECTION 09 - Main Strategic Action Plan
   ========================================= */

export default function ExecutiveStrategicActionPlan({
  executive,
  onExploreInsight,
}: ExecutiveStrategicActionPlanProps) {

  if (!executive.accessEnabled) {
    return null;
  }

  const isLoading =
    executive.isLoading;

  const actions =
    isLoading
      ? []
      : buildStrategicActions(executive);

  return (
    <section
      aria-label="Strategic Action Plan"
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
        mb-5 flex flex-wrap
        items-start justify-between gap-3
      ">

        <div className="
          flex min-w-0 items-start gap-3
        ">

          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-blue-50
            text-blue-600
          ">

            <ClipboardList
              size={22}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2 className="
              text-lg font-bold
              tracking-tight text-slate-900
            ">
              Strategic Action Plan
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Prioritized management actions
              for enterprise AI optimization.
            </p>

          </div>

        </div>

        {!isLoading && actions.length > 0 && (

          <span className="
            rounded-md border
            border-slate-200 bg-slate-50
            px-2.5 py-1.5 text-xs
            font-medium text-slate-600
          ">

            {actions.length}
            {" "}
            {actions.length === 1
              ? "Action"
              : "Actions"}

          </span>

        )}

      </header>

      {/* Strategic Actions */}

      {isLoading ? (

        <StrategicActionLoading />

      ) : actions.length > 0 ? (

        <StrategicActionTable
          actions={actions}
          onExploreInsight={onExploreInsight}
        />

      ) : (

        <div
          role="status"
          className="
            flex items-start gap-3
            rounded-lg border
            border-slate-200 bg-slate-50
            p-4
          "
        >

          <Info
            size={20}
            className="
              shrink-0 text-slate-500
            "
            aria-hidden="true"
          />

          <div>

            <h3 className="
              text-sm font-semibold
              text-slate-800
            ">
              No Evidence-Based Actions Available
            </h3>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Review reporting availability
              before establishing strategic
              management priorities.
            </p>

          </div>

        </div>

      )}

      {/* Methodology Note */}

      <footer className="
        mt-4 flex items-start gap-2
        border-t border-slate-100 pt-3
      ">

        <ShieldCheck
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
          Actions are derived from available
          validated intelligence. Priorities
          indicate suggested review urgency,
          not approved business commitments.
          License changes and procurement
          decisions require management review.
        </p>

      </footer>

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Existing executive intelligence reused.
   - Maximum five prioritized actions.
   - Exact duplicate recommendations removed.
   - Related capacity exceptions consolidated.
   - Both Microsoft products supported.
   - Existing detail panel reused.
   - No additional API requests.
   - No additional AI credentials.
   - No hardcoded organizational metrics.
   - No automatic license reassignment.
   - No automatic procurement decisions.
   - Existing privacy controls retained.

   ========================================= */
