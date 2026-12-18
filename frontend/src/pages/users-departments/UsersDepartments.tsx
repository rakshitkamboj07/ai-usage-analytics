/* =========================================
   AI Usage Pulse
   Users & Departments Analytics Page
   ========================================= */

import {
  UsersRound,
  UserCheck,
  UserMinus,
  TrendingUp,
  CalendarDays,
  RefreshCw,
  Info,
  AlertCircle,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  useDashboardOverview,
  useDepartmentBreakdown,
} from "../../hooks/useAnalytics";

import {
  isPreviewEnabled,
  hasActivePreviewSession,
} from "../../services/previewSession";

import UserActivityChart from "../../components/charts/UserActivityChart";

import DepartmentUserChart from "../../components/charts/DepartmentUserChart";

import {
  mapUsersDepartments,
  formatCount,
  formatPercentage,
} from "./usersDepartments.mapper";

import type {
  UsersDepartmentsProps,
  AnalyticsSectionStatus,
} from "./usersDepartments.types";

/* =========================================
   SECTION 01 - KPI Card Configuration
   ========================================= */

interface AnalyticsKpiCardProps {
  readonly title: string;
  readonly value: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly iconColor: string;
  readonly iconBackground: string;
  readonly loading: boolean;
}

/* =========================================
   SECTION 02 - Reusable KPI Card
   ========================================= */

function AnalyticsKpiCard({
  title,
  value,
  description,
  icon: Icon,
  iconColor,
  iconBackground,
  loading,
}: AnalyticsKpiCardProps) {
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
          strokeWidth={2}
        />
      </div>

      {/* KPI Content */}

      <div className="min-w-0 flex-1">

        {/* Dynamic Metric Value */}

        {loading ? (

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
   SECTION 03 - Date Formatting
   ========================================= */

function formatDate(value: string | null): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/* =========================================
   SECTION 04 - Main Page Component
   ========================================= */

export default function UsersDepartments({
  enabled = false,
  cacheScope,
}: UsersDepartmentsProps) {

  /* =======================================
     Validate Analytics Access
     ======================================= */

  const scope = cacheScope?.trim() ?? "";

  const previewMode = isPreviewEnabled();

  const validPreviewSession =
    !previewMode ||
    hasActivePreviewSession(scope);

  const accessEnabled =
    enabled === true &&
    scope.length > 0 &&
    scope !== "disabled" &&
    validPreviewSession;

  /* =======================================
     Primary API - Dashboard Overview
     ======================================= */

  const overviewQuery = useDashboardOverview({
    enabled: accessEnabled,

    cacheScope: accessEnabled
      ? scope
      : "disabled",
  });

  /* =======================================
     Secondary API - Department Breakdown
     ======================================= */

  const departmentsEnabled =
    accessEnabled &&
    overviewQuery.isSuccess;

  const departmentsQuery = useDepartmentBreakdown({
    enabled: departmentsEnabled,

    cacheScope: departmentsEnabled
      ? scope
      : "disabled",
  });

  /* =======================================
     Request Failure Protection

     Hide previously loaded analytics when
     either request fails.
     ======================================= */

  const hasRequestError =
    accessEnabled &&
    (
      overviewQuery.isError ||
      (
        departmentsEnabled &&
        departmentsQuery.isError
      )
    );

  const canDisplayData =
    accessEnabled &&
    !hasRequestError &&
    (
      !previewMode ||
      hasActivePreviewSession(scope)
    );

  /* =======================================
     Resolve Section Status
     ======================================= */

  const overviewStatus: AnalyticsSectionStatus =
    !accessEnabled
      ? "disabled"
      : hasRequestError
        ? "error"
        : !canDisplayData
          ? "disabled"
          : overviewQuery.isSuccess
            ? "success"
            : "loading";

  const departmentStatus: AnalyticsSectionStatus =
    !accessEnabled
      ? "disabled"
      : hasRequestError
        ? "error"
        : !canDisplayData
          ? "disabled"
          : departmentsEnabled &&
              departmentsQuery.isSuccess
            ? "success"
            : "loading";

  /* =======================================
     Map Actual Backend Responses
     ======================================= */

  const overview =
    canDisplayData &&
    overviewQuery.isSuccess
      ? overviewQuery.data.data
      : null;

  const departments =
    canDisplayData &&
    departmentsEnabled &&
    departmentsQuery.isSuccess
      ? departmentsQuery.data.data
      : null;

  const viewModel = mapUsersDepartments(
    overview,
    departments,
  );

  const users = viewModel.users;

  const departmentAnalytics =
    viewModel.departmentAnalytics;

  const isLoading =
    overviewStatus === "loading";

  const isFetching =
    accessEnabled &&
    (
      overviewQuery.isFetching ||
      (
        departmentsEnabled &&
        departmentsQuery.isFetching
      )
    );

  /* =======================================
     Refresh Existing Backend Analytics

     Does not trigger Microsoft Graph sync.
     ======================================= */

  async function handleRefresh() {
    if (
      !accessEnabled ||
      isFetching ||
      (
        previewMode &&
        !hasActivePreviewSession(scope)
      )
    ) {
      return;
    }

    const result = await overviewQuery.refetch();

    if (
      result.isSuccess &&
      departmentsEnabled &&
      (
        !previewMode ||
        hasActivePreviewSession(scope)
      )
    ) {
      await departmentsQuery.refetch();
    }
  }

  /* =======================================
     Render Page
     ======================================= */

  return (
    <div
      className="
        mx-auto w-full min-w-0
        max-w-[1600px]
        space-y-6
      "
    >

      {/* =================================
          Page Header
          ================================= */}

      <div
        className="
          flex flex-col gap-4
          lg:flex-row
          lg:items-center
          lg:justify-between
        "
      >

        <div className="min-w-0">

          <div className="flex items-center gap-3">

            <div
              className="
                flex h-11 w-11 shrink-0
                items-center justify-center
                rounded-xl bg-blue-50
                text-blue-600
              "
            >
              <UsersRound size={24} />
            </div>

            <h1
              className="
                text-2xl font-bold
                tracking-tight text-slate-900
              "
            >
              Users & Departments
            </h1>

          </div>

          <p className="mt-2 text-sm text-slate-500">
            Microsoft 365 Copilot user engagement
            and department-level analytics.
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <div
            className="
              flex items-center gap-2
              rounded-lg border border-slate-200
              bg-white px-4 py-2.5
              text-xs font-medium text-slate-600
            "
          >
            <CalendarDays size={16} />

            {users.periodStart && users.periodEnd
              ? `${formatDate(users.periodStart)} – ${formatDate(users.periodEnd)}`
              : "Reporting period unavailable"}
          </div>

          <button
            type="button"
            onClick={() => {
              void handleRefresh();
            }}
            disabled={!accessEnabled || isFetching}
            className="
              inline-flex items-center
              justify-center gap-2
              rounded-lg bg-blue-600
              px-4 py-2.5
              text-xs font-medium text-white
              transition-colors
              hover:bg-blue-700
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            <RefreshCw
              size={15}
              className={
                isFetching ? "animate-spin" : ""
              }
            />

            {isFetching
              ? "Refreshing..."
              : "Refresh Data"}
          </button>

        </div>

      </div>

      {/* =================================
          Backend Data Status
          ================================= */}

      {canDisplayData &&
        overviewStatus === "success" &&
        users.dataAvailable && (
          <div
            className="
              flex flex-wrap items-center
              justify-between gap-2
              rounded-lg border border-emerald-100
              bg-emerald-50 px-4 py-3
              text-xs text-emerald-700
            "
          >
            <div className="flex items-center gap-2">

              <span
                className="
                  h-2 w-2 shrink-0
                  rounded-full bg-emerald-500
                "
              />

              Analytics retrieved from backend

            </div>

            <span>
              Report refreshed:{" "}
              {formatDate(users.reportRefreshDate)}
            </span>

          </div>
        )}

      {/* =================================
          Request Error
          ================================= */}

      {hasRequestError && (
        <div
          className="
            flex items-start gap-3
            rounded-lg border border-red-100
            bg-red-50 p-4
            text-sm text-red-700
          "
          role="alert"
        >
          <AlertCircle
            size={19}
            className="shrink-0"
          />

          <div>
            <p className="font-semibold">
              Analytics could not be loaded.
            </p>

            <p className="mt-1 text-xs">
              Check your session or refresh the
              backend analytics request.
            </p>
          </div>

        </div>
      )}

      {/* =================================
          KPI Cards
          ================================= */}

      <div
        className="
          grid grid-cols-1 gap-3
          sm:grid-cols-2
          xl:grid-cols-4
        "
      >

        <AnalyticsKpiCard
          title="Reported Copilot Users"
          value={formatCount(users.reportedUsers)}
          description="Users included in the Copilot report"
          icon={UsersRound}
          iconColor="#2563EB"
          iconBackground="#EFF6FF"
          loading={isLoading}
        />

        <AnalyticsKpiCard
          title="Active Copilot Users"
          value={formatCount(users.activeUsers)}
          description="Users with recorded Copilot activity"
          icon={UserCheck}
          iconColor="#0D9488"
          iconBackground="#F0FDFA"
          loading={isLoading}
        />

        <AnalyticsKpiCard
          title="Inactive Reported Users"
          value={formatCount(users.inactiveUsers)}
          description="Reported users without recorded activity"
          icon={UserMinus}
          iconColor="#64748B"
          iconBackground="#F1F5F9"
          loading={isLoading}
        />

        <AnalyticsKpiCard
          title="Reported Copilot Adoption"
          value={formatPercentage(users.adoptionRate)}
          description="Active users as a share of reported users"
          icon={TrendingUp}
          iconColor="#7C3AED"
          iconBackground="#F5F3FF"
          loading={isLoading}
        />

      </div>

      {/* =================================
          Analytics Section Heading
          ================================= */}

      <div>

        <h2 className="text-lg font-semibold text-slate-900">
          User & Department Analytics
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Explore Copilot engagement and available
          department-level user distribution.
        </p>

      </div>

      {/* =================================
          Dynamic Recharts Graphs
          ================================= */}

      <div
  className="
    grid grid-cols-1
    items-stretch gap-4
    lg:grid-cols-2
    [&>section]:h-full
  "
>

        <UserActivityChart
          data={viewModel.userActivity}
          status={overviewStatus}
          periodStart={users.periodStart}
          periodEnd={users.periodEnd}
        />

        <DepartmentUserChart
          data={departmentAnalytics.departments}
          status={departmentStatus}
          periodStart={
            departmentAnalytics.periodStart
          }
          periodEnd={
            departmentAnalytics.periodEnd
          }
        />

      </div>

      {/* =================================
          Data Availability Information
          ================================= */}

      <div
        className="
          flex items-start gap-3
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        "
      >

        <div
          className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg bg-blue-50
            text-blue-600
          "
        >
          <Info size={19} />
        </div>

        <div className="space-y-2">

          <h3 className="text-sm font-semibold text-slate-800">
            Data Availability & Privacy
          </h3>

          <p className="text-xs leading-relaxed text-slate-500">
            Analytics are based on available Microsoft
            365 Copilot reports. Department visibility
            and metric availability are governed by
            backend privacy controls.
          </p>

          <p className="text-xs leading-relaxed text-slate-500">
            Unavailable values are displayed as N/A
            rather than zero. Reported Copilot users
            do not represent the entire workforce.
          </p>

          <p className="text-xs leading-relaxed text-slate-500">
            This page displays aggregate analytics
            and does not expose individual employee
            activity records.
          </p>

        </div>

      </div>

    </div>
  );
}