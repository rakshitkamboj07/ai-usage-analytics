
import {
  Target,
  Users,
  Activity,
  Layers,
  ArrowRight,
  ShieldCheck,
  Info,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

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

interface ExecutiveAdoptionOpportunitiesProps {
  readonly executive: ExecutiveSummaryController;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}

interface OpportunityDefinition {
  readonly id: ExecutiveInsightId;
  readonly title: string;
  readonly description: string;
  readonly initiative: string;
  readonly measurement: string;
  readonly icon: LucideIcon;
  readonly iconStyle: string;
  readonly accentStyle: string;
  readonly hoverStyle: string;
}

/* =========================================
   SECTION 02 - Opportunity Definitions

   Static initiative descriptions.
   Actual evidence comes from the existing
   validated Copilot intelligence mapper.
   ========================================= */

const OPPORTUNITIES:
  readonly OpportunityDefinition[] = [
    {
      id: "adoption-opportunity",

      title: "Adoption Enablement",

      description:
        "Explore opportunities to strengthen Copilot adoption within the reported licensed population.",

      initiative:
        "Targeted onboarding and enablement",

      measurement:
        "Reported adoption rate and active users",

      icon: Users,

      iconStyle:
        "bg-blue-50 text-blue-600",

      accentStyle:
        "text-blue-700",

      hoverStyle:
        "hover:border-blue-300",
    },

    {
      id: "engagement-depth",

      title: "Engagement Growth",

      description:
        "Evaluate opportunities to strengthen usage frequency and interaction intensity.",

      initiative:
        "Role-specific Copilot enablement",

      measurement:
        "Average active days and prompts per active user",

      icon: Activity,

      iconStyle:
        "bg-teal-50 text-teal-600",

      accentStyle:
        "text-teal-700",

      hoverStyle:
        "hover:border-teal-300",
    },

    {
      id: "application-preference",

      title: "Application Expansion",

      description:
        "Explore application-specific use cases based on released Copilot activity.",

      initiative:
        "Application-specific workflow training",

      measurement:
        "Reported application-level activity",

      icon: Layers,

      iconStyle:
        "bg-violet-50 text-violet-600",

      accentStyle:
        "text-violet-700",

      hoverStyle:
        "hover:border-violet-300",
    },
  ];

/* =========================================
   SECTION 03 - Opportunity Card
   ========================================= */

function OpportunityCard({
  definition,
  insight,
  isLoading,
  onExploreInsight,
}: {
  readonly definition: OpportunityDefinition;

  readonly insight: ExecutiveInsight | null;

  readonly isLoading: boolean;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}) {

  const Icon = definition.icon;

  const hasEvidence =
    insight !== null &&
    insight.status !== "unavailable";

  const canExplore =
    !isLoading &&
    insight !== null;

  const statusLabel =
    isLoading
      ? "Evaluating data"
      : !hasEvidence
        ? "Evidence unavailable"
        : insight.status === "partial"
          ? "Partial evidence"
          : "Evidence available";

  return (
    <article
      aria-busy={isLoading}
      className={`
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 transition-colors
        ${definition.hoverStyle}
      `}
    >

      {/* Card Header */}

      <div className="
        flex items-start
        justify-between gap-2
      ">

        <div className={`
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-lg
          ${definition.iconStyle}
        `}>

          <Icon
            size={20}
            aria-hidden="true"
          />

        </div>

        <span className="
          rounded-md bg-slate-50
          px-2 py-1 text-[10px]
          font-medium text-slate-500
        ">
          {statusLabel}
        </span>

      </div>

      {/* Opportunity Title */}

      <h3 className="
        mt-4 text-sm font-semibold
        text-slate-900
      ">
        {definition.title}
      </h3>

      <p className="
        mt-2 text-xs leading-relaxed
        text-slate-500
      ">
        {definition.description}
      </p>

      {/* Dynamic Supporting Evidence */}

      <div className="
        mt-4 rounded-lg
        border border-slate-100
        bg-slate-50/70 p-3
      ">

        <p className="
          text-[10px] font-medium
          text-slate-500
        ">
          Supporting Evidence
        </p>

        {isLoading ? (

          <div className="
            mt-2 h-6 w-24 animate-pulse
            rounded bg-slate-200
            motion-reduce:animate-none
          "/>

        ) : (

          <p className={`
            mt-1.5 break-words
            text-base font-semibold
            tracking-tight
            ${
              hasEvidence
                ? definition.accentStyle
                : "text-slate-500"
            }
          `}>

            {hasEvidence
              ? insight.headline
              : "Unavailable"}

          </p>

        )}

      </div>

      {/* Suggested Initiative */}

      <div className="mt-4">

        <p className="
          text-[10px] font-semibold
          uppercase tracking-wide
          text-slate-500
        ">
          Suggested Initiative
        </p>

        <p className="
          mt-1.5 text-xs font-medium
          leading-relaxed text-slate-700
        ">

          {isLoading
            ? "Evaluating available evidence..."
            : hasEvidence
              ? definition.initiative
              : "Review reporting availability first."}

        </p>

      </div>

      {/* Success Measurement */}

      <div className="mt-3">

        <p className="
          text-[10px] font-medium
          text-slate-500
        ">
          Measure improvement using
        </p>

        <p className="
          mt-1 text-[11px]
          leading-relaxed text-slate-600
        ">
          {definition.measurement}
        </p>

      </div>

      {/* Explore Opportunity */}

      <div className="mt-auto pt-4">

        <button
          type="button"
          disabled={!canExplore}
          aria-haspopup="dialog"
          aria-label={
            `Explore ${definition.title}`
          }
          onClick={() => {

            if (canExplore && insight) {
              onExploreInsight(insight);
            }

          }}
          className={`
            flex w-full items-center
            justify-between gap-2
            border-t border-slate-100
            pt-3 text-left text-xs
            font-semibold
            transition-colors
            focus-visible:outline-2
            focus-visible:outline-offset-4
            focus-visible:outline-blue-600
            ${
              canExplore
                ? `cursor-pointer ${definition.accentStyle} hover:underline`
                : "cursor-not-allowed text-slate-400"
            }
          `}
        >

          <span>

            {isLoading
              ? "Loading opportunity..."
              : hasEvidence
                ? "Explore Initiative"
                : "View Data Availability"}

          </span>

          <ArrowRight
            size={16}
            aria-hidden="true"
          />

        </button>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 04 - Main Opportunities Section
   ========================================= */

export default function ExecutiveAdoptionOpportunities({
  executive,
  onExploreInsight,
}: ExecutiveAdoptionOpportunitiesProps) {

  if (!executive.accessEnabled) {
    return null;
  }

  const isLoading =
    executive.dashboardStatus === "loading";

  const opportunities =
    OPPORTUNITIES.map((definition) => ({

      definition,

      insight:
        executive.copilot.insights.find(
          (item) =>
            item.id === definition.id &&
            item.product === "paid_copilot",
        ) ?? null,

    }));

  const hasAvailableEvidence =
    opportunities.some(
      ({ insight }) =>
        insight !== null &&
        insight.status !== "unavailable",
    );

  return (
    <section
      aria-label="Adoption and Engagement Opportunities"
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
        mb-5 flex items-start gap-3
      ">

        <div className="
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-lg bg-blue-50
          text-blue-600
        ">

          <Target
            size={22}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0">

          <h2 className="
            text-lg font-bold
            tracking-tight text-slate-900
          ">
            Adoption &amp; Engagement Opportunities
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Explore actionable initiatives
            to strengthen Microsoft 365
            Copilot adoption and engagement.
          </p>

        </div>

      </header>

      {/* Data Availability Notice */}

      {!isLoading &&
        !hasAvailableEvidence && (

        <div
          role="status"
          className="
            mb-4 flex items-start gap-2
            rounded-lg border border-slate-200
            bg-slate-50 p-3
          "
        >

          <Info
            size={16}
            className="
              mt-0.5 shrink-0
              text-slate-500
            "
            aria-hidden="true"
          />

          <p className="
            text-xs leading-relaxed
            text-slate-600
          ">
            Verified supporting evidence is
            currently unavailable. Review
            reporting coverage before
            prioritizing adoption initiatives.
          </p>

        </div>

      )}

      {/* Opportunity Cards */}

      <div className="
        grid grid-cols-1
        items-stretch gap-4
        @min-[600px]:grid-cols-2
        @min-[900px]:grid-cols-3
      ">

        {opportunities.map(
          ({ definition, insight }) => (

            <OpportunityCard
              key={definition.id}
              definition={definition}
              insight={insight}
              isLoading={isLoading}
              onExploreInsight={
                onExploreInsight
              }
            />

          ),
        )}

      </div>

      {/* Methodology Note */}

      <footer className="
        mt-4 flex items-start gap-2
        border-t border-slate-100
        pt-3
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
          Initiatives are suggested for
          management evaluation using
          available Copilot analytics.
          They do not establish employee
          productivity, training requirements
          or guaranteed business outcomes.
          Missing and privacy-suppressed
          metrics are not estimated.
        </p>

      </footer>

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Reuses existing executive controller.
   - Reuses existing intelligence insights.
   - Reuses existing accessible detail panel.
   - No additional API requests.
   - No additional AI credentials.
   - No hardcoded organizational metrics.
   - Dynamic supporting evidence.
   - Responsive three-card layout.
   - Missing evidence remains unavailable.
   - Existing authorization retained.
   - Existing privacy controls retained.
   - No unsupported productivity claims.

   ========================================= */
