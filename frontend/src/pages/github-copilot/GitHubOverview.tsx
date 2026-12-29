import { useQuery } from "@tanstack/react-query";

import { z } from "zod";

import {
  Bot,
  CalendarDays,
  RefreshCw,
} from "lucide-react";

import GitHubDeveloperActivity from
  "./components/GitHubDeveloperActivity";

import {
  apiClient,
} from "../../services/apiClient";

import {
  GH_ROUTE,
  useGitHubScope,
} from "../admin/AdminIntegration";

import GitHubCopilotFooter from
  "./components/GitHubCopilotFooter";

/* ============================================================
   SECTION 01 - Response Validation
   ============================================================ */

const count = z
  .number()
  .int()
  .nonnegative();

const metric = count.nullable();

const number = z
  .number()
  .finite()
  .nonnegative()
  .nullable();

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/);

const schema = z.discriminatedUnion(
  "data_available",
  [

    /* No synchronized data */

    z.object({

      data_available: z.literal(false),

      platform: z.literal("GitHub Copilot"),

    }),

    /* Valid synchronized dashboard */

    z.object({

      data_available: z.literal(true),

      platform: z.literal("GitHub Copilot"),

      enterprise: z.string(),

      period_code: z.literal("D28"),

      report_start: day,

      report_end: day,

      /* Overview KPIs */

      kpis: z.object({

        assigned_seats: count,

        monthly_active_users: metric,

        daily_active_users: metric,

        usage_to_current_seats_percentage:
          number,

        missing_client_telemetry_users:
          metric,

      }),

      /* Developer engagement */

      engagement: z.object({

        average_daily_active_users:
          number,

        peak_daily_active_users:
          metric,

      }),

      /* Code productivity */

      productivity: z.object({

        code_generation_activity_count:
          metric,

        code_acceptance_activity_count:
          metric,

        lines_added: metric,

        lines_deleted: metric,

        suggested_lines_to_add: metric,

        suggested_lines_to_delete: metric,

      }),

      /* Daily activity trend */

      daily_trend: z.array(

        z.object({

          day,

          observed: z.boolean(),

          daily_active_users: metric,

          monthly_active_users: metric,

        }),

      ).length(28),

      /* Feature adoption */

      feature_adoption: z.array(

        z.object({

          feature: z.string(),

          label: z.string(),

          active_users: metric,

          adoption_percentage: z
            .number()
            .min(0)
            .max(100)
            .nullable(),

        }),

      ).length(6),

      /* Reporting quality and shared footer */

      data_quality: z.object({

        reporting_days: z.literal(28),

        observed_days: count.max(28),

        missing_days: count.max(28),

        complete_reporting_period:
          z.boolean(),

        reporting_coverage_percentage: z
          .number()
          .min(0)
          .max(100),

        latest_observation_date: day,

        last_synchronized_at: z
          .string()
          .datetime({ offset: true }),

        inventory_retrieved_at: z
          .string()
          .datetime({ offset: true }),

      }),

      /* Backend-provided limitations */

      source_limitations: z.array(
        z.string(),
      ),

    }),

  ],
);

/* ============================================================
   SECTION 02 - Formatting Helpers
   ============================================================ */

function fmt(
  value: number | null,
): string {

  return value === null
    ? "—"
    : value.toLocaleString(
        "en-IN",
        {
          maximumFractionDigits: 2,
        },
      );

}

function pct(
  value: number | null,
): string {

  return value === null
    ? "—"
    : `${fmt(value)}%`;

}



function formatDate(
  value: string,
): string {

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  );

}

function formatTimestamp(
  value: string,
): string {

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    },
  );

}

const panel = `
  rounded-xl
  border border-slate-200
  bg-white p-5
  shadow-sm
`;

/* ============================================================
   SECTION 03 - Administrator Access
   ============================================================ */

export default function GitHubOverview() {

  const scope = useGitHubScope();

  if (!scope) {

    return (

      <div
        role="status"
        className={panel}
      >

        <h2 className="font-semibold text-slate-900">
          GitHub Copilot
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Verified administrator access is required.
        </p>

      </div>

    );

  }

  return (

    <Overview
      key={scope}
      scope={scope}
    />

  );

}

/* ============================================================
   SECTION 04 - Dashboard Data Retrieval
   ============================================================ */

function Overview({

  scope,

}: {

  scope: string;

}) {

  const query = useQuery({

    queryKey: [

      "analytics",

      scope,

      "github-copilot",

      "overview",

      "D28",

    ],

    queryFn: async ({ signal }) => {

      const response = await apiClient.get(
        GH_ROUTE,
        { signal },
      );

      return schema.parse(response.data);

    },

    retry: false,

    gcTime: 0,

    staleTime: 30_000,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

  });

  /* ==========================================================
     SECTION 05 - Refresh Button
     ========================================================== */

  const refresh = (

    <button
      type="button"
      disabled={query.isFetching}
      onClick={() => void query.refetch()}
      className="
        inline-flex items-center gap-2
        rounded-lg border border-slate-200
        bg-white px-3 py-2
        text-xs font-medium text-slate-600
        transition-colors
        hover:bg-slate-50
        focus-visible:outline-2
        focus-visible:outline-teal-600
        disabled:cursor-not-allowed
        disabled:opacity-60
      "
    >

      <RefreshCw
        size={14}
        aria-hidden="true"
        className={
          query.isFetching
            ? "animate-spin"
            : ""
        }
      />

      {query.isFetching
        ? "Refreshing..."
        : "Refresh Analytics"}

    </button>

  );

  /* ==========================================================
     SECTION 06 - Loading State
     ========================================================== */

  if (query.isPending) {

    return (

      <div
        role="status"
        className="space-y-5"
      >

        <div
          className="
            h-16 animate-pulse
            rounded-xl bg-slate-200
          "
        />

        <div
          className="
            grid gap-4
            sm:grid-cols-2
            xl:grid-cols-4
          "
        >

          {[1, 2, 3, 4].map((item) => (

            <div
              key={item}
              className="
                h-32 animate-pulse
                rounded-xl bg-slate-200
              "
            />

          ))}

        </div>

        <div
          className="
            grid gap-5
            xl:grid-cols-5
          "
        >

          <div
            className="
              h-80 animate-pulse
              rounded-xl bg-slate-200
              xl:col-span-3
            "
          />

          <div
            className="
              h-80 animate-pulse
              rounded-xl bg-slate-200
              min-w-0
            "
          />

        </div>

        <div
          className="
            h-40 animate-pulse
            rounded-xl bg-slate-200
          "
        />

        <span className="sr-only">
          Loading GitHub Copilot analytics
        </span>

      </div>

    );

  }

  /* ==========================================================
     SECTION 07 - Error State
     ========================================================== */

  if (query.isError) {

    return (

      <div
        role="alert"
        className="
          rounded-xl border border-rose-200
          bg-rose-50 p-8 text-center
        "
      >

        <h2 className="font-semibold text-rose-700">
          Unable to load GitHub Copilot analytics
        </h2>

        <p className="mt-2 text-sm text-rose-600">
          Check your administrator session and
          backend connection.
        </p>

        <div className="mt-5">
          {refresh}
        </div>

      </div>

    );

  }

  /* ==========================================================
     SECTION 08 - Empty State
     ========================================================== */

  const data = query.data;

  if (!data.data_available) {

    return (

      <div className={panel}>

        <h2 className="font-semibold">
          GitHub Copilot data unavailable
        </h2>

        <p className="my-3 text-sm text-slate-500">
          No synchronized GitHub Copilot report
          is available.
        </p>

        {refresh}

      </div>

    );

  }

  /* ==========================================================
     SECTION 09 - Dashboard Metrics
     ========================================================== */

  const kpis = data.kpis;

  const quality = data.data_quality;

  const productivity = data.productivity;

  const cards = [

    {

      label: "Assigned Licenses",

      value: fmt(
        kpis.assigned_seats,
      ),

      description:
        "Current license inventory",

      accent: "border-l-blue-500",

    },

    {

      label: "Monthly Active Users",

      value: fmt(
        kpis.monthly_active_users,
      ),

      description:
        `As of ${formatDate(
          quality.latest_observation_date,
        )}`,

      accent: "border-l-teal-500",

    },

    {

      label: "Daily Active Users",

      value: fmt(
        kpis.daily_active_users,
      ),

      description:
        `As of ${formatDate(
          quality.latest_observation_date,
        )}`,

      accent: "border-l-violet-500",

    },

    {

      label: "Monthly Users / Seats",

      value: pct(
        kpis.usage_to_current_seats_percentage,
      ),

      description:
        "Compared with current seats",

      accent: "border-l-amber-500",

    },

  ];

  const metrics = [

    [

      "Code Generation Activities",

      productivity.code_generation_activity_count,

    ],

    [

      "Code Acceptance Activities",

      productivity.code_acceptance_activity_count,

    ],

    [

      "Lines Added",

      productivity.lines_added,

    ],

    [

      "Lines Deleted",

      productivity.lines_deleted,

    ],

    [

      "Suggested Additions",

      productivity.suggested_lines_to_add,

    ],

    [

      "Suggested Deletions",

      productivity.suggested_lines_to_delete,

    ],

  ] as const;

  /* ==========================================================
     SECTION 10 - Reporting Information
     ========================================================== */

  const reportingLimitations = Array.from(

    new Set([

      "A dash or chart gap indicates unavailable data.",

      "Refreshing retrieves the latest synchronized GitHub Copilot report.",

      "Assigned licenses represent the current license inventory.",

      "Monthly active users and current license assignments may represent different reporting dates.",

      "Developers may use multiple Copilot features during the same reporting period.",

      ...data.source_limitations,

    ]),

  );

  /* ==========================================================
     SECTION 11 - Main Dashboard
     ========================================================== */

  return (

    <section
      className="
        min-w-0 space-y-5
        text-slate-900
      "
    >

      {/* ======================================================
          Dashboard Header
          ====================================================== */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >

        <div className="flex items-center gap-3">

          <span
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-slate-900
              text-white
            "
          >

            <Bot
              size={24}
              aria-hidden="true"
            />

          </span>

          <div>

            <h2
              className="
                text-2xl font-bold
                tracking-tight
              "
            >
              GitHub Copilot
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Enterprise adoption, developer engagement
              and code productivity.
            </p>

          </div>

        </div>

        <div
          className="
            flex flex-wrap items-center
            gap-3 text-xs text-slate-600
          "
        >

          <div
            className="
              flex items-center gap-2
              rounded-lg border border-slate-200
              bg-white px-3 py-2
            "
          >

            <CalendarDays
              size={15}
              aria-hidden="true"
            />

            Latest 28 days

          </div>

          {refresh}

        </div>

      </div>

      {/* ======================================================
          Reporting Metadata
          ====================================================== */}

      <div
        className="
          flex flex-wrap justify-between
          gap-2 text-xs text-slate-500
        "
      >

        <div className="flex flex-wrap items-center gap-3">

          <span className="flex items-center gap-2">

            <span
              className="
                h-2 w-2 rounded-full
                bg-emerald-500
              "
            />

            {data.enterprise}

          </span>

          <span>
            {formatDate(data.report_start)}
            {" – "}
            {formatDate(data.report_end)}
          </span>

        </div>

        <span>

          Last sync:{" "}

          {formatTimestamp(
            quality.last_synchronized_at,
          )}

          {" "}IST

        </span>

      </div>

      {/* ======================================================
          Incomplete Reporting Warning
          ====================================================== */}

      {!quality.complete_reporting_period && (

        <div
          role="status"
          className="
            rounded-xl border border-amber-200
            bg-amber-50 px-4 py-3
            text-xs leading-5 text-amber-800
          "
        >

          Reporting data is available for{" "}
          {quality.observed_days} of{" "}
          {quality.reporting_days} days.

          {" "}

          Missing observations are excluded from
          available activity metrics.

        </div>

      )}

      {/* ======================================================
          SECTION 12 - Overview KPI Cards
          ====================================================== */}

      <div
        className="
          grid gap-4
          sm:grid-cols-2
          xl:grid-cols-4
        "
      >

        {cards.map((card) => (

          <div
            key={card.label}
            className={`
              ${panel}
              border-l-4
              transition-shadow
              duration-200
              hover:shadow-md
              ${card.accent}
            `}
          >

            <p
              className="
                text-xs font-medium
                text-slate-600
              "
            >
              {card.label}
            </p>

            <p
              className="
                my-2 text-3xl
                font-bold tracking-tight
                tabular-nums
              "
            >
              {card.value}
            </p>

            <p className="text-xs text-slate-500">
              {card.description}
            </p>

          </div>

        ))}

      </div>

      {/* ======================================================
          Developer Activity Analysis
          ====================================================== */}

      <GitHubDeveloperActivity
        observations={data.daily_trend}
        reportEnd={data.report_end}
      />

      {/* ======================================================
          Feature Adoption
          ====================================================== */}

      <div className="grid min-w-0 gap-5">

      {/* Feature Adoption */}

        <div
          className={`
            ${panel}
            min-w-0
          `}
        >

          <h3 className="text-base font-semibold">
            Feature Adoption
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Share of monthly active users.
            Categories may overlap.
          </p>

          {data.feature_adoption.map((feature) => (

            <div
              key={feature.feature}
              className="mt-4"
            >

              <div
                className="
                  mb-2 flex items-center
                  justify-between gap-2 text-xs
                "
              >

                <span className="font-medium">
                  {feature.label}
                </span>

                <span className="text-slate-500">

                  {fmt(feature.active_users)} users

                  {" · "}

                  {pct(feature.adoption_percentage)}

                </span>

              </div>

              <div
                className="
                  h-2 overflow-hidden
                  rounded-full bg-slate-100
                "
              >

                {feature.adoption_percentage !== null && (

                  <div
                    className="
                      h-full rounded-full
                      bg-teal-600
                      transition-all duration-500
                    "
                    style={{
                      width:
                        `${feature.adoption_percentage}%`,
                    }}
                  />

                )}

              </div>

            </div>

          ))}

        </div>

      </div>

      {/* ======================================================
          SECTION 14 - Code Productivity
          ====================================================== */}

      <div className={panel}>

        <h3 className="text-base font-semibold">
          Code Productivity
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Aggregated developer activity over the
          reporting period.
        </p>

        <div
          className="
            mt-5 grid grid-cols-2
            gap-4 md:grid-cols-3
            2xl:grid-cols-6
          "
        >

          {metrics.map(([label, value]) => (

            <div
              key={label}
              className="
                rounded-xl border
                border-slate-100
                bg-slate-50 p-4
                transition-colors
                hover:bg-slate-100
              "
            >

              <p className="text-xs text-slate-500">
                {label}
              </p>

              <p
                className="
                  mt-2 text-xl
                  font-semibold tabular-nums
                "
              >
                {fmt(value)}
              </p>

            </div>

          ))}

        </div>

      </div>

      {/* ======================================================
          SECTION 15 - Data Quality and Coverage
          ====================================================== */}

      <div className={panel}>

        <h3 className="text-base font-semibold">
          Data Quality &amp; Coverage
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Reporting completeness, client telemetry
          and latest available observations.
        </p>

        <div
          className="
            mt-5 grid gap-4
            sm:grid-cols-2
            xl:grid-cols-4
          "
        >

          {/* Reporting Coverage */}

          <div
            className="
              rounded-xl border
              border-emerald-100
              bg-emerald-50/60 p-4
            "
          >

            <p className="text-xs font-medium text-emerald-700">
              Reporting Coverage
            </p>

            <p
              className="
                mt-2 text-xl font-semibold
                tabular-nums text-emerald-900
              "
            >

              {pct(
                quality.reporting_coverage_percentage,
              )}

            </p>

            <p className="mt-1 text-[11px] text-emerald-700">

              {quality.observed_days}
              {" of "}
              {quality.reporting_days}
              {" days available"}

            </p>

            <div
              className="
                mt-3 h-1.5 overflow-hidden
                rounded-full bg-emerald-100
              "
            >

              <div
                className="
                  h-full rounded-full
                  bg-emerald-500
                  transition-all duration-500
                "
                style={{
                  width:
                    `${quality.reporting_coverage_percentage}%`,
                }}
              />

            </div>

          </div>

          {/* Missing Reporting Days */}

          <div
            className="
              rounded-xl border
              border-amber-100
              bg-amber-50/60 p-4
            "
          >

            <p className="text-xs font-medium text-amber-700">
              Missing Reporting Days
            </p>

            <p
              className="
                mt-2 text-xl font-semibold
                tabular-nums text-amber-900
              "
            >
              {fmt(quality.missing_days)}
            </p>

            <p className="mt-1 text-[11px] text-amber-700">
              Days without reported observations
            </p>

          </div>

          {/* Missing Client Telemetry */}

          <div
            className="
              rounded-xl border
              border-violet-100
              bg-violet-50/60 p-4
            "
          >

            <p className="text-xs font-medium text-violet-700">
              Missing Client Telemetry
            </p>

            <p
              className="
                mt-2 text-xl font-semibold
                tabular-nums text-violet-900
              "
            >

              {fmt(
                kpis.missing_client_telemetry_users,
              )}

            </p>

            <p className="mt-1 text-[11px] text-violet-700">
              Users with missing client telemetry
            </p>

          </div>

          {/* Latest Observation */}

          <div
            className="
              rounded-xl border
              border-blue-100
              bg-blue-50/60 p-4
            "
          >

            <p className="text-xs font-medium text-blue-700">
              Latest Observation
            </p>

            <p
              className="
                mt-2 text-lg font-semibold
                text-blue-900
              "
            >

              {formatDate(
                quality.latest_observation_date,
              )}

            </p>

            <p className="mt-1 text-[11px] text-blue-700">
              Latest available GitHub activity
            </p>

          </div>

        </div>

      </div>

      {/* ======================================================
          SECTION 16 - Shared GitHub Copilot Footer
          ====================================================== */}

      <GitHubCopilotFooter

        quality={quality}

        reportStart={data.report_start}

        reportEnd={data.report_end}

        source="GitHub Copilot Enterprise Metrics"

        description={
          "Enterprise-wide GitHub Copilot adoption, " +
          "developer engagement, license inventory, " +
          "feature usage and code productivity."
        }

        limitations={reportingLimitations}

      />

    </section>

  );

}