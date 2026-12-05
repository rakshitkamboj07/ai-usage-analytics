
import {
  ChartColumn,
  CalendarDays,
  AlertCircle,
  ShieldCheck,
  Users,
  Activity,
  TrendingUp,
  MessageSquare,
  BarChart3,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import UsageTrendChart from
  "../../components/charts/UsageTrendChart";

import CopilotAdoptionTrendChart from
  "../../components/charts/CopilotAdoptionTrendChart";

import CopilotPromptVolumeTrendChart from
  "../../components/charts/CopilotPromptVolumeTrendChart";

import CopilotUserEngagementChart from
  "../../components/charts/CopilotUserEngagementChart";

import {
  useDashboardData,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAccessOptions,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAnalyticsViewModel,
} from "../../features/dashboard/dashboard.mapper";

import {
  mapHistoricalTrendChart,
  mapPromptVolumeTrend,
} from "../../features/dashboard/dashboard.trend.mapper";

import {
  mapCopilotAdoptionTrend,
  mapEngagementChart,
} from "../../features/dashboard/dashboard.charts.mapper";

/* =========================================
   Paid Copilot Page Properties
   ========================================= */

interface CopilotPaidProps {
  readonly access?: DashboardAccessOptions;
}

/* =========================================
   KPI Card Configuration
   ========================================= */

interface CopilotKpiCard {
  readonly id: string;

  readonly title: string;

  readonly value: number | null;

  readonly format:
    | "number"
    | "percentage"
    | "decimal";

  readonly description: string;

  readonly unavailableReason: string | null;

  readonly icon: LucideIcon;

  readonly iconColor: string;

  readonly iconBackground: string;
}

/* =========================================
   Numeric Formatting
   ========================================= */

function isValidCount(
  value: number | null,
): value is number {
  return (
    value !== null &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function formatMetric(
  value: number | null,
  format: CopilotKpiCard["format"],
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  if (format === "percentage") {
    return `${value.toLocaleString("en-US", {
      maximumFractionDigits: 1,
    })}%`;
  }

  if (format === "decimal") {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }

  return value.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
}

/* =========================================
   Reporting Date Formatting
   ========================================= */

function formatDate(
  value: string | null,
): string {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* =========================================
   Map Paid Copilot KPI Cards

   License inventory is point-in-time.
   Usage metrics belong to the supported
   Copilot D90 reporting period.
   ========================================= */

function mapCopilotKpis(
  data: DashboardAnalyticsViewModel,
): readonly CopilotKpiCard[] {

  const inventory =
    data.paidCopilotInventory;

  const activeUsers =
    data.kpis.activeAiUsers.value;

  const reportedUsers =
    data.kpis.reportedCopilotUsers.value;

  const totalPrompts =
    data.kpis.totalCopilotPrompts.value;

  const adoptionRate =
    data.kpis.reportedCopilotAdoption.value;

  const validReportingPeriod =
    data.reporting.dataAvailable &&
    data.reporting.periodCode === "D90" &&
    data.reporting.reportRefreshDate !== null;

  const validActiveUsers =
    validReportingPeriod &&
    isValidCount(activeUsers) &&
    isValidCount(reportedUsers) &&
    activeUsers <= reportedUsers;

  const validPrompts =
    validReportingPeriod &&
    isValidCount(totalPrompts);

  const promptsPerActiveUser =
    validActiveUsers &&
    validPrompts &&
    activeUsers > 0
      ? totalPrompts / activeUsers
      : null;

  const validAdoption =
    validActiveUsers &&
    reportedUsers > 0 &&
    adoptionRate !== null &&
    Number.isFinite(adoptionRate) &&
    adoptionRate >= 0 &&
    adoptionRate <= 100;

  const inventoryDescription =
    inventory !== null
      ? `Inventory as of ${formatDate(
          inventory.snapshotDate,
        )}`
      : "License inventory unavailable";

  return [
    {
      id: "copilot-licenses",

      title: "Copilot Licenses",

      value:
        inventory?.enabledSeats ?? null,

      format: "number",

      description: inventoryDescription,

      unavailableReason:
        inventory === null
          ? "Verified Copilot license inventory is unavailable."
          : null,

      icon: ShieldCheck,

      iconColor: "#2563EB",

      iconBackground: "#DBEAFE",
    },

    {
      id: "assigned-licenses",

      title: "Assigned Licenses",

      value:
        inventory?.consumedSeats ?? null,

      format: "number",

      description: inventoryDescription,

      unavailableReason:
        inventory === null
          ? "Verified license assignments are unavailable."
          : null,

      icon: Users,

      iconColor: "#7C3AED",

      iconBackground: "#EDE9FE",
    },

    {
      id: "active-copilot-users",

      title: "Active Copilot Users",

      value:
        validActiveUsers
          ? activeUsers
          : null,

      format: "number",

      description:
        "Active users in the D90 report",

      unavailableReason:
        validActiveUsers
          ? null
          : "Active-user data is unavailable, inconsistent or privacy-suppressed.",

      icon: Activity,

      iconColor: "#059669",

      iconBackground: "#D1FAE5",
    },

    {
      id: "copilot-adoption",

      title: "Copilot Adoption Rate",

      value:
        validAdoption
          ? adoptionRate
          : null,

      format: "percentage",

      description:
        "Active users / reported users",

      unavailableReason:
        validAdoption
          ? null
          : "An aligned Copilot reporting population is unavailable.",

      icon: TrendingUp,

      iconColor: "#0D9488",

      iconBackground: "#CCFBF1",
    },

    {
      id: "total-prompts",

      title: "Total Prompts",

      value:
        validPrompts
          ? totalPrompts
          : null,

      format: "number",

      description:
        "Reported prompts over 90 days",

      unavailableReason:
        validPrompts
          ? null
          : "Verified Copilot prompt totals are unavailable.",

      icon: MessageSquare,

      iconColor: "#EA580C",

      iconBackground: "#FFEDD5",
    },

    {
      id: "prompts-per-active-user",

      title: "Prompts per Active User",

      value: promptsPerActiveUser,

      format: "decimal",

      description:
        "Reported prompts / active users",

      unavailableReason:
        promptsPerActiveUser === null
          ? "Aligned prompt and active-user counts are unavailable."
          : null,

      icon: BarChart3,

      iconColor: "#0284C7",

      iconBackground: "#E0F2FE",
    },
  ];
}

/* =========================================
   Reusable Copilot KPI Card
   ========================================= */

function CopilotMetricCard({
  metric,
}: {
  readonly metric: CopilotKpiCard;
}) {

  const Icon = metric.icon;

  const unavailable =
    metric.value === null;

  return (
    <article
      className="
        flex min-h-[154px] min-w-0
        flex-col rounded-xl
        border border-slate-200
        bg-white p-4 shadow-sm
        transition-shadow hover:shadow-md
      "
    >

      <div className="
        flex items-start
        justify-between gap-3
      ">

        <h2 className="
          text-xs font-semibold
          leading-relaxed text-slate-600
          sm:text-sm
        ">
          {metric.title}
        </h2>

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg
          "
          style={{
            backgroundColor:
              metric.iconBackground,

            color:
              metric.iconColor,
          }}
        >

          <Icon
            size={20}
            aria-hidden="true"
          />

        </div>

      </div>

      <div className="
        mt-3 text-2xl font-bold
        tracking-tight text-slate-900
        tabular-nums sm:text-3xl
      ">

        {formatMetric(
          metric.value,
          metric.format,
        )}

      </div>

      <p className="
        mt-2 text-[11px]
        leading-relaxed text-slate-500
      ">
        {metric.description}
      </p>

      {unavailable &&
        metric.unavailableReason && (

          <p className="
            mt-2 text-[11px]
            leading-relaxed text-amber-700
          ">
            {metric.unavailableReason}
          </p>

        )}

    </article>
  );
}

/* =========================================
   KPI Loading State
   ========================================= */

function CopilotKpiLoading() {
  return (
    <div
      role="status"
      className="
        grid grid-cols-1 gap-4
        @min-[450px]:grid-cols-2
        @min-[850px]:grid-cols-3
        @min-[1450px]:grid-cols-6
      "
    >

      {Array.from(
        { length: 6 },
        (_, index) => (

          <div
            key={index}
            className="
              min-h-[154px] animate-pulse
              rounded-xl border
              border-slate-200 bg-white p-4
            "
          >

            <div className="
              flex items-center
              justify-between gap-3
            ">

              <div className="
                h-3 w-24 rounded
                bg-slate-200
              "/>

              <div className="
                h-10 w-10 rounded-lg
                bg-slate-100
              "/>

            </div>

            <div className="
              mt-4 h-8 w-20 rounded
              bg-slate-200
            "/>

            <div className="
              mt-3 h-3 w-28 rounded
              bg-slate-100
            "/>

          </div>

        ),
      )}

      <span className="sr-only">
        Loading Copilot usage analytics.
      </span>

    </div>
  );
}

/* =========================================
   Historical Chart Loading State
   ========================================= */

function CopilotTrendLoading() {
  return (
    <section
      role="status"
      className="
        flex h-[300px] min-w-0 flex-col
        rounded-xl border border-slate-200
        bg-white p-4 shadow-sm
      "
    >

      <div className="
        h-4 w-48 animate-pulse
        rounded bg-slate-200
      "/>

      <div className="
        mt-3 h-3 w-64 max-w-full
        animate-pulse rounded bg-slate-100
      "/>

      <div className="
        mt-5 min-h-0 flex-1
        animate-pulse rounded-lg
        bg-slate-100
      "/>

      <span className="sr-only">
        Loading historical Copilot
        active-user observations.
      </span>

    </section>
  );
}

/* =========================================
   Reusable Unavailable Chart State
   ========================================= */

function ChartUnavailable({
  title,
  reason,
}: {
  readonly title: string;

  readonly reason: string;
}) {

  return (
    <div
      role="status"
      className="
        rounded-xl border
        border-slate-200
        bg-white p-5 shadow-sm
      "
    >

      <h3 className="
        text-sm font-semibold
        text-slate-700
      ">
        {title}
      </h3>

      <p className="
        mt-2 text-xs leading-relaxed
        text-slate-500
      ">
        {reason}
      </p>

    </div>
  );
}

/* =========================================
   Microsoft 365 Copilot Paid Analytics
   ========================================= */

export default function CopilotPaid({
  access,
}: CopilotPaidProps) {

  const dashboard =
    useDashboardData(access);

  const data =
    dashboard.status === "success"
      ? dashboard.data
      : null;

  const kpis =
    data !== null
      ? mapCopilotKpis(data)
      : [];

  const reporting =
    data?.reporting ?? null;

  const reportingAvailable =
    reporting !== null &&
    reporting.dataAvailable &&
    reporting.periodCode === "D90" &&
    reporting.periodStart !== null &&
    reporting.periodEnd !== null &&
    reporting.reportRefreshDate !== null;

  /* =======================================
     Shared Historical Reporting State
     ======================================= */

  const trendsStatus =
    dashboard.sections.trends.status;

  const historicalData =
    dashboard.status === "success" &&
    trendsStatus === "success"
      ? data
      : null;

  /* =======================================
     Chart 1 - Historical Active Users
     ======================================= */

  const historicalTrend =
    mapHistoricalTrendChart(
      historicalData,
    );

  const canDisplayHistoricalTrend =
    historicalData !== null &&
    historicalTrend.items.length > 0 &&
    historicalTrend.availableObservations > 0 &&
    historicalTrend.unavailableReason === null;

  /* =======================================
     Chart 2 - Historical Adoption Rate

     Use backend-calculated adoption rates.
     Never calculate historical adoption
     using current license inventory.
     ======================================= */

  const adoptionTrend =
    mapCopilotAdoptionTrend(
      historicalData,
    );

  const canDisplayAdoptionTrend =
    historicalData !== null &&
    adoptionTrend.items.length > 0 &&
    adoptionTrend.unavailableReason === null &&
    adoptionTrend.periodStart !== null &&
    adoptionTrend.periodEnd !== null &&
    adoptionTrend.reportRefreshDate !== null &&
    adoptionTrend.items.some(
      (item) =>
        item.adoptionRate !== null &&
        Number.isFinite(item.adoptionRate) &&
        item.adoptionRate >= 0 &&
        item.adoptionRate <= 100,
    );

  /* =======================================
     Chart 3 - Historical Prompt Volume

     Prompt availability is independent
     of historical active-user availability.

     Preserve genuine zero values.
     Never reconstruct suppressed counts.
     ======================================= */

  const promptVolumeTrend =
    mapPromptVolumeTrend(
      historicalData,
    );

  const canDisplayPromptVolumeTrend =
    historicalData !== null &&
    promptVolumeTrend.items.length > 0 &&
    promptVolumeTrend.unavailableReason === null &&
    promptVolumeTrend.periodStart !== null &&
    promptVolumeTrend.periodEnd !== null &&
    promptVolumeTrend.reportRefreshDate !== null &&
    promptVolumeTrend.items.some(
      (item) =>
        isValidCount(item.prompts),
    );

  /* =======================================
     Chart 4 - Active vs Inactive Users

     Use the validated engagement mapper.

     Engagement comes from the overview
     reporting population, not historical
     observations or current license seats.
     ======================================= */

  const engagementReport =
    mapEngagementChart(data);

  return (
    <section className="
      @container mx-auto w-full min-w-0
      max-w-[1920px] space-y-6 pb-6
    ">

      {/* =================================
          Page Heading
          ================================= */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div className="flex items-start gap-4">

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-blue-100
            text-blue-700
          ">

            <ChartColumn
              size={23}
              aria-hidden="true"
            />

          </div>

          <div>

            <p className="
              mb-1 text-[10px] font-semibold
              uppercase tracking-wider
              text-slate-600
            ">
              INFOCEPTS AI USAGE ANALYTICS
            </p>

            <h1 className="
              text-xl font-bold tracking-tight
              text-slate-900 sm:text-2xl
            ">
              Microsoft 365 Copilot (Paid)
            </h1>

            <p className="
              mt-2 text-xs leading-relaxed
              text-slate-500 sm:text-sm
            ">
              Monitor paid Copilot adoption,
              license allocation and aggregate
              usage analytics.
            </p>

            {reportingAvailable && (

              <p className="
                mt-2 text-xs font-medium
                text-slate-600
              ">

                Report refreshed:{" "}

                {formatDate(
                  reporting.reportRefreshDate,
                )}

              </p>

            )}

          </div>

        </div>

        {reportingAvailable && (

          <div className="
            flex items-center gap-2
            rounded-lg border border-[#D7E0ED]
            bg-white px-4 py-3 text-xs
            font-medium text-slate-700
            shadow-sm
          ">

            <CalendarDays
              size={16}
              className="shrink-0 text-slate-500"
              aria-hidden="true"
            />

            <div>

              <p className="font-semibold">
                Last 90 Days
              </p>

              <p className="
                mt-1 text-[11px]
                text-slate-500
              ">

                {formatDate(
                  reporting.periodStart,
                )}

                {" — "}

                {formatDate(
                  reporting.periodEnd,
                )}

              </p>

            </div>

          </div>

        )}

      </div>

      {/* =================================
          Disabled State
          ================================= */}

      {dashboard.status === "disabled" && (

        <div className="
          rounded-xl border border-slate-200
          bg-white p-6 shadow-sm
        ">

          <h2 className="
            text-sm font-semibold
            text-slate-900
          ">
            Analytics unavailable
          </h2>

          <p className="
            mt-2 text-xs leading-relaxed
            text-slate-500
          ">
            An authorized analytics session
            is required to access Copilot data.
          </p>

        </div>

      )}

      {/* =================================
          Loading State
          ================================= */}

      {dashboard.status === "loading" && (
        <CopilotKpiLoading />
      )}

      {/* =================================
          Error State
          ================================= */}

      {dashboard.status === "error" && (

        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 p-5 text-red-700
          "
        >

          <AlertCircle
            size={20}
            className="shrink-0"
            aria-hidden="true"
          />

          <div>

            <h2 className="
              text-sm font-semibold
            ">
              Unable to load Copilot analytics
            </h2>

            <p className="mt-1 text-xs">
              Verify your authorized analytics
              session and backend connection.
            </p>

          </div>

        </div>

      )}

      {/* =================================
          Live Analytics Content
          ================================= */}

      {data !== null && (

        <>

          {!data.reporting.dataAvailable && (

            <div
              role="status"
              className="
                flex items-start gap-3
                rounded-xl border
                border-amber-200
                bg-amber-50 p-4
                text-amber-800
              "
            >

              <AlertCircle
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />

              <p className="
                text-xs leading-relaxed
              ">
                A verified Copilot report is
                currently unavailable.
                Unavailable metrics are not
                replaced with estimated values.
              </p>

            </div>

          )}

          {/* =================================
              KPI Cards
              ================================= */}

          <div className="
            grid grid-cols-1 gap-4
            @min-[450px]:grid-cols-2
            @min-[850px]:grid-cols-3
            @min-[1450px]:grid-cols-6
          ">

            {kpis.map((metric) => (

              <CopilotMetricCard
                key={metric.id}
                metric={metric}
              />

            ))}

          </div>

          {/* =================================
              Reporting Context
              ================================= */}

          <div className="
            rounded-lg border
            border-blue-100 bg-blue-50
            px-4 py-3
          ">

            <p className="
              text-xs leading-relaxed
              text-blue-800
            ">
              License counts represent the
              latest inventory snapshot.
              Activity and prompt metrics
              represent the Copilot reporting
              period. Adoption is calculated
              using reported users, not current
              assigned license counts.
            </p>

          </div>

          {/* =================================
              Live Copilot Usage Analytics
              ================================= */}

          <div className="space-y-4">

            <div>

              <h2 className="
                text-base font-bold
                text-slate-900 sm:text-lg
              ">
                Copilot Usage Analytics
              </h2>

              <p className="
                mt-1 text-xs
                leading-relaxed text-slate-500
              ">
                Historical activity and
                aggregate adoption insights.
              </p>

            </div>

            {/* =================================
                Historical Loading State
                ================================= */}

            {trendsStatus === "loading" && (

              <>

                <CopilotTrendLoading />

                <CopilotAdoptionTrendChart
                  data={adoptionTrend}
                  isLoading={true}
                />

                <CopilotPromptVolumeTrendChart
                  data={promptVolumeTrend}
                  isLoading={true}
                />

              </>

            )}

            {/* =================================
                Chart 1 - Active Users Trend
                ================================= */}

            {canDisplayHistoricalTrend && (

              <div className="w-full min-w-0">

                <UsageTrendChart
                  mode="historical"

                  data={historicalTrend.items}

                  reportRefreshDate={
                    historicalTrend.reportRefreshDate
                  }

                  periodStart={
                    historicalTrend.periodStart
                  }

                  periodEnd={
                    historicalTrend.periodEnd
                  }

                  unavailableReason={
                    historicalTrend.unavailableReason
                  }
                />

              </div>

            )}

            {/* Chart 1 Unavailable State */}

            {trendsStatus === "success" &&
              !canDisplayHistoricalTrend && (

                <ChartUnavailable
                  title="Active users trend unavailable"

                  reason={
                    historicalTrend.unavailableReason ??
                    "No verified historical active-user observations are available."
                  }
                />

              )}

            {/* =================================
                Chart 2 - Copilot Adoption Trend
                ================================= */}

            {canDisplayAdoptionTrend && (

              <div className="w-full min-w-0">

                <CopilotAdoptionTrendChart
                  data={adoptionTrend}
                  isLoading={false}
                />

              </div>

            )}

            {/* Chart 2 Unavailable State */}

            {trendsStatus === "success" &&
              !canDisplayAdoptionTrend && (

                <ChartUnavailable
                  title="Copilot adoption trend unavailable"

                  reason={
                    adoptionTrend.unavailableReason ??
                    "No verified historical adoption percentages are available."
                  }
                />

              )}

            {/* =================================
                Chart 3 - Copilot Prompt Volume
                ================================= */}

            {canDisplayPromptVolumeTrend && (

              <div className="w-full min-w-0">

                <CopilotPromptVolumeTrendChart
                  data={promptVolumeTrend}
                  isLoading={false}
                />

              </div>

            )}

            {/* Chart 3 Unavailable State */}

            {trendsStatus === "success" &&
              !canDisplayPromptVolumeTrend && (

                <ChartUnavailable
                  title="Copilot prompt volume unavailable"

                  reason={
                    promptVolumeTrend.unavailableReason ??
                    "No verified historical prompt observations are available."
                  }
                />

              )}

            {/* =================================
                Shared Historical Request Error

                Summary KPI cards and engagement
                remain available if the historical
                request fails.
                ================================= */}

            {trendsStatus === "error" && (

              <div
                role="alert"
                className="
                  flex items-start gap-3
                  rounded-xl border
                  border-amber-200
                  bg-amber-50 p-4
                  text-amber-800
                "
              >

                <AlertCircle
                  size={18}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <div>

                  <h3 className="
                    text-sm font-semibold
                  ">
                    Historical usage unavailable
                  </h3>

                  <p className="
                    mt-1 text-xs leading-relaxed
                  ">
                    The historical Copilot request
                    could not be completed.
                    Available summary metrics
                    remain visible.
                  </p>

                </div>

              </div>

            )}

            {/* =================================
                Chart 4 - Copilot User Engagement

                Independent of historical request.
                Uses the validated D90 population.
                ================================= */}

            <div className="w-full min-w-0">

              <CopilotUserEngagementChart
                    report={engagementReport.report}
                    unavailableReason={engagementReport.unavailableReason}
                    isLoading={false}
              />

            </div>

            {/* =================================
                Additional verified charts
                will be integrated here.
                ================================= */}

          </div>

          {/* =================================
              Source Limitations
              ================================= */}

          {data.reporting.sourceLimitations
            .length > 0 && (

            <details className="
              rounded-xl border
              border-slate-200
              bg-white p-4 shadow-sm
            ">

              <summary className="
                cursor-pointer text-xs
                font-semibold text-slate-700
              ">
                Data sources and limitations
              </summary>

              <ul className="
                mt-3 list-disc space-y-2
                pl-5 text-xs leading-relaxed
                text-slate-500
              ">

                {data.reporting.sourceLimitations
                  .map((limitation) => (

                    <li key={limitation}>
                      {limitation}
                    </li>

                  ))}

              </ul>

            </details>

          )}

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - No mock or fabricated analytics.

   - All six KPI cards remain available.

   - Historical request status is independent
     of the summary KPI request.

   - Historical charts reuse the existing
     historical API response.

   - Historical adoption rates are calculated
     by the backend.

   - Prompt availability is independent of
     historical active-user availability.

   - Missing observations remain unavailable.

   - Engagement uses the validated reporting
     population, not current license counts.

   - Existing privacy thresholds remain intact.

   - No additional network requests.

   - No changes to backend privacy controls.

   ========================================= */
