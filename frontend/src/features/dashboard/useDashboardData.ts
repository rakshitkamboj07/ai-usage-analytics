
import {
  useDashboardOverview,
  useDashboardTrends,
  useDepartmentBreakdown,
  useDepartmentLicenseBreakdown,
  useCostOverview,
  useRecommendations,
} from "../../hooks/useAnalytics";

import type {
  AnalyticsQueryOptions,
} from "../../hooks/useAnalytics";

import {
  mapDashboardAnalytics,
} from "./dashboard.mapper";

import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

import {
  normalizeApiError,
} from "../../services/apiClient";

import {
  isPreviewEnabled,
} from "../../services/previewSession";

import type {
  ApiError,
} from "../../types/api";

/* =========================================
   Dashboard Access Configuration
   ========================================= */

export interface DashboardAccessOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;

  readonly canViewCosts?: boolean;
}

/* =========================================
   Dashboard Section State
   ========================================= */

export type DashboardSectionStatus =
  | "disabled"
  | "loading"
  | "success"
  | "error";

export interface DashboardSectionState {
  readonly status: DashboardSectionStatus;

  readonly error: ApiError | null;
}

export interface DashboardSections {
  readonly overview: DashboardSectionState;

  readonly trends: DashboardSectionState;

  readonly departments: DashboardSectionState;

  readonly departmentLicenses: DashboardSectionState;

  readonly costs: DashboardSectionState;

  readonly recommendations: DashboardSectionState;
}

/* =========================================
   Dashboard Controller Result
   ========================================= */

export interface DashboardDataResult {
  readonly status: DashboardSectionStatus;

  readonly data: DashboardAnalyticsViewModel | null;

  readonly error: ApiError | null;

  readonly isFetching: boolean;

  readonly sections: DashboardSections;
}

/* =========================================
   Internal Query State
   ========================================= */

interface QueryState {
  readonly isPending: boolean;

  readonly isError: boolean;

  readonly isSuccess: boolean;

  readonly error: unknown;
}

/* =========================================
   Resolve Section State
   ========================================= */

function resolveSectionState(
  enabled: boolean,
  query: QueryState,
): DashboardSectionState {
  if (!enabled) {
    return {
      status: "disabled",
      error: null,
    };
  }

  if (query.isError) {
    return {
      status: "error",
      error: normalizeApiError(query.error),
    };
  }

  if (query.isSuccess) {
    return {
      status: "success",
      error: null,
    };
  }

  return {
    status: "loading",
    error: null,
  };
}

/* =========================================
   Resolve Dashboard Access

   Queries require explicit activation
   and an isolated cache scope.
   ========================================= */

function resolveAccess(
  options: DashboardAccessOptions,
): AnalyticsQueryOptions {
  const cacheScope =
    options.cacheScope?.trim() ?? "";

  const enabled =
    options.enabled === true &&
    cacheScope.length > 0 &&
    cacheScope !== "disabled";

  return {
    enabled,

    cacheScope: enabled
      ? cacheScope
      : "disabled",
  };
}

/* =========================================
   Access Failure Detection
   ========================================= */

function isAccessFailure(
  section: DashboardSectionState,
): boolean {
  return (
    section.error?.code === "UNAUTHENTICATED" ||
    section.error?.code === "FORBIDDEN"
  );
}

/* =========================================
   Dashboard Data Controller
   ========================================= */

export function useDashboardData(
  options: DashboardAccessOptions = {},
): DashboardDataResult {
  const access = resolveAccess(options);

  const enabled = access.enabled === true;

  const previewMode = isPreviewEnabled();

  /* =======================================
     Primary Dashboard Query
     ======================================= */

  const overviewQuery =
    useDashboardOverview(access);

  /* =======================================
     Secondary Query Access

     Secondary requests are enabled only
     after the overview query succeeds.
     ======================================= */

  const secondaryEnabled =
    enabled &&
    overviewQuery.isSuccess;

  const secondaryAccess: AnalyticsQueryOptions = {
    enabled: secondaryEnabled,

    cacheScope: access.cacheScope,
  };

  /* =======================================
     Approved Aggregate Dashboard Queries
     ======================================= */

  const trendsQuery =
    useDashboardTrends(secondaryAccess);

  const departmentsQuery =
    useDepartmentBreakdown(secondaryAccess);

  const departmentLicensesQuery =
    useDepartmentLicenseBreakdown(
      secondaryAccess,
    );

  /* =======================================
     Restricted Feature Access

     Local preview does not expose cost
     or recommendation endpoints.
     ======================================= */

  const costsEnabled =
    secondaryEnabled &&
    !previewMode &&
    options.canViewCosts === true;

  const recommendationsEnabled =
    secondaryEnabled &&
    !previewMode;

  const costsQuery = useCostOverview({
    enabled: costsEnabled,

    cacheScope: access.cacheScope,
  });

  const recommendationsQuery =
    useRecommendations({
      enabled: recommendationsEnabled,

      cacheScope: access.cacheScope,
    });

  /* =======================================
     Resolve Independent Section States
     ======================================= */

  const sections: DashboardSections = {
    overview: resolveSectionState(
      enabled,
      overviewQuery,
    ),

    trends: resolveSectionState(
      secondaryEnabled,
      trendsQuery,
    ),

    departments: resolveSectionState(
      secondaryEnabled,
      departmentsQuery,
    ),

    departmentLicenses: resolveSectionState(
      secondaryEnabled,
      departmentLicensesQuery,
    ),

    costs: resolveSectionState(
      costsEnabled,
      costsQuery,
    ),

    recommendations: resolveSectionState(
      recommendationsEnabled,
      recommendationsQuery,
    ),
  };

  /* =======================================
     Aggregate Fetching State
     ======================================= */

  const isFetching =
    enabled &&
    (
      overviewQuery.isFetching ||

      (
        secondaryEnabled &&
        (
          trendsQuery.isFetching ||
          departmentsQuery.isFetching ||
          departmentLicensesQuery.isFetching
        )
      ) ||

      (
        costsEnabled &&
        costsQuery.isFetching
      ) ||

      (
        recommendationsEnabled &&
        recommendationsQuery.isFetching
      )
    );

  /* =======================================
     Disabled Dashboard
     ======================================= */

  if (!enabled) {
    return {
      status: "disabled",

      data: null,

      error: null,

      isFetching: false,

      sections,
    };
  }

  /* =======================================
     Primary Request Failure
     ======================================= */

  if (overviewQuery.isError) {
    return {
      status: "error",

      data: null,

      error: normalizeApiError(
        overviewQuery.error,
      ),

      isFetching,

      sections,
    };
  }

  /* =======================================
     Preview Access Failure

     Do not continue displaying analytics
     after an aggregate endpoint rejects
     preview authorization.
     ======================================= */

  if (previewMode) {
    const failedSection = [
      sections.overview,
      sections.trends,
      sections.departments,
      sections.departmentLicenses,
    ].find(isAccessFailure);

    if (failedSection) {
      return {
        status: "error",

        data: null,

        error: failedSection.error,

        isFetching: false,

        sections,
      };
    }
  }

  /* =======================================
     Initial Dashboard Loading
     ======================================= */

  if (
    !overviewQuery.isSuccess ||
    !overviewQuery.data
  ) {
    return {
      status: "loading",

      data: null,

      error: null,

      isFetching,

      sections,
    };
  }

  /* =======================================
     Map Validated API Responses

     Unavailable or disabled responses
     remain null. No mock data fallback.
     ======================================= */

  const data = mapDashboardAnalytics({
    overview: overviewQuery.data.data,

    trends:
      secondaryEnabled &&
      trendsQuery.isSuccess
        ? trendsQuery.data.data
        : null,

    departments:
      secondaryEnabled &&
      departmentsQuery.isSuccess
        ? departmentsQuery.data.data
        : null,

    departmentLicenses:
      secondaryEnabled &&
      departmentLicensesQuery.isSuccess
        ? departmentLicensesQuery.data.data
        : null,

    costs:
      costsEnabled &&
      costsQuery.isSuccess
        ? costsQuery.data.data
        : null,

    recommendations:
      recommendationsEnabled &&
      recommendationsQuery.isSuccess
        ? recommendationsQuery.data.data
        : null,
  });

  /* =======================================
     Successful Dashboard Result
     ======================================= */

  return {
    status: "success",

    data,

    error: null,

    isFetching,

    sections,
  };
}
