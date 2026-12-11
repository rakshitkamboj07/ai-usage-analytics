/* =========================================================
   AI Usage Pulse
   License Utilization - Allocation Overview
   ========================================================= */

import { useId, useState } from "react";

import {
  ChartPie,
  Layers3,
  UserCheck,
  UserPlus,
  TriangleAlert,
  LoaderCircle,
  CircleAlert,
  Info,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import type {
  LicenseAllocationChartProps,
  LicenseAllocationItem,
  LicenseSeatStatus,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  validateCount,
  validatePercentage,
  sumCounts,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Allocation Configuration
   ========================================================= */

const ALLOCATION_ORDER: readonly LicenseSeatStatus[] = [
  "assigned",
  "available",
  "overallocated",
];

const ALLOCATION_DETAILS = {
  assigned: {
    label: "Assigned Within Capacity",
    description:
      "Assigned seats within enabled subscription capacity.",
    icon: UserCheck,
    color: "#2563EB",
    classes: "bg-blue-50 text-blue-600",
  },

  available: {
    label: "Available Seats",
    description:
      "Enabled seats available for potential allocation.",
    icon: UserPlus,
    color: "#CBD5E1",
    classes: "bg-slate-100 text-slate-600",
  },

  overallocated: {
    label: "Overallocated Seats",
    description:
      "License assignments exceeding enabled capacity.",
    icon: TriangleAlert,
    color: "#DC2626",
    classes: "bg-red-50 text-red-600",
  },
} as const;


/* =========================================================
   SECTION 02 - Allocation Data Validation
   ========================================================= */

function validateAllocationData(
  data: readonly LicenseAllocationItem[],
): LicenseAllocationItem[] {

  if (data.length !== ALLOCATION_ORDER.length) {
    return [];
  }

  const seen = new Set<LicenseSeatStatus>();

  for (const item of data) {

    if (
      !ALLOCATION_ORDER.includes(item.id) ||
      seen.has(item.id) ||
      validateCount(item.value) === null
    ) {
      return [];
    }

    seen.add(item.id);
  }

  return ALLOCATION_ORDER.flatMap((id) => {

    const item = data.find(
      (record) => record.id === id,
    );

    if (!item) {
      return [];
    }

    return [{
      ...item,

      name: ALLOCATION_DETAILS[id].label,

      color: ALLOCATION_DETAILS[id].color,
    }];
  });
}


/* =========================================================
   SECTION 03 - Chart Tooltip
   ========================================================= */

interface AllocationTooltipProps {
  readonly active?: boolean;

  readonly payload?: readonly {
    readonly payload?: LicenseAllocationItem;
  }[];

  readonly total: number;
}

function AllocationTooltip({
  active,
  payload,
  total,
}: AllocationTooltipProps) {

  const item = payload?.[0]?.payload;

  if (!active || !item) {
    return null;
  }

  const percentage =
    total > 0
      ? item.value / total * 100
      : null;

  return (
    <div className="
      max-w-64 rounded-xl
      border border-slate-200
      bg-white p-3 shadow-lg
    ">

      <div className="flex items-center gap-2">

        <span
          className="h-3 w-3 shrink-0 rounded-sm"
          style={{
            backgroundColor: item.color,
          }}
        />

        <p className="
          text-xs font-medium text-slate-700
        ">
          {item.name}
        </p>

      </div>

      <p className="
        mt-3 text-xl font-bold
        tabular-nums text-slate-900
      ">
        {formatCount(item.value)} seats
      </p>

      <p className="
        mt-1 text-[11px] text-slate-500
      ">
        {formatPercentage(percentage)}
        {" "}of displayed capacity units
      </p>

    </div>
  );
}


/* =========================================================
   SECTION 04 - Main Component
   ========================================================= */

export default function LicenseAllocationChart({
  data,
  utilizationPercent,
  status,
}: LicenseAllocationChartProps) {

  const headingId = useId();

  const [
    selectedCategory,
    setSelectedCategory,
  ] = useState<LicenseSeatStatus | null>(null);

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const allocationData =
    status === "success"
      ? validateAllocationData(data)
      : [];

  const assignedWithinCapacity =
    allocationData.find(
      (item) => item.id === "assigned",
    )?.value ?? null;

  const availableSeats =
    allocationData.find(
      (item) => item.id === "available",
    )?.value ?? null;

  const overallocatedSeats =
    allocationData.find(
      (item) => item.id === "overallocated",
    )?.value ?? null;

  const enabledSeats = sumCounts([
    assignedWithinCapacity,
    availableSeats,
  ]);

  const assignedSeats = sumCounts([
    assignedWithinCapacity,
    overallocatedSeats,
  ]);

  const totalUnits = sumCounts([
    assignedWithinCapacity,
    availableSeats,
    overallocatedSeats,
  ]);

  const validUtilization =
    validatePercentage(utilizationPercent);

  const expectedUtilization =
    enabledSeats !== null &&
    enabledSeats > 0 &&
    assignedSeats !== null
      ? assignedSeats / enabledSeats * 100
      : null;

  const utilizationConsistent =
    expectedUtilization === null
      ? utilizationPercent === null
      : validUtilization !== null &&
        Math.abs(
          validUtilization - expectedUtilization,
        ) <= 0.011;

  const hasData =
    allocationData.length === 3 &&
    totalUnits !== null &&
    enabledSeats !== null &&
    assignedSeats !== null &&
    utilizationConsistent;

  const hasChartData =
    hasData &&
    totalUnits !== null &&
    totalUnits > 0;

  const hasOverallocation =
    hasData &&
    overallocatedSeats !== null &&
    overallocatedSeats > 0;

  const chartData = hasChartData
    ? allocationData.filter(
        (item) => item.value > 0,
      )
    : [];

  const selectedItem =
    allocationData.find(
      (item) => item.id === selectedCategory,
    ) ?? null;


  /* =======================================================
     SECTION 05 - Summary Metrics
     ======================================================= */

  const summaryMetrics = [
    {
      id: "enabled",
      label: "Enabled Capacity",
      value: enabledSeats,
      icon: Layers3,
      classes: "bg-blue-50 text-blue-600",
    },
    {
      id: "assigned",
      label: "Total Assigned",
      value: assignedSeats,
      icon: UserCheck,
      classes: "bg-indigo-50 text-indigo-600",
    },
    {
      id: "available",
      label: "Available Seats",
      value: availableSeats,
      icon: UserPlus,
      classes: "bg-emerald-50 text-emerald-600",
    },
    {
      id: "overallocated",
      label: "Overallocated",
      value: overallocatedSeats,
      icon: TriangleAlert,
      classes: hasOverallocation
        ? "bg-red-50 text-red-600"
        : "bg-slate-100 text-slate-500",
    },
  ];


  /* =======================================================
     SECTION 06 - Main Layout
     ======================================================= */

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        flex h-full min-w-0 flex-col
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >

      {/* Section Header */}

      <div className="flex items-start gap-3">

        <div className="
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-xl bg-blue-50
          text-blue-600
        ">

          <ChartPie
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
            License Allocation Overview
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Distribution of assigned, available
            and overallocated license seats.
          </p>

        </div>

      </div>


      {/* Loading State */}

      {isLoading && (

        <div
          role="status"
          className="
            flex min-h-72 flex-col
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
            Loading license allocation...
          </p>

        </div>

      )}


      {/* Error and Unavailable States */}

      {!isLoading && !hasData && (

        <div
          role={isError ? "alert" : "status"}
          className="
            mt-5 flex min-h-72 flex-col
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
              ? "Unable to load license allocation"
              : isDisabled
                ? "License allocation unavailable for this session"
                : "No consistent allocation inventory available"}

          </p>

          <p className="
            max-w-sm text-xs leading-relaxed
            text-slate-500
          ">
            Allocation information requires
            a validated inventory snapshot.
          </p>

        </div>

      )}


      {/* Available Allocation Content */}

      {hasData && (

        <div className="mt-6 space-y-5">

          {/* Donut Chart */}

          <div className="
            relative rounded-xl
            border border-slate-100
            bg-slate-50/50 p-3
          ">

            {hasChartData ? (

              <div
                className="
                  relative mx-auto
                  h-[280px] w-full
                  max-w-[340px]
                "
                role="img"
                aria-label={
                  `${formatCount(assignedWithinCapacity)} ` +
                  "assigned within capacity, " +
                  `${formatCount(availableSeats)} available, ` +
                  `${formatCount(overallocatedSeats)} overallocated.`
                }
              >

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                >

                  <PieChart>

                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="62%"
                      outerRadius="88%"
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={
                        chartData.length > 1 ? 1 : 0
                      }
                      stroke="#FFFFFF"
                      strokeWidth={1}
                      isAnimationActive={false}
                    >

                      {chartData.map((item) => (

                        <Cell
                          key={item.id}
                          fill={item.color}
                          fillOpacity={
                            selectedCategory === null ||
                            selectedCategory === item.id
                              ? 1
                              : 0.25
                          }
                        />

                      ))}

                    </Pie>

                    <Tooltip
                      content={
                        <AllocationTooltip
                          total={totalUnits ?? 0}
                        />
                      }
                    />

                  </PieChart>

                </ResponsiveContainer>


                {/* Central Allocation Metric */}

                <div className="
                  pointer-events-none absolute
                  inset-0 flex flex-col
                  items-center justify-center
                  px-12 text-center
                ">

                  <p className="
                    text-[11px] font-medium
                    text-slate-500
                  ">
                    Allocation Rate
                  </p>

                  <p className={`
                    mt-1 text-3xl font-bold
                    tracking-tight tabular-nums
                    ${
                      validUtilization !== null &&
                      validUtilization > 100
                        ? "text-red-600"
                        : "text-slate-900"
                    }
                  `}>
                    {formatPercentage(
                      validUtilization,
                    )}
                  </p>

                  <p className="
                    mt-1 text-[10px]
                    text-slate-500
                  ">
                    Assigned / Enabled
                  </p>

                </div>

              </div>

            ) : (

              <div className="
                flex min-h-56 flex-col
                items-center justify-center
                gap-3 text-center
              ">

                <ChartPie
                  size={40}
                  className="text-slate-300"
                  aria-hidden="true"
                />

                <p className="
                  text-sm font-medium
                  text-slate-600
                ">
                  No license capacity recorded
                </p>

                <p className="
                  text-xs text-slate-500
                ">
                  Allocation rate: N/A
                </p>

              </div>

            )}

          </div>


          {/* Interactive Allocation Legend */}

          <div className="space-y-3">

            <div className="
              flex items-center justify-between
              gap-2
            ">

              <h3 className="
                text-xs font-semibold
                text-slate-700
              ">
                Allocation Breakdown
              </h3>

              {selectedCategory !== null && (

                <button
                  type="button"
                  onClick={() =>
                    setSelectedCategory(null)
                  }
                  className="
                    rounded text-[11px]
                    font-medium text-blue-600
                    hover:underline
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                  "
                >
                  Reset selection
                </button>

              )}

            </div>

            {allocationData.map((item) => {

              const details =
                ALLOCATION_DETAILS[item.id];

              const Icon = details.icon;

              const selected =
                selectedCategory === item.id;

              const percentage =
                totalUnits !== null &&
                totalUnits > 0
                  ? item.value / totalUnits * 100
                  : null;

              return (

                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setSelectedCategory(
                      selected ? null : item.id,
                    )
                  }
                  className={`
                    flex w-full items-center
                    gap-3 rounded-xl border
                    p-3 text-left
                    transition-colors
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                    ${
                      selected
                        ? "border-blue-300 bg-blue-50/50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }
                  `}
                >

                  <div className={`
                    flex h-9 w-9 shrink-0
                    items-center justify-center
                    rounded-lg
                    ${details.classes}
                  `}>

                    <Icon
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />

                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="
                      text-xs font-medium
                      text-slate-700
                    ">
                      {details.label}
                    </p>

                    <div className="
                      mt-1 flex items-center gap-1.5
                    ">

                      <span
                        aria-hidden="true"
                        className="
                          h-2 w-2 rounded-sm
                        "
                        style={{
                          backgroundColor:
                            item.color,
                        }}
                      />

                      <span className="
                        text-[11px] text-slate-500
                      ">
                        {formatPercentage(
                          percentage,
                        )}
                        {" "}of displayed units
                      </span>

                    </div>

                  </div>

                  <span className={`
                    text-lg font-bold
                    tabular-nums
                    ${
                      item.id === "overallocated" &&
                      item.value > 0
                        ? "text-red-600"
                        : "text-slate-900"
                    }
                  `}>

                    {formatCount(item.value)}

                  </span>

                </button>

              );

            })}

          </div>


          {/* Selected Category Details */}

          {selectedItem && (

            <div
              aria-live="polite"
              className="
                rounded-xl border
                border-slate-200
                bg-slate-50 p-4
              "
            >

              <p className="
                text-xs font-semibold
                text-slate-700
              ">
                {
                  ALLOCATION_DETAILS[
                    selectedItem.id
                  ].label
                }
              </p>

              <p className="
                mt-1 text-xs leading-relaxed
                text-slate-500
              ">
                {
                  ALLOCATION_DETAILS[
                    selectedItem.id
                  ].description
                }
              </p>

              <p className="
                mt-2 text-lg font-bold
                tabular-nums text-slate-900
              ">
                {formatCount(
                  selectedItem.value,
                )}{" "}seats
              </p>

            </div>

          )}


          {/* Inventory Summary */}

          <div className="
            grid grid-cols-2 gap-3
          ">

            {summaryMetrics.map((metric) => {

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
                    ${metric.classes}
                  `}>

                    <Icon
                      size={16}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />

                  </div>

                  <p className="
                    mt-3 break-words
                    text-xl font-bold
                    tracking-tight tabular-nums
                    text-slate-900
                  ">
                    {formatCount(metric.value)}
                  </p>

                  <p className="
                    mt-1 text-[11px]
                    leading-relaxed text-slate-500
                  ">
                    {metric.label}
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
                  mt-0.5 shrink-0 text-red-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-red-700
                ">
                  Product Capacity Exceeded
                </p>

                <p className="
                  mt-1 text-xs leading-relaxed
                  text-red-600
                ">

                  {formatCount(overallocatedSeats)}
                  {" "}license assignment(s)
                  exceed individual product capacity.
                  Available seats in other products
                  do not offset these assignments.

                </p>

              </div>

            </div>

          )}

        </div>

      )}


      {/* Metric Interpretation */}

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
          text-[11px] leading-relaxed
          text-slate-500
        ">
          The chart includes assigned seats within
          capacity, available seats and additional
          overallocated assignments. The central
          allocation rate uses total assigned seats
          divided by enabled capacity. License
          allocation does not establish actual
          employee activity.
        </p>

      </div>

    </section>
  );
}