/* =========================================
   AI Usage Pulse
   App & Surface Usage Dashboard
   ========================================= */

import {
  LayoutGrid,
  UsersRound,
  MessagesSquare,
  TrendingUp,
  CalendarDays,
  Info,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  useDashboardOverview,
} from "../../hooks/useAnalytics";

import CopilotApplicationUsageChart from
  "../../components/charts/CopilotApplicationUsageChart";

import CopilotChatPromptMixChart from
  "../../components/charts/CopilotChatPromptMixChart";

import {
  mapAppSurfaceUsage,
  formatCount,
  formatDate,
} from "./appSurfaceUsage.mapper";

import type {
  AppSurfaceUsageProps,
  AnalyticsSectionStatus,
  ApplicationUsageTableProps,
} from "./appSurfaceUsage.types";

/* =========================================
   SECTION 01 - KPI Card Props
   ========================================= */

interface UsageKpiCardProps {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  iconColor: string;
  iconBackground: string;
  isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Reusable KPI Card
   ========================================= */

function UsageKpiCard({
  title,
  value,
  description,
  icon: Icon,
  iconColor,
  iconBackground,
  isLoading = false,
}: UsageKpiCardProps) {
  return (
    <article
      className="
        group relative
        flex min-h-[78px] min-w-0
        items-center gap-2.5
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
        aria-hidden="true"
        className="
          flex h-9 w-9
          shrink-0 items-center
          justify-center rounded-lg
          transition-transform duration-200
          group-hover:scale-105
        "
        style={{
          color: iconColor,
          backgroundColor: iconBackground,
        }}
      >
        <Icon
          size={18}
          strokeWidth={1.8}
        />
      </div>

      {/* KPI Content */}

      <div className="min-w-0 flex-1">

        {/* Dynamic Metric Value */}

        {isLoading ? (

          <div
            role="status"
            aria-label="Loading metric"
            className="
              h-6 w-16
              animate-pulse rounded
              bg-slate-200
            "
          />

        ) : (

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

        )}

        {/* Metric Title */}

        <h3
          className="
            text-xs font-semibold
            leading-4 text-slate-800
          "
        >
          {title}
        </h3>

        {/* Supporting Description */}

        <p
          className="
            mt-0.5 text-[11px]
            leading-[14px] text-slate-500
          "
        >
          {description}
        </p>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 03 - Application Breakdown Table
   ========================================= */

function ApplicationUsageTable({
  data,
  status,
}: ApplicationUsageTableProps) {

  const availableCount = data.filter(
    (item) =>
      item.observedActiveUsers !== null,
  ).length;

  const unavailableCount = data.filter(
    (item) =>
      item.observedActiveUsers === null,
  ).length;

  return (
    <section
      className="
        min-w-0 rounded-xl
        border border-slate-200
        bg-white p-4 shadow-sm
      "
      aria-label="Application Usage Breakdown"
    >

      {/* Table Header */}

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-3
        "
      >
        <div className="flex items-start gap-3">

          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl bg-blue-50
              text-blue-600
            "
          >
            <LayoutGrid size={20} />
          </div>

          <div>
            <h2
              className="
                text-base font-semibold
                text-slate-900
              "
            >
              Application Usage Breakdown
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Observed Copilot users across applications
              and chat surfaces.
            </p>
          </div>

        </div>

        {status === "success" && (
          <div className="flex flex-wrap gap-2">

            <span
              className="
                rounded-md bg-emerald-50
                px-2.5 py-1 text-xs
                font-medium text-emerald-700
              "
            >
              {availableCount} Available
            </span>

            <span
              className="
                rounded-md bg-slate-100
                px-2.5 py-1 text-xs
                font-medium text-slate-600
              "
            >
              {unavailableCount} Unavailable
            </span>

          </div>
        )}

      </div>

      {/* Loading State */}

      {status === "loading" && (
        <div
          className="
            flex min-h-[160px]
            items-center justify-center
            gap-2 text-sm text-slate-500
          "
        >
          <Loader2
            size={18}
            className="animate-spin"
          />

          Loading application analytics...
        </div>
      )}

      {/* Disabled State */}

      {status === "disabled" && (
        <div
          className="
            flex min-h-[160px]
            items-center justify-center
            text-sm text-slate-500
          "
        >
          Authorized analytics access is required.
        </div>
      )}

      {/* Error State */}

      {status === "error" && (
        <div
          className="
            flex min-h-[160px]
            items-center justify-center
            text-sm text-slate-500
          "
        >
          Unable to retrieve application analytics.
        </div>
      )}

      {/* Application Table */}

      {status === "success" && (
        <div
          className="
            overflow-x-auto rounded-lg
            border border-slate-200
          "
        >
          <table
            className="
              w-full min-w-[600px]
              border-collapse text-left
            "
          >
            <thead className="bg-slate-50">
              <tr>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-xs
                    font-semibold text-slate-600
                  "
                >
                  Application / Surface
                </th>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-xs
                    font-semibold text-slate-600
                  "
                >
                  Category
                </th>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-right text-xs
                    font-semibold text-slate-600
                  "
                >
                  Observed Active Users
                </th>

                <th
                  scope="col"
                  className="
                    px-4 py-3 text-xs
                    font-semibold text-slate-600
                  "
                >
                  Data Availability
                </th>

              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {data.map((item) => (
                <tr
                  key={item.applicationId}
                  className="
                    transition-colors
                    hover:bg-slate-50
                  "
                >

                  {/* Application Name */}

                  <td className="px-4 py-3">

                    <div className="flex items-center gap-3">

                      <div
                        className="
                          flex h-8 w-8 shrink-0
                          items-center justify-center
                          rounded-lg text-xs
                          font-bold text-white
                        "
                        style={{
                          backgroundColor: item.color,
                        }}
                      >
                        {item.shortName
                          .slice(0, 1)
                          .toUpperCase()}
                      </div>

                      <span
                        className="
                          text-sm font-medium
                          text-slate-700
                        "
                      >
                        {item.applicationName}
                      </span>

                    </div>

                  </td>

                  {/* Application Category */}

                  <td
                    className="
                      px-4 py-3 text-xs
                      text-slate-500
                    "
                  >
                    {item.category === "application"
                      ? "Microsoft 365 App"
                      : "Chat Surface"}
                  </td>

                  {/* Observed Active Users */}

                  <td
                    className="
                      px-4 py-3 text-right
                      text-sm font-semibold
                      tabular-nums text-slate-800
                    "
                  >
                    {formatCount(
                      item.observedActiveUsers,
                    )}
                  </td>

                  {/* Availability */}

                  <td className="px-4 py-3">

                    <span
                      className={`
                        inline-flex items-center
                        gap-1.5 rounded-md
                        px-2.5 py-1 text-[11px]
                        font-medium
                        ${
                          item.status === "available"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }
                      `}
                    >
                      <span
                        className={`
                          h-1.5 w-1.5 rounded-full
                          ${
                            item.status === "available"
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }
                        `}
                      />

                      {item.status === "available"
                        ? "Available"
                        : "Unavailable"}

                    </span>

                  </td>

                </tr>
              ))}

            </tbody>
          </table>
        </div>
      )}

      {/* Table Footer */}

      <div
        className="
          mt-3 flex items-start gap-2
          rounded-lg bg-slate-50
          px-3 py-2
        "
      >
        <Info
          size={15}
          className="
            mt-0.5 shrink-0
            text-slate-400
          "
        />

        <p
          className="
            text-[11px] leading-relaxed
            text-slate-500
          "
        >
          Application counts represent observed
          activity. A user may appear in multiple
          applications. Unavailable or privacy-suppressed
          values are displayed as N/A, not zero.
        </p>
      </div>

    </section>
  );
}

/* =========================================
   SECTION 04 - Main Dashboard Page
   ========================================= */

export default function AppSurfaceUsage({
  enabled = false,
  cacheScope = "disabled",
}: AppSurfaceUsageProps) {

  /* =======================================
     SECTION 05 - Backend API Integration
     ======================================= */

  const accessEnabled =
    enabled === true &&
    cacheScope.trim().length > 0 &&
    cacheScope !== "disabled";

  const overviewQuery = useDashboardOverview({
    enabled: accessEnabled,
    cacheScope: accessEnabled
      ? cacheScope
      : "disabled",
  });

  /* =======================================
     SECTION 06 - Analytics Status
     ======================================= */

  const status: AnalyticsSectionStatus =
    !accessEnabled
      ? "disabled"
      : overviewQuery.isError
        ? "error"
        : overviewQuery.isSuccess
          ? "success"
          : "loading";

  /* =======================================
     SECTION 07 - Authorized Backend Data

     Do not display cached data when access
     is disabled or the request has failed.
     ======================================= */

  const overview =
    accessEnabled &&
    status === "success" &&
    overviewQuery.data
      ? overviewQuery.data.data
      : null;

  /* =======================================
     SECTION 08 - Application Privacy Guard

     Match the existing application chart's
     minimum group size of 10 users.

     Apply consistently before creating
     KPI, graph and table view models.
     ======================================= */

  const minimumGroupSize = 10;

  const safeOverview =
    overview !== null
      ? {
          ...overview,

          observed_app_active_users:
            Object.fromEntries(
              Object.entries(
                overview.observed_app_active_users ?? {},
              ).map(([applicationId, count]) => [
                applicationId,

                typeof count === "number" &&
                Number.isSafeInteger(count) &&
                count >= minimumGroupSize
                  ? count
                  : null,
              ]),
            ),
        }
      : null;

  /* =======================================
     SECTION 09 - Dynamic Data Mapper
     ======================================= */

  const viewModel =
    mapAppSurfaceUsage(safeOverview);

  const {
    summary,
    applicationAnalytics,
    chatPromptAnalytics,
    reportingPeriod,
    sourceLimitations,
  } = viewModel;

  const isLoading = status === "loading";

  /* =======================================
     SECTION 10 - Application Chart State
     ======================================= */

  const unavailableReason =
    status === "disabled"
      ? "Authorized analytics access is required."
      : status === "error"
        ? "Unable to retrieve application analytics."
        : status === "success" &&
            !summary.dataAvailable
          ? "No application analytics are available."
          : null;

  /* =======================================
     SECTION 11 - KPI Card Data
     ======================================= */

  const applicationCoverage =
    summary.applicationsWithData !== null
      ? `${summary.applicationsWithData} / ${summary.totalSupportedApplications}`
      : "N/A";

  const topApplication =
    summary.topObservedApplication;

  const kpiCards: UsageKpiCardProps[] = [
    {
      title: "Active Copilot Users",

      value: formatCount(
        summary.activeUsers,
      ),

      description:
        "Active users during the reporting period",

      icon: UsersRound,

      iconColor: "#2563EB",

      iconBackground: "#EFF6FF",
    },
    {
      title: "Apps & Surfaces with Data",

      value: applicationCoverage,

      description:
        "Categories with available observed counts",

      icon: LayoutGrid,

      iconColor: "#0D9488",

      iconBackground: "#F0FDFA",
    },
    {
      title: "Total Copilot Prompts",

      value: formatCount(
        summary.totalPrompts,
      ),

      description:
        "Recorded prompts across Copilot applications",

      icon: MessagesSquare,

      iconColor: "#7C3AED",

      iconBackground: "#F5F3FF",
    },
    {
      title: "Top Observed Application",

      value:
        topApplication?.shortName ?? "N/A",

      description:
        topApplication !== null
          ? `${formatCount(topApplication.activeUsers)} observed users`
          : "Application usage unavailable",

      icon: TrendingUp,

      iconColor: "#EA580C",

      iconBackground: "#FFF7ED",
    },
  ];

  /* =======================================
     SECTION 12 - Main Page Layout
     ======================================= */

  return (
    <main
      className="
        min-w-0 space-y-4
        p-4 sm:p-5
      "
    >

      {/* =================================
          PAGE HEADER
          ================================= */}

      <div
        className="
          flex flex-wrap items-start
          justify-between gap-4
        "
      >

        <div className="flex items-start gap-3">

          <div
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-blue-100
              text-blue-600
            "
          >
            <LayoutGrid
              size={25}
              strokeWidth={1.8}
            />
          </div>

          <div>

            <p
              className="
                text-[10px] font-semibold
                uppercase tracking-[0.15em]
                text-blue-600
              "
            >
              INFOCEPTS AI USAGE ANALYTICS
            </p>

            <h1
              className="
                mt-1 text-2xl font-bold
                tracking-tight text-slate-900
              "
            >
              App & Surface Usage
            </h1>

            <p
              className="
                mt-1 text-sm
                text-slate-500
              "
            >
              Microsoft 365 Copilot application
              and surface analytics
            </p>

          </div>

        </div>

        {/* Reporting Period */}

        <div
          className="
            flex items-center gap-2
            rounded-lg border border-slate-200
            bg-white px-3 py-2
            text-xs font-medium
            text-slate-600 shadow-sm
          "
        >
          <CalendarDays
            size={16}
            className="text-slate-400"
          />

          {reportingPeriod.periodCode === "D90"
            ? "Last 90 days"
            : reportingPeriod.periodCode ?? "Period unavailable"}

        </div>

      </div>

      {/* =================================
          BACKEND DATA STATUS
          ================================= */}

      {status === "success" &&
        summary.dataAvailable && (
          <div
            className="
              flex flex-wrap items-center
              justify-between gap-2
              rounded-lg border
              border-emerald-200
              bg-emerald-50 px-3 py-2
            "
          >

            <div
              className="
                flex items-center gap-2
                text-xs font-medium
                text-emerald-700
              "
            >
              <CheckCircle2 size={16} />

              Analytics retrieved from backend
            </div>

            <div
              className="
                flex flex-wrap gap-x-4 gap-y-1
                text-[11px] text-emerald-700
              "
            >
              <span>
                {formatDate(
                  reportingPeriod.periodStart,
                )}
                {" – "}
                {formatDate(
                  reportingPeriod.periodEnd,
                )}
              </span>

              <span>
                Refreshed:{" "}
                {formatDate(
                  reportingPeriod.reportRefreshDate,
                )}
              </span>
            </div>

          </div>
        )}

      {status === "loading" && (
        <div
          className="
            flex items-center gap-2
            rounded-lg border border-blue-200
            bg-blue-50 px-3 py-2
            text-xs text-blue-700
          "
        >
          <Loader2
            size={16}
            className="animate-spin"
          />

          Retrieving application analytics...
        </div>
      )}

      {status === "error" && (
        <div
          className="
            flex items-center gap-2
            rounded-lg border border-red-200
            bg-red-50 px-3 py-2
            text-xs text-red-700
          "
          role="alert"
        >
          <AlertCircle size={16} />

          Unable to retrieve backend analytics.
          Verify your connection and session.
        </div>
      )}

      {status === "disabled" && (
        <div
          className="
            flex items-center gap-2
            rounded-lg border border-slate-200
            bg-white px-3 py-2
            text-xs text-slate-600
          "
        >
          <Info size={16} />

          An authorized analytics session is required.
        </div>
      )}

      {status === "success" &&
        !summary.dataAvailable && (
          <div
            className="
              flex items-center gap-2
              rounded-lg border border-amber-200
              bg-amber-50 px-3 py-2
              text-xs text-amber-700
            "
          >
            <Info size={16} />

            No analytics are available for the
            current reporting period.
          </div>
        )}

      {/* =================================
          FOUR DYNAMIC KPI CARDS
          ================================= */}

      <div
        className="
          grid grid-cols-1 gap-3
          sm:grid-cols-2 xl:grid-cols-4
        "
      >
        {kpiCards.map((card) => (
          <UsageKpiCard
            key={card.title}
            {...card}
            isLoading={isLoading}
          />
        ))}
      </div>

      {/* =================================
          TWO CHARTS - SAME ROW
          ================================= */}

      <div
        className="
          grid grid-cols-1
          items-stretch gap-4
          lg:grid-cols-2
          [&>section]:h-full
        "
      >

        {/* Existing Application Chart */}

        <CopilotApplicationUsageChart
          data={
            applicationAnalytics.chartData
          }
          isIllustrative={false}
          reportRefreshDate={
            reportingPeriod.reportRefreshDate
          }
          isLoading={isLoading}
          unavailableReason={
            unavailableReason
          }
        />

        {/* New Chat Prompt Mix Chart */}

        <CopilotChatPromptMixChart
          data={chatPromptAnalytics}
          status={status}
          periodStart={
            reportingPeriod.periodStart
          }
          periodEnd={
            reportingPeriod.periodEnd
          }
          reportRefreshDate={
            reportingPeriod.reportRefreshDate
          }
        />

      </div>

      {/* =================================
          APPLICATION BREAKDOWN TABLE
          ================================= */}

      <ApplicationUsageTable
        data={
          applicationAnalytics.breakdown
        }
        status={status}
      />

      {/* =================================
          DATA SOURCE LIMITATIONS
          ================================= */}

      {status === "success" &&
        sourceLimitations.length > 0 && (
          <details
            className="
              rounded-xl border
              border-slate-200
              bg-white p-4 shadow-sm
            "
          >
            <summary
              className="
                cursor-pointer text-sm
                font-semibold text-slate-700
              "
            >
              Data sources and limitations
            </summary>

            <div
              className="
                mt-3 border-t
                border-slate-100 pt-3
              "
            >
              <ul
                className="
                  list-disc space-y-2
                  pl-5 text-xs
                  leading-relaxed
                  text-slate-500
                "
              >
                {sourceLimitations.map(
                  (limitation, index) => (
                    <li key={index}>
                      {limitation}
                    </li>
                  ),
                )}
              </ul>
            </div>

          </details>
        )}

    </main>
  );
}