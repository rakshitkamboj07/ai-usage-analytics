import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

import {
  copilotHistoricalTrendSchema,
} from "../../schemas/analytics.schema";

/* =========================================
   AI Usage Pulse - Historical Trend Mapper

   Converts validated organization-level
   Copilot observations into chart data.

   No network requests.
   No mock data.
   No employee-level analytics.
   ========================================= */

export interface HistoricalTrendPoint {
  readonly date: string;
  readonly users: number | null;
}

export interface HistoricalTrendChartData {
  readonly items: readonly HistoricalTrendPoint[];

  readonly reportRefreshDate: string | null;

  readonly periodStart: string | null;
  readonly periodEnd: string | null;

  readonly availableObservations: number;
  readonly unavailableObservations: number;

  readonly unavailableReason: string | null;
}

/* =========================================
   Engagement Intensity Types
   ========================================= */

export interface EngagementIntensityPoint {
  readonly date: string;

  readonly intensity: number | null;
}

export interface EngagementIntensityChartData {
  readonly items:
    readonly EngagementIntensityPoint[];

  readonly reportRefreshDate: string | null;

  readonly periodStart: string | null;
  readonly periodEnd: string | null;

  readonly availableObservations: number;
  readonly unavailableObservations: number;

  readonly unavailableReason: string | null;

  readonly sourceLimitations:
    readonly string[];
}

const MINIMUM_DISPLAY_GROUP_SIZE = 10;

/* =========================================
   Unavailable Historical Trend State
   ========================================= */

function unavailableTrend(
  reason: string,
): HistoricalTrendChartData {
  return {
    items: [],

    reportRefreshDate: null,

    periodStart: null,
    periodEnd: null,

    availableObservations: 0,
    unavailableObservations: 0,

    unavailableReason: reason,
  };
}

/* =========================================
   Unavailable Engagement Intensity State
   ========================================= */

function unavailableEngagementIntensity(
  reason: string,
  sourceLimitations: readonly string[] = [],
): EngagementIntensityChartData {
  return {
    items: [],

    reportRefreshDate: null,

    periodStart: null,
    periodEnd: null,

    availableObservations: 0,
    unavailableObservations: 0,

    unavailableReason: reason,

    sourceLimitations,
  };
}

/* =========================================
   Historical Active-User Trend Mapping
   ========================================= */

export function mapHistoricalTrendChart(
  dashboard: DashboardAnalyticsViewModel | null,
): HistoricalTrendChartData {
  if (dashboard === null) {
    return unavailableTrend(
      "Copilot historical analytics are currently unavailable.",
    );
  }

  if (dashboard.trends === null) {
    return unavailableTrend(
      "Historical Copilot analytics have not been retrieved.",
    );
  }

  const result =
    copilotHistoricalTrendSchema.safeParse(
      dashboard.trends.historical_copilot_trend,
    );

  if (!result.success) {
    return unavailableTrend(
      "Historical Copilot reporting contains inconsistent records.",
    );
  }

  const snapshot = result.data;

  if (!snapshot.data_available) {
    return unavailableTrend(
      "Historical Copilot observations are currently unavailable.",
    );
  }

  const items: HistoricalTrendPoint[] = [];

  let availableObservations = 0;
  let unavailableObservations = 0;

  for (const observation of snapshot.observations) {
    const count = observation.active_users;

    /*
     * Backend privacy enforcement remains
     * authoritative.
     */

    const users =
      count !== null &&
      count > 0 &&
      count < MINIMUM_DISPLAY_GROUP_SIZE
        ? null
        : count;

    if (users === null) {
      unavailableObservations += 1;
    } else {
      availableObservations += 1;
    }

    items.push({
      date: observation.report_date,
      users,
    });
  }

  if (availableObservations === 0) {
    return unavailableTrend(
      "Historical active-user observations are unavailable or privacy-suppressed.",
    );
  }

  return {
    items,

    reportRefreshDate:
      snapshot.report_refresh_date,

    periodStart:
      snapshot.period_start,

    periodEnd:
      snapshot.period_end,

    availableObservations,

    unavailableObservations,

    unavailableReason: null,
  };
}

/* =========================================
   Historical Engagement Intensity Mapping
   ========================================= */

export function mapEngagementIntensityTrend(
  dashboard: DashboardAnalyticsViewModel | null,
): EngagementIntensityChartData {

  if (dashboard === null) {
    return unavailableEngagementIntensity(
      "Copilot engagement intensity analytics are currently unavailable.",
    );
  }

  if (dashboard.trends === null) {
    return unavailableEngagementIntensity(
      "Historical Copilot analytics have not been retrieved.",
    );
  }

  const result =
    copilotHistoricalTrendSchema.safeParse(
      dashboard.trends.historical_copilot_trend,
    );

  if (!result.success) {
    return unavailableEngagementIntensity(
      "Historical Copilot reporting contains inconsistent records.",
    );
  }

  const snapshot = result.data;

  if (!snapshot.data_available) {
    return unavailableEngagementIntensity(
      "Historical Copilot observations are currently unavailable.",
      snapshot.source_limitations,
    );
  }

  /*
   * Both backend availability indicators
   * must explicitly permit chart rendering.
   */

  if (
    !snapshot.prompts_data_available ||
    !snapshot.engagement_intensity_available
  ) {
    return unavailableEngagementIntensity(
      "Historical engagement intensity is unavailable or not approved for release.",
      snapshot.source_limitations,
    );
  }

  const items: EngagementIntensityPoint[] = [];

  let availableObservations = 0;
  let unavailableObservations = 0;

  for (const observation of snapshot.observations) {

    const activeUsers =
      observation.active_users;

    const prompts =
      observation.prompts_submitted;

    const backendIntensity =
      observation.engagement_intensity;

    let intensity: number | null = null;

    /*
     * Preserve the backend-calculated value.
     *
     * Never calculate intensity independently
     * from suppressed or missing observations.
     */

    if (
      activeUsers !== null &&
      Number.isSafeInteger(activeUsers) &&
      activeUsers >= MINIMUM_DISPLAY_GROUP_SIZE &&
      prompts !== null &&
      Number.isSafeInteger(prompts) &&
      prompts >= 0 &&
      backendIntensity !== null &&
      Number.isFinite(backendIntensity) &&
      backendIntensity >= 0
    ) {
      intensity = backendIntensity;
    }

    if (intensity === null) {
      unavailableObservations += 1;
    } else {
      availableObservations += 1;
    }

    items.push({
      date: observation.report_date,
      intensity,
    });
  }

  /*
   * Do not render a chart containing only
   * unavailable or suppressed observations.
   */

  if (availableObservations === 0) {
    return unavailableEngagementIntensity(
      "No releasable engagement intensity observations are available.",
      snapshot.source_limitations,
    );
  }

  return {
    items,

    reportRefreshDate:
      snapshot.report_refresh_date,

    periodStart:
      snapshot.period_start,

    periodEnd:
      snapshot.period_end,

    availableObservations,

    unavailableObservations,

    unavailableReason: null,

    sourceLimitations:
      snapshot.source_limitations,
  };
}

/* =========================================
   Data Integrity Notes

   - Preserve original reporting dates.
   - Preserve unavailable values as null.
   - Never fabricate historical observations.
   - Never interpolate suppressed values.
   - Never convert missing values to zero.
   - Never sum observations into monthly
     unique active-user counts.
   - Never independently calculate
     engagement intensity in the frontend.
   - Historical reporting windows remain
     independent of the D90 summary.
   - No mutation of backend responses.
   - No additional network requests.
   - No employee productivity scoring.

   Backend authorization and privacy
   controls remain the authoritative
   data release boundary.
   ========================================= */