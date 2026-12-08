
import { useEffect, useState } from "react";

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
  ResponsiveContainer,
} from "recharts";

import {
  AlertCircle,
  AlertTriangle,
} from "lucide-react";

import type {
  TeamsPremiumProductData,
} from "../../features/dashboard/dashboard.teams-premium.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface TeamsPremiumProductAllocationRateChartProps {
  readonly report: TeamsPremiumProductData;
  readonly isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

const percentageFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 2,
  },
);

const numberFormatter =
  new Intl.NumberFormat("en-US");

function formatPercentage(
  value: number | null,
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "Unavailable";
  }

  return `${percentageFormatter.format(value)}%`;
}

function formatCount(value: number): string {
  return numberFormatter.format(value);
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
   SECTION 03 - Main Component
   ========================================= */

export default function TeamsPremiumProductAllocationRateChart({
  report,
  isLoading = false,
}: TeamsPremiumProductAllocationRateChartProps) {

  const [animationEnabled, setAnimationEnabled] =
    useState(false);

  /* Reduced Motion Support */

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
     SECTION 04 - Validated Chart Data
     ======================================= */

  const {
    items,
    snapshotDate,
    unavailableReason,
  } = report;

  const hasData =
    !isLoading &&
    unavailableReason === null &&
    snapshotDate !== null &&
    items.length > 0;

  const chartData = hasData
    ? items.flatMap((item) => {
        const rate = item.allocationPercent;

        if (
          rate === null ||
          !Number.isFinite(rate) ||
          rate < 0
        ) {
          return [];
        }

        return [{
          productId: item.productId,
          productName: item.productName,
          shortName: item.shortName,
          allocationPercent: rate,
          enabledSeats: item.enabledSeats,
          consumedSeats: item.consumedSeats,
          isOverallocated:
            item.overallocatedSeats > 0,
        }];
      })
    : [];

  const maximumRate = chartData.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        item.allocationPercent,
      ),
    100,
  );

  const axisMaximum = Math.max(
    125,
    Math.ceil((maximumRate * 1.15) / 25) * 25,
  );

  const chartHeight = Math.max(
    210,
    chartData.length * 55 + 60,
  );

  /* =======================================
     SECTION 05 - Chart Container
     ======================================= */

  return (
    <section
      aria-label="Teams Premium Product-wise Allocation Rate"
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

      {/* Chart Header */}

      <header className="
        mb-3 flex flex-wrap items-start
        justify-between gap-2
      ">

        <div className="min-w-0">

          <h2 className="
            text-[15px] font-bold
            text-slate-900
          ">
            Product-wise License Allocation Rate
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Assigned licenses as a percentage
            of enabled capacity.
          </p>

        </div>

        {hasData && (
          <span className="
            rounded-md border border-violet-100
            bg-violet-50 px-2 py-1
            text-[10px] font-medium
            text-violet-700
          ">
            Allocation Analytics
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
            flex-col justify-center gap-5
          "
        >

          {[75, 95].map((width, index) => (
            <div
              key={index}
              className="
                h-7 animate-pulse rounded-md
                bg-slate-100
                motion-reduce:animate-none
              "
              style={{
                width: `${width}%`,
              }}
            />
          ))}

          <span className="sr-only">
            Loading product allocation rates.
          </span>

        </div>

      ) : !hasData ? (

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
            <AlertCircle
              size={21}
              aria-hidden="true"
            />
          </div>

          <p className="
            text-sm font-medium text-slate-700
          ">
            Allocation data unavailable
          </p>

          <p className="
            max-w-xs text-xs leading-relaxed
            text-slate-500
          ">
            {unavailableReason ??
              "A valid Teams Premium inventory snapshot is required."}
          </p>

        </div>

      ) : (

        <>

          {/* =============================
              SECTION 07 - Horizontal Chart
              ============================= */}

          {chartData.length > 0 ? (

            <div
              className="w-full min-w-0"
              style={{
                height: chartHeight,
              }}
            >

              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
              >

                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{
                    top: 22,
                    right: 48,
                    left: 0,
                    bottom: 4,
                  }}
                  barCategoryGap="30%"
                >

                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    domain={[0, axisMaximum]}
                    tickFormatter={(value) =>
                      `${value}%`
                    }
                    tick={{
                      fontSize: 10,
                      fill: "#64748B",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={105}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    cursor={{
                      fill: "#F5F3FF",
                    }}
                    labelFormatter={(label) =>
                      chartData.find(
                        (item) =>
                          item.shortName === label,
                      )?.productName ??
                      String(label)
                    }
                    formatter={(value) =>
                      formatPercentage(Number(value))
                    }
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #D7E0ED",
                      borderRadius: 8,
                      padding: "8px 12px",
                      fontSize: 12,
                      boxShadow:
                        "0 4px 12px rgba(15,23,42,0.08)",
                    }}
                  />

                  {/* Capacity Threshold */}

                  <ReferenceLine
                    x={100}
                    stroke="#EA580C"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    label={{
                      value: "100% capacity",
                      position: "top",
                      fontSize: 10,
                      fill: "#C2410C",
                    }}
                  />

                  <Bar
                    dataKey="allocationPercent"
                    name="Allocation Rate"
                    radius={[0, 5, 5, 0]}
                    maxBarSize={28}
                    animationDuration={700}
                    animationEasing="ease-out"
                    isAnimationActive={animationEnabled}
                  >

                    {chartData.map((item) => (
                      <Cell
                        key={item.productId}
                        fill={
                          item.isOverallocated
                            ? "#F59E0B"
                            : "#7C3AED"
                        }
                      />
                    ))}

                    <LabelList
                      dataKey="allocationPercent"
                      position="right"
                      formatter={(value) =>
                        formatPercentage(Number(value))
                      }
                      fontSize={11}
                      fontWeight={600}
                      fill="#334155"
                      offset={5}
                    />

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

          ) : (

            <div className="
              flex min-h-[210px] items-center
              justify-center px-4 text-center
              text-xs text-slate-500
            ">
              Allocation percentages cannot be
              calculated without enabled licenses.
            </div>

          )}

          {/* =============================
              SECTION 08 - Chart Legend
              ============================= */}

          {chartData.length > 0 && (

            <div className="
              mb-3 flex flex-wrap
              justify-center gap-x-5 gap-y-2
            ">

              <div className="
                flex items-center gap-2
              ">
                <span className="
                  h-2.5 w-2.5 rounded-full
                  bg-[#7C3AED]
                "/>

                <span className="
                  text-[11px] text-slate-500
                ">
                  Within capacity
                </span>
              </div>

              <div className="
                flex items-center gap-2
              ">
                <span className="
                  h-2.5 w-2.5 rounded-full
                  bg-[#F59E0B]
                "/>

                <span className="
                  text-[11px] text-slate-500
                ">
                  Overallocated
                </span>
              </div>

            </div>

          )}

          {/* =============================
              SECTION 09 - Product Details
              ============================= */}

          <div className="
            mt-2 min-w-0 overflow-x-auto
            rounded-lg border border-slate-100
          ">

            <table className="
              w-full border-collapse text-left
            ">

              <thead className="bg-slate-50">

                <tr className="
                  text-[11px] font-medium
                  text-slate-500
                ">

                  <th
                    scope="col"
                    className="px-3 py-2"
                  >
                    Product
                  </th>

                  <th
                    scope="col"
                    className="px-2 py-2 text-right"
                  >
                    Assigned / Enabled
                  </th>

                  <th
                    scope="col"
                    className="px-3 py-2 text-right"
                  >
                    Rate
                  </th>

                </tr>

              </thead>

              <tbody className="
                divide-y divide-slate-100
              ">

                {items.map((item) => (

                  <tr
                    key={item.productId}
                    className="
                      transition-colors
                      hover:bg-violet-50/30
                      motion-reduce:transition-none
                    "
                  >

                    <td className="
                      px-3 py-2.5 align-middle
                    ">

                      <p className="
                        break-words text-xs
                        font-medium text-slate-700
                      ">
                        {item.productName}
                      </p>

                      {item.overallocatedSeats > 0 && (

                        <p className="
                          mt-1 flex items-center gap-1
                          text-[10px] font-medium
                          text-amber-700
                        ">

                          <AlertTriangle
                            size={12}
                            className="shrink-0"
                            aria-hidden="true"
                          />

                          {formatCount(
                            item.overallocatedSeats,
                          )}
                          {" "}
                          {item.overallocatedSeats === 1
                            ? "seat"
                            : "seats"}
                          {" overallocated"}

                        </p>

                      )}

                    </td>

                    <td className="
                      whitespace-nowrap px-2 py-2.5
                      text-right align-middle
                      text-xs font-medium
                      tabular-nums text-slate-600
                    ">
                      {formatCount(item.consumedSeats)}
                      {" / "}
                      {formatCount(item.enabledSeats)}
                    </td>

                    <td className={`
                      px-3 py-2.5 text-right
                      align-middle text-sm
                      font-semibold tabular-nums
                      ${
                        item.overallocatedSeats > 0
                          ? "text-amber-700"
                          : "text-violet-700"
                      }
                    `}>
                      {formatPercentage(
                        item.allocationPercent,
                      )}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {/* =============================
              SECTION 10 - Reporting Footer
              ============================= */}

          <footer className="mt-auto pt-4">

            <div className="
              flex flex-wrap items-center
              justify-between gap-x-3 gap-y-1
              border-t border-slate-100
              pt-3 text-[11px]
              leading-relaxed text-slate-500
            ">

              <span>
                Snapshot:{" "}
                {snapshotDate !== null
                  ? formatDate(snapshotDate)
                  : "Unavailable"}
              </span>

              <span>
                Allocation, not active usage.
              </span>

            </div>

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
   - Individual product allocation rates.
   - Allocation may exceed 100%.
   - Missing percentages remain unavailable.
   - Overallocation remains visible.
   - Reduced motion support.
   - No employee-level activity information.
   ========================================= */
