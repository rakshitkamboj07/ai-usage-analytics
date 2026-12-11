/* =========================================================
   AI Usage Pulse
   License Utilization - Department License Matrix
   ========================================================= */

import { useId, useState } from "react";

import {
  Building2,
  Search,
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  CircleAlert,
  ShieldCheck,
  Info,
  X,
} from "lucide-react";

import type {
  DepartmentLicenseMatrixProps,
  DepartmentLicenseMatrixRow,
  NullableNumber,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatSnapshotDate,
  validateCount,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

const ROWS_PER_PAGE = 10;

type SortDirection = "asc" | "desc";

type SortField =
  | "department"
  | "directory"
  | "total"
  | `product:${number}`;


/* =========================================================
   SECTION 02 - Sorting Utilities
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


function getSortValue(
  row: DepartmentLicenseMatrixRow,
  field: SortField,
): NullableNumber {

  if (field === "directory") {
    return validateCount(row.directoryUsers);
  }

  if (field === "total") {
    return validateCount(row.totalAssignedSeats);
  }

  if (field.startsWith("product:")) {

    const productId = Number(
      field.slice("product:".length),
    );

    return validateCount(
      row.productAssignments[productId],
    );
  }

  return null;
}


/* =========================================================
   SECTION 03 - Matrix Cell Styling

   Color intensity represents the released
   assignment count, not employee activity.
   ========================================================= */

function getMatrixCellStyle(
  value: NullableNumber,
  maximum: number,
  color: string,
): {
  backgroundColor: string;
  color: string;
} {

  if (value === null) {
    return {
      backgroundColor: "#F1F5F9",
      color: "#64748B",
    };
  }

  if (value === 0 || maximum <= 0) {
    return {
      backgroundColor: "#F8FAFC",
      color: "#64748B",
    };
  }

  const safeColor =
    /^#[0-9a-fA-F]{6}$/.test(color)
      ? color
      : "#2563EB";

  const intensity = Math.min(
    1,
    Math.max(0, value / maximum),
  );

  const opacity = 0.08 + intensity * 0.22;

  const alpha = Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0");

  return {
    backgroundColor: `${safeColor}${alpha}`,
    color: "#1E293B",
  };
}


/* =========================================================
   SECTION 04 - Matrix Cell Component
   ========================================================= */

interface MatrixCellProps {
  readonly value: NullableNumber;
  readonly maximum: number;
  readonly color: string;
}

function MatrixCell({
  value,
  maximum,
  color,
}: MatrixCellProps) {

  const count = validateCount(value);

  return (

    <div
      className="
        mx-auto flex min-h-10
        min-w-[72px] max-w-[110px]
        items-center justify-center
        rounded-lg px-3 py-2
        text-xs font-semibold tabular-nums
      "
      style={getMatrixCellStyle(
        count,
        maximum,
        color,
      )}
      title={
        count === null
          ? "Unavailable or privacy-suppressed"
          : `${formatCount(count)} assigned license seats`
      }
    >

      {formatCount(count)}

    </div>

  );
}


/* =========================================================
   SECTION 05 - Main Component
   ========================================================= */

export default function DepartmentLicenseMatrix({
  data,
  status,
}: DepartmentLicenseMatrixProps) {

  const headingId = useId();

  const searchId = useId();

  const productFilterId = useId();

  const [search, setSearch] = useState("");

  const [
    selectedProduct,
    setSelectedProduct,
  ] = useState("all");

  const [
    sortField,
    setSortField,
  ] = useState<SortField>("department");

  const [
    sortDirection,
    setSortDirection,
  ] = useState<SortDirection>("asc");

  const [page, setPage] = useState(1);

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const hasData =
    status === "success" &&
    data.dataAvailable &&
    data.rows.length > 0 &&
    data.columns.length > 0;

  const rows = hasData
    ? data.rows
    : [];

  const columns = hasData
    ? data.columns
    : [];


  /* =======================================================
     SECTION 06 - Product Column Selection
     ======================================================= */

  const activeProduct =
    selectedProduct === "all" ||
    columns.some(
      (column) =>
        String(column.productId) === selectedProduct,
    )
      ? selectedProduct
      : "all";

  const visibleColumns =
    activeProduct === "all"
      ? columns
      : columns.filter(
          (column) =>
            String(column.productId) === activeProduct,
        );


  /* =======================================================
     SECTION 07 - Dynamic Color Scale

     Use all released rows, rather than only
     the current search or pagination results.
     ======================================================= */

  const columnMaximums = new Map<number, number>();

  for (const column of columns) {

    let maximum = 0;

    for (const row of rows) {

      const count = validateCount(
        row.productAssignments[column.productId],
      );

      if (count !== null) {
        maximum = Math.max(maximum, count);
      }
    }

    columnMaximums.set(
      column.productId,
      maximum,
    );
  }


  /* =======================================================
     SECTION 08 - Search and Sorting
     ======================================================= */

  const normalizedSearch =
    search.trim().toLowerCase();

  const effectiveSortField =
    sortField.startsWith("product:") &&
    !visibleColumns.some(
      (column) =>
        `product:${column.productId}` === sortField,
    )
      ? "department"
      : sortField;

  const filteredRows = rows
    .filter((row) =>
      row.departmentName
        .toLowerCase()
        .includes(normalizedSearch),
    )
    .sort((first, second) => {

      if (effectiveSortField === "department") {

        const comparison =
          first.departmentName.localeCompare(
            second.departmentName,
          );

        return sortDirection === "asc"
          ? comparison
          : -comparison;
      }

      const comparison = compareNullableNumbers(
        getSortValue(first, effectiveSortField),
        getSortValue(second, effectiveSortField),
        sortDirection,
      );

      return (
        comparison ||
        first.departmentName.localeCompare(
          second.departmentName,
        )
      );
    });


  /* =======================================================
     SECTION 09 - Pagination
     ======================================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredRows.length / ROWS_PER_PAGE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const offset =
    (currentPage - 1) * ROWS_PER_PAGE;

  const visibleRows = filteredRows.slice(
    offset,
    offset + ROWS_PER_PAGE,
  );


  /* =======================================================
     SECTION 10 - Event Handlers
     ======================================================= */

  function handleSort(field: SortField) {

    if (sortField === field) {

      setSortDirection((previous) =>
        previous === "asc" ? "desc" : "asc",
      );

    } else {

      setSortField(field);

      setSortDirection(
        field === "department" ? "asc" : "desc",
      );
    }

    setPage(1);
  }

  function getAriaSort(field: SortField) {

    if (effectiveSortField !== field) {
      return "none" as const;
    }

    return sortDirection === "asc"
      ? "ascending" as const
      : "descending" as const;
  }

  function resetFilters() {

    setSearch("");

    setSelectedProduct("all");

    setSortField("department");

    setSortDirection("asc");

    setPage(1);
  }


  /* =======================================================
     SECTION 11 - Main Layout
     ======================================================= */

  return (

    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        min-w-0 rounded-2xl
        border border-slate-200
        bg-white p-5 shadow-sm
        sm:p-6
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
            rounded-xl bg-cyan-50
            text-cyan-600
          ">

            <Building2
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
              Department License Matrix
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Compare released license allocations
              across departments and products.
            </p>

          </div>

        </div>

        {hasData && (

          <div className="
            flex items-center gap-2
            rounded-lg border border-slate-200
            bg-slate-50 px-3 py-2
            text-[11px] text-slate-600
          ">

            <CalendarDays
              size={14}
              aria-hidden="true"
            />

            <span>
              Snapshot:{" "}
              {formatSnapshotDate(
                data.snapshotDate,
              )}
            </span>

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
            className="animate-spin text-cyan-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Loading department license allocations...
          </p>

        </div>

      )}


      {/* Error and Unavailable States */}

      {!isLoading && !hasData && (

        <div
          role={isError ? "alert" : "status"}
          className="
            mt-5 flex min-h-64 flex-col
            items-center justify-center gap-3
            rounded-xl border border-dashed
            border-slate-200 bg-slate-50
            p-6 text-center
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
              ? "Unable to load department license data"
              : isDisabled
                ? "Department analytics unavailable for this session"
                : "No validated department allocations available"}

          </p>

          <p className="
            max-w-md text-xs leading-relaxed
            text-slate-500
          ">
            Department allocations will appear
            when an authorized and consistent
            inventory response is available.
            Restricted or suppressed values
            are not reconstructed.
          </p>

        </div>

      )}


      {/* Available Department Matrix */}

      {hasData && (

        <div className="mt-6 space-y-5">

          {/* Search and Product Filters */}

          <div className="
            flex flex-col gap-3
            rounded-xl border border-slate-200
            bg-slate-50 p-4
            lg:flex-row lg:items-end
          ">

            <div className="min-w-0 flex-1">

              <label
                htmlFor={searchId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                Search Departments
              </label>

              <div className="relative">

                <Search
                  size={16}
                  className="
                    absolute left-3 top-1/2
                    -translate-y-1/2
                    text-slate-400
                  "
                  aria-hidden="true"
                />

                <input
                  id={searchId}
                  type="search"
                  value={search}
                  placeholder="Search department name..."
                  onChange={(event) => {

                    setSearch(event.target.value);

                    setPage(1);
                  }}
                  className="
                    w-full rounded-lg
                    border border-slate-200
                    bg-white py-2.5 pl-10 pr-4
                    text-xs text-slate-700
                    outline-none
                    placeholder:text-slate-400
                    focus-visible:ring-2
                    focus-visible:ring-cyan-500
                  "
                />

              </div>

            </div>


            <div className="
              min-w-0 lg:w-64
            ">

              <label
                htmlFor={productFilterId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                Licensed Product
              </label>

              <select
                id={productFilterId}
                value={activeProduct}
                onChange={(event) => {

                  setSelectedProduct(
                    event.target.value,
                  );

                  setSortField("department");

                  setSortDirection("asc");

                  setPage(1);
                }}
                className="
                  w-full rounded-lg
                  border border-slate-200
                  bg-white px-3 py-2.5
                  text-xs text-slate-700
                  outline-none
                  focus-visible:ring-2
                  focus-visible:ring-cyan-500
                "
              >

                <option value="all">
                  All Products
                </option>

                {columns.map((column) => (

                  <option
                    key={column.productId}
                    value={column.productId}
                  >
                    {column.productName}
                  </option>

                ))}

              </select>

            </div>


            <button
              type="button"
              onClick={resetFilters}
              className="
                inline-flex items-center
                justify-center gap-2
                rounded-lg border
                border-slate-200 bg-white
                px-4 py-2.5 text-xs
                font-medium text-slate-600
                hover:bg-slate-100
                focus-visible:ring-2
                focus-visible:ring-cyan-500
              "
            >

              <X
                size={14}
                aria-hidden="true"
              />

              Reset Filters

            </button>

          </div>


          {/* Matrix Summary */}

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
                {formatCount(filteredRows.length)}
              </strong>

              {" "}of{" "}

              <strong className="text-slate-800">
                {formatCount(rows.length)}
              </strong>

              {" "}released departments

            </p>

            <div className="
              flex items-center gap-1.5
              text-[11px] text-slate-500
            ">

              <ShieldCheck
                size={15}
                className="text-emerald-600"
                aria-hidden="true"
              />

              Aggregate license records

            </div>

          </div>


          {/* Responsive Matrix Table */}

          <div
            role="region"
            aria-label="Department license allocation table"
            tabIndex={0}
            className="
              overflow-x-auto rounded-xl
              border border-slate-200
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-cyan-500
            "
          >

            <table className="
              w-full min-w-[700px]
              border-collapse text-left
              text-xs
            ">

              <caption className="sr-only">
                Released department license
                allocations by product.
                Unavailable values are shown as N/A.
              </caption>

              <thead className="
                border-b border-slate-200
                bg-slate-50 text-slate-600
              ">

                <tr>

                  {/* Department Column */}

                  <th
                    scope="col"
                    aria-sort={
                      getAriaSort("department")
                    }
                    className="
                      min-w-[200px]
                      px-4 py-4
                    "
                  >

                    <button
                      type="button"
                      onClick={() =>
                        handleSort("department")
                      }
                      className="
                        inline-flex items-center
                        gap-2 font-semibold
                        hover:text-cyan-700
                        focus-visible:ring-2
                        focus-visible:ring-cyan-500
                      "
                    >

                      Department

                      <ArrowUpDown
                        size={13}
                        aria-hidden="true"
                      />

                    </button>

                  </th>


                  {/* Directory Population Column */}

                  <th
                    scope="col"
                    aria-sort={
                      getAriaSort("directory")
                    }
                    className="
                      min-w-[110px]
                      px-3 py-4 text-center
                    "
                  >

                    <button
                      type="button"
                      onClick={() =>
                        handleSort("directory")
                      }
                      className="
                        inline-flex items-center
                        gap-2 font-semibold
                        hover:text-cyan-700
                        focus-visible:ring-2
                        focus-visible:ring-cyan-500
                      "
                    >

                      Directory Users

                      <ArrowUpDown
                        size={13}
                        aria-hidden="true"
                      />

                    </button>

                  </th>


                  {/* Dynamic Product Columns */}

                  {visibleColumns.map((column) => {

                    const field: SortField =
                      `product:${column.productId}`;

                    return (

                      <th
                        key={column.productId}
                        scope="col"
                        aria-sort={getAriaSort(field)}
                        className="
                          min-w-[130px]
                          px-3 py-4 text-center
                        "
                      >

                        <button
                          type="button"
                          title={column.productName}
                          onClick={() =>
                            handleSort(field)
                          }
                          className="
                            inline-flex items-center
                            justify-center gap-2
                            font-semibold
                            hover:text-cyan-700
                            focus-visible:ring-2
                            focus-visible:ring-cyan-500
                          "
                        >

                          <span
                            className="
                              h-2 w-2 shrink-0
                              rounded-full
                            "
                            style={{
                              backgroundColor:
                                column.color,
                            }}
                            aria-hidden="true"
                          />

                          <span>
                            {column.shortName}
                          </span>

                          <ArrowUpDown
                            size={12}
                            className="shrink-0"
                            aria-hidden="true"
                          />

                        </button>

                      </th>

                    );
                  })}


                  {/* Total Assignments Column */}

                  <th
                    scope="col"
                    aria-sort={getAriaSort("total")}
                    className="
                      min-w-[130px]
                      px-4 py-4 text-center
                    "
                  >

                    <button
                      type="button"
                      onClick={() =>
                        handleSort("total")
                      }
                      className="
                        inline-flex items-center
                        gap-2 font-semibold
                        hover:text-cyan-700
                        focus-visible:ring-2
                        focus-visible:ring-cyan-500
                      "
                    >

                      All Product Assignments

                      <ArrowUpDown
                        size={13}
                        aria-hidden="true"
                      />

                    </button>

                  </th>

                </tr>

              </thead>


              {/* Department Rows */}

              <tbody>

                {visibleRows.length === 0 ? (

                  <tr>

                    <td
                      colSpan={
                        visibleColumns.length + 3
                      }
                      className="
                        px-4 py-12 text-center
                        text-slate-500
                      "
                    >
                      No departments match your search.
                    </td>

                  </tr>

                ) : (

                  visibleRows.map((row) => (

                    <tr
                      key={row.departmentId}
                      className="
                        border-b border-slate-100
                        transition-colors
                        last:border-b-0
                        hover:bg-slate-50/70
                      "
                    >

                      <th
                        scope="row"
                        className="
                          px-4 py-3
                          font-medium text-slate-800
                        "
                      >

                        <div className="
                          flex items-center gap-3
                        ">

                          <div className="
                            flex h-8 w-8 shrink-0
                            items-center justify-center
                            rounded-lg bg-cyan-50
                            text-cyan-600
                          ">

                            <Building2
                              size={15}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />

                          </div>

                          <span className="
                            break-words
                            leading-relaxed
                          ">
                            {row.departmentName}
                          </span>

                        </div>

                      </th>


                      <td className="
                        px-3 py-3 text-center
                        tabular-nums text-slate-600
                      ">

                        {formatCount(
                          row.directoryUsers,
                        )}

                      </td>


                      {/* Color-coded Product Cells */}

                      {visibleColumns.map((column) => (

                        <td
                          key={column.productId}
                          className="px-3 py-3"
                        >

                          <MatrixCell
                            value={
                              row.productAssignments[
                                column.productId
                              ] ?? null
                            }
                            maximum={
                              columnMaximums.get(
                                column.productId,
                              ) ?? 0
                            }
                            color={column.color}
                          />

                        </td>

                      ))}


                      {/* Total Released Assignments */}

                      <td className="
                        px-4 py-3 text-center
                        font-semibold tabular-nums
                        text-slate-900
                      ">

                        {formatCount(
                          row.totalAssignedSeats,
                        )}

                      </td>

                    </tr>

                  ))

                )}

              </tbody>

            </table>

          </div>


          {/* Matrix Color Legend */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
          ">

            <div className="
              flex flex-wrap items-center gap-2
            ">

              <span className="
                text-[11px] text-slate-500
              ">
                Lower count
              </span>

              {[
                "#EFF6FF",
                "#DBEAFE",
                "#BFDBFE",
                "#93C5FD",
              ].map((color) => (

                <span
                  key={color}
                  className="
                    h-4 w-6 rounded-sm
                    border border-slate-100
                  "
                  style={{
                    backgroundColor: color,
                  }}
                  aria-hidden="true"
                />

              ))}

              <span className="
                text-[11px] text-slate-500
              ">
                Higher count
              </span>

            </div>

            <div className="
              flex items-center gap-2
              text-[11px] text-slate-500
            ">

              <span className="
                rounded-md bg-slate-100
                px-2 py-1 font-medium
                text-slate-600
              ">
                N/A
              </span>

              Unavailable or suppressed

            </div>

          </div>


          {/* Pagination Controls */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
            border-t border-slate-100 pt-4
          ">

            <p
              aria-live="polite"
              className="
                text-[11px] text-slate-500
              "
            >

              {filteredRows.length > 0
                ? (
                    `Showing ${formatCount(offset + 1)}–` +
                    `${formatCount(offset + visibleRows.length)} ` +
                    `of ${formatCount(filteredRows.length)} departments`
                  )
                : "No matching departments"}

            </p>

            <div className="
              flex items-center gap-3
            ">

              <button
                type="button"
                aria-label="Previous department page"
                disabled={currentPage <= 1}
                onClick={() =>
                  setPage(
                    Math.max(1, currentPage - 1),
                  )
                }
                className="
                  rounded-lg border
                  border-slate-200 bg-white
                  p-2 text-slate-600
                  hover:bg-slate-50
                  focus-visible:ring-2
                  focus-visible:ring-cyan-500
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
                aria-label="Next department page"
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
                  rounded-lg border
                  border-slate-200 bg-white
                  p-2 text-slate-600
                  hover:bg-slate-50
                  focus-visible:ring-2
                  focus-visible:ring-cyan-500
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


      {/* Privacy and Interpretation Note */}

      <div className="
        mt-5 flex items-start gap-3
        rounded-xl border border-slate-200
        bg-slate-50 p-4
      ">

        <ShieldCheck
          size={19}
          className="
            mt-0.5 shrink-0
            text-slate-500
          "
          aria-hidden="true"
        />

        <div className="min-w-0">

          <p className="
            text-xs font-semibold text-slate-700
          ">
            Privacy-aware License Analytics
          </p>

          <p className="
            mt-1 text-[11px] leading-relaxed
            text-slate-500
          ">
            Only authorized department-level
            license records are displayed.
            Missing or suppressed values remain N/A.
            Total assignments are shown only when
            all required product counts are available.
            Assignments across multiple products
            do not represent unique employees.
            Color intensity is relative to the
            released counts within each product.
          </p>

        </div>

      </div>


      {/* Source Limitations */}

      {status === "success" &&
        data.sourceLimitations.length > 0 && (

          <details className="
            mt-3 rounded-lg
            border border-slate-200
          ">

            <summary className="
              cursor-pointer px-4 py-3
              text-xs font-medium text-slate-600
              focus-visible:ring-2
              focus-visible:ring-cyan-500
            ">

              <span className="
                inline-flex items-center gap-2
              ">

                <Info
                  size={14}
                  aria-hidden="true"
                />

                View data source limitations

              </span>

            </summary>

            <ul className="
              space-y-2 px-7 pb-4
              text-[11px] leading-relaxed
              text-slate-500
            ">

              {Array.from(
                new Set(data.sourceLimitations),
              ).map((limitation) => (

                <li
                  key={limitation}
                  className="list-disc"
                >
                  {limitation}
                </li>

              ))}

            </ul>

          </details>

        )}

    </section>

  );
}