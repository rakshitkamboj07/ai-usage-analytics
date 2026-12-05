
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

/* =========================================
   Historical Active-User Trend Types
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

/* =========================================
   Prompt Volume Trend Types
   ========================================= */

export interface PromptVolumePoint {
  readonly date: string;
  readonly prompts: number | null;
}

export interface PromptVolumeChartData {
  readonly items:
    readonly PromptVolumePoint[];

  readonly reportRefreshDate: string | null;

  readonly periodStart: string | null;
  readonly periodEnd: string | null;

  readonly availableObservations: number;
  readonly unavailableObservations: number;

  readonly unavailableReason: string | null;

  readonly sourceLimitations:
    readonly string[];
}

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
   Unavailable Prompt Volume State
   ========================================= */

function unavailablePromptVolume(
  reason: string,
  sourceLimitations: readonly string[] = [],
): PromptVolumeChartData {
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
     * Accept exact organization-level counts
     * released by the backend.
     *
     * Do not apply an additional frontend
     * minimum population threshold.
     *
     * Preserve genuine zero and null values.
     */

    const users =
      count !== null &&
      Number.isSafeInteger(count) &&
      count >= 0
        ? count
        : null;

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
     * Accept backend-calculated intensity
     * for any positive active-user population.
     *
     * Backend release controls remain
     * authoritative.
     *
     * Never reconstruct suppressed values.
     * Zero active users cannot produce
     * a valid engagement intensity.
     */

    if (
      activeUsers !== null &&
      Number.isSafeInteger(activeUsers) &&
      activeUsers > 0 &&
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
   Historical Prompt Volume Trend Mapping
   ========================================= */

export function mapPromptVolumeTrend(
  dashboard: DashboardAnalyticsViewModel | null,
): PromptVolumeChartData {

  if (dashboard === null) {
    return unavailablePromptVolume(
      "Copilot prompt volume analytics are currently unavailable.",
    );
  }

  if (dashboard.trends === null) {
    return unavailablePromptVolume(
      "Historical Copilot analytics have not been retrieved.",
    );
  }

  const result =
    copilotHistoricalTrendSchema.safeParse(
      dashboard.trends.historical_copilot_trend,
    );

  if (!result.success) {
    return unavailablePromptVolume(
      "Historical Copilot reporting contains inconsistent records.",
    );
  }

  const snapshot = result.data;

  if (!snapshot.data_available) {
    return unavailablePromptVolume(
      "Historical Copilot observations are currently unavailable.",
      snapshot.source_limitations,
    );
  }

  if (!snapshot.prompts_data_available) {
    return unavailablePromptVolume(
      "Historical prompt volume is unavailable or not approved for release.",
      snapshot.source_limitations,
    );
  }

  const items: PromptVolumePoint[] = [];

  let availableObservations = 0;
  let unavailableObservations = 0;

  for (const observation of snapshot.observations) {

    const backendPrompts =
      observation.prompts_submitted;

    let prompts: number | null = null;

    /*
     * Display validated organization-level
     * prompt counts released by the backend.
     *
     * Active-user availability is not required
     * for displaying independently released
     * prompt totals.
     *
     * Preserve genuine zero values.
     * Never reconstruct suppressed counts.
     */

    if (
      backendPrompts !== null &&
      Number.isSafeInteger(backendPrompts) &&
      backendPrompts >= 0
    ) {
      prompts = backendPrompts;
    }

    if (prompts === null) {
      unavailableObservations += 1;
    } else {
      availableObservations += 1;
    }

    items.push({
      date: observation.report_date,
      prompts,
    });
  }

  if (availableObservations === 0) {
    return unavailablePromptVolume(
      "No releasable historical prompt volume observations are available.",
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
   - Preserve confirmed zero values.
   - Accept exact organization-level counts
     released by the backend.
   - No additional frontend minimum
     population threshold.
   - Never fabricate historical observations.
   - Never interpolate suppressed values.
   - Never convert missing values to zero.
   - Never sum observations into monthly
     unique active-user counts.
   - Never independently calculate
     engagement intensity in the frontend.
   - Engagement intensity requires a
     positive active-user population.
   - Never reconstruct missing prompt counts.
   - Display independently released prompt
     totals only when provided by the backend.
   - Historical reporting windows remain
     independent of the D90 summary.
   - No mutation of backend responses.
   - No additional network requests.
   - No employee productivity scoring.

   Backend authorization and privacy
   controls remain the authoritative
   data release boundary.
   ========================================= */
