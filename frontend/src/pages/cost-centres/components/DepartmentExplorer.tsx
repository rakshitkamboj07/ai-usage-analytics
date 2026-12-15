import {
  useMemo,
  useState,
} from "react";

import {
  ArrowRight,
  Building2,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  Video,
  X,
} from "lucide-react";

import type {
  DepartmentFilter,
  DepartmentFilters,
  DepartmentSort,
  DepartmentViewMode,
  DepartmentViewModel,
} from "../costCentres.types";

import {
  filterDepartments,
  formatNumber,
} from "../costCentres.utils";

/* =========================================
   AI Usage Pulse
   Department Explorer
   ========================================= */

interface DepartmentExplorerProps {
  readonly departments:
    readonly DepartmentViewModel[];

  readonly selectedFilter: DepartmentFilter;

  readonly selectedDepartmentId:
    number | null;

  readonly onFilterChange: (
    filter: DepartmentFilter,
  ) => void;

  readonly onDepartmentSelect: (
    department: DepartmentViewModel,
  ) => void;

  readonly isLoading?: boolean;

  readonly isError?: boolean;

  readonly employeeAccessEnabled?: boolean;
}

/* =========================================
   Filter Configuration
   ========================================= */

const PRODUCT_FILTERS: readonly {
  value: DepartmentFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All departments",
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
];

const SORT_OPTIONS: readonly {
  value: DepartmentSort;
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
    value: "copilot_desc",
    label: "Most Copilot seats",
  },
  {
    value: "teams_desc",
    label: "Most Teams seats",
  },
  {
    value: "assignments_desc",
    label: "Most assignments",
  },
];

/* =========================================
   Department Initials
   ========================================= */

function getDepartmentInitials(
  name: string,
): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "D";
  }

  if (words.length === 1) {
    return (
      words[0]?.slice(0, 2).toUpperCase() ??
      "D"
    );
  }

  return (
    (words[0]?.charAt(0) ?? "") +
    (words[1]?.charAt(0) ?? "")
  ).toUpperCase();
}

/* =========================================
   Department Avatar
   ========================================= */

const DEPARTMENT_COLORS = [
  "bg-blue-50 text-blue-700",
  "bg-violet-50 text-violet-700",
  "bg-emerald-50 text-emerald-700",
  "bg-cyan-50 text-cyan-700",
  "bg-indigo-50 text-indigo-700",
  "bg-amber-50 text-amber-700",
  "bg-pink-50 text-pink-700",
  "bg-teal-50 text-teal-700",
] as const;

function DepartmentAvatar({
  department,
}: {
  readonly department: DepartmentViewModel;
}) {
  const color =
    DEPARTMENT_COLORS[
      department.id % DEPARTMENT_COLORS.length
    ] ?? "bg-slate-100 text-slate-700";

  return (
    <div
      aria-hidden="true"
      className={`
        flex
        h-9
        w-9
        shrink-0
        items-center
        justify-center
        rounded-lg
        text-xs
        font-bold
        ${color}
      `}
    >
      {getDepartmentInitials(
        department.name,
      )}
    </div>
  );
}

/* =========================================
   Department License Status
   ========================================= */

function DepartmentStatus({
  department,
}: {
  readonly department: DepartmentViewModel;
}) {
  if (department.hasBothProducts === true) {
    return (
      <span
        className="
          inline-flex
          rounded-full
          bg-emerald-50
          px-2.5
          py-1
          text-[11px]
          font-medium
          text-emerald-700
        "
      >
        Both products
      </span>
    );
  }

  if (department.hasCopilot === true) {
    return (
      <span
        className="
          inline-flex
          rounded-full
          bg-violet-50
          px-2.5
          py-1
          text-[11px]
          font-medium
          text-violet-700
        "
      >
        Copilot Paid
      </span>
    );
  }

  if (
    department.hasTeamsPremium === true
  ) {
    return (
      <span
        className="
          inline-flex
          rounded-full
          bg-indigo-50
          px-2.5
          py-1
          text-[11px]
          font-medium
          text-indigo-700
        "
      >
        Teams Premium
      </span>
    );
  }

  if (
    department.hasAnyPremium === false
  ) {
    return (
      <span
        className="
          inline-flex
          rounded-full
          bg-slate-100
          px-2.5
          py-1
          text-[11px]
          font-medium
          text-slate-600
        "
      >
        No premium
      </span>
    );
  }

  return (
    <span
      className="
        inline-flex
        rounded-full
        bg-amber-50
        px-2.5
        py-1
        text-[11px]
        font-medium
        text-amber-700
      "
    >
      Unavailable
    </span>
  );
}

/* =========================================
   Department Grid Card
   ========================================= */

interface DepartmentCardProps {
  readonly department: DepartmentViewModel;

  readonly selected: boolean;

  readonly canOpen: boolean;

  readonly onSelect: () => void;
}

function DepartmentCard({
  department,
  selected,
  canOpen,
  onSelect,
}: DepartmentCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!canOpen}
      aria-pressed={selected}
      aria-label={`View employees in ${department.name}`}
      className={`
        group
        flex
        min-w-0
        flex-col
        rounded-xl
        border
        bg-white
        p-3.5
        text-left
        shadow-sm
        transition-all
        duration-200
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-blue-500
        ${
          selected
            ? "border-blue-400 ring-2 ring-blue-100"
            : "border-slate-200"
        }
        ${
          canOpen
            ? "cursor-pointer hover:border-blue-300 hover:shadow-md"
            : "cursor-default"
        }
      `}
    >
      {/* Department Header */}

      <div className="flex w-full items-start gap-2.5">
        <DepartmentAvatar
          department={department}
        />

        <div className="min-w-0 flex-1">
          <h3
            className="
              break-words
              text-[13px]
              font-semibold
              leading-4
              text-slate-900
            "
          >
            {department.name}
          </h3>

          <div className="mt-1">
            <DepartmentStatus
              department={department}
            />
          </div>
        </div>

        {canOpen && (
          <ArrowRight
            size={15}
            aria-hidden="true"
            className="
              mt-1
              shrink-0
              text-slate-300
              transition-colors
              group-hover:text-blue-600
            "
          />
        )}
      </div>

      {department.costCentre && (
        <p className="mt-2 text-[10px] text-slate-500">
          Cost centre {department.costCentre}
        </p>
      )}

      {department.employeeCount !== null && (
        <div className="mt-2 flex w-full justify-between text-[11px]">
          <span className="text-slate-500">
            Directory members
          </span>

          <span className="font-semibold text-slate-800">
            {formatNumber(
              department.employeeCount,
            )}
          </span>
        </div>
      )}

      {/* Compact License Information */}

      <div
        className="
          mt-3
          grid
          w-full
          grid-cols-2
          gap-2
        "
      >
        <div
          className="
            rounded-lg
            border
            border-violet-100
            bg-violet-50/70
            px-2.5
            py-2
          "
        >
          <div className="flex items-center gap-1">
            <Sparkles
              size={12}
              aria-hidden="true"
              className="shrink-0 text-violet-600"
            />

            <span className="text-[10px] font-medium leading-3 text-violet-700">
              Copilot Paid
            </span>
          </div>

          <p className="mt-1 text-lg font-bold leading-5 text-slate-900 tabular-nums">
            {formatNumber(
              department.copilotAssigned,
            )}
          </p>
        </div>

        <div
          className="
            rounded-lg
            border
            border-indigo-100
            bg-indigo-50/70
            px-2.5
            py-2
          "
        >
          <div className="flex items-center gap-1">
            <Video
              size={12}
              aria-hidden="true"
              className="shrink-0 text-indigo-600"
            />

            <span className="text-[10px] font-medium leading-3 text-indigo-700">
              Teams Premium
            </span>
          </div>

          <p className="mt-1 text-lg font-bold leading-5 text-slate-900 tabular-nums">
            {formatNumber(
              department.teamsPremiumAssigned,
            )}
          </p>
        </div>
      </div>

      {/* Compact Footer */}

      <div className="mt-auto w-full pt-3">
        <div
          className="
            flex
            flex-wrap
            items-center
            justify-between
            gap-2
            border-t
            border-slate-100
            pt-2.5
          "
        >
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-500">
              Assignments
            </span>

            <span className="text-xs font-bold text-slate-800">
              {formatNumber(
                department.totalAssignments,
              )}
            </span>
          </div>

          <span
            className={`
              inline-flex
              items-center
              gap-1
              text-[11px]
              font-semibold
              ${
                canOpen
                  ? "text-blue-600"
                  : "text-slate-400"
              }
            `}
          >
            {canOpen
              ? "Employees"
              : "Restricted"}

            {canOpen && (
              <ArrowRight
                size={12}
                aria-hidden="true"
              />
            )}
          </span>
        </div>
      </div>
    </button>
  );
}

/* =========================================
   Department Table
   ========================================= */

interface DepartmentTableProps {
  readonly departments:
    readonly DepartmentViewModel[];

  readonly selectedDepartmentId:
    number | null;

  readonly canOpen: boolean;

  readonly onSelect: (
    department: DepartmentViewModel,
  ) => void;
}

function DepartmentTable({
  departments,
  selectedDepartmentId,
  canOpen,
  onSelect,
}: DepartmentTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[800px] text-left">
        <thead className="bg-slate-50">
          <tr className="text-xs font-semibold text-slate-600">
            <th scope="col" className="px-5 py-4">
              Department
            </th>

            <th scope="col" className="px-5 py-4">
              Copilot Paid
            </th>

            <th scope="col" className="px-5 py-4">
              Teams Premium
            </th>

            <th scope="col" className="px-5 py-4">
              Assignments
            </th>

            <th scope="col" className="px-5 py-4">
              License status
            </th>

            <th scope="col" className="px-5 py-4 text-right">
              Employees
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {departments.map((department) => (
            <tr
              key={department.id}
              className={`
                transition-colors
                hover:bg-slate-50
                ${
                  department.id ===
                  selectedDepartmentId
                    ? "bg-blue-50"
                    : "bg-white"
                }
              `}
            >
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <DepartmentAvatar
                    department={department}
                  />

                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {department.name}
                    </p>

                    {department.costCentre && (
                      <p className="mt-1 text-xs text-slate-500">
                        {department.costCentre}
                      </p>
                    )}
                  </div>
                </div>
              </td>

              <td className="px-5 py-4 text-sm font-medium text-violet-700">
                {formatNumber(
                  department.copilotAssigned,
                )}
              </td>

              <td className="px-5 py-4 text-sm font-medium text-indigo-700">
                {formatNumber(
                  department.teamsPremiumAssigned,
                )}
              </td>

              <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                {formatNumber(
                  department.totalAssignments,
                )}
              </td>

              <td className="px-5 py-4">
                <DepartmentStatus
                  department={department}
                />
              </td>

              <td className="px-5 py-4 text-right">
                <button
                  type="button"
                  disabled={!canOpen}
                  onClick={() =>
                    onSelect(department)
                  }
                  aria-label={`View employees in ${department.name}`}
                  className="
                    inline-flex
                    items-center
                    gap-2
                    rounded-lg
                    px-3
                    py-2
                    text-xs
                    font-semibold
                    text-blue-600
                    hover:bg-blue-50
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                    disabled:cursor-not-allowed
                    disabled:text-slate-400
                  "
                >
                  {canOpen
                    ? "View employees"
                    : "Restricted"}

                  {canOpen && (
                    <ArrowRight
                      size={14}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* =========================================
   Loading Skeleton
   ========================================= */

function ExplorerLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading departments"
      className="
        grid
        grid-cols-1
        gap-5
        md:grid-cols-2
        xl:grid-cols-3
      "
    >
      {Array.from(
        { length: 6 },
        (_, index) => (
          <div
            key={index}
            className="
              animate-pulse
              rounded-2xl
              border
              border-slate-200
              bg-white
              p-5
            "
          >
            <div className="flex gap-3">
              <div className="h-11 w-11 rounded-xl bg-slate-100" />

              <div className="flex-1">
                <div className="h-4 w-3/4 rounded bg-slate-100" />

                <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="h-24 rounded-xl bg-slate-100" />

              <div className="h-24 rounded-xl bg-slate-100" />
            </div>

            <div className="mt-5 h-8 rounded-lg bg-slate-100" />
          </div>
        ),
      )}
    </div>
  );
}

/* =========================================
   Main Department Explorer
   ========================================= */

export default function DepartmentExplorer({
  departments,
  selectedFilter,
  selectedDepartmentId,
  onFilterChange,
  onDepartmentSelect,
  isLoading = false,
  isError = false,
  employeeAccessEnabled = false,
}: DepartmentExplorerProps) {
  const [search, setSearch] =
    useState("");

  const [sortBy, setSortBy] =
    useState<DepartmentSort>("name_asc");

  const [viewMode, setViewMode] =
    useState<DepartmentViewMode>("grid");

  const filters =
    useMemo<DepartmentFilters>(
      () => ({
        search,
        sortBy,
        viewMode,
        productFilter: selectedFilter,
      }),
      [
        search,
        sortBy,
        viewMode,
        selectedFilter,
      ],
    );

  const filteredDepartments = useMemo(
    () =>
      filterDepartments(
        departments,
        filters,
      ),
    [departments, filters],
  );

  const items = filteredDepartments;

  function handleSearch(value: string) {
    setSearch(value);
  }

  function handleSort(value: string) {
    const selected = SORT_OPTIONS.find(
      (option) => option.value === value,
    );

    if (selected) {
      setSortBy(selected.value);
    }
  }

  function handleFilter(value: string) {
    const selected = PRODUCT_FILTERS.find(
      (option) => option.value === value,
    );

    if (selected) {
      onFilterChange(selected.value);
    }
  }

  function clearFilters() {
    setSearch("");
    setSortBy("name_asc");
    onFilterChange("all");
  }

  return (
    <section
      aria-label="Department explorer"
      className="
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-5
        shadow-sm
        sm:p-6
      "
    >
      {/* Section Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Department Explorer
            </h2>

            {!isLoading && !isError && (
              <span
                className="
                  rounded-full
                  bg-blue-50
                  px-3
                  py-1
                  text-xs
                  font-semibold
                  text-blue-700
                "
              >
                {formatNumber(
                  filteredDepartments.length,
                )}{" "}
                departments
              </span>
            )}
          </div>

          <p className="mt-1.5 text-sm text-slate-500">
            Explore license assignments and
            employee activity by department.
          </p>
        </div>

        {/* View Mode */}

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={viewMode === "grid"}
            onClick={() => setViewMode("grid")}
            className={`
              flex
              items-center
              gap-2
              rounded-lg
              px-3
              py-2
              text-xs
              font-medium
              transition-all
              ${
                viewMode === "grid"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }
            `}
          >
            <LayoutGrid size={16} />
            Grid
          </button>

          <button
            type="button"
            aria-label="Table view"
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={`
              flex
              items-center
              gap-2
              rounded-lg
              px-3
              py-2
              text-xs
              font-medium
              transition-all
              ${
                viewMode === "table"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }
            `}
          >
            <List size={16} />
            Table
          </button>
        </div>
      </div>

      {/* Search and Filters */}

      <div
        className="
          mt-6
          flex
          flex-col
          gap-3
          xl:flex-row
          xl:items-center
        "
      >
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
            value={search}
            onChange={(event) =>
              handleSearch(
                event.target.value,
              )
            }
            aria-label="Search departments"
            placeholder="Search department or cost centre..."
            className="
              h-11
              w-full
              rounded-xl
              border
              border-slate-200
              bg-slate-50
              pl-11
              pr-10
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

          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => handleSearch("")}
              className="
                absolute
                right-3
                top-1/2
                -translate-y-1/2
                rounded-md
                p-1
                text-slate-400
                hover:text-slate-700
              "
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={selectedFilter}
            onChange={(event) =>
              handleFilter(
                event.target.value,
              )
            }
            aria-label="Filter departments by product"
            className="
              h-11
              min-w-0
              flex-1
              rounded-xl
              border
              border-slate-200
              bg-white
              px-3
              text-sm
              text-slate-700
              focus:border-blue-400
              focus:outline-none
              focus:ring-2
              focus:ring-blue-100
            "
          >
            {PRODUCT_FILTERS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(event) =>
              handleSort(
                event.target.value,
              )
            }
            aria-label="Sort departments"
            className="
              h-11
              min-w-0
              flex-1
              rounded-xl
              border
              border-slate-200
              bg-white
              px-3
              text-sm
              text-slate-700
              focus:border-blue-400
              focus:outline-none
              focus:ring-2
              focus:ring-blue-100
            "
          >
            {SORT_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}

      <div className="mt-6">
        {isLoading ? (
          <ExplorerLoading />
        ) : isError ? (
          <div
            role="status"
            className="
              rounded-xl
              border
              border-amber-200
              bg-amber-50
              p-6
              text-center
            "
          >
            <p className="text-sm font-semibold text-amber-900">
              Department information unavailable
            </p>

            <p className="mt-2 text-xs text-amber-700">
              Check your session and department
              access permissions.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 px-6 py-14 text-center">
            <Building2
              size={36}
              className="mx-auto text-slate-300"
            />

            <h3 className="mt-4 text-base font-semibold text-slate-800">
              No matching departments
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Try another search or product filter.
            </p>

            <button
              type="button"
              onClick={clearFilters}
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
          </div>
        ) : viewMode === "grid" ? (
          <div
            className="
              grid
              grid-cols-1
              gap-4
              sm:grid-cols-2
              lg:grid-cols-3
              xl:grid-cols-4
              2xl:grid-cols-5
            "
          >
            {items.map((department) => (
              <DepartmentCard
                key={department.id}
                department={department}
                selected={
                  department.id ===
                  selectedDepartmentId
                }
                canOpen={employeeAccessEnabled}
                onSelect={() =>
                  onDepartmentSelect(
                    department,
                  )
                }
              />
            ))}
          </div>
        ) : (
          <DepartmentTable
            departments={items}
            selectedDepartmentId={
              selectedDepartmentId
            }
            canOpen={employeeAccessEnabled}
            onSelect={onDepartmentSelect}
          />
        )}
      </div>

      {/* Department Count */}

      {!isLoading &&
        !isError &&
        items.length > 0 && (
          <div
            className="
              mt-5
              flex
              flex-wrap
              items-center
              justify-between
              gap-3
              border-t
              border-slate-100
              pt-4
            "
          >
            <p
              aria-live="polite"
              className="text-xs text-slate-500"
            >
              Showing{" "}
              <span className="font-semibold text-slate-800">
                {formatNumber(items.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-800">
                {formatNumber(departments.length)}
              </span>{" "}
              departments
            </p>

            <span className="text-xs font-medium text-emerald-700">
              All matching departments displayed
            </span>
          </div>
        )}

      {/* Data Explanation */}

      <p className="mt-5 text-xs leading-5 text-slate-500">
        License assignments may include multiple
        products assigned to the same employee.
        Unavailable values are displayed as a dash.
      </p>
    </section>
  );
}