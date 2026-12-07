
import {
  useEffect,
  useState,
} from "react";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  AlertTriangle,
  AlertCircle,
} from "lucide-react";

import type {
  DashboardLicenseTotals,
} from "../../features/dashboard/dashboard.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface TeamsPremiumLicenseAllocationChartProps {
  readonly data: DashboardLicenseTotals | null;
  readonly isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

function isValidCount(value: number): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function formatPercentage(value: number): string {
  return `${value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}%`;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* =========================================
   SECTION 03 - Inventory Validation

   Available and overallocated seats are
   calculated separately for each SKU.

   Enabled seats =
     assigned within capacity + available.

   Total assigned =
     assigned within capacity + overallocated.
   ========================================= */

function validateInventory(
  data: DashboardLicenseTotals,
): boolean {

  const {
    enabledSeats,
    consumedSeats,
    availableSeats,
    overallocatedSeats,
    snapshotDate,
  } = data;

  if (
    ![
      enabledSeats,
      consumedSeats,
      availableSeats,
      overallocatedSeats,
    ].every(isValidCount)
  ) {
    return false;
  }

  if (
    overallocatedSeats > consumedSeats ||
    availableSeats > enabledSeats
  ) {
    return false;
  }

  const assignedWithinCapacity =
    consumedSeats - overallocatedSeats;

  if (
    assignedWithinCapacity !==
    enabledSeats - availableSeats
  ) {
    return false;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(snapshotDate)) {
    return false;
  }

  const date = new Date(
    `${snapshotDate}T00:00:00Z`,
  );

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === snapshotDate
  );
}

/* =========================================
   SECTION 04 - Main Chart Component
   ========================================= */

export default function TeamsPremiumLicenseAllocationChart({
  data,
  isLoading = false,
}: TeamsPremiumLicenseAllocationChartProps) {

  /* =======================================
     Reduced Motion Preference
     ======================================= */

  const [animationEnabled, setAnimationEnabled] =
    useState(false);

  useEffect(() => {

    const preference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    function updatePreference() {
      setAnimationEnabled(!preference.matches);
    }

    updatePreference();

    preference.addEventListener(
      "change",
      updatePreference,
    );

    return () => {
      preference.removeEventListener(
        "change",
        updatePreference,
      );
    };

  }, []);

  /* =======================================
     Validated Inventory Metrics
     ======================================= */

  const inventory =
    data !== null && validateInventory(data)
      ? data
      : null;

  const totalLicenses =
    inventory?.enabledSeats ?? 0;

  const totalAssigned =
    inventory?.consumedSeats ?? 0;

  const availableLicenses =
    inventory?.availableSeats ?? 0;

  const overallocatedSeats =
    inventory?.overallocatedSeats ?? 0;

  const assignedWithinCapacity =
    totalAssigned - overallocatedSeats;

  const allocationRate =
    inventory !== null && totalLicenses > 0
      ? (totalAssigned / totalLicenses) * 100
      : null;

  /* =======================================
     Donut Segments

     Overallocation is intentionally excluded
     from the enabled-capacity donut.
     ======================================= */

  const chartData = [
    {
      id: "assigned-capacity",
      name: "Assigned within capacity",
      value: assignedWithinCapacity,
      color: "#7C3AED",
    },
    {
      id: "available-capacity",
      name: "Available licenses",
      value: availableLicenses,
      color: "#10B981",
    },
  ];

  const visibleChartData =
    chartData.filter(
      (item) => item.value > 0,
    );

  const summaryMetrics = [
    {
      id: "assigned",
      title: "Total Assigned",
      value: formatCount(totalAssigned),
      color: "text-slate-900",
    },
    {
      id: "allocation",
      title: "Allocation Rate",
      value:
        allocationRate !== null
          ? formatPercentage(allocationRate)
          : "—",
      color: "text-violet-700",
    },
    {
      id: "overallocated",
      title: "Overallocated",
      value: formatCount(overallocatedSeats),
      color:
        overallocatedSeats > 0
          ? "text-orange-600"
          : "text-slate-900",
    },
  ];

  return (
    <section
      className="
        @container flex min-h-[460px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-violet-200
        hover:shadow-[0_4px_20px_rgba(124,58,237,0.08)]
        motion-reduce:transition-none
      "
    >

      {/* =================================
          Chart Header
          ================================= */}

      <div className="
        mb-3 flex min-h-[64px]
        flex-wrap items-start
        justify-between gap-2
      ">

        <div className="min-w-0">

          <h2 className="
            text-[15px] font-bold
            text-slate-900
          ">
            Teams Premium License Allocation
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Assigned capacity and available
            license seats.
          </p>

        </div>

        {!isLoading && inventory !== null && (

          <span className="
            rounded-md border border-violet-100
            bg-violet-50 px-2 py-1
            text-[10px] font-medium
            text-violet-700
          ">
            License Inventory
          </span>

        )}

      </div>

      {/* =================================
          Loading State
          ================================= */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[300px] flex-1
            flex-col items-center
            justify-center gap-5
          "
        >

          <div className="
            h-40 w-40 animate-pulse
            rounded-full border-[24px]
            border-slate-100
            motion-reduce:animate-none
          "/>

          <div className="
            h-4 w-40 animate-pulse
            rounded bg-slate-100
            motion-reduce:animate-none
          "/>

          <span className="sr-only">
            Loading Teams Premium license allocation.
          </span>

        </div>

      ) : inventory === null ? (

        /* ===============================
           Unavailable or Invalid Data
           =============================== */

        <div
          role="status"
          className="
            flex min-h-[300px] flex-1
            flex-col items-center
            justify-center gap-3
            px-4 text-center
          "
        >

          <div className="
            flex h-11 w-11 items-center
            justify-center rounded-full
            bg-slate-100 text-slate-500
          ">
            <AlertCircle
              size={21}
              aria-hidden="true"
            />
          </div>

          <p className="
            text-sm font-medium
            text-slate-700
          ">
            License allocation unavailable
          </p>

          <p className="
            max-w-xs text-xs leading-relaxed
            text-slate-500
          ">
            {data === null
              ? "No verified Teams Premium license inventory is available."
              : "The supplied license inventory is inconsistent."}
          </p>

        </div>

      ) : (

        <>

          {/* =============================
              Donut and Legend
              ============================= */}

          <div className="
            grid min-h-[240px]
            grid-cols-1 items-center
            gap-4
            @min-[440px]:grid-cols-[1.1fr_1fr]
          ">

            <div className="
              relative h-[240px]
              w-full min-w-0
            ">

              {totalLicenses > 0 ? (

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >

                  <PieChart>

                    <Pie
                      data={visibleChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="62%"
                      outerRadius="88%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      animationBegin={100}
                      animationDuration={850}
                      animationEasing="ease-out"
                      isAnimationActive={
                        animationEnabled
                      }
                    >

                      {visibleChartData.map(
                        (item) => (

                          <Cell
                            key={item.id}
                            fill={item.color}
                            className="
                              transition-opacity
                              duration-200
                              hover:opacity-80
                              motion-reduce:transition-none
                            "
                          />

                        ),
                      )}

                    </Pie>

                    <Tooltip
                      formatter={(value) => {

                        const count = Number(value);

                        const percentage =
                          (count / totalLicenses) * 100;

                        return [
                          `${formatCount(count)} (${formatPercentage(percentage)})`,
                          "License seats",
                        ];

                      }}
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #D7E0ED",
                        borderRadius: "8px",
                        padding: "8px 12px",
                        fontSize: "12px",
                        boxShadow:
                          "0 4px 12px rgba(15,23,42,0.08)",
                      }}
                    />

                  </PieChart>

                </ResponsiveContainer>

              ) : (

                <div className="
                  absolute inset-0
                  flex items-center justify-center
                ">

                  <div className="
                    h-40 w-40 rounded-full
                    border-[24px] border-slate-100
                  "/>

                </div>

              )}

              {/* Donut Center */}

              <div className="
                pointer-events-none
                absolute inset-0 flex
                flex-col items-center
                justify-center
              ">

                <span className="
                  text-3xl font-bold
                  tracking-tight tabular-nums
                  text-slate-900
                ">
                  {formatCount(totalLicenses)}
                </span>

                <span className="
                  mt-1 text-[11px]
                  font-medium text-slate-500
                ">
                  Total Licenses
                </span>

              </div>

            </div>

            {/* ===========================
                License Capacity Legend
                =========================== */}

            <div className="space-y-4">

              {chartData.map((item) => {

                const percentage =
                  totalLicenses > 0
                    ? (item.value / totalLicenses) * 100
                    : null;

                return (

                  <div
                    key={item.id}
                    className="
                      rounded-lg border
                      border-slate-100
                      bg-slate-50/40 p-3
                      transition-colors
                      hover:bg-slate-50
                    "
                  >

                    <div className="
                      flex items-center
                      justify-between gap-2
                    ">

                      <div className="
                        flex min-w-0
                        items-center gap-2
                      ">

                        <span
                          className="
                            h-2.5 w-2.5 shrink-0
                            rounded-full
                          "
                          style={{
                            backgroundColor:
                              item.color,
                          }}
                        />

                        <span className="
                          text-xs font-medium
                          text-slate-600
                        ">
                          {item.name}
                        </span>

                      </div>

                      <span className="
                        shrink-0 text-xs
                        font-semibold
                        text-slate-700
                      ">
                        {percentage !== null
                          ? formatPercentage(percentage)
                          : "—"}
                      </span>

                    </div>

                    <p className="
                      mt-1 pl-[18px]
                      text-xl font-bold
                      tabular-nums text-slate-900
                    ">
                      {formatCount(item.value)}
                    </p>

                  </div>

                );

              })}

            </div>

          </div>

          {/* =============================
              Summary Metrics
              ============================= */}

          <div className="
            mt-4 grid grid-cols-3
            gap-2 border-t
            border-slate-100 pt-4
          ">

            {summaryMetrics.map((metric) => (

              <div
                key={metric.id}
                className="
                  min-w-0 rounded-lg
                  border border-slate-100
                  bg-slate-50/50 p-2.5
                "
              >

                <p className="
                  text-[10px] font-medium
                  leading-relaxed text-slate-500
                ">
                  {metric.title}
                </p>

                <p className={`
                  mt-1 break-words
                  text-lg font-bold
                  tracking-tight tabular-nums
                  ${metric.color}
                `}>
                  {metric.value}
                </p>

              </div>

            ))}

          </div>

          {/* =============================
              Overallocation Information
              ============================= */}

          {overallocatedSeats > 0 && (

            <div className="
              mt-3 flex items-start
              gap-2 rounded-lg
              border border-orange-100
              bg-orange-50 px-3 py-2
            ">

              <AlertTriangle
                size={15}
                className="
                  mt-0.5 shrink-0
                  text-orange-600
                "
                aria-hidden="true"
              />

              <p className="
                text-[11px] leading-relaxed
                text-orange-800
              ">
                {formatCount(overallocatedSeats)}
                {" "}
                {overallocatedSeats === 1
                  ? "seat exceeds"
                  : "seats exceed"}
                {" "}
                enabled product capacity.
                Overallocation is excluded
                from the donut and included
                in total assigned licenses.
              </p>

            </div>

          )}

          {totalLicenses === 0 && (

            <p className="
              mt-3 text-xs text-slate-500
            ">
              No enabled license capacity exists
              in this inventory snapshot.
              Allocation percentages are unavailable.
            </p>

          )}

          {/* =============================
              Reporting Footer
              ============================= */}

          <div className="mt-auto pt-4">

            <p className="
              text-[10px] leading-relaxed
              text-slate-500
            ">
              Inventory snapshot:{" "}
              {formatDate(inventory.snapshotDate)}
            </p>

            <p className="
              mt-1 text-[10px]
              leading-relaxed text-slate-400
            ">
              License allocation does not
              represent active employee usage.
            </p>

          </div>

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses validated backend license inventory.

   - No mock or hardcoded analytics.

   - Missing inventory is not treated as zero.

   - Donut segments reconcile to enabled seats.

   - Overallocation is displayed separately.

   - Allocation rates may exceed 100%.

   - Zero enabled seats produce no percentage.

   - Supports reduced motion preferences.

   - No employee-level activity information.

   ========================================= */
