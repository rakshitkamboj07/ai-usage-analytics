
import {
  useEffect,
  useState,
} from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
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

interface TeamsPremiumProductComparisonChartProps {
  readonly report: TeamsPremiumProductData;
  readonly isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

const numberFormatter = new Intl.NumberFormat(
  "en-US",
);

function formatCount(value: number): string {
  return numberFormatter.format(value);
}

function formatDate(value: string): string {

  const date = new Date(
    `${value}T00:00:00Z`,
  );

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
   SECTION 03 - Main Chart Component
   ========================================= */

export default function TeamsPremiumProductComparisonChart({
  report,
  isLoading = false,
}: TeamsPremiumProductComparisonChartProps) {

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
     Validated Product Inventory
     ======================================= */

  const {
    items,
    snapshotDate,
    totalEnabledSeats,
    totalConsumedSeats,
    totalOverallocatedSeats,
    unavailableReason,
  } = report;

  const hasData =
    !isLoading &&
    unavailableReason === null &&
    snapshotDate !== null &&
    totalEnabledSeats !== null &&
    totalConsumedSeats !== null &&
    totalOverallocatedSeats !== null &&
    items.length > 0;

  /* =======================================
     Dynamic Chart Data
     ======================================= */

  const chartData = hasData
    ? items.map((item) => ({
        productId: item.productId,

        productName: item.productName,

        shortName: item.shortName,

        enabledSeats: item.enabledSeats,

        consumedSeats: item.consumedSeats,
      }))
    : [];

  const maxSeatCount = chartData.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        item.enabledSeats,
        item.consumedSeats,
      ),
    0,
  );

  const axisMaximum = Math.max(
    1,
    Math.ceil(maxSeatCount * 1.2),
  );

  /* =======================================
     Render Chart
     ======================================= */

  return (
    <section
      aria-label="Teams Premium Product-wise License Comparison"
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

      {/* =================================
          SECTION 04 - Chart Header
          ================================= */}

      <header className="
        mb-3 flex min-h-[64px]
        flex-wrap items-start
        justify-between gap-2
      ">

        <div className="min-w-0">

          <h2 className="
            text-[15px] font-bold
            text-slate-900
          ">
            Product-wise License Comparison
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Enabled versus assigned licenses
            across Teams Premium products.
          </p>

        </div>

        {hasData && (

          <span className="
            rounded-md border border-violet-100
            bg-violet-50 px-2 py-1
            text-[10px] font-medium
            text-violet-700
          ">
            Product Inventory
          </span>

        )}

      </header>

      {/* =================================
          SECTION 05 - Loading State
          ================================= */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[300px] flex-1
            flex-col justify-center gap-4
          "
        >

          <div className="
            flex h-[220px]
            items-end justify-center
            gap-4
          ">

            {[70, 50, 25, 35].map(
              (height, index) => (

                <div
                  key={index}
                  className="
                    w-10 animate-pulse
                    rounded-t-md bg-slate-100
                    motion-reduce:animate-none
                  "
                  style={{
                    height: `${height}%`,
                  }}
                />

              ),
            )}

          </div>

          <div className="
            mx-auto h-3 w-40
            animate-pulse rounded
            bg-slate-100
            motion-reduce:animate-none
          "/>

          <span className="sr-only">
            Loading Teams Premium product inventory.
          </span>

        </div>

      ) : !hasData ? (

        /* ===============================
           SECTION 06 - Unavailable State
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
            Product inventory unavailable
          </p>

          <p className="
            max-w-xs text-xs
            leading-relaxed text-slate-500
          ">
            {unavailableReason ??
              "A valid Teams Premium product inventory snapshot is required."}
          </p>

        </div>

      ) : (

        <>

          {/* =============================
              SECTION 07 - Grouped Bar Chart
              ============================= */}

          <div className="
            h-[240px] w-full min-w-0
          ">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <BarChart
                data={chartData}
                margin={{
                  top: 22,
                  right: 12,
                  left: 0,
                  bottom: 8,
                }}
                barGap={6}
                barCategoryGap="24%"
              >

                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="#E2E8F0"
                />

                {/* Product Labels */}

                <XAxis
                  dataKey="shortName"
                  interval={0}
                  height={36}
                  tickMargin={10}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                />

                {/* License Counts */}

                <YAxis
                  allowDecimals={false}
                  domain={[0, axisMaximum]}
                  width={42}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                />

                {/* Interactive Tooltip */}

                <Tooltip
                  cursor={{
                    fill: "#F5F3FF",
                  }}
                  labelFormatter={(label) => {

                    const product =
                      chartData.find(
                        (item) =>
                          item.shortName === label,
                      );

                    return (
                      product?.productName ??
                      String(label)
                    );

                  }}
                  formatter={(value) =>
                    formatCount(Number(value))
                  }
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    boxShadow:
                      "0 4px 12px rgba(15,23,42,0.08)",
                  }}
                  labelStyle={{
                    color: "#0F172A",
                    fontWeight: 600,
                    marginBottom: 6,
                  }}
                />

                {/* Chart Legend */}

                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: 11,
                    paddingTop: 8,
                  }}
                />

                {/* Enabled License Bars */}

                <Bar
                  dataKey="enabledSeats"
                  name="Enabled Licenses"
                  fill="#7C3AED"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={40}
                  animationBegin={100}
                  animationDuration={850}
                  animationEasing="ease-out"
                  isAnimationActive={
                    animationEnabled
                  }
                  activeBar={{
                    fill: "#6D28D9",
                  }}
                >

                  <LabelList
                    dataKey="enabledSeats"
                    position="top"
                    fill="#6D28D9"
                    fontSize={11}
                    fontWeight={600}
                    offset={6}
                  />

                </Bar>

                {/* Assigned License Bars */}

                <Bar
                  dataKey="consumedSeats"
                  name="Assigned Licenses"
                  fill="#38BDF8"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={40}
                  animationBegin={200}
                  animationDuration={850}
                  animationEasing="ease-out"
                  isAnimationActive={
                    animationEnabled
                  }
                  activeBar={{
                    fill: "#0284C7",
                  }}
                >

                  <LabelList
                    dataKey="consumedSeats"
                    position="top"
                    fill="#0284C7"
                    fontSize={11}
                    fontWeight={600}
                    offset={6}
                  />

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </div>

          {/* =============================
              SECTION 08 - Product Details
              ============================= */}

          <div className="
            mt-3 space-y-2
          ">

            {items.map((item) => (

              <div
                key={item.productId}
                className="
                  rounded-lg border
                  border-slate-100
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
                    min-w-0 break-words
                    text-xs font-semibold
                    text-slate-700
                  ">
                    {item.productName}
                  </span>

                  {item.overallocatedSeats > 0 && (

                    <span className="
                      inline-flex items-center
                      gap-1 rounded-md
                      bg-orange-50 px-2 py-1
                      text-[10px] font-medium
                      text-orange-700
                    ">

                      <AlertTriangle
                        size={11}
                        aria-hidden="true"
                      />

                      Overallocated

                    </span>

                  )}

                </div>

                <div className="
                  mt-2 grid grid-cols-2
                  gap-2
                ">

                  <div>

                    <p className="
                      text-[10px]
                      text-slate-500
                    ">
                      Enabled Licenses
                    </p>

                    <p className="
                      mt-0.5 text-sm
                      font-bold tabular-nums
                      text-violet-700
                    ">
                      {formatCount(
                        item.enabledSeats,
                      )}
                    </p>

                  </div>

                  <div>

                    <p className="
                      text-[10px]
                      text-slate-500
                    ">
                      Assigned Licenses
                    </p>

                    <p className="
                      mt-0.5 text-sm
                      font-bold tabular-nums
                      text-sky-600
                    ">
                      {formatCount(
                        item.consumedSeats,
                      )}
                    </p>

                  </div>

                </div>

              </div>

            ))}

          </div>

          {/* =============================
              SECTION 09 - Inventory Totals
              ============================= */}

          <div className="
            mt-4 grid grid-cols-2
            gap-2 border-t
            border-slate-100 pt-3
          ">

            <div className="
              rounded-lg border
              border-violet-100
              bg-violet-50/50 p-2.5
            ">

              <p className="
                text-[10px] font-medium
                text-slate-500
              ">
                Total Enabled
              </p>

              <p className="
                mt-1 text-lg font-bold
                tabular-nums text-violet-700
              ">
                {totalEnabledSeats !== null
                  ? formatCount(totalEnabledSeats)
                  : "—"}
              </p>

            </div>

            <div className="
              rounded-lg border
              border-sky-100
              bg-sky-50/50 p-2.5
            ">

              <p className="
                text-[10px] font-medium
                text-slate-500
              ">
                Total Assigned
              </p>

              <p className="
                mt-1 text-lg font-bold
                tabular-nums text-sky-700
              ">
                {totalConsumedSeats !== null
                  ? formatCount(totalConsumedSeats)
                  : "—"}
              </p>

            </div>

          </div>

          {/* =============================
              SECTION 10 - Reporting Footer
              ============================= */}

          <footer className="
            mt-auto pt-4
          ">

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
              mt-1 text-[10px]
              leading-relaxed text-slate-400
            ">
              Product-level license assignments
              do not represent active employee usage.
            </p>

          </footer>

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses validated Teams Premium mapper.

   - Displays individual license products.

   - No mock or hardcoded inventory counts.

   - Supports assigned counts above capacity.

   - Totals reconcile with dashboard KPIs.

   - Supports reduced motion preferences.

   - No employee-level activity information.

   ========================================= */
