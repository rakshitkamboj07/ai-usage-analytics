import ExecutiveReportingLimitations from
  "../../features/executive-summary/components/ExecutiveReportingLimitations";

import ExecutiveManagementAttention from
  "../../features/executive-summary/components/ExecutiveManagementAttention";

import  ExecutivePerformanceInsights from
  "../../features/executive-summary/components/ExecutivePerformanceInsights";
  
import { useState } from "react";

import ExecutiveEnterpriseIntelligence from
  "../../features/executive-summary/components/ExecutiveEnterpriseIntelligence";

import ExecutiveInsightDetailPanel from
  "../../features/executive-summary/components/ExecutiveInsightDetailPanel";

import type {
  ExecutiveInsightId,
} from "../../features/executive-summary/executive.types";

import ExecutiveProductLogo from
  "../../features/executive-summary/components/ExecutiveProductLogo";


import {
  ChartNoAxesCombined,
  CalendarDays,
  RefreshCw,
  Sparkles,


  Target,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

import type {
  DashboardAccessOptions,
} from "../../features/dashboard/useDashboardData";

import {
  useExecutiveSummary,
} from "../../features/executive-summary/useExecutiveSummary";

import type {
  ExecutiveSummaryController,
} from "../../features/executive-summary/useExecutiveSummary";

import {
  formatExecutiveDate,
} from "../../features/executive-summary/executive.mapper";

import type {
  ExecutiveInsight,
} from "../../features/executive-summary/executive.types";

import ExecutivePerformanceSnapshot from
  "../../features/executive-summary/components/ExecutivePerformanceSnapshot";

import ExecutivePortfolioOverview from
  "../../features/executive-summary/components/ExecutivePortfolioOverview";

/* =========================================
   AI Usage Pulse - Executive Summary

   SECTION 01 - Page Properties
   ========================================= */

interface ExecutiveSummaryProps {
  readonly access?: DashboardAccessOptions;
}

/* =========================================
   SECTION 02 - Reporting Context
   ========================================= */

function ExecutiveReportingContext({
  executive,
}: {
  readonly executive: ExecutiveSummaryController;
}) {

  const copilot =
    executive.reporting.copilot;

  const premium =
    executive.reporting.teamsPremium;

  const copilotPeriod =
    executive.dashboardStatus === "loading"
      ? "Loading reporting period..."
      : copilot.periodStart !== null &&
          copilot.periodEnd !== null
        ? `${formatExecutiveDate(copilot.periodStart)} – ${formatExecutiveDate(copilot.periodEnd)}`
        : "Reporting period unavailable";

  const premiumSnapshot =
    executive.dashboardStatus === "loading"
      ? "Loading inventory..."
      : premium.snapshotDate !== null
        ? formatExecutiveDate(
            premium.snapshotDate,
          )
        : "Inventory date unavailable";

  return (
    <div className="
      grid w-full min-w-0 grid-cols-1 gap-3
      @min-[520px]:grid-cols-2
      @min-[1250px]:w-auto
    ">

      {/* Copilot Reporting Period */}

      <div className="
        flex min-w-0 items-center gap-3
        rounded-lg border border-[#D7E0ED]
        bg-white px-4 py-3 shadow-sm
      ">

        <CalendarDays
          size={19}
          className="shrink-0 text-blue-600"
          aria-hidden="true"
        />

        <div className="min-w-0">

          <p className="
            text-[10px] font-medium
            text-slate-500
          ">
            Copilot Reporting Period
          </p>

          <p className="
            mt-1 text-xs font-semibold
            text-slate-700
          ">
            {copilotPeriod}
          </p>

        </div>

      </div>

      {/* Teams Premium Inventory */}

      <div className="
        flex min-w-0 items-center gap-3
        rounded-lg border border-[#D7E0ED]
        bg-white px-4 py-3 shadow-sm
      ">

        <RefreshCw
          size={19}
          className="shrink-0 text-violet-600"
          aria-hidden="true"
        />

        <div className="min-w-0">

          <p className="
            text-[10px] font-medium
            text-slate-500
          ">
            Teams Premium Inventory
          </p>

          <p className="
            mt-1 text-xs font-semibold
            text-slate-700
          ">
            {premiumSnapshot}
          </p>

        </div>

      </div>

    </div>
  );
}

/* =========================================
   SECTION 03 - Executive Page Header
   ========================================= */

function ExecutiveSummaryHeader({
  executive,
}: {
  readonly executive: ExecutiveSummaryController;
}) {

  return (
    <header className="
      flex flex-col gap-5
      @min-[1250px]:flex-row
      @min-[1250px]:items-start
      @min-[1250px]:justify-between
    ">

      <div className="
        flex min-w-0 items-start gap-4
      ">

        <div className="
          flex h-12 w-12 shrink-0
          items-center justify-center
          rounded-xl bg-blue-50
          text-blue-600
        ">

          <ChartNoAxesCombined
            size={25}
            strokeWidth={1.9}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0">

          <p className="
            text-[10px] font-semibold
            uppercase tracking-[0.08em]
            text-slate-600
          ">
            Infocepts AI Usage Analytics
          </p>

          <h1 className="
            mt-1 text-2xl font-bold
            tracking-tight text-slate-900
            sm:text-[28px]
          ">
            Executive Summary
          </h1>

          <p className="
            mt-2 max-w-2xl text-sm
            leading-relaxed text-slate-500
          ">
            Enterprise AI performance,
            adoption, engagement and
            license intelligence.
          </p>

        </div>

      </div>

      <ExecutiveReportingContext
        executive={executive}
      />

    </header>
  );
}

/* =========================================
   SECTION 04 - Briefing Intelligence

   Select meaningful findings from the
   existing validated product mappers.
   ========================================= */

function selectAvailableInsight(
  insights: readonly ExecutiveInsight[],
  preferredIds: readonly ExecutiveInsight["id"][],
): ExecutiveInsight | null {

  for (const id of preferredIds) {

    const insight = insights.find(
      (item) =>
        item.id === id &&
        item.status !== "unavailable",
    );

    if (insight !== undefined) {
      return insight;
    }
  }

  return null;
}

function buildExecutiveBriefing(
  executive: ExecutiveSummaryController,
) {

  const copilotFinding =
    selectAvailableInsight(
      executive.copilot.insights,
      [
        "adoption-opportunity",
        "engagement-depth",
        "application-preference",
        "usage-behaviour",
      ],
    );

  const premiumFinding =
    selectAvailableInsight(
      executive.teamsPremium.insights,
      [
        "capacity-imbalance",
        "persistent-allocation-risk",
        "capacity-assignment-movement",
        "department-concentration",
      ],
    );

  const currentCapacityRisk =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "capacity-imbalance" &&
        item.status !== "unavailable" &&
        item.tone === "warning",
    );

  const historicalRisk =
    executive.teamsPremium.insights.find(
      (item) =>
        item.id === "persistent-allocation-risk" &&
        item.status !== "unavailable" &&
        item.tone === "warning",
    );

  const adoptionOpportunity =
    executive.copilot.insights.find(
      (item) =>
        item.id === "adoption-opportunity" &&
        item.status !== "unavailable" &&
        item.tone === "info",
    );

  const priorityFinding =
    currentCapacityRisk ??
    historicalRisk ??
    adoptionOpportunity ??
    copilotFinding ??
    premiumFinding ??
    null;

  const managementFocus =
    priorityFinding?.detail
      .recommendedActions[0] ??
    "Review reporting availability before establishing management priorities.";

  return {

    copilotNarrative:
      copilotFinding?.detail.summary ??
      "Verified Copilot adoption and engagement findings are currently unavailable. Missing or privacy-suppressed metrics are not estimated.",

    premiumNarrative:
      premiumFinding?.detail.summary ??
      "Verified Teams Premium license and capacity findings are currently unavailable.",

    managementFocus,

    focusTitle:
      priorityFinding?.title ??
      "Reporting Availability",
  };
}

/* =========================================
   SECTION 05 - Executive Briefing Loading
   ========================================= */

function ExecutiveBriefingLoading() {

  return (
    <div
      role="status"
      className="
        space-y-5 animate-pulse
        motion-reduce:animate-none
      "
    >

      <div className="
        grid grid-cols-1 gap-5
        @min-[700px]:grid-cols-2
      ">

        {[1, 2].map((item) => (

          <div
            key={item}
            className="
              space-y-3 rounded-lg
              border border-white/10
              bg-white/5 p-4
            "
          >

            <div className="
              h-4 w-40 rounded
              bg-white/15
            "/>

            <div className="
              h-3 w-full rounded
              bg-white/10
            "/>

            <div className="
              h-3 w-4/5 rounded
              bg-white/10
            "/>

            <div className="
              h-3 w-3/5 rounded
              bg-white/10
            "/>

          </div>

        ))}

      </div>

      <div className="
        h-12 rounded-lg bg-white/10
      "/>

      <span className="sr-only">
        Loading executive briefing.
      </span>

    </div>
  );
}

/* =========================================
   SECTION 06 - Balanced Executive Briefing
   ========================================= */

function ExecutiveBriefing({
  executive,
}: {
  readonly executive: ExecutiveSummaryController;
}) {

  const briefing =
    buildExecutiveBriefing(executive);

  return (
    <section
      aria-label="Executive Briefing"
      aria-busy={executive.isLoading}
      className="
        relative w-full min-w-0
        overflow-hidden rounded-xl
        border border-[#243B60]
        bg-gradient-to-br
        from-[#102544]
        via-[#193354]
        to-[#203D63]
        p-5 text-white
        shadow-[0_4px_14px_rgba(15,23,42,0.12)]
        @min-[900px]:p-6
      "
    >

      {/* Briefing Header */}

      <header className="
        relative mb-5 flex flex-wrap
        items-start justify-between gap-3
      ">

        <div className="
          flex items-start gap-3
        ">

          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-white/10
            text-blue-200
          ">

            <Sparkles
              size={21}
              aria-hidden="true"
            />

          </div>

          <div>

            <h2 className="
              text-lg font-semibold
              tracking-tight text-white
            ">
              Executive Briefing
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-300
            ">
              Key findings across the
              enterprise AI portfolio.
            </p>

          </div>

        </div>

        <div className="
          inline-flex items-center gap-1.5
          rounded-md border border-white/10
          bg-white/5 px-2.5 py-1.5
          text-[10px] font-medium
          text-slate-200
        ">

          <ShieldCheck
            size={13}
            aria-hidden="true"
          />

          Evidence-based intelligence

        </div>

      </header>

      {executive.isLoading ? (

        <ExecutiveBriefingLoading />

      ) : (

        <>

          {/* Balanced Product Findings */}

          <div className="
            relative grid grid-cols-1
            gap-4
            @min-[700px]:grid-cols-2
          ">

            {/* Microsoft 365 Copilot */}

            <article className="
              min-w-0 rounded-lg
              border border-white/10
              bg-white/[0.05] p-4
            ">

              <div className="
                mb-3 flex items-center gap-2.5
              ">

                <ExecutiveProductLogo
                  product="paid_copilot"
                  size={26}
                />

                <h3 className="
                  text-sm font-semibold
                  text-white
                ">
                  Microsoft 365 Copilot
                </h3>

              </div>

              <p className="
                text-[13px] leading-6
                text-slate-200
              ">
                {briefing.copilotNarrative}
              </p>

            </article>

            {/* Microsoft Teams Premium */}

            <article className="
              min-w-0 rounded-lg
              border border-white/10
              bg-white/[0.05] p-4
            ">

              <div className="
                mb-3 flex items-center gap-2.5
              ">

                <ExecutiveProductLogo
                  product="teams_premium"
                  size={26}
                />

                <h3 className="
                  text-sm font-semibold
                  text-white
                ">
                  Microsoft Teams Premium
                </h3>

              </div>

              <p className="
                text-[13px] leading-6
                text-slate-200
              ">
                {briefing.premiumNarrative}
              </p>

            </article>

          </div>

          {/* Management Focus */}

          <div className="
            relative mt-5 flex
            items-start gap-3
            border-t border-white/10
            pt-4
          ">

            <div className="
              flex h-9 w-9 shrink-0
              items-center justify-center
              rounded-lg bg-blue-400/10
              text-blue-200
            ">

              <Target
                size={19}
                aria-hidden="true"
              />

            </div>

            <div className="min-w-0 flex-1">

              <div className="
                flex flex-wrap items-center
                gap-x-3 gap-y-1
              ">

                <h3 className="
                  text-xs font-semibold
                  text-blue-200
                ">
                  Management Focus
                </h3>

                <span className="
                  text-[10px] font-medium
                  text-slate-300
                ">
                  {briefing.focusTitle}
                </span>

              </div>

              <p className="
                mt-1.5 text-[13px]
                leading-relaxed text-white
              ">
                {briefing.managementFocus}
              </p>

            </div>

          </div>

        </>

      )}

    </section>
  );
}

/* =========================================
   SECTION 07 - Reporting Error Notice
   ========================================= */

function ExecutiveReportingNotice({
  executive,
}: {
  readonly executive: ExecutiveSummaryController;
}) {

  if (
    !executive.hasDashboardError &&
    !executive.hasHistoryError
  ) {
    return null;
  }

  return (
    <div
      role="status"
      className="
        flex items-start gap-3
        rounded-lg border border-amber-200
        bg-amber-50 px-4 py-3
      "
    >

      <AlertCircle
        size={18}
        className="
          mt-0.5 shrink-0
          text-amber-600
        "
        aria-hidden="true"
      />

      <div>

        <p className="
          text-xs font-semibold
          text-amber-800
        ">
          Reporting availability notice
        </p>

        {executive.hasDashboardError && (

          <p className="
            mt-1 text-xs leading-relaxed
            text-amber-700
          ">
            Current dashboard analytics
            could not be retrieved.
          </p>

        )}

        {executive.hasHistoryError && (

          <p className="
            mt-1 text-xs leading-relaxed
            text-amber-700
          ">
            Historical license inventory
            could not be retrieved.
          </p>

        )}

      </div>

    </div>
  );
}

/* =========================================
   SECTION 08 - Main Executive Summary
   ========================================= */

export default function ExecutiveSummary({
  access,
}: ExecutiveSummaryProps) {

  const executive =
    useExecutiveSummary(access);

  const [selectedInsightId, setSelectedInsightId] =
    useState<ExecutiveInsightId | null>(null);

  const selectedInsight =
    executive.accessEnabled &&
    selectedInsightId !== null
      ? executive.insights.find(
          (item) => item.id === selectedInsightId,
        ) ?? null
      : null;

  function handleExploreInsight(
    insight: ExecutiveInsight,
  ) {
    setSelectedInsightId(insight.id);
  }

  function handleCloseInsight() {
    setSelectedInsightId(null);
  }

  return (
    <section
      aria-label="Executive Summary"
      className="
        @container mx-auto w-full min-w-0
        max-w-[1920px] space-y-6 pb-6
      "
    >

      {/* Page Header */}

      <ExecutiveSummaryHeader
        executive={executive}
      />

      {!executive.accessEnabled ? (

        <section
          role="status"
          className="
            rounded-xl border border-[#D7E0ED]
            bg-white p-5 shadow-sm
          "
        >

          <div className="
            flex items-center gap-3
          ">

            <ShieldCheck
              size={22}
              className="text-slate-500"
              aria-hidden="true"
            />

            <div>

              <h2 className="
                text-sm font-semibold
                text-slate-900
              ">
                Analytics access required
              </h2>

              <p className="
                mt-1 text-xs text-slate-500
              ">
                An authorized analytics
                session is required.
              </p>

            </div>

          </div>

        </section>

      ) : (

        <>

          {/* Reporting Error Notice */}

          <ExecutiveReportingNotice
            executive={executive}
          />

          {/* SECTION 09 - Executive Briefing */}

          <ExecutiveBriefing
            executive={executive}
          />

          {/* SECTION 10 - Enterprise Performance Snapshot */}

          <ExecutivePerformanceSnapshot
            executive={executive}
          />

          {/* SECTION 11 - AI Portfolio Overview */}

          <ExecutivePortfolioOverview
            executive={executive}
          />

          {/* SECTION 12 - Enterprise Intelligence */}

          <ExecutiveEnterpriseIntelligence
            executive={executive}
            onExploreInsight={handleExploreInsight}
          />

          <ExecutiveInsightDetailPanel
            insight={selectedInsight}
            onClose={handleCloseInsight}
          />

          {/* SECTION 13 - Performance Insights */}

          <ExecutivePerformanceInsights
            executive={executive}
          />

          

          {/* SECTION 15 - Management Attention */}

          <ExecutiveManagementAttention
            executive={executive}
            onExploreInsight={handleExploreInsight}
          />

          

          {/* SECTION 17 - Data Sources & Reporting Limitations */}

          <ExecutiveReportingLimitations />

        </>

      )}

    </section>
  );
}

/* =========================================
   Architecture and Data Integrity Notes

   - Uses the executive data controller.
   - Reuses existing authorized APIs.
   - Separate product reporting dates.
   - Dynamic evidence-based narratives.
   - No hardcoded organizational metrics.
   - No reconstruction of suppressed data.
   - No unsupported productivity claims.
   - No arbitrary enterprise health scores.
   - Existing privacy controls retained.
   - Missing metrics remain unavailable.
   - Existing dashboards remain unchanged.

   ========================================= */
