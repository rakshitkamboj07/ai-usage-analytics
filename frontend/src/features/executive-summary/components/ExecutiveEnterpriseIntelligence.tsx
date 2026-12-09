
import { useState } from "react";

import {
  Brain,
  Users,
  Activity,
  Layers,
  MessageSquare,
  Scale,
  CalendarClock,
  Building2,
  TrendingUp,
  ArrowRight,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import type {
  ExecutiveProduct,
  ExecutiveInsight,
  ExecutiveInsightId,
} from "../executive.types";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutiveEnterpriseIntelligenceProps {
  readonly executive: ExecutiveSummaryController;

  readonly onExploreInsight: (
    insight: ExecutiveInsight,
  ) => void;
}

/* =========================================
   SECTION 02 - Product Configuration
   ========================================= */

const PRODUCTS = [
  {
    id: "paid_copilot",
    label: "Microsoft 365 Copilot",
  },
  {
    id: "teams_premium",
    label: "Microsoft Teams Premium",
  },
] as const;

/* =========================================
   SECTION 03 - Intelligence Icons
   ========================================= */

const INSIGHT_ICONS: Record<
  ExecutiveInsightId,
  LucideIcon
> = {
  "adoption-opportunity": Users,

  "engagement-depth": Activity,

  "application-preference": Layers,

  "usage-behaviour": MessageSquare,

  "capacity-imbalance": Scale,

  "persistent-allocation-risk": CalendarClock,

  "department-concentration": Building2,

  "capacity-assignment-movement": TrendingUp,
};

/* =========================================
   SECTION 04 - Visual Configuration
   ========================================= */

const PRODUCT_STYLES = {
  paid_copilot: {
    selected:
      "border-blue-200 bg-blue-50 text-blue-700",

    icon:
      "bg-blue-50 text-blue-600",

    action:
      "text-blue-600",

    hover:
      "hover:border-blue-200",
  },

  teams_premium: {
    selected:
      "border-violet-200 bg-violet-50 text-violet-700",

    icon:
      "bg-violet-50 text-violet-600",

    action:
      "text-violet-600",

    hover:
      "hover:border-violet-200",
  },
} as const;

/* =========================================
   SECTION 05 - Individual Intelligence Card
   ========================================= */

function IntelligenceCard({
  insight,
  isLoading,
  onExplore,
}: {
  readonly insight: ExecutiveInsight;

  readonly isLoading: boolean;

  readonly onExplore: (
    insight: ExecutiveInsight,
  ) => void;
}) {

  const Icon =
    INSIGHT_ICONS[insight.id];

  const styles =
    PRODUCT_STYLES[insight.product];

  const unavailable =
    insight.status === "unavailable";

  const iconStyle =
    unavailable
      ? "bg-slate-100 text-slate-500"
      : insight.tone === "warning"
        ? "bg-amber-50 text-amber-600"
        : insight.tone === "success"
          ? "bg-emerald-50 text-emerald-600"
          : styles.icon;

  const headlineStyle =
    unavailable
      ? "text-slate-500"
      : insight.tone === "warning"
        ? "text-amber-700"
        : insight.tone === "success"
          ? "text-emerald-700"
          : "text-slate-900";

  return (
    <button
      type="button"
      disabled={isLoading}
      aria-busy={isLoading}
      aria-haspopup="dialog"
      aria-label={`Explore ${insight.title}`}
      onClick={() => onExplore(insight)}
      className={`
        group flex h-full min-h-[176px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 text-left
        shadow-[0_2px_5px_rgba(15,23,42,0.04)]
        transition-[border-color,box-shadow]
        duration-200
        hover:shadow-md
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-blue-600
        disabled:cursor-wait
        motion-reduce:transition-none
        ${styles.hover}
      `}
    >

      {/* Insight Heading */}

      <div className="
        flex items-center gap-2.5
      ">

        <div className={`
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-lg
          ${iconStyle}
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
          {insight.title}
        </h3>

      </div>

      {/* Dynamic Business Finding */}

      {isLoading ? (

        <div className="
          mt-4 space-y-2
          animate-pulse
          motion-reduce:animate-none
        ">

          <div className="
            h-5 w-4/5 rounded
            bg-slate-100
          "/>

          <div className="
            h-3 w-3/5 rounded
            bg-slate-100
          "/>

          <span className="sr-only">
            Loading {insight.title}
          </span>

        </div>

      ) : (

        <>

          <p className={`
            mt-3 break-words
            text-[18px] font-bold
            leading-snug tracking-tight
            tabular-nums
            ${headlineStyle}
          `}>

            {insight.headline}

          </p>

          <p className="
            mt-1.5 text-[11px]
            leading-relaxed text-slate-500
          ">

            {insight.description}

          </p>

          {insight.status === "partial" && (

            <p className="
              mt-2 text-[10px]
              font-medium text-slate-500
            ">
              Partial reporting coverage
            </p>

          )}

        </>

      )}

      {/* Explore Insight Action */}

      <div className="mt-auto pt-4">

        <div className={`
          flex items-center
          justify-between gap-2
          border-t border-slate-100
          pt-3 text-[11px]
          font-semibold
          ${styles.action}
        `}>

          <span>
            {isLoading
              ? "Loading insight..."
              : unavailable
                ? "View data limitations"
                : "Explore insight"}
          </span>

          <ArrowRight
            size={15}
            className="
              shrink-0 transition-transform
              group-hover:translate-x-0.5
              motion-reduce:transform-none
              motion-reduce:transition-none
            "
            aria-hidden="true"
          />

        </div>

      </div>

    </button>
  );
}

/* =========================================
   SECTION 06 - Enterprise Intelligence
   ========================================= */

export default function ExecutiveEnterpriseIntelligence({
  executive,
  onExploreInsight,
}: ExecutiveEnterpriseIntelligenceProps) {

  const [selectedProduct, setSelectedProduct] =
    useState<ExecutiveProduct>(
      "paid_copilot",
    );

  const selectedInsights =
    selectedProduct === "paid_copilot"
      ? executive.copilot.insights
      : executive.teamsPremium.insights;

  function isInsightLoading(
    insight: ExecutiveInsight,
  ): boolean {

    const historicalInsight =
      insight.id ===
        "persistent-allocation-risk" ||
      insight.id ===
        "capacity-assignment-movement";

    return historicalInsight
      ? executive.historyStatus === "loading"
      : executive.dashboardStatus === "loading";
  }

  if (!executive.accessEnabled) {
    return null;
  }

  return (
    <section
      aria-label="Enterprise Intelligence"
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
        items-start justify-between gap-4
      ">

        <div className="
          flex items-start gap-3
        ">

          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-blue-50
            text-blue-600
          ">

            <Brain
              size={22}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2 className="
              text-lg font-bold
              tracking-tight text-slate-900
            ">
              Enterprise Intelligence
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Explore business findings and
              actionable opportunities.
            </p>

          </div>

        </div>

        {/* Product Selector */}

        <div
          role="group"
          aria-label="Select intelligence product"
          className="
            grid w-full grid-cols-1 gap-2
            @min-[440px]:grid-cols-2
            @min-[1050px]:w-auto
          "
        >

          {PRODUCTS.map((product) => {

            const selected =
              selectedProduct === product.id;

            const styles =
              PRODUCT_STYLES[product.id];

            return (
              <button
                key={product.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setSelectedProduct(
                    product.id,
                  )
                }
                className={`
                  flex min-h-[42px]
                  min-w-0 items-center
                  justify-center gap-2
                  rounded-lg border
                  px-3 py-2
                  text-[11px] font-semibold
                  transition-colors
                  focus-visible:outline-2
                  focus-visible:outline-offset-2
                  focus-visible:outline-blue-600
                  motion-reduce:transition-none
                  ${
                    selected
                      ? styles.selected
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }
                `}
              >

                <ExecutiveProductLogo
                  product={product.id}
                  size={22}
                />

                <span>
                  {product.label}
                </span>

              </button>
            );

          })}

        </div>

      </header>

      {/* Selected Product Intelligence */}

      <div className="
        grid grid-cols-1 items-stretch
        gap-3
        @min-[480px]:grid-cols-2
        @min-[1100px]:grid-cols-4
      ">

        {selectedInsights.map((insight) => (

          <IntelligenceCard
            key={insight.id}
            insight={insight}
            isLoading={
              isInsightLoading(insight)
            }
            onExplore={onExploreInsight}
          />

        ))}

      </div>

      {/* Section Footer */}

      <footer className="
        mt-4 border-t border-slate-100
        pt-3 text-[11px]
        leading-relaxed text-slate-500
      ">

        Select an insight to explore
        supporting evidence, business
        interpretation and recommended actions.

      </footer>

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Four intelligence cards per product.
   - Eight supported intelligence categories.
   - Official locally stored product logos.
   - Existing validated executive mappers.
   - Independent historical loading states.
   - No additional API requests.
   - No hardcoded organizational metrics.
   - Unavailable insights remain explorable
     for reporting limitations.
   - Keyboard-accessible interactive cards.
   - Responsive product selector.
   - Existing privacy controls retained.

   ========================================= */
