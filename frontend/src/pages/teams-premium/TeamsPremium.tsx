
import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import type { CSSProperties } from "react";

import {
  Users,
  CalendarDays,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  CheckCircle,
  TrendingUp,
  Layers,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  useDashboardData,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAccessOptions,
} from "../../features/dashboard/useDashboardData";

import type {
  DashboardAnalyticsViewModel,
} from "../../features/dashboard/dashboard.mapper";

import { useLicenseHistory } from "../../hooks/useAnalytics";

import TeamsPremiumDataLimitations from
  "../../components/charts/TeamsPremiumDataLimitations";

import TeamsPremiumBusinessInsights from
  "../../components/charts/TeamsPremiumBusinessInsights";

import TeamsPremiumHistoricalAllocationChart from
  "../../components/charts/TeamsPremiumHistoricalAllocationChart";

import DepartmentAssignmentRateChart from
  "../../components/charts/DepartmentAssignmentRateChart";

import {
  mapDepartmentAssignmentRate,
} from "../../features/dashboard/dashboard.charts.mapper";

import DepartmentLicenseChart from
  "../../components/charts/DepartmentLicenseChart";

import {
  mapPositiveDepartmentLicenseChart,
} from "../../features/dashboard/dashboard.charts.mapper";

import TeamsPremiumLicenseAllocationChart from
  "../../components/charts/TeamsPremiumLicenseAllocationChart";

import TeamsPremiumProductComparisonChart from
  "../../components/charts/TeamsPremiumProductComparisonChart";

import {
  mapTeamsPremiumProducts,
} from "../../features/dashboard/dashboard.teams-premium.mapper";

import TeamsPremiumProductAllocationRateChart from
  "../../components/charts/TeamsPremiumProductAllocationRateChart";

import TeamsPremiumLicenseAvailabilityChart from
  "../../components/charts/TeamsPremiumLicenseAvailabilityChart";

/* =========================================
   SECTION 01 - Page Properties
   ========================================= */

interface TeamsPremiumProps {
  readonly access?: DashboardAccessOptions;
}

/* =========================================
   SECTION 02 - KPI Configuration
   ========================================= */

interface TeamsPremiumKpiCard {
  readonly id: string;
  readonly title: string;
  readonly value: number | null;
  readonly format: "number" | "percentage";
  readonly description: string;
  readonly details: string;
  readonly unavailableReason: string | null;
  readonly icon: LucideIcon;
  readonly iconColor: string;
  readonly iconBackground: string;
}

/* =========================================
   SECTION 03 - Numeric Formatting
   ========================================= */

function formatMetric(
  value: number | null,
  format: TeamsPremiumKpiCard["format"],
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â";
  }

  if (format === "percentage") {
    return `${value.toLocaleString("en-US", {
      maximumFractionDigits: 2,
    })}%`;
  }

  return value.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
}

/* =========================================
   SECTION 04 - Date Formatting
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
   SECTION 05 - Teams Premium KPI Mapper

   Use validated backend inventory.

   License allocation is not active usage.
   ========================================= */

function mapTeamsPremiumKpis(
  data: DashboardAnalyticsViewModel,
): readonly TeamsPremiumKpiCard[] {

  const inventory =
    data.teamsPremiumInventory;

  const products =
    data.licenseInventory.filter(
      (license) =>
        license.product_category === "teams_premium",
    );

  const productCount =
    inventory !== null &&
    products.length > 0 &&
    products.every(
      (product) =>
        product.snapshot_date ===
        inventory.snapshotDate,
    )
      ? products.length
      : null;

  const allocationRate =
    inventory !== null &&
    inventory.enabledSeats > 0
      ? (
          inventory.consumedSeats /
          inventory.enabledSeats
        ) * 100
      : null;

  const inventoryDescription =
    inventory !== null
      ? `Inventory as of ${formatDate(
          inventory.snapshotDate,
        )}`
      : "License inventory unavailable";

  const unavailableReason =
    inventory === null
      ? "Verified Teams Premium license inventory is unavailable."
      : null;

  return [
    {
      id: "total-licenses",
      title: "Total Licenses",
      value: inventory?.enabledSeats ?? null,
      format: "number",
      description: inventoryDescription,
      details:
        "Total enabled license seats across the Teams Premium products in the latest verified inventory snapshot.",
      unavailableReason,
      icon: ShieldCheck,
      iconColor: "#2563EB",
      iconBackground: "#DBEAFE",
    },

    {
      id: "assigned-licenses",
      title: "Assigned Licenses",
      value: inventory?.consumedSeats ?? null,
      format: "number",
      description: "Current license assignments",
      details:
        "Total consumed license seats across Teams Premium products. This represents license assignments, not unique employees or active users.",
      unavailableReason,
      icon: Users,
      iconColor: "#7C3AED",
      iconBackground: "#EDE9FE",
    },

    {
      id: "available-licenses",
      title: "Available Licenses",
      value: inventory?.availableSeats ?? null,
      format: "number",
      description: "Available product capacity",
      details:
        "Sum of available seats calculated separately for each product. Available capacity is not automatically transferable between different license products.",
      unavailableReason,
      icon: CheckCircle,
      iconColor: "#059669",
      iconBackground: "#D1FAE5",
    },

    {
      id: "allocation-rate",
      title: "Allocation Rate",
      value: allocationRate,
      format: "percentage",
      description: "Assigned / enabled seats",
      details:
        "Total assigned license seats divided by total enabled license seats, multiplied by 100. This measures license allocation rather than Teams Premium adoption or activity.",
      unavailableReason:
        allocationRate === null
          ? "A valid enabled license population is unavailable."
          : null,
      icon: TrendingUp,
      iconColor: "#0D9488",
      iconBackground: "#CCFBF1",
    },

    {
      id: "overallocated-seats",
      title: "Overallocated Seats",
      value: inventory?.overallocatedSeats ?? null,
      format: "number",
      description: "Above enabled capacity",
      details:
        "Sum of assigned seats exceeding enabled capacity, calculated separately for each license product. Spare capacity in another product does not cancel this overallocation.",
      unavailableReason,
      icon: AlertTriangle,
      iconColor: "#EA580C",
      iconBackground: "#FFEDD5",
    },

    {
      id: "license-products",
      title: "License Products",
      value: productCount,
      format: "number",
      description: "Teams Premium products",
      details:
        "Number of Teams Premium license products represented in the latest validated inventory snapshot.",
      unavailableReason:
        productCount === null
          ? "A consistent Teams Premium product inventory is unavailable."
          : null,
      icon: Layers,
      iconColor: "#0284C7",
      iconBackground: "#E0F2FE",
    },
  ];
}

/* =========================================
   SECTION 06 - Animated KPI Card
   ========================================= */

function TeamsPremiumMetricCard({
  metric,
  index,
}: {
  readonly metric: TeamsPremiumKpiCard;
  readonly index: number;
}) {

  const Icon = metric.icon;

  const [animatedValue, setAnimatedValue] =
    useState<number | null>(metric.value);

  const cardRef =
    useRef<HTMLElement>(null);

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const detailsId = useId();

  const unavailable =
    metric.value === null;

  /* Count-up Animation */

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

  /* Card Entrance Animation */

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

  function openDetails() {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeDetails() {
    dialogRef.current?.close();
  }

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
          <Icon size={19} aria-hidden="true" />
        </span>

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

      {/* Metric Details Dialog */}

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

            <p className="
              text-3xl font-bold
              tabular-nums text-slate-900
            ">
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
              {metric.details}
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
   SECTION 07 - KPI Loading State
   ========================================= */

function TeamsPremiumKpiLoading() {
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
        Loading Teams Premium license analytics.
      </span>

    </div>
  );
}

/* =========================================
   SECTION 08 - Main Teams Premium Page
   ========================================= */

export default function TeamsPremium({
  access,
}: TeamsPremiumProps) {

  const licenseHistory = useLicenseHistory({
    enabled: access?.enabled ?? false,
    cacheScope: access?.cacheScope,
  });

  const dashboard =
    useDashboardData({
      ...(access ?? {}),
      canViewCosts: false,
      canViewDepartmentAdoptionDetail: false,
      allowDepartmentAdoptionPreview: false,
      canViewDepartmentLicenseDetail: false,
    });

  const data =
    dashboard.status === "success"
      ? dashboard.data
      : null;

  const departmentLicenseInventory =
    data !== null
      ? mapPositiveDepartmentLicenseChart(data)
      : null;

  const teamsDepartmentItems =
    departmentLicenseInventory?.items.filter(
      (item) =>
        item.teamsPremiumAssigned !== null &&
        item.teamsPremiumAssigned > 0,
    ) ?? [];

  const departmentLicenseUnavailableReason =
    departmentLicenseInventory?.unavailableReason ??
    (
      teamsDepartmentItems.length === 0
        ? "No released positive Teams Premium department assignments are available."
        : null
    );

  const departmentAssignmentRate =
    mapDepartmentAssignmentRate(data);

  const teamsPremiumToolIds = new Set(
    (data?.licenseInventory ?? [])
      .filter(
        (item) =>
          item.product_category === "teams_premium" &&
          item.snapshot_date ===
            departmentAssignmentRate.snapshotDate,
      )
      .map((item) => item.tool_id),
  );

  const teamsAssignmentItems =
    departmentAssignmentRate.unavailableReason === null
      ? departmentAssignmentRate.items.filter(
          (item) =>
            teamsPremiumToolIds.has(item.toolId) &&
            item.assignmentPercent > 0,
        )
      : [];

  const teamsAssignmentReport = {
    items: teamsAssignmentItems,

    snapshotDate:
      departmentAssignmentRate.snapshotDate,

    unavailableReason:
      departmentAssignmentRate.unavailableReason ??
      (
        teamsAssignmentItems.length === 0
          ? "No released positive Teams Premium department assignment rates are available."
          : null
      ),
  };

  const inventory =
    data?.teamsPremiumInventory ?? null;

  const snapshotDate =
    inventory?.snapshotDate ?? null;

  const kpis =
    data !== null
      ? mapTeamsPremiumKpis(data)
      : [];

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
            rounded-xl bg-violet-100
            text-violet-700
          ">
            <Users size={23} aria-hidden="true" />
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
              Microsoft Teams Premium
            </h1>

            <p className="
              mt-2 text-xs leading-relaxed
              text-slate-500 sm:text-sm
            ">
              Monitor Teams Premium license allocation,
              available capacity and departmental
              license distribution.
            </p>

            {snapshotDate !== null && (
              <p className="
                mt-2 text-xs font-medium
                text-slate-600
              ">
                Inventory updated:{" "}
                {formatDate(snapshotDate)}
              </p>
            )}

          </div>

        </div>

        {snapshotDate !== null && (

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
                Latest Inventory
              </p>

              <p className="
                mt-1 text-[11px]
                text-slate-500
              ">
                {formatDate(snapshotDate)}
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
            An authorized analytics session is
            required to access Teams Premium data.
          </p>

        </div>

      )}

      {/* =================================
          Loading State
          ================================= */}

      {dashboard.status === "loading" && (
        <TeamsPremiumKpiLoading />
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

            <h2 className="text-sm font-semibold">
              Unable to load Teams Premium analytics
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

          {inventory === null && (

            <div
              role="status"
              className="
                flex items-start gap-3
                rounded-xl border border-amber-200
                bg-amber-50 p-4 text-amber-800
              "
            >

              <AlertCircle
                size={18}
                className="shrink-0"
                aria-hidden="true"
              />

              <p className="text-xs leading-relaxed">
                A verified Teams Premium license
                inventory is currently unavailable.
                Missing metrics are not replaced
                with estimated values.
              </p>

            </div>

          )}

          {/* Six KPI Cards */}

          <div className="
            grid grid-cols-1 gap-4
            @min-[450px]:grid-cols-2
            @min-[850px]:grid-cols-3
            @min-[1450px]:grid-cols-6
          ">

            {kpis.map((metric, index) => (

              <TeamsPremiumMetricCard
                key={metric.id}
                metric={metric}
                index={index}
              />

            ))}

          </div>

          {/* Reporting Context */}

          <div className="
            rounded-lg border
            border-blue-100 bg-blue-50
            px-4 py-3
          ">

            <p className="
              text-xs leading-relaxed
              text-blue-800
            ">
              License counts represent the latest
              verified inventory snapshot.
              Allocation measures assigned versus
              enabled license seats, not active
              employee usage. Available and
              overallocated seats are calculated
              separately for each license product.
            </p>

          </div>

          {/* =================================
              Teams Premium Analytics
              ================================= */}

          <div className="space-y-4">

            <div>

              <h2 className="
                text-base font-bold
                text-slate-900 sm:text-lg
              ">
                Teams Premium License Analytics
              </h2>

              <p className="
                mt-1 text-xs
                leading-relaxed text-slate-500
              ">
                License allocation, capacity,
                historical inventory and
                departmental distribution.
              </p>

            </div>

            {/* Responsive Analytics Grid */}

            <div className="
              grid grid-cols-1
              items-stretch gap-4
              @min-[950px]:grid-cols-2
            ">

              {/* Chart 1 - License Allocation */}

              <div className="
                flex w-full min-w-0 flex-col
                [&>section]:flex-1
              ">
                <TeamsPremiumLicenseAllocationChart
                  data={inventory}
                  isLoading={false}
                />
              </div>

              {/* Chart 2 - Product Comparison */}

              <div className="
                flex w-full min-w-0 flex-col
                [&>section]:flex-1
              ">
                <TeamsPremiumProductComparisonChart
                  report={mapTeamsPremiumProducts(data)}
                  isLoading={false}
                />
              </div>

              {/* Chart 3 - Product Allocation Rate */}

              <div className="
                flex w-full min-w-0 flex-col
                [&>section]:flex-1
              ">
                <TeamsPremiumProductAllocationRateChart
                  report={mapTeamsPremiumProducts(data)}
                  isLoading={false}
                />
              </div>

              {/* Chart 4 - License Availability */}

              <div className="
                flex w-full min-w-0 flex-col
                [&>section]:flex-1
              ">
                <TeamsPremiumLicenseAvailabilityChart
                  report={mapTeamsPremiumProducts(data)}
                  isLoading={false}
                />
              </div>

              {/* Chart 5 - Historical Allocation and Capacity */}

              <div className="
                col-span-full w-full min-w-0
              ">
                <TeamsPremiumHistoricalAllocationChart
                  report={
                    licenseHistory.isSuccess
                      ? licenseHistory.data.data
                      : null
                  }
                  isLoading={licenseHistory.isLoading}
                  unavailableReason={
                    licenseHistory.isError
                      ? "Historical license inventory could not be retrieved."
                      : null
                  }
                />
              </div>

              

              {/* Dynamic Business Insights */}

              <div className="
                col-span-full w-full min-w-0
              ">
                <TeamsPremiumBusinessInsights
                  products={mapTeamsPremiumProducts(data)}
                  history={
                    licenseHistory.isSuccess
                      ? licenseHistory.data.data
                      : null
                  }
                  isLoading={licenseHistory.isLoading}
                />
              </div>

              {/* Chart 6 - Department Allocation */}

              <div className="
                col-span-full w-full min-w-0
              ">
                <DepartmentLicenseChart
                  inventoryMode={true}
                  productMode="teams_premium"
                  data={teamsDepartmentItems}
                  snapshotDate={
                    departmentLicenseInventory?.snapshotDate ?? null
                  }
                  detailedInventory={false}
                  isIllustrative={false}
                  isLoading={false}
                  unavailableReason={
                    departmentLicenseUnavailableReason ??
                    undefined
                  }
                />
              </div>

              {/* Chart 7 - Department Assignment Rate */}

              <div className="
                col-span-full w-full min-w-0
              ">
                <DepartmentAssignmentRateChart
                  variant="teams_premium"
                  report={teamsAssignmentReport}
                  isLoading={false}
                />
              </div>

            </div>

          </div>
          {/* Data Sources and Limitations */}

          <TeamsPremiumDataLimitations />


        </>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - No mock or fabricated analytics.

   - All KPI values use validated inventory.

   - Missing inventory remains unavailable.

   - Available capacity is product-specific.

   - Allocation does not represent adoption.

   - Inventory is a point-in-time snapshot.

   - No individual employee analytics.

   - No changes to backend privacy controls.

   ========================================= */
