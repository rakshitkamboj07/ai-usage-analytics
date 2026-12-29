import { useLocation as useSearchLocation } from "react-router-dom";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  AlertCircle,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  Database,
  Info,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import CostCentreKpiCards
  from "./components/CostCentreKpiCards";

import DepartmentExplorer
  from "./components/DepartmentExplorer";

import EmployeeDirectory
  from "./components/EmployeeDirectory";

import EmployeeDetailsPanel
  from "./components/EmployeeDetailsPanel";

import {
  costCentreQueryKeys,
  useCostCentresAccess,
  useCostCentresOverview,
} from "./hooks/useCostCentres";

import type {
  CostCentresQueryOptions,
} from "./hooks/useCostCentres";

import type {
  DepartmentFilter,
  DepartmentViewModel,
  EmployeeDirectoryData,
  EmployeeViewModel,
  NullableString,
  ReportingPeriod,
} from "./costCentres.types";

import {
  formatDate,
  formatNumber,
  getReportingDays,
} from "./costCentres.utils";

import {
  findDepartmentById,
} from "./costCentres.mapper";

/* =========================================
   AI Usage Pulse
   Cost Centres Dashboard
   ========================================= */

export interface CostCentresProps {
  readonly enabled?: boolean;

  readonly cacheScope?: string;

  readonly isAdmin?: boolean;

  readonly allowLocalPreview?: boolean;
}

/* =========================================
   01. Reporting Period Configuration
   ========================================= */

const REPORTING_PERIODS: readonly {
  value: ReportingPeriod;
  label: string;
}[] = [
  {
    value: "D7",
    label: "Last 7 days",
  },
  {
    value: "D28",
    label: "Last 28 days",
  },
  {
    value: "D90",
    label: "Last 90 days",
  },
];

/* =========================================
   02. Employee Selection
   ========================================= */

interface SelectedEmployee {
  readonly employee: EmployeeViewModel;

  readonly departmentId: number;

  readonly period: ReportingPeriod;

  readonly reportRefreshDate:
    NullableString;

  readonly cacheScope: string;
}

/* =========================================
   03. Dashboard Header
   ========================================= */

interface DashboardHeaderProps {
  readonly period: ReportingPeriod;

  readonly snapshotDate: NullableString;

  readonly isRefreshing: boolean;

  readonly onPeriodChange: (
    period: ReportingPeriod,
  ) => void;

  readonly onRefresh: () => void;
}

function DashboardHeader({
  period,
  snapshotDate,
  isRefreshing,
  onPeriodChange,
  onRefresh,
}: DashboardHeaderProps) {
  return (
    <header
      className="
        flex
        flex-col
        gap-4
        lg:flex-row
        lg:items-start
        lg:justify-between
      "
    >
      <div className="flex min-w-0 items-start gap-4">
        <div
          className="
            flex
            h-11
            w-11
            shrink-0
            items-center
            justify-center
            rounded-xl
            bg-blue-100
            text-blue-600
          "
        >
          <Wallet
            size={22}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </div>

        <div className="min-w-0">
          <p
            className="
              text-[10px]
              font-medium
              uppercase
              tracking-wider
              text-slate-600
            "
          >
            Infocepts AI Usage Analytics
          </p>

          <h1
            className="
              mt-1
              text-2xl
              font-bold
              leading-7
              tracking-tight
              text-slate-900
            "
          >
            Cost Centres
          </h1>

          <p
            className="
              mt-2
              text-sm
              leading-5
              text-slate-500
            "
          >
            Explore department licenses,
            premium coverage and employee
            Copilot activity.
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-xs text-slate-600">
              Inventory updated{" "}
              <span className="font-medium text-slate-800">
                {formatDate(snapshotDate)}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <Database
                size={12}
                aria-hidden="true"
              />
              Microsoft Graph
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="relative">
          <CalendarDays
            size={15}
            aria-hidden="true"
            className="
              pointer-events-none
              absolute
              left-3
              top-1/2
              -translate-y-1/2
              text-slate-400
            "
          />

          <select
            value={period}
            aria-label="Reporting period"
            onChange={(event) => {
              const selected =
                REPORTING_PERIODS.find(
                  (item) =>
                    item.value ===
                    event.target.value,
                );

              if (selected) {
                onPeriodChange(
                  selected.value,
                );
              }
            }}
            className="
              h-10
              appearance-none
              rounded-lg
              border
              border-slate-200
              bg-white
              pl-9
              pr-8
              text-xs
              font-medium
              text-slate-700
              shadow-sm
              focus:outline-none
              focus:ring-2
              focus:ring-blue-200
            "
          >
            {REPORTING_PERIODS.map(
              (option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ),
            )}
          </select>

          <ChevronDown
            size={14}
            aria-hidden="true"
            className="
              pointer-events-none
              absolute
              right-2.5
              top-1/2
              -translate-y-1/2
              text-slate-400
            "
          />
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="
            inline-flex
            h-10
            items-center
            justify-center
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
            disabled:opacity-60
          "
        >
          <RefreshCw
            size={15}
            aria-hidden="true"
            className={
              isRefreshing
                ? "animate-spin"
                : ""
            }
          />

          Refresh
        </button>
      </div>
    </header>
  );
}

/* =========================================
   Access Restricted State
   ========================================= */

function AccessRestricted() {
  return (
    <section
      role="status"
      className="
        flex
        min-h-[420px]
        flex-col
        items-center
        justify-center
        rounded-2xl
        border
        border-slate-200
        bg-white
        px-6
        py-12
        text-center
        shadow-sm
      "
    >
      <div
        className="
          flex
          h-16
          w-16
          items-center
          justify-center
          rounded-2xl
          bg-amber-50
          text-amber-600
        "
      >
        <LockKeyhole
          size={30}
          aria-hidden="true"
        />
      </div>

      <h2 className="mt-6 text-xl font-semibold text-slate-900">
        Cost Centres access required
      </h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
        An authorized analytics session is
        required to view department license
        information and employee activity.
      </p>

      <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
        <ShieldCheck
          size={15}
          aria-hidden="true"
        />

        Protected organizational information
      </div>
    </section>
  );
}

/* =========================================
   05. Overview Error State
   ========================================= */

function OverviewError({
  onRetry,
  isFetching,
}: {
  readonly onRetry: () => void;

  readonly isFetching: boolean;
}) {
  return (
    <section
      role="alert"
      className="
        rounded-2xl
        border
        border-rose-200
        bg-white
        px-6
        py-14
        text-center
        shadow-sm
      "
    >
      <div
        className="
          mx-auto
          flex
          h-14
          w-14
          items-center
          justify-center
          rounded-2xl
          bg-rose-50
          text-rose-500
        "
      >
        <AlertCircle
          size={28}
          aria-hidden="true"
        />
      </div>

      <h2 className="mt-5 text-lg font-semibold text-slate-900">
        Department information unavailable
      </h2>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        The department inventory could not be
        retrieved. Check the backend connection,
        session validity and access permissions.
      </p>

      <button
        type="button"
        onClick={onRetry}
        disabled={isFetching}
        className="
          mt-6
          inline-flex
          items-center
          gap-2
          rounded-xl
          bg-blue-600
          px-5
          py-2.5
          text-sm
          font-medium
          text-white
          hover:bg-blue-700
          disabled:opacity-50
        "
      >
        <RefreshCw
          size={16}
          aria-hidden="true"
          className={
            isFetching
              ? "animate-spin"
              : ""
          }
        />

        Try again
      </button>
    </section>
  );
}

/* =========================================
   06. Employee Access Information
   ========================================= */



/* =========================================
   07. Data Source Information
   ========================================= */

interface DataSourceInformationProps {
  readonly limitations: readonly string[];

  readonly period: ReportingPeriod;

  readonly departmentCount: number;
}

function DataSourceInformation({
  limitations,
  period,
  departmentCount,
}: DataSourceInformationProps) {
  return (
    <details
      className="
        group
        rounded-2xl
        border
        border-slate-200
        bg-white
        shadow-sm
      "
    >
      <summary
        className="
          flex
          cursor-pointer
          list-none
          items-center
          justify-between
          gap-3
          px-5
          py-5
          sm:px-6
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              flex
              h-9
              w-9
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-slate-100
              text-slate-600
            "
          >
            <Info
              size={18}
              aria-hidden="true"
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Data Sources and Reporting Information
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Microsoft Graph coverage and
              reporting limitations
            </p>
          </div>
        </div>

        <ChevronDown
          size={18}
          aria-hidden="true"
          className="
            shrink-0
            text-slate-400
            transition-transform
            group-open:rotate-180
          "
        />
      </summary>

      <div className="border-t border-slate-100 px-5 py-5 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">
              Directory source
            </p>

            <p className="mt-2 text-sm font-semibold text-slate-800">
              Microsoft Graph
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">
              Visible departments
            </p>

            <p className="mt-2 text-sm font-semibold text-slate-800">
              {formatNumber(departmentCount)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">
              Activity reporting period
            </p>

            <p className="mt-2 text-sm font-semibold text-slate-800">
              {getReportingDays(period)} days
            </p>
          </div>
        </div>

        <ul className="mt-5 space-y-3">
          {limitations.map((limitation) => (
            <li
              key={limitation}
              className="flex items-start gap-3"
            >
              <span
                aria-hidden="true"
                className="
                  mt-1.5
                  h-1.5
                  w-1.5
                  shrink-0
                  rounded-full
                  bg-slate-400
                "
              />

              <span className="text-xs leading-5 text-slate-600">
                {limitation}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-xs font-semibold text-blue-900">
            Financial reporting
          </p>

          <p className="mt-1 text-xs leading-5 text-blue-800">
            Departmental expenditure requires
            verified license pricing and cost
            centre mappings. Financial totals
            are unavailable in this view.
          </p>
        </div>
      </div>
    </details>
  );
}

/* =========================================
   08. Main Cost Centres Component
   ========================================= */

export default function CostCentres({
  enabled = false,
  cacheScope = "disabled",
  isAdmin = false,
  allowLocalPreview = false,
}: CostCentresProps) {
  return (
    <CostCentresContent
      key={
        `${cacheScope}-${enabled}-` +
        `${isAdmin}-${allowLocalPreview}`
      }
      enabled={enabled}
      cacheScope={cacheScope}
      isAdmin={isAdmin}
      allowLocalPreview={allowLocalPreview}
    />
  );
}

/* =========================================
   09. Dashboard State and Integration
   ========================================= */

function CostCentresContent({
  enabled = false,
  cacheScope = "disabled",
  isAdmin = false,
  allowLocalPreview = false,
}: CostCentresProps) {
  const queryClient = useQueryClient();

  const explorerRef =
    useRef<HTMLDivElement>(null);

  const directoryRef =
    useRef<HTMLDivElement>(null);

  const [period, setPeriod] =
    useState<ReportingPeriod>("D90");

  const [
    selectedFilter,
    setSelectedFilter,
  ] = useState<DepartmentFilter>(
    "copilot_paid",
  );

  const [
    focusedDepartmentId,
    setFocusedDepartmentId,
  ] = useState<number | null>(null);

  const [
    selectedDepartmentId,
    setSelectedDepartmentId,
  ] = useState<number | null>(null);

  const [
    selectedEmployee,
    setSelectedEmployee,
  ] = useState<SelectedEmployee | null>(
    null,
  );

  /* =======================================
     Query Configuration
     ======================================= */

  const queryOptions =
    useMemo<CostCentresQueryOptions>(
      () => ({
        enabled,

        cacheScope,

        isAdmin,

        allowLocalPreview,
      }),
      [
        enabled,
        cacheScope,
        isAdmin,
        allowLocalPreview,
      ],
    );

  const access =
    useCostCentresAccess(queryOptions);

  const overviewQuery =
    useCostCentresOverview(
      period,
      queryOptions,
    );

  const overview = overviewQuery.data;

  // Resolve the search result against the current authorized overview.
  const searchLocation = useSearchLocation();
  const handledSearch = useRef<string | null>(null);
  useEffect(() => {
    const id: unknown = searchLocation.state?.searchDepartmentId;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0 ||
        !access.canViewOverview || !overview ||
        handledSearch.current === searchLocation.key ||
        !overview.departments.some(item => item.id === id)) return;
    handledSearch.current = searchLocation.key;
    setSelectedEmployee(null);
    setSelectedDepartmentId(access.canViewEmployees ? id : null);
    setFocusedDepartmentId(access.canViewEmployees ? null : id);
    if (!access.canViewEmployees) {
      window.requestAnimationFrame(() => explorerRef.current?.scrollIntoView({block: "start"}));
    }
  }, [searchLocation, overview, access.canViewOverview, access.canViewEmployees]);

  /* =======================================
     Selected Department Resolution
     ======================================= */

  const selectedDepartment = useMemo(
    () => {
      if (
        !overview ||
        selectedDepartmentId === null ||
        !access.canViewEmployees
      ) {
        return null;
      }

      return findDepartmentById(
        overview.departments,
        selectedDepartmentId,
      );
    },
    [
      overview,
      selectedDepartmentId,
      access.canViewEmployees,
    ],
  );

  /* =======================================
     Automatic Directory Scrolling
     ======================================= */

  useEffect(() => {
    if (
      selectedDepartmentId === null ||
      !access.canViewEmployees
    ) {
      return;
    }

    const frame =
      window.requestAnimationFrame(() => {
        const reduceMotion =
          window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;

        directoryRef.current?.scrollIntoView({
          behavior: reduceMotion
            ? "auto"
            : "smooth",

          block: "start",
        });
      });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [
    selectedDepartmentId,
    access.canViewEmployees,
  ]);

  /* =======================================
     Clear Restricted Selection on Expiry
     ======================================= */

  useEffect(() => {
    if (!access.canViewEmployees) {
      setSelectedEmployee(null);

      setSelectedDepartmentId(null);
    }
  }, [access.canViewEmployees]);

  /* =======================================
     Department Selection
     ======================================= */

  function handleDepartmentSelect(
    department: DepartmentViewModel,
  ) {
    if (
      !access.canViewEmployees ||
      !overview
    ) {
      return;
    }

    const validDepartment =
      findDepartmentById(
        overview.departments,
        department.id,
      );

    if (!validDepartment) {
      return;
    }

    setSelectedEmployee(null);

    setSelectedDepartmentId(
      validDepartment.id,
    );

    if (
      selectedDepartmentId ===
      validDepartment.id
    ) {
      directoryRef.current?.scrollIntoView({
        behavior: "smooth",

        block: "start",
      });
    }
  }

  /* =======================================
     Employee Selection
     ======================================= */

  function handleEmployeeSelect(
    employee: EmployeeViewModel,
  ) {
    if (
      !selectedDepartment ||
      !access.canViewEmployees ||
      employee.reportingPeriod !== period
    ) {
      return;
    }

    const employeeData =
      queryClient.getQueryData<EmployeeDirectoryData>(
        costCentreQueryKeys.employees(
          cacheScope.trim(),
          selectedDepartment.id,
          period,
        ),
      );

    if (
      !employeeData ||
      employeeData.departmentId !==
        selectedDepartment.id ||
      employeeData.reportingPeriod !== period ||
      !employeeData.employees.includes(employee)
    ) {
      return;
    }

    setSelectedEmployee({
      employee,

      departmentId:
        selectedDepartment.id,

      period,

      reportRefreshDate:
        employeeData.reportRefreshDate,

      cacheScope,
    });
  }

  /* =======================================
     Close Employee Directory
     ======================================= */

  function handleCloseDirectory() {
    setSelectedEmployee(null);

    setSelectedDepartmentId(null);

    window.requestAnimationFrame(() => {
      explorerRef.current?.scrollIntoView({
        behavior: "smooth",

        block: "start",
      });
    });
  }

  /* =======================================
     Change Product Filter
     ======================================= */

  function handleFilterChange(
    filter: DepartmentFilter,
  ) {
    setSelectedFilter(filter);

    setSelectedDepartmentId(null);

    setSelectedEmployee(null);
  }

  /* =======================================
     Change Reporting Period
     ======================================= */

  function handlePeriodChange(
    nextPeriod: ReportingPeriod,
  ) {
    if (nextPeriod === period) {
      return;
    }

    setSelectedEmployee(null);

    setSelectedDepartmentId(null);

    setPeriod(nextPeriod);
  }

  /* =======================================
     Manual Refresh
     ======================================= */

  function handleRefresh() {
    if (
      !access.canViewOverview ||
      overviewQuery.isFetching
    ) {
      return;
    }

    setSelectedEmployee(null);

    setSelectedDepartmentId(null);

    void overviewQuery.refetch();
  }

  /* =======================================
     Access Control
     ======================================= */

  const focusedDepartmentVisible =
    !access.canViewEmployees &&
    focusedDepartmentId !== null &&
    (
      overview?.departments.some(
        (department) =>
          department.id === focusedDepartmentId,
      ) ?? false
    );

  if (!access.canViewOverview) {
    return <AccessRestricted />;
  }

  /* =======================================
     Main Dashboard Layout
     ======================================= */

  return (
    <div
      className="
        min-w-0
        space-y-5
        pb-8
      "
    >
      {/* Dashboard Header */}

      <DashboardHeader
        period={period}
        snapshotDate={
          overview?.snapshotDate ?? null
        }
        isRefreshing={
          overviewQuery.isFetching
        }
        onPeriodChange={
          handlePeriodChange
        }
        onRefresh={handleRefresh}
      />

      {/* Error State */}

      {overviewQuery.isError ? (
        <OverviewError
          onRetry={handleRefresh}
          isFetching={
            overviewQuery.isFetching
          }
        />
      ) : (
        <>
          {/* Interactive KPI Cards */}

          <CostCentreKpiCards
            kpis={overview?.kpis ?? null}
            selectedFilter={selectedFilter}
            onFilterChange={
              handleFilterChange
            }
            isLoading={
              overviewQuery.isPending
            }
          />


          

          {/* Department Explorer */}

          <div
            ref={explorerRef}
            className="scroll-mt-24"
          >
            {focusedDepartmentVisible && (
              <div
                className="
                  mb-4 flex flex-wrap items-center
                  justify-between gap-3
                "
              >
                <p
                  className="text-sm font-medium text-slate-700"
                  role="status"
                >
                  Selected department
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setFocusedDepartmentId(null)
                  }
                  className="
                    inline-flex items-center
                    rounded-lg border border-teal-200
                    bg-teal-50 px-4 py-2
                    text-xs font-semibold text-teal-700
                    cursor-pointer
                    transition-colors
                    hover:bg-teal-100
                    focus-visible:outline-2
                    focus-visible:outline-teal-600
                  "
                >
                  Show all departments
                </button>
              </div>
            )}

            <DepartmentExplorer
              departments={
                focusedDepartmentVisible
                  ? (overview?.departments ?? []).filter(
                      (department) =>
                        department.id === focusedDepartmentId,
                    )
                  : overview?.departments ?? []
              }
              selectedFilter={selectedFilter}
              selectedDepartmentId={
                access.canViewEmployees
                  ? selectedDepartmentId
                  : focusedDepartmentVisible
                    ? focusedDepartmentId
                    : null
              }
              onFilterChange={(filter) => {
                setFocusedDepartmentId(null);
                handleFilterChange(filter);
              }}
              onDepartmentSelect={(department) => {
                if (
                  !access.canViewOverview ||
                  !overview?.departments.some(
                    (item) => item.id === department.id,
                  )
                ) {
                  return;
                }

                if (access.canViewEmployees) {
                  handleDepartmentSelect(department);
                  return;
                }

                setFocusedDepartmentId(
                  (previous) =>
                    previous === department.id
                      ? null
                      : department.id,
                );
              }}
              isLoading={overviewQuery.isPending}
              canSelectDepartment={
                access.canViewOverview &&
                !overviewQuery.isPending &&
                !overviewQuery.isError
              }
            />
          </div>

          {/* Employee Directory */}

          {selectedDepartment &&
            access.canViewEmployees && (
              <div
                ref={directoryRef}
                className="
                  min-w-0
                  scroll-mt-24
                  space-y-4
                "
              >
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      explorerRef.current
                        ?.scrollIntoView({
                          behavior: "smooth",

                          block: "start",
                        });
                    }}
                    className="
                      inline-flex
                      items-center
                      gap-2
                      rounded-lg
                      border
                      border-slate-200
                      bg-white
                      px-4
                      py-2
                      text-xs
                      font-medium
                      text-slate-600
                      shadow-sm
                      transition-colors
                      hover:bg-slate-50
                      hover:text-blue-700
                    "
                  >
                    <ArrowUp
                      size={15}
                      aria-hidden="true"
                    />

                    Back to departments
                  </button>
                </div>

                <EmployeeDirectory
                  key={
                    `${cacheScope}-` +
                    `${selectedDepartment.id}-` +
                    `${period}`
                  }
                  department={
                    selectedDepartment
                  }
                  period={period}
                  queryOptions={queryOptions}
                  onClose={handleCloseDirectory}
                  onEmployeeSelect={
                    handleEmployeeSelect
                  }
                />
              </div>
            )}

          {/* Employee Details Slide-out Panel */}

          {selectedEmployee &&
            selectedDepartment &&
            access.canViewEmployees &&
            selectedEmployee.departmentId ===
              selectedDepartment.id &&
            selectedEmployee.period === period &&
            selectedEmployee.cacheScope ===
              cacheScope && (
              <EmployeeDetailsPanel
                employee={
                  selectedEmployee.employee
                }
                department={
                  selectedDepartment
                }
                reportRefreshDate={
                  selectedEmployee
                    .reportRefreshDate
                }
                onClose={() =>
                  setSelectedEmployee(null)
                }
              />
            )}

          {/* Reporting Information */}

          {overview && (
            <DataSourceInformation
              limitations={
                overview.sourceLimitations
              }
              period={period}
              departmentCount={
                overview.kpis.totalDepartments
              }
            />
          )}
        </>
      )}
    </div>
  );
}