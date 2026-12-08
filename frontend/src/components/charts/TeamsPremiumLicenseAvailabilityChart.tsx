
import { useEffect, useState } from "react";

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
   SECTION 01 - Chart Properties
   ========================================= */

interface TeamsPremiumLicenseAvailabilityChartProps {
  readonly report: TeamsPremiumProductData;
  readonly isLoading?: boolean;
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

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
   SECTION 03 - Main Chart Component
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

  /* =======================================
     SECTION 04 - Data Validation
     ======================================= */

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

  /* Dynamic Chart Data */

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

  /* =======================================
     SECTION 05 - Chart Container
     ======================================= */

  return (
    <section
      aria-label="Teams Premium License Availability"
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
            License Availability &amp; Overallocation
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Available capacity and allocation
            shortages by product.
          </p>

        </div>

        {hasData && (
          <span className="
            rounded-md border border-violet-100
            bg-violet-50 px-2 py-1
            text-[10px] font-medium
            text-violet-700
          ">
            Capacity Analytics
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
            flex-col justify-center gap-4
          "
        >

          <div className="
            flex h-[190px]
            items-end justify-center gap-5
          ">

            {[75, 35, 50, 20].map(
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
            Loading license availability.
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
            License availability unavailable
          </p>

          <p className="
            max-w-xs text-xs leading-relaxed
            text-slate-500
          ">
            {report.unavailableReason ??
              "Verified Teams Premium inventory is unavailable."}
          </p>

        </div>

      ) : (

        <>

          {/* =============================
              SECTION 07 - Grouped Bar Chart
              ============================= */}

          <div className="
            h-[210px] w-full min-w-0
          ">

            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
            >

              <BarChart
                data={chartData}
                margin={{
                  top: 18,
                  right: 8,
                  left: 0,
                  bottom: 0,
                }}
                barGap={6}
                barCategoryGap="24%"
              >

                <CartesianGrid
                  stroke="#E2E8F0"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="shortName"
                  interval={0}
                  height={30}
                  tickMargin={8}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                />

                <YAxis
                  allowDecimals={false}
                  domain={[0, axisMaximum]}
                  width={34}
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
                    fill: "#F8FAFC",
                  }}
                  labelFormatter={(label) =>
                    chartData.find(
                      (item) =>
                        item.shortName === String(label),
                    )?.productName ?? String(label)
                  }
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

                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: 11,
                    paddingTop: 4,
                  }}
                />

                {/* Available Seats */}

                <Bar
                  dataKey="availableSeats"
                  name="Available"
                  fill="#10B981"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={38}
                  isAnimationActive={animationEnabled}
                  animationDuration={700}
                  animationBegin={100}
                  animationEasing="ease-out"
                >

                  <LabelList
                    dataKey="availableSeats"
                    position="top"
                    fill="#059669"
                    fontSize={11}
                    fontWeight={600}
                    offset={5}
                    formatter={(value) =>
                      Number(value) > 0
                        ? formatCount(Number(value))
                        : ""
                    }
                  />

                </Bar>

                {/* Overallocated Seats */}

                <Bar
                  dataKey="overallocatedSeats"
                  name="Overallocated"
                  fill="#F59E0B"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={38}
                  isAnimationActive={animationEnabled}
                  animationDuration={700}
                  animationBegin={150}
                  animationEasing="ease-out"
                >

                  <LabelList
                    dataKey="overallocatedSeats"
                    position="top"
                    fill="#D97706"
                    fontSize={11}
                    fontWeight={600}
                    offset={5}
                    formatter={(value) =>
                      Number(value) > 0
                        ? formatCount(Number(value))
                        : ""
                    }
                  />

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </div>

          {/* =============================
              SECTION 08 - Product Details
              ============================= */}

          <div className="
            mt-3 min-w-0 overflow-x-auto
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
                    Available
                  </th>

                  <th
                    scope="col"
                    className="px-3 py-2 text-right"
                  >
                    Excess
                  </th>

                </tr>

              </thead>

              <tbody className="
                divide-y divide-slate-100
              ">

                {report.items.map((item) => (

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

                          Capacity review recommended

                        </p>

                      )}

                    </td>

                    <td className={`
                      px-2 py-2.5 text-right
                      align-middle text-sm
                      font-semibold tabular-nums
                      ${
                        item.availableSeats > 0
                          ? "text-emerald-700"
                          : "text-slate-500"
                      }
                    `}>

                      {formatCount(item.availableSeats)}

                    </td>

                    <td className={`
                      px-3 py-2.5 text-right
                      align-middle text-sm
                      font-semibold tabular-nums
                      ${
                        item.overallocatedSeats > 0
                          ? "text-amber-700"
                          : "text-slate-500"
                      }
                    `}>

                      {formatCount(
                        item.overallocatedSeats,
                      )}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {/* =============================
              SECTION 09 - Reporting Footer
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
                {formatDate(report.snapshotDate)}
              </span>

              <span>
                Capacity is product-specific.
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
   - Product totals must reconcile.
   - No fabricated or hardcoded metrics.
   - Available capacity is SKU-specific.
   - Overallocation remains visible.
   - Spare capacity is not automatically
     transferable between products.
   - Allocation does not represent usage
     or verified financial savings.
   - Reduced motion support.
   ========================================= */
