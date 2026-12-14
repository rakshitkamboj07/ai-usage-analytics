
import { ArrowRight } from "lucide-react";

import ExecutiveProductLogo from "./ExecutiveProductLogo";

import { Link } from "react-router-dom";

import { APP_ROUTES } from "../../../config/navigation";

import type {
  ExecutiveSummaryController,
} from "../useExecutiveSummary";

import {
  formatExecutiveValue,
  isValidExecutiveCount,
  isValidExecutivePercentage,
} from "../executive.mapper";

import type {
  ExecutiveProduct,
  ExecutiveMetricUnit,
} from "../executive.types";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface ExecutivePortfolioOverviewProps {
  readonly executive: ExecutiveSummaryController;
}

interface PortfolioMetric {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly warning?: boolean;
}

interface PortfolioProduct {
  readonly id: ExecutiveProduct;
  readonly title: string;
  readonly description: string;

  readonly metrics: readonly PortfolioMetric[];
  readonly coverage: string;
  readonly route: string;
  readonly action: string;
}

/* =========================================
   SECTION 02 - Visual Configuration
   ========================================= */

const PRODUCT_STYLES = {
  paid_copilot: {
    icon: "bg-blue-50 text-blue-600",
    action: "bg-blue-50 text-blue-700 hover:bg-blue-100",
    border: "hover:border-blue-200",
  },

  teams_premium: {
    icon: "bg-violet-50 text-violet-600",
    action: "bg-violet-50 text-violet-700 hover:bg-violet-100",
    border: "hover:border-violet-200",
  },
} as const;

/* =========================================
   SECTION 03 - Formatting Helpers
   ========================================= */

function formatMetric(
  value: number | null,
  unit: ExecutiveMetricUnit = "count",
): string {

  if (value === null) {
    return "Unavailable";
  }

  return formatExecutiveValue(value, unit);
}

/* =========================================
   SECTION 04 - Dynamic Portfolio Mapping
   ========================================= */

function buildPortfolio(
  executive: ExecutiveSummaryController,
): readonly PortfolioProduct[] {

  /* Copilot released adoption metrics */

  const adoption =
    executive.copilot.insights.find(
      (item) =>
        item.id === "adoption-opportunity" &&
        item.status !== "unavailable",
    );

  function getAdoptionMetric(
    id: string,
  ): number | null {

    return adoption?.detail.metrics.find(
      (item) => item.id === id,
    )?.value ?? null;
  }

  const reportedValue =
    getAdoptionMetric(
      "copilot-reported-users",
    );

  const inactiveValue =
    getAdoptionMetric(
      "copilot-inactive-users",
    );

  const adoptionValue =
    getAdoptionMetric(
      "copilot-reported-adoption",
    );

  const reportedUsers =
    isValidExecutiveCount(reportedValue)
      ? reportedValue
      : null;

  const inactiveUsers =
    isValidExecutiveCount(inactiveValue)
      ? inactiveValue
      : null;

  const adoptionRate =
    isValidExecutivePercentage(adoptionValue)
      ? adoptionValue
      : null;

  /* Teams Premium validated inventory */

  const products = executive.products;

  const validInventory =
    products.unavailableReason === null &&
    products.snapshotDate !== null &&
    products.items.length > 0;

  const productCount =
    validInventory
      ? products.items.length
      : null;

  const assigned =
    validInventory &&
    isValidExecutiveCount(
      products.totalConsumedSeats,
    )
      ? products.totalConsumedSeats
      : null;

  const enabled =
    validInventory &&
    isValidExecutiveCount(
      products.totalEnabledSeats,
    )
      ? products.totalEnabledSeats
      : null;

  const affectedProducts =
    validInventory
      ? products.items.filter(
          (item) =>
            item.overallocatedSeats > 0,
        ).length
      : null;

  return [
    {
      id: "paid_copilot",

      title: "Microsoft 365 Copilot",

      description:
        "Adoption & engagement intelligence",



      metrics: [
        {
          id: "reported-population",

          label: "Reported Population",

          value:
            reportedUsers === null
              ? "Unavailable"
              : `${formatMetric(reportedUsers)} users`,
        },

        {
          id: "adoption-opportunity",

          label: "Adoption Opportunity",

          value:
            inactiveUsers === null
              ? "Unavailable"
              : `${formatMetric(inactiveUsers)} reported inactive`,
        },

        {
          id: "reported-adoption",

          label: "Reported Adoption",

          value: formatMetric(
            adoptionRate,
            "percent",
          ),
        },
      ],

      coverage:
        "Adoption, engagement, application activity and Chat behaviour.",

      route: APP_ROUTES.COPILOT_PAID,

      action: "View Copilot Analytics",
    },

    {
      id: "teams_premium",

      title: "Microsoft Teams Premium",

      description:
        "License & capacity intelligence",



      metrics: [
        {
          id: "license-products",

          label: "License Products",

          value:
            productCount === null
              ? "Unavailable"
              : `${formatMetric(productCount)} ${
                  productCount === 1
                    ? "product"
                    : "products"
                }`,
        },

        {
          id: "assigned-enabled",

          label: "Assigned / Enabled",

          value:
            assigned !== null &&
            enabled !== null
              ? `${formatMetric(assigned)} / ${formatMetric(enabled)}`
              : "Unavailable",
        },

        {
          id: "capacity-exceptions",

          label: "Capacity Exceptions",

          value:
            affectedProducts === null
              ? "Unavailable"
              : `${formatMetric(affectedProducts)} ${
                  affectedProducts === 1
                    ? "product"
                    : "products"
                }`,

          warning:
            affectedProducts !== null &&
            affectedProducts > 0,
        },
      ],

      coverage:
        "License capacity, historical movement and departmental distribution.",

      route: APP_ROUTES.TEAMS_PREMIUM,

      action: "View Teams Premium Analytics",
    },
  ];
}

/* =========================================
   SECTION 05 - Individual Portfolio Card
   ========================================= */

function PortfolioCard({
  product,
  isLoading,
}: {
  readonly product: PortfolioProduct;
  readonly isLoading: boolean;
}) {



  const styles =
    PRODUCT_STYLES[product.id];

  return (
    <article
      aria-busy={isLoading}
      className={`
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-5
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-200 hover:shadow-md
        motion-reduce:transition-none
        ${styles.border}
      `}
    >

      {/* Product Heading */}

      <header className="
        flex items-center gap-3
      ">

        <div className={`
          flex h-11 w-11 shrink-0
          items-center justify-center
          rounded-lg ${styles.icon}
        `}>

          <ExecutiveProductLogo
            product={product.id}
            size={36}
          />

        </div>

        <div className="min-w-0">

          <h3 className="
            text-[15px] font-semibold
            text-slate-900
          ">
            {product.title}
          </h3>

          <p className="
            mt-1 text-[11px]
            leading-relaxed text-slate-500
          ">
            {product.description}
          </p>

        </div>

      </header>

      {/* Dynamic Product Metrics */}

      <div className="
        mt-4 divide-y divide-slate-100
        border-y border-slate-100
      ">

        {product.metrics.map((metric) => (

          <div
            key={metric.id}
            className="
              flex min-w-0 flex-wrap
              items-center justify-between
              gap-x-3 gap-y-1 py-3
            "
          >

            <span className="
              text-xs text-slate-600
            ">
              {metric.label}
            </span>

            {isLoading ? (

              <span
                role="status"
                className="
                  h-4 w-20 animate-pulse
                  rounded bg-slate-100
                  motion-reduce:animate-none
                "
              >
                <span className="sr-only">
                  Loading {metric.label}
                </span>
              </span>

            ) : (

              <span className={`
                text-right text-xs
                font-semibold tabular-nums
                ${
                  metric.warning
                    ? "text-amber-700"
                    : metric.value === "Unavailable"
                      ? "text-slate-500"
                      : "text-slate-900"
                }
              `}>

                {metric.value}

              </span>

            )}

          </div>

        ))}

      </div>

      {/* Analytical Coverage */}

      <div className="mt-4">

        <h4 className="
          text-xs font-semibold
          text-slate-700
        ">
          Analytical Coverage
        </h4>

        <p className="
          mt-1.5 text-xs leading-relaxed
          text-slate-500
        ">
          {product.coverage}
        </p>

      </div>

      {/* Product Dashboard Navigation */}

      <div className="mt-auto pt-5">

        <Link
          to={product.route}
          className={`
            flex min-h-[42px] w-full
            items-center justify-between
            gap-3 rounded-lg px-3 py-2.5
            text-xs font-semibold
            transition-colors
            focus-visible:outline-2
            focus-visible:outline-offset-2
            focus-visible:outline-blue-600
            motion-reduce:transition-none
            ${styles.action}
          `}
        >

          <span>{product.action}</span>

          <ArrowRight
            size={16}
            className="shrink-0"
            aria-hidden="true"
          />

        </Link>

      </div>

    </article>
  );
}

/* =========================================
   SECTION 06 - AI Portfolio Overview
   ========================================= */

export default function ExecutivePortfolioOverview({
  executive,
}: ExecutivePortfolioOverviewProps) {

  if (!executive.accessEnabled) {
    return null;
  }

  const portfolio =
    buildPortfolio(executive);

  return (
    <section
      aria-label="AI Portfolio Overview"
      className="
        @container w-full min-w-0
        space-y-4
      "
    >

      <header>

        <h2 className="
          text-lg font-bold
          tracking-tight text-slate-900
        ">
          AI Portfolio Overview
        </h2>

        <p className="
          mt-1 text-xs leading-relaxed
          text-slate-500
        ">
          Product-level performance
          and analytical coverage.
        </p>

      </header>

      <div className="
        grid grid-cols-1 items-stretch
        gap-4
        @min-[700px]:grid-cols-2
      ">

        {portfolio.map((product) => (

          <PortfolioCard
            key={product.id}
            product={product}
            isLoading={
              executive.dashboardStatus ===
              "loading"
            }
          />

        ))}

      </div>

      <p className="
        text-[11px] leading-relaxed
        text-slate-500
      ">
        Product analytics use separate reporting
        methodologies. License assignments
        do not represent active employee usage.
        Analytical coverage describes supported
        reporting areas, not guaranteed data availability.
      </p>

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Existing executive controller reused.
   - No additional API requests.
   - No hardcoded organizational metrics.
   - Adoption metrics use released values.
   - Suppressed counts are not reconstructed.
   - Product-specific capacity exceptions.
   - Existing application routes reused.
   - Backend authorization remains authoritative.

   ========================================= */
