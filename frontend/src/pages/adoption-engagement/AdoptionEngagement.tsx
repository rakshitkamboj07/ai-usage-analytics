/* =========================================
   AI Usage Pulse
   Adoption & Engagement Analytics
   ========================================= */

import {
  Activity,
  UsersRound,
  UserCheck,
  TrendingUp,
  MessagesSquare,
  CalendarDays,
  Lightbulb,
  Info,
  AlertCircle,
  LoaderCircle,
  ShieldCheck,
  Database,
} from "lucide-react";

import type { ReactNode } from "react";

import CopilotAdoptionTrendChart from
  "../../components/charts/CopilotAdoptionTrendChart";

import UsageTrendChart from
  "../../components/charts/UsageTrendChart";

import CopilotUserEngagementChart from
  "../../components/charts/CopilotUserEngagementChart";

import CopilotPromptVolumeTrendChart from
  "../../components/charts/CopilotPromptVolumeTrendChart";

import CopilotEngagementIntensityTrendChart from
  "../../components/charts/CopilotEngagementIntensityTrendChart";

import CopilotActivityHeatmap from
  "../../components/charts/CopilotActivityHeatmap";

import {
  useDashboardData,
} from "../../features/dashboard/useDashboardData";

import {
  useDashboardOverview,
} from "../../hooks/useAnalytics";

import {
  hasActivePreviewSession,
} from "../../services/previewSession";

import {
  mapAdoptionEngagementPage,
} from "./adoptionEngagement.mapper";

import type {
  AdoptionEngagementProps,
  AdoptionInsightSeverity,
} from "./adoptionEngagement.types";

/* =========================================
   SECTION 01 - Number Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const decimalFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const dateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function formatNumber(
  value: number | null,
): string {
  return value !== null &&
    Number.isFinite(value)
    ? numberFormatter.format(value)
    : "N/A";
}

function formatDecimal(
  value: number | null,
): string {
  return value !== null &&
    Number.isFinite(value)
    ? decimalFormatter.format(value)
    : "N/A";
}

function formatPercentage(
  value: number | null,
): string {
  return value !== null &&
    Number.isFinite(value)
    ? `${decimalFormatter.format(value)}%`
    : "N/A";
}

function formatDate(
  value: string | null,
): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return dateFormatter.format(date);
}

/* =========================================
   SECTION 02 - KPI Card Properties
   ========================================= */

interface AdoptionKpiCardProps {
  readonly title: string;

  readonly value: string;

  readonly description: string;

  readonly icon: ReactNode;

  readonly iconBackground: string;

  readonly iconColor: string;
}

/* =========================================
   SECTION 03 - Compact KPI Card
   ========================================= */

function AdoptionKpiCard({
  title,
  value,
  description,
  icon,
  iconBackground,
  iconColor,
}: AdoptionKpiCardProps) {
  return (
    <article
      className="
        group relative
        flex min-h-[78px] min-w-0
        items-center gap-3
        rounded-lg border border-slate-200
        bg-white px-3 py-2.5
        shadow-sm
        transition-all duration-200
        hover:border-blue-200
        hover:shadow-md
      "
    >

      {/* Compact Left Icon */}

      <div
        className="
          flex h-9 w-9
          shrink-0 items-center
          justify-center rounded-lg
          transition-transform duration-200
          group-hover:scale-105
          [&>svg]:h-[18px]
          [&>svg]:w-[18px]
        "
        style={{
          backgroundColor: iconBackground,
          color: iconColor,
        }}
        aria-hidden="true"
      >
        {icon}
      </div>

      {/* KPI Content */}

      <div className="min-w-0 flex-1">

        {/* Dynamic Metric Value */}

        <p
          className="
            break-words text-xl
            font-bold leading-6
            tracking-tight text-slate-900
            tabular-nums
          "
        >
          {value}
        </p>

        {/* Metric Title */}

        <h3
          className="
            text-xs font-semibold
            leading-4 text-slate-800
          "
        >
          {title}
        </h3>

        {/* Metric Description */}

        <p
          className="
            mt-0.5 text-[11px]
            leading-[14px]
            text-slate-500
          "
        >
          {description}
        </p>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 04 - Chart Unavailable State
   ========================================= */

interface ChartUnavailableProps {
  readonly title: string;

  readonly reason: string;
}

function ChartUnavailable({
  title,
  reason,
}: ChartUnavailableProps) {
  return (
    <section
      className="
        flex min-h-[280px]
        w-full flex-col
        rounded-xl border
        border-slate-200
        bg-white p-5 shadow-sm
      "
    >
      <h3
        className="
          text-sm font-semibold
          text-slate-900
        "
      >
        {title}
      </h3>

      <div
        className="
          flex flex-1 flex-col
          items-center justify-center
          gap-3 px-5 text-center
        "
      >
        <div
          className="
            flex h-12 w-12
            items-center justify-center
            rounded-full bg-slate-100
          "
        >
          <Info
            size={22}
            className="text-slate-400"
          />
        </div>

        <p
          className="
            text-sm font-medium
            text-slate-600
          "
        >
          Data currently unavailable
        </p>

        <p
          className="
            max-w-sm text-xs
            leading-relaxed
            text-slate-500
          "
        >
          {reason}
        </p>
      </div>
    </section>
  );
}

/* =========================================
   SECTION 05 - Loading State
   ========================================= */

function ChartLoading({
  title,
}: {
  readonly title: string;
}) {
  return (
    <section
      role="status"
      className="
        flex min-h-[280px]
        flex-col rounded-xl
        border border-slate-200
        bg-white p-5 shadow-sm
      "
    >
      <h3
        className="
          text-sm font-semibold
          text-slate-900
        "
      >
        {title}
      </h3>

      <div
        className="
          flex flex-1 items-center
          justify-center gap-2
          text-sm text-slate-500
        "
      >
        <LoaderCircle
          size={18}
          className="animate-spin"
        />

        Loading analytics...
      </div>
    </section>
  );
}

/* =========================================
   SECTION 06 - Insight Appearance
   ========================================= */

const insightStyles: Record<
  AdoptionInsightSeverity,
  {
    background: string;
    border: string;
    icon: string;
  }
> = {
  positive: {
    background: "bg-emerald-50",
    border: "border-emerald-100",
    icon: "text-emerald-600",
  },

  informational: {
    background: "bg-blue-50",
    border: "border-blue-100",
    icon: "text-blue-600",
  },

  opportunity: {
    background: "bg-violet-50",
    border: "border-violet-100",
    icon: "text-violet-600",
  },

  warning: {
    background: "bg-amber-50",
    border: "border-amber-100",
    icon: "text-amber-600",
  },
};

/* =========================================
   SECTION 07 - Main Page
   ========================================= */

export default function AdoptionEngagement({
  enabled = false,
  cacheScope,
}: AdoptionEngagementProps) {

  /* =======================================
     Validate Preview Session Access
     ======================================= */

  const scope =
    cacheScope?.trim() ?? "";

  const accessEnabled =
    enabled === true &&
    scope.length > 0 &&
    scope !== "disabled" &&
    hasActivePreviewSession(scope);

  const resolvedScope =
    accessEnabled
      ? scope
      : "disabled";

  /* =======================================
     Existing Dashboard Data Hook

     Restricted department and cost
     analytics remain disabled.
     ======================================= */

  const dashboard = useDashboardData({
    enabled: accessEnabled,

    cacheScope: resolvedScope,

    canViewCosts: false,

    isAdmin: false,

    canViewDepartmentLicenseDetail: false,

    canViewDepartmentAdoptionDetail: false,

    allowDepartmentAdoptionPreview: false,
  });

  /* =======================================
     Organization Overview Query

     Reuses the existing session-scoped
     React Query cache.
     ======================================= */

  const overviewQuery =
    useDashboardOverview({
      enabled: accessEnabled,

      cacheScope: resolvedScope,
    });

  /* =======================================
     API Status
     ======================================= */

  const trendsStatus =
    dashboard.sections.trends.status;

  const hasRequestError =
    accessEnabled &&
    (
      overviewQuery.isError ||
      dashboard.status === "error" ||
      trendsStatus === "error"
    );

  const canDisplayData =
    accessEnabled &&
    !hasRequestError &&
    hasActivePreviewSession(scope);

  const isOverviewLoading =
    canDisplayData &&
    !overviewQuery.isSuccess;

  const isHistoricalLoading =
    canDisplayData &&
    trendsStatus === "loading";

  /* =======================================
     Extract Authorized Backend Data
     ======================================= */

  const overview =
    canDisplayData &&
    overviewQuery.isSuccess
      ? overviewQuery.data.data
      : null;

  const dashboardData =
    canDisplayData &&
    dashboard.status === "success"
      ? dashboard.data
      : null;

  const historicalData =
    dashboardData !== null &&
    trendsStatus === "success"
      ? dashboardData
      : null;

  /* =======================================
     Transform Actual API Data
     ======================================= */

  const pageData =
    mapAdoptionEngagementPage(
      overview,
      dashboardData,
      historicalData,
    );

  const {
    summary,
    reportingPeriod,
    charts,
    insights,
    sourceLimitations,
  } = pageData;

  /* =======================================
     Reporting Metadata
     ======================================= */

  const reportingAvailable =
    summary.dataAvailable &&
    reportingPeriod.periodStart !== null &&
    reportingPeriod.periodEnd !== null;

  /* =======================================
     Chart Availability
     ======================================= */

  const canDisplayHistoricalTrend =
    historicalData !== null &&
    charts.historicalTrend.items.length > 0 &&
    charts.historicalTrend
      .availableObservations > 0 &&
    charts.historicalTrend
      .unavailableReason === null;

  const canDisplayAdoptionTrend =
    historicalData !== null &&
    charts.adoptionTrend.items.length > 0 &&
    charts.adoptionTrend
      .unavailableReason === null &&
    charts.adoptionTrend.items.some(
      (item) =>
        item.adoptionRate !== null &&
        Number.isFinite(item.adoptionRate) &&
        item.adoptionRate >= 0 &&
        item.adoptionRate <= 100,
    );

  const canDisplayPromptTrend =
    historicalData !== null &&
    charts.promptVolumeTrend
      .availableObservations > 0 &&
    charts.promptVolumeTrend
      .unavailableReason === null;

  const canDisplayEngagementIntensity =
    historicalData !== null &&
    charts.engagementIntensityTrend
      .availableObservations > 0 &&
    charts.engagementIntensityTrend
      .unavailableReason === null;

  /* =======================================
     KPI Cards
     ======================================= */

  const kpiCards: AdoptionKpiCardProps[] = [
    {
      title: "Reported Users",

      value: formatNumber(
        summary.reportedUsers,
      ),

      description:
        "Copilot users included in the report",

      icon: <UsersRound size={19} />,

      iconBackground: "#EFF6FF",

      iconColor: "#2563EB",
    },

    {
      title: "Active Users",

      value: formatNumber(
        summary.activeUsers,
      ),

      description:
        "Users with recorded Copilot activity",

      icon: <UserCheck size={19} />,

      iconBackground: "#ECFDF5",

      iconColor: "#059669",
    },

    {
      title: "Adoption Rate",

      value: formatPercentage(
        summary.adoptionRate,
      ),

      description:
        "Active users as a share of reported users",

      icon: <TrendingUp size={19} />,

      iconBackground: "#F5F3FF",

      iconColor: "#7C3AED",
    },

    {
      title: "Total Prompts",

      value: formatNumber(
        summary.totalPrompts,
      ),

      description:
        "Prompts during the reporting period",

      icon: <MessagesSquare size={19} />,

      iconBackground: "#EFF6FF",

      iconColor: "#2563EB",
    },

    {
      title: "Prompts / Active User",

      value: formatDecimal(
        summary.promptsPerActiveUser,
      ),

      description:
        "Average prompts per active user",

      icon: <Activity size={19} />,

      iconBackground: "#FFF7ED",

      iconColor: "#EA580C",
    },

    {
      title: "Active User-Days",

      value: formatNumber(
        summary.totalActiveDays,
      ),

      description:
        "Total recorded active user-days",

      icon: <CalendarDays size={19} />,

      iconBackground: "#F0FDFA",

      iconColor: "#0D9488",
    },
  ];

  /* =======================================
     Render Page
     ======================================= */

  return (
    <main
      className="
        @container
        w-full min-w-0
        space-y-6
        pb-8
      "
    >

      {/* ===================================
          SECTION 08 - Page Header
          =================================== */}

      <header
        className="
          flex flex-col gap-4
          lg:flex-row
          lg:items-center
          lg:justify-between
        "
      >
        <div
          className="
            flex items-center gap-4
          "
        >
          <div
            className="
              flex h-12 w-12
              shrink-0 items-center
              justify-center rounded-xl
              bg-violet-100
              text-violet-700
            "
          >
            <Activity size={25} />
          </div>

          <div className="min-w-0">
            <h1
              className="
                text-2xl font-bold
                tracking-tight
                text-slate-900
              "
            >
              Adoption &amp; Engagement
            </h1>

            <p
              className="
                mt-1 text-sm
                text-slate-500
              "
            >
              Monitor Microsoft 365 Copilot
              adoption, usage frequency and
              engagement across the organization.
            </p>
          </div>
        </div>

        <div
          className="
            flex w-fit items-center
            gap-2 rounded-lg
            border border-slate-200
            bg-white px-3 py-2
            text-xs font-medium
            text-slate-600 shadow-sm
          "
        >
          <CalendarDays size={15} />

          {reportingAvailable
            ? "Last 90 Days"
            : "Reporting period unavailable"}
        </div>
      </header>

      {/* ===================================
          SECTION 09 - Access Status
          =================================== */}

      {!accessEnabled && (
        <div
          role="status"
          className="
            flex items-start gap-3
            rounded-xl border
            border-amber-200
            bg-amber-50 p-4
          "
        >
          <ShieldCheck
            size={20}
            className="
              shrink-0 text-amber-600
            "
          />

          <div>
            <p
              className="
                text-sm font-semibold
                text-amber-900
              "
            >
              Analytics session required
            </p>

            <p
              className="
                mt-1 text-xs
                text-amber-700
              "
            >
              Start an authorized analytics
              session to view company data.
            </p>
          </div>
        </div>
      )}

      {hasRequestError && (
        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border
            border-red-200
            bg-red-50 p-4
          "
        >
          <AlertCircle
            size={20}
            className="
              shrink-0 text-red-600
            "
          />

          <div>
            <p
              className="
                text-sm font-semibold
                text-red-900
              "
            >
              Unable to retrieve analytics
            </p>

            <p
              className="
                mt-1 text-xs
                text-red-700
              "
            >
              Verify backend connectivity
              and your active preview session.
            </p>
          </div>
        </div>
      )}

      {/* ===================================
          SECTION 10 - Reporting Information
          =================================== */}

      {reportingAvailable && (
        <section
          className="
            flex flex-wrap items-center
            justify-between gap-3
            rounded-xl border
            border-slate-200
            bg-white px-4 py-3
            shadow-sm
          "
        >
          <div
            className="
              flex items-center gap-2
              text-xs text-slate-600
            "
          >
            <CalendarDays
              size={15}
              className="text-blue-600"
            />

            <span>
              Reporting period:
            </span>

            <span
              className="
                font-semibold
                text-slate-800
              "
            >
              {formatDate(
                reportingPeriod.periodStart,
              )}
              {" - "}
              {formatDate(
                reportingPeriod.periodEnd,
              )}
            </span>
          </div>

          <div
            className="
              flex items-center gap-2
              text-xs text-slate-500
            "
          >
            <Database
              size={14}
              className="text-emerald-600"
            />

            Report refreshed:
            {" "}
            {formatDate(
              reportingPeriod.reportRefreshDate,
            )}
          </div>
        </section>
      )}

      {/* ===================================
          SECTION 11 - KPI Cards
          =================================== */}

      <section
        aria-label="Adoption and engagement KPIs"
        className="
          grid grid-cols-1
          gap-3
          @min-[450px]:grid-cols-2
          @min-[750px]:grid-cols-3
          @min-[1400px]:grid-cols-6
        "
      >
        {kpiCards.map((card) => (
          <AdoptionKpiCard
            key={card.title}
            {...card}
            value={
              isOverviewLoading
                ? "..."
                : card.value
            }
          />
        ))}
      </section>

      {/* ===================================
          SECTION 12 - Adoption Analytics
          =================================== */}

      <section className="space-y-4">
        <div>
          <h2
            className="
              text-lg font-semibold
              text-slate-900
            "
          >
            Adoption Analytics
          </h2>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            Historical Copilot adoption
            and active-user observations.
          </p>
        </div>

        <div
          className="
            grid grid-cols-1
            items-stretch gap-5
            @min-[950px]:grid-cols-2
          "
        >

          {/* Graph 1 - Adoption Rate Trend */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            {isHistoricalLoading ||
            canDisplayAdoptionTrend ? (
              <CopilotAdoptionTrendChart
                data={charts.adoptionTrend}
                isLoading={
                  isHistoricalLoading
                }
              />
            ) : (
              <ChartUnavailable
                title="Copilot Adoption Rate Trend"
                reason={
                  charts.adoptionTrend
                    .unavailableReason ??
                  "Historical adoption rates are unavailable."
                }
              />
            )}
          </div>

          {/* Graph 2 - Active User Trend */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            {isHistoricalLoading ? (
              <ChartLoading
                title="Historical Active Users"
              />
            ) : canDisplayHistoricalTrend ? (
              <UsageTrendChart
                mode="historical"
                data={
                  charts.historicalTrend.items
                }
                reportRefreshDate={
                  charts.historicalTrend
                    .reportRefreshDate
                }
                periodStart={
                  charts.historicalTrend
                    .periodStart
                }
                periodEnd={
                  charts.historicalTrend
                    .periodEnd
                }
                unavailableReason={
                  charts.historicalTrend
                    .unavailableReason
                }
              />
            ) : (
              <ChartUnavailable
                title="Historical Active Users"
                reason={
                  charts.historicalTrend
                    .unavailableReason ??
                  "Historical active-user data is unavailable."
                }
              />
            )}
          </div>
        </div>
      </section>

      {/* ===================================
          SECTION 13 - Engagement Analytics
          =================================== */}

      <section className="space-y-4">
        <div>
          <h2
            className="
              text-lg font-semibold
              text-slate-900
            "
          >
            Engagement Analytics
          </h2>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            Understand user participation
            and Copilot prompt activity.
          </p>
        </div>

        <div
          className="
            grid grid-cols-1
            items-stretch gap-5
            @min-[950px]:grid-cols-2
          "
        >

          {/* Graph 3 - User Engagement */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            <CopilotUserEngagementChart
              report={
                charts.engagementReport.report
              }
              unavailableReason={
                charts.engagementReport
                  .unavailableReason
              }
              isLoading={
                isOverviewLoading
              }
            />
          </div>

          {/* Graph 4 - Prompt Volume Trend */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            {isHistoricalLoading ||
            canDisplayPromptTrend ? (
              <CopilotPromptVolumeTrendChart
                data={
                  charts.promptVolumeTrend
                }
                isLoading={
                  isHistoricalLoading
                }
              />
            ) : (
              <ChartUnavailable
                title="Copilot Prompt Volume Trend"
                reason={
                  charts.promptVolumeTrend
                    .unavailableReason ??
                  "Historical prompt activity is unavailable."
                }
              />
            )}
          </div>

          {/* Graph 5 - Engagement Intensity */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            {isHistoricalLoading ||
            canDisplayEngagementIntensity ? (
              <CopilotEngagementIntensityTrendChart
                data={
                  charts.engagementIntensityTrend
                }
                isLoading={
                  isHistoricalLoading
                }
              />
            ) : (
              <ChartUnavailable
                title="Engagement Intensity Trend"
                reason={
                  charts.engagementIntensityTrend
                    .unavailableReason ??
                  "Historical engagement intensity is unavailable."
                }
              />
            )}
          </div>

          {/* Graph 6 - Activity Heatmap */}

          <div
            className="
              flex min-w-0 flex-col
              [&>section]:flex-1
            "
          >
            {isHistoricalLoading ||
            canDisplayPromptTrend ? (
              <CopilotActivityHeatmap
                data={charts.activityHeatmap}
                isLoading={
                  isHistoricalLoading
                }
              />
            ) : (
              <ChartUnavailable
                title="Copilot Activity Heatmap"
                reason={
                  charts.activityHeatmap
                    .unavailableReason ??
                  "Historical activity observations are unavailable."
                }
              />
            )}
          </div>
        </div>
      </section>

      {/* ===================================
          SECTION 14 - Management Insights
          =================================== */}

      {canDisplayData &&
        !isOverviewLoading &&
        insights.length > 0 && (
          <section
            className="
              rounded-xl border
              border-slate-200
              bg-white p-5
              shadow-sm
            "
          >
            <div
              className="
                flex items-center gap-3
              "
            >
              <div
                className="
                  flex h-10 w-10
                  items-center justify-center
                  rounded-lg bg-amber-100
                  text-amber-600
                "
              >
                <Lightbulb size={20} />
              </div>

              <div>
                <h2
                  className="
                    text-base font-semibold
                    text-slate-900
                  "
                >
                  Key Adoption &amp;
                  Engagement Insights
                </h2>

                <p
                  className="
                    mt-1 text-xs
                    text-slate-500
                  "
                >
                  Insights derived from
                  available organization-level
                  analytics.
                </p>
              </div>
            </div>

            <div
              className="
                mt-5 grid grid-cols-1
                gap-3
                @min-[850px]:grid-cols-2
              "
            >
              {insights.map((insight) => {
                const appearance =
                  insightStyles[
                    insight.severity
                  ];

                return (
                  <article
                    key={insight.id}
                    className={`
                      rounded-lg border
                      p-4
                      ${appearance.background}
                      ${appearance.border}
                    `}
                  >
                    <div
                      className="
                        flex items-start
                        gap-3
                      "
                    >
                      <Info
                        size={18}
                        className={`
                          mt-0.5 shrink-0
                          ${appearance.icon}
                        `}
                      />

                      <div className="min-w-0">
                        <h3
                          className="
                            text-sm font-semibold
                            text-slate-800
                          "
                        >
                          {insight.title}
                        </h3>

                        <p
                          className="
                            mt-2 text-xs
                            leading-relaxed
                            text-slate-600
                          "
                        >
                          {insight.description}
                        </p>

                        {insight.recommendation && (
                          <p
                            className="
                              mt-2 text-xs
                              leading-relaxed
                              text-slate-500
                            "
                          >
                            {
                              insight.recommendation
                            }
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

      {/* ===================================
          SECTION 15 - Source Limitations
          =================================== */}

      {canDisplayData &&
        sourceLimitations.length > 0 && (
          <section
            className="
              rounded-xl border
              border-slate-200
              bg-white p-5
              shadow-sm
            "
          >
            <div
              className="
                flex items-center gap-2
              "
            >
              <Info
                size={17}
                className="text-blue-600"
              />

              <h2
                className="
                  text-sm font-semibold
                  text-slate-800
                "
              >
                Data Source &amp;
                Reporting Limitations
              </h2>
            </div>

            <ul
              className="
                mt-3 list-disc
                space-y-2 pl-5
                text-xs leading-relaxed
                text-slate-500
              "
            >
              {sourceLimitations.map(
                (limitation) => (
                  <li key={limitation}>
                    {limitation}
                  </li>
                ),
              )}
            </ul>
          </section>
        )}

      {/* ===================================
          SECTION 16 - Data Integrity Footer
          =================================== */}

      <footer
        className="
          flex items-start gap-2
          px-1 text-[11px]
          leading-relaxed
          text-slate-500
        "
      >
        <ShieldCheck
          size={15}
          className="
            shrink-0 text-emerald-600
          "
        />

        <p>
          Analytics are based on available
          Microsoft Graph reporting data.
          Unavailable or privacy-suppressed
          observations are not replaced
          with estimated values.
        </p>
      </footer>
    </main>
  );
}