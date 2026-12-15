/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Recommendation Details
   ========================================================= */

import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  Info,
  Layers3,
  Lightbulb,
  MousePointerClick,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";

import copilotLogo from
  "../../../assets/products/microsoft-copilot.svg";

import teamsLogo from
  "../../../assets/products/microsoft-teams.svg";

import type {
  RecommendationRow,
} from "../recommendations.mapper";

import {
  formatAffectedCount,
  getCategoryConfig,
  getPriorityConfig,
} from "../recommendations.utils";

import RecommendationEvidence from
  "./RecommendationEvidence";

/* =========================================================
   SECTION 01 - Component Properties
   ========================================================= */

interface RecommendationDetailsPanelProps {

  readonly item: RecommendationRow | null;

  readonly loading?: boolean;

  readonly reviewing?: boolean;

  readonly onStartReview?: (
    item: RecommendationRow,
  ) => void;

}

/* =========================================================
   SECTION 02 - Business Context Configuration
   ========================================================= */

interface RecommendationContext {

  readonly suggestedTeam: string;

  readonly impact: string;

  readonly objective: string;

  readonly reviewSteps: readonly string[];

}

/* =========================================================
   SECTION 03 - Recommendation Context Rules

   These descriptions are presentation guidance.
   They do not represent assigned owners or
   completed workflow actions.
   ========================================================= */

function getRecommendationContext(
  item: RecommendationRow,
): RecommendationContext {

  switch (item.code) {

    case "license_overallocation":

      return {

        suggestedTeam:
          "IT Administration & Licensing",

        impact:
          "Reported license assignments exceed enabled capacity. The subscription inventory and assignment records may require reconciliation.",

        objective:
          "Reconcile license assignments with enabled subscription capacity.",

        reviewSteps: [

          "Verify the latest subscription inventory.",

          "Review the reported excess assignments.",

          "Confirm subscription changes and licensing requirements with IT.",

        ],

      };

    case "review_available_licenses":

      return {

        suggestedTeam:
          "IT Procurement & Licensing",

        impact:
          "Available licenses may support upcoming demand without immediately increasing subscription capacity.",

        objective:
          "Review existing license availability before additional procurement.",

        reviewSteps: [

          "Confirm current unassigned license capacity.",

          "Review upcoming employee and department requirements.",

          "Check renewal terms and procurement commitments.",

        ],

      };

    case "improve_copilot_adoption":

      return {

        suggestedTeam:
          "Learning & Development / AI Enablement",

        impact:
          "Some reported users had no recorded Copilot activity during the reporting period. Additional onboarding and use-case guidance may improve adoption.",

        objective:
          "Increase meaningful Copilot adoption through targeted enablement.",

        reviewSteps: [

          "Review organization-wide adoption patterns.",

          "Share approved Copilot use cases and training resources.",

          "Compare adoption in subsequent reporting periods.",

        ],

      };

    case "copilot_report_unavailable":

      return {

        suggestedTeam:
          "Microsoft 365 Administration",

        impact:
          "Unavailable Copilot reporting data limits the ability to evaluate adoption opportunities.",

        objective:
          "Restore reliable Copilot reporting coverage.",

        reviewSteps: [

          "Check the latest reporting refresh date.",

          "Review the Microsoft Graph synchronization status.",

          "Confirm that approved reporting data is available.",

        ],

      };

    case "license_inventory_unavailable":

      return {

        suggestedTeam:
          "IT Administration & Data Operations",

        impact:
          "Missing license inventory limits the ability to identify allocation and subscription capacity issues.",

        objective:
          "Restore reliable license inventory reporting.",

        reviewSteps: [

          "Check the latest inventory synchronization.",

          "Verify subscription inventory availability.",

          "Confirm the reporting pipeline has completed successfully.",

        ],

      };

    default:

      return {

        suggestedTeam:
          "Analytics & Governance Team",

        impact:
          "Review the available evidence to determine the organizational impact of this recommendation.",

        objective:
          "Evaluate the recommendation and identify appropriate follow-up actions.",

        reviewSteps: [

          "Review the supporting evidence.",

          "Confirm the relevant business requirements.",

          "Determine the appropriate next action.",

        ],

      };

  }

}

/* =========================================================
   SECTION 04 - Product Identity
   ========================================================= */

function ProductIdentity({
  item,
}: {
  readonly item: RecommendationRow;
}) {

  const productName = (
    item.productLabel ??
    item.tool_name ??
    ""
  ).toLowerCase();

  const isCopilot =
    productName.includes("copilot") ||
    item.code === "improve_copilot_adoption" ||
    item.code === "copilot_report_unavailable";

  const isTeams =
    productName.includes("teams");

  if (isCopilot || isTeams) {

    return (

      <div
        className={[
          "flex h-11 w-11 shrink-0",
          "items-center justify-center",
          "rounded-xl border",

          isCopilot
            ? "border-blue-100 bg-blue-50"
            : "border-violet-100 bg-violet-50",

        ].join(" ")}
      >

        <img
          src={isCopilot ? copilotLogo : teamsLogo}
          alt=""
          aria-hidden="true"
          className="h-7 w-7 object-contain"
        />

      </div>

    );

  }

  const Icon =
    item.category === "data_quality"
      ? Database
      : item.category === "adoption"
        ? Users
        : Layers3;

  return (

    <div
      className="
        flex h-11 w-11 shrink-0
        items-center justify-center
        rounded-xl
        border border-slate-200
        bg-slate-50
        text-slate-600
      "
    >

      <Icon
        size={22}
        strokeWidth={1.8}
        aria-hidden="true"
      />

    </div>

  );

}

/* =========================================================
   SECTION 05 - Details Loading Skeleton
   ========================================================= */

function DetailsSkeleton() {

  return (

    <section
      role="status"
      aria-label="Loading recommendation details"
      className="
        space-y-5
        rounded-xl
        border border-slate-200
        bg-white
        p-5
        shadow-sm
      "
    >

      <div className="flex items-center gap-3">

        <div
          className="
            h-11 w-11
            shrink-0
            rounded-xl
            bg-slate-100
            motion-safe:animate-pulse
          "
        />

        <div className="flex-1 space-y-2">

          <div
            className="
              h-4 w-3/4
              rounded
              bg-slate-100
              motion-safe:animate-pulse
            "
          />

          <div
            className="
              h-3 w-1/2
              rounded
              bg-slate-100
              motion-safe:animate-pulse
            "
          />

        </div>

      </div>

      <div
        className="
          h-20
          rounded-xl
          bg-slate-100
          motion-safe:animate-pulse
        "
      />

      <div className="grid grid-cols-2 gap-3">

        {Array.from({ length: 4 }).map((_, index) => (

          <div
            key={index}
            className="
              h-16
              rounded-lg
              bg-slate-100
              motion-safe:animate-pulse
            "
          />

        ))}

      </div>

      <div
        className="
          h-24
          rounded-xl
          bg-slate-100
          motion-safe:animate-pulse
        "
      />

      <div
        className="
          h-32
          rounded-xl
          bg-slate-100
          motion-safe:animate-pulse
        "
      />

    </section>

  );

}

/* =========================================================
   SECTION 06 - No Selection State
   ========================================================= */

function EmptyDetails() {

  return (

    <section
      className="
        flex min-h-[360px]
        flex-col
        items-center justify-center
        rounded-xl
        border border-slate-200
        bg-white
        px-6 py-10
        text-center
        shadow-sm
      "
    >

      <div
        className="
          mb-4
          flex h-14 w-14
          items-center justify-center
          rounded-2xl
          bg-blue-50
          text-blue-600
        "
      >

        <MousePointerClick
          size={25}
          strokeWidth={1.7}
          aria-hidden="true"
        />

      </div>

      <h3
        className="
          text-base
          font-semibold
          text-slate-900
        "
      >

        Recommendation Details

      </h3>

      <p
        className="
          mt-2
          max-w-xs
          text-xs
          leading-5
          text-slate-500
        "
      >

        Select an available recommendation from
        the review queue to explore its evidence,
        business impact and suggested actions.

      </p>

    </section>

  );

}

/* =========================================================
   SECTION 07 - Business Impact
   ========================================================= */

function BusinessImpact({
  item,
  context,
}: {
  readonly item: RecommendationRow;
  readonly context: RecommendationContext;
}) {

  const affectedCount =
    formatAffectedCount(item);

  return (

    <section
      className="
        rounded-xl
        border border-slate-200
        bg-slate-50/70
        p-3.5
      "
    >

      <div
        className="
          flex flex-wrap
          items-center
          justify-between
          gap-2
        "
      >

        <div className="flex items-center gap-2">

          <Briefcase
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="text-blue-600"
          />

          <h3
            className="
              text-xs
              font-semibold
              text-slate-900
            "
          >

            Business Impact

          </h3>

        </div>

        {item.affected_count !== null && (

          <span
            className="
              inline-flex
              items-center
              rounded-md
              border border-slate-200
              bg-white
              px-2.5 py-1
              text-[11px]
              font-semibold
              tabular-nums
              text-slate-700
            "
          >

            {affectedCount} affected

          </span>

        )}

      </div>

      <p
        className="
          mt-2
          text-xs
          leading-5
          text-slate-600
        "
      >

        {context.impact}

      </p>

    </section>

  );

}

/* =========================================================
   SECTION 08 - Recommended Action
   ========================================================= */

function RecommendedAction({
  item,
  context,
}: {
  readonly item: RecommendationRow;
  readonly context: RecommendationContext;
}) {

  return (

    <section
      className="
        rounded-xl
        border border-blue-100
        bg-blue-50/50
        p-4
      "
    >

      <div className="flex items-center gap-2.5">

        <div
          className="
            flex h-8 w-8
            shrink-0
            items-center justify-center
            rounded-lg
            bg-blue-100
            text-blue-600
          "
        >

          <Lightbulb
            size={17}
            strokeWidth={1.9}
            aria-hidden="true"
          />

        </div>

        <h3
          className="
            text-sm
            font-semibold
            text-blue-950
          "
        >

          Recommended Action

        </h3>

      </div>

      {/* Backend recommendation */}

      <p
        className="
          mt-3
          text-xs
          font-medium
          leading-5
          text-slate-700
        "
      >

        {item.recommended_action}

      </p>

      {/* Review Objective */}

      <div
        className="
          mt-3
          flex items-start gap-2
          border-t border-blue-100
          pt-3
        "
      >

        <Target
          size={15}
          strokeWidth={1.8}
          aria-hidden="true"
          className="
            mt-0.5
            shrink-0
            text-blue-600
          "
        />

        <div>

          <p
            className="
              text-[11px]
              font-semibold
              text-blue-900
            "
          >

            Review Objective

          </p>

          <p
            className="
              mt-1
              text-[11px]
              leading-[18px]
              text-blue-800
            "
          >

            {context.objective}

          </p>

        </div>

      </div>

    </section>

  );

}

/* =========================================================
   SECTION 09 - Suggested Review Steps
   ========================================================= */

function ReviewSteps({
  context,
}: {
  readonly context: RecommendationContext;
}) {

  return (

    <section>

      <div className="flex items-center gap-2">

        <ClipboardCheck
          size={17}
          strokeWidth={1.8}
          aria-hidden="true"
          className="text-blue-600"
        />

        <h3
          className="
            text-sm
            font-semibold
            text-slate-900
          "
        >

          Suggested Review Steps

        </h3>

      </div>

      <ol className="mt-3 space-y-3">

        {context.reviewSteps.map((step, index) => (

          <li
            key={step}
            className="
              flex items-start
              gap-3
            "
          >

            <span
              className="
                flex h-6 w-6
                shrink-0
                items-center justify-center
                rounded-full
                border border-blue-100
                bg-blue-50
                text-[11px]
                font-semibold
                text-blue-700
              "
            >

              {index + 1}

            </span>

            <p
              className="
                pt-0.5
                text-xs
                leading-5
                text-slate-600
              "
            >

              {step}

            </p>

          </li>

        ))}

      </ol>

    </section>

  );

}

/* =========================================================
   SECTION 10 - Suggested Responsible Team
   ========================================================= */

function SuggestedTeam({
  context,
}: {
  readonly context: RecommendationContext;
}) {

  return (

    <div
      className="
        flex items-center gap-3
        rounded-xl
        border border-slate-200
        bg-white
        px-3.5 py-3
      "
    >

      <div
        className="
          flex h-9 w-9
          shrink-0
          items-center justify-center
          rounded-lg
          bg-violet-50
          text-violet-600
        "
      >

        <Users
          size={17}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <div className="min-w-0">

        <p
          className="
            text-[11px]
            font-medium
            text-slate-500
          "
        >

          Suggested Responsible Team

        </p>

        <p
          className="
            mt-0.5
            text-xs
            font-semibold
            leading-5
            text-slate-900
          "
        >

          {context.suggestedTeam}

        </p>

      </div>

    </div>

  );

}

/* =========================================================
   SECTION 11 - Main Recommendation Details Panel
   ========================================================= */

export default function RecommendationDetailsPanel({
  item,
  loading = false,
  reviewing = false,
  onStartReview,
}: RecommendationDetailsPanelProps) {

  /* Loading state */

  if (loading) {
    return <DetailsSkeleton />;
  }

  /* Empty selection state */

  if (!item) {
    return <EmptyDetails />;
  }

  const priority =
    getPriorityConfig(item.priority);

  const category =
    getCategoryConfig(item.category);

  const context =
    getRecommendationContext(item);

  return (

    <section
      aria-label="Selected recommendation details"
      className="
        min-w-0
        overflow-hidden
        rounded-xl
        border border-slate-200
        bg-white
        shadow-sm
      "
    >

      {/* =================================================
          Panel Header
          ================================================= */}

      <div
        className="
          flex flex-wrap
          items-center justify-between
          gap-3
          border-b border-slate-100
          px-4 py-4
          sm:px-5
        "
      >

        <div className="flex items-center gap-2.5">

          <div
            className="
              flex h-9 w-9
              shrink-0
              items-center justify-center
              rounded-lg
              bg-blue-50
              text-blue-600
            "
          >

            <FileText
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div>

            <h2
              className="
                text-sm
                font-semibold
                text-slate-900
              "
            >

              Recommendation Details

            </h2>

            <p
              className="
                mt-0.5
                text-[11px]
                text-slate-500
              "
            >

              Evidence and suggested actions

            </p>

          </div>

        </div>

        {/* Priority Badge */}

        <span
          className={[
            "inline-flex items-center gap-1.5",
            "rounded-full border",
            "px-2.5 py-1",
            "text-[11px] font-semibold",
            priority.badge,
          ].join(" ")}
        >

          <span
            aria-hidden="true"
            className={[
              "h-1.5 w-1.5",
              "rounded-full",
              priority.dot,
            ].join(" ")}
          />

          {priority.label}

        </span>

      </div>

      {/* =================================================
          Details Content
          ================================================= */}

      <div className="space-y-5 p-4 sm:p-5">

        {/* Product and Recommendation Identity */}

        <div className="flex items-start gap-3">

          <ProductIdentity item={item} />

          <div className="min-w-0 flex-1">

            <div
              className="
                flex flex-wrap
                items-center gap-2
              "
            >

              <span
                className={[
                  "inline-flex rounded-md border",
                  "px-2 py-0.5",
                  "text-[10px] font-medium",
                  category.badge,
                ].join(" ")}
              >

                {category.label}

              </span>

              {item.productLabel && (

                <span
                  className="
                    text-[11px]
                    font-medium
                    text-slate-500
                  "
                >

                  {item.productLabel}

                </span>

              )}

            </div>

            <h3
              aria-live="polite"
              className="
                mt-2
                break-words
                text-base
                font-semibold
                leading-6
                tracking-tight
                text-slate-950
              "
            >

              {item.title}

            </h3>

          </div>

        </div>

        {/* Recommendation Rationale */}

        <div
          className="
            flex items-start gap-2.5
          "
        >

          <Info
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="
              mt-0.5
              shrink-0
              text-slate-400
            "
          />

          <div>

            <h3
              className="
                text-xs
                font-semibold
                text-slate-800
              "
            >

              Why this recommendation?

            </h3>

            <p
              className="
                mt-1
                text-xs
                leading-5
                text-slate-600
              "
            >

              {item.rationale}

            </p>

          </div>

        </div>

        {/* Business Impact */}

        <BusinessImpact
          item={item}
          context={context}
        />

        {/* Supporting Evidence */}

        <div
          className="
            border-t border-slate-100
            pt-5
          "
        >

          <RecommendationEvidence
            item={item}
          />

        </div>

        {/* Recommended Action */}

        <div
          className="
            border-t border-slate-100
            pt-5
          "
        >

          <RecommendedAction
            item={item}
            context={context}
          />

        </div>

        {/* Suggested Review Steps */}

        <ReviewSteps context={context} />

        {/* Responsible Team */}

        <SuggestedTeam context={context} />

      </div>

      {/* =================================================
          Recommendation Footer
          ================================================= */}

      <div
        className="
          flex flex-wrap
          items-center justify-between
          gap-3
          border-t border-slate-200
          bg-slate-50/70
          px-4 py-3.5
          sm:px-5
        "
      >

        <div
          className="
            flex min-w-0
            flex-1
            items-start gap-2
          "
        >

          <ShieldCheck
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="
              mt-0.5
              shrink-0
              text-emerald-600
            "
          />

          <p
            className="
              text-[11px]
              leading-[18px]
              text-slate-500
            "
          >

            Advisory recommendation. No automatic
            license or employee changes are performed.

          </p>

        </div>

        {/* Review controls are rendered when
            workflow functionality is connected. */}

        {onStartReview && (

          <button
            type="button"
            disabled={reviewing}
            onClick={() => onStartReview(item)}
            className="
              inline-flex
              shrink-0
              items-center justify-center
              gap-2
              rounded-lg
              bg-blue-600
              px-4 py-2.5
              text-xs
              font-semibold
              text-white
              shadow-sm
              transition-colors
              hover:bg-blue-700
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
              focus-visible:ring-offset-2
              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >

            {reviewing ? (

              <>
                <CheckCircle2
                  size={15}
                  aria-hidden="true"
                />

                Saving review...
              </>

            ) : (

              <>
                Start Review

                <ArrowRight
                  size={15}
                  aria-hidden="true"
                />
              </>

            )}

          </button>

        )}

      </div>

    </section>

  );

}