
import { useEffect, useState } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import {
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";

import type {
  LicenseHistoryReport,
} from "../../types/analytics";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface TeamsPremiumHistoricalAllocationChartProps {
  readonly report: LicenseHistoryReport | null;
  readonly isLoading?: boolean;
  readonly unavailableReason?: string | null;
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

const DAY_MS = 86_400_000;

const numberFormatter = new Intl.NumberFormat("en-US");

const percentageFormatter = new Intl.NumberFormat(
  "en-US",
  {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
);

function formatCount(value: number): string {
  return numberFormatter.format(value);
}

function formatPercentage(
  value: number | null,
): string {
  return value === null
    ? "Unavailable"
    : `${percentageFormatter.format(value)}%`;
}

function formatDate(
  value: string,
  includeYear = false,
): string {

  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(includeYear
      ? { year: "numeric" as const }
      : {}),
    timeZone: "UTC",
  });
}

/* =========================================
   SECTION 03 - Historical Chart Data
   ========================================= */

interface HistoricalChartPoint {
  readonly date: string;
  readonly enabledSeats: number | null;
  readonly assignedSeats: number | null;
  readonly allocationPercent: number | null;
}

function buildChartData(
  report: LicenseHistoryReport,
): HistoricalChartPoint[] {

  if (
    !report.data_available ||
    report.period_start === null ||
    report.period_end === null
  ) {
    return [];
  }

  const start = Date.parse(
    `${report.period_start}T00:00:00Z`,
  );

  const end = Date.parse(
    `${report.period_end}T00:00:00Z`,
  );

  const dayCount =
    Math.floor((end - start) / DAY_MS) + 1;

  if (
    !Number.isFinite(dayCount) ||
    dayCount < 1 ||
    dayCount > 90
  ) {
    return [];
  }

  const observations = new Map(
    report.observations.map((item) => [
      item.snapshot_date,
      item,
    ]),
  );

  return Array.from(
    { length: dayCount },
    (_, index) => {

      const date = new Date(
        start + index * DAY_MS,
      ).toISOString().slice(0, 10);

      const observation = observations.get(date);

      return {
        date,

        enabledSeats:
          observation?.enabled_seats ?? null,

        assignedSeats:
          observation?.assigned_seats ?? null,

        allocationPercent:
          observation?.allocation_percent ?? null,
      };
    },
  );
}

/* =========================================
   SECTION 04 - Metric Summary Component
   ========================================= */

function HistoryMetric({
  title,
  value,
  change,
  percentage = false,
  color,
}: {
  readonly title: string;
  readonly value: string;
  readonly change: number | null;
  readonly percentage?: boolean;
  readonly color: string;
}) {

  const Icon =
    change === null || change === 0
      ? Minus
      : change > 0
        ? TrendingUp
        : TrendingDown;

  const changeLabel =
    change === null
      ? "Change unavailable"
      : change === 0
        ? "No change"
        : `${change > 0 ? "+" : "-"}${
            percentage
              ? percentageFormatter.format(
                  Math.abs(change),
                )
              : formatCount(Math.abs(change))
          }${percentage ? " pp" : Math.abs(change) === 1 ? " seat" : " seats"}`;

  return (
    <div className="
      min-w-0 rounded-lg
      border border-slate-100
      bg-slate-50/60 px-3 py-2.5
      transition-colors
      hover:bg-violet-50/40
      motion-reduce:transition-none
    ">

      <p className="
        text-xs font-medium text-slate-500
      ">
        {title}
      </p>

      <p className={`
        mt-1 break-words text-xl
        font-bold tabular-nums
        ${color}
      `}>
        {value}
      </p>

      <div className="
        mt-1 flex items-center gap-1.5
        text-[11px] text-slate-600
      ">

        <Icon
          size={13}
          aria-hidden="true"
        />

        {changeLabel}

      </div>

    </div>
  );
}

/* =========================================
   SECTION 05 - Main Chart
   ========================================= */

export default function TeamsPremiumHistoricalAllocationChart({
  report,
  isLoading = false,
  unavailableReason = null,
}: TeamsPremiumHistoricalAllocationChartProps) {

  const [animationEnabled, setAnimationEnabled] =
    useState(false);

  const [chartMode, setChartMode] =
    useState<"capacity" | "allocation">("capacity");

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
     Validated Historical Observations
     ======================================= */

  const chartData =
    report !== null
      ? buildChartData(report)
      : [];

  const observations =
    report?.observations ?? [];

  const first = observations[0];

  const latest =
    observations[observations.length - 1];

  const hasData =
    !isLoading &&
    unavailableReason === null &&
    report !== null &&
    report.data_available &&
    chartData.length > 0 &&
    first !== undefined &&
    latest !== undefined;

  const canCompare =
    observations.length >= 2;

  const enabledChange =
    first && latest && canCompare
      ? latest.enabled_seats -
        first.enabled_seats
      : null;

  const assignedChange =
    first && latest && canCompare
      ? latest.assigned_seats -
        first.assigned_seats
      : null;

  const allocationChange =
    first &&
    latest &&
    canCompare &&
    first.allocation_percent !== null &&
    latest.allocation_percent !== null
      ? Math.round(
          (
            latest.allocation_percent -
            first.allocation_percent
          ) * 100,
        ) / 100
      : null;

  const maximumSeats = chartData.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        item.enabledSeats ?? 0,
        item.assignedSeats ?? 0,
      ),
    0,
  );

  const maximumAllocation = chartData.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        item.allocationPercent ?? 0,
      ),
    100,
  );

  const hasAllocationData = chartData.some(
    (item) => item.allocationPercent !== null,
  );

  const seatAxisMaximum = Math.max(
    10,
    Math.ceil(maximumSeats * 1.15),
  );

  const allocationAxisMaximum = Math.max(
    100,
    Math.ceil(maximumAllocation / 25) * 25,
  );

  const missingSnapshots =
    Math.max(
      0,
      chartData.length - observations.length,
    );

  /* =======================================
     SECTION 06 - Chart Layout
     ======================================= */

  return (
    <section
      aria-label="Historical Teams Premium Allocation and Capacity"
      aria-busy={isLoading}
      className="
        @container flex w-full min-w-0
        flex-col rounded-xl
        border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300
        hover:border-violet-200
        hover:shadow-[0_4px_16px_rgba(124,58,237,0.06)]
        motion-reduce:transition-none
      "
    >

      {/* Chart Heading */}

      <header className="
        mb-3 flex flex-wrap
        items-start justify-between gap-3
      ">

        <div className="min-w-0">

          <h2 className="
            text-[15px] font-bold
            text-slate-900
          ">
            Historical Allocation &amp; Capacity
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Historical Teams Premium license
            capacity and assignment trends.
          </p>

          {hasData &&
            report?.period_start &&
            report.period_end && (

              <p className="
                mt-1 text-[11px]
                text-slate-500
              ">
                {formatDate(report.period_start, true)}
                {" \u2013 "}
                {formatDate(report.period_end, true)}
                {" \u00b7 "}
                {observations.length} recorded snapshots
              </p>

            )}

        </div>

        {hasData && (

          <div
            role="group"
            aria-label="Historical chart metric"
            className="
              flex flex-wrap gap-1
              rounded-lg border
              border-slate-200
              bg-slate-50 p-1
            "
          >

            {([
              {
                id: "capacity",
                label: "License Capacity",
              },
              {
                id: "allocation",
                label: "Allocation Rate",
              },
            ] as const).map((option) => (

              <button
                key={option.id}
                type="button"
                aria-pressed={chartMode === option.id}
                onClick={() => setChartMode(option.id)}
                className={`
                  rounded-md px-3 py-1.5
                  text-[11px] font-semibold
                  transition-colors
                  focus-visible:outline-2
                  focus-visible:outline-violet-600
                  motion-reduce:transition-none
                  ${
                    chartMode === option.id
                      ? "bg-violet-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200"
                  }
                `}
              >
                {option.label}
              </button>

            ))}

          </div>

        )}

      </header>

      {/* =================================
          SECTION 07 - Loading State
          ================================= */}

      {isLoading ? (

        <div
          role="status"
          className="
            flex min-h-[210px]
            flex-col gap-4
          "
        >

          <div className="grid grid-cols-3 gap-3">

            {[1, 2, 3].map((item) => (

              <div
                key={item}
                className="
                  h-16 animate-pulse
                  rounded-lg bg-slate-100
                  motion-reduce:animate-none
                "
              />

            ))}

          </div>

          <div className="
            h-[210px] animate-pulse
            rounded-lg bg-slate-100
            motion-reduce:animate-none
          "/>

          <span className="sr-only">
            Loading historical license inventory.
          </span>

        </div>

      ) : !hasData ? (

        /* Unavailable State */

        <div
          role="status"
          className="
            flex min-h-[210px]
            flex-col items-center
            justify-center gap-3
            px-4 text-center
          "
        >

          <AlertCircle
            size={30}
            className="text-slate-300"
            aria-hidden="true"
          />

          <p className="
            text-sm font-medium
            text-slate-700
          ">
            Historical inventory unavailable
          </p>

          <p className="
            max-w-sm text-xs leading-relaxed
            text-slate-500
          ">
            {unavailableReason ??
              "No verified historical license snapshots are available."}
          </p>

        </div>

      ) : (

        <>

          {/* =============================
              SECTION 08 - Summary Metrics
              ============================= */}

          <div className="
            mb-3 grid grid-cols-1 gap-2
            @min-[440px]:grid-cols-3
          ">

            <HistoryMetric
              title="Enabled Licenses"
              value={formatCount(latest.enabled_seats)}
              change={enabledChange}
              color="text-violet-700"
            />

            <HistoryMetric
              title="Assigned Licenses"
              value={formatCount(latest.assigned_seats)}
              change={assignedChange}
              color="text-sky-700"
            />

            <HistoryMetric
              title="Allocation Rate"
              value={formatPercentage(
                latest.allocation_percent,
              )}
              change={allocationChange}
              percentage={true}
              color="text-teal-700"
            />

          </div>

          {/* =============================
              SECTION 09 - Interactive Chart
              ============================= */}

          <div className="
            h-[210px] w-full min-w-0
          ">

            {chartMode === "allocation" &&
              !hasAllocationData ? (

                <div
                  role="status"
                  className="
                    flex h-full items-center
                    justify-center px-4
                    text-center text-xs
                    text-slate-500
                  "
                >
                  Allocation percentages are unavailable
                  without positive enabled capacity.
                </div>

              ) : (

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                >

                  <LineChart
                    data={chartData}
                    margin={{
                      top: 12,
                      right: 18,
                      left: 0,
                      bottom: 8,
                    }}
                  >

                    <CartesianGrid
                      stroke="#E2E8F0"
                      strokeDasharray="4 4"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      minTickGap={20}
                      height={30}
                      tick={{
                        fontSize: 11,
                        fill: "#64748B",
                      }}
                      tickFormatter={(value) =>
                        formatDate(String(value))
                      }
                    />

                    <YAxis
                      domain={[
                        0,
                        chartMode === "capacity"
                          ? seatAxisMaximum
                          : allocationAxisMaximum,
                      ]}
                      allowDecimals={
                        chartMode === "allocation"
                      }
                      axisLine={false}
                      tickLine={false}
                      width={52}
                      tick={{
                        fontSize: 11,
                        fill: "#64748B",
                      }}
                      tickFormatter={(value) =>
                        chartMode === "allocation"
                          ? `${value}%`
                          : formatCount(Number(value))
                      }
                    />

                    <Tooltip
                      filterNull={false}
                      labelFormatter={(value) =>
                        formatDate(String(value), true)
                      }
                      formatter={(value) => {

                        if (
                          typeof value !== "number" ||
                          !Number.isFinite(value)
                        ) {
                          return "Unavailable";
                        }

                        return chartMode === "allocation"
                          ? formatPercentage(value)
                          : formatCount(value);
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

                    <Legend
                        verticalAlign="bottom"
                        align="center"
                        iconType="circle"
                        iconSize={8}
                        wrapperStyle={{
                            fontSize: 11,
                            paddingTop: 12,
                            lineHeight: "18px",
                    }}
                        />

                    {chartMode === "capacity" ? (

                      <>

                        <Line
                          type="linear"
                          dataKey="enabledSeats"
                          name="Enabled Licenses"
                          stroke="#7C3AED"
                          strokeWidth={2.5}
                          connectNulls={true}
                          isAnimationActive={
                            animationEnabled
                          }
                          animationDuration={700}
                          dot={{
                            r: 3,
                            fill: "#7C3AED",
                          }}
                          activeDot={{
                            r: 5,
                            stroke: "#FFFFFF",
                            strokeWidth: 2,
                          }}
                        />

                        <Line
                          type="linear"
                          dataKey="assignedSeats"
                          name="Assigned Licenses"
                          stroke="#38BDF8"
                          strokeWidth={2.5}
                          connectNulls={true}
                          isAnimationActive={
                            animationEnabled
                          }
                          animationDuration={700}
                          dot={{
                            r: 3,
                            fill: "#38BDF8",
                          }}
                          activeDot={{
                            r: 5,
                            stroke: "#FFFFFF",
                            strokeWidth: 2,
                          }}
                        />

                      </>

                    ) : (

                      <Line
                        type="linear"
                        dataKey="allocationPercent"
                        name="Allocation Rate"
                        stroke="#0D9488"
                        strokeWidth={2.5}
                        connectNulls={true}
                        isAnimationActive={
                          animationEnabled
                        }
                        animationDuration={700}
                        dot={{
                          r: 3,
                          fill: "#0D9488",
                        }}
                        activeDot={{
                          r: 5,
                          stroke: "#FFFFFF",
                          strokeWidth: 2,
                        }}
                      />

                    )}

                  </LineChart>

                </ResponsiveContainer>

              )}

          </div>

          {/* =============================
              SECTION 11 - Reporting Metadata
              ============================= */}

          <footer className="
            mt-3 space-y-1
            border-t border-slate-100
            pt-3 text-[11px]
            leading-relaxed text-slate-500
          ">

            <p>
              Latest historical snapshot:{" "}
              {formatDate(latest.snapshot_date, true)}
            </p>

            <p>
              Historical coverage:{" "}
              {observations.length} of{" "}
              {report.requested_days} requested days.
              Changes compare the first and latest
              available snapshots.
            </p>

            {missingSnapshots > 0 && (

              <div className="
                mt-3 flex items-start gap-3
                rounded-lg border border-blue-100
                bg-blue-50/50 p-3
              ">

                <span
                  aria-hidden="true"
                  className="
                    flex h-5 w-5 shrink-0
                    items-center justify-center
                    rounded-full border border-blue-500
                    text-xs font-semibold text-blue-600
                  "
                >
                  i
                </span>

                <div className="min-w-0">

                  <h4 className="
                    text-xs font-semibold
                    text-blue-800
                  ">
                    Historical Data Availability
                  </h4>

                  <p className="
                    mt-1 text-[11px]
                    leading-relaxed text-slate-600
                  ">
                    {missingSnapshots}{" "}
                    {missingSnapshots === 1
                      ? "date within the displayed period has"
                      : "dates within the displayed period have"}
                    {" "}no recorded inventory snapshots.
                    Chart lines connect available observations
                    for visual continuity. Intermediate values
                    are not verified daily observations.
                    Missing values are not estimated
                    or treated as zero.
                  </p>

                </div>

              </div>

            )}

            <p>
              License assignments represent inventory
              allocation, not active employee usage.
            </p>

            {report.source_limitations.length > 0 && (

              <details className="mt-2">

                <summary className="
                  cursor-pointer font-medium
                  text-slate-600
                ">
                  Historical data methodology
                </summary>

                <ul className="
                  mt-2 list-disc space-y-1 pl-4
                ">

                  {report.source_limitations.map(
                    (limitation, index) => (

                      <li key={index}>
                        {limitation}
                      </li>

                    ),
                  )}

                </ul>

              </details>

            )}

          </footer>

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses validated backend inventory.
   - No mock or fabricated analytics.
   - Missing observations remain null.
   - Available observations are connected visually; missing values remain null.
   - Supports allocation above 100%.
   - Changes use actual recorded snapshots.
   - No employee-level information.
   - Supports reduced motion preferences.
   - No additional API requests.

   ========================================= */
