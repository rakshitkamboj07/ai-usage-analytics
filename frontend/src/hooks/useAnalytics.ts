import type {
  SeatHistoryDays,
} from "../pages/seat-optimization/seatOptimizationHistory.types";


import {
  useQuery,
  skipToken,
} from "@tanstack/react-query";

import { analyticsApi } from "../services/analyticsApi";

import {
  isPreviewEnabled,
  isDepartmentAdoptionPreviewEnabled,
  hasActivePreviewSession,
} from "../services/previewSession";

import type {
  UsageSummaryQuery,
} from "../types/analytics";

/* =========================================
   AI Usage Pulse - Analytics Query Hooks
   ========================================= */

/* =========================================
   SECTION 01 - Query Access Configuration
   ========================================= */

export interface AnalyticsQueryOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
}

export interface AdminAnalyticsQueryOptions
  extends AnalyticsQueryOptions {

  readonly isAdmin?: boolean;
}

/*
 * Preview access remains separate from
 * production administrator access.
 */

export interface DepartmentAdoptionQueryOptions
  extends AdminAnalyticsQueryOptions {

  readonly allowLocalPreview?: boolean;
}

/* =========================================
   SECTION 02 - Query Access Helpers
   ========================================= */

function resolveCacheScope(
  options: AnalyticsQueryOptions,
): string {

  return options.cacheScope?.trim() || "disabled";
}

function isQueryEnabled(
  options: AnalyticsQueryOptions,
): boolean {

  const scope = options.cacheScope?.trim();

  return (
    options.enabled === true &&
    typeof scope === "string" &&
    scope.length > 0 &&
    scope !== "disabled"
  );
}

/* Production administrator access */

function isAdminQueryEnabled(
  options: AdminAnalyticsQueryOptions,
): boolean {

  return (
    isQueryEnabled(options) &&
    !isPreviewEnabled() &&
    options.isAdmin === true
  );
}

/* =========================================
   Restricted Adoption Preview Access

   Requires:
   - Explicit query activation.
   - Development preview mode.
   - Separate frontend preview flag.
   - Explicit caller permission.
   - Valid matching preview session.

   Backend approval remains mandatory.
   ========================================= */

function isAdoptionPreviewQueryEnabled(
  options: DepartmentAdoptionQueryOptions,
): boolean {

  return (
    isQueryEnabled(options) &&

    options.allowLocalPreview === true &&

    isDepartmentAdoptionPreviewEnabled() &&

    hasActivePreviewSession(
      resolveCacheScope(options),
    )
  );
}

/* =========================================
   SECTION 03 - Central Query Keys
   ========================================= */

export const analyticsQueryKeys = Object.freeze({

  all: ["analytics"] as const,

  scope: (cacheScope: string) =>
    ["analytics", cacheScope] as const,

  dashboardOverview: (cacheScope: string) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "overview",
    ] as const,

  dashboardTrends: (cacheScope: string) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "trends",
    ] as const,

  departmentBreakdown: (cacheScope: string) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "departments",
    ] as const,

  departmentAdoptionDetail: (
    cacheScope: string,
  ) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "department-adoption-detail",
      "admin",
    ] as const,

  /*
   * Restricted preview data uses a
   * separate cache key.
   */

  departmentAdoptionPreview: (
    cacheScope: string,
  ) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "department-adoption-detail",
      "local-preview",
    ] as const,

  departmentLicenseBreakdown: (
    cacheScope: string,
  ) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "department-licenses",
    ] as const,

  departmentLicenseDetail: (
    cacheScope: string,
  ) =>
    [
      "analytics",
      cacheScope,
      "dashboard",
      "department-license-detail",
      "admin",
    ] as const,

  usageSummary: (
    cacheScope: string,
    departmentId: number | null,
  ) =>
    [
      "analytics",
      cacheScope,
      "usage",
      "summary",
      departmentId,
    ] as const,

  costOverview: (cacheScope: string) =>
    [
      "analytics",
      cacheScope,
      "cost",
      "overview",
    ] as const,

  departmentCostBreakdown: (
    cacheScope: string,
  ) =>
    [
      "analytics",
      cacheScope,
      "cost",
      "departments",
    ] as const,

  recommendations: (cacheScope: string) =>
    [
      "analytics",
      cacheScope,
      "recommendations",
    ] as const,
});

/* =========================================
   SECTION 04 - Dashboard Overview Hook
   ========================================= */

export function useDashboardOverview(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.dashboardOverview(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getDashboardOverview({
        signal,
      }),

    enabled: isQueryEnabled(options),

    // Automatic refresh for standard aggregate analytics.
    staleTime: 5 * 60 * 1000,

    refetchInterval: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}

/* =========================================
   SECTION 05 - Dashboard Trends Hook
   ========================================= */

/* =========================================
   Seat Optimization Historical Inventory
   ========================================= */

/* =========================================
   Data Sources Monitoring Hook

   Session-specific operational analytics.
   Automatic refresh every five minutes.
   No background refresh.
   No automatic retries after failures.
   ========================================= */

export function useDataSources(
  options: AnalyticsQueryOptions = {},
) {

  const enabled =
    isQueryEnabled(options);

  const cacheScope = enabled
    ? resolveCacheScope(options)
    : "disabled";

  return useQuery({

    queryKey: [
      "analytics",
      cacheScope,
      "dashboard",
      "data-sources",
    ] as const,

    queryFn: ({ signal }) =>
      analyticsApi.getDataSources({
        signal,
      }),

    enabled,

    staleTime: 5 * 60 * 1000,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    refetchInterval: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

  });
}


export function useSeatOptimizationHistory(
  options: AnalyticsQueryOptions = {},
  days: SeatHistoryDays = 30,
) {

  const validDays =
    days === 7 ||
    days === 30 ||
    days === 60 ||
    days === 90;

  const enabled =
    validDays && isQueryEnabled(options);

  return useQuery({

    queryKey: [
      "analytics",
      enabled
        ? resolveCacheScope(options)
        : "disabled",
      "seat-optimization-history",
      days,
    ] as const,

    queryFn: ({ signal }) =>
      analyticsApi.getSeatOptimizationHistory(
        { signal },
        days,
      ),

    enabled,

    staleTime: 5 * 60 * 1000,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    refetchInterval: (query) =>
      validDays &&
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      validDays &&
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      validDays &&
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}


export function useLicenseHistory(
  daysOrOptions: number | AnalyticsQueryOptions = {},
  optionsOrDays: AnalyticsQueryOptions | number = {},
) {
  const days =
    typeof daysOrOptions === "number"
      ? daysOrOptions
      : typeof optionsOrDays === "number"
        ? optionsOrDays
        : 90;

  const options: AnalyticsQueryOptions =
    typeof daysOrOptions === "number"
      ? typeof optionsOrDays === "number"
        ? {}
        : optionsOrDays
      : daysOrOptions;

  const validDays =
    Number.isInteger(days) &&
    days >= 1 &&
    days <= 90 &&
    !(
      typeof daysOrOptions === "number" &&
      typeof optionsOrDays === "number"
    );

  const enabled =
    validDays && isQueryEnabled(options);

  const cacheScope = enabled
    ? resolveCacheScope(options)
    : "disabled";

  return useQuery({
    queryKey: [
      "analytics",
      cacheScope,
      "dashboard",
      "license-history",
      "teams_premium",
      days,
    ] as const,

    queryFn: ({ signal }) =>
      analyticsApi.getLicenseHistory(
        days,
        { signal },
      ),

    enabled,

    staleTime: 0,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    initialData: undefined,

    refetchOnMount: "always",

    refetchInterval: (query) =>
      enabled &&
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      enabled &&
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      enabled &&
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}

/* =========================================
   Dashboard Trends Hook
   ========================================= */

export function useDashboardTrends(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.dashboardTrends(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getDashboardTrends({
        signal,
      }),

    enabled: isQueryEnabled(options),

    // Automatic refresh for standard aggregate analytics.
    staleTime: 5 * 60 * 1000,

    refetchInterval: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}

/* =========================================
   SECTION 06 - Protected Department Usage
   ========================================= */

export function useDepartmentBreakdown(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.departmentBreakdown(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getDepartmentBreakdown({
        signal,
      }),

    enabled: isQueryEnabled(options),

    // Automatic refresh for standard aggregate analytics.
    staleTime: 5 * 60 * 1000,

    refetchInterval: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}

/* =========================================
   SECTION 07 - Restricted Department Adoption

   Supports independent access modes:

   1. Authenticated production administrator.
   2. Explicitly enabled local preview.

   Preview access does not establish
   production administrator identity.

   Restricted data must remain separate
   from standard Reader analytics.
   ========================================= */

export function useDepartmentAdoptionDetail(
  options: DepartmentAdoptionQueryOptions = {},
) {

  const previewMode =
    isPreviewEnabled();

  const canAccessProduction =
    !previewMode &&
    isAdminQueryEnabled(options);

  const canAccessPreview =
    previewMode &&
    isAdoptionPreviewQueryEnabled(options);

  const canAccessDetail =
    canAccessProduction ||
    canAccessPreview;

  const cacheScope =
    canAccessDetail
      ? resolveCacheScope(options)
      : "disabled";

  const queryKey =
    previewMode

      ? analyticsQueryKeys.departmentAdoptionPreview(
          cacheScope,
        )

      : analyticsQueryKeys.departmentAdoptionDetail(
          cacheScope,
        );

  return useQuery({

    queryKey,

    queryFn: canAccessDetail

      ? ({ signal }) => {

          /*
           * Revalidate preview access
           * immediately before execution.
           */

          if (
            previewMode &&
            !isAdoptionPreviewQueryEnabled(
              options,
            )
          ) {

            throw new Error(
              "Restricted adoption preview session is unavailable or expired.",
            );
          }

          if (
            !previewMode &&
            !isAdminQueryEnabled(options)
          ) {

            throw new Error(
              "Restricted department adoption access is unavailable.",
            );
          }

          return analyticsApi.getDepartmentAdoptionDetail({
            signal,
          });
        }

      : skipToken,

    enabled: canAccessDetail,

    /*
     * Restricted data must be revalidated.
     */

    staleTime: 0,

    /*
     * Remove inactive restricted queries.
     */

    gcTime: 0,

    /*
     * No automatic retry.
     */

    retry: false,

    retryOnMount: false,

    /*
     * No previous-session fallback.
     */

    placeholderData: undefined,

    initialData: undefined,

    /*
     * Revalidate authorized requests.
     */

    refetchOnMount: "always",

    refetchOnWindowFocus: true,

    refetchOnReconnect: true,

    /*
     * No background polling.
     */

    refetchInterval: false,

    refetchIntervalInBackground: false,
  });
}

/* =========================================
   SECTION 08 - Protected Department License
   ========================================= */

export function useDepartmentLicenseBreakdown(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.departmentLicenseBreakdown(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getDepartmentLicenseBreakdown({
        signal,
      }),

    enabled: isQueryEnabled(options),

    // Automatic refresh for standard aggregate analytics.
    staleTime: 5 * 60 * 1000,

    refetchInterval: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error"
        ? 5 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",

    refetchOnReconnect: (query) =>
      isQueryEnabled(options) &&
      query.state.status !== "error",
  });
}

/* =========================================
   SECTION 09 - Detailed Department License

   Production administrator access only.

   Restricted adoption preview does not
   authorize this endpoint.
   ========================================= */

export function useDepartmentLicenseDetail(
  options: AdminAnalyticsQueryOptions = {},
) {

  const canAccessDetail =
    isAdminQueryEnabled(options);

  const cacheScope =
    canAccessDetail
      ? resolveCacheScope(options)
      : "disabled";

  return useQuery({

    queryKey:
      analyticsQueryKeys.departmentLicenseDetail(
        cacheScope,
      ),

    queryFn: canAccessDetail

      ? ({ signal }) =>
          analyticsApi.getDepartmentLicenseDetail({
            signal,
          })

      : skipToken,

    enabled: canAccessDetail,

    staleTime: 0,

    gcTime: 0,

    retry: false,

    placeholderData: undefined,

    initialData: undefined,

    refetchOnMount: "always",

    refetchOnWindowFocus: true,

    refetchOnReconnect: true,

    refetchInterval: false,

    refetchIntervalInBackground: false,
  });
}

/* =========================================
   SECTION 10 - Usage Summary Hook
   ========================================= */

export function useUsageSummary(
  query: UsageSummaryQuery = {},

  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.usageSummary(
        resolveCacheScope(options),

        query.department_id ?? null,
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getUsageSummary(
        query,

        {
          signal,
        },
      ),

    enabled: isQueryEnabled(options),
  });
}

/* =========================================
   SECTION 11 - Cost Overview Hook
   ========================================= */

export function useCostOverview(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.costOverview(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getCostOverview({
        signal,
      }),

    enabled: isQueryEnabled(options),
  });
}

/* =========================================
   SECTION 12 - Department Cost Hook
   ========================================= */

export function useDepartmentCostBreakdown(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.departmentCostBreakdown(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getDepartmentCostBreakdown({
        signal,
      }),

    enabled: isQueryEnabled(options),
  });
}

/* =========================================
   SECTION 13 - Recommendations Hook
   ========================================= */

export function useRecommendations(
  options: AnalyticsQueryOptions = {},
) {

  return useQuery({

    queryKey:
      analyticsQueryKeys.recommendations(
        resolveCacheScope(options),
      ),

    queryFn: ({ signal }) =>
      analyticsApi.getRecommendations({
        signal,
      }),

    enabled: isQueryEnabled(options),
  });
}

/* =========================================
   Security and Privacy Notes

   - Automatic fetching disabled by default.
   - Session-specific cache isolation.
   - No access tokens in cache keys.
   - Request cancellation supported.
   - No persistent browser storage.
   - No mock data fallback.
   - No employee-level analytics.

   Restricted Department Adoption:

   - Separate production and preview access.
   - Separate production and preview caches.
   - Explicit local preview activation.
   - Active preview session validation.
   - Preview access checked before requests.
   - Disabled queries use skipToken.
   - No automatic request retry.
   - No previous-session placeholder data.
   - No periodic background polling.
   - Inactive restricted queries eligible
     for immediate garbage collection.

   Production administrator identity must
   originate from authenticated role claims.

   Local preview never grants production
   administrator privileges.

   Components must hide restricted data
   during access changes, session expiration,
   revalidation and request failures.

   Session termination must cancel requests
   and clear the relevant query cache.

   Backend authorization and privacy
   enforcement remain authoritative.
   ========================================= */


/* =========================================
   Historical License Inventory Hook

   Organization-level Teams Premium
   license allocation snapshots.

   Authentication and session-specific
   cache isolation remain enforced.
   ========================================= */
