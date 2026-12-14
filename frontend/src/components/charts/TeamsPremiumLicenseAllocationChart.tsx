
import { useEffect, useState } from "react";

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
  return Number.isSafeInteger(value) && value >= 0;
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

  /* Reduced Motion Preference */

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

  /* Validated Inventory */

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

  /* Donut Segments */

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
    chartData.filter((item) => item.value > 0);

  return (
    <section
      aria-label="Teams Premium License Allocation"
      aria-busy={isLoading}
      className="
        @container flex min-h-[360px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-violet-200
        hover:shadow-[0_4px_16px_rgba(124,58,237,0.06)]
        motion-reduce:transition-none
      "
    >

      {/* =================================
          SECTION 05 - Chart Header
          ================================= */}

      <header className="
        mb-3 flex flex-wrap items-start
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
            Distribution of enabled license capacity.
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

      </header>

      {/* =================================
          SECTION 06 - Loading State
          ================================= */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[240px] flex-1
            flex-col items-center
            justify-center gap-4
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

        /* Unavailable State */

        <div
          role="status"
          className="
            flex min-h-[240px] flex-1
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
            <AlertCircle size={21} aria-hidden="true" />
          </div>

          <p className="
            text-sm font-medium text-slate-700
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
              SECTION 07 - Donut and Legend
              ============================= */}

          <div className="
            grid flex-1 grid-cols-1
            items-center gap-4
            @min-[390px]:grid-cols-[1.1fr_1fr]
          ">

            <div className="
              relative h-[220px]
              w-full min-w-0
            ">

              {totalLicenses > 0 ? (

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                >
                  <PieChart>
                    <Pie
                      data={visibleChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="65%"
                      outerRadius="88%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      animationBegin={100}
                      animationDuration={700}
                      animationEasing="ease-out"
                      isAnimationActive={animationEnabled}
                    >
                      {visibleChartData.map((item) => (
                        <Cell
                          key={item.id}
                          fill={item.color}
                          className="
                            transition-opacity
                            duration-200
                            hover:opacity-85
                            motion-reduce:transition-none
                          "
                        />
                      ))}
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
                  absolute inset-0 flex
                  items-center justify-center
                ">
                  <div className="
                    h-40 w-40 rounded-full
                    border-[24px] border-slate-100
                  "/>
                </div>

              )}

              {/* Donut Center */}

              <div className="
                pointer-events-none absolute
                inset-0 flex flex-col
                items-center justify-center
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
                  Enabled Licenses
                </span>
              </div>

            </div>

            {/* Compact Legend */}

            <div className="
              min-w-0 divide-y divide-slate-100
            ">

              {chartData.map((item) => {
                const percentage =
                  totalLicenses > 0
                    ? (item.value / totalLicenses) * 100
                    : null;

                return (
                  <div
                    key={item.id}
                    className="py-3"
                  >
                    <div className="
                      flex items-center gap-2
                    ">
                      <span
                        className="
                          h-2.5 w-2.5 shrink-0
                          rounded-full
                        "
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      <span className="
                        text-xs font-medium
                        leading-relaxed text-slate-600
                      ">
                        {item.name}
                      </span>
                    </div>

                    <div className="
                      mt-2 flex flex-wrap
                      items-baseline justify-between
                      gap-2 pl-[18px]
                    ">
                      <span className="
                        text-2xl font-bold
                        tracking-tight tabular-nums
                        text-slate-900
                      ">
                        {formatCount(item.value)}
                      </span>

                      <span
                        className="
                          text-xs font-semibold
                          tabular-nums
                        "
                        style={{
                          color: item.id === "available-capacity"
                            ? "#047857"
                            : "#6D28D9",
                        }}
                      >
                        {percentage !== null
                          ? formatPercentage(percentage)
                          : "\u2014"}
                      </span>
                    </div>
                  </div>
                );
              })}

            </div>

          </div>

          {/* =============================
              SECTION 08 - Overallocation
              ============================= */}

          {overallocatedSeats > 0 && (
            <div className="
              mt-3 flex items-start gap-2.5
              rounded-lg border border-amber-100
              bg-amber-50/60 px-3 py-2.5
            ">
              <AlertTriangle
                size={16}
                className="
                  mt-0.5 shrink-0 text-amber-600
                "
                aria-hidden="true"
              />

              <div className="min-w-0">
                <p className="
                  text-xs font-semibold
                  text-amber-800
                ">
                  {formatCount(overallocatedSeats)}
                  {" "}
                  {overallocatedSeats === 1
                    ? "seat"
                    : "seats"}
                  {" above enabled capacity"}
                </p>

                <p className="
                  mt-1 text-[11px]
                  leading-relaxed text-amber-700
                ">
                  Excluded from the donut but included
                  in total assigned licenses
                  ({formatCount(totalAssigned)}).
                </p>
              </div>
            </div>
          )}

          {totalLicenses === 0 && (
            <p className="
              mt-3 text-xs leading-relaxed
              text-slate-500
            ">
              No enabled license capacity exists
              in this inventory snapshot.
              Allocation percentages are unavailable.
            </p>
          )}

          {/* =============================
              SECTION 09 - Reporting Footer
              ============================= */}

          <footer className="
            mt-4 flex flex-wrap
            items-center justify-between
            gap-x-3 gap-y-1
            border-t border-slate-100
            pt-3 text-[11px]
            leading-relaxed text-slate-500
          ">
            <span>
              Snapshot:{" "}
              {formatDate(inventory.snapshotDate)}
            </span>

            <span>
              Allocation, not active usage.
            </span>
          </footer>

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Validated backend inventory only.
   - No fabricated or hardcoded metrics.
   - Missing inventory remains unavailable.
   - Donut reconciles to enabled capacity.
   - Overallocation is displayed separately.
   - Zero capacity produces no percentage.
   - Reduced motion support.
   - No employee-level information.
   ========================================= */
