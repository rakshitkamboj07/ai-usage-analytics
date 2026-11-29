import {
  UsersRound,
  MessagesSquare,
  Award,
  Users,
  LayoutGrid,
  CalendarDays,
  ChevronDown,
  Download,
  TrendingUp,
  UserX,
  Wallet,
  PieChart,
} from "lucide-react";

import { useState } from "react";
import { useOutletContext } from "react-router-dom";

/* =========================================
   UI Components
   ========================================= */

import StatCard from "../../components/ui/StatCard";

/* =========================================
   Chart Components
   ========================================= */

import UsageTrendChart from "../../components/charts/UsageTrendChart";
import UsageMixChart from "../../components/charts/DonutChart";
import EngagementChart from "../../components/charts/EngagementChart";
import LicenseUtilization from "../../components/charts/LicenseUtilization";
import BarChart from "../../components/charts/BarChart";
import DepartmentAdoptionChart from "../../components/charts/DepartmentAdoptionChart";
import DepartmentLicenseChart from "../../components/charts/DepartmentLicenseChart";
import { departmentMockData } from "../../mocks/department.mock";
import type { DepartmentAnalyticsData } from "../../types/department.types";
import LicenseUtilizationDonutChart from "../../components/charts/LicenseUtilizationDonutChart";
import LicenseCostOptimizationChart from "../../components/charts/LicenseCostOptimizationChart";
import { licenseAnalyticsMockData } from "../../mocks/licenseAnalytics.mock";
import type { LicenseAnalyticsData } from "../../types/licenseAnalytics.types";
import CopilotApplicationUsageChart from "../../components/charts/CopilotApplicationUsageChart";
import EmployeeEngagementChart from "../../components/charts/EmployeeEngagementChart";
import { employeeAnalyticsMockData } from "../../mocks/employeeAnalytics.mock";
import type { EmployeeAnalyticsData } from "../../types/employeeAnalytics.types";
import Top15UsersChart from "../../components/charts/Top15UsersChart";
import SurfaceActivityChart from "../../components/charts/SurfaceActivityChart";
import { surfaceAnalyticsMockData } from "../../mocks/surfaceAnalytics.mock";
import type { SurfaceAnalyticsData } from "../../types/surfaceAnalytics.types";

/* =========================================
   TypeScript Data Types
   ========================================= */

import type { DateRange } from "../../components/layout/Header";
import type { UsageTrendPoint } from "../../components/charts/UsageTrendChart";
import type { UsageMixItem } from "../../components/charts/DonutChart";
import type { EngagementSegment } from "../../components/charts/EngagementChart";
import type { LicenseItem } from "../../components/charts/LicenseUtilization";
import type { PlatformUsageItem } from "../../components/charts/BarChart";
import type { RecommendationItem } from "../../components/ui/RecommendationCard";

/* =========================================
   Dashboard Layout Context
   ========================================= */

interface DashboardOutletContext {
  dateRange?: DateRange;
  onDateRangeChange?: (range: DateRange) => void;
  onExport?: () => void;
}

/* =========================================
   Date Range Configuration
   ========================================= */

const dateRangeOptions: {
  label: string;
  value: DateRange;
}[] = [
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
  { label: "Last 12 months", value: "12m" },
];

/* =========================================
   AI Usage Pulse - Dashboard Data Model

   Centralized frontend data structure.
   Future FastAPI responses will be mapped
   to this interface.
   ========================================= */

export interface DashboardData {
  reportYear: number;
  isIllustrative: boolean;

  // KPI Metrics

  totalWorkforce: number;
  copilotUsers: number;
  paidCopilotSeats: number;
  inactiveLicenses?: number | null;
  potentialMonthlySavings?: number | null;
  teamsPremiumAssigned: number;
  teamsPremiumProcured: number;

  // Primary Analytics

  usageTrend: UsageTrendPoint[];
  usageMix: UsageMixItem[];

  // Additional Analytics

  engagementSegments: EngagementSegment[];
  licenses: LicenseItem[];
  platformUsage: PlatformUsageItem[];
  departmentAnalytics?: DepartmentAnalyticsData;
  licenseAnalytics?: LicenseAnalyticsData;
  employeeAnalytics?: EmployeeAnalyticsData;
  surfaceAnalytics?: SurfaceAnalyticsData;

  // Recommendations

  recommendations: RecommendationItem[];
}

/* =========================================
   Temporary Illustrative Data

   Replace this data with FastAPI responses
   during backend integration.
   ========================================= */

const initialDashboardData: DashboardData = {
  departmentAnalytics: departmentMockData,
  licenseAnalytics: licenseAnalyticsMockData,
  employeeAnalytics: employeeAnalyticsMockData,
  surfaceAnalytics: surfaceAnalyticsMockData,
  reportYear: 2025,
  isIllustrative: true,

  /* =================================
     KPI Metrics
     ================================= */

  totalWorkforce: 1047,
  copilotUsers: 766,
  paidCopilotSeats: 27,
  inactiveLicenses: null,
  potentialMonthlySavings: null,
  teamsPremiumAssigned: 55,
  teamsPremiumProcured: 66,

  /* =================================
     AI Usage Trend
     ================================= */

  usageTrend: [
    { month: "Jan", users: 280 },
    { month: "Feb", users: 320 },
    { month: "Mar", users: 370 },
    { month: "Apr", users: 405 },
    { month: "May", users: 470 },
    { month: "Jun", users: 550 },
    { month: "Jul", users: 590 },
    { month: "Aug", users: 610 },
    { month: "Sep", users: 650 },
    { month: "Oct", users: 670 },
    { month: "Nov", users: 715 },
    { month: "Dec", users: 766 },
  ],

  /* =================================
     Overall AI Usage Mix
     ================================= */

  usageMix: [
    {
      name: "Copilot Chat (Free)",
      value: 56,
      color: "#087F5B",
    },
    {
      name: "M365 Copilot (Paid)",
      value: 21,
      color: "#2563EB",
    },
    {
      name: "Teams Premium",
      value: 18,
      color: "#7048D7",
    },
    {
      name: "Other AI Surfaces",
      value: 5,
      color: "#94A3B8",
    },
  ],

  /* =================================
     Engagement Segments
     ================================= */

  engagementSegments: [
    {
      id: "power-users",
      label: "Power Users (≥ 20 days)",
      percentage: 28,
      color: "#087F5B",
    },
    {
      id: "active-users",
      label: "Active Users (10–19 days)",
      percentage: 34,
      color: "#1683DC",
    },
    {
      id: "occasional-users",
      label: "Occasional Users (1–9 days)",
      percentage: 29,
      color: "#7048D7",
    },
    {
      id: "inactive-users",
      label: "Inactive (0 days)",
      percentage: 9,
      color: "#94A3B8",
    },
  ],

  /* =================================
     License Utilization
     ================================= */

 
licenses: [
  {
    id: "m365-copilot",
    name: "Microsoft 365 Copilot",
    assigned: 24,
    procured: 24,
    color: "#0E7078",
  },
  {
    id: "copilot-sales",
    name: "Copilot for Sales",
    assigned: 3,
    procured: 3,
    color: "#0E7078",
  },
  {
    id: "copilot-service",
    name: "Copilot for Service",
    assigned: 0,
    procured: 2,
    color: "#0E7078",
  },
  {
    id: "teams-premium",
    name: "Teams Premium",
    assigned: 55,
    procured: 66,
    color: "#0E7078",
  },
  {
    id: "copilot-chat",
    name: "Copilot Chat reach",
    assigned: 766,
    procured: 1047,
    color: "#0E7078",
  },
],


  /* =================================
     Platform Comparison

     Illustrative active-user values.
     Replace with verified usage metrics
     from the backend.
     ================================= */

  platformUsage: [
    {
      id: "copilot-any",
      name: "Copilot (Any)",
      users: 766,
      color: "#16A34A",
    },
    {
      id: "copilot-free",
      name: "Copilot Chat",
      users: 434,
      color: "#2563EB",
    },
    {
      id: "copilot-paid",
      name: "M365 Copilot",
      users: 27,
      color: "#7048D7",
    },
    {
      id: "teams-premium",
      name: "Teams Premium",
      users: 55,
      color: "#F59E0B",
    },
  ],

  /* =================================
     Top Recommendations
     ================================= */

  recommendations: [
    {
      id: "rec-001",
      title: "Optimize Teams Premium",
      description:
        "11 unassigned seats (66 procured, 55 assigned)",
      category: "optimization",
    },
    {
      id: "rec-002",
      title: "Drive license adoption",
      description:
        "Increase active usage for paid Copilot seats",
      category: "adoption",
    },
    {
      id: "rec-003",
      title: "Engage occasional users",
      description:
        "Convert to active users with targeted training",
      category: "engagement",
    },
  ],
};

/* =========================================
   Dashboard Component Props
   ========================================= */

interface DashboardProps {
  data?: DashboardData;
}

/* =========================================
   Main Dashboard Component
   ========================================= */

export default function Dashboard({
  data = initialDashboardData,
}: DashboardProps) {

  /* =================================
     Dashboard Date Range State

     Uses layout state when available.
     Local state provides a fallback.
     ================================= */

  const outletContext =
    useOutletContext<DashboardOutletContext | undefined>();

  const [localDateRange, setLocalDateRange] =
    useState<DateRange>("30d");

  const hasSharedDateRange =
    outletContext?.dateRange !== undefined &&
    typeof outletContext?.onDateRangeChange === "function";

  const dateRange = hasSharedDateRange
    ? outletContext!.dateRange!
    : localDateRange;

  /* Date Range Change Handler */

  const handleDateRangeChange = (
    range: DateRange
  ) => {
    setLocalDateRange(range);

    outletContext?.onDateRangeChange?.(range);
  };

  /* =================================
     Export Report Handler

     Uses backend/layout export when available.
     Otherwise exports the displayed data
     as a JSON report.
     ================================= */

  const handleExportReport = () => {
    if (outletContext?.onExport) {
      outletContext.onExport();
      return;
    }

    const report = {
      application: "AI Usage Pulse",
      exportedAt: new Date().toISOString(),
      reportYear: data.reportYear,
      isIllustrative: data.isIllustrative,
      data,
    };

    const file = new Blob(
      [JSON.stringify(report, null, 2)],
      {
        type: "application/json",
      }
    );

    const url = URL.createObjectURL(file);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `ai-usage-pulse-report-${data.reportYear}${
        data.isIllustrative ? "-illustrative" : ""
      }.json`;

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  /* Dynamic KPI calculations */
  const copilotLicenseIds = new Set([
    "m365-copilot", "copilot-sales", "copilot-service",
  ]);
  const copilotLicenses = data.licenses.filter((item) =>
    copilotLicenseIds.has(item.id)
  );
  const totalCopilotLicenses = copilotLicenses.length > 0
    ? copilotLicenses.reduce((sum, item) => sum + item.procured, 0)
    : "—";

  const adoptionRate = data.totalWorkforce > 0
    ? `${Math.round(data.copilotUsers / data.totalWorkforce * 100)}%`
    : "—";

  const teamsPremiumUtilization = data.teamsPremiumProcured > 0
    ? `${Math.round(data.teamsPremiumAssigned / data.teamsPremiumProcured * 100)}%`
    : "—";

  const monthlySavings = data.potentialMonthlySavings == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(data.potentialMonthlySavings);

  return (
    <div
      className="
        @container mx-auto w-full min-w-0
        max-w-[1920px] space-y-6 pb-6
      "
    >
      {/* =================================
          SECTION 01 - Dashboard Heading
          ================================= */}

      <section
        className="
          flex flex-col gap-4
          @min-[850px]:flex-row
          @min-[850px]:items-center
          @min-[850px]:justify-between
        "
      >
        {/* =================================
            Application Name and Description
            ================================= */}

        <div className="flex min-w-0 items-center gap-3">

          {/* Application Icon */}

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
            />
          </div>

          {/* Application Details */}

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

        {/* =================================
            Dashboard Controls
            ================================= */}

        <div
          className="
            flex shrink-0 flex-wrap
            items-center gap-3
          "
        >

          {/* Date Range Filter */}

          <div
            className="
              relative flex h-9
              items-center
              rounded-lg
              border border-[#D7E0ED]
              bg-white shadow-sm
              transition-colors
              hover:border-slate-400
              focus-within:ring-2
              focus-within:ring-blue-500/30
            "
          >
            <CalendarDays
              size={15}
              className="
                pointer-events-none
                absolute left-3
                text-slate-500
              "
            />

            <select
              value={dateRange}
              onChange={(event) =>
                handleDateRangeChange(
                  event.target.value as DateRange
                )
              }
              aria-label="Select date range"
              title={
                data.isIllustrative
                  ? "Preview date range. Live filtering is not connected."
                  : "Select reporting period"
              }
              className="
                h-full cursor-pointer
                appearance-none
                rounded-lg bg-transparent
                pl-9 pr-9
                text-[13px] font-medium
                text-slate-700
                focus:outline-none
              "
            >
              {dateRangeOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            <ChevronDown
              size={14}
              className="
                pointer-events-none
                absolute right-3
                text-slate-500
              "
            />
          </div>

          {/* Export Report Button */}

          <button
            type="button"
            onClick={handleExportReport}
            aria-label="Export report"
            title={
              outletContext?.onExport
                ? "Export report"
                : "Export displayed data as JSON"
            }
            className="
              flex h-9 shrink-0
              items-center justify-center
              gap-2 rounded-lg
              bg-[#2563EB]
              px-4 text-[13px]
              font-medium text-white
              shadow-sm transition-colors
              hover:bg-[#1D4ED8]
              active:bg-[#1E40AF]
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
              focus-visible:ring-offset-2
            "
          >
            <Download
              size={15}
              strokeWidth={2}
            />

            <span>Export Report</span>
          </button>
        </div>
      </section>

      {/* Illustrative Data Indicator */}

      {data.isIllustrative && (
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />

          <span>
            Illustrative data · {data.reportYear} ·
            Date filtering not connected
          </span>
        </div>
      )}

      {/* SECTION 02 - Overview Dashboard KPI Cards */}
      <section aria-label="Overview dashboard KPI cards" className="space-y-3">
        <h2 className="text-[18px] font-bold tracking-tight text-[#0F172A]">
          Overview Dashboard KPI Cards
        </h2>
        <div className="grid grid-cols-1 gap-4 @min-[440px]:grid-cols-2 @min-[850px]:grid-cols-4">
          <StatCard
            value={data.totalWorkforce}
            title="Total Employees"
            description="(Workforce in scope)"
            icon={UsersRound}
            variant="green"
          />

          <StatCard
            value={totalCopilotLicenses}
            title="Copilot Licenses"
            description="(Procured licenses)"
            icon={Award}
            variant="blue"
          />

          <StatCard
            value={data.copilotUsers}
            title="Active AI Users"
            description="(Any Copilot activity)"
            icon={MessagesSquare}
            variant="purple"
          />

          <StatCard
            value={adoptionRate}
            title="AI Adoption Rate"
            description="(Copilot workforce reach)"
            icon={TrendingUp}
            variant="green"
          />

          <StatCard
            value={data.inactiveLicenses ?? "—"}
            title="Inactive Licenses"
            description={data.inactiveLicenses == null ? "(Awaiting verified data)" : "(Licenses without activity)"}
            icon={UserX}
            variant="purple"
          />

          <StatCard
            value={monthlySavings}
            title="Potential Monthly Savings"
            description={data.potentialMonthlySavings == null ? "(Awaiting cost data)" : "(Estimated monthly savings)"}
            icon={Wallet}
            variant="green"
          />

          <StatCard
            value={`${data.teamsPremiumAssigned} / ${data.teamsPremiumProcured}`}
            title="Teams Premium Seats"
            description="(Assigned / Procured)"
            icon={Users}
            variant="indigo"
          />

          <StatCard
            value={teamsPremiumUtilization}
            title="Teams Premium Utilization"
            description="(Seat allocation rate)"
            icon={PieChart}
            variant="blue"
          />

        </div>
      </section>

      {/* =================================
          SECTION 03 - Primary Analytics
          ================================= */}

      <section
        aria-label="AI usage charts"
        className="
          grid grid-cols-1
          items-stretch gap-6
          @min-[850px]:grid-cols-[1.1fr_1fr]
        "
      >

        {/* AI Usage Trend */}

        <div className="min-w-0">
          <UsageTrendChart
            data={data.usageTrend}
            year={data.reportYear}
            isIllustrative={data.isIllustrative}
          />
        </div>

        {/* Overall AI Usage Mix */}

        <div className="min-w-0">
          <UsageMixChart
            data={data.usageMix}
            totalUsers={data.copilotUsers}
            isIllustrative={data.isIllustrative}
          />
        </div>
      </section>

      {/* =================================
          SECTION 04 - Additional Analytics
          ================================= */}

      <section
        aria-label="Engagement and license analytics"
        className="
          grid grid-cols-1
          items-stretch gap-5
          @min-[650px]:grid-cols-2
          @min-[1000px]:grid-cols-[1.15fr_1fr_1.05fr]
        "
      >

        {/* Engagement Segments */}

        <div className="min-w-0">
          <EngagementChart
            data={data.engagementSegments}
            isIllustrative={data.isIllustrative}
          />
        </div>

        {/* License Utilization */}

        <div className="min-w-0">
          <LicenseUtilization
            data={data.licenses}
          />
        </div>

        {/* Platform Comparison */}

        <div
          className="
            min-w-0
            @min-[650px]:col-span-2
            @min-[1000px]:col-span-1
          "
        >
          <BarChart
            data={data.platformUsage}
            isIllustrative={data.isIllustrative}
          />
        </div>
      </section>

      {/* SECTION 05 - Department Analytics */}
      <section
        aria-label="Department analytics"
        className="grid grid-cols-1 items-stretch gap-5 @min-[850px]:grid-cols-2"
      >
        <div className="min-w-0">
          <DepartmentAdoptionChart
            data={data.departmentAnalytics?.adoption ?? []}
            isIllustrative={data.departmentAnalytics?.isIllustrative ?? data.isIllustrative}
          />
        </div>
        <div className="min-w-0">
          <DepartmentLicenseChart
            data={data.departmentAnalytics?.licenses ?? []}
            isIllustrative={data.departmentAnalytics?.isIllustrative ?? data.isIllustrative}
          />
        </div>
      </section>

      {/* SECTION 06 - License Activity and Cost Optimization */}
      <section
        aria-label="License activity and cost optimization"
        className="grid grid-cols-1 items-stretch gap-5 @min-[850px]:grid-cols-2"
      >
        <div className="min-w-0">
          <LicenseUtilizationDonutChart
            data={data.licenseAnalytics?.utilization ?? null}
            isIllustrative={data.licenseAnalytics?.isIllustrative ?? data.isIllustrative}
          />
        </div>
        <div className="min-w-0">
          <LicenseCostOptimizationChart
            data={data.licenseAnalytics?.costOptimization ?? []}
            currency={data.licenseAnalytics?.currency ?? "USD"}
            isIllustrative={data.licenseAnalytics?.isIllustrative ?? data.isIllustrative}
          />
        </div>
      </section>
      {/* SECTION 07 - Application Usage and Employee Engagement */}
      <section
        aria-label="Application usage and employee engagement"
        className="
          grid grid-cols-1 items-stretch gap-5
          @min-[1000px]:grid-cols-[minmax(0,65fr)_minmax(0,35fr)]        "
      >
        <div className="min-w-0">
          <CopilotApplicationUsageChart
            data={data.employeeAnalytics?.applicationUsage ?? []}
            isIllustrative={
              data.employeeAnalytics?.isIllustrative ?? data.isIllustrative
            }
          />
        </div>

        <div className="min-w-0">
          <EmployeeEngagementChart
            data={data.employeeAnalytics?.engagementDistribution ?? []}
            isIllustrative={
              data.employeeAnalytics?.isIllustrative ?? data.isIllustrative
            }
          />
        </div>
      </section>

      {/* SECTION 08 - User Prompt and Surface Activity Analytics */}
      <section
        aria-label="User prompt and surface activity analytics"
        className="
          grid grid-cols-1 items-stretch gap-5
          @min-[1000px]:grid-cols-[minmax(0,25fr)_minmax(0,65fr)]
        "
      >
        <div className="min-w-0">
          <Top15UsersChart
            data={data.surfaceAnalytics?.topUsersByPrompts ?? []}
            periodLabel={
              data.surfaceAnalytics?.reportingPeriod.label
              ?? "Selected reporting period"
            }
            isIllustrative={
              data.surfaceAnalytics?.isIllustrative ?? data.isIllustrative
            }
          />
        </div>

        <div className="min-w-0">
          <SurfaceActivityChart
            data={data.surfaceAnalytics?.monthlyActivity ?? []}
            surfaces={data.surfaceAnalytics?.surfaces ?? []}
            year={data.surfaceAnalytics?.reportYear ?? data.reportYear}
            isIllustrative={
              data.surfaceAnalytics?.isIllustrative ?? data.isIllustrative
            }
          />
        </div>
      </section>
    </div>
  );
}