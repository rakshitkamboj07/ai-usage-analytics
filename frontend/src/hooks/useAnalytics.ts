
import {
  useQuery,
  skipToken,
} from "@tanstack/react-query";

import { analyticsApi } from "../services/analyticsApi";

import type {
  UsageSummaryQuery,
} from "../types/analytics";

/* =========================================
   AI Usage Pulse - Analytics Query Hooks

   Connects React components to validated
   backend analytics services.

   Responsibilities:
   - Analytics query keys.
   - Request lifecycle management.
   - Request cancellation.
   - In-memory caching.
   - Explicit query activation.
   - Authentication-aware cache scoping.
   - Administrator-only detailed inventory.
   ========================================= */

/* =========================================
   SECTION 01 - Query Access Configuration

   Queries remain disabled until access
   has been explicitly enabled.

   The scope must represent the authenticated
   session.

   Never use an access token or secret
   as a query scope.
   ========================================= */

export interface AnalyticsQueryOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
}

/**
 * Administrator-only query configuration.
 *
 * isAdmin must be derived from the
 * authenticated session, not from user
 * input or preview configuration.
 *
 * Backend authorization remains mandatory.
 */
export interface AdminAnalyticsQueryOptions
  extends AnalyticsQueryOptions {
  readonly isAdmin?: boolean;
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

/**
 * Detailed inventory requires explicit
 * activation and administrator access.
 */
function isAdminQueryEnabled(
  options: AdminAnalyticsQueryOptions,
): boolean {
  return (
    isQueryEnabled(options) &&
    options.isAdmin === true
  );
}

/* =========================================
   SECTION 03 - Central Query Keys

   Each endpoint has a separate cache key.

   Usage summary filters are included in
   the key to prevent different department
   responses from sharing the same cache.

   Detailed department inventory uses
   a separate administrator cache key.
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
  });
}

/* =========================================
   SECTION 05 - Dashboard Trends Hook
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
  });
}

/* =========================================
   SECTION 06 - Department Usage Hook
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
  });
}

/* =========================================
   SECTION 07 - Protected Department License Hook

   Available to Analytics.Reader and
   Analytics.Admin.

   Uses the standard privacy-protected
   department license endpoint.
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
  });
}

/* =========================================
   SECTION 08 - Detailed Department License Hook

   Required role:
   Analytics.Admin

   Required backend controls:
   - Live data release approval.
   - Department license policy approval.
   - Department license persistence approval.
   - Department license release approval.

   Detailed records must not be exposed
   to unauthorized sessions.

   skipToken prevents the disabled query
   from executing through manual refetch.

   The disabled cache scope is separate
   from authenticated administrator scopes.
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

    /*
     * Detailed inventory must be treated
     * as stale and revalidated when an
     * authorized observer mounts.
     */
    staleTime: 0,

    /*
     * Remove inactive detailed queries
     * from the in-memory query cache.
     */
    gcTime: 0,

    /*
     * Do not automatically retry rejected
     * authorization or privacy requests.
     */
    retry: false,

    /*
     * Do not reuse previous query data
     * across session or access changes.
     */
    placeholderData: undefined,

    initialData: undefined,

    /*
     * Revalidate on mount, focus and
     * network reconnection.
     */
    refetchOnMount: "always",

    refetchOnWindowFocus: true,

    refetchOnReconnect: true,

    /*
     * No periodic background polling.
     */
    refetchInterval: false,

    refetchIntervalInBackground: false,
  });
}

/* =========================================
   SECTION 09 - Usage Summary Hook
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
   SECTION 10 - Cost Overview Hook

   The backend requires Analytics.Admin.

   The caller must enable this query only
   when the authenticated session has
   appropriate access.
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
   SECTION 11 - Department Cost Hook

   The backend requires Analytics.Admin.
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
   SECTION 12 - Recommendations Hook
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

   - Automatic fetching is disabled by default.
   - Cache keys support session isolation.
   - Access tokens must never appear in keys.
   - Requests receive cancellation signals.
   - No persistent browser storage.
   - No automatic mock data fallback.
   - No unsupported reporting-period filters.
   - No employee-level analytics requests.
   - Backend authorization remains mandatory.

   Detailed Department License Controls:

   - Explicit administrator query activation.
   - Separate administrator cache key.
   - Disabled queries use skipToken.
   - No automatic retry.
   - No previous-session placeholder data.
   - No periodic background polling.
   - Immediate eligibility for garbage
     collection when queries become inactive.
   - Backend privacy approval is mandatory.

   Authentication integration must provide
   verified session scopes, role-aware query
   activation, cancellation and cache cleanup
   on logout or role changes.

   Components must not render detailed data
   when access is disabled or the detailed
   query is in an error state.

   Query activation and cache scoping are
   frontend controls, not security boundaries.

   Backend authentication, authorization
   and privacy enforcement remain authoritative.
   ========================================= */
