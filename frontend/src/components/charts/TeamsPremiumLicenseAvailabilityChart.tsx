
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
  CheckCircle,
} from "lucide-react";

import type {
  TeamsPremiumProductData,
} from "../../features/dashboard/dashboard.teams-premium.mapper";

/* =========================================
   SECTION 01 - Chart Properties
   ========================================= */

interface TeamsPremiumLicenseAvailabilityChartProps {
  readonly report: TeamsPremiumProductData;
  readonly isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Formatting
   ========================================= */

const numberFormatter = new Intl.NumberFormat("en-US");

function formatCount(value: number): string {
  return numberFormatter.format(value);
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Unavailable";
  }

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

function isValidCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

/* =========================================
   SECTION 03 - Main Chart
   ========================================= */

export default function TeamsPremiumLicenseAvailabilityChart({
  report,
  isLoading = false,
}: TeamsPremiumLicenseAvailabilityChartProps) {

  const [animationEnabled, setAnimationEnabled] =
    useState(false);

  /* Reduced Motion Support */

  useEffect(() => {
    const media = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    function updateMotion() {
      setAnimationEnabled(!media.matches);
    }

    updateMotion();

    media.addEventListener("change", updateMotion);

    return () => {
      media.removeEventListener(
        "change",
        updateMotion,
      );
    };
  }, []);

  /* =========================================
     SECTION 04 - Data Validation
     ========================================= */

  const totalAvailable =
    report.totalAvailableSeats;

  const totalOverallocated =
    report.totalOverallocatedSeats;

  const hasData =
    !isLoading &&
    report.unavailableReason === null &&
    report.snapshotDate !== null &&
    report.items.length > 0 &&
    isValidCount(totalAvailable) &&
    isValidCount(totalOverallocated) &&
    report.items.every(
      (item) =>
        isValidCount(item.availableSeats) &&
        isValidCount(item.overallocatedSeats),
    ) &&
    report.items.reduce(
      (sum, item) => sum + item.availableSeats,
      0,
    ) === totalAvailable &&
    report.items.reduce(
      (sum, item) => sum + item.overallocatedSeats,
      0,
    ) === totalOverallocated;

  const chartData = hasData
    ? report.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        shortName: item.shortName,
        availableSeats: item.availableSeats,
        overallocatedSeats: item.overallocatedSeats,
      }))
    : [];

  const maximumValue = Math.max(
    0,
    ...chartData.map((item) =>
      Math.max(
        item.availableSeats,
        item.overallocatedSeats,
      ),
    ),
  );

  const axisMaximum = Math.max(
    1,
    Math.ceil(maximumValue * 1.2),
  );

  const overallocatedProducts = hasData
    ? report.items.filter(
        (item) => item.overallocatedSeats > 0,
      )
    : [];

  /* =========================================
     SECTION 05 - Chart Layout
     ========================================= */

  return (
    <section
      aria-label="Teams Premium License Availability"
      aria-busy={isLoading}
      className="
        flex h-full min-h-[460px] min-w-0
        flex-col rounded-2xl
        border border-slate-200
        bg-white p-5 shadow-sm
        transition-shadow duration-300
        hover:shadow-md
        motion-reduce:transition-none
      "
    >

      {/* Chart Header */}

      <header className="mb-4 min-h-[64px]">

        <h2 className="
          text-base font-semibold
          text-slate-900
        ">
          License Availability &amp; Overallocation
        </h2>

        <p className="
          mt-1 text-xs leading-relaxed
          text-slate-500
        ">
          Available capacity and allocation
          shortages by Teams Premium product.
        </p>

      </header>

      {/* Loading State */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[300px] flex-1
            animate-pulse flex-col gap-4
            motion-reduce:animate-none
          "
        >

          <div className="grid grid-cols-2 gap-3">

            <div className="
              h-16 rounded-xl bg-slate-100
            "/>

            <div className="
              h-16 rounded-xl bg-slate-100
            "/>

          </div>

          <div className="
            h-[240px] rounded-xl bg-slate-100
          "/>

          <span className="sr-only">
            Loading license availability.
          </span>

        </div>

      ) : hasData ? (

        <>

          {/* Summary Metrics */}

          <div className="
            mb-4 grid grid-cols-2 gap-3
          ">

            <div className="
              rounded-xl border
              border-emerald-100
              bg-emerald-50 p-3
            ">

              <p className="
                text-xs font-medium
                text-emerald-700
              ">
                Available Seats
              </p>

              <p className="
                mt-1 text-2xl font-bold
                tabular-nums text-emerald-700
              ">
                {formatCount(totalAvailable)}
              </p>

              <p className="
                mt-1 text-[10px]
                text-emerald-600
              ">
                Product-specific capacity
              </p>

            </div>

            <div className="
              rounded-xl border
              border-amber-100
              bg-amber-50 p-3
            ">

              <p className="
                text-xs font-medium
                text-amber-700
              ">
                Overallocated Seats
              </p>

              <p className="
                mt-1 text-2xl font-bold
                tabular-nums text-amber-700
              ">
                {formatCount(totalOverallocated)}
              </p>

              <p className="
                mt-1 text-[10px]
                text-amber-600
              ">
                Above enabled capacity
              </p>

            </div>

          </div>

          {/* =================================
              SECTION 06 - Grouped Bar Chart
              ================================= */}

          <div className="h-[240px] w-full min-w-0">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <BarChart
                data={chartData}
                margin={{
                  top: 22,
                  right: 12,
                  left: -12,
                  bottom: 8,
                }}
                barGap={6}
                barCategoryGap="30%"
              >

                <CartesianGrid
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="shortName"
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  tickMargin={10}
                />

                <YAxis
                  allowDecimals={false}
                  domain={[0, axisMaximum]}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  cursor={{
                    fill: "#F8FAFC",
                  }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                    boxShadow:
                      "0 4px 12px rgba(15,23,42,0.08)",
                  }}
                  labelFormatter={(label) =>
                    chartData.find(
                      (item) =>
                        item.shortName === String(label),
                    )?.productName ?? String(label)
                  }
                />

                <Legend
                  iconType="circle"
                  iconSize={9}
                  wrapperStyle={{
                    fontSize: "11px",
                    paddingTop: "12px",
                  }}
                />

                <Bar
                  dataKey="availableSeats"
                  name="Available"
                  fill="#10B981"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animationEnabled}
                  animationDuration={850}
                  animationBegin={100}
                  animationEasing="ease-out"
                >

                  <LabelList
                    dataKey="availableSeats"
                    position="top"
                    fill="#059669"
                    fontSize={11}
                    fontWeight={600}
                  />

                </Bar>

                <Bar
                  dataKey="overallocatedSeats"
                  name="Overallocated"
                  fill="#F59E0B"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={42}
                  isAnimationActive={animationEnabled}
                  animationDuration={850}
                  animationBegin={200}
                  animationEasing="ease-out"
                >

                  <LabelList
                    dataKey="overallocatedSeats"
                    position="top"
                    fill="#D97706"
                    fontSize={11}
                    fontWeight={600}
                  />

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </div>

          {/* =================================
              SECTION 07 - Product Insights
              ================================= */}

          <div className="
            mt-4 divide-y divide-slate-100
            rounded-xl border border-slate-100
          ">

            {report.items.map((item) => (

              <div
                key={item.productId}
                className="
                  flex flex-wrap items-center
                  justify-between gap-3 p-3
                "
              >

                <p className="
                  min-w-0 flex-1 text-xs
                  font-semibold text-slate-700
                ">
                  {item.productName}
                </p>

                <div className="
                  flex shrink-0 items-center gap-3
                ">

                  <span className="
                    text-xs font-medium
                    text-emerald-700
                  ">
                    {formatCount(item.availableSeats)}
                    {" available"}
                  </span>

                  <span className="
                    text-xs font-medium
                    text-amber-700
                  ">
                    {formatCount(item.overallocatedSeats)}
                    {" excess"}
                  </span>

                </div>

              </div>

            ))}

          </div>

          {/* =================================
              SECTION 08 - Allocation Alerts
              ================================= */}

          {overallocatedProducts.length > 0 ? (

            <div className="
              mt-4 flex items-start gap-2
              rounded-xl border border-amber-100
              bg-amber-50 p-3
            ">

              <AlertTriangle
                size={18}
                className="
                  shrink-0 text-amber-600
                "
                aria-hidden="true"
              />

              <div>

                <p className="
                  text-xs font-semibold
                  text-amber-800
                ">
                  Allocation review recommended
                </p>

                {overallocatedProducts.map((item) => (

                  <p
                    key={item.productId}
                    className="
                      mt-1 text-xs leading-relaxed
                      text-amber-700
                    "
                  >
                    {item.productName} exceeds
                    its enabled capacity by{" "}
                    {formatCount(item.overallocatedSeats)}
                    {" "}
                    {item.overallocatedSeats === 1
                      ? "seat"
                      : "seats"}.
                  </p>

                ))}

              </div>

            </div>

          ) : (

            <div className="
              mt-4 flex items-start gap-2
              rounded-xl border border-emerald-100
              bg-emerald-50 p-3
            ">

              <CheckCircle
                size={18}
                className="
                  shrink-0 text-emerald-600
                "
                aria-hidden="true"
              />

              <p className="
                text-xs leading-relaxed
                text-emerald-700
              ">
                All reported Teams Premium products
                are within their enabled license
                capacity.
              </p>

            </div>

          )}

        </>

      ) : (

        /* Unavailable State */

        <div
          role="status"
          className="
            flex min-h-[280px] flex-1
            flex-col items-center
            justify-center px-4 text-center
          "
        >

          <AlertCircle
            size={32}
            className="mb-3 text-slate-300"
            aria-hidden="true"
          />

          <p className="
            text-sm font-medium text-slate-600
          ">
            License availability unavailable
          </p>

          <p className="
            mt-2 max-w-xs text-xs
            leading-relaxed text-slate-400
          ">
            {report.unavailableReason ??
              "Verified Teams Premium inventory is unavailable."}
          </p>

        </div>

      )}

      {/* =================================
          SECTION 09 - Source Information
          ================================= */}

      <footer className="
        mt-auto border-t border-slate-100
        pt-3
      ">

        {hasData && (

          <p className="
            mb-1 text-[11px] font-medium
            text-slate-500
          ">
            Inventory snapshot:{" "}
            {formatDate(report.snapshotDate)}
          </p>

        )}

        <p className="
          text-[11px] leading-relaxed
          text-slate-400
        ">
          Availability and overallocation are
          calculated separately for each license
          product. Spare capacity is not assumed
          to be transferable between products.
          These metrics do not represent active
          employee usage or financial savings.
        </p>

      </footer>

    </section>
  );
}
