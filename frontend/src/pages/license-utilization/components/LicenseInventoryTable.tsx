/* =========================================================
   AI Usage Pulse
   License Utilization - Detailed License Inventory
   ========================================================= */

import { useId, useState } from "react";

import {
  Package,
  Search,
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  CircleAlert,
  TriangleAlert,
  Info,
  X,
  Layers3,
  Sparkles,
  Video,
  Building2,
} from "lucide-react";

import type {
  LicenseInventoryTableProps,
  LicenseInventoryTableRow,
  LicenseHealthStatus,
  NullableNumber,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  formatSnapshotDate,
  calculateProgressWidth,
  getLicenseHealthLabel,
  getLicenseHealthClasses,
  getLicenseHealthColor,
  getProductColor,
  validateCount,
  validatePercentage,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

const ROWS_PER_PAGE = 10;

type SortDirection = "asc" | "desc";

type SortField =
  | "productName"
  | "enabledSeats"
  | "assignedSeats"
  | "availableSeats"
  | "overallocatedSeats"
  | "utilizationPercent"
  | "snapshotDate";

type HealthFilter =
  | "all"
  | LicenseHealthStatus;

const HEALTH_FILTERS: readonly {
  value: HealthFilter;
  label: string;
}[] = [
  { value: "all", label: "All Statuses" },
  { value: "healthy", label: "Healthy" },
  { value: "available", label: "Capacity Available" },
  { value: "near_capacity", label: "Near Capacity" },
  { value: "fully_allocated", label: "Fully Allocated" },
  { value: "overallocated", label: "Overallocated" },
  { value: "unavailable", label: "Unavailable" },
];

const TABLE_COLUMNS: readonly {
  field: SortField;
  label: string;
}[] = [
  { field: "productName", label: "Licensed Product" },
  { field: "enabledSeats", label: "Enabled" },
  { field: "assignedSeats", label: "Assigned" },
  { field: "availableSeats", label: "Available" },
  { field: "overallocatedSeats", label: "Overallocated" },
  { field: "utilizationPercent", label: "Allocation Rate" },
  { field: "snapshotDate", label: "Snapshot Date" },
];


/* =========================================================
   SECTION 02 - Product Presentation
   ========================================================= */

function formatCategory(
  category: string,
): string {

  switch (category) {

    case "paid_copilot":
      return "Microsoft 365 Copilot";

    case "teams_premium":
      return "Teams Premium";

    default:
      return category
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) =>
          letter.toUpperCase(),
        );
  }
}


function getInventoryProductIcon(
  row: LicenseInventoryTableRow,
) {

  const name = row.productName.toLowerCase();

  if (
    name.includes("teams") &&
    name.includes("department")
  ) {
    return Building2;
  }

  if (row.productCategory === "paid_copilot") {
    return Sparkles;
  }

  if (row.productCategory === "teams_premium") {
    return Video;
  }

  return Package;
}


/* =========================================================
   SECTION 03 - Sorting Utilities
   ========================================================= */

function compareNullableNumbers(
  first: NullableNumber,
  second: NullableNumber,
  direction: SortDirection,
): number {

  if (first === null && second === null) {
    return 0;
  }

  if (first === null) {
    return 1;
  }

  if (second === null) {
    return -1;
  }

  return direction === "asc"
    ? first - second
    : second - first;
}


function compareInventoryRows(
  first: LicenseInventoryTableRow,
  second: LicenseInventoryTableRow,
  field: SortField,
  direction: SortDirection,
): number {

  if (
    field === "productName" ||
    field === "snapshotDate"
  ) {

    const comparison =
      first[field].localeCompare(second[field]);

    return direction === "asc"
      ? comparison
      : -comparison;
  }

  const firstValue =
    field === "utilizationPercent"
      ? validatePercentage(first[field])
      : validateCount(first[field]);

  const secondValue =
    field === "utilizationPercent"
      ? validatePercentage(second[field])
      : validateCount(second[field]);

  return (
    compareNullableNumbers(
      firstValue,
      secondValue,
      direction,
    ) ||
    first.productName.localeCompare(
      second.productName,
    )
  );
}


/* =========================================================
   SECTION 04 - Allocation Indicator
   ========================================================= */

function AllocationIndicator({
  row,
}: {
  readonly row: LicenseInventoryTableRow;
}) {

  const percentage = validatePercentage(
    row.utilizationPercent,
  );

  const color = getLicenseHealthColor(
    row.healthStatus,
  );

  const width = calculateProgressWidth(
    percentage,
  );

  return (

    <div className="min-w-[120px] space-y-2">

      <p
        className="
          text-sm font-semibold tabular-nums
        "
        style={{ color }}
      >
        {formatPercentage(percentage)}
      </p>

      {percentage !== null ? (

        <div
          role="meter"
          aria-label={`${row.productName} allocation`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={width}
          aria-valuetext={formatPercentage(percentage)}
          className="
            h-2 w-full overflow-hidden
            rounded-full bg-slate-100
          "
        >

          <div
            className="
              h-full rounded-full
              transition-all duration-300
              motion-reduce:transition-none
            "
            style={{
              width: `${width}%`,
              backgroundColor: color,
            }}
          />

        </div>

      ) : (

        <div className="
          h-2 w-full rounded-full bg-slate-100
        " />

      )}

      {row.overallocatedSeats > 0 && (

        <p className="
          text-[10px] font-medium text-red-600
        ">
          Above enabled capacity
        </p>

      )}

    </div>

  );
}


/* =========================================================
   SECTION 05 - Main Component
   ========================================================= */

export default function LicenseInventoryTable({
  data,
  status,
}: LicenseInventoryTableProps) {

  const headingId = useId();

  const searchId = useId();

  const categoryId = useId();

  const healthId = useId();

  const [search, setSearch] = useState("");

  const [category, setCategory] =
    useState("all");

  const [health, setHealth] =
    useState<HealthFilter>("all");

  const [sortField, setSortField] =
    useState<SortField>("productName");

  const [sortDirection, setSortDirection] =
    useState<SortDirection>("asc");

  const [page, setPage] = useState(1);

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const records =
    status === "success" ? data : [];

  const hasData = records.length > 0;


  /* =======================================================
     SECTION 06 - Dynamic Categories
     ======================================================= */

  const categories = Array.from(
    new Set(
      records.map(
        (row) => row.productCategory,
      ),
    ),
  ).sort();

  const activeCategory =
    category === "all" ||
    categories.includes(category)
      ? category
      : "all";


  /* =======================================================
     SECTION 07 - Search, Filtering and Sorting
     ======================================================= */

  const normalizedSearch =
    search.trim().toLowerCase();

  const filteredRecords = records
    .filter((row) => {

      const matchesSearch =
        row.productName
          .toLowerCase()
          .includes(normalizedSearch) ||
        formatCategory(row.productCategory)
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesCategory =
        activeCategory === "all" ||
        row.productCategory === activeCategory;

      const matchesHealth =
        health === "all" ||
        row.healthStatus === health;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesHealth
      );
    })
    .sort((first, second) =>
      compareInventoryRows(
        first,
        second,
        sortField,
        sortDirection,
      ),
    );


  /* =======================================================
     SECTION 08 - Pagination
     ======================================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredRecords.length / ROWS_PER_PAGE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const offset =
    (currentPage - 1) * ROWS_PER_PAGE;

  const visibleRecords =
    filteredRecords.slice(
      offset,
      offset + ROWS_PER_PAGE,
    );

  const overallocatedProducts =
    records.filter(
      (row) => row.overallocatedSeats > 0,
    ).length;


  /* =======================================================
     SECTION 09 - Event Handlers
     ======================================================= */

  function handleSort(field: SortField) {

    if (sortField === field) {

      setSortDirection((previous) =>
        previous === "asc" ? "desc" : "asc",
      );

    } else {

      setSortField(field);

      setSortDirection(
        field === "productName"
          ? "asc"
          : "desc",
      );
    }

    setPage(1);
  }


  function getAriaSort(field: SortField) {

    if (sortField !== field) {
      return "none" as const;
    }

    return sortDirection === "asc"
      ? "ascending" as const
      : "descending" as const;
  }


  function resetFilters() {

    setSearch("");

    setCategory("all");

    setHealth("all");

    setSortField("productName");

    setSortDirection("asc");

    setPage(1);
  }


  /* =======================================================
     SECTION 10 - Main Layout
     ======================================================= */

  return (

    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        min-w-0 rounded-2xl
        border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >

      {/* Section Header */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div className="
          flex min-w-0 items-start gap-3
        ">

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-indigo-50
            text-indigo-600
          ">

            <Layers3
              size={23}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2
              id={headingId}
              className="
                text-base font-semibold
                tracking-tight text-slate-900
              "
            >
              Detailed License Inventory
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Product-level subscription capacity,
              allocation and inventory health.
            </p>

          </div>

        </div>

        {hasData && (

          <div className="
            inline-flex items-center gap-2
            rounded-lg border border-slate-200
            bg-slate-50 px-3 py-2
            text-xs text-slate-600
          ">

            <Package
              size={15}
              aria-hidden="true"
            />

            {formatCount(records.length)}
            {" "}licensed products

          </div>

        )}

      </div>


      {/* Loading State */}

      {isLoading && (

        <div
          role="status"
          className="
            flex min-h-64 flex-col
            items-center justify-center
            gap-3 text-slate-500
          "
        >

          <LoaderCircle
            size={28}
            className="animate-spin text-indigo-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Loading license inventory...
          </p>

        </div>

      )}


      {/* Error and Unavailable States */}

      {!isLoading && !hasData && (

        <div
          role={isError ? "alert" : "status"}
          className="
            mt-5 flex min-h-64 flex-col
            items-center justify-center
            gap-3 rounded-xl border
            border-dashed border-slate-200
            bg-slate-50 p-6 text-center
          "
        >

          <CircleAlert
            size={30}
            className="text-slate-400"
            aria-hidden="true"
          />

          <p className="
            text-sm font-medium text-slate-700
          ">

            {isError
              ? "Unable to load license inventory"
              : isDisabled
                ? "License inventory unavailable for this session"
                : "No validated license inventory available"}

          </p>

          <p className="
            max-w-md text-xs leading-relaxed
            text-slate-500
          ">
            Inventory records will appear when
            an authorized and validated API
            response is available.
          </p>

        </div>

      )}


      {/* Available Inventory */}

      {hasData && (

        <div className="mt-6 space-y-5">

          {/* Overallocation Notification */}

          {overallocatedProducts > 0 && (

            <div className="
              flex items-start gap-3
              rounded-xl border border-red-200
              bg-red-50 p-4
            ">

              <TriangleAlert
                size={19}
                className="
                  mt-0.5 shrink-0 text-red-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold text-red-700
                ">
                  Inventory Review Required
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-red-600
                ">

                  {formatCount(overallocatedProducts)}
                  {" "}product(s) have assignments
                  exceeding enabled subscription
                  capacity.

                </p>

              </div>

            </div>

          )}


          {/* Search and Filters */}

          <div className="
            grid grid-cols-1 gap-3
            rounded-xl border border-slate-200
            bg-slate-50 p-4
            md:grid-cols-2 xl:grid-cols-4
          ">

            <div className="min-w-0">

              <label
                htmlFor={searchId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                Search Products
              </label>

              <div className="relative">

                <Search
                  size={16}
                  className="
                    absolute left-3 top-1/2
                    -translate-y-1/2 text-slate-400
                  "
                  aria-hidden="true"
                />

                <input
                  id={searchId}
                  type="search"
                  value={search}
                  placeholder="Search product..."
                  onChange={(event) => {

                    setSearch(event.target.value);

                    setPage(1);
                  }}
                  className="
                    w-full rounded-lg border
                    border-slate-200 bg-white
                    py-2.5 pl-10 pr-3
                    text-xs text-slate-700
                    outline-none
                    focus-visible:ring-2
                    focus-visible:ring-indigo-500
                  "
                />

              </div>

            </div>


            {/* Product Category Filter */}

            <div className="min-w-0">

              <label
                htmlFor={categoryId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                Product Category
              </label>

              <select
                id={categoryId}
                value={activeCategory}
                onChange={(event) => {

                  setCategory(event.target.value);

                  setPage(1);
                }}
                className="
                  w-full rounded-lg border
                  border-slate-200 bg-white
                  px-3 py-2.5 text-xs
                  text-slate-700 outline-none
                  focus-visible:ring-2
                  focus-visible:ring-indigo-500
                "
              >

                <option value="all">
                  All Categories
                </option>

                {categories.map((item) => (

                  <option key={item} value={item}>
                    {formatCategory(item)}
                  </option>

                ))}

              </select>

            </div>


            {/* License Health Filter */}

            <div className="min-w-0">

              <label
                htmlFor={healthId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                License Health
              </label>

              <select
                id={healthId}
                value={health}
                onChange={(event) => {

                  const selected =
                    HEALTH_FILTERS.find(
                      (item) =>
                        item.value === event.target.value,
                    );

                  setHealth(
                    selected?.value ?? "all",
                  );

                  setPage(1);
                }}
                className="
                  w-full rounded-lg border
                  border-slate-200 bg-white
                  px-3 py-2.5 text-xs
                  text-slate-700 outline-none
                  focus-visible:ring-2
                  focus-visible:ring-indigo-500
                "
              >

                {HEALTH_FILTERS.map((item) => (

                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>

                ))}

              </select>

            </div>


            {/* Reset Filters */}

            <div className="flex items-end">

              <button
                type="button"
                onClick={resetFilters}
                className="
                  inline-flex w-full items-center
                  justify-center gap-2 rounded-lg
                  border border-slate-200
                  bg-white px-4 py-2.5
                  text-xs font-medium
                  text-slate-600 hover:bg-slate-100
                  focus-visible:ring-2
                  focus-visible:ring-indigo-500
                "
              >

                <X size={14} aria-hidden="true" />

                Reset Filters

              </button>

            </div>

          </div>


          {/* Inventory Summary */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
          ">

            <p
              aria-live="polite"
              className="text-xs text-slate-500"
            >

              Showing{" "}

              <strong className="text-slate-800">
                {formatCount(filteredRecords.length)}
              </strong>

              {" "}of{" "}

              <strong className="text-slate-800">
                {formatCount(records.length)}
              </strong>

              {" "}products

            </p>

            <span className="
              text-[11px] text-slate-500
            ">
              Select column headings to sort
            </span>

          </div>


          {/* Responsive Inventory Table */}

          <div
            role="region"
            aria-label="Detailed license inventory table"
            tabIndex={0}
            className="
              overflow-x-auto rounded-xl
              border border-slate-200
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-indigo-500
            "
          >

            <table className="
              w-full min-w-[1050px]
              border-collapse text-left text-xs
            ">

              <caption className="sr-only">
                Current product license inventory,
                allocation rates and health status.
              </caption>

              <thead className="
                border-b border-slate-200
                bg-slate-50 text-slate-600
              ">

                <tr>

                  {TABLE_COLUMNS.map((column) => (

                    <th
                      key={column.field}
                      scope="col"
                      aria-sort={
                        getAriaSort(column.field)
                      }
                      className={`
                        px-4 py-4
                        ${
                          column.field === "productName"
                            ? "min-w-[230px]"
                            : "whitespace-nowrap"
                        }
                      `}
                    >

                      <button
                        type="button"
                        onClick={() =>
                          handleSort(column.field)
                        }
                        className="
                          inline-flex items-center
                          gap-2 font-semibold
                          hover:text-indigo-700
                          focus-visible:ring-2
                          focus-visible:ring-indigo-500
                        "
                      >

                        {column.label}

                        <ArrowUpDown
                          size={12}
                          aria-hidden="true"
                        />

                      </button>

                    </th>

                  ))}

                  <th
                    scope="col"
                    className="
                      whitespace-nowrap px-4 py-4
                      font-semibold
                    "
                  >
                    License Health
                  </th>

                </tr>

              </thead>


              {/* Inventory Rows */}

              <tbody>

                {visibleRecords.length === 0 ? (

                  <tr>

                    <td
                      colSpan={TABLE_COLUMNS.length + 1}
                      className="
                        px-4 py-12 text-center
                        text-slate-500
                      "
                    >
                      No products match the selected filters.
                    </td>

                  </tr>

                ) : (

                  visibleRecords.map((row) => {

                    const ProductIcon =
                      getInventoryProductIcon(row);

                    const productColor =
                      getProductColor(
                        row.productName,
                        row.productCategory,
                      );

                    return (

                      <tr
                        key={row.productId}
                        className="
                          border-b border-slate-100
                          transition-colors
                          last:border-b-0
                          hover:bg-slate-50/70
                        "
                      >

                        {/* Product Identity */}

                        <th
                          scope="row"
                          className="px-4 py-4"
                        >

                          <div className="
                            flex items-center gap-3
                          ">

                            <div
                              className="
                                flex h-10 w-10
                                shrink-0 items-center
                                justify-center rounded-xl
                              "
                              style={{
                                color: productColor,
                                backgroundColor:
                                  `${productColor}14`,
                              }}
                            >

                              <ProductIcon
                                size={19}
                                strokeWidth={1.8}
                                aria-hidden="true"
                              />

                            </div>

                            <div className="min-w-0">

                              <p className="
                                text-xs font-semibold
                                leading-relaxed
                                text-slate-900
                              ">
                                {row.productName}
                              </p>

                              <p className="
                                mt-1 text-[10px]
                                font-normal text-slate-500
                              ">
                                {formatCategory(
                                  row.productCategory,
                                )}
                              </p>

                            </div>

                          </div>

                        </th>


                        {/* Enabled Seats */}

                        <td className="
                          px-4 py-4 font-semibold
                          tabular-nums text-slate-800
                        ">
                          {formatCount(row.enabledSeats)}
                        </td>


                        {/* Assigned Seats */}

                        <td className="
                          px-4 py-4 font-semibold
                          tabular-nums text-slate-800
                        ">
                          {formatCount(row.assignedSeats)}
                        </td>


                        {/* Available Seats */}

                        <td className="
                          px-4 py-4 font-semibold
                          tabular-nums text-emerald-700
                        ">
                          {formatCount(row.availableSeats)}
                        </td>


                        {/* Overallocated Seats */}

                        <td className={`
                          px-4 py-4 font-semibold
                          tabular-nums
                          ${
                            row.overallocatedSeats > 0
                              ? "text-red-600"
                              : "text-slate-500"
                          }
                        `}>
                          {formatCount(
                            row.overallocatedSeats,
                          )}
                        </td>


                        {/* Allocation Indicator */}

                        <td className="px-4 py-4">

                          <AllocationIndicator row={row} />

                        </td>


                        {/* Snapshot Date */}

                        <td className="
                          whitespace-nowrap px-4 py-4
                          text-slate-500
                        ">

                          <div className="
                            flex items-center gap-1.5
                          ">

                            <CalendarDays
                              size={13}
                              aria-hidden="true"
                            />

                            {formatSnapshotDate(
                              row.snapshotDate,
                            )}

                          </div>

                        </td>


                        {/* License Health */}

                        <td className="px-4 py-4">

                          <span className={`
                            inline-flex items-center
                            gap-1.5 whitespace-nowrap
                            rounded-full border
                            px-2.5 py-1
                            text-[10px] font-semibold
                            ${getLicenseHealthClasses(
                              row.healthStatus,
                            )}
                          `}>

                            <span
                              aria-hidden="true"
                              className="
                                h-1.5 w-1.5
                                shrink-0 rounded-full
                              "
                              style={{
                                backgroundColor:
                                  getLicenseHealthColor(
                                    row.healthStatus,
                                  ),
                              }}
                            />

                            {getLicenseHealthLabel(
                              row.healthStatus,
                            )}

                          </span>

                        </td>

                      </tr>

                    );
                  })

                )}

              </tbody>

            </table>

          </div>


          {/* Pagination Controls */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
            border-t border-slate-100 pt-4
          ">

            <p
              aria-live="polite"
              className="text-[11px] text-slate-500"
            >

              {filteredRecords.length > 0
                ? (
                    `Showing ${formatCount(offset + 1)}–` +
                    `${formatCount(offset + visibleRecords.length)} ` +
                    `of ${formatCount(filteredRecords.length)} products`
                  )
                : "No matching products"}

            </p>

            <div className="flex items-center gap-3">

              <button
                type="button"
                aria-label="Previous inventory page"
                disabled={currentPage <= 1}
                onClick={() =>
                  setPage(
                    Math.max(1, currentPage - 1),
                  )
                }
                className="
                  rounded-lg border border-slate-200
                  bg-white p-2 text-slate-600
                  hover:bg-slate-50
                  focus-visible:ring-2
                  focus-visible:ring-indigo-500
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                "
              >

                <ChevronLeft
                  size={16}
                  aria-hidden="true"
                />

              </button>

              <span className="
                text-xs font-medium text-slate-600
              ">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                aria-label="Next inventory page"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setPage(
                    Math.min(
                      totalPages,
                      currentPage + 1,
                    ),
                  )
                }
                className="
                  rounded-lg border border-slate-200
                  bg-white p-2 text-slate-600
                  hover:bg-slate-50
                  focus-visible:ring-2
                  focus-visible:ring-indigo-500
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                "
              >

                <ChevronRight
                  size={16}
                  aria-hidden="true"
                />

              </button>

            </div>

          </div>

        </div>

      )}


      {/* Inventory Interpretation */}

      <div className="
        mt-5 flex items-start gap-2
        border-t border-slate-100 pt-4
      ">

        <Info
          size={15}
          className="
            mt-0.5 shrink-0 text-slate-400
          "
          aria-hidden="true"
        />

        <p className="
          text-[11px] leading-relaxed text-slate-500
        ">
          License inventory represents recorded
          subscription capacity and seat assignments,
          not actual employee activity. Allocation
          percentages may exceed 100% when a product
          is overallocated. Available capacity in
          one product does not offset overallocation
          in another product. Missing values are
          displayed as N/A.
        </p>

      </div>

    </section>

  );
}