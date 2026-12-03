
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

const MINIMUM_DISPLAY_GROUP_SIZE = 10;

/* =========================================
   Unavailable Chart State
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
   Historical Trend Mapping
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
     *
     * Apply an additional conservative
     * frontend minimum display threshold.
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
   Data Integrity Notes

   - Preserve original reporting dates.
   - Preserve unavailable counts as null.
   - Never fabricate historical observations.
   - Never interpolate suppressed values.
   - Never convert missing counts to zero.
   - Never sum observations into monthly
     unique active-user counts.
   - Historical reporting windows remain
     independent of the D90 summary.
   - No mutation of backend responses.

   Backend authorization and privacy
   controls remain the authoritative
   data release boundary.
   ========================================= */
