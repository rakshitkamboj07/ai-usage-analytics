
import { useQuery } from "@tanstack/react-query";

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
   ========================================= */

/* =========================================
   SECTION 01 - Query Access Configuration

   Queries remain disabled until access
   has been explicitly enabled.

   The scope must represent the authenticated
   session when Entra authentication is
   integrated.

   Never use an access token or secret
   as a query scope.
   ========================================= */

export interface AnalyticsQueryOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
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

/* =========================================
   SECTION 03 - Central Query Keys

   Each endpoint has a separate cache key.

   Usage summary filters are included in
   the key to prevent different department
   responses from sharing the same cache.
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
   SECTION 07 - Department License Hook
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
   SECTION 08 - Usage Summary Hook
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
   SECTION 09 - Cost Overview Hook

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
   SECTION 10 - Department Cost Hook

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
   SECTION 11 - Recommendations Hook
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

   Disabled queries may still be manually
   refetched through TanStack Query.

   Query activation and cache scoping are
   frontend controls, not security boundaries.

   Authentication integration must provide
   verified session scopes, role-aware query
   activation and cache cleanup on logout.
   ========================================= */
