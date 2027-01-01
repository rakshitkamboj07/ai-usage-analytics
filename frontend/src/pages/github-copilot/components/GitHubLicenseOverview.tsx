import { GitHubKpiCard } from "./GitHubKpiCard";
import {
  useId,
  useMemo,
} from "react";

import {
  Activity,
  BarChart3,
  CalendarClock,
  CircleHelp,
  Clock3,
  Gauge,
  Info,
  UserCheck,
  Users,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  GitHubLicenseDistributionItem,
  GitHubLicenseUtilizationKPIs,
} from "../../../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - Component Props
// ============================================================

export interface GitHubLicenseOverviewProps {

  kpis: GitHubLicenseUtilizationKPIs;

  utilizationDistribution:
    GitHubLicenseDistributionItem[];

  usageFrequency:
    GitHubLicenseDistributionItem[];

  reportingDays?: number | null;

  isRefreshing?: boolean;

}


// ============================================================
// SECTION 02 - Internal Types
// ============================================================

type CardTone =
  | "blue"
  | "teal"
  | "purple"
  | "amber"
  | "rose"
  | "indigo";


interface LicenseKpiCardProps {

  title: string;

  value: string;

  description: string;

  icon: LucideIcon;

  tone: CardTone;

}


interface UtilizationGaugeProps {

  percentage: number | null;

  active: number;

  assigned: number;

}


interface DistributionRowProps {

  label: string;

  count: number;

  percentage: number | null;

  color: string;

}


interface FrequencyTooltipPayload {

  payload?: GitHubLicenseDistributionItem;

}


interface FrequencyTooltipProps {

  active?: boolean;

  payload?: readonly FrequencyTooltipPayload[];

}


// ============================================================
// SECTION 03 - Colour Configuration
// ============================================================

const FREQUENCY_COLORS: Record<string, string> = {

  "0 days": "#F59E0B",

  "1-5 days": "#93C5FD",

  "6-10 days": "#60A5FA",

  "11-15 days": "#3B82F6",

  "16-20 days": "#2563EB",

  "21-28 days": "#0D9488",

};


const DISTRIBUTION_COLORS: Record<string, string> = {

  Active: "#0D9488",

  "No usage records": "#F59E0B",

  "Other non-active status": "#94A3B8",

};


// ============================================================
// SECTION 04 - Formatting Helpers
// ============================================================

const countFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 0,
  },
);


const decimalFormatter = new Intl.NumberFormat(
  "en-US",
  {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  },
);


function formatCount(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return countFormatter.format(value);

}


function formatPercentage(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${decimalFormatter.format(value)}%`;

}


function formatDecimal(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return decimalFormatter.format(value);

}


function clampPercentage(
  value: number | null,
): number {

  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return 0;
  }

  return Math.min(
    100,
    Math.max(0, value),
  );

}


function formatFrequencyLabel(
  label: string,
): string {

  return label
    .replace(" days", "")
    .replace("-", "–");

}


function displayDistributionLabel(
  label: string,
): string {

  if (label === "Active") {
    return "Active licenses";
  }

  if (label === "No usage records") {
    return "No recorded usage";
  }

  if (label === "Other non-active status") {
    return "Other activity status";
  }

  return label;

}


// ============================================================
// SECTION 06 - Radial License Utilization Gauge
// ============================================================

function UtilizationGauge({

  percentage,

  active,

  assigned,

}: UtilizationGaugeProps) {

  const gradientId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    "",
  );

  const radius = 86;

  const center = 110;

  const circumference = 2 * Math.PI * radius;

  const normalizedPercentage =
    clampPercentage(percentage);

  const progressLength =
    (normalizedPercentage / 100) *
    circumference;

  return (

    <div className="flex flex-col items-center justify-center">

      <div className="relative h-[230px] w-[230px] max-w-full">

        <svg
          viewBox="0 0 220 220"
          className="h-full w-full"
          role="img"
          aria-label={
            percentage === null
              ? "License utilization unavailable"
              : `${formatPercentage(
                  percentage,
                )} license utilization`
          }
        >

          <defs>

            <linearGradient
              id={gradientId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >

              <stop
                offset="0%"
                stopColor="#14B8A6"
              />

              <stop
                offset="100%"
                stopColor="#0F766E"
              />

            </linearGradient>

          </defs>

          {/* Outer decorative ring */}

          <circle
            cx={center}
            cy={center}
            r={101}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={1.5}
          />

          {/* Background track */}

          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#E8EEF4"
            strokeWidth={17}
          />

          {/* Utilization progress */}

          {normalizedPercentage > 0 && (

            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={17}
              strokeLinecap="round"
              strokeDasharray={
                `${progressLength} ${circumference}`
              }
              transform="rotate(-90 110 110)"
              className={[
                "transition-all duration-700",
                "ease-out motion-reduce:transition-none",
              ].join(" ")}
            />

          )}

        </svg>

        {/* Gauge centre */}

        <div
          className={[
            "pointer-events-none absolute inset-0",
            "flex flex-col items-center justify-center",
          ].join(" ")}
        >

          <p
            className={[
              "text-4xl font-bold tracking-tight",
              "text-slate-900 tabular-nums",
            ].join(" ")}
          >

            {formatPercentage(percentage)}

          </p>

          <p className="mt-1 text-xs font-medium text-slate-500">

            License Utilization

          </p>

          <p className="mt-2 text-xs text-slate-400">

            {formatCount(active)} of{" "}
            {formatCount(assigned)} seats

          </p>

        </div>

      </div>

    </div>

  );

}


// ============================================================
// SECTION 07 - Utilization Breakdown Row
// ============================================================

function DistributionRow({

  label,

  count,

  percentage,

  color,

}: DistributionRowProps) {

  return (

    <div className="space-y-2">

      <div className="flex items-center justify-between gap-3">

        <div className="flex min-w-0 items-center gap-2">

          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor: color,
            }}
            aria-hidden="true"
          />

          <span className="text-sm font-medium text-slate-700">

            {displayDistributionLabel(label)}

          </span>

        </div>

        <div className="flex shrink-0 items-center gap-2">

          <span
            className={[
              "text-sm font-semibold",
              "text-slate-900 tabular-nums",
            ].join(" ")}
          >

            {formatCount(count)}

          </span>

          <span className="text-xs text-slate-500">

            ({formatPercentage(percentage)})

          </span>

        </div>

      </div>

      <div
        className={[
          "h-1.5 w-full overflow-hidden",
          "rounded-full bg-slate-100",
        ].join(" ")}
      >

        <div
          className={[
            "h-full rounded-full",
            "transition-all duration-500",
            "motion-reduce:transition-none",
          ].join(" ")}
          style={{
            width: `${clampPercentage(percentage)}%`,
            backgroundColor: color,
          }}
        />

      </div>

    </div>

  );

}


// ============================================================
// SECTION 08 - Utilization Overview Panel
// ============================================================

interface UtilizationPanelProps {

  kpis: GitHubLicenseUtilizationKPIs;

  distribution: GitHubLicenseDistributionItem[];

  reportingDays: number;

}


function UtilizationPanel({

  kpis,

  distribution,

  reportingDays,

}: UtilizationPanelProps) {

  return (

    <section
      className={[
        "flex h-full min-w-0 flex-col",
        "rounded-2xl border border-slate-200",
        "bg-white p-5 shadow-sm",
        "sm:p-6",
      ].join(" ")}
    >

      <div className="flex items-start justify-between gap-3">

        <div>

          <h3 className="text-base font-semibold text-slate-900">

            License Utilization Overview

          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-500">

            Assigned licenses with observed developer activity.

          </p>

        </div>

        <div
          className={[
            "flex h-9 w-9 shrink-0 items-center",
            "justify-center rounded-lg",
            "bg-teal-50 text-teal-600",
          ].join(" ")}
        >

          <Gauge
            size={19}
            aria-hidden="true"
          />

        </div>

      </div>

      <div className="flex flex-1 flex-col justify-center">

        <div className="py-4">

          <UtilizationGauge
            percentage={kpis.utilization_percentage}
            active={kpis.active_licenses}
            assigned={kpis.assigned_licenses}
          />

        </div>

        <div className="space-y-4">

          {distribution.map((item) => (

            <DistributionRow
              key={item.label}
              label={item.label}
              count={item.count}
              percentage={item.percentage}
              color={
                DISTRIBUTION_COLORS[item.label] ??
                "#94A3B8"
              }
            />

          ))}

        </div>

      </div>

      <div
        className={[
          "mt-6 flex items-start gap-2",
          "border-t border-slate-100 pt-4",
        ].join(" ")}
      >

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
          aria-hidden="true"
        />

        <p className="text-xs leading-5 text-slate-500">

          Utilization reflects observed activity during the
          latest {reportingDays}-day reporting period.
          Missing usage records do not confirm inactivity.

        </p>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 09 - Custom Usage Frequency Tooltip
// ============================================================

function FrequencyTooltip({

  active,

  payload,

}: FrequencyTooltipProps) {

  if (
    !active ||
    !payload ||
    payload.length === 0
  ) {
    return null;
  }

  const item = payload[0]?.payload;

  if (!item) {
    return null;
  }

  return (

    <div
      className={[
        "min-w-[185px] rounded-xl",
        "border border-slate-200 bg-white",
        "px-4 py-3 shadow-lg",
      ].join(" ")}
    >

      <div className="flex items-center gap-2">

        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{
            backgroundColor:
              FREQUENCY_COLORS[item.label] ??
              "#3B82F6",
          }}
        />

        <p className="text-sm font-semibold text-slate-900">

          {item.label}

        </p>

      </div>

      <div className="mt-3 space-y-2">

        <div className="flex items-center justify-between gap-5">

          <span className="text-xs text-slate-500">

            Developers

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatCount(item.count)}

          </span>

        </div>

        <div className="flex items-center justify-between gap-5">

          <span className="text-xs text-slate-500">

            Share of licenses

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatPercentage(item.percentage)}

          </span>

        </div>

      </div>

      {item.label === "0 days" && (

        <p
          className={[
            "mt-3 max-w-[200px] border-t",
            "border-slate-100 pt-2",
            "text-xs leading-5 text-amber-700",
          ].join(" ")}
        >

          Includes developers without recorded usage.

        </p>

      )}

    </div>

  );

}


// ============================================================
// SECTION 10 - Usage Frequency Summary
// ============================================================

interface FrequencySummaryProps {

  label: string;

  value: string;

  description: string;

}


function FrequencySummary({

  label,

  value,

  description,

}: FrequencySummaryProps) {

  return (

    <div className="min-w-0 rounded-xl bg-slate-50 px-4 py-3">

      <p className="text-xs font-medium text-slate-500">

        {label}

      </p>

      <p
        className={[
          "mt-1 text-xl font-bold",
          "tracking-tight text-slate-900",
          "tabular-nums",
        ].join(" ")}
      >

        {value}

      </p>

      <p className="mt-1 text-[11px] leading-4 text-slate-500">

        {description}

      </p>

    </div>

  );

}


// ============================================================
// SECTION 11 - Developer Usage Frequency Panel
// ============================================================

interface UsageFrequencyPanelProps {

  kpis: GitHubLicenseUtilizationKPIs;

  usageFrequency: GitHubLicenseDistributionItem[];

  reportingDays: number;

}


function UsageFrequencyPanel({

  kpis,

  usageFrequency,

  reportingDays,

}: UsageFrequencyPanelProps) {

  const highestCount = useMemo(() => {

    return usageFrequency.reduce(

      (maximum, item) =>
        Math.max(maximum, item.count),

      0,

    );

  }, [usageFrequency]);


  const yAxisMaximum = Math.max(
    2,
    Math.ceil(highestCount * 1.2),
  );


  const frequentDevelopers = useMemo(() => {

    return usageFrequency

      .filter(
        (item) =>
          item.label === "16-20 days" ||
          item.label === "21-28 days",
      )

      .reduce(
        (total, item) => total + item.count,
        0,
      );

  }, [usageFrequency]);


  const hasInventory =
    kpis.assigned_licenses > 0;


  return (

    <section
      className={[
        "flex h-full min-w-0 flex-col",
        "rounded-2xl border border-slate-200",
        "bg-white p-5 shadow-sm",
        "sm:p-6",
      ].join(" ")}
    >

      <div className="flex items-start justify-between gap-3">

        <div>

          <h3 className="text-base font-semibold text-slate-900">

            Developer Usage Frequency

          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-500">

            Developers grouped by active days during the
            reporting period.

          </p>

        </div>

        <div
          className={[
            "flex h-9 w-9 shrink-0 items-center",
            "justify-center rounded-lg",
            "bg-blue-50 text-blue-600",
          ].join(" ")}
        >

          <BarChart3
            size={19}
            aria-hidden="true"
          />

        </div>

      </div>

      {/* Summary metrics */}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">

        <FrequencySummary
          label="Average Active Days"
          value={formatDecimal(
            kpis.average_active_days_per_active_license,
          )}
          description="Per active developer"
        />

        <FrequencySummary
          label="Maximum Active Days"
          value={formatCount(
            kpis.maximum_active_days,
          )}
          description={`Out of ${reportingDays} days`}
        />

        <FrequencySummary
          label="Frequent Developers"
          value={formatCount(
            frequentDevelopers,
          )}
          description="16 or more active days"
        />

      </div>

      {/* Frequency chart */}

      <div className="mt-5 flex-1">

        {hasInventory ? (

          <>

            <div
              className="h-[270px] w-full min-w-0"
              role="img"
              aria-label={
                "Developer usage frequency. " +
                usageFrequency
                  .map(
                    (item) =>
                      `${item.label}: ${item.count} developers`,
                  )
                  .join(", ")
              }
            >

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <BarChart
                  data={usageFrequency}
                  margin={{
                    top: 24,
                    right: 12,
                    left: 0,
                    bottom: 8,
                  }}
                  barCategoryGap="28%"
                >

                  <CartesianGrid
                    vertical={false}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                  />

                  <XAxis
                    dataKey="label"
                    tickFormatter={formatFrequencyLabel}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tickMargin={12}
                    tick={{
                      fill: "#64748B",
                      fontSize: 11,
                    }}
                  />

                  <YAxis
                    allowDecimals={false}
                    domain={[0, yAxisMaximum]}
                    axisLine={false}
                    tickLine={false}
                    width={34}
                    tickMargin={8}
                    tick={{
                      fill: "#64748B",
                      fontSize: 11,
                    }}
                  />

                  <Tooltip
                    content={<FrequencyTooltip />}
                    cursor={{
                      fill: "#F1F5F9",
                      opacity: 0.7,
                    }}
                  />

                  <Bar
                    dataKey="count"
                    name="Developers"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={58}
                    isAnimationActive={false}
                    label={{
                      position: "top",
                      fill: "#334155",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >

                    {usageFrequency.map((item) => (

                      <Cell
                        key={item.label}
                        fill={
                          FREQUENCY_COLORS[item.label] ??
                          "#3B82F6"
                        }
                      />

                    ))}

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

            <p className="text-center text-xs text-slate-500">

              Number of active days

            </p>

          </>

        ) : (

          <div
            className={[
              "flex min-h-[280px] flex-col",
              "items-center justify-center",
              "rounded-xl border border-dashed",
              "border-slate-200 bg-slate-50",
            ].join(" ")}
          >

            <BarChart3
              size={32}
              className="text-slate-300"
              aria-hidden="true"
            />

            <p className="mt-3 text-sm font-medium text-slate-600">

              No assigned licenses available

            </p>

            <p className="mt-1 text-xs text-slate-500">

              Usage frequency will appear after synchronization.

            </p>

          </div>

        )}

      </div>

      {/* Chart explanation */}

      <div
        className={[
          "mt-5 flex items-start gap-2",
          "border-t border-slate-100 pt-4",
        ].join(" ")}
      >

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
          aria-hidden="true"
        />

        <p className="text-xs leading-5 text-slate-500">

          Each developer is counted once according to their
          observed active days in the latest {reportingDays}-day
          reporting period.

        </p>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 12 - Main License Overview Component
// ============================================================

export function GitHubLicenseOverview({

  kpis,

  utilizationDistribution,

  usageFrequency,

  reportingDays = 28,

  isRefreshing = false,

}: GitHubLicenseOverviewProps) {

  const periodDays = reportingDays ?? 28;


  const cards = useMemo<LicenseKpiCardProps[]>(

    () => [

      {
        title: "Assigned Licenses",

        value: formatCount(
          kpis.assigned_licenses,
        ),

        description:
          "Current synchronized license inventory",

        icon: Users,

        tone: "blue",
      },

      {
        title: "Active Licenses",

        value: formatCount(
          kpis.active_licenses,
        ),

        description:
          `Observed activity in the last ${periodDays} days`,

        icon: UserCheck,

        tone: "teal",
      },

      {
        title: "License Utilization",

        value: formatPercentage(
          kpis.utilization_percentage,
        ),

        description:
          "Active developers across assigned seats",

        icon: Gauge,

        tone: "purple",
      },

      {
        title: "No Recorded Usage",

        value: formatCount(
          kpis.no_usage_records,
        ),

        description:
          kpis.no_usage_percentage === null
            ? "Usage records unavailable"
            : `${formatPercentage(
                kpis.no_usage_percentage,
              )} of assigned licenses`,

        icon: CircleHelp,

        tone: "amber",
      },

      {
        title: "Pending Cancellation",

        value: formatCount(
          kpis.pending_cancellations,
        ),

        description:
          kpis.pending_cancellation_percentage === null
            ? "Scheduled license cancellations"
            : `${formatPercentage(
                kpis.pending_cancellation_percentage,
              )} of assigned licenses`,

        icon: CalendarClock,

        tone: "rose",
      },

      {
        title: "No Last Activity",

        value: formatCount(
          kpis.no_last_activity_recorded,
        ),

        description:
          "Last activity timestamp unavailable",

        icon: Clock3,

        tone: "indigo",
      },

    ],

    [
      kpis,
      periodDays,
    ],

  );


  return (

    <section
      className="space-y-5"
      aria-label="GitHub Copilot license overview"
      aria-busy={isRefreshing}
    >

      {/* ====================================================
          KPI CARDS
          ==================================================== */}

      <div
        className={[
          "grid grid-cols-1 gap-3",
          "sm:grid-cols-2",
          "xl:grid-cols-3",
        ].join(" ")}
      >

        {cards.map((card) => (

          <GitHubKpiCard
            key={card.title}
            label={card.title}
            value={card.value}
            description={card.description}
            icon={card.icon}
            tone={card.tone}
          />

        ))}

      </div>


      {/* ====================================================
          ANALYTICS PANELS
          ==================================================== */}

      <div
        className={[
          "grid grid-cols-1 items-stretch gap-5",
          "xl:grid-cols-12",
        ].join(" ")}
      >

        <div className="min-w-0 xl:col-span-5">

          <UtilizationPanel
            kpis={kpis}
            distribution={utilizationDistribution}
            reportingDays={periodDays}
          />

        </div>

        <div className="min-w-0 xl:col-span-7">

          <UsageFrequencyPanel
            kpis={kpis}
            usageFrequency={usageFrequency}
            reportingDays={periodDays}
          />

        </div>

      </div>


      {/* ====================================================
          REFRESH STATUS
          ==================================================== */}

      <div
        role="status"
        aria-live="polite"
        className="sr-only"
      >

        {isRefreshing && (

          <span className="flex items-center gap-2">

            <Activity
              size={14}
              aria-hidden="true"
            />

            Refreshing license utilization analytics.

          </span>

        )}

      </div>

    </section>

  );

}


// ============================================================
// SECTION 13 - Default Export
// ============================================================

export default GitHubLicenseOverview;