import {
  useMemo,
  useState,
} from "react";

import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  LockKeyhole,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  DepartmentViewModel,
  EmployeeActivityFilter,
  EmployeeDirectoryData,
  EmployeeFilters,
  EmployeeLicenseFilter,
  EmployeeSort,
  EmployeeViewModel,
  ReportingPeriod,
  UsageFrequency,
} from "../costCentres.types";

import {
  DEFAULT_EMPLOYEE_FILTERS,
  EMPLOYEE_PAGE_SIZE,
  filterEmployees,
  formatDate,
  formatNumber,
  formatPercentage,
  getAvatarColor,
  getEmployeeDisplayName,
  getReportingDays,
  paginate,
} from "../costCentres.utils";

import {
  useCostCentresAccess,
  useDepartmentEmployees,
} from "../hooks/useCostCentres";

import type {
  CostCentresQueryOptions,
} from "../hooks/useCostCentres";

import {
  EmployeeLicenseBadge,
} from "./EmployeeLicenseBadges";

import UsageFrequencyIndicator
  from "./UsageFrequencyIndicator";

/* =========================================
   AI Usage Pulse
   Cost Centres - Employee Directory
   ========================================= */

interface EmployeeDirectoryProps {
  readonly department: DepartmentViewModel;

  readonly period: ReportingPeriod;

  readonly queryOptions:
    CostCentresQueryOptions;

  readonly onClose: () => void;

  readonly onEmployeeSelect?: (
    employee: EmployeeViewModel,
  ) => void;
}

/* =========================================
   01. Filter Configuration
   ========================================= */

const LICENSE_FILTERS: readonly {
  value: EmployeeLicenseFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All licenses",
  },
  {
    value: "copilot_paid",
    label: "Copilot Paid",
  },
  {
    value: "teams_premium",
    label: "Teams Premium",
  },
  {
    value: "both",
    label: "Both products",
  },
  {
    value: "any_premium",
    label: "Any premium",
  },
  {
    value: "no_premium",
    label: "No premium",
  },
  {
    value: "unavailable",
    label: "License unavailable",
  },
];

const ACTIVITY_FILTERS: readonly {
  value: EmployeeActivityFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All activity",
  },
  {
    value: "active",
    label: "Active",
  },
  {
    value: "inactive",
    label: "Inactive",
  },
  {
    value: "unavailable",
    label: "Unavailable",
  },
];

const FREQUENCY_FILTERS: readonly {
  value: UsageFrequency | "all";
  label: string;
}[] = [
  {
    value: "all",
    label: "All frequencies",
  },
  {
    value: "very_high",
    label: "Very High",
  },
  {
    value: "high",
    label: "High",
  },
  {
    value: "moderate",
    label: "Moderate",
  },
  {
    value: "low",
    label: "Low",
  },
  {
    value: "inactive",
    label: "Inactive",
  },
  {
    value: "unavailable",
    label: "Unavailable",
  },
];

const SORT_OPTIONS: readonly {
  value: EmployeeSort;
  label: string;
}[] = [
  {
    value: "name_asc",
    label: "Name A–Z",
  },
  {
    value: "name_desc",
    label: "Name Z–A",
  },
  {
    value: "active_days_desc",
    label: "Most active days",
  },
  {
    value: "prompts_desc",
    label: "Most prompts",
  },
  {
    value: "last_activity_desc",
    label: "Recent activity",
  },
];

/* =========================================
   02. Reusable Select Filter
   ========================================= */

interface SelectFilterProps<T extends string> {
  readonly label: string;

  readonly value: T;

  readonly options: readonly {
    value: T;
    label: string;
  }[];

  readonly onChange: (
    value: T,
  ) => void;
}

function SelectFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: SelectFilterProps<T>) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => {
        const selected = options.find(
          (option) =>
            option.value ===
            event.target.value,
        );

        if (selected) {
          onChange(selected.value);
        }
      }}
      className="
        h-10
        min-w-0
        rounded-xl
        border
        border-slate-200
        bg-white
        px-3
        text-xs
        font-medium
        text-slate-700
        transition-colors
        focus:border-blue-400
        focus:outline-none
        focus:ring-2
        focus:ring-blue-100
      "
    >
      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}

/* =========================================
   03. Employee Summary Card
   ========================================= */

interface SummaryCardProps {
  readonly title: string;

  readonly value: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconBackground: string;

  readonly iconColor: string;
}

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconBackground,
  iconColor,
}: SummaryCardProps) {
  return (
    <div
      className="
        min-w-0
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
        transition-shadow
        hover:shadow-sm
      "
    >
      <div className="flex items-center gap-3">
        <div
          className={`
            flex
            h-9
            w-9
            shrink-0
            items-center
            justify-center
            rounded-xl
            ${iconBackground}
          `}
        >
          <Icon
            size={18}
            strokeWidth={1.9}
            aria-hidden="true"
            className={iconColor}
          />
        </div>

        <p className="text-xs font-medium text-slate-600">
          {title}
        </p>
      </div>

      <p
        className="
          mt-4
          text-2xl
          font-bold
          tracking-tight
          text-slate-900
          tabular-nums
        "
      >
        {value}
      </p>

      <p className="mt-1 text-[11px] leading-4 text-slate-500">
        {description}
      </p>
    </div>
  );
}

/* =========================================
   04. Department Employee Statistics
   ========================================= */

function EmployeeStatistics({
  data,
}: {
  readonly data: EmployeeDirectoryData;
}) {
  const summary = data.summary;

  return (
    <div
      className="
        grid
        grid-cols-1
        gap-4
        sm:grid-cols-2
        xl:grid-cols-3
        2xl:grid-cols-5
      "
    >
      <SummaryCard
        title="Total Employees"
        value={formatNumber(
          summary.totalEmployees,
        )}
        description="Enabled directory members"
        icon={Users}
        iconBackground="bg-blue-50"
        iconColor="text-blue-600"
      />

      <SummaryCard
        title="Copilot Paid"
        value={formatNumber(
          summary.copilotPaidEmployees,
        )}
        description="Confirmed license assignments"
        icon={Sparkles}
        iconBackground="bg-violet-50"
        iconColor="text-violet-600"
      />

      <SummaryCard
        title="Teams Premium"
        value={formatNumber(
          summary.teamsPremiumEmployees,
        )}
        description="Confirmed license assignments"
        icon={Video}
        iconBackground="bg-indigo-50"
        iconColor="text-indigo-600"
      />

      <SummaryCard
        title="Recorded Active"
        value={formatNumber(
          summary.activeEmployees,
        )}
        description="Employees with Copilot activity"
        icon={Activity}
        iconBackground="bg-emerald-50"
        iconColor="text-emerald-600"
      />

      <SummaryCard
        title="Activity Coverage"
        value={formatPercentage(
          summary.activityCoveragePercentage,
        )}
        description="Employees with reported active days"
        icon={CalendarDays}
        iconBackground="bg-cyan-50"
        iconColor="text-cyan-600"
      />
    </div>
  );
}

/* =========================================
   05. Activity Coverage Breakdown
   ========================================= */

function ActivityCoverage({
  data,
}: {
  readonly data: EmployeeDirectoryData;
}) {
  const summary = data.summary;

  const total = summary.totalEmployees;

  if (total === 0) {
    return null;
  }

  const activeWidth =
    (summary.activeEmployees / total) * 100;

  const inactiveWidth =
    (summary.inactiveEmployees / total) * 100;

  const unavailableWidth =
    (summary.unavailableEmployees / total) * 100;

  return (
    <section
      aria-label="Copilot activity reporting coverage"
      className="
        rounded-2xl
        border
        border-slate-200
        bg-slate-50/60
        p-5
      "
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-slate-800">
            Copilot Activity Coverage
          </h4>

          <p className="mt-1 text-xs text-slate-500">
            Reporting availability across
            directory members.
          </p>
        </div>

        <div className="text-right">
          <p className="text-lg font-bold text-emerald-700">
            {formatPercentage(
              summary.activityRateAmongReported,
            )}
          </p>

          <p className="text-[11px] text-slate-500">
            Active among reported employees
          </p>
        </div>
      </div>

      {/* Activity Distribution */}

      <div
        aria-hidden="true"
        className="
          mt-5
          flex
          h-3
          w-full
          overflow-hidden
          rounded-full
          bg-slate-200
        "
      >
        <div
          className="h-full bg-emerald-500"
          style={{
            width: `${activeWidth}%`,
          }}
        />

        <div
          className="h-full bg-rose-400"
          style={{
            width: `${inactiveWidth}%`,
          }}
        />

        <div
          className="h-full bg-slate-300"
          style={{
            width: `${unavailableWidth}%`,
          }}
        />
      </div>

      {/* Activity Legend */}

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />

          <span className="text-xs text-slate-600">
            Active
          </span>

          <span className="text-xs font-semibold text-slate-900">
            {formatNumber(
              summary.activeEmployees,
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />

          <span className="text-xs text-slate-600">
            Inactive
          </span>

          <span className="text-xs font-semibold text-slate-900">
            {formatNumber(
              summary.inactiveEmployees,
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />

          <span className="text-xs text-slate-600">
            Unavailable
          </span>

          <span className="text-xs font-semibold text-slate-900">
            {formatNumber(
              summary.unavailableEmployees,
            )}
          </span>
        </div>
      </div>

      {summary.unavailableEmployees > 0 && (
        <div className="mt-4 flex items-start gap-2">
          <CircleHelp
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-slate-400"
          />

          <p className="text-xs leading-5 text-slate-500">
            Employees without matched activity
            reports are excluded from the
            reported activity rate.
          </p>
        </div>
      )}
    </section>
  );
}

/* =========================================
   06. Employee Avatar
   ========================================= */

function EmployeeAvatar({
  employee,
}: {
  readonly employee: EmployeeViewModel;
}) {
  const avatarColor = getAvatarColor(
    employee.displayName,
  );

  return (
    <div
      aria-hidden="true"
      className={`
        flex
        h-10
        w-10
        shrink-0
        items-center
        justify-center
        rounded-full
        text-xs
        font-bold
        ${avatarColor}
      `}
    >
      {employee.initials}
    </div>
  );
}

/* =========================================
   07. Employee Table Row
   ========================================= */

interface EmployeeRowProps {
  readonly employee: EmployeeViewModel;

  readonly onSelect:
    | ((employee: EmployeeViewModel) => void)
    | undefined;
}

function EmployeeRow({
  employee,
  onSelect,
}: EmployeeRowProps) {
  const displayName =
    getEmployeeDisplayName(
      employee.displayName,
    );

  const days = getReportingDays(
    employee.reportingPeriod,
  );

  return (
    <tr
      className="
        group
        border-b
        border-slate-100
        bg-white
        transition-colors
        last:border-b-0
        hover:bg-blue-50/40
      "
    >
      {/* Employee Name */}

      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <EmployeeAvatar
            employee={employee}
          />

          <div className="min-w-0">
            {onSelect ? (
              <button
                type="button"
                onClick={() =>
                  onSelect(employee)
                }
                className="
                  text-left
                  text-sm
                  font-semibold
                  text-slate-800
                  hover:text-blue-600
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-blue-500
                "
              >
                {displayName}
              </button>
            ) : (
              <p className="text-sm font-semibold text-slate-800">
                {displayName}
              </p>
            )}

            <p className="mt-1 text-[11px] text-slate-500">
              {employee.hasBothProducts === true
                ? "Both premium products"
                : employee.hasAnyPremium === true
                  ? "Premium license assigned"
                  : employee.hasAnyPremium === false
                    ? "No premium license"
                    : "License status unavailable"}
            </p>
          </div>
        </div>
      </td>

      {/* Copilot Paid */}

      <td className="px-4 py-4">
        <EmployeeLicenseBadge
          product="copilot_paid"
          status={employee.copilotPaid}
          compact
        />
      </td>

      {/* Teams Premium */}

      <td className="px-4 py-4">
        <EmployeeLicenseBadge
          product="teams_premium"
          status={employee.teamsPremium}
          compact
        />
      </td>

      {/* Active Days */}

      <td className="px-4 py-4">
        {employee.activeDays !== null ? (
          <div className="whitespace-nowrap">
            <span className="text-sm font-semibold tabular-nums text-slate-800">
              {formatNumber(
                employee.activeDays,
              )}
            </span>

            <span className="text-xs text-slate-400">
              {" / "}
              {days}
            </span>
          </div>
        ) : (
          <span
            className="text-sm text-slate-400"
            title="Active days unavailable"
          >
            —
          </span>
        )}
      </td>

      {/* Prompts */}

      <td className="px-4 py-4">
        <span
          className={`
            text-sm
            font-semibold
            tabular-nums
            ${
              employee.totalPrompts === null
                ? "text-slate-400"
                : "text-slate-800"
            }
          `}
        >
          {formatNumber(
            employee.totalPrompts,
          )}
        </span>
      </td>

      {/* Usage Frequency */}

      <td className="px-4 py-4">
        <UsageFrequencyIndicator
          activeDays={employee.activeDays}
          period={employee.reportingPeriod}
          compact
          showPercentage={false}
          showActiveDays={false}
        />
      </td>

      {/* Last Activity */}

      <td className="whitespace-nowrap px-4 py-4">
        <span
          className={`
            text-xs
            ${
              employee.lastActivityDate
                ? "text-slate-700"
                : "text-slate-400"
            }
          `}
        >
          {formatDate(
            employee.lastActivityDate,
          )}
        </span>
      </td>

      {/* Employee Details */}

      {onSelect && (
        <td className="px-4 py-4 text-right">
          <button
            type="button"
            onClick={() =>
              onSelect(employee)
            }
            aria-label={`View details for ${displayName}`}
            title="View employee details"
            className="
              inline-flex
              h-9
              w-9
              items-center
              justify-center
              rounded-lg
              border
              border-slate-200
              bg-white
              text-slate-400
              transition-colors
              hover:border-blue-200
              hover:bg-blue-50
              hover:text-blue-600
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
            "
          >
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </button>
        </td>
      )}
    </tr>
  );
}

/* =========================================
   08. Employee Directory Loading
   ========================================= */

function DirectoryLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="space-y-5"
    >
      <div className="flex items-center gap-3">
        <RefreshCw
          size={18}
          className="animate-spin text-blue-600"
          aria-hidden="true"
        />

        <p className="text-sm font-medium text-slate-600">
          Loading employee and license information...
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from(
          { length: 5 },
          (_, index) => (
            <div
              key={index}
              className="
                h-28
                animate-pulse
                rounded-2xl
                bg-slate-100
              "
            />
          ),
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 p-5">
        {Array.from(
          { length: 6 },
          (_, index) => (
            <div
              key={index}
              className="
                flex
                animate-pulse
                items-center
                gap-5
                border-b
                border-slate-100
                py-4
                last:border-b-0
              "
            >
              <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100" />

              <div className="h-4 w-40 rounded bg-slate-100" />

              <div className="h-4 flex-1 rounded bg-slate-100" />

              <div className="h-4 w-20 rounded bg-slate-100" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/* =========================================
   09. Employee Directory Content
   ========================================= */

interface DirectoryContentProps {
  readonly data: EmployeeDirectoryData;

  readonly onEmployeeSelect:
    | ((employee: EmployeeViewModel) => void)
    | undefined;
}

function DirectoryContent({
  data,
  onEmployeeSelect,
}: DirectoryContentProps) {
  const [filters, setFilters] =
    useState<EmployeeFilters>(
      DEFAULT_EMPLOYEE_FILTERS,
    );

  const [currentPage, setCurrentPage] =
    useState(1);

  const filteredEmployees = useMemo(
    () =>
      filterEmployees(
        data.employees,
        filters,
      ),
    [data.employees, filters],
  );

  const result = useMemo(
    () =>
      paginate(
        filteredEmployees,
        currentPage,
        EMPLOYEE_PAGE_SIZE,
      ),
    [
      filteredEmployees,
      currentPage,
    ],
  );

  const { items, pagination } = result;

  function updateFilters(
    changes: Partial<EmployeeFilters>,
  ) {
    setFilters((previous) => ({
      ...previous,
      ...changes,
    }));

    setCurrentPage(1);
  }

  function resetFilters() {
    setFilters(DEFAULT_EMPLOYEE_FILTERS);

    setCurrentPage(1);
  }

  const hasFilters =
    filters.search.trim().length > 0 ||
    filters.licenseFilter !== "all" ||
    filters.activityFilter !== "all" ||
    filters.frequencyFilter !== "all" ||
    filters.sortBy !== "name_asc";

  return (
    <div className="space-y-6">

      {/* Department statistics */}

      <EmployeeStatistics data={data} />

      {/* Activity coverage */}

      <ActivityCoverage data={data} />

      {/* Directory heading */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Employee Directory
          </h3>

          <p
            aria-live="polite"
            className="mt-1 text-xs text-slate-500"
          >
            {formatNumber(
              filteredEmployees.length,
            )}{" "}
            of{" "}
            {formatNumber(
              data.employees.length,
            )}{" "}
            employees
          </p>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="
              rounded-lg
              px-3
              py-2
              text-xs
              font-medium
              text-blue-600
              hover:bg-blue-50
            "
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Search */}

      <div className="flex flex-col gap-3 xl:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            size={17}
            aria-hidden="true"
            className="
              pointer-events-none
              absolute
              left-3.5
              top-1/2
              -translate-y-1/2
              text-slate-400
            "
          />

          <input
            type="search"
            value={filters.search}
            placeholder="Search employee name..."
            aria-label="Search employee name"
            autoComplete="off"
            onChange={(event) =>
              updateFilters({
                search: event.target.value,
              })
            }
            className="
              h-10
              w-full
              rounded-xl
              border
              border-slate-200
              bg-slate-50
              pl-10
              pr-4
              text-sm
              text-slate-800
              placeholder:text-slate-400
              focus:border-blue-400
              focus:bg-white
              focus:outline-none
              focus:ring-2
              focus:ring-blue-100
            "
          />
        </div>

        {/* Employee Filters */}

        <div
          className="
            grid
            min-w-0
            grid-cols-1
            gap-3
            sm:grid-cols-2
            lg:grid-cols-4
          "
        >
          <SelectFilter
            label="Filter by license"
            value={filters.licenseFilter}
            options={LICENSE_FILTERS}
            onChange={(value) =>
              updateFilters({
                licenseFilter: value,
              })
            }
          />

          <SelectFilter
            label="Filter by activity"
            value={filters.activityFilter}
            options={ACTIVITY_FILTERS}
            onChange={(value) =>
              updateFilters({
                activityFilter: value,
              })
            }
          />

          <SelectFilter
            label="Filter by frequency"
            value={filters.frequencyFilter}
            options={FREQUENCY_FILTERS}
            onChange={(value) =>
              updateFilters({
                frequencyFilter: value,
              })
            }
          />

          <SelectFilter
            label="Sort employees"
            value={filters.sortBy}
            options={SORT_OPTIONS}
            onChange={(value) =>
              updateFilters({
                sortBy: value,
              })
            }
          />
        </div>
      </div>

      {/* Employee Table */}

      {items.length > 0 ? (
        <div
          className="
            overflow-x-auto
            rounded-2xl
            border
            border-slate-200
          "
        >
          <table
            className="
              w-full
              min-w-[1080px]
              border-collapse
              text-left
            "
          >
            <caption className="sr-only">
              Employee licenses and recorded
              Microsoft Copilot activity
            </caption>

            <thead className="bg-slate-50">
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th
                  scope="col"
                  className="px-5 py-4"
                >
                  Employee
                </th>

                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-4"
                >
                  Copilot Paid
                </th>

                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-4"
                >
                  Teams Premium
                </th>

                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-4"
                >
                  Active Days
                </th>

                <th
                  scope="col"
                  className="px-4 py-4"
                >
                  Prompts
                </th>

                <th
                  scope="col"
                  className="px-4 py-4"
                >
                  Frequency
                </th>

                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-4"
                >
                  Last Activity
                </th>

                {onEmployeeSelect && (
                  <th
                    scope="col"
                    className="px-4 py-4 text-right"
                  >
                    Details
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {items.map((employee, index) => (
                <EmployeeRow
                  key={
                    `${data.departmentId}-` +
                    `${pagination.startIndex + index}`
                  }
                  employee={employee}
                  onSelect={onEmployeeSelect}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className="
            rounded-2xl
            border
            border-dashed
            border-slate-200
            bg-slate-50/50
            px-6
            py-14
            text-center
          "
        >
          <Users
            size={38}
            aria-hidden="true"
            className="mx-auto text-slate-300"
          />

          <h4 className="mt-4 text-base font-semibold text-slate-800">
            {data.employees.length === 0
              ? "No employees available"
              : "No matching employees"}
          </h4>

          <p className="mt-2 text-sm text-slate-500">
            {data.employees.length === 0
              ? "No enabled directory members were returned for this department."
              : "Try another search or change your filters."}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="
                mt-5
                rounded-lg
                bg-blue-50
                px-4
                py-2
                text-sm
                font-medium
                text-blue-700
                hover:bg-blue-100
              "
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Pagination */}

      {pagination.totalRecords > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Showing{" "}
            <span className="font-semibold text-slate-800">
              {pagination.startIndex}–
              {pagination.endIndex}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-slate-800">
              {formatNumber(
                pagination.totalRecords,
              )}
            </span>{" "}
            employees
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous employee page"
              disabled={
                !pagination.hasPreviousPage
              }
              onClick={() =>
                setCurrentPage(
                  pagination.currentPage - 1,
                )
              }
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-lg
                border
                border-slate-200
                text-slate-600
                hover:bg-slate-50
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              <ChevronLeft size={17} />
            </button>

            <span className="text-xs font-medium text-slate-600">
              Page {pagination.currentPage} of{" "}
              {pagination.totalPages}
            </span>

            <button
              type="button"
              aria-label="Next employee page"
              disabled={!pagination.hasNextPage}
              onClick={() =>
                setCurrentPage(
                  pagination.currentPage + 1,
                )
              }
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-lg
                border
                border-slate-200
                text-slate-600
                hover:bg-slate-50
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}

      {/* Data Source Information */}

      <div
        className="
          rounded-xl
          border
          border-slate-200
          bg-slate-50
          p-4
        "
      >
        <div className="flex items-start gap-3">
          <CircleHelp
            size={17}
            className="mt-0.5 shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-700">
              About this data
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              License assignments reflect
              directory information. Activity
              metrics reflect the selected
              Microsoft 365 Copilot reporting
              period.
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Frequency indicators describe
              recorded activity across calendar
              days. They do not measure employee
              productivity.
            </p>

            {data.sourceLimitations.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {data.sourceLimitations.map(
                  (limitation) => (
                    <li
                      key={limitation}
                      className="text-xs leading-5 text-slate-500"
                    >
                      {limitation}
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   10. Main Employee Directory Component
   ========================================= */

export default function EmployeeDirectory({
  department,
  period,
  queryOptions,
  onClose,
  onEmployeeSelect,
}: EmployeeDirectoryProps) {
  const access =
    useCostCentresAccess(queryOptions);

  const employeeQuery =
    useDepartmentEmployees(
      access.canViewEmployees
        ? department.id
        : null,
      period,
      queryOptions,
    );

  const data = employeeQuery.data;

  const validResponse =
    data !== undefined &&
    data.departmentId === department.id &&
    data.reportingPeriod === period;

  return (
    <section
      aria-label="Selected department employees"
      className="
        min-w-0
        overflow-hidden
        rounded-2xl
        border
        border-slate-200
        bg-white
        shadow-sm
      "
    >
      {/* Department Header */}

      <div
        className="
          flex
          flex-wrap
          items-start
          justify-between
          gap-4
          border-b
          border-slate-200
          bg-slate-50/70
          px-5
          py-5
          sm:px-6
        "
      >
        <div className="flex min-w-0 items-start gap-4">
          <div
            className="
              flex
              h-12
              w-12
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-blue-100
              text-blue-700
            "
          >
            <Building2
              size={23}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <p
              className="
                text-[10px]
                font-semibold
                uppercase
                tracking-wider
                text-blue-600
              "
            >
              Selected Department
            </p>

            <h2
              className="
                mt-1
                break-words
                text-xl
                font-bold
                tracking-tight
                text-slate-900
              "
            >
              {department.name}
            </h2>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarDays
                  size={14}
                  aria-hidden="true"
                />

                Last {getReportingDays(period)} days
              </span>

              {access.canViewEmployees &&
                validResponse &&
                data?.reportRefreshDate && (
                  <span className="text-xs text-slate-500">
                    Report refreshed{" "}
                    {formatDate(
                      data.reportRefreshDate,
                    )}
                  </span>
                )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {access.canViewEmployees && (
            <button
              type="button"
              onClick={() => {
                void employeeQuery.refetch();
              }}
              disabled={employeeQuery.isFetching}
              aria-label="Refresh employee directory"
              title="Refresh employee directory"
              className="
                inline-flex
                h-10
                items-center
                gap-2
                rounded-xl
                border
                border-slate-200
                bg-white
                px-3
                text-xs
                font-medium
                text-slate-600
                transition-colors
                hover:bg-slate-100
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              <RefreshCw
                size={15}
                aria-hidden="true"
                className={
                  employeeQuery.isFetching
                    ? "animate-spin"
                    : ""
                }
              />

              Refresh
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee directory"
            title="Close employee directory"
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-xl
              border
              border-slate-200
              bg-white
              text-slate-500
              transition-colors
              hover:bg-slate-100
              hover:text-slate-800
            "
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Directory Body */}

      <div className="p-5 sm:p-6">
        {!access.canViewEmployees ? (
          <div
            role="status"
            className="
              rounded-2xl
              border
              border-amber-200
              bg-amber-50
              px-6
              py-12
              text-center
            "
          >
            <LockKeyhole
              size={32}
              aria-hidden="true"
              className="mx-auto text-amber-600"
            />

            <h3 className="mt-4 text-base font-semibold text-amber-900">
              Employee access restricted
            </h3>

            <p className="mt-2 text-sm text-amber-700">
              An authorized employee directory
              session is required.
            </p>
          </div>
        ) : employeeQuery.isPending ? (
          <DirectoryLoading />
        ) : employeeQuery.isError ||
          !validResponse ||
          !data ? (
          <div
            role="alert"
            className="
              rounded-2xl
              border
              border-rose-200
              bg-rose-50
              px-6
              py-12
              text-center
            "
          >
            <AlertCircle
              size={32}
              aria-hidden="true"
              className="mx-auto text-rose-500"
            />

            <h3 className="mt-4 text-base font-semibold text-rose-900">
              Unable to load employee information
            </h3>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-rose-700">
              The employee directory could not
              be retrieved. Check your session,
              employee access and backend
              connection.
            </p>

            <button
              type="button"
              disabled={employeeQuery.isFetching}
              onClick={() => {
                void employeeQuery.refetch();
              }}
              className="
                mt-5
                inline-flex
                items-center
                gap-2
                rounded-xl
                bg-white
                px-4
                py-2.5
                text-sm
                font-medium
                text-rose-700
                shadow-sm
                hover:bg-rose-100
                disabled:opacity-50
              "
            >
              <RefreshCw
                size={15}
                aria-hidden="true"
              />

              Try again
            </button>
          </div>
        ) : (
          <DirectoryContent
            key={
              `${department.id}-${period}-` +
              `${queryOptions.cacheScope ?? ""}`
            }
            data={data}
            onEmployeeSelect={
              onEmployeeSelect
            }
          />
        )}
      </div>
    </section>
  );
}