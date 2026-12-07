
import {
  useEffect,
  useState,
} from "react";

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
    allocationPercent,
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

  const overallocatedProducts = hasData
    ? items.filter(
        (item) => item.overallocatedSeats > 0,
      ).length
    : null;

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
    240,
    chartData.length * 65 + 60,
  );

  /* =======================================
     SECTION 05 - Chart Container
     ======================================= */

  return (
    <section
      aria-label="Teams Premium Product-wise Allocation Rate"
      aria-busy={isLoading}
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

      {/* Chart Header */}

      <header className="
        mb-3 flex min-h-[64px]
        flex-wrap items-start
        justify-between gap-2
      ">

        <div className="min-w-0">

          <h2 className="
            text-[15px] font-bold text-slate-900
          ">
            Product-wise License Allocation Rate
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Assigned licenses as a percentage
            of enabled licenses.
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
            flex min-h-[300px] flex-1
            flex-col justify-center gap-6
          "
        >

          {[75, 95].map((width, index) => (

            <div
              key={index}
              className="
                h-8 animate-pulse rounded-md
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
              >

                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{
                    top: 20,
                    right: 45,
                    left: 0,
                    bottom: 12,
                  }}
                  barCategoryGap="35%"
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
                    width={110}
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
                      fontSize: 12,
                      boxShadow:
                        "0 4px 12px rgba(15,23,42,0.08)",
                    }}
                  />

                  {/* 100% Capacity Threshold */}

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
                    maxBarSize={30}
                    animationDuration={850}
                    animationEasing="ease-out"
                    isAnimationActive={
                      animationEnabled
                    }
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
                      offset={6}
                    />

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

          ) : (

            <div className="
              flex min-h-[240px] items-center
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

          {/* =============================
              SECTION 09 - Product Details
              ============================= */}

          <div className="space-y-2">

            {items.map((item) => (

              <div
                key={item.productId}
                className="
                  rounded-lg border border-slate-100
                  bg-slate-50/50 px-3 py-2.5
                  transition-colors
                  hover:border-violet-100
                  hover:bg-violet-50/40
                  motion-reduce:transition-none
                "
              >

                <div className="
                  flex flex-wrap items-center
                  justify-between gap-2
                ">

                  <span className="
                    text-xs font-semibold
                    text-slate-700
                  ">
                    {item.productName}
                  </span>

                  <span className={`
                    text-sm font-bold tabular-nums
                    ${
                      item.overallocatedSeats > 0
                        ? "text-orange-700"
                        : "text-violet-700"
                    }
                  `}>

                    {formatPercentage(
                      item.allocationPercent,
                    )}

                  </span>

                </div>

                <div className="
                  mt-1 flex flex-wrap
                  justify-between gap-2
                  text-[11px] text-slate-500
                ">

                  <span>
                    {item.consumedSeats.toLocaleString("en-US")}
                    {" / "}
                    {item.enabledSeats.toLocaleString("en-US")}
                    {" assigned"}
                  </span>

                  {item.overallocatedSeats > 0 && (

                    <span className="
                      inline-flex items-center gap-1
                      font-medium text-orange-700
                    ">

                      <AlertTriangle
                        size={11}
                        aria-hidden="true"
                      />

                      {item.overallocatedSeats.toLocaleString("en-US")}
                      {" overallocated"}

                    </span>

                  )}

                </div>

              </div>

            ))}

          </div>

          {/* =============================
              SECTION 10 - Summary Metrics
              ============================= */}

          <div className="
            mt-4 grid grid-cols-2
            gap-2 border-t
            border-slate-100 pt-3
          ">

            <div className="
              rounded-lg border border-violet-100
              bg-violet-50/50 p-2.5
            ">

              <p className="
                text-[10px] font-medium
                text-slate-500
              ">
                Overall Allocation Rate
              </p>

              <p className="
                mt-1 text-lg font-bold
                tabular-nums text-violet-700
              ">

                {formatPercentage(
                  allocationPercent,
                )}

              </p>

            </div>

            <div className="
              rounded-lg border border-orange-100
              bg-orange-50/50 p-2.5
            ">

              <p className="
                text-[10px] font-medium
                text-slate-500
              ">
                Overallocated Products
              </p>

              <p className="
                mt-1 text-lg font-bold
                tabular-nums text-orange-700
              ">

                {overallocatedProducts === null
                  ? "—"
                  : overallocatedProducts}

              </p>

            </div>

          </div>

          {/* =============================
              SECTION 11 - Reporting Footer
              ============================= */}

          <footer className="mt-auto pt-4">

            <p className="
              text-[10px] leading-relaxed
              text-slate-500
            ">

              Inventory snapshot:{" "}

              {snapshotDate !== null
                ? formatDate(snapshotDate)
                : "Unavailable"}

            </p>

            <p className="
              mt-1 text-[10px] leading-relaxed
              text-slate-400
            ">
              Allocation above 100% indicates
              assigned seats exceed enabled capacity.
              This metric does not measure active usage.
            </p>

          </footer>

        </>

      )}

    </section>
  );
}
