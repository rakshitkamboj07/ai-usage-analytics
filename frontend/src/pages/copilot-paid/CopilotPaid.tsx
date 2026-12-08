import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import type { CSSProperties } from "react";


import {
  ChartColumn,
  CalendarDays,
  AlertCircle,
  ShieldCheck,
  Users,
  Activity,
  TrendingUp,
  MessageSquare,
  BarChart3,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import UsageTrendChart from
  "../../components/charts/UsageTrendChart";

import CopilotAdoptionTrendChart from
  "../../components/charts/CopilotAdoptionTrendChart";

import CopilotPromptVolumeTrendChart from
  "../../components/charts/CopilotPromptVolumeTrendChart";

import CopilotUserEngagementChart from
  "../../components/charts/CopilotUserEngagementChart";

import CopilotApplicationUsageChart from
  "../../components/charts/CopilotApplicationUsageChart";

import DepartmentLicenseChart from
  "../../components/charts/DepartmentLicenseChart";

import CopilotEngagementIntensityTrendChart from
  "../../components/charts/CopilotEngagementIntensityTrendChart";

import CopilotActivityHeatmap from
  "../../components/charts/CopilotActivityHeatmap";

import {
  useDashboardData,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAccessOptions,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAnalyticsViewModel,
} from "../../features/dashboard/dashboard.mapper";

import {
  mapHistoricalTrendChart,
  mapPromptVolumeTrend,
  mapEngagementIntensityTrend,
} from "../../features/dashboard/dashboard.trend.mapper";

import {
  mapCopilotAdoptionTrend,
  mapEngagementChart,
  mapApplicationUsageChart,
  mapPositiveDepartmentLicenseChart,
  mapDepartmentLicenseDetailChart,
} from "../../features/dashboard/dashboard.charts.mapper";

/* =========================================
   Paid Copilot Page Properties
   ========================================= */

interface CopilotPaidProps {
  readonly access?: DashboardAccessOptions;
}

/* =========================================
   KPI Card Configuration
   ========================================= */

interface CopilotKpiCard {
  readonly id: string;

  readonly title: string;

  readonly value: number | null;

  readonly format:
    | "number"
    | "percentage"
    | "decimal";

  readonly description: string;

  readonly unavailableReason: string | null;

  readonly icon: LucideIcon;

  readonly iconColor: string;

  readonly iconBackground: string;
}

/* =========================================
   Numeric Formatting
   ========================================= */

function isValidCount(
  value: number | null,
): value is number {
  return (
    value !== null &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function formatMetric(
  value: number | null,
  format: CopilotKpiCard["format"],
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  if (format === "percentage") {
    return `${value.toLocaleString("en-US", {
      maximumFractionDigits: 1,
    })}%`;
  }

  if (format === "decimal") {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }

  return value.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
}

/* =========================================
   Reporting Date Formatting
   ========================================= */

function formatDate(
  value: string | null,
): string {
  if (!value) {
    return "Unavailable";
  }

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
   Map Paid Copilot KPI Cards

   License inventory is point-in-time.
   Usage metrics belong to the supported
   Copilot D90 reporting period.
   ========================================= */

function mapCopilotKpis(
  data: DashboardAnalyticsViewModel,
): readonly CopilotKpiCard[] {

  const inventory =
    data.paidCopilotInventory;

  const activeUsers =
    data.kpis.activeAiUsers.value;

  const reportedUsers =
    data.kpis.reportedCopilotUsers.value;

  const totalPrompts =
    data.kpis.totalCopilotPrompts.value;

  const adoptionRate =
    data.kpis.reportedCopilotAdoption.value;

  const validReportingPeriod =
    data.reporting.dataAvailable &&
    data.reporting.periodCode === "D90" &&
    data.reporting.reportRefreshDate !== null;

  const validActiveUsers =
    validReportingPeriod &&
    isValidCount(activeUsers) &&
    isValidCount(reportedUsers) &&
    activeUsers <= reportedUsers;

  const validPrompts =
    validReportingPeriod &&
    isValidCount(totalPrompts);

  const promptsPerActiveUser =
    validActiveUsers &&
    validPrompts &&
    activeUsers > 0
      ? totalPrompts / activeUsers
      : null;

  const validAdoption =
    validActiveUsers &&
    reportedUsers > 0 &&
    adoptionRate !== null &&
    Number.isFinite(adoptionRate) &&
    adoptionRate >= 0 &&
    adoptionRate <= 100;

  const inventoryDescription =
    inventory !== null
      ? `Inventory as of ${formatDate(
          inventory.snapshotDate,
        )}`
      : "License inventory unavailable";

  return [
    {
      id: "copilot-licenses",

      title: "Copilot Licenses",

      value:
        inventory?.enabledSeats ?? null,

      format: "number",

      description: inventoryDescription,

      unavailableReason:
        inventory === null
          ? "Verified Copilot license inventory is unavailable."
          : null,

      icon: ShieldCheck,

      iconColor: "#2563EB",

      iconBackground: "#DBEAFE",
    },

    {
      id: "assigned-licenses",

      title: "Assigned Licenses",

      value:
        inventory?.consumedSeats ?? null,

      format: "number",

      description: inventoryDescription,

      unavailableReason:
        inventory === null
          ? "Verified license assignments are unavailable."
          : null,

      icon: Users,

      iconColor: "#7C3AED",

      iconBackground: "#EDE9FE",
    },

    {
      id: "active-copilot-users",

      title: "Active Copilot Users",

      value:
        validActiveUsers
          ? activeUsers
          : null,

      format: "number",

      description:
        "Active users in the D90 report",

      unavailableReason:
        validActiveUsers
          ? null
          : "Active-user data is unavailable, inconsistent or privacy-suppressed.",

      icon: Activity,

      iconColor: "#059669",

      iconBackground: "#D1FAE5",
    },

    {
      id: "copilot-adoption",

      title: "Copilot Adoption Rate",

      value:
        validAdoption
          ? adoptionRate
          : null,

      format: "percentage",

      description:
        "Active users / reported users",

      unavailableReason:
        validAdoption
          ? null
          : "An aligned Copilot reporting population is unavailable.",

      icon: TrendingUp,

      iconColor: "#0D9488",

      iconBackground: "#CCFBF1",
    },

    {
      id: "total-prompts",

      title: "Total Prompts",

      value:
        validPrompts
          ? totalPrompts
          : null,

      format: "number",

      description:
        "Reported prompts over 90 days",

      unavailableReason:
        validPrompts
          ? null
          : "Verified Copilot prompt totals are unavailable.",

      icon: MessageSquare,

      iconColor: "#EA580C",

      iconBackground: "#FFEDD5",
    },

    {
      id: "prompts-per-active-user",

      title: "Prompts per Active User",

      value: promptsPerActiveUser,

      format: "decimal",

      description:
        "Reported prompts / active users",

      unavailableReason:
        promptsPerActiveUser === null
          ? "Aligned prompt and active-user counts are unavailable."
          : null,

      icon: BarChart3,

      iconColor: "#0284C7",

      iconBackground: "#E0F2FE",
    },
  ];
}

/* =========================================
   Reusable Copilot KPI Card
   ========================================= */


function CopilotMetricCard({
  metric,
  index,
}: {
  readonly metric: CopilotKpiCard;
  readonly index: number;
}) {
  const Icon = metric.icon;

  const [animatedValue, setAnimatedValue] =
    useState<number | null>(metric.value);

  const cardRef = useRef<HTMLElement>(null);

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const detailsId = useId();

  const unavailable = metric.value === null;

  /* =========================================
     KPI Count-up Animation
     ========================================= */

  useEffect(() => {
    const target = metric.value;

    if (
      target === null ||
      !Number.isFinite(target) ||
      target < 0
    ) {
      setAnimatedValue(null);
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    if (reducedMotion.matches) {
      setAnimatedValue(target);
      return;
    }

    let frame = 0;
    let startedAt: number | null = null;

    const duration = 850;

    function animate(timestamp: number) {
      if (startedAt === null) {
        startedAt = timestamp;
      }

      const progress = Math.min(
        (timestamp - startedAt) / duration,
        1,
      );

      const eased =
        1 - Math.pow(1 - progress, 3);

      setAnimatedValue(
        progress === 1
          ? target
          : (target as number) * eased,
      );

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    }

    function stopMotion() {
      if (reducedMotion.matches) {
        cancelAnimationFrame(frame);
        setAnimatedValue(target);
      }
    }

    frame = requestAnimationFrame(animate);

    reducedMotion.addEventListener(
      "change",
      stopMotion,
    );

    return () => {
      cancelAnimationFrame(frame);

      reducedMotion.removeEventListener(
        "change",
        stopMotion,
      );
    };
  }, [metric.value]);

  /* =========================================
     Card Entrance Animation
     ========================================= */

  useEffect(() => {
    const element = cardRef.current;

    if (
      !element ||
      typeof element.animate !== "function" ||
      window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
    ) {
      return;
    }

    const animation = element.animate(
      [
        {
          opacity: 0,
          transform: "translateY(8px)",
        },
        {
          opacity: 1,
          transform: "translateY(0)",
        },
      ],
      {
        duration: 400,
        delay: index * 65,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "backwards",
      },
    );

    return () => animation.cancel();
  }, [index]);

  /* =========================================
     Metric Information
     ========================================= */

  const metricDetails: Record<string, string> = {
    "copilot-licenses":
      "Total enabled paid Copilot license seats in the latest inventory snapshot.",

    "assigned-licenses":
      "Paid Copilot license seats currently assigned in the latest inventory snapshot.",

    "active-copilot-users":
      "Reported active Copilot users during the 90-day reporting period. This population may differ from current license assignments.",

    "copilot-adoption":
      "Percentage of reported Copilot users who were active during the reporting period. This is not calculated using current assigned licenses.",

    "total-prompts":
      "Total reported Copilot prompts during the supported 90-day reporting period.",

    "prompts-per-active-user":
      "Aggregate reported prompts divided by active Copilot users. This is not an individual productivity measure.",
  };

  function openDetails() {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeDetails() {
    dialogRef.current?.close();
  }

  /* =========================================
     Compact KPI Card
     ========================================= */

  return (
    <article
      ref={cardRef}
      className="
        group relative min-w-0
        rounded-lg border border-slate-200
        bg-white shadow-sm
        transition-[transform,box-shadow,border-color]
        duration-300 ease-out
        hover:-translate-y-0.5
        hover:border-[var(--kpi-accent)]
        hover:shadow-[0_4px_20px_var(--kpi-glow)]
        focus-within:border-[var(--kpi-accent)]
        focus-within:shadow-[0_4px_20px_var(--kpi-glow)]
        motion-reduce:transform-none
        motion-reduce:transition-none
      "
      style={{
        "--kpi-accent": metric.iconColor,
        "--kpi-glow": `${metric.iconColor}26`,
      } as CSSProperties}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-controls={detailsId}
        aria-label={
          `${metric.title}: ${formatMetric(
            metric.value,
            metric.format,
          )}. View metric details.`
        }
        onClick={openDetails}
        className="
          flex min-h-[74px] w-full
          cursor-pointer items-center
          gap-3 rounded-lg
          px-3 py-2 text-left
          outline-none
          transition-transform duration-150
          active:scale-[0.98]
          focus-visible:ring-2
          focus-visible:ring-[var(--kpi-accent)]
          focus-visible:ring-offset-2
          motion-reduce:transform-none
          motion-reduce:transition-none
        "
      >
        {/* Left Icon */}

        <span
          className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg
            transition-transform duration-300
            group-hover:scale-110
            motion-reduce:transform-none
            motion-reduce:transition-none
          "
          style={{
            backgroundColor: metric.iconBackground,
            color: metric.iconColor,
          }}
        >
          <Icon
            size={19}
            aria-hidden="true"
          />
        </span>

        {/* Compact KPI Content */}

        <span className="flex min-w-0 flex-1 flex-col">

          <span
            aria-hidden="true"
            className="
              text-xl font-bold leading-6
              tracking-tight tabular-nums
              text-slate-900
            "
          >
            {formatMetric(
              animatedValue,
              metric.format,
            )}
          </span>

          <span className="
            text-xs font-semibold
            leading-4 text-slate-800
          ">
            {metric.title}
          </span>

          <span className="
            text-[10px] leading-[14px]
            text-slate-500
          ">
            {unavailable
              ? "Data unavailable"
              : metric.description}
          </span>

        </span>

        {/* Details Indicator */}

        <span
          aria-hidden="true"
          className="
            shrink-0 text-lg
            opacity-60
            transition-opacity
            group-hover:opacity-100
            group-focus-within:opacity-100
          "
          style={{ color: metric.iconColor }}
        >
          &#8250;
        </span>

      </button>

      {/* Accessible Metric Details Popup */}

      <dialog
        ref={dialogRef}
        id={detailsId}
        aria-labelledby={`${detailsId}-title`}
        aria-describedby={`${detailsId}-description`}
        onClose={() => buttonRef.current?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeDetails();
          }
        }}
        className="
          fixed inset-0 m-auto
          max-h-[85vh]
          w-[calc(100%-2rem)] max-w-md
          overflow-y-auto
          rounded-2xl border border-slate-200
          bg-white p-0 text-slate-900
          shadow-2xl
          backdrop:bg-slate-900/40
          backdrop:backdrop-blur-[2px]
        "
      >
        <div className="p-5">

          <div className="
            flex items-start
            justify-between gap-4
          ">

            <div className="flex items-center gap-3">

              <span
                className="
                  flex h-11 w-11 shrink-0
                  items-center justify-center
                  rounded-xl
                "
                style={{
                  backgroundColor: metric.iconBackground,
                  color: metric.iconColor,
                }}
              >
                <Icon size={23} aria-hidden="true" />
              </span>

              <h2
                id={`${detailsId}-title`}
                className="text-base font-bold"
              >
                {metric.title}
              </h2>

            </div>

            <button
              type="button"
              onClick={closeDetails}
              aria-label="Close metric details"
              className="
                flex h-8 w-8 shrink-0
                cursor-pointer items-center
                justify-center rounded-lg
                text-xl text-slate-500
                hover:bg-slate-100
                focus-visible:ring-2
                focus-visible:ring-blue-500
              "
            >
              &times;
            </button>

          </div>

          <div
            className="mt-5 rounded-xl p-4"
            style={{
              backgroundColor: metric.iconBackground,
            }}
          >
            <p
              className="
                text-3xl font-bold
                tabular-nums text-slate-900
              "
            >
              {formatMetric(
                metric.value,
                metric.format,
              )}
            </p>

            <p className="mt-1 text-xs text-slate-700">
              {metric.description}
            </p>
          </div>

          <div className="mt-5">

            <h3 className="
              text-xs font-semibold
              uppercase tracking-wide
              text-slate-500
            ">
              Metric information
            </h3>

            <p
              id={`${detailsId}-description`}
              className="
                mt-2 text-sm leading-relaxed
                text-slate-700
              "
            >
              {metricDetails[metric.id] ??
                metric.description}
            </p>

          </div>

          {unavailable && metric.unavailableReason && (
            <div className="
              mt-4 rounded-lg border
              border-amber-200 bg-amber-50
              p-3 text-xs leading-relaxed
              text-amber-800
            ">
              {metric.unavailableReason}
            </div>
          )}

          <div className="
            mt-5 flex justify-end
            border-t border-slate-100 pt-4
          ">
            <button
              type="button"
              onClick={closeDetails}
              className="
                cursor-pointer rounded-lg
                bg-slate-900 px-4 py-2
                text-xs font-semibold text-white
                hover:bg-slate-700
                focus-visible:ring-2
                focus-visible:ring-blue-500
                focus-visible:ring-offset-2
              "
            >
              Close
            </button>
          </div>

        </div>
      </dialog>

    </article>
  );
}
/* =========================================
   KPI Loading State
   ========================================= */


function CopilotKpiLoading() {
  return (
    <div
      role="status"
      className="
        grid grid-cols-1 gap-4
        @min-[450px]:grid-cols-2
        @min-[850px]:grid-cols-3
        @min-[1450px]:grid-cols-6
      "
    >
      {Array.from(
        { length: 6 },
        (_, index) => (
          <div
            key={index}
            className="
              flex min-h-[76px]
              animate-pulse items-center
              gap-3 rounded-lg border
              border-slate-200 bg-white
              px-3 py-2 shadow-sm
              motion-reduce:animate-none
            "
          >
            <div className="
              h-9 w-9 shrink-0
              rounded-lg bg-slate-100
            "/>

            <div className="
              min-w-0 flex-1 space-y-1.5
            ">
              <div className="
                h-5 w-16 rounded
                bg-slate-200
              "/>

              <div className="
                h-3 w-28 max-w-full
                rounded bg-slate-200
              "/>

              <div className="
                h-2.5 w-32 max-w-full
                rounded bg-slate-100
              "/>
            </div>

          </div>
        ),
      )}

      <span className="sr-only">
        Loading Copilot usage analytics.
      </span>
    </div>
  );
}


/* =========================================
   Historical Chart Loading State
   ========================================= */

function CopilotTrendLoading() {
  return (
    <section
      role="status"
      className="
        flex h-[300px] min-w-0 flex-col
        rounded-xl border border-slate-200
        bg-white p-4 shadow-sm
      "
    >

      <div className="
        h-4 w-48 animate-pulse
        rounded bg-slate-200
      "/>

      <div className="
        mt-3 h-3 w-64 max-w-full
        animate-pulse rounded bg-slate-100
      "/>

      <div className="
        mt-5 min-h-0 flex-1
        animate-pulse rounded-lg
        bg-slate-100
      "/>

      <span className="sr-only">
        Loading historical Copilot
        active-user observations.
      </span>

    </section>
  );
}

/* =========================================
   Reusable Unavailable Chart State
   ========================================= */

function ChartUnavailable({
  title,
  reason,
}: {
  readonly title: string;

  readonly reason: string;
}) {

  return (
    <div
      role="status"
      className="
        rounded-xl border
        border-slate-200
        bg-white p-5 shadow-sm
      "
    >

      <h3 className="
        text-sm font-semibold
        text-slate-700
      ">
        {title}
      </h3>

      <p className="
        mt-2 text-xs leading-relaxed
        text-slate-500
      ">
        {reason}
      </p>

    </div>
  );
}

/* =========================================
   Microsoft 365 Copilot Paid Analytics
   ========================================= */

export default function CopilotPaid({
  access,
}: CopilotPaidProps) {

  const dashboard =
    useDashboardData({
      ...access,
      canViewDepartmentAdoptionDetail: false,
      allowDepartmentAdoptionPreview: false,
    });

  const data =
    dashboard.status === "success"
      ? dashboard.data
      : null;

  const kpis =
    data !== null
      ? mapCopilotKpis(data)
      : [];

  const reporting =
    data?.reporting ?? null;

  const reportingAvailable =
    reporting !== null &&
    reporting.dataAvailable &&
    reporting.periodCode === "D90" &&
    reporting.periodStart !== null &&
    reporting.periodEnd !== null &&
    reporting.reportRefreshDate !== null;

  /* =======================================
     Shared Historical Reporting State
     ======================================= */

  const trendsStatus =
    dashboard.sections.trends.status;

  const historicalData =
    dashboard.status === "success" &&
    trendsStatus === "success"
      ? data
      : null;

  /* =======================================
     Chart 1 - Historical Active Users
     ======================================= */

  const historicalTrend =
    mapHistoricalTrendChart(
      historicalData,
    );

  const canDisplayHistoricalTrend =
    historicalData !== null &&
    historicalTrend.items.length > 0 &&
    historicalTrend.availableObservations > 0 &&
    historicalTrend.unavailableReason === null;

  /* =======================================
     Chart 2 - Historical Adoption Rate

     Use backend-calculated adoption rates.
     Never calculate historical adoption
     using current license inventory.
     ======================================= */

  const adoptionTrend =
    mapCopilotAdoptionTrend(
      historicalData,
    );

  const canDisplayAdoptionTrend =
    historicalData !== null &&
    adoptionTrend.items.length > 0 &&
    adoptionTrend.unavailableReason === null &&
    adoptionTrend.periodStart !== null &&
    adoptionTrend.periodEnd !== null &&
    adoptionTrend.reportRefreshDate !== null &&
    adoptionTrend.items.some(
      (item) =>
        item.adoptionRate !== null &&
        Number.isFinite(item.adoptionRate) &&
        item.adoptionRate >= 0 &&
        item.adoptionRate <= 100,
    );

  /* =======================================
     Chart 3 - Historical Prompt Volume

     Prompt availability is independent
     of historical active-user availability.

     Preserve genuine zero values.
     Never reconstruct suppressed counts.
     ======================================= */

  const promptVolumeTrend =
    mapPromptVolumeTrend(
      historicalData,
    );

  const canDisplayPromptVolumeTrend =
    historicalData !== null &&
    promptVolumeTrend.items.length > 0 &&
    promptVolumeTrend.unavailableReason === null &&
    promptVolumeTrend.periodStart !== null &&
    promptVolumeTrend.periodEnd !== null &&
    promptVolumeTrend.reportRefreshDate !== null &&
    promptVolumeTrend.items.some(
      (item) =>
        isValidCount(item.prompts),
    );

  /* =======================================
     Chart 4 - Active vs Inactive Users

     Use the validated engagement mapper.

     Engagement comes from the overview
     reporting population, not historical
     observations or current license seats.
     ======================================= */

  const engagementReport =
    mapEngagementChart(data);

  /* =======================================
     Chart 5 - Copilot Usage by Application

     Uses observed application activity
     from the validated D90 overview.

     Application populations may overlap.
     Existing privacy thresholds remain
     enforced by the shared mapper.
     ======================================= */

  const applicationUsage =
    mapApplicationUsageChart(data);

  /* =======================================
     Chart 7 - Copilot Engagement Intensity

     Uses backend-calculated historical
     prompts per active Copilot user.
     ======================================= */

  const engagementIntensityTrend =
    mapEngagementIntensityTrend(
      historicalData,
    );

  /* =======================================
     Chart 6 - Department Copilot Licenses

     Uses released license inventory.
     Does not represent active usage.
     ======================================= */

  const departmentLicenseStatus =
    dashboard.sections.departmentLicenses.status;

  const departmentLicenseDetailStatus =
    dashboard.sections.departmentLicenseDetail.status;

  const protectedDepartmentInventory =
    mapPositiveDepartmentLicenseChart(
      departmentLicenseStatus === "success"
        ? data
        : null,
    );

  const detailedDepartmentInventory =
    mapDepartmentLicenseDetailChart(
      data,
      departmentLicenseDetailStatus === "success"
        ? dashboard.departmentLicenseDetail
        : null,
    );

  const useDetailedDepartmentInventory =
    access?.enabled === true &&
    access?.isAdmin === true &&
    access?.canViewDepartmentLicenseDetail === true &&
    departmentLicenseDetailStatus === "success" &&
    detailedDepartmentInventory.unavailableReason === null;

  const departmentLicenseInventory =
    useDetailedDepartmentInventory
      ? detailedDepartmentInventory
      : protectedDepartmentInventory;

  const paidDepartmentItems =
    departmentLicenseInventory.items.filter(
      (item) =>
        item.paidCopilotAssigned !== null &&
        item.paidCopilotAssigned > 0,
    );

  const departmentLicenseLoading =
    departmentLicenseStatus === "loading" ||
    (
      access?.isAdmin === true &&
      access?.canViewDepartmentLicenseDetail === true &&
      departmentLicenseDetailStatus === "loading"
    );

  const departmentLicenseUnavailableReason =
    departmentLicenseInventory.unavailableReason ??
    (
      paidDepartmentItems.length === 0
        ? "No released positive Copilot department assignments are available."
        : null
    );

  return (
    <section className="
      @container mx-auto w-full min-w-0
      max-w-[1920px] space-y-6 pb-6
    ">

      {/* =================================
          Page Heading
          ================================= */}

      <div className="
        flex flex-wrap items-start
        justify-between gap-4
      ">

        <div className="flex items-start gap-4">

          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-blue-100
            text-blue-700
          ">

            <ChartColumn
              size={23}
              aria-hidden="true"
            />

          </div>

          <div>

            <p className="
              mb-1 text-[10px] font-semibold
              uppercase tracking-wider
              text-slate-600
            ">
              INFOCEPTS AI USAGE ANALYTICS
            </p>

            <h1 className="
              text-xl font-bold tracking-tight
              text-slate-900 sm:text-2xl
            ">
              Microsoft 365 Copilot (Paid)
            </h1>

            <p className="
              mt-2 text-xs leading-relaxed
              text-slate-500 sm:text-sm
            ">
              Monitor paid Copilot adoption,
              license allocation and aggregate
              usage analytics.
            </p>

            {reportingAvailable && (

              <p className="
                mt-2 text-xs font-medium
                text-slate-600
              ">

                Report refreshed:{" "}

                {formatDate(
                  reporting.reportRefreshDate,
                )}

              </p>

            )}

          </div>

        </div>

        {reportingAvailable && (

          <div className="
            flex items-center gap-2
            rounded-lg border border-[#D7E0ED]
            bg-white px-4 py-3 text-xs
            font-medium text-slate-700
            shadow-sm
          ">

            <CalendarDays
              size={16}
              className="shrink-0 text-slate-500"
              aria-hidden="true"
            />

            <div>

              <p className="font-semibold">
                Last 90 Days
              </p>

              <p className="
                mt-1 text-[11px]
                text-slate-500
              ">

                {formatDate(
                  reporting.periodStart,
                )}

                {" — "}

                {formatDate(
                  reporting.periodEnd,
                )}

              </p>

            </div>

          </div>

        )}

      </div>

      {/* =================================
          Disabled State
          ================================= */}

      {dashboard.status === "disabled" && (

        <div className="
          rounded-xl border border-slate-200
          bg-white p-6 shadow-sm
        ">

          <h2 className="
            text-sm font-semibold
            text-slate-900
          ">
            Analytics unavailable
          </h2>

          <p className="
            mt-2 text-xs leading-relaxed
            text-slate-500
          ">
            An authorized analytics session
            is required to access Copilot data.
          </p>

        </div>

      )}

      {/* =================================
          Loading State
          ================================= */}

      {dashboard.status === "loading" && (
        <CopilotKpiLoading />
      )}

      {/* =================================
          Error State
          ================================= */}

      {dashboard.status === "error" && (

        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 p-5 text-red-700
          "
        >

          <AlertCircle
            size={20}
            className="shrink-0"
            aria-hidden="true"
          />

          <div>

            <h2 className="
              text-sm font-semibold
            ">
              Unable to load Copilot analytics
            </h2>

            <p className="mt-1 text-xs">
              Verify your authorized analytics
              session and backend connection.
            </p>

          </div>

        </div>

      )}

      {/* =================================
          Live Analytics Content
          ================================= */}

      {data !== null && (

        <>

          {!data.reporting.dataAvailable && (

            <div
              role="status"
              className="
                flex items-start gap-3
                rounded-xl border
                border-amber-200
                bg-amber-50 p-4
                text-amber-800
              "
            >

              <AlertCircle
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />

              <p className="
                text-xs leading-relaxed
              ">
                A verified Copilot report is
                currently unavailable.
                Unavailable metrics are not
                replaced with estimated values.
              </p>

            </div>

          )}

          {/* =================================
              KPI Cards
              ================================= */}

          <div className="
            grid grid-cols-1 gap-4
            @min-[450px]:grid-cols-2
            @min-[850px]:grid-cols-3
            @min-[1450px]:grid-cols-6
          ">

            {kpis.map((metric, index) => (

              <CopilotMetricCard
                key={metric.id}
                metric={metric}
                index={index}
              />

            ))}

          </div>

          {/* =================================
              Reporting Context
              ================================= */}

          <div className="
            rounded-lg border
            border-blue-100 bg-blue-50
            px-4 py-3
          ">

            <p className="
              text-xs leading-relaxed
              text-blue-800
            ">
              License counts represent the
              latest inventory snapshot.
              Activity and prompt metrics
              represent the Copilot reporting
              period. Adoption is calculated
              using reported users, not current
              assigned license counts.
            </p>

          </div>

          
          {/* =================================
              Live Copilot Usage Analytics
              ================================= */}

          <div className="space-y-4">

            <div>
              <h2 className="
                text-base font-bold
                text-slate-900 sm:text-lg
              ">
                Copilot Usage Analytics
              </h2>

              <p className="
                mt-1 text-xs
                leading-relaxed text-slate-500
              ">
                Historical activity and
                aggregate adoption insights.
              </p>
            </div>

            {/* Shared Historical Request Error */}

            {trendsStatus === "error" && (
              <div
                role="alert"
                className="
                  flex items-start gap-3
                  rounded-xl border
                  border-amber-200
                  bg-amber-50 p-4
                  text-amber-800
                "
              >
                <AlertCircle
                  size={18}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <div>
                  <h3 className="text-sm font-semibold">
                    Historical usage unavailable
                  </h3>

                  <p className="
                    mt-1 text-xs leading-relaxed
                  ">
                    The historical Copilot request
                    could not be completed.
                    Available summary metrics
                    remain visible.
                  </p>
                </div>
              </div>
            )}

            {/* =================================
                Responsive Analytics Grid
                ================================= */}

            <div className="
              grid grid-cols-1
              items-stretch gap-4
              @min-[950px]:grid-cols-2
            ">

              {/* Chart 1 - Active Users Trend */}

              {trendsStatus === "loading" ? (
                <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                  <CopilotTrendLoading />
                </div>
              ) : canDisplayHistoricalTrend ? (
                <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                  <UsageTrendChart
                    mode="historical"
                    data={historicalTrend.items}
                    reportRefreshDate={
                      historicalTrend.reportRefreshDate
                    }
                    periodStart={
                      historicalTrend.periodStart
                    }
                    periodEnd={
                      historicalTrend.periodEnd
                    }
                    unavailableReason={
                      historicalTrend.unavailableReason
                    }
                  />
                </div>
              ) : trendsStatus === "success" ? (
                <ChartUnavailable
                  title="Active users trend unavailable"
                  reason={
                    historicalTrend.unavailableReason ??
                    "No verified historical active-user observations are available."
                  }
                />
              ) : null}

              {/* Chart 2 - Copilot Adoption Trend */}

              {trendsStatus === "loading" ||
              canDisplayAdoptionTrend ? (
                <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                  <CopilotAdoptionTrendChart
                    data={adoptionTrend}
                    isLoading={
                      trendsStatus === "loading"
                    }
                  />
                </div>
              ) : trendsStatus === "success" ? (
                <ChartUnavailable
                  title="Copilot adoption trend unavailable"
                  reason={
                    adoptionTrend.unavailableReason ??
                    "No verified historical adoption percentages are available."
                  }
                />
              ) : null}

              {/* Chart 3 - Prompt Volume Trend */}

              {trendsStatus === "loading" ||
              canDisplayPromptVolumeTrend ? (
                <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                  <CopilotPromptVolumeTrendChart
                    data={promptVolumeTrend}
                    isLoading={
                      trendsStatus === "loading"
                    }
                  />
                </div>
              ) : trendsStatus === "success" ? (
                <ChartUnavailable
                  title="Copilot prompt volume unavailable"
                  reason={
                    promptVolumeTrend.unavailableReason ??
                    "No verified historical prompt observations are available."
                  }
                />
              ) : null}

              {/* Chart 7 - Engagement Intensity */}

              <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                <CopilotEngagementIntensityTrendChart
                  data={engagementIntensityTrend}
                  isLoading={
                    trendsStatus === "loading"
                  }
                />
              </div>

              {/* Chart 4 - User Engagement */}

              <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                <CopilotUserEngagementChart
                  report={engagementReport.report}
                  unavailableReason={
                    engagementReport.unavailableReason
                  }
                  isLoading={false}
                />
              </div>

              {/* Chart 5 - Application Usage */}

              <div className="flex w-full min-w-0 flex-col [&>section]:flex-1">
                <CopilotApplicationUsageChart
                  data={[...applicationUsage.items]}
                  reportRefreshDate={
                    applicationUsage.reportRefreshDate
                  }
                  unavailableReason={
                    applicationUsage.unavailableReason
                  }
                  isIllustrative={false}
                  isLoading={false}
                />
              </div>

              {/* Chart 6 - Department License Allocation */}

              <div className="
                w-full min-w-0
                @min-[950px]:col-span-2
              ">
                <DepartmentLicenseChart
                  inventoryMode={true}
                  productMode="paid_copilot"
                  data={paidDepartmentItems}
                  snapshotDate={
                    departmentLicenseInventory.snapshotDate
                  }
                  detailedInventory={
                    useDetailedDepartmentInventory
                  }
                  isIllustrative={false}
                  isLoading={departmentLicenseLoading}
                  unavailableReason={
                    departmentLicenseUnavailableReason ??
                    undefined
                  }
                />
              </div>

              {/* Chart 8 - Copilot Activity Heatmap */}

              <div className="
                w-full min-w-0
                @min-[950px]:col-span-2
              ">
                <CopilotActivityHeatmap
                  data={promptVolumeTrend}
                  isLoading={
                    trendsStatus === "loading"
                  }
                />
              </div>

            </div>

          </div>



          {/* =================================
              Source Limitations
              ================================= */}

          <details
            className="
              group rounded-xl
              border border-[#D7E0ED]
              bg-white
              shadow-[0_2px_5px_rgba(15,23,42,0.05)]
              transition-[border-color,box-shadow]
              duration-300 ease-out
              hover:border-blue-200
              hover:shadow-[0_4px_20px_rgba(37,99,235,0.08)]
              motion-reduce:transition-none
            "
          >

            {/* Collapsible Information Header */}

            <summary
              className="
                flex min-h-[68px] w-full
                cursor-pointer list-none
                items-center gap-3
                rounded-xl px-4 py-3
                outline-none
                [&::-webkit-details-marker]:hidden
                focus-visible:ring-2
                focus-visible:ring-blue-500
                focus-visible:ring-offset-2
              "
            >

              <span className="
                flex h-10 w-10 shrink-0
                items-center justify-center
                rounded-lg bg-blue-50
                text-blue-600
              ">
                <AlertCircle
                  size={20}
                  aria-hidden="true"
                />
              </span>

              <span className="
                min-w-0 flex-1
              ">

                <span className="
                  block text-sm font-semibold
                  text-slate-900
                ">
                  Data Sources and Limitations
                </span>

                <span className="
                  mt-1 block text-[11px]
                  leading-relaxed text-slate-500
                ">
                  Reporting methodology, data
                  availability and privacy controls
                </span>

              </span>

              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="
                  shrink-0 text-slate-500
                  transition-transform
                  duration-300
                  group-open:rotate-180
                  motion-reduce:transition-none
                "
              >
                <path d="m6 9 6 6 6-6" />
              </svg>

            </summary>

            {/* Expanded Information Content */}

            <div className="
              border-t border-slate-100
              px-4 pb-4 pt-4
            ">

              <div className="
                grid grid-cols-1 gap-3
                @min-[650px]:grid-cols-2
              ">

                {/* Data Sources */}

                <section className="
                  rounded-lg border
                  border-blue-100
                  bg-blue-50/40 p-3
                ">

                  <div className="
                    mb-2 flex items-center gap-2
                  ">

                    <ChartColumn
                      size={16}
                      className="shrink-0 text-blue-600"
                      aria-hidden="true"
                    />

                    <h3 className="
                      text-xs font-semibold
                      text-slate-800
                    ">
                      Data Sources
                    </h3>

                  </div>

                  <ul className="
                    list-disc space-y-1.5 pl-4
                    text-[11px] leading-relaxed
                    text-slate-600
                  ">

                    <li>
                      Microsoft Graph D90 Copilot
                      usage reports.
                    </li>

                    <li>
                      Microsoft Graph historical
                      Copilot trend observations.
                    </li>

                    <li>
                      Microsoft Graph license
                      inventory and directory
                      assignments.
                    </li>

                  </ul>

                </section>

                {/* Reporting Methodology */}

                <section className="
                  rounded-lg border
                  border-teal-100
                  bg-teal-50/40 p-3
                ">

                  <div className="
                    mb-2 flex items-center gap-2
                  ">

                    <BarChart3
                      size={16}
                      className="shrink-0 text-teal-600"
                      aria-hidden="true"
                    />

                    <h3 className="
                      text-xs font-semibold
                      text-slate-800
                    ">
                      Reporting Methodology
                    </h3>

                  </div>

                  <ul className="
                    list-disc space-y-1.5 pl-4
                    text-[11px] leading-relaxed
                    text-slate-600
                  ">

                    <li>
                      D90 usage summaries represent
                      period-level aggregates.
                    </li>

                    <li>
                      Historical trend charts use
                      separately reported
                      date-level observations.
                    </li>

                    <li>
                      License inventory represents
                      a point-in-time snapshot.
                    </li>

                    <li>
                      Copilot adoption is calculated
                      using the reported user
                      population, not current
                      assigned licenses.
                    </li>

                  </ul>

                </section>

                {/* Data Limitations */}

                <section className="
                  rounded-lg border
                  border-amber-100
                  bg-amber-50/40 p-3
                ">

                  <div className="
                    mb-2 flex items-center gap-2
                  ">

                    <AlertCircle
                      size={16}
                      className="shrink-0 text-amber-600"
                      aria-hidden="true"
                    />

                    <h3 className="
                      text-xs font-semibold
                      text-slate-800
                    ">
                      Data Limitations
                    </h3>

                  </div>

                  <ul className="
                    list-disc space-y-1.5 pl-4
                    text-[11px] leading-relaxed
                    text-slate-600
                  ">

                    <li>
                      Unavailable or privacy-suppressed
                      metrics are not treated as zero.
                    </li>

                    <li>
                      Application-level user counts
                      may overlap and should not
                      be added together to calculate
                      unique users.
                    </li>

                    <li>
                      Assigned license seats do not
                      represent active employee usage.
                    </li>

                    <li>
                      Aggregate prompt metrics are
                      not individual productivity
                      measures.
                    </li>

                  </ul>

                </section>

                {/* Privacy and Security */}

                <section className="
                  rounded-lg border
                  border-violet-100
                  bg-violet-50/40 p-3
                ">

                  <div className="
                    mb-2 flex items-center gap-2
                  ">

                    <ShieldCheck
                      size={16}
                      className="shrink-0 text-violet-600"
                      aria-hidden="true"
                    />

                    <h3 className="
                      text-xs font-semibold
                      text-slate-800
                    ">
                      Privacy and Security
                    </h3>

                  </div>

                  <ul className="
                    list-disc space-y-1.5 pl-4
                    text-[11px] leading-relaxed
                    text-slate-600
                  ">

                    <li>
                      Analytics are presented using
                      aggregate reporting data.
                    </li>

                    <li>
                      Detailed inventory is restricted
                      to authorized analytics
                      administrators in production.
                    </li>

                    <li>
                      Small department counts may
                      carry indirect identification
                      risks.
                    </li>

                    <li>
                      Backend authorization and
                      privacy release controls
                      remain authoritative.
                    </li>

                  </ul>

                </section>

              </div>

              {/* Additional Backend Reporting Notes */}

              {data.reporting.sourceLimitations.length > 0 && (
                <details className="
                  mt-3 border-t border-slate-100 pt-3
                ">
                  <summary className="
                    cursor-pointer text-[11px]
                    font-medium text-slate-500
                    hover:text-blue-600
                    focus-visible:outline-2
                    focus-visible:outline-blue-500
                  ">
                    View additional reporting notes
                  </summary>

                  <ul className="
                    mt-3 list-disc space-y-1.5 pl-4
                    text-[11px] leading-relaxed
                    text-slate-600
                  ">
                    {[...new Set(
                      data.reporting.sourceLimitations,
                    )].map((limitation) => (
                      <li key={limitation}>
                        {limitation.trim() ===
                        "D90 reports represent period aggregates, not daily history."
                          ? "D90 usage summary reports represent period aggregates. Historical trend observations are provided separately."
                          : limitation}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

            </div>

          </details>

        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - No mock or fabricated analytics.

   - All six KPI cards remain available.

   - Historical request status is independent
     of the summary KPI request.

   - Historical charts reuse the existing
     historical API response.

   - Historical adoption rates are calculated
     by the backend.

   - Prompt availability is independent of
     historical active-user availability.

   - Missing observations remain unavailable.

   - Engagement uses the validated reporting
     population, not current license counts.

   - Existing privacy thresholds remain intact.

   - No changes to backend privacy controls.

   ========================================= */
