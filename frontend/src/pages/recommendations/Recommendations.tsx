/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard
   ========================================================= */

import {
  useMemo,
  useState,
} from "react";

import {
  AlertCircle,
  CalendarDays,
  Database,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";

/* Dashboard Hook */

import {
  useRecommendationDashboard,
} from "./hooks/useRecommendationDashboard";

/* Dashboard Components */

import RecommendationKpiCards from
  "./components/RecommendationKpiCards";

import RecommendationFilters from
  "./components/RecommendationFilters";

import RecommendationQueue from
  "./components/RecommendationQueue";

import RecommendationDetailsPanel from
  "./components/RecommendationDetailsPanel";

import RecommendationSourceLimitations from
  "./components/RecommendationSourceLimitations";

/* Dashboard Types */

import type {
  RecommendationKpiId,
} from "./components/RecommendationKpiCards";

/* =========================================================
   SECTION 01 - Dashboard Properties
   ========================================================= */

interface RecommendationsProps {

  readonly enabled?: boolean;

  readonly cacheScope?: string;

}

/* =========================================================
   SECTION 02 - KPI Recommendation Mapping
   ========================================================= */

const KPI_RECOMMENDATION_CODES = {

  excess: "license_overallocation",

  available: "review_available_licenses",

  inactive: "improve_copilot_adoption",

} as const;

/* =========================================================
   SECTION 03 - KPI Labels
   ========================================================= */

const KPI_LABELS: Record<
  RecommendationKpiId,
  string
> = {

  all: "All Recommendations",

  high: "High Priority",

  medium: "Medium Priority",

  excess: "Excess Assignments",

  available: "Available Seats",

  inactive: "Users Without Activity",

};

/* =========================================================
   SECTION 04 - Dashboard Header
   ========================================================= */

interface DashboardHeaderProps {

  readonly refreshing: boolean;

  readonly loading: boolean;

  readonly accessDisabled: boolean;

  readonly periodCode: string | null;

  readonly onRefresh: () => void;

}

function DashboardHeader({
  refreshing,
  loading,
  accessDisabled,
  periodCode,
  onRefresh,
}: DashboardHeaderProps) {

  const periodLabel =
    periodCode?.match(/^D(\d+)$/)?.[1];

  return (

    <header
      className="
        flex flex-col
        justify-between
        gap-4
        lg:flex-row
        lg:items-center
      "
    >

      {/* Dashboard Identity */}

      <div className="flex min-w-0 items-start gap-3">

        <div
          className="
            flex h-11 w-11
            shrink-0
            items-center justify-center
            rounded-xl
            bg-orange-50
            text-orange-600
          "
        >

          <Lightbulb
            size={24}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0">

          <p
            className="
              mb-1
              text-[10px]
              font-semibold
              uppercase
              tracking-[0.16em]
              text-blue-600
            "
          >

            Infocepts AI Usage Analytics

          </p>

          <h1
            className="
              text-2xl
              font-bold
              leading-8
              tracking-tight
              text-slate-950
            "
          >

            Recommendations

          </h1>

          <p
            className="
              mt-1
              text-[13px]
              leading-5
              text-slate-500
            "
          >

            Review license optimization and Copilot
            adoption opportunities across the organization.

          </p>

        </div>

      </div>

      {/* Dashboard Controls */}

      <div
        className="
          flex shrink-0
          flex-wrap
          items-center gap-3
        "
      >

        <div
          className="
            inline-flex h-10
            items-center gap-2
            rounded-lg
            border border-slate-200
            bg-white
            px-3.5
            text-xs
            font-medium
            text-slate-700
            shadow-sm
          "
        >

          <CalendarDays
            size={15}
            strokeWidth={1.8}
            aria-hidden="true"
            className="text-slate-400"
          />

          {periodLabel
            ? `Last ${periodLabel} days`
            : "Reporting period"}

        </div>

        <button
          type="button"
          disabled={
            refreshing ||
            loading ||
            accessDisabled
          }
          onClick={onRefresh}
          title="Retrieve the latest available recommendation report"
          className="
            inline-flex h-10
            items-center justify-center
            gap-2
            rounded-lg
            bg-blue-600
            px-4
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

          <RefreshCw
            size={15}
            strokeWidth={1.9}
            aria-hidden="true"
            className={
              refreshing
                ? "motion-safe:animate-spin"
                : ""
            }
          />

          {refreshing
            ? "Refreshing..."
            : "Refresh Data"}

        </button>

      </div>

    </header>

  );

}

/* =========================================================
   SECTION 05 - Reporting Information
   ========================================================= */

interface ReportingInformationProps {

  readonly reportingPeriod: string;

  readonly reportRefreshDate: string;

  readonly licenseSnapshotDate: string;

}

function ReportingInformation({
  reportingPeriod,
  reportRefreshDate,
  licenseSnapshotDate,
}: ReportingInformationProps) {

  return (

    <div
      className="
        flex flex-wrap
        items-center
        justify-between
        gap-x-5 gap-y-2
        rounded-lg
        border border-slate-200
        bg-white
        px-4 py-3
        shadow-sm
      "
    >

      <div
        className="
          flex flex-wrap
          items-center gap-2
          text-[11px]
          text-slate-500
        "
      >

        <CalendarDays
          size={14}
          aria-hidden="true"
          className="text-blue-600"
        />

        <span>Reporting period</span>

        <span className="font-semibold text-slate-800">

          {reportingPeriod}

        </span>

      </div>

      <div
        className="
          flex flex-wrap
          items-center gap-2
          text-[11px]
          text-slate-500
        "
      >

        <Database
          size={14}
          aria-hidden="true"
          className="text-emerald-600"
        />

        <span>Copilot refreshed</span>

        <span className="font-semibold text-slate-800">

          {reportRefreshDate}

        </span>

      </div>

      <div
        className="
          flex flex-wrap
          items-center gap-2
          text-[11px]
          text-slate-500
        "
      >

        <Database
          size={14}
          aria-hidden="true"
          className="text-violet-600"
        />

        <span>License snapshot</span>

        <span className="font-semibold text-slate-800">

          {licenseSnapshotDate}

        </span>

      </div>

    </div>

  );

}

/* =========================================================
   SECTION 06 - Dashboard Status Messages
   ========================================================= */

interface DashboardMessageProps {

  readonly title: string;

  readonly description: string;

  readonly error?: boolean;

  readonly onRetry?: () => void;

}

function DashboardMessage({
  title,
  description,
  error = false,
  onRetry,
}: DashboardMessageProps) {

  const Icon = error
    ? AlertCircle
    : Database;

  return (

    <section
      role={error ? "alert" : "status"}
      className="
        flex min-h-[300px]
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
        className={[
          "mb-4 flex h-14 w-14",
          "items-center justify-center",
          "rounded-2xl",

          error
            ? "bg-red-50 text-red-600"
            : "bg-blue-50 text-blue-600",

        ].join(" ")}
      >

        <Icon
          size={25}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <h2
        className="
          text-base
          font-semibold
          text-slate-900
        "
      >

        {title}

      </h2>

      <p
        className="
          mt-2
          max-w-md
          text-sm
          leading-6
          text-slate-500
        "
      >

        {description}

      </p>

      {onRetry && (

        <button
          type="button"
          onClick={onRetry}
          className="
            mt-5
            inline-flex
            items-center gap-2
            rounded-lg
            bg-blue-600
            px-4 py-2.5
            text-xs
            font-semibold
            text-white
            transition-colors
            hover:bg-blue-700
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-blue-500
          "
        >

          <RefreshCw
            size={15}
            aria-hidden="true"
          />

          Try Again

        </button>

      )}

    </section>

  );

}

/* =========================================================
   SECTION 07 - Main Recommendations Dashboard
   ========================================================= */

export default function Recommendations({
  enabled = false,
  cacheScope = "disabled",
}: RecommendationsProps) {

  /* =======================================================
     Real Backend Integration
     ======================================================= */

  const dashboard =
    useRecommendationDashboard({

      enabled,

      cacheScope,

    });

  /* =======================================================
     KPI Selection State
     ======================================================= */

  const [selectedKpi, setSelectedKpi] =
    useState<RecommendationKpiId>("all");

  /* =======================================================
     KPI-Specific Filtering
     ======================================================= */

  const filteredRecommendations = useMemo(() => {

    const items =
      dashboard.visibleRecommendations;

    if (
      selectedKpi === "excess" ||
      selectedKpi === "available" ||
      selectedKpi === "inactive"
    ) {

      const code =
        KPI_RECOMMENDATION_CODES[selectedKpi];

      return items.filter(
        item => item.code === code,
      );

    }

    return items;

  }, [
    dashboard.visibleRecommendations,
    selectedKpi,
  ]);

  /* =======================================================
     Selected Recommendation Synchronization
     ======================================================= */

  const selectedRecommendation = useMemo(() => {

    if (filteredRecommendations.length === 0) {

      return null;

    }

    return (

      filteredRecommendations.find(
        item =>
          item.key === dashboard.selectedKey,
      ) ??

      filteredRecommendations[0] ??

      null

    );

  }, [
    filteredRecommendations,
    dashboard.selectedKey,
  ]);

  /* =======================================================
     Reset Dashboard Filters
     ======================================================= */

  function handleResetFilters() {

    dashboard.resetFilters();

    setSelectedKpi("all");

  }

  /* =======================================================
     KPI Interaction Handler
     ======================================================= */

  function handleKpiSelection(
    id: RecommendationKpiId,
  ) {

    if (
      id === "all" ||
      id === selectedKpi
    ) {

      handleResetFilters();

      return;

    }

    dashboard.resetFilters();

    setSelectedKpi(id);

    if (id === "high") {

      dashboard.setPriority("high");

    }

    if (id === "medium") {

      dashboard.setPriority("medium");

    }

  }

  /* =======================================================
     Detect Additional KPI Filters
     ======================================================= */

  const hasKpiFilter =
    selectedKpi === "excess" ||
    selectedKpi === "available" ||
    selectedKpi === "inactive";

  const filtersActive =
    dashboard.filtersActive ||
    hasKpiFilter;

  /* =======================================================
     Dashboard Data Refresh
     ======================================================= */

  function handleRefresh() {

    void dashboard.refresh();

  }

  /* =======================================================
     Dashboard Layout
     ======================================================= */

  return (

    <div
      className="
        w-full min-w-0
        space-y-5
      "
    >

      {/* =================================================
          Dashboard Header
          ================================================= */}

      <DashboardHeader
        refreshing={dashboard.refreshing}
        loading={dashboard.loading}
        accessDisabled={dashboard.accessDisabled}
        periodCode={dashboard.periodCode}
        onRefresh={handleRefresh}
      />

      {/* =================================================
          Access Disabled
          ================================================= */}

      {dashboard.accessDisabled ? (

        <DashboardMessage
          title="Analytics access unavailable"
          description="Connect an authorized analytics session to review recommendations."
        />

      ) : dashboard.hasError ? (

        /* ===============================================
           API Error State
           =============================================== */

        <DashboardMessage
          title="Unable to load recommendations"
          description="The recommendation report could not be retrieved. Check the analytics connection and try again."
          error
          onRetry={handleRefresh}
        />

      ) : dashboard.noData ? (

        /* ===============================================
           Backend Data Unavailable
           =============================================== */

        <>

          <DashboardMessage
            title="Recommendation data unavailable"
            description="The backend does not currently have sufficient reporting data to generate recommendations."
            onRetry={handleRefresh}
          />

          <RecommendationSourceLimitations
            sourceLimitations={
              dashboard.sourceLimitations
            }
            reportingPeriod={
              dashboard.reportingPeriod
            }
            reportRefreshDate={
              dashboard.reportRefreshDate
            }
            licenseSnapshotDate={
              dashboard.licenseSnapshotDate
            }
          />

        </>

      ) : (

        /* ===============================================
           Main Dashboard Content
           =============================================== */

        <>

          {/* Reporting Metadata */}

          {dashboard.dataAvailable && (

            <ReportingInformation
              reportingPeriod={
                dashboard.reportingPeriod
              }
              reportRefreshDate={
                dashboard.reportRefreshDate
              }
              licenseSnapshotDate={
                dashboard.licenseSnapshotDate
              }
            />

          )}

          {/* =============================================
              KPI Overview
              ============================================= */}

          <section className="space-y-3">

            <div
              className="
                flex flex-wrap
                items-center
                justify-between
                gap-3
              "
            >

              <div>

                <h2
                  className="
                    text-base
                    font-semibold
                    text-slate-900
                  "
                >

                  Recommendation Overview

                </h2>

                <p
                  className="
                    mt-1
                    text-xs
                    text-slate-500
                  "
                >

                  Select a metric to explore matching
                  recommendations.

                </p>

              </div>

              {filtersActive && (

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="
                    rounded-lg
                    border border-slate-200
                    bg-white
                    px-3 py-2
                    text-xs
                    font-medium
                    text-blue-600
                    transition-colors
                    hover:border-blue-200
                    hover:bg-blue-50
                  "
                >

                  View all recommendations

                </button>

              )}

            </div>

            <RecommendationKpiCards
              metrics={dashboard.metrics}
              loading={dashboard.loading}
              selectedKpi={
                selectedKpi === "all" &&
                dashboard.filtersActive
                  ? null
                  : selectedKpi
              }
              onSelect={handleKpiSelection}
            />

          </section>

          {/* =============================================
              Search and Filters
              ============================================= */}

          <RecommendationFilters
            filters={dashboard.filters}
            totalCount={dashboard.totalCount}
            visibleCount={
              filteredRecommendations.length
            }
            disabled={dashboard.loading}

            onSearchChange={
              dashboard.setSearch
            }

            onPriorityChange={priority => {

              setSelectedKpi(
                priority === "high" ||
                priority === "medium"
                  ? priority
                  : "all",
              );

              dashboard.setPriority(priority);

            }}

            onCategoryChange={category => {

              if (hasKpiFilter) {
                setSelectedKpi("all");
              }

              dashboard.setCategory(category);

            }}

            onSortChange={
              dashboard.setSort
            }

            onReset={handleResetFilters}
          />

          {/* =============================================
              KPI Filter Indicator
              ============================================= */}

          {hasKpiFilter && (

            <div
              className="
                flex flex-wrap
                items-center gap-2
              "
            >

              <span
                className="
                  text-xs
                  font-medium
                  text-slate-500
                "
              >

                Selected metric

              </span>

              <button
                type="button"
                onClick={() =>
                  setSelectedKpi("all")
                }
                aria-label="Remove selected metric filter"
                className="
                  inline-flex
                  items-center gap-2
                  rounded-full
                  border border-blue-200
                  bg-blue-50
                  px-3 py-1.5
                  text-xs
                  font-medium
                  text-blue-700
                  transition-colors
                  hover:bg-blue-100
                "
              >

                {KPI_LABELS[selectedKpi]}

                <X
                  size={13}
                  aria-hidden="true"
                />

              </button>

            </div>

          )}

          {/* =============================================
              Recommendation Workspace
              ============================================= */}

          <section className="space-y-3">

            <div
              className="
                flex flex-wrap
                items-center
                justify-between
                gap-3
              "
            >

              <div>

                <h2
                  className="
                    text-base
                    font-semibold
                    text-slate-900
                  "
                >

                  Recommendation Review

                </h2>

                <p
                  className="
                    mt-1
                    text-xs
                    text-slate-500
                  "
                >

                  Explore supporting evidence and
                  recommended follow-up actions.

                </p>

              </div>

              <div
                className="
                  inline-flex
                  items-center gap-1.5
                  rounded-full
                  border border-emerald-100
                  bg-emerald-50
                  px-3 py-1.5
                  text-[11px]
                  font-medium
                  text-emerald-700
                "
              >

                <ShieldCheck
                  size={14}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />

                Advisory only

              </div>

            </div>

            {/* ===========================================
                Two-Column Review Layout
                =========================================== */}

            <div
              className="
                grid grid-cols-1
                items-start
                gap-4

                lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]
              "
            >

              {/* Left Panel - Review Queue */}

              <div
                className="
                  min-w-0
                  lg:sticky lg:top-4
                "
              >

                <RecommendationQueue
                  recommendations={
                    filteredRecommendations
                  }
                  totalCount={
                    dashboard.totalCount
                  }
                  selectedKey={
                    selectedRecommendation?.key ??
                    null
                  }
                  loading={dashboard.loading}
                  filtersActive={filtersActive}
                  onSelect={
                    dashboard.selectRecommendation
                  }
                  onResetFilters={
                    handleResetFilters
                  }
                />

              </div>

              {/* Right Panel - Details and Evidence */}

              <div className="min-w-0">

                <RecommendationDetailsPanel
                  item={selectedRecommendation}
                  loading={dashboard.loading}
                />

              </div>

            </div>

          </section>

          {/* =============================================
              Data Sources and Reporting Limitations
              ============================================= */}

          <RecommendationSourceLimitations
            sourceLimitations={
              dashboard.sourceLimitations
            }
            reportingPeriod={
              dashboard.reportingPeriod
            }
            reportRefreshDate={
              dashboard.reportRefreshDate
            }
            licenseSnapshotDate={
              dashboard.licenseSnapshotDate
            }
            loading={dashboard.loading}
          />

        </>

      )}

    </div>

  );

}