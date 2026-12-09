
import { useMemo } from "react";

import {
  useDashboardData,
} from "../dashboard/useDashboardData";

import type {
  DashboardAccessOptions,
} from "../dashboard/useDashboardData";

import {
  useLicenseHistory,
} from "../../hooks/useAnalytics";

import {
  mapTeamsPremiumProducts,
} from "../dashboard/dashboard.teams-premium.mapper";

import {
  mapCopilotExecutiveInsights,
  resolveCopilotIntelligenceStatus,
  resolveCopilotIntelligenceTone,
} from "./executive.copilot.mapper";

import {
  mapTeamsPremiumExecutiveInsights,
  mapTeamsPremiumExecutiveMovement,
  resolveTeamsPremiumIntelligenceStatus,
  resolveTeamsPremiumIntelligenceTone,
  validateTeamsPremiumExecutiveHistory,
} from "./executive.teams-premium.mapper";

import {
  isValidExecutiveDate,
  normalizeExecutiveLimitations,
} from "./executive.mapper";

import type {
  ExecutiveInsight,
  ExecutiveReportingContext,
} from "./executive.types";

/* =========================================
   AI Usage Pulse - Executive Summary

   SECTION 01 - Request Status
   ========================================= */

export type ExecutiveRequestStatus =
  | "disabled"
  | "loading"
  | "success"
  | "error"
  | "unavailable";

/* =========================================
   SECTION 02 - Executive Summary Controller
   ========================================= */

export function useExecutiveSummary(
  access?: DashboardAccessOptions,
) {

  const accessEnabled =
    access?.enabled === true;

  /* =======================================
     SECTION 03 - Dashboard Analytics

     Retain standard protected analytics.

     Restricted department detail and
     financial data remain disabled.
     ======================================= */

  const dashboard = useDashboardData({
    ...(access ?? {}),

    enabled: accessEnabled,

    canViewCosts: false,

    isAdmin: false,

    canViewDepartmentAdoptionDetail: false,

    allowDepartmentAdoptionPreview: false,

    canViewDepartmentLicenseDetail: false,
  });

  /* =======================================
     SECTION 04 - Historical Inventory

     Reuses the existing session-scoped
     Teams Premium history query.
     ======================================= */

  const licenseHistory = useLicenseHistory({
    enabled: accessEnabled,

    cacheScope: access?.cacheScope,
  });

  /* =======================================
     SECTION 05 - Authorized Data Selection
     ======================================= */

  const data =
    accessEnabled &&
    dashboard.status === "success"
      ? dashboard.data
      : null;

  const history =
    accessEnabled &&
    licenseHistory.isSuccess
      ? licenseHistory.data.data
      : null;

  /* =======================================
     SECTION 06 - Independent Request States
     ======================================= */

  const dashboardStatus: ExecutiveRequestStatus =
    !accessEnabled
      ? "disabled"
      : dashboard.status === "loading"
        ? "loading"
        : dashboard.status === "success"
          ? "success"
          : dashboard.status === "error"
            ? "error"
            : "unavailable";

  const historyStatus: ExecutiveRequestStatus =
    !accessEnabled
      ? "disabled"
      : licenseHistory.isLoading
        ? "loading"
        : licenseHistory.isError
          ? "error"
          : licenseHistory.isSuccess
            ? "success"
            : "unavailable";

  /* =======================================
     SECTION 07 - Teams Premium Inventory
     ======================================= */

  const products = useMemo(
    () => mapTeamsPremiumProducts(data),
    [data],
  );

  const validatedHistory = useMemo(
    () => validateTeamsPremiumExecutiveHistory(
      history,
    ),
    [history],
  );

  /* =======================================
     SECTION 08 - Copilot Intelligence
     ======================================= */

  const copilotInsights = useMemo(
    () => mapCopilotExecutiveInsights(data),
    [data],
  );

  const copilotStatus = useMemo(
    () => resolveCopilotIntelligenceStatus(
      copilotInsights,
    ),
    [copilotInsights],
  );

  const copilotTone = useMemo(
    () => resolveCopilotIntelligenceTone(
      copilotInsights,
    ),
    [copilotInsights],
  );

  /* =======================================
     SECTION 09 - Teams Premium Intelligence
     ======================================= */

  const teamsPremiumInsights = useMemo(
    () => mapTeamsPremiumExecutiveInsights(
      data,
      history,
    ),
    [data, history],
  );

  const teamsPremiumStatus = useMemo(
    () => resolveTeamsPremiumIntelligenceStatus(
      teamsPremiumInsights,
    ),
    [teamsPremiumInsights],
  );

  const teamsPremiumTone = useMemo(
    () => resolveTeamsPremiumIntelligenceTone(
      teamsPremiumInsights,
    ),
    [teamsPremiumInsights],
  );

  /* =======================================
     SECTION 10 - Combined Intelligence
     ======================================= */

  const insights: readonly ExecutiveInsight[] =
    useMemo(
      () => [
        ...copilotInsights,
        ...teamsPremiumInsights,
      ],
      [
        copilotInsights,
        teamsPremiumInsights,
      ],
    );

  /* =======================================
     SECTION 11 - Historical Movement
     ======================================= */

  const performanceMovement = useMemo(
    () => mapTeamsPremiumExecutiveMovement(
      history,
    ),
    [history],
  );

  /* =======================================
     SECTION 12 - Copilot Reporting Context
     ======================================= */

  const copilotReporting =
    useMemo<ExecutiveReportingContext>(() => {

      const reporting = data?.reporting;

      const validPeriod =
        reporting !== undefined &&
        reporting.dataAvailable &&
        reporting.periodCode === "D90" &&
        isValidExecutiveDate(
          reporting.periodStart,
        ) &&
        isValidExecutiveDate(
          reporting.periodEnd,
        ) &&
        isValidExecutiveDate(
          reporting.reportRefreshDate,
        ) &&
        reporting.periodStart <=
          reporting.periodEnd &&
        reporting.periodEnd <=
          reporting.reportRefreshDate;

      return {
        product: "paid_copilot",

        periodStart:
          validPeriod
            ? reporting.periodStart
            : null,

        periodEnd:
          validPeriod
            ? reporting.periodEnd
            : null,

        reportRefreshDate:
          validPeriod
            ? reporting.reportRefreshDate
            : null,

        snapshotDate: null,

        observationCount: null,

        requestedDays:
          validPeriod ? 90 : null,

        status:
          validPeriod
            ? copilotStatus
            : "unavailable",

        sourceLimitations:
          normalizeExecutiveLimitations([
            ...(reporting?.sourceLimitations ?? []),

            "Copilot usage summaries represent reporting-period aggregates.",

            "Unavailable or privacy-suppressed metrics are not reconstructed.",
          ]),
      };

    }, [data, copilotStatus]);

  /* =======================================
     SECTION 13 - Teams Premium Reporting
     ======================================= */

  const teamsPremiumReporting =
    useMemo<ExecutiveReportingContext>(() => {

      const observations =
        validatedHistory.observations;

      const first =
        observations[0];

      const latest =
        observations[
          observations.length - 1
        ];

      const validInventory =
        products.unavailableReason === null &&
        isValidExecutiveDate(
          products.snapshotDate,
        );

      const validHistory =
        validatedHistory.unavailableReason === null &&
        observations.length > 0;

      const requestedDays =
        validHistory
          ? history?.requested_days ?? null
          : null;

      return {
        product: "teams_premium",

        periodStart:
          validHistory
            ? first?.snapshot_date ?? null
            : null,

        periodEnd:
          validHistory
            ? latest?.snapshot_date ?? null
            : null,

        reportRefreshDate: null,

        snapshotDate:
          validInventory
            ? products.snapshotDate
            : null,

        observationCount:
          validHistory
            ? observations.length
            : null,

        requestedDays,

        status: teamsPremiumStatus,

        sourceLimitations:
          normalizeExecutiveLimitations([
            ...(history?.source_limitations ?? []),

            "License allocation does not represent active employee usage.",

            "Historical coverage uses recorded inventory snapshots.",

            "Available license capacity is product-specific.",

            ...(validHistory &&
                requestedDays !== null &&
                observations.length < requestedDays
              ? [
                  "Recorded historical coverage is shorter than the requested reporting window.",
                ]
              : []),
          ]),
      };

    }, [
      products,
      history,
      validatedHistory,
      teamsPremiumStatus,
    ]);

  /* =======================================
     SECTION 14 - Loading and Error States
     ======================================= */

  const isLoading =
    accessEnabled &&
    (
      dashboardStatus === "loading" ||
      historyStatus === "loading"
    );

  const hasDashboardError =
    dashboardStatus === "error";

  const hasHistoryError =
    historyStatus === "error";

  const hasAvailableInsights =
    insights.some(
      (item) =>
        item.status !== "unavailable",
    );

  /* =======================================
     SECTION 15 - Public Controller Result
     ======================================= */

  return {
    accessEnabled,

    isLoading,

    dashboardStatus,

    historyStatus,

    hasDashboardError,

    hasHistoryError,

    hasAvailableInsights,

    data,

    history,

    products,

    copilot: {
      insights: copilotInsights,
      status: copilotStatus,
      tone: copilotTone,
      reporting: copilotReporting,
    },

    teamsPremium: {
      insights: teamsPremiumInsights,
      status: teamsPremiumStatus,
      tone: teamsPremiumTone,
      reporting: teamsPremiumReporting,
    },

    insights,

    performanceMovement,

    reporting: {
      copilot: copilotReporting,
      teamsPremium: teamsPremiumReporting,
    },
  };
}

/* =========================================
   SECTION 16 - Exported Controller Type
   ========================================= */

export type ExecutiveSummaryController =
  ReturnType<typeof useExecutiveSummary>;

/* =========================================
   Architecture and Security Notes

   - Reuses existing dashboard analytics.
   - Reuses session-scoped history queries.
   - No new backend endpoints.
   - No direct Microsoft Graph requests.
   - No hardcoded organizational metrics.
   - Independent product reporting contexts.
   - Independent API request states.
   - Restricted department detail disabled.
   - Financial data requests disabled.
   - Disabled access prevents data exposure
     through the controller.
   - Existing backend authorization remains
     authoritative.
   - Missing data remains unavailable.

   ========================================= */
