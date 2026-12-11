/* =========================================================
   AI Usage Pulse
   License Utilization - Interactive License Capacity Map
   ========================================================= */

import { useState, useId } from "react";

import {
  UsersRound,
  UserRound,
  UserCheck,
  UserPlus,
  TriangleAlert,
  Layers3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  CircleAlert,
  Info,
} from "lucide-react";

import type {
  LicenseCapacityMapProps,
  LicenseSeatStatus,
  LicenseCapacityData,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  formatSnapshotDate,
  validateCount,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

const SEATS_PER_PAGE = 120;

type SeatFilter = "all" | LicenseSeatStatus;

const SEAT_FILTERS: readonly {
  value: SeatFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All Seats",
  },
  {
    value: "assigned",
    label: "Assigned",
  },
  {
    value: "available",
    label: "Available",
  },
  {
    value: "overallocated",
    label: "Overallocated",
  },
];

const SEAT_STYLES = {
  assigned: {
    label: "Assigned within capacity",
    classes:
      "border-blue-200 bg-blue-600 text-white",
    legendClasses:
      "border-blue-200 bg-blue-600",
  },

  available: {
    label: "Available",
    classes:
      "border-slate-200 bg-slate-100 text-slate-400",
    legendClasses:
      "border-slate-200 bg-slate-100",
  },

  overallocated: {
    label: "Overallocated",
    classes:
      "border-red-200 bg-red-500 text-white",
    legendClasses:
      "border-red-200 bg-red-500",
  },
} as const;


/* =========================================================
   SECTION 02 - Seat Range Definitions
   ========================================================= */

interface SeatRange {
  readonly status: LicenseSeatStatus;
  readonly start: number;
  readonly count: number;
}

interface VisibleSeat {
  readonly seatNumber: number;
  readonly status: LicenseSeatStatus;
}


/* =========================================================
   SECTION 03 - Capacity Validation
   ========================================================= */

function isValidCapacity(
  product: LicenseCapacityData,
): boolean {

  const enabled = validateCount(
    product.totalCapacity,
  );

  const assigned = validateCount(
    product.assignedSeats,
  );

  const available = validateCount(
    product.availableSeats,
  );

  const overallocated = validateCount(
    product.overallocatedSeats,
  );

  if (
    enabled === null ||
    assigned === null ||
    available === null ||
    overallocated === null
  ) {
    return false;
  }

  return (
    available === Math.max(enabled - assigned, 0) &&
    overallocated === Math.max(assigned - enabled, 0)
  );
}


/* =========================================================
   SECTION 04 - Generate Seat Ranges

   Seats are anonymous capacity units.
   They are not employee records.
   ========================================================= */

function getSeatRanges(
  product: LicenseCapacityData,
): SeatRange[] {

  const assignedWithinCapacity =
    Math.min(
      product.assignedSeats,
      product.totalCapacity,
    );

  return [
    {
      status: "assigned",
      start: 1,
      count: assignedWithinCapacity,
    },
    {
      status: "available",
      start: assignedWithinCapacity + 1,
      count: product.availableSeats,
    },
    {
      status: "overallocated",
      start: product.totalCapacity + 1,
      count: product.overallocatedSeats,
    },
  ];
}


/* =========================================================
   SECTION 05 - Paginated Seat Generation

   Only visible seats are rendered.
   Large inventories do not create thousands
   of unnecessary DOM elements.
   ========================================================= */

function getVisibleSeats(
  ranges: readonly SeatRange[],
  offset: number,
  limit: number,
): VisibleSeat[] {

  const result: VisibleSeat[] = [];

  let remainingOffset = offset;

  for (const range of ranges) {

    if (remainingOffset >= range.count) {
      remainingOffset -= range.count;
      continue;
    }

    const remainingCapacity =
      limit - result.length;

    const count = Math.min(
      range.count - remainingOffset,
      remainingCapacity,
    );

    for (
      let index = 0;
      index < count;
      index += 1
    ) {

      result.push({
        seatNumber:
          range.start +
          remainingOffset +
          index,

        status: range.status,
      });
    }

    remainingOffset = 0;

    if (result.length >= limit) {
      break;
    }
  }

  return result;
}


/* =========================================================
   SECTION 06 - Main Component
   ========================================================= */

export default function LicenseCapacityMap({
  products,
  status,
}: LicenseCapacityMapProps) {

  const headingId = useId();
  const productSelectId = useId();

  const [
    selectedProductId,
    setSelectedProductId,
  ] = useState<number | null>(null);

  const [
    selectedFilter,
    setSelectedFilter,
  ] = useState<SeatFilter>("all");

  const [page, setPage] = useState(1);

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const validProducts = status === "success"
    ? products.filter(isValidCapacity)
    : [];

  const selectedProduct =
    validProducts.find(
      (product) =>
        product.productId === selectedProductId,
    ) ??
    validProducts[0] ??
    null;

  const ranges = selectedProduct
    ? getSeatRanges(selectedProduct)
    : [];

  const filteredRanges =
    selectedFilter === "all"
      ? ranges
      : ranges.filter(
          (range) =>
            range.status === selectedFilter,
        );

  const totalVisibleSeats =
    filteredRanges.reduce(
      (total, range) => total + range.count,
      0,
    );

  const totalPages = Math.max(
    1,
    Math.ceil(
      totalVisibleSeats / SEATS_PER_PAGE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const offset =
    (currentPage - 1) * SEATS_PER_PAGE;

  const visibleSeats = getVisibleSeats(
    filteredRanges,
    offset,
    SEATS_PER_PAGE,
  );

  const assignedWithinCapacity =
    selectedProduct
      ? Math.min(
          selectedProduct.assignedSeats,
          selectedProduct.totalCapacity,
        )
      : 0;

  const hasOverallocation =
    selectedProduct !== null &&
    selectedProduct.overallocatedSeats > 0;


  /* =======================================================
     SECTION 07 - Dynamic Summary Metrics
     ======================================================= */

  const metrics = [
    {
      id: "capacity",

      label: "Enabled Capacity",

      value:
        selectedProduct?.totalCapacity ?? null,

      icon: Layers3,

      color: "text-blue-600",

      background: "bg-blue-50",
    },
    {
      id: "assigned",

      label: "Assigned Seats",

      value:
        selectedProduct?.assignedSeats ?? null,

      icon: UserCheck,

      color: "text-indigo-600",

      background: "bg-indigo-50",
    },
    {
      id: "available",

      label: "Available Seats",

      value:
        selectedProduct?.availableSeats ?? null,

      icon: UserPlus,

      color: "text-emerald-600",

      background: "bg-emerald-50",
    },
    {
      id: "overallocated",

      label: "Overallocated",

      value:
        selectedProduct?.overallocatedSeats ??
        null,

      icon: TriangleAlert,

      color: hasOverallocation
        ? "text-red-600"
        : "text-slate-500",

      background: hasOverallocation
        ? "bg-red-50"
        : "bg-slate-100",
    },
  ];


  /* =======================================================
     SECTION 08 - Main Layout
     ======================================================= */

  return (

    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        flex h-full min-w-0 flex-col
        rounded-2xl border border-slate-200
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
            rounded-xl bg-blue-50
            text-blue-600
          ">

            <UsersRound
              size={22}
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
              License Capacity Map
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Interactive visualization of
              subscription seat allocation.
            </p>

          </div>

        </div>

        {selectedProduct && (

          <div className="
            flex items-center gap-1.5
            rounded-lg border border-slate-200
            bg-slate-50 px-3 py-2
            text-[11px] text-slate-600
          ">

            <CalendarDays
              size={14}
              aria-hidden="true"
            />

            {formatSnapshotDate(
              selectedProduct.snapshotDate,
            )}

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
            className="animate-spin text-blue-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Loading license capacity...
          </p>

        </div>

      )}


      {/* Error and Unavailable State */}

      {!isLoading && !selectedProduct && (

        <div
          role={isError ? "alert" : "status"}
          className="
            flex min-h-64 flex-col
            items-center justify-center
            gap-3 rounded-xl
            border border-dashed
            border-slate-200
            bg-slate-50 p-6 text-center
          "
        >

          <CircleAlert
            size={30}
            className="text-slate-400"
            aria-hidden="true"
          />

          <p className="
            text-sm font-medium
            text-slate-700
          ">

            {isError
              ? "Unable to load license capacity"
              : isDisabled
                ? "License capacity unavailable for this session"
                : "No validated license inventory available"}

          </p>

          <p className="
            max-w-sm text-xs
            leading-relaxed text-slate-500
          ">
            Capacity information will appear
            when an authorized inventory
            response is available.
          </p>

        </div>

      )}


      {/* Available Capacity Content */}

      {selectedProduct && (

        <div className="mt-6 space-y-5">

          {/* Product Selector */}

          <div className="
            flex flex-col gap-3
            rounded-xl border border-slate-200
            bg-slate-50 p-4
            sm:flex-row sm:items-end
            sm:justify-between
          ">

            <div className="
              min-w-0 flex-1
            ">

              <label
                htmlFor={productSelectId}
                className="
                  mb-2 block text-xs
                  font-medium text-slate-600
                "
              >
                Select Licensed Product
              </label>

              <select
                id={productSelectId}
                value={selectedProduct.productId}
                onChange={(event) => {

                  setSelectedProductId(
                    Number(event.target.value),
                  );

                  setSelectedFilter("all");

                  setPage(1);
                }}
                className="
                  w-full rounded-lg
                  border border-slate-200
                  bg-white px-3 py-2.5
                  text-sm font-medium
                  text-slate-700
                  outline-none
                  focus-visible:ring-2
                  focus-visible:ring-blue-500
                "
              >

                {validProducts.map((product) => (

                  <option
                    key={product.productId}
                    value={product.productId}
                  >
                    {product.productName}
                  </option>

                ))}

              </select>

            </div>

            <div className="
              shrink-0 sm:text-right
            ">

              <p className="
                text-[11px] text-slate-500
              ">
                Allocation Rate
              </p>

              <p className={`
                mt-1 text-2xl font-bold
                tracking-tight tabular-nums
                ${
                  hasOverallocation
                    ? "text-red-600"
                    : "text-blue-600"
                }
              `}>

                {formatPercentage(
                  selectedProduct.utilizationPercent,
                )}

              </p>

            </div>

          </div>


          {/* Seat Filter Controls */}

          <div
            role="group"
            aria-label="Filter license seats"
            className="
              flex flex-wrap items-center gap-2
            "
          >

            {SEAT_FILTERS.map((filter) => {

              const active =
                selectedFilter === filter.value;

              return (

                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {

                    setSelectedFilter(
                      filter.value,
                    );

                    setPage(1);
                  }}
                  className={`
                    rounded-lg border
                    px-3 py-2 text-xs
                    font-medium transition-colors
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                    ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }
                  `}
                >

                  {filter.label}

                </button>

              );

            })}

          </div>


          {/* Seat Visualization */}

          <div className="
            rounded-xl border border-slate-200
            bg-slate-50/60 p-4 sm:p-5
          ">

            {visibleSeats.length > 0 ? (

              <div
                role="img"
                aria-label={
                  `${selectedProduct.productName}: ` +
                  `${formatCount(assignedWithinCapacity)} assigned within capacity, ` +
                  `${formatCount(selectedProduct.availableSeats)} available, ` +
                  `${formatCount(selectedProduct.overallocatedSeats)} overallocated. ` +
                  `Showing ${formatCount(visibleSeats.length)} seats for the selected filter.`
                }
                className="
                  grid gap-1.5 sm:gap-2
                "
                style={{
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(24px, 1fr))",
                }}
              >

                {visibleSeats.map((seat) => {

                  const appearance =
                    SEAT_STYLES[seat.status];

                  return (

                    <div
                      key={
                        `${selectedProduct.productId}-${seat.seatNumber}`
                      }
                      aria-hidden="true"
                      title={
                        `Capacity unit ${seat.seatNumber}: ` +
                        appearance.label
                      }
                      className={`
                        flex aspect-square
                        min-w-0 items-center
                        justify-center rounded-md
                        border transition-transform
                        hover:scale-110
                        motion-reduce:transition-none
                        ${appearance.classes}
                      `}
                    >

                      <UserRound
                        size={15}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />

                    </div>

                  );

                })}

              </div>

            ) : (

              <div className="
                flex min-h-32 flex-col
                items-center justify-center
                gap-2 text-center
              ">

                <UsersRound
                  size={28}
                  className="text-slate-300"
                  aria-hidden="true"
                />

                <p className="
                  text-xs text-slate-500
                ">
                  No seats match the selected filter.
                </p>

              </div>

            )}


            {/* Pagination */}

            <div className="
              mt-4 flex flex-wrap
              items-center justify-between
              gap-3 border-t
              border-slate-200 pt-4
            ">

              <p
                aria-live="polite"
                className="
                  text-[11px] text-slate-500
                "
              >

                {totalVisibleSeats > 0
                  ? (
                      `Showing ${formatCount(offset + 1)}–` +
                      `${formatCount(offset + visibleSeats.length)} ` +
                      `of ${formatCount(totalVisibleSeats)} seats`
                    )
                  : "No matching seats"}

              </p>

              {totalPages > 1 && (

                <div className="
                  flex items-center gap-2
                ">

                  <button
                    type="button"
                    aria-label="Previous seat page"
                    disabled={currentPage <= 1}
                    onClick={() =>
                      setPage(
                        Math.max(
                          1,
                          currentPage - 1,
                        ),
                      )
                    }
                    className="
                      rounded-md border
                      border-slate-200 bg-white
                      p-1.5 text-slate-600
                      hover:bg-slate-100
                      focus-visible:ring-2
                      focus-visible:ring-blue-500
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
                    text-xs font-medium
                    text-slate-600
                  ">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    aria-label="Next seat page"
                    disabled={
                      currentPage >= totalPages
                    }
                    onClick={() =>
                      setPage(
                        Math.min(
                          totalPages,
                          currentPage + 1,
                        ),
                      )
                    }
                    className="
                      rounded-md border
                      border-slate-200 bg-white
                      p-1.5 text-slate-600
                      hover:bg-slate-100
                      focus-visible:ring-2
                      focus-visible:ring-blue-500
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

              )}

            </div>

          </div>


          {/* Seat Legend */}

          <div className="
            flex flex-wrap items-center
            justify-center gap-x-5 gap-y-3
          ">

            {ranges.map((range) => (

              <div
                key={range.status}
                className="
                  flex items-center gap-2
                "
              >

                <span
                  aria-hidden="true"
                  className={`
                    h-3 w-3 rounded-sm border
                    ${
                      SEAT_STYLES[range.status]
                        .legendClasses
                    }
                  `}
                />

                <span className="
                  text-[11px] text-slate-600
                ">

                  {SEAT_STYLES[range.status].label}

                  {" "}

                  <strong className="
                    font-semibold text-slate-800
                  ">

                    ({formatCount(range.count)})

                  </strong>

                </span>

              </div>

            ))}

          </div>


          {/* Capacity Summary */}

          <div className="
            grid grid-cols-2 gap-3
            xl:grid-cols-4
          ">

            {metrics.map((metric) => {

              const Icon = metric.icon;

              return (

                <div
                  key={metric.id}
                  className="
                    min-w-0 rounded-xl
                    border border-slate-200
                    bg-white p-3
                  "
                >

                  <div className={`
                    flex h-8 w-8
                    items-center justify-center
                    rounded-lg
                    ${metric.background}
                    ${metric.color}
                  `}>

                    <Icon
                      size={16}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />

                  </div>

                  <p className="
                    mt-3 text-[11px]
                    text-slate-500
                  ">
                    {metric.label}
                  </p>

                  <p className={`
                    mt-1 break-words
                    text-xl font-bold
                    tracking-tight tabular-nums
                    ${metric.color}
                  `}>
                    {formatCount(metric.value)}
                  </p>

                </div>

              );

            })}

          </div>


          {/* Overallocation Warning */}

          {hasOverallocation && (

            <div className="
              flex items-start gap-3
              rounded-xl border border-red-200
              bg-red-50 p-4
            ">

              <TriangleAlert
                size={19}
                className="
                  mt-0.5 shrink-0
                  text-red-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-red-700
                ">
                  License Capacity Exceeded
                </p>

                <p className="
                  mt-1 text-xs
                  leading-relaxed text-red-600
                ">

                  {formatCount(
                    selectedProduct.overallocatedSeats,
                  )}{" "}
                  license assignments exceed
                  enabled subscription capacity.
                  Review the inventory with the
                  license administrator.

                </p>

              </div>

            </div>

          )}


          {/* Interpretation Note */}

          <div className="
            flex items-start gap-2
            border-t border-slate-100
            pt-4 text-[11px]
            leading-relaxed text-slate-500
          ">

            <Info
              size={15}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />

            <p>
              Each icon represents one anonymous
              license capacity unit, not an
              identified employee. Seat assignment
              does not establish actual product usage.
            </p>

          </div>

        </div>

      )}

    </section>

  );
}