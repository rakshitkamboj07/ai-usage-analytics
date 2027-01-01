import { useNavigate } from "react-router-dom";
import { APP_ROUTES } from "../../config/navigation";
import { useAdminReportExportEnabled } from "../../pages/admin/AdminIntegration";

import {
  LayoutGrid,
  CalendarDays,
  ChevronDown,
  Download,
  UsersRound,
  Award,
  MessagesSquare,
  TrendingUp,
  Ticket,
  Users,
  PieChart,
} from "lucide-react";

import type { ReactNode } from "react";

import StatCard from "../../components/ui/StatCard";

import LicenseUtilization from "../../components/charts/LicenseUtilization";
import LicenseAvailabilityChart from "../../components/charts/LicenseAvailabilityChart";
import DepartmentLicenseChart from "../../components/charts/DepartmentLicenseChart";
import DepartmentAssignmentRateChart from "../../components/charts/DepartmentAssignmentRateChart";
import DepartmentAdoptionChart from "../../components/charts/DepartmentAdoptionChart";
import EngagementChart from "../../components/charts/EngagementChart";
import CopilotEngagementOverviewChart from "../../components/charts/CopilotEngagementOverviewChart";
import UsageMixChart from "../../components/charts/UsageMixChart";
import UsageTrendChart from "../../components/charts/UsageTrendChart";
import ProductLicenseComparisonChart from "../../components/charts/ProductLicenseComparisonChart";
import CopilotApplicationUsageChart from "../../components/charts/CopilotApplicationUsageChart";
import CopilotAdoptionTrendChart from "../../components/charts/CopilotAdoptionTrendChart";
import CopilotEngagementIntensityTrendChart from "../../components/charts/CopilotEngagementIntensityTrendChart";
import CopilotPromptVolumeTrendChart from "../../components/charts/CopilotPromptVolumeTrendChart";

import { useDashboardData } from "./useDashboardData";

import {
  mapLicenseInventoryChart,
  mapPositiveDepartmentLicenseChart,
  mapDepartmentLicenseDetailChart,
  mapDepartmentAssignmentRate,
  mapCopilotEngagementOverview,
  mapEngagementChart,
  mapPromptMixChart,
  mapProductLicenseComparison,
  mapApplicationUsageChart,
  mapCopilotAdoptionTrend,
} from "./dashboard.charts.mapper";

import {
  mapHistoricalTrendChart,
  mapEngagementIntensityTrend,
  mapPromptVolumeTrend,
} from "./dashboard.trend.mapper";

import {
  mapDepartmentUsageChart,
} from "./dashboard.department.mapper";

import type {
  DashboardAccessOptions,
  DashboardSectionStatus,
} from "./useDashboardData";

import type {
  DashboardAnalyticsViewModel,
  DashboardMetric,
  DashboardSeatAllocation,
} from "./dashboard.mapper";

/* =========================================
   AI Usage Pulse - Overview Dashboard

   Display only available analytics.

   No mock data.
   No fabricated percentages.
   No employee-level analytics.
   ========================================= */

interface DashboardProps {
  readonly access?: DashboardAccessOptions;
}

interface VisibleChart {
  readonly id: string;
  readonly content: ReactNode;
}

/* =========================================
   SECTION 01 - Metric Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const percentageFormatter =
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
  });

function formatCount(
  metric?: DashboardMetric<number>,
): string {
  if (metric?.value == null) {
    return " - ";
  }

  return numberFormatter.format(metric.value);
}

function formatPercentage(
  metric?: DashboardMetric<number>,
): string {
  if (metric?.value == null) {
    return " - ";
  }

  return `${percentageFormatter.format(
    metric.value,
  )}%`;
}

function formatSeatAllocation(
  metric?: DashboardMetric<DashboardSeatAllocation>,
): string {
  if (metric?.value == null) {
    return " - ";
  }

  const { assigned, enabled } = metric.value;

  return (
    `${numberFormatter.format(assigned)} / ` +
    numberFormatter.format(enabled)
  );
}

function metricDescription<T>(
  metric: DashboardMetric<T> | undefined,
  availableDescription: string,
  unavailableDescription: string,
): string {
  return metric?.value == null
    ? unavailableDescription
    : availableDescription;
}

/* =========================================
   SECTION 02 - Reporting Information
   ========================================= */

function getReportingLabel(
  data: DashboardAnalyticsViewModel | null,
): string {
  if (data === null) {
    return "90-day reporting period";
  }

  const {
    periodStart,
    periodEnd,
    reportRefreshDate,
  } = data.reporting;

  if (periodStart && periodEnd) {
    return `${periodStart} to ${periodEnd}`;
  }

  if (reportRefreshDate) {
    return `Report refreshed ${reportRefreshDate}`;
  }

  return "Reporting dates unavailable";
}

/* =========================================
   SECTION 03 - Dashboard Status
   ========================================= */

function getDashboardStatusMessage(
  status: DashboardSectionStatus,
  data: DashboardAnalyticsViewModel | null,
): string {
  switch (status) {
    case "disabled":
      return (
        "Live analytics are unavailable until " +
        "authorized employee access is configured."
      );

    case "loading":
      return "Loading dashboard analytics.";

    case "error":
      return (
        "Dashboard analytics could not be retrieved. " +
        "Please contact the application administrator " +
        "if the problem persists."
      );

    case "success":
      return data?.reporting.dataAvailable
        ? "Analytics retrieved from the backend."
        : "No approved analytics data is currently available.";

    default:
      return "Dashboard analytics unavailable.";
  }
}

/* =========================================
   SECTION 04 - Section Status
   ========================================= */

function resolveSectionStatus(
  dashboardStatus: DashboardSectionStatus,
  sectionStatus: DashboardSectionStatus,
): DashboardSectionStatus {
  return dashboardStatus === "success"
    ? sectionStatus
    : dashboardStatus;
}

/* =========================================
   SECTION 05 - Chart Availability Helpers

   These helpers inspect mapped report
   availability without inventing metrics.

   Existing chart mappers remain responsible
   for validating the analytics data.
   ========================================= */

function isAvailableReport(
  report: unknown,
): boolean {
  if (
    report === null ||
    report === undefined ||
    typeof report !== "object"
  ) {
    return false;
  }

  const value =
    report as Record<string, unknown>;

  if (
    value.dataAvailable === false ||
    value.data_available === false ||
    value.isAvailable === false ||
    value.available === false
  ) {
    return false;
  }

  if (
    typeof value.unavailableReason === "string" &&
    value.unavailableReason.trim().length > 0
  ) {
    return false;
  }

  if (
    typeof value.unavailable_reason === "string" &&
    value.unavailable_reason.trim().length > 0
  ) {
    return false;
  }

  return true;
}

function hasChartItems(
  items: readonly unknown[],
  unavailableReason: string | null,
): boolean {
  return (
    items.length > 0 &&
    unavailableReason === null
  );
}

/* =========================================
   SECTION 06 - Main Dashboard
   ========================================= */

export default function Dashboard({
  access,
}: DashboardProps) {
  const navigate = useNavigate();
  const canExport = useAdminReportExportEnabled();
  const dashboard = useDashboardData(access);

  const data = dashboard.data;

  const kpis = data?.kpis;

  const reportingLabel =
    getReportingLabel(data);

  const statusMessage =
    getDashboardStatusMessage(
      dashboard.status,
      data,
    );

  const successfulData =
    dashboard.status === "success"
      ? data
      : null;

  /* =======================================
     Product License Comparison
     ======================================= */

  const productLicenseComparison =
    mapProductLicenseComparison(
      successfulData,
    );

  /* =======================================
     Organization License Inventory
     ======================================= */

  const licenseInventoryChart =
    mapLicenseInventoryChart(
      successfulData,
    );

  /* =======================================
     Department License Analytics
     ======================================= */

  const departmentLicenseStatus =
    resolveSectionStatus(
      dashboard.status,
      dashboard.sections.departmentLicenses.status,
    );

  const protectedDepartmentLicenseChart =
    mapPositiveDepartmentLicenseChart(
      departmentLicenseStatus === "success"
        ? successfulData
        : null,
    );

  const departmentLicenseDetailStatus =
    resolveSectionStatus(
      dashboard.status,
      dashboard.sections.departmentLicenseDetail.status,
    );

  const detailedDepartmentLicenseChart =
    mapDepartmentLicenseDetailChart(
      successfulData,

      departmentLicenseDetailStatus === "success"
        ? dashboard.departmentLicenseDetail
        : null,
    );

  const useDetailedDepartmentInventory =
    dashboard.status === "success" &&
    access?.isAdmin === true &&
    access?.canViewDepartmentLicenseDetail === true &&
    departmentLicenseDetailStatus === "success" &&
    dashboard.departmentLicenseDetail !== null &&
    hasChartItems(
      detailedDepartmentLicenseChart.items,
      detailedDepartmentLicenseChart.unavailableReason,
    );

  const departmentLicenseChart =
    useDetailedDepartmentInventory
      ? detailedDepartmentLicenseChart
      : protectedDepartmentLicenseChart;

  const departmentAssignmentRate =
    mapDepartmentAssignmentRate(
      departmentLicenseStatus === "success"
        ? successfulData
        : null,
    );

  /* =======================================
     Copilot Usage by Department
     ======================================= */

  const departmentUsageStatus =
    resolveSectionStatus(
      dashboard.status,
      dashboard.sections.departments.status,
    );

  const departmentUsageChart =
    mapDepartmentUsageChart(
      departmentUsageStatus === "success"
        ? successfulData
        : null,
    );

  /* =======================================
     Copilot Engagement
     ======================================= */

  const copilotEngagementOverview =
    mapCopilotEngagementOverview(
      successfulData,
    );

  const engagementChart =
    mapEngagementChart(
      successfulData,
    );

  /* =======================================
     Copilot Chat Prompt Mix
     ======================================= */

  const promptMixChart =
    mapPromptMixChart(
      successfulData,
    );

  /* =======================================
     Copilot Application Usage
     ======================================= */

  const applicationUsageChart =
    mapApplicationUsageChart(
      successfulData,
    );

  /* =======================================
     Historical Copilot Trends
     ======================================= */

  const historicalTrendStatus =
    resolveSectionStatus(
      dashboard.status,
      dashboard.sections.trends.status,
    );

  const historicalTrendChart =
    mapHistoricalTrendChart(
      historicalTrendStatus === "success"
        ? successfulData
        : null,
    );

  const engagementIntensityTrend =
    mapEngagementIntensityTrend(
      historicalTrendStatus === "success"
        ? successfulData
        : null,
    );

  const promptVolumeTrend =
    mapPromptVolumeTrend(
      historicalTrendStatus === "success"
        ? successfulData
        : null,
    );

  const copilotAdoptionTrend =
    mapCopilotAdoptionTrend(
      historicalTrendStatus === "success"
        ? successfulData
        : null,
    );

  /* =======================================
     SECTION 07 - Chart Visibility

     Only available charts are added to
     the responsive dashboard grid.

     Genuine zero values remain valid.
     ======================================= */

  const visibleCharts: VisibleChart[] = [];

  if (dashboard.status === "success") {
    /* Historical Copilot Usage Trend */

    if (
      historicalTrendStatus === "success" &&
      hasChartItems(
        historicalTrendChart.items,
        historicalTrendChart.unavailableReason,
      )
    ) {
      visibleCharts.push({
        id: "historical-usage-trend",

        content: (
          <UsageTrendChart
            mode="historical"
            data={historicalTrendChart.items}
            reportRefreshDate={
              historicalTrendChart.reportRefreshDate
            }
            periodStart={
              historicalTrendChart.periodStart
            }
            periodEnd={
              historicalTrendChart.periodEnd
            }
            unavailableReason={null}
          />
        ),
      });
    }

    /* Copilot Chat Prompt Mix */

    if (
      promptMixChart.unavailableReason === null &&
      isAvailableReport(promptMixChart.report)
    ) {
      visibleCharts.push({
        id: "copilot-prompt-mix",

        content: (
          <UsageMixChart
            reportMode={true}
            report={promptMixChart.report}
            isLoading={false}
            unavailableReason={undefined}
          />
        ),
      });
    }

    /* Copilot Engagement Segments */

    if (
      engagementChart.unavailableReason === null &&
      isAvailableReport(engagementChart.report)
    ) {
      visibleCharts.push({
        id: "copilot-engagement",

        content: (
          <EngagementChart
            reportMode={true}
            report={engagementChart.report}
            isLoading={false}
            unavailableReason={undefined}
          />
        ),
      });
    }

    /* License Utilization */

    if (
      hasChartItems(
        licenseInventoryChart.items,
        licenseInventoryChart.unavailableReason,
      )
    ) {
      visibleCharts.push({
        id: "license-utilization",

        content: (
          <LicenseUtilization
            data={licenseInventoryChart.items}
            snapshotDate={
              licenseInventoryChart.snapshotDate
            }
            inventoryMode={true}
            isLoading={false}
            unavailableReason={undefined}
          />
        ),
      });
    }

    /* Product License Comparison */

    if (
      isAvailableReport(
        productLicenseComparison,
      )
    ) {
      visibleCharts.push({
        id: "product-license-comparison",

        content: (
          <ProductLicenseComparisonChart
            report={productLicenseComparison}
            isLoading={false}
          />
        ),
      });
    }

    /* Department Assignment Rate */

    if (
      departmentLicenseStatus === "success" &&
      isAvailableReport(
        departmentAssignmentRate,
      )
    ) {
      visibleCharts.push({
        id: "department-assignment-rate",

        content: (
          <DepartmentAssignmentRateChart
            report={departmentAssignmentRate}
            isLoading={false}
          />
        ),
      });
    }

    /* Department License Inventory */

    if (
      (
        useDetailedDepartmentInventory ||
        departmentLicenseStatus === "success"
      ) &&
      hasChartItems(
        departmentLicenseChart.items,
        departmentLicenseChart.unavailableReason,
      )
    ) {
      visibleCharts.push({
        id: "department-license-inventory",

        content: (
          <DepartmentLicenseChart
            inventoryMode={true}
            detailedInventory={
              useDetailedDepartmentInventory
            }
            data={departmentLicenseChart.items}
            snapshotDate={
              departmentLicenseChart.snapshotDate
            }
            isLoading={false}
            unavailableReason={undefined}
          />
        ),
      });
    }

    /* License Availability */

    if (
      isAvailableReport(
        productLicenseComparison,
      )
    ) {
      visibleCharts.push({
        id: "license-availability",

        content: (
          <LicenseAvailabilityChart
            report={productLicenseComparison}
            isLoading={false}
          />
        ),
      });
    }

    /* Copilot Application Usage */

    if (
      hasChartItems(
        applicationUsageChart.items,
        applicationUsageChart.unavailableReason,
      )
    ) {
      visibleCharts.push({
        id: "copilot-application-usage",

        content: (
          <CopilotApplicationUsageChart
            data={applicationUsageChart.items}
            reportRefreshDate={
              applicationUsageChart.reportRefreshDate
            }
            unavailableReason={null}
            isLoading={false}
            isIllustrative={false}
          />
        ),
      });
    }

    /* Copilot Engagement Overview */

    if (
      isAvailableReport(
        copilotEngagementOverview,
      )
    ) {
      visibleCharts.push({
        id: "copilot-engagement-overview",

        content: (
          <CopilotEngagementOverviewChart
            report={copilotEngagementOverview}
          />
        ),
      });
    }

    /* Copilot Adoption Trend */

    if (
      historicalTrendStatus === "success" &&
      isAvailableReport(
        copilotAdoptionTrend,
      )
    ) {
      visibleCharts.push({
        id: "copilot-adoption-trend",

        content: (
          <CopilotAdoptionTrendChart
            data={copilotAdoptionTrend}
            isLoading={false}
          />
        ),
      });
    }

    /* Copilot Engagement Intensity Trend */

    if (
      historicalTrendStatus === "success" &&
      hasChartItems(
        engagementIntensityTrend.items,
        engagementIntensityTrend.unavailableReason,
      ) &&
      engagementIntensityTrend.availableObservations > 0
    ) {
      visibleCharts.push({
        id: "copilot-engagement-intensity-trend",

        content: (
          <CopilotEngagementIntensityTrendChart
            data={engagementIntensityTrend}
            isLoading={false}
          />
        ),
      });
    }

    /* Copilot Prompt Volume Trend */

    if (
      historicalTrendStatus === "success" &&
      hasChartItems(
        promptVolumeTrend.items,
        promptVolumeTrend.unavailableReason,
      ) &&
      promptVolumeTrend.availableObservations > 0
    ) {
      visibleCharts.push({
        id: "copilot-prompt-volume-trend",

        content: (
          <CopilotPromptVolumeTrendChart
            data={promptVolumeTrend}
            isLoading={false}
          />
        ),
      });
    }

    /* Copilot Usage by Department */

    if (
      departmentUsageStatus === "success" &&
      hasChartItems(
        departmentUsageChart.items,
        departmentUsageChart.unavailableReason,
      )
    ) {
      visibleCharts.push({
        id: "copilot-usage-by-department",

        content: (
          <div className="min-w-0">
            <DepartmentAdoptionChart
              data={departmentUsageChart.items}
              isIllustrative={false}
            />

            <div
              className="
                mt-2 space-y-1 px-2
                text-[11px] text-slate-500
              "
            >
              <p>
                Reporting period:{" "}
                {departmentUsageChart.periodStart}
                {" to "}
                {departmentUsageChart.periodEnd}
              </p>

              <p>
                Usage represents active Copilot
                users as a percentage of reported
                users, not the complete
                departmental workforce.
              </p>

              {departmentUsageChart.hasUnavailableDepartments && (
                <p role="status">
                  Some department usage metrics
                  are unavailable or privacy-suppressed
                  and have been omitted.
                </p>
              )}
            </div>
          </div>
        ),
      });
    }
  }

  /* =======================================
     SECTION 08 - Secondary Request Status
     ======================================= */

  const failedSections = [
    {
      name: "Historical analytics",
      state: dashboard.sections.trends,
    },
    {
      name: "Department usage",
      state: dashboard.sections.departments,
    },
    {
      name: "Department license analytics",
      state: dashboard.sections.departmentLicenses,
    },
    {
      name: "Detailed department license analytics",
      state: dashboard.sections.departmentLicenseDetail,
    },
  ].filter(
    (section) =>
      section.state.status === "error",
  );

  /* =======================================
     SECTION 09 - Dashboard Rendering
     ======================================= */

  return (
    <div
      className="
        @container mx-auto w-full min-w-0
        max-w-[1920px] space-y-6 pb-6
      "
      aria-busy={
        dashboard.status === "loading" ||
        dashboard.isFetching
      }
    >
      {/* Dashboard Heading */}

      <section
        className="
          flex flex-col gap-4
          @min-[850px]:flex-row
          @min-[850px]:items-center
          @min-[850px]:justify-between
        "
      >
        <div
          className="
            flex min-w-0 items-center gap-3
          "
        >
          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-lg bg-[#DCEFEB]
              text-[#087F75]
            "
          >
            <LayoutGrid
              size={23}
              strokeWidth={2.2}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h1
              className="
                text-2xl font-bold
                leading-tight tracking-tight
                text-[#0F172A]
                sm:text-[28px]
              "
            >
              AI Usage Pulse
            </h1>

            <p
              className="
                mt-1 text-[13px]
                leading-relaxed
                text-[#64748B]
              "
            >
              Unified insights into AI adoption,
              engagement and utilization.
            </p>
          </div>
        </div>

        {/* Dashboard Controls */}

        <div
          className="
            flex shrink-0 flex-wrap
            items-center gap-3
          "
        >
          <div
            className="
              relative flex h-9
              items-center rounded-lg
              border border-[#D7E0ED]
              bg-white shadow-sm
            "
          >
            <CalendarDays
              size={15}
              className="
                pointer-events-none
                absolute left-3
                text-slate-500
              "
              aria-hidden="true"
            />

            <select
              value="90d"
              disabled
              aria-label="Reporting period"
              title="The backend currently supports a rolling 90-day report."
              className="
                h-full appearance-none
                rounded-lg bg-transparent
                pl-9 pr-9
                text-[13px] font-medium
                text-slate-700
                disabled:cursor-default
                disabled:opacity-100
              "
            >
              <option value="90d">
                Last 90 days
              </option>
            </select>

            <ChevronDown
              size={14}
              className="
                pointer-events-none
                absolute right-3
                text-slate-500
              "
              aria-hidden="true"
            />
          </div>

          {/* Export requires separate authorization */}

          <button
            type="button"
            disabled={!canExport}
            aria-label="Export report"
            title={canExport ? "Open Report Exports" : "Admin Preview and report generation required"}
            onClick={() => {
              if (canExport) navigate(APP_ROUTES.REPORT_EXPORTS);
            }}
            className="
              flex h-9 shrink-0
              items-center justify-center
              gap-2 rounded-lg
              bg-[#2563EB]
              px-4 text-[13px]
              font-medium text-white
              shadow-sm
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            <Download
              size={15}
              strokeWidth={2}
              aria-hidden="true"
            />

            <span>Export Report</span>
          </button>
        </div>
      </section>

      {/* ===================================
          SECTION 10 - Reporting Status
          =================================== */}

      <div
        className="
          space-y-2 text-[11px]
          text-slate-500
        "
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2">
          <span
            className={
              dashboard.status === "success" &&
              data?.reporting.dataAvailable
                ? "h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                : "h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
            }
          />

          <span>{reportingLabel}</span>
        </div>

        <p>{statusMessage}</p>

        {dashboard.isFetching && (
          <p>Retrieving analytics...</p>
        )}

        {dashboard.status === "error" &&
          dashboard.error?.requestId && (
            <p>
              Request reference:{" "}
              {dashboard.error.requestId}
            </p>
          )}

        {dashboard.status === "success" &&
          failedSections.map((section) => (
            <p key={section.name}>
              {section.name} could not be retrieved.
            </p>
          ))}
      </div>

      {/* ===================================
          SECTION 11 - Overview KPI Cards
          =================================== */}

      <section
        aria-label="Overview dashboard KPI cards"
        className="space-y-3"
      >
        <h2
          className="
            text-[18px] font-bold
            tracking-tight text-[#0F172A]
          "
        >
          Overview Dashboard KPI Cards
        </h2>

        <div
          className="
            grid grid-cols-1 gap-4
            @min-[440px]:grid-cols-2
            @min-[850px]:grid-cols-4
          "
        >
          <StatCard
            value={formatCount(
              kpis?.reportedCopilotUsers,
            )}
            title="Reported Copilot Users"
            description={metricDescription(
              kpis?.reportedCopilotUsers,
              "(Reported population)",
              "(Reporting data unavailable)",
            )}
            icon={UsersRound}
            variant="green"
          />

          <StatCard
            value={formatCount(
              kpis?.copilotLicenses,
            )}
            title="Copilot Licenses"
            description={metricDescription(
              kpis?.copilotLicenses,
              "(Enabled paid Copilot seats)",
              "(License data unavailable)",
            )}
            icon={Award}
            variant="blue"
          />

          <StatCard
            value={formatCount(
              kpis?.activeAiUsers,
            )}
            title="Active Copilot Users"
            description={metricDescription(
              kpis?.activeAiUsers,
              "(Reported Copilot active users)",
              "(Activity data unavailable)",
            )}
            icon={MessagesSquare}
            variant="purple"
          />

          <StatCard
            value={formatPercentage(
              kpis?.reportedCopilotAdoption,
            )}
            title="Reported Copilot Adoption"
            description={metricDescription(
              kpis?.reportedCopilotAdoption,
              "(Active / Reported users)",
              "(Adoption data unavailable)",
            )}
            icon={TrendingUp}
            variant="green"
          />

          <StatCard
            value={formatCount(
              kpis?.availableCopilotSeats,
            )}
            title="Available Copilot Seats"
            description={metricDescription(
              kpis?.availableCopilotSeats,
              "(Unallocated enabled seats)",
              "(License data unavailable)",
            )}
            icon={Ticket}
            variant="purple"
          />

          <StatCard
            value={formatCount(
              kpis?.totalCopilotPrompts,
            )}
            title="Total Copilot Prompts"
            description={metricDescription(
              kpis?.totalCopilotPrompts,
              "(Reported 90-day prompts)",
              "(Prompt data unavailable)",
            )}
            icon={MessagesSquare}
            variant="green"
          />

          <StatCard
            value={formatSeatAllocation(
              kpis?.teamsPremiumSeats,
            )}
            title="Teams Premium Seats"
            description={metricDescription(
              kpis?.teamsPremiumSeats,
              "(Consumed / Enabled)",
              "(License data unavailable)",
            )}
            icon={Users}
            variant="indigo"
          />

          <StatCard
            value={formatPercentage(
              kpis?.teamsPremiumUtilization,
            )}
            title="Teams Premium Allocation"
            description={metricDescription(
              kpis?.teamsPremiumUtilization,
              "(Seat allocation rate)",
              "(Allocation data unavailable)",
            )}
            icon={PieChart}
            variant="blue"
          />
        </div>
      </section>

      {/* ===================================
          SECTION 12 - Available Charts

          Hidden charts do not occupy space.
          The last chart spans both columns
          when the number of charts is odd.
          =================================== */}

      {visibleCharts.length > 0 && (
        <section
          aria-label="Available analytics charts"
          className="
            grid grid-cols-1
            items-stretch gap-5
            @min-[850px]:grid-cols-2
          "
        >
          {visibleCharts.map((chart, index) => {
            const isLastUnpairedChart =
              visibleCharts.length % 2 !== 0 &&
              index === visibleCharts.length - 1;

            return (
              <div
                key={chart.id}
                className={
                  "min-w-0 [&>section]:h-full " +
                  (
                    isLastUnpairedChart
                      ? "@min-[850px]:col-span-2"
                      : ""
                  )
                }
              >
                {chart.content}
              </div>
            );
          })}
        </section>
      )}

      {/* ===================================
          SECTION 13 - Source Limitations
          =================================== */}

      {data &&
        data.reporting.sourceLimitations.length > 0 && (
          <section
            aria-label="Analytics source limitations"
            className="
              rounded-xl border
              border-[#E2E8F0]
              bg-white p-5 shadow-sm
            "
          >
            <h2
              className="
                text-sm font-semibold
                text-slate-700
              "
            >
              Data Source Limitations
            </h2>

            <ul
              className="
                mt-3 list-disc space-y-2
                pl-5 text-xs leading-relaxed
                text-slate-500
              "
            >
              {data.reporting.sourceLimitations.map(
                (limitation) => (
                  <li key={limitation}>
                    {limitation}
                  </li>
                ),
              )}
            </ul>
          </section>
        )}
    </div>
  );
}

/* =========================================
   Security and Privacy Notes

   - No automatic mock data fallback.
   - No fabricated KPI values.
   - No direct Microsoft Graph calls.
   - No employee-level rankings.
   - No unsupported reporting filters.
   - No unauthorized report export.
   - No assumed financial currency.
   - No conversion of unavailable data to zero.
   - No additional analytics API requests.
   - No mixed-date license inventory.
   - No reconstruction of suppressed metrics.
   - No interpolation of missing observations.
   - Genuine zero values remain valid.
   - Unavailable chart panels are hidden.
   - Available charts automatically reappear.
   - Independent department request status.
   - Independent historical request status.
   - Backend privacy controls remain authoritative.

   License Cost Optimization and Top 15 Users
   by Prompts placeholder panels are excluded
   from the current dashboard.

   Production analytics require verified
   employee authentication and authorization.
   ========================================= */
   