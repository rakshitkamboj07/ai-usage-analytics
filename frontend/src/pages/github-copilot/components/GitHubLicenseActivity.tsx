import {
  useMemo,
} from "react";

import {
  Activity,
  BarChart3,
  CalendarDays,
  Clock3,
  History,
  Info,
  Timer,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  GitHubLicenseAgeActivity,
  GitHubLicenseDistributionItem,
  GitHubLicenseUtilizationKPIs,
} from "../../../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - Component Props
// ============================================================

export interface GitHubLicenseActivityProps {

  kpis: GitHubLicenseUtilizationKPIs;

  inactivityDistribution:
    GitHubLicenseDistributionItem[];

  licenseAgeDistribution:
    GitHubLicenseDistributionItem[];

  licenseAgeActivity:
    GitHubLicenseAgeActivity[];

  referenceDate?: string | null;

  reportingDays?: number | null;

  isRefreshing?: boolean;

}


// ============================================================
// SECTION 02 - Internal Types
// ============================================================

type SummaryTone =
  | "amber"
  | "rose"
  | "blue";


interface SummaryCardProps {

  title: string;

  value: string;

  description: string;

  icon: LucideIcon;

  tone: SummaryTone;

}


interface DistributionTooltipProps {

  active?: boolean;

  payload?: readonly {
    payload?: GitHubLicenseDistributionItem;
  }[];

}


interface EngagementTooltipProps {

  active?: boolean;

  payload?: readonly {
    payload?: GitHubLicenseAgeActivity;
  }[];

}


interface ChartEmptyStateProps {

  title: string;

  description: string;

}


interface PanelHeaderProps {

  title: string;

  description: string;

  icon: LucideIcon;

  iconClassName: string;

}


// ============================================================
// SECTION 03 - Chart Colour Configuration
// ============================================================

const INACTIVITY_COLORS: Record<string, string> = {

  "0-7 days": "#0D9488",

  "8-14 days": "#3B82F6",

  "15-30 days": "#F59E0B",

  "31-60 days": "#F97316",

  "61+ days": "#E11D48",

  "No recorded activity": "#94A3B8",

  Unknown: "#CBD5E1",

};


const LICENSE_AGE_COLORS: Record<string, string> = {

  "0-30 days": "#14B8A6",

  "31-60 days": "#06B6D4",

  "61-90 days": "#3B82F6",

  "91-180 days": "#6366F1",

  "181-365 days": "#8B5CF6",

  "366+ days": "#F59E0B",

  Unknown: "#CBD5E1",

};


const SUMMARY_STYLES: Record<
  SummaryTone,
  {
    background: string;
    iconBackground: string;
    iconColor: string;
    valueColor: string;
    border: string;
  }
> = {

  amber: {
    background: "bg-amber-50/60",
    iconBackground: "bg-amber-100",
    iconColor: "text-amber-600",
    valueColor: "text-amber-900",
    border: "border-amber-100",
  },

  rose: {
    background: "bg-rose-50/60",
    iconBackground: "bg-rose-100",
    iconColor: "text-rose-600",
    valueColor: "text-rose-900",
    border: "border-rose-100",
  },

  blue: {
    background: "bg-blue-50/60",
    iconBackground: "bg-blue-100",
    iconColor: "text-blue-600",
    valueColor: "text-blue-900",
    border: "border-blue-100",
  },

};


// ============================================================
// SECTION 04 - Formatting Helpers
// ============================================================

const integerFormatter = new Intl.NumberFormat(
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

  return integerFormatter.format(value);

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


function formatDate(
  value: string | null | undefined,
): string {

  if (!value) {
    return "—";
  }

  const parsed = new Date(
    `${value}T00:00:00Z`,
  );

  if (!Number.isFinite(parsed.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(parsed);

}


function formatAgeLabel(
  label: string,
): string {

  return label
    .replace(" days", "")
    .replace("-", "–");

}


function formatInactivityLabel(
  label: string,
): string {

  if (label === "No recorded activity") {
    return "No activity date";
  }

  return label.replace("-", "–");

}


function calculateShare(
  count: number,
  total: number,
): string {

  if (total <= 0) {
    return "—";
  }

  return formatPercentage(
    (count / total) * 100,
  );

}


// ============================================================
// SECTION 05 - Reusable Panel Header
// ============================================================

function PanelHeader({

  title,

  description,

  icon: Icon,

  iconClassName,

}: PanelHeaderProps) {

  return (

    <div className="flex items-start justify-between gap-3">

      <div className="min-w-0">

        <h3
          className={[
            "text-base font-semibold",
            "text-slate-900",
          ].join(" ")}
        >

          {title}

        </h3>

        <p className="mt-1 text-xs leading-5 text-slate-500">

          {description}

        </p>

      </div>

      <div
        className={[
          "flex h-9 w-9 shrink-0",
          "items-center justify-center",
          "rounded-lg",
          iconClassName,
        ].join(" ")}
      >

        <Icon
          size={19}
          strokeWidth={1.9}
          aria-hidden="true"
        />

      </div>

    </div>

  );

}


// ============================================================
// SECTION 06 - Reusable Summary Card
// ============================================================

function SummaryCard({

  title,

  value,

  description,

  icon: Icon,

  tone,

}: SummaryCardProps) {

  const styles = SUMMARY_STYLES[tone];

  return (

    <article
      className={[
        "min-w-0 rounded-xl border",
        "px-4 py-4",
        styles.background,
        styles.border,
      ].join(" ")}
    >

      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0">

          <p className="text-xs font-medium text-slate-600">

            {title}

          </p>

          <p
            className={[
              "mt-2 text-2xl font-bold",
              "tracking-tight tabular-nums",
              styles.valueColor,
            ].join(" ")}
          >

            {value}

          </p>

        </div>

        <div
          className={[
            "flex h-9 w-9 shrink-0",
            "items-center justify-center",
            "rounded-lg",
            styles.iconBackground,
            styles.iconColor,
          ].join(" ")}
        >

          <Icon
            size={18}
            strokeWidth={1.9}
            aria-hidden="true"
          />

        </div>

      </div>

      <p className="mt-2 text-xs leading-5 text-slate-500">

        {description}

      </p>

    </article>

  );

}


// ============================================================
// SECTION 07 - Empty Chart State
// ============================================================

function ChartEmptyState({

  title,

  description,

}: ChartEmptyStateProps) {

  return (

    <div
      className={[
        "flex min-h-[280px] flex-col",
        "items-center justify-center",
        "rounded-xl border border-dashed",
        "border-slate-200 bg-slate-50",
        "px-6 text-center",
      ].join(" ")}
    >

      <BarChart3
        size={34}
        className="text-slate-300"
        aria-hidden="true"
      />

      <p className="mt-3 text-sm font-medium text-slate-700">

        {title}

      </p>

      <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">

        {description}

      </p>

    </div>

  );

}


// ============================================================
// SECTION 08 - Distribution Tooltip
// ============================================================

function DistributionTooltip({

  active,

  payload,

}: DistributionTooltipProps) {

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
        "border border-slate-200",
        "bg-white px-4 py-3 shadow-lg",
      ].join(" ")}
    >

      <p className="text-sm font-semibold text-slate-900">

        {item.label.replace("-", "–")}

      </p>

      <div className="mt-3 space-y-2">

        <div className="flex items-center justify-between gap-6">

          <span className="text-xs text-slate-500">

            Licenses

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatCount(item.count)}

          </span>

        </div>

        <div className="flex items-center justify-between gap-6">

          <span className="text-xs text-slate-500">

            Inventory share

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatPercentage(item.percentage)}

          </span>

        </div>

      </div>

      {item.label === "No recorded activity" && (

        <p
          className={[
            "mt-3 max-w-[220px]",
            "border-t border-slate-100 pt-2",
            "text-xs leading-5 text-slate-500",
          ].join(" ")}
        >

          GitHub has not supplied a last activity timestamp
          for these licenses.

        </p>

      )}

    </div>

  );

}


// ============================================================
// SECTION 09 - Inactivity Analysis Panel
// ============================================================

interface InactivityPanelProps {

  distribution: GitHubLicenseDistributionItem[];

  assignedLicenses: number;

  referenceDate: string | null;

}


function InactivityPanel({

  distribution,

  assignedLicenses,

  referenceDate,

}: InactivityPanelProps) {

  const maximumCount = useMemo(() => {

    return distribution.reduce(

      (maximum, item) =>
        Math.max(maximum, item.count),

      0,

    );

  }, [distribution]);


  const axisMaximum = Math.max(
    2,
    Math.ceil(maximumCount * 1.2),
  );


  return (

    <section
      className={[
        "flex h-full min-w-0 flex-col",
        "rounded-2xl border border-slate-200",
        "bg-white p-5 shadow-sm sm:p-6",
      ].join(" ")}
    >

      <PanelHeader
        title="License Inactivity Analysis"
        description="Assigned licenses grouped by time since the last recorded activity."
        icon={Clock3}
        iconClassName="bg-amber-50 text-amber-600"
      />

      <div className="mt-5 flex-1">

        {assignedLicenses > 0 ? (

          <>

            <div
              className="h-[325px] w-full min-w-0"
              role="img"
              aria-label={
                "License inactivity distribution. " +
                distribution
                  .map(
                    (item) =>
                      `${item.label}: ${item.count} licenses`,
                  )
                  .join(", ")
              }
            >

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <BarChart
                  data={distribution}
                  layout="vertical"
                  margin={{
                    top: 5,
                    right: 32,
                    left: 0,
                    bottom: 5,
                  }}
                  barCategoryGap="32%"
                >

                  <CartesianGrid
                    horizontal={false}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                  />

                  <XAxis
                    type="number"
                    allowDecimals={false}
                    domain={[0, axisMaximum]}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                  />

                  <YAxis
                    type="category"
                    dataKey="label"
                    width={115}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tickMargin={10}
                    tickFormatter={formatInactivityLabel}
                    tick={{
                      fontSize: 11,
                      fill: "#475569",
                    }}
                  />

                  <Tooltip
                    content={<DistributionTooltip />}
                    cursor={{
                      fill: "#F1F5F9",
                      opacity: 0.7,
                    }}
                  />

                  <Bar
                    dataKey="count"
                    name="Assigned licenses"
                    radius={[0, 5, 5, 0]}
                    maxBarSize={22}
                    isAnimationActive={false}
                    label={{
                      position: "right",
                      fill: "#334155",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >

                    {distribution.map((item) => (

                      <Cell
                        key={item.label}
                        fill={
                          INACTIVITY_COLORS[item.label] ??
                          "#94A3B8"
                        }
                      />

                    ))}

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

            <p className="mt-1 text-center text-xs text-slate-500">

              Number of assigned licenses

            </p>

          </>

        ) : (

          <ChartEmptyState
            title="No license activity available"
            description="Inactivity analysis will appear when assigned license information becomes available."
          />

        )}

      </div>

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

          Inactivity is calculated as of{" "}
          {formatDate(referenceDate)}.
          Licenses without activity dates are shown separately.

        </p>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 10 - License Age Distribution Panel
// ============================================================

interface LicenseAgePanelProps {

  distribution: GitHubLicenseDistributionItem[];

  assignedLicenses: number;

  averageLicenseAge: number | null;

}


function LicenseAgePanel({

  distribution,

  assignedLicenses,

  averageLicenseAge,

}: LicenseAgePanelProps) {

  const chartData = useMemo(

    () =>
      distribution.filter(
        (item) => item.count > 0,
      ),

    [distribution],

  );


  return (

    <section
      className={[
        "flex h-full min-w-0 flex-col",
        "rounded-2xl border border-slate-200",
        "bg-white p-5 shadow-sm sm:p-6",
      ].join(" ")}
    >

      <PanelHeader
        title="License Age Distribution"
        description="Time elapsed since each GitHub Copilot license was assigned."
        icon={CalendarDays}
        iconClassName="bg-violet-50 text-violet-600"
      />

      <div className="mt-4 flex flex-1 flex-col justify-center">

        {assignedLicenses > 0 && chartData.length > 0 ? (

          <>

            <div
              className={[
                "grid grid-cols-1 items-center gap-4",
                "sm:grid-cols-2",
                "xl:grid-cols-1",
                "2xl:grid-cols-2",
              ].join(" ")}
            >

              {/* Donut chart */}

              <div
                className="relative h-[235px] min-w-0"
                role="img"
                aria-label={
                  "License age distribution. " +
                  chartData
                    .map(
                      (item) =>
                        `${item.label}: ${item.count} licenses`,
                    )
                    .join(", ")
                }
              >

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >

                  <PieChart>

                    <Pie
                      data={chartData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius="63%"
                      outerRadius="85%"
                      startAngle={90}
                      endAngle={-270}
                      paddingAngle={
                        chartData.length > 1 ? 2 : 0
                      }
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      isAnimationActive={false}
                    >

                      {chartData.map((item) => (

                        <Cell
                          key={item.label}
                          fill={
                            LICENSE_AGE_COLORS[item.label] ??
                            "#94A3B8"
                          }
                        />

                      ))}

                    </Pie>

                    <Tooltip
                      content={<DistributionTooltip />}
                    />

                  </PieChart>

                </ResponsiveContainer>

                {/* Donut centre */}

                <div
                  className={[
                    "pointer-events-none absolute inset-0",
                    "flex flex-col items-center",
                    "justify-center",
                  ].join(" ")}
                >

                  <p
                    className={[
                      "text-3xl font-bold",
                      "tracking-tight text-slate-900",
                      "tabular-nums",
                    ].join(" ")}
                  >

                    {formatCount(assignedLicenses)}

                  </p>

                  <p className="mt-1 text-xs text-slate-500">

                    Licenses

                  </p>

                </div>

              </div>

              {/* Distribution legend */}

              <div className="space-y-3">

                {distribution.map((item) => (

                  <div
                    key={item.label}
                    className={[
                      "flex items-center justify-between",
                      "gap-3",
                    ].join(" ")}
                  >

                    <div className="flex min-w-0 items-center gap-2">

                      <span
                        className={[
                          "h-2.5 w-2.5 shrink-0",
                          "rounded-full",
                        ].join(" ")}
                        style={{
                          backgroundColor:
                            LICENSE_AGE_COLORS[item.label] ??
                            "#94A3B8",
                        }}
                        aria-hidden="true"
                      />

                      <span className="text-xs text-slate-600">

                        {item.label.replace("-", "–")}

                      </span>

                    </div>

                    <div className="flex shrink-0 items-center gap-2">

                      <span
                        className={[
                          "text-sm font-semibold",
                          "text-slate-900 tabular-nums",
                        ].join(" ")}
                      >

                        {formatCount(item.count)}

                      </span>

                      <span
                        className={[
                          "min-w-[46px] text-right",
                          "text-xs text-slate-500",
                          "tabular-nums",
                        ].join(" ")}
                      >

                        {formatPercentage(item.percentage)}

                      </span>

                    </div>

                  </div>

                ))}

              </div>

            </div>

          </>

        ) : (

          <ChartEmptyState
            title="No license age information"
            description="License age distribution will appear when assignment information is available."
          />

        )}

      </div>

      <div
        className={[
          "mt-5 flex items-center justify-between",
          "gap-4 border-t border-slate-100 pt-4",
        ].join(" ")}
      >

        <div className="flex items-center gap-2">

          <History
            size={16}
            className="shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <span className="text-xs text-slate-500">

            Average license age

          </span>

        </div>

        <span
          className={[
            "text-sm font-semibold",
            "text-slate-900 tabular-nums",
          ].join(" ")}
        >

          {averageLicenseAge === null
            ? "—"
            : `${formatDecimal(averageLicenseAge)} days`}

        </span>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 11 - Engagement Comparison Tooltip
// ============================================================

function EngagementTooltip({

  active,

  payload,

}: EngagementTooltipProps) {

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
        "min-w-[220px] rounded-xl",
        "border border-slate-200",
        "bg-white px-4 py-3 shadow-lg",
      ].join(" ")}
    >

      <p className="text-sm font-semibold text-slate-900">

        {item.label.replace("-", "–")}

      </p>

      <div className="mt-3 space-y-2.5">

        <div className="flex items-center justify-between gap-6">

          <span className="flex items-center gap-2 text-xs text-slate-600">

            <span
              className="h-2.5 w-2.5 rounded-full bg-blue-500"
            />

            Assigned licenses

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatCount(item.assigned_licenses)}

          </span>

        </div>

        <div className="flex items-center justify-between gap-6">

          <span className="flex items-center gap-2 text-xs text-slate-600">

            <span
              className="h-2.5 w-2.5 rounded-full bg-teal-500"
            />

            Active licenses

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatCount(item.active_licenses)}

          </span>

        </div>

        <div className="flex items-center justify-between gap-6">

          <span className="text-xs text-slate-500">

            No usage records

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatCount(item.no_usage_records)}

          </span>

        </div>

        <div className="flex items-center justify-between gap-6">

          <span className="text-xs text-slate-500">

            Average active days

          </span>

          <span className="text-sm font-semibold text-slate-900">

            {formatDecimal(item.average_active_days)}

          </span>

        </div>

        <div
          className={[
            "flex items-center justify-between",
            "gap-6 border-t border-slate-100 pt-2",
          ].join(" ")}
        >

          <span className="text-xs font-medium text-slate-600">

            Utilization

          </span>

          <span className="text-sm font-bold text-teal-600">

            {formatPercentage(item.utilization_percentage)}

          </span>

        </div>

      </div>

    </div>

  );

}


// ============================================================
// SECTION 12 - License Age vs Engagement Panel
// ============================================================

interface EngagementPanelProps {

  data: GitHubLicenseAgeActivity[];

  assignedLicenses: number;

  reportingDays: number;

}


function EngagementPanel({

  data,

  assignedLicenses,

  reportingDays,

}: EngagementPanelProps) {

  const highestAssignment = useMemo(() => {

    return data.reduce(

      (maximum, item) =>
        Math.max(
          maximum,
          item.assigned_licenses,
        ),

      0,

    );

  }, [data]);


  const populatedGroups = useMemo(

    () =>
      data.filter(
        (item) => item.assigned_licenses > 0,
      ),

    [data],

  );


  const mostAssignedGroup = useMemo(() => {

    return populatedGroups.reduce<
      GitHubLicenseAgeActivity | null
    >(

      (largest, item) => {

        if (
          largest === null ||
          item.assigned_licenses >
            largest.assigned_licenses
        ) {
          return item;
        }

        return largest;

      },

      null,

    );

  }, [populatedGroups]);


  const highestUtilizationGroup = useMemo(() => {

    return populatedGroups

      .filter(
        (item) =>
          item.utilization_percentage !== null,
      )

      .reduce<GitHubLicenseAgeActivity | null>(

        (highest, item) => {

          if (
            highest === null ||
            (item.utilization_percentage ?? 0) >
              (highest.utilization_percentage ?? 0)
          ) {
            return item;
          }

          return highest;

        },

        null,

      );

  }, [populatedGroups]);


  const axisMaximum = Math.max(
    2,
    Math.ceil(highestAssignment * 1.2),
  );


  return (

    <section
      className={[
        "min-w-0 rounded-2xl",
        "border border-slate-200",
        "bg-white p-5 shadow-sm sm:p-6",
      ].join(" ")}
    >

      <div
        className={[
          "flex flex-col gap-4",
          "lg:flex-row lg:items-start",
          "lg:justify-between",
        ].join(" ")}
      >

        <div>

          <h3 className="text-base font-semibold text-slate-900">

            License Age vs Engagement

          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-500">

            Compare assigned licenses and active developers
            across license age groups.

          </p>

        </div>

        {/* Chart legend */}

        <div className="flex flex-wrap items-center gap-5">

          <div className="flex items-center gap-2">

            <span
              className="h-3 w-3 rounded-sm bg-blue-500"
              aria-hidden="true"
            />

            <span className="text-xs font-medium text-slate-600">

              Assigned licenses

            </span>

          </div>

          <div className="flex items-center gap-2">

            <span
              className="h-3 w-3 rounded-sm bg-teal-500"
              aria-hidden="true"
            />

            <span className="text-xs font-medium text-slate-600">

              Active licenses

            </span>

          </div>

        </div>

      </div>

      {assignedLicenses > 0 ? (

        <>

          {/* Grouped bar chart */}

          <div className="mt-6 overflow-x-auto">

            <div
              className="h-[310px] min-w-[550px]"
              role="img"
              aria-label={
                "License age versus engagement. " +
                data
                  .map(
                    (item) =>
                      `${item.label}: ` +
                      `${item.assigned_licenses} assigned, ` +
                      `${item.active_licenses} active`,
                  )
                  .join(", ")
              }
            >

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <BarChart
                  data={data}
                  margin={{
                    top: 28,
                    right: 20,
                    left: 0,
                    bottom: 10,
                  }}
                  barGap={5}
                  barCategoryGap="28%"
                >

                  <CartesianGrid
                    vertical={false}
                    stroke="#E2E8F0"
                    strokeDasharray="4 4"
                  />

                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tickMargin={12}
                    tickFormatter={formatAgeLabel}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                  />

                  <YAxis
                    allowDecimals={false}
                    domain={[0, axisMaximum]}
                    axisLine={false}
                    tickLine={false}
                    width={35}
                    tickMargin={8}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                  />

                  <Tooltip
                    content={<EngagementTooltip />}
                    cursor={{
                      fill: "#F1F5F9",
                      opacity: 0.7,
                    }}
                  />

                  <Bar
                    dataKey="assigned_licenses"
                    name="Assigned licenses"
                    fill="#3B82F6"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                    label={{
                      position: "top",
                      fill: "#475569",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />

                  <Bar
                    dataKey="active_licenses"
                    name="Active licenses"
                    fill="#14B8A6"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                    label={{
                      position: "top",
                      fill: "#475569",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />

                </BarChart>

              </ResponsiveContainer>

            </div>

          </div>

          <p className="mt-1 text-center text-xs text-slate-500">

            License age in days

          </p>

          {/* Supporting insights */}

          <div
            className={[
              "mt-6 grid grid-cols-1",
              "gap-4 md:grid-cols-2",
            ].join(" ")}
          >

            {/* Largest assignment group */}

            <div
              className={[
                "flex items-start gap-3",
                "rounded-xl border border-blue-100",
                "bg-blue-50/50 p-4",
              ].join(" ")}
            >

              <div
                className={[
                  "flex h-9 w-9 shrink-0",
                  "items-center justify-center",
                  "rounded-lg bg-blue-100",
                  "text-blue-600",
                ].join(" ")}
              >

                <CalendarDays
                  size={18}
                  aria-hidden="true"
                />

              </div>

              <div>

                <p className="text-sm font-semibold text-slate-900">

                  Largest Assignment Group

                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600">

                  {mostAssignedGroup ? (

                    <>

                      <span className="font-semibold text-blue-700">

                        {formatCount(
                          mostAssignedGroup.assigned_licenses,
                        )} licenses

                      </span>

                      {" "}belong to the{" "}

                      <span className="font-medium">

                        {mostAssignedGroup.label.replace("-", "–")}

                      </span>

                      {" "}group.

                    </>

                  ) : (

                    "Assignment information is unavailable."

                  )}

                </p>

              </div>

            </div>

            {/* Highest utilization group */}

            <div
              className={[
                "flex items-start gap-3",
                "rounded-xl border border-teal-100",
                "bg-teal-50/50 p-4",
              ].join(" ")}
            >

              <div
                className={[
                  "flex h-9 w-9 shrink-0",
                  "items-center justify-center",
                  "rounded-lg bg-teal-100",
                  "text-teal-600",
                ].join(" ")}
              >

                <Activity
                  size={18}
                  aria-hidden="true"
                />

              </div>

              <div>

                <p className="text-sm font-semibold text-slate-900">

                  Highest Observed Utilization

                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600">

                  {highestUtilizationGroup ? (

                    <>

                      <span className="font-semibold text-teal-700">

                        {formatPercentage(
                          highestUtilizationGroup
                            .utilization_percentage,
                        )}

                      </span>

                      {" "}utilization in the{" "}

                      <span className="font-medium">

                        {highestUtilizationGroup.label.replace(
                          "-",
                          "–",
                        )}

                      </span>

                      {" "}group across{" "}

                      {formatCount(
                        highestUtilizationGroup.assigned_licenses,
                      )}

                      {" "}assigned licenses.

                    </>

                  ) : (

                    "Utilization information is unavailable."

                  )}

                </p>

              </div>

            </div>

          </div>

        </>

      ) : (

        <div className="mt-5">

          <ChartEmptyState
            title="No engagement data available"
            description="License age and engagement comparisons require assigned license records."
          />

        </div>

      )}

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

          Active licenses represent developers with observed
          activity during the latest {reportingDays} days.
          Recently assigned licenses may have had fewer days
          available for usage.

        </p>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 13 - Main License Activity Component
// ============================================================

export function GitHubLicenseActivity({

  kpis,

  inactivityDistribution,

  licenseAgeDistribution,

  licenseAgeActivity,

  referenceDate = null,

  reportingDays = 28,

  isRefreshing = false,

}: GitHubLicenseActivityProps) {

  const periodDays = reportingDays ?? 28;


  const summaryCards = useMemo<SummaryCardProps[]>(

    () => [

      {

        title: "Inactive Over 30 Days",

        value: formatCount(
          kpis.inactive_over_30_days,
        ),

        description:
          kpis.assigned_licenses > 0
            ? `${calculateShare(
                kpis.inactive_over_30_days,
                kpis.assigned_licenses,
              )} of assigned licenses`
            : "No assigned licenses",

        icon: Clock3,

        tone: "amber",

      },

      {

        title: "Inactive Over 60 Days",

        value: formatCount(
          kpis.inactive_over_60_days,
        ),

        description:
          kpis.assigned_licenses > 0
            ? `${calculateShare(
                kpis.inactive_over_60_days,
                kpis.assigned_licenses,
              )} of assigned licenses`
            : "No assigned licenses",

        icon: Timer,

        tone: "rose",

      },

      {

        title: "Average License Age",

        value:
          kpis.average_license_age_days === null
            ? "—"
            : `${formatDecimal(
                kpis.average_license_age_days,
              )} days`,

        description:
          "Average time since license assignment",

        icon: CalendarDays,

        tone: "blue",

      },

    ],

    [kpis],

  );


  return (

    <section
      className="space-y-5"
      aria-label="GitHub Copilot license activity analysis"
      aria-busy={isRefreshing}
    >

      {/* ====================================================
          Section heading
          ==================================================== */}

      <div
        className={[
          "flex flex-col justify-between gap-2",
          "sm:flex-row sm:items-center",
        ].join(" ")}
      >

        <div>

          <h2 className="text-lg font-semibold text-slate-900">

            License Activity & Assignment Analysis

          </h2>

          <p className="mt-1 text-sm text-slate-500">

            Explore license inactivity, assignment age and
            developer engagement.

          </p>

        </div>

        {referenceDate && (

          <div
            className={[
              "inline-flex w-fit shrink-0",
              "items-center gap-2 rounded-lg",
              "border border-slate-200",
              "bg-white px-3 py-2",
              "text-xs font-medium text-slate-600",
            ].join(" ")}
          >

            <CalendarDays
              size={14}
              className="text-slate-400"
              aria-hidden="true"
            />

            As of {formatDate(referenceDate)}

          </div>

        )}

      </div>


      {/* ====================================================
          Supplementary metrics
          ==================================================== */}

      <div
        className={[
          "grid grid-cols-1 gap-4",
          "md:grid-cols-3",
        ].join(" ")}
      >

        {summaryCards.map((card) => (

          <SummaryCard
            key={card.title}
            {...card}
          />

        ))}

      </div>


      {/* ====================================================
          Inactivity and license age charts
          ==================================================== */}

      <div
        className={[
          "grid grid-cols-1 items-stretch",
          "gap-5 xl:grid-cols-2",
        ].join(" ")}
      >

        <InactivityPanel
          distribution={inactivityDistribution}
          assignedLicenses={kpis.assigned_licenses}
          referenceDate={referenceDate}
        />

        <LicenseAgePanel
          distribution={licenseAgeDistribution}
          assignedLicenses={kpis.assigned_licenses}
          averageLicenseAge={
            kpis.average_license_age_days
          }
        />

      </div>


      {/* ====================================================
          License age vs engagement
          ==================================================== */}

      <EngagementPanel
        data={licenseAgeActivity}
        assignedLicenses={kpis.assigned_licenses}
        reportingDays={periodDays}
      />

    </section>

  );

}


// ============================================================
// SECTION 14 - Default Export
// ============================================================

export default GitHubLicenseActivity;