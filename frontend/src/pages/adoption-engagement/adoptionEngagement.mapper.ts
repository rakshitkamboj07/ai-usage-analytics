/* =========================================
   AI Usage Pulse
   Adoption & Engagement - Data Mapper
   ========================================= */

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
} from "../../features/dashboard/dashboard.charts.mapper";

import type {
  AdoptionEngagementSummary,
  AdoptionEngagementInsight,
  AdoptionReportingPeriod,
} from "./adoptionEngagement.types";

/* =========================================
   SECTION 01 - Aggregate API Input

   Only organization-level analytics
   released by the backend are accepted.
   ========================================= */

export interface AdoptionOverviewInput {
  readonly reported_users?: number | null;

  readonly active_users?: number | null;

  readonly total_prompts?: number | null;

  readonly total_active_days?: number | null;

  readonly period_start?: string | null;

  readonly period_end?: string | null;

  readonly report_refresh_date?: string | null;

  readonly data_available?: boolean;

  readonly source_limitations?: readonly string[];
}

/* =========================================
   SECTION 02 - Formatting
   ========================================= */

const numberFormatter = new Intl.NumberFormat(
  "en-US",
);

const decimalFormatter = new Intl.NumberFormat(
  "en-US",
  {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  },
);

/* =========================================
   SECTION 03 - Count Validation
   ========================================= */

function validCount(
  value: unknown,
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}

/* =========================================
   SECTION 04 - Safe Division
   ========================================= */

function safeDivide(
  numerator: number | null,
  denominator: number | null,
): number | null {
  if (
    numerator === null ||
    denominator === null ||
    denominator <= 0
  ) {
    return null;
  }

  const result = numerator / denominator;

  return Number.isFinite(result)
    ? result
    : null;
}

/* =========================================
   SECTION 05 - Reporting Period
   ========================================= */

export function mapAdoptionReportingPeriod(
  overview: AdoptionOverviewInput | null,
): AdoptionReportingPeriod {
  if (
    overview === null ||
    overview.data_available !== true
  ) {
    return {
      periodCode: null,
      periodStart: null,
      periodEnd: null,
      reportRefreshDate: null,
    };
  }

  return {
    periodCode: "D90",

    periodStart:
      overview.period_start ?? null,

    periodEnd:
      overview.period_end ?? null,

    reportRefreshDate:
      overview.report_refresh_date ?? null,
  };
}

/* =========================================
   SECTION 06 - Unavailable KPI State
   ========================================= */

function unavailableSummary():
  AdoptionEngagementSummary {
  return {
    reportedUsers: null,

    activeUsers: null,

    inactiveUsers: null,

    adoptionRate: null,

    totalPrompts: null,

    promptsPerActiveUser: null,

    totalActiveDays: null,

    averageActiveDaysPerUser: null,

    dataAvailable: false,
  };
}

/* =========================================
   SECTION 07 - Organization KPI Mapping

   Never reconstruct suppressed counts.

   Aggregate ratios are calculated only
   from released organization-level totals.
   ========================================= */

export function mapAdoptionEngagementSummary(
  overview: AdoptionOverviewInput | null,
): AdoptionEngagementSummary {
  if (
    overview === null ||
    overview.data_available !== true
  ) {
    return unavailableSummary();
  }

  const reportedUsers = validCount(
    overview.reported_users,
  );

  const rawActiveUsers = validCount(
    overview.active_users,
  );

  const activeUsers =
    reportedUsers !== null &&
    rawActiveUsers !== null &&
    rawActiveUsers > reportedUsers
      ? null
      : rawActiveUsers;

  const totalPrompts = validCount(
    overview.total_prompts,
  );

  const totalActiveDays = validCount(
    overview.total_active_days,
  );

  const adoptionRatio = safeDivide(
    activeUsers,
    reportedUsers,
  );

  const adoptionRate =
    adoptionRatio !== null &&
    adoptionRatio <= 1
      ? adoptionRatio * 100
      : null;

  const promptsPerActiveUser = safeDivide(
    totalPrompts,
    activeUsers,
  );

  const averageActiveDaysPerUser = safeDivide(
    totalActiveDays,
    activeUsers,
  );

  return {
    reportedUsers,

    activeUsers,

    // Engagement distribution is handled
    // by the existing protected mapper.
    inactiveUsers: null,

    adoptionRate,

    totalPrompts,

    promptsPerActiveUser,

    totalActiveDays,

    averageActiveDaysPerUser,

    dataAvailable: true,
  };
}

/* =========================================
   SECTION 08 - Existing Chart Data Mapping

   Reuse the existing validated mappers.

   Historical engagement intensity must
   come from the backend.

   No suppressed observations are
   reconstructed or interpolated.
   ========================================= */

export function mapAdoptionEngagementCharts(
  overviewDashboard:
    DashboardAnalyticsViewModel | null,

  historicalDashboard:
    DashboardAnalyticsViewModel | null,
) {
  const historicalTrend =
    mapHistoricalTrendChart(
      historicalDashboard,
    );

  const adoptionTrend =
    mapCopilotAdoptionTrend(
      historicalDashboard,
    );

  const engagementReport =
    mapEngagementChart(
      overviewDashboard,
    );

  const promptVolumeTrend =
    mapPromptVolumeTrend(
      historicalDashboard,
    );

  const engagementIntensityTrend =
    mapEngagementIntensityTrend(
      historicalDashboard,
    );

  return {
    historicalTrend,

    adoptionTrend,

    engagementReport,

    promptVolumeTrend,

    engagementIntensityTrend,

    // Both charts consume the same
    // validated historical prompt data.
    activityHeatmap: promptVolumeTrend,
  };
}

/* =========================================
   SECTION 09 - Chart Data Type
   ========================================= */

export type AdoptionEngagementChartData =
  ReturnType<
    typeof mapAdoptionEngagementCharts
  >;

/* =========================================
   SECTION 10 - Dynamic Management Insights

   Insights describe organization-level
   adoption and engagement.

   No individual productivity scoring.
   No fabricated engagement categories.
   ========================================= */

export function mapAdoptionEngagementInsights(
  summary: AdoptionEngagementSummary,

  charts: AdoptionEngagementChartData,
): readonly AdoptionEngagementInsight[] {
  const insights:
    AdoptionEngagementInsight[] = [];

  /* ---------------------------------------
     Insight 01 - Adoption
     --------------------------------------- */

  if (
    summary.adoptionRate !== null &&
    summary.activeUsers !== null &&
    summary.reportedUsers !== null
  ) {
    insights.push({
      id: "reported-adoption",

      title: "Copilot Adoption",

      description:
        `${decimalFormatter.format(
          summary.adoptionRate,
        )}% of reported Copilot users ` +
        "recorded activity during the reporting period.",

      recommendation:
        "Monitor adoption across reporting periods " +
        "and evaluate organization-wide enablement initiatives.",

      severity: "informational",

      category: "adoption",
    });
  }

  /* ---------------------------------------
     Insight 02 - Prompt Activity
     --------------------------------------- */

  if (summary.totalPrompts !== null) {
    insights.push({
      id: "prompt-activity",

      title: "Copilot Prompt Activity",

      description:
        `${numberFormatter.format(
          summary.totalPrompts,
        )} prompts were recorded across ` +
        "the reported Copilot population.",

      recommendation:
        "Review prompt activity alongside adoption " +
        "to understand overall AI usage.",

      severity: "informational",

      category: "prompt-activity",
    });
  }

  /* ---------------------------------------
     Insight 03 - Engagement Depth
     --------------------------------------- */

  if (
    summary.promptsPerActiveUser !== null
  ) {
    insights.push({
      id: "engagement-depth",

      title: "Average Engagement Intensity",

      description:
        `${decimalFormatter.format(
          summary.promptsPerActiveUser,
        )} prompts per active user ` +
        "across the reporting period.",

      recommendation:
        "Use this aggregate metric to monitor " +
        "engagement depth over time. It is not " +
        "an employee productivity measure.",

      severity: "informational",

      category: "engagement",
    });
  }

  /* ---------------------------------------
     Insight 04 - Usage Frequency
     --------------------------------------- */

  if (
    summary.averageActiveDaysPerUser !== null
  ) {
    insights.push({
      id: "usage-frequency",

      title: "Copilot Usage Frequency",

      description:
        `An average of ${decimalFormatter.format(
          summary.averageActiveDaysPerUser,
        )} active days per active user ` +
        "was recorded during the reporting period.",

      recommendation:
        "Encourage practical Copilot use cases " +
        "through training and knowledge sharing.",

      severity: "informational",

      category: "engagement",
    });
  }

  /* ---------------------------------------
     Insight 05 - Historical Data Coverage
     --------------------------------------- */

  const availableObservations =
    charts.historicalTrend.availableObservations;

  const unavailableObservations =
    charts.historicalTrend.unavailableObservations;

  const totalObservations =
    availableObservations +
    unavailableObservations;

  if (totalObservations > 0) {
    const coverage =
      (availableObservations /
        totalObservations) * 100;

    insights.push({
      id: "historical-coverage",

      title: "Historical Data Coverage",

      description:
        `${numberFormatter.format(
          availableObservations,
        )} of ${numberFormatter.format(
          totalObservations,
        )} historical active-user observations ` +
        `are available (${decimalFormatter.format(
          coverage,
        )}%).`,

      recommendation:
        unavailableObservations > 0
          ? "Unavailable observations are excluded " +
            "from calculations and preserved as chart gaps."
          : null,

      severity:
        unavailableObservations > 0
          ? "warning"
          : "positive",

      category: "data-coverage",
    });
  }

  /* ---------------------------------------
     Insight 06 - Unavailable Data
     --------------------------------------- */

  if (
    !summary.dataAvailable &&
    totalObservations === 0
  ) {
    insights.push({
      id: "analytics-unavailable",

      title: "Analytics Currently Unavailable",

      description:
        "No approved analytics are currently " +
        "available for this dashboard.",

      recommendation:
        "Verify backend connectivity, session " +
        "authorization and reporting availability.",

      severity: "warning",

      category: "data-coverage",
    });
  }

  return insights;
}

/* =========================================
   SECTION 11 - Source Limitations
   ========================================= */

export function mapAdoptionSourceLimitations(
  overview: AdoptionOverviewInput | null,

  charts: AdoptionEngagementChartData,
): readonly string[] {
  return Array.from(
    new Set([
      ...(overview?.source_limitations ?? []),

      ...charts.promptVolumeTrend
        .sourceLimitations,

      ...charts.engagementIntensityTrend
        .sourceLimitations,
    ]),
  );
}

/* =========================================
   SECTION 12 - Complete Page Mapper
   ========================================= */

export function mapAdoptionEngagementPage(
  overview: AdoptionOverviewInput | null,

  overviewDashboard:
    DashboardAnalyticsViewModel | null,

  historicalDashboard:
    DashboardAnalyticsViewModel | null,
) {
  const summary =
    mapAdoptionEngagementSummary(
      overview,
    );

  const reportingPeriod =
    mapAdoptionReportingPeriod(
      overview,
    );

  const charts =
    mapAdoptionEngagementCharts(
      overviewDashboard,
      historicalDashboard,
    );

  const insights =
    mapAdoptionEngagementInsights(
      summary,
      charts,
    );

  const sourceLimitations =
    mapAdoptionSourceLimitations(
      overview,
      charts,
    );

  return {
    summary,

    reportingPeriod,

    charts,

    insights,

    sourceLimitations,
  };
}

/* =========================================
   SECTION 13 - Complete Page Data Type
   ========================================= */

export type AdoptionEngagementPageData =
  ReturnType<
    typeof mapAdoptionEngagementPage
  >;

/* =========================================
   Data Integrity Notes

   - No hardcoded company analytics.
   - No mock data.
   - No additional API requests.
   - No database modifications.
   - No individual employee scoring.
   - Preserve backend release controls.
   - Preserve genuine zero values.
   - Preserve unavailable observations.
   - Reuse existing historical mappers.
   - Keep overview and historical reporting
     windows independent.

   ========================================= */