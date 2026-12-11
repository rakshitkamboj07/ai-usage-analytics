/* =========================================================
   AI Usage Pulse
   License Utilization - Historical Allocation Trend
   ========================================================= */

import { useId, useState } from "react";

import {
  TrendingUp,
  CalendarDays,
  Layers3,
  UserCheck,
  UserPlus,
  ChartNoAxesCombined,
  TriangleAlert,
  LoaderCircle,
  CircleAlert,
  Info,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";

import type {
  LicenseUtilizationTrendProps,
  LicenseTrendPoint,
} from "../licenseUtilization.types";

import {
  formatCount,
  formatPercentage,
  formatSnapshotDate,
  formatShortDate,
  isValidSnapshotDate,
  validateCount,
  validatePercentage,
} from "../licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Metric Configuration
   ========================================================= */

type TrendMetric =
  | "allocation"
  | "enabled"
  | "assigned"
  | "available"
  | "overallocated";

interface MetricConfiguration {
  readonly label: string;
  readonly description: string;
  readonly color: string;
  readonly percentage: boolean;
  readonly dataKey: keyof LicenseTrendPoint;
}

const METRICS: Record<
  TrendMetric,
  MetricConfiguration
> = {
  allocation: {
    label: "Allocation Rate",
    description: "Assigned seats as a percentage of enabled capacity.",
    color: "#7C3AED",
    percentage: true,
    dataKey: "utilizationPercent",
  },

  enabled: {
    label: "Enabled Seats",
    description: "Historical enabled subscription capacity.",
    color: "#2563EB",
    percentage: false,
    dataKey: "enabledSeats",
  },

  assigned: {
    label: "Assigned Seats",
    description: "Historical consumed license seats.",
    color: "#0891B2",
    percentage: false,
    dataKey: "assignedSeats",
  },

  available: {
    label: "Available Seats",
    description: "Historical unassigned license capacity.",
    color: "#059669",
    percentage: false,
    dataKey: "availableSeats",
  },

  overallocated: {
    label: "Overallocated",
    description: "Historical assignments above enabled capacity.",
    color: "#DC2626",
    percentage: false,
    dataKey: "overallocatedSeats",
  },
};

const METRIC_OPTIONS: readonly TrendMetric[] = [
  "allocation",
  "enabled",
  "assigned",
  "available",
  "overallocated",
];


/* =========================================================
   SECTION 02 - Chart Data
   ========================================================= */

interface ChartPoint {
  readonly snapshotDate: string;
  readonly timestamp: number;
  readonly value: number | null;
}

function getMetricValue(
  observation: LicenseTrendPoint,
  metric: TrendMetric,
): number | null {

  const value =
    observation[METRICS[metric].dataKey];

  return METRICS[metric].percentage
    ? validatePercentage(value)
    : validateCount(value);
}

function formatMetricValue(
  value: number | null,
  metric: TrendMetric,
): string {

  return METRICS[metric].percentage
    ? formatPercentage(value)
    : formatCount(value);
}

function buildChartData(
  observations: readonly LicenseTrendPoint[],
  metric: TrendMetric,
): ChartPoint[] {

  const validObservations = observations
    .filter((observation) =>
      isValidSnapshotDate(
        observation.snapshotDate,
      ),
    )
    .sort((first, second) =>
      first.snapshotDate.localeCompare(
        second.snapshotDate,
      ),
    );

  const dates = new Set<string>();

  for (const observation of validObservations) {

    if (dates.has(observation.snapshotDate)) {
      return [];
    }

    dates.add(observation.snapshotDate);
  }

  return validObservations.map(
    (observation) => ({
      snapshotDate: observation.snapshotDate,

      timestamp: Date.parse(
        `${observation.snapshotDate}T00:00:00Z`,
      ),

      value: getMetricValue(
        observation,
        metric,
      ),
    }),
  );
}

function formatTimestamp(
  timestamp: number,
): string {

  if (!Number.isFinite(timestamp)) {
    return "N/A";
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return formatShortDate(
    date.toISOString().slice(0, 10),
  );
}


/* =========================================================
   SECTION 03 - Custom Tooltip
   ========================================================= */

interface TrendTooltipProps {
  readonly active?: boolean;
  readonly payload?: readonly {
    readonly payload?: ChartPoint;
  }[];
  readonly metric: TrendMetric;
}

function TrendTooltip({
  active,
  payload,
  metric,
}: TrendTooltipProps) {

  const point = payload?.[0]?.payload;

  if (!active || !point) {
    return null;
  }

  const configuration = METRICS[metric];

  return (
    <div className="
      min-w-40 rounded-xl
      border border-slate-200
      bg-white p-3 shadow-lg
    ">

      <p className="
        text-[11px] font-medium
        text-slate-500
      ">
        {formatSnapshotDate(
          point.snapshotDate,
        )}
      </p>

      <div className="
        mt-3 flex items-center
        gap-2
      ">

        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor:
              configuration.color,
          }}
        />

        <span className="
          text-xs text-slate-600
        ">
          {configuration.label}
        </span>

      </div>

      <p
        className="
          mt-2 text-xl font-bold
          tabular-nums
        "
        style={{
          color: configuration.color,
        }}
      >
        {formatMetricValue(
          point.value,
          metric,
        )}
      </p>

      <p className="
        mt-2 text-[10px]
        text-slate-400
      ">
        Teams Premium inventory
      </p>

    </div>
  );
}


/* =========================================================
   SECTION 04 - Main Component
   ========================================================= */

export default function LicenseUtilizationTrend({
  data,
  status,
}: LicenseUtilizationTrendProps) {

  const headingId = useId();

  const gradientId =
    `license-trend-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const [metric, setMetric] =
    useState<TrendMetric>("allocation");

  const configuration = METRICS[metric];

  const isLoading = status === "loading";

  const isError = status === "error";

  const isDisabled = status === "disabled";

  const observations =
    status === "success" && data.dataAvailable
      ? data.observations
      : [];

  const chartData = buildChartData(
    observations,
    metric,
  );

  const hasData =
    chartData.length > 0;

  const hasMetricData = chartData.some(
    (point) => point.value !== null,
  );

  const latestDate =
    chartData[chartData.length - 1]
      ?.snapshotDate ?? null;

  const latestObservation = observations.find(
    (observation) =>
      observation.snapshotDate === latestDate,
  );

  const firstPoint = chartData[0];

  const latestPoint =
    chartData[chartData.length - 1];

  const change =
    chartData.length >= 2 &&
    firstPoint?.value != null &&
    latestPoint?.value != null
      ? latestPoint.value - firstPoint.value
      : null;

  const changeLabel =
    change === null
      ? "N/A"
      : configuration.percentage
        ? `${change > 0 ? "+" : ""}${change.toFixed(1)} pp`
        : `${change > 0 ? "+" : ""}${change.toLocaleString("en-IN")}`;


  /* =======================================================
     SECTION 05 - Latest Snapshot Summary
     ======================================================= */

  const summaryMetrics = [
    {
      id: "enabled",
      label: "Enabled Seats",
      value:
        latestObservation?.enabledSeats ?? null,
      icon: Layers3,
      color: "text-blue-600",
      background: "bg-blue-50",
      percentage: false,
    },
    {
      id: "assigned",
      label: "Assigned Seats",
      value:
        latestObservation?.assignedSeats ?? null,
      icon: UserCheck,
      color: "text-cyan-600",
      background: "bg-cyan-50",
      percentage: false,
    },
    {
      id: "available",
      label: "Available Seats",
      value:
        latestObservation?.availableSeats ?? null,
      icon: UserPlus,
      color: "text-emerald-600",
      background: "bg-emerald-50",
      percentage: false,
    },
    {
      id: "allocation",
      label: "Allocation Rate",
      value:
        latestObservation?.utilizationPercent ?? null,
      icon: ChartNoAxesCombined,
      color: "text-violet-600",
      background: "bg-violet-50",
      percentage: true,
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
            rounded-xl bg-violet-50
            text-violet-600
          ">
            <TrendingUp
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
              Historical License Utilization
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Teams Premium allocation
              across recorded inventory snapshots.
            </p>

            <span className="
              mt-2 inline-flex rounded-md
              bg-violet-50 px-2 py-1
              text-[10px] font-medium
              text-violet-700
            ">
              Teams Premium Only
            </span>

          </div>

        </div>

        {hasData && (
          <div className="
            flex items-center gap-2
            rounded-lg border border-slate-200
            bg-slate-50 px-3 py-2
            text-[11px] text-slate-600
          ">
            <CalendarDays
              size={14}
              aria-hidden="true"
            />

            <span>
              {formatSnapshotDate(data.periodStart)}
              {" – "}
              {formatSnapshotDate(data.periodEnd)}
            </span>
          </div>
        )}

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
            className="animate-spin text-violet-600"
            aria-hidden="true"
          />

          <p className="text-sm">
            Loading historical license inventory...
          </p>
        </div>
      )}


      {/* Error and Unavailable States */}

      {!isLoading && !hasData && (
        <div
          role={isError ? "alert" : "status"}
          className="
            mt-5 flex min-h-72 flex-col
            items-center justify-center
            gap-3 rounded-xl border
            border-dashed border-slate-200
            bg-slate-50 p-6 text-center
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
              ? "Unable to load historical license inventory"
              : isDisabled
                ? "Historical analytics unavailable for this session"
                : "No historical license snapshots available"}
          </p>

          <p className="
            max-w-sm text-xs leading-relaxed
            text-slate-500
          ">
            Historical allocation information will
            appear when validated inventory
            snapshots are available.
          </p>

        </div>
      )}


      {/* Available Historical Data */}

      {hasData && (
        <div className="mt-6 space-y-5">

          {/* Latest Historical Snapshot Metrics */}

          <div>

            <div className="
              mb-3 flex flex-wrap
              items-center justify-between gap-2
            ">

              <h3 className="
                text-xs font-semibold text-slate-700
              ">
                Latest Historical Snapshot
              </h3>

              <span className="
                text-[11px] text-slate-500
              ">
                {formatSnapshotDate(latestDate)}
              </span>

            </div>

            <div className="
              grid grid-cols-2 gap-3
              xl:grid-cols-4
            ">

              {summaryMetrics.map((item) => {

                const Icon = item.icon;

                return (
                  <div
                    key={item.id}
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
                      ${item.background}
                      ${item.color}
                    `}>
                      <Icon
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </div>

                    <p className={`
                      mt-3 break-words
                      text-xl font-bold
                      tracking-tight tabular-nums
                      ${item.color}
                    `}>
                      {item.percentage
                        ? formatPercentage(item.value)
                        : formatCount(item.value)}
                    </p>

                    <p className="
                      mt-1 text-[11px]
                      leading-relaxed text-slate-500
                    ">
                      {item.label}
                    </p>

                  </div>
                );
              })}

            </div>

          </div>


          {/* Interactive Metric Selection */}

          <div
            role="group"
            aria-label="Select historical license metric"
            className="flex flex-wrap gap-2"
          >

            {METRIC_OPTIONS.map((option) => {

              const active = metric === option;

              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMetric(option)}
                  className={`
                    rounded-lg border
                    px-3 py-2 text-[11px]
                    font-medium transition-colors
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-violet-500
                    ${
                      active
                        ? "border-violet-600 bg-violet-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }
                  `}
                >
                  {METRICS[option].label}
                </button>
              );
            })}

          </div>


          {/* Selected Metric Summary */}

          <div className="
            flex flex-wrap items-start
            justify-between gap-4
            rounded-xl border border-slate-200
            bg-slate-50 p-4
          ">

            <div>

              <p className="
                text-xs font-medium text-slate-500
              ">
                {configuration.label}
              </p>

              <p
                className="
                  mt-2 text-3xl font-bold
                  tracking-tight tabular-nums
                "
                style={{
                  color: configuration.color,
                }}
              >
                {formatMetricValue(
                  latestPoint?.value ?? null,
                  metric,
                )}
              </p>

              <p className="
                mt-2 max-w-sm text-[11px]
                leading-relaxed text-slate-500
              ">
                {configuration.description}
              </p>

            </div>

            <div className="sm:text-right">

              <p className="
                text-[11px] text-slate-500
              ">
                Change across recorded period
              </p>

              <p className="
                mt-2 text-lg font-semibold
                tabular-nums text-slate-700
              ">
                {changeLabel}
              </p>

              <p className="
                mt-1 text-[10px] text-slate-500
              ">
                First vs. latest snapshot
              </p>

            </div>

          </div>


          {/* Historical Area Chart */}

          {hasMetricData ? (

            <div className="
              rounded-xl border
              border-slate-100
              bg-white p-2 sm:p-3
            ">

              <div
                className="h-[300px] w-full min-w-0"
                role="img"
                aria-label={
                  `Historical Teams Premium ${configuration.label}. ` +
                  `${chartData.length} recorded snapshots.`
                }
              >

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                >

                  <AreaChart
                    data={chartData}
                    margin={{
                      top: 15,
                      right: 18,
                      left: 0,
                      bottom: 10,
                    }}
                  >

                    <defs>

                      <linearGradient
                        id={gradientId}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >

                        <stop
                          offset="0%"
                          stopColor={configuration.color}
                          stopOpacity={0.25}
                        />

                        <stop
                          offset="100%"
                          stopColor={configuration.color}
                          stopOpacity={0.02}
                        />

                      </linearGradient>

                    </defs>

                    <CartesianGrid
                      stroke="#E2E8F0"
                      strokeDasharray="4 4"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="timestamp"
                      type="number"
                      scale="time"
                      domain={["dataMin", "dataMax"]}
                      ticks={
                        chartData.length <= 6
                          ? chartData.map(
                              (point) => point.timestamp,
                            )
                          : undefined
                      }
                      tickFormatter={formatTimestamp}
                      tick={{
                        fontSize: 11,
                        fill: "#64748B",
                      }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                      padding={{
                        left: 12,
                        right: 12,
                      }}
                    />

                    <YAxis
                      domain={
                        configuration.percentage
                          ? [
                              0,
                              (maximum: number) =>
                                Math.max(
                                  100,
                                  Math.ceil(maximum / 10) * 10,
                                ),
                            ]
                          : [0, "auto"]
                      }
                      allowDecimals={
                        configuration.percentage
                      }
                      tickFormatter={(value: number) =>
                        configuration.percentage
                          ? `${value}%`
                          : value.toLocaleString("en-IN")
                      }
                      tick={{
                        fontSize: 11,
                        fill: "#64748B",
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={58}
                    />

                    <Tooltip
                      content={
                        <TrendTooltip metric={metric} />
                      }
                      cursor={{
                        stroke: "#CBD5E1",
                        strokeDasharray: "4 4",
                      }}
                    />

                    {configuration.percentage && (
                      <ReferenceLine
                        y={100}
                        stroke="#D97706"
                        strokeDasharray="5 5"
                        label={{
                          value: "100% capacity",
                          position: "insideTopRight",
                          fontSize: 10,
                          fill: "#B45309",
                        }}
                      />
                    )}

                    <Area
                      type="linear"
                      dataKey="value"
                      name={configuration.label}
                      stroke={configuration.color}
                      strokeWidth={2.5}
                      fill={`url(#${gradientId})`}
                      connectNulls={false}
                      isAnimationActive={false}
                      dot={{
                        r: 3,
                        fill: configuration.color,
                        stroke: "#FFFFFF",
                        strokeWidth: 1.5,
                      }}
                      activeDot={{
                        r: 5,
                        stroke: "#FFFFFF",
                        strokeWidth: 2,
                      }}
                    />

                  </AreaChart>

                </ResponsiveContainer>

              </div>

              <div className="
                flex flex-wrap items-center
                justify-center gap-4
                pb-2 text-[11px]
                text-slate-500
              ">

                <div className="
                  flex items-center gap-2
                ">

                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        configuration.color,
                    }}
                  />

                  {configuration.label}

                </div>

                {configuration.percentage && (
                  <div className="
                    flex items-center gap-2
                  ">

                    <span className="
                      w-5 border-t-2
                      border-dashed border-amber-500
                    " />

                    Enabled capacity limit

                  </div>
                )}

              </div>

            </div>

          ) : (

            <div className="
              flex min-h-56 items-center
              justify-center rounded-xl
              border border-dashed
              border-slate-200 bg-slate-50
              p-5 text-center
            ">
              <p className="
                text-xs text-slate-500
              ">
                No numeric observations are
                available for this metric.
              </p>
            </div>

          )}


          {/* Snapshot Coverage Information */}

          <div className="
            flex flex-wrap items-center
            justify-between gap-3
            rounded-xl border border-slate-200
            bg-slate-50 p-3
          ">

            <div className="
              flex items-center gap-2
              text-xs text-slate-600
            ">

              <CalendarDays
                size={15}
                className="text-slate-400"
                aria-hidden="true"
              />

              <span>

                <strong className="
                  font-semibold text-slate-800
                ">
                  {formatCount(chartData.length)}
                </strong>

                {" "}recorded snapshots

              </span>

            </div>

            <span className="
              text-[11px] text-slate-500
            ">
              Actual recorded dates only
            </span>

          </div>


          {/* Limited Historical Coverage */}

          {chartData.length < 2 && (

            <div className="
              flex items-start gap-2
              rounded-xl border border-amber-200
              bg-amber-50 p-3
            ">

              <TriangleAlert
                size={17}
                className="
                  mt-0.5 shrink-0 text-amber-600
                "
                aria-hidden="true"
              />

              <p className="
                text-xs leading-relaxed
                text-amber-700
              ">
                Only one inventory snapshot is
                available. Additional recorded
                snapshots are required to
                establish a historical trend.
              </p>

            </div>

          )}


          {/* Accessible Historical Data Table */}

          <details className="
            rounded-xl border
            border-slate-200
          ">

            <summary className="
              cursor-pointer rounded-xl
              px-4 py-3 text-xs font-medium
              text-slate-700 hover:bg-slate-50
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-violet-500
            ">
              View recorded historical values
            </summary>

            <div className="overflow-x-auto">

              <table className="
                w-full text-left text-xs
              ">

                <thead className="
                  border-y border-slate-200
                  bg-slate-50 text-slate-600
                ">

                  <tr>

                    <th
                      scope="col"
                      className="px-4 py-3"
                    >
                      Snapshot Date
                    </th>

                    <th
                      scope="col"
                      className="px-4 py-3 text-right"
                    >
                      {configuration.label}
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {chartData.map((point) => (

                    <tr
                      key={point.snapshotDate}
                      className="
                        border-b border-slate-100
                        last:border-b-0
                      "
                    >

                      <td className="
                        whitespace-nowrap
                        px-4 py-3 text-slate-600
                      ">
                        {formatSnapshotDate(
                          point.snapshotDate,
                        )}
                      </td>

                      <td className="
                        px-4 py-3 text-right
                        font-medium tabular-nums
                        text-slate-800
                      ">
                        {formatMetricValue(
                          point.value,
                          metric,
                        )}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          </details>

        </div>
      )}


      {/* Source Interpretation */}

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
          Historical observations cover Teams
          Premium license inventory only.
          Allocation does not establish employee
          activity. Lines connect recorded
          observations; intermediate dates are
          not measured values. Missing values
          are not treated as zero.
        </p>

      </div>


      {/* Backend Source Limitations */}

      {status === "success" &&
        data.sourceLimitations.length > 0 && (

          <details className="
            mt-3 rounded-lg
            border border-slate-200
            bg-slate-50
          ">

            <summary className="
              cursor-pointer px-3 py-2
              text-[11px] font-medium
              text-slate-600
              focus-visible:ring-2
              focus-visible:ring-violet-500
            ">
              View source limitations
            </summary>

            <ul className="
              space-y-2 px-5 pb-3
              text-[11px] leading-relaxed
              text-slate-500
            ">

              {Array.from(
                new Set(data.sourceLimitations),
              ).map((limitation) => (

                <li
                  key={limitation}
                  className="list-disc"
                >
                  {limitation}
                </li>

              ))}

            </ul>

          </details>

        )}

    </section>
  );
}