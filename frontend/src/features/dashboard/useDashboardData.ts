
import {
  useDashboardOverview,
  useDashboardTrends,
  useDepartmentBreakdown,
  useDepartmentAdoptionDetail,
  useDepartmentLicenseBreakdown,
  useDepartmentLicenseDetail,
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
  isDepartmentAdoptionPreviewEnabled,
  hasActivePreviewSession,
} from "../../services/previewSession";

import type {
  DepartmentBreakdown,
  DepartmentLicenseBreakdown,
} from "../../types/analytics";

import type {
  ApiError,
} from "../../types/api";

/* =========================================
   Dashboard Access Configuration

   Production administrator access and
   local preview access remain separate.
   ========================================= */

export interface DashboardAccessOptions {
  readonly enabled?: boolean;

  readonly cacheScope?: string;

  readonly canViewCosts?: boolean;

  readonly isAdmin?: boolean;

  readonly canViewDepartmentLicenseDetail?: boolean;

  readonly canViewDepartmentAdoptionDetail?: boolean;

  readonly allowDepartmentAdoptionPreview?: boolean;
}

/* =========================================
   Restricted Adoption Access Mode
   ========================================= */

export type DepartmentAdoptionAccessMode =
  | "disabled"
  | "admin"
  | "local-preview";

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

  readonly departmentAdoptionDetail: DashboardSectionState;

  readonly departmentLicenses: DashboardSectionState;

  readonly departmentLicenseDetail: DashboardSectionState;

  readonly costs: DashboardSectionState;

  readonly recommendations: DashboardSectionState;
}

/* =========================================
   Dashboard Controller Result

   Restricted analytics remain separate
   from the standard dashboard view model.
   ========================================= */

export interface DashboardDataResult {
  readonly status: DashboardSectionStatus;

  readonly data: DashboardAnalyticsViewModel | null;

  readonly departmentAdoptionDetail:
    DepartmentBreakdown | null;

  readonly departmentAdoptionAccessMode:
    DepartmentAdoptionAccessMode;

  readonly departmentLicenseDetail:
    DepartmentLicenseBreakdown | null;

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

interface RestrictedQueryState
  extends QueryState {

  readonly isFetching: boolean;

  readonly fetchStatus:
    | "fetching"
    | "paused"
    | "idle";
}

/* =========================================
   Resolve Standard Section State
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

      error: normalizeApiError(
        query.error,
      ),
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
   Resolve Restricted Section State

   Never expose restricted records during
   pending or paused revalidation.
   ========================================= */

function resolveRestrictedSectionState(
  enabled: boolean,

  query: RestrictedQueryState,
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

      error: normalizeApiError(
        query.error,
      ),
    };
  }

  if (
    query.isFetching ||

    query.fetchStatus !== "idle"
  ) {
    return {
      status: "loading",

      error: null,
    };
  }

  return resolveSectionState(
    enabled,

    query,
  );
}

/* =========================================
   Resolve Dashboard Access
   ========================================= */

function resolveAccess(
  options: DashboardAccessOptions,
): AnalyticsQueryOptions {

  const cacheScope =
    options.cacheScope?.trim() ?? "";

  const previewMode =
    isPreviewEnabled();

  const validPreviewSession =
    !previewMode ||
    hasActivePreviewSession(cacheScope);

  const enabled =
    options.enabled === true &&

    cacheScope.length > 0 &&

    cacheScope !== "disabled" &&

    validPreviewSession;

  return {
    enabled,

    cacheScope:
      enabled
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

  const access =
    resolveAccess(options);

  const enabled =
    access.enabled === true;

  const previewMode =
    isPreviewEnabled();

  /* =======================================
     Primary Dashboard Query
     ======================================= */

  const overviewQuery =
    useDashboardOverview(access);

  /* =======================================
     Secondary Query Access
     ======================================= */

  const secondaryEnabled =
    enabled &&

    overviewQuery.isSuccess;

  const secondaryAccess: AnalyticsQueryOptions = {

    enabled: secondaryEnabled,

    cacheScope: access.cacheScope,
  };

  /* =======================================
     Standard Aggregate Dashboard Queries
     ======================================= */

  const trendsQuery =
    useDashboardTrends(
      secondaryAccess,
    );

  const departmentsQuery =
    useDepartmentBreakdown(
      secondaryAccess,
    );

  const departmentLicensesQuery =
    useDepartmentLicenseBreakdown(
      secondaryAccess,
    );

  /* =======================================
     Production Administrator Access
     ======================================= */

  const administratorAccess =
    secondaryEnabled &&

    !previewMode &&

    options.isAdmin === true;

  /* =======================================
     Production Department Adoption Access
     ======================================= */

  const productionAdoptionEnabled =
    administratorAccess &&

    options.canViewDepartmentAdoptionDetail === true;

  /* =======================================
     Controlled Local Adoption Preview

     Requires:
     - Successful overview request.
     - Development preview mode.
     - Explicit frontend preview flag.
     - Explicit caller permission.
     - Valid matching preview session.

     Backend privacy approval remains
     mandatory for actual data release.
     ======================================= */

  const previewAdoptionEnabled =
    secondaryEnabled &&

    previewMode &&

    options.allowDepartmentAdoptionPreview === true &&

    isDepartmentAdoptionPreviewEnabled() &&

    hasActivePreviewSession(
      access.cacheScope ?? "",
    );

  /* =======================================
     Resolve Restricted Adoption Access Mode
     ======================================= */

  const departmentAdoptionAccessMode:
    DepartmentAdoptionAccessMode =

      productionAdoptionEnabled

        ? "admin"

        : previewAdoptionEnabled

          ? "local-preview"

          : "disabled";

  const departmentAdoptionDetailEnabled =
    departmentAdoptionAccessMode !== "disabled";

  /* =======================================
     Restricted Department Adoption Query
     ======================================= */

  const departmentAdoptionDetailQuery =
    useDepartmentAdoptionDetail({

      enabled:
        departmentAdoptionDetailEnabled,

      isAdmin:
        productionAdoptionEnabled,

      allowLocalPreview:
        previewAdoptionEnabled,

      cacheScope:
        departmentAdoptionDetailEnabled

          ? access.cacheScope

          : "disabled",
    });

  /* =======================================
     Administrator Department License

     Production access only.

     Adoption preview permission does not
     authorize detailed license requests.
     ======================================= */

  const departmentLicenseDetailEnabled =
    administratorAccess &&

    options.canViewDepartmentLicenseDetail === true;

  const departmentLicenseDetailQuery =
    useDepartmentLicenseDetail({

      enabled:
        departmentLicenseDetailEnabled,

      isAdmin:
        administratorAccess,

      cacheScope:
        departmentLicenseDetailEnabled

          ? access.cacheScope

          : "disabled",
    });

  /* =======================================
     Other Restricted Features
     ======================================= */

  const costsEnabled =
    secondaryEnabled &&

    !previewMode &&

    options.canViewCosts === true;

  const recommendationsEnabled =
    secondaryEnabled &&

    !previewMode;

  const costsQuery =
    useCostOverview({

      enabled:
        costsEnabled,

      cacheScope:
        access.cacheScope,
    });

  const recommendationsQuery =
    useRecommendations({

      enabled:
        recommendationsEnabled,

      cacheScope:
        access.cacheScope,
    });

  /* =======================================
     Independent Section States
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

    departmentAdoptionDetail:
      resolveRestrictedSectionState(
        departmentAdoptionDetailEnabled,

        departmentAdoptionDetailQuery,
      ),

    departmentLicenses: resolveSectionState(
      secondaryEnabled,

      departmentLicensesQuery,
    ),

    departmentLicenseDetail:
      resolveRestrictedSectionState(
        departmentLicenseDetailEnabled,

        departmentLicenseDetailQuery,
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
        departmentAdoptionDetailEnabled &&

        departmentAdoptionDetailQuery.isFetching
      ) ||

      (
        departmentLicenseDetailEnabled &&

        departmentLicenseDetailQuery.isFetching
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

      departmentAdoptionDetail: null,

      departmentAdoptionAccessMode: "disabled",

      departmentLicenseDetail: null,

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

      departmentAdoptionDetail: null,

      departmentAdoptionAccessMode: "disabled",

      departmentLicenseDetail: null,

      error: normalizeApiError(
        overviewQuery.error,
      ),

      isFetching,

      sections,
    };
  }

  /* =======================================
     Preview Session Access Failure

     Authorization failures invalidate
     displayed dashboard analytics.

     An unavailable restricted report,
     including a disabled privacy policy,
     does not automatically invalidate
     other successful aggregate requests.
     ======================================= */

  if (previewMode) {

    const failedSection = [

      sections.overview,

      sections.trends,

      sections.departments,

      sections.departmentLicenses,

      sections.departmentAdoptionDetail,

    ].find(isAccessFailure);

    if (failedSection) {

      return {
        status: "error",

        data: null,

        departmentAdoptionDetail: null,

        departmentAdoptionAccessMode: "disabled",

        departmentLicenseDetail: null,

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

      departmentAdoptionDetail: null,

      departmentAdoptionAccessMode: "disabled",

      departmentLicenseDetail: null,

      error: null,

      isFetching,

      sections,
    };
  }

  /* =======================================
     Resolve Restricted Adoption

     Revalidate the local preview session
     before exposing restricted records.

     Failed, disabled, fetching or paused
     requests must not expose cached data.
     ======================================= */

  const currentAdoptionAccessValid =

    departmentAdoptionAccessMode === "admin"

      ? productionAdoptionEnabled

      : departmentAdoptionAccessMode === "local-preview"

        ? (
            previewAdoptionEnabled &&

            isDepartmentAdoptionPreviewEnabled() &&

            hasActivePreviewSession(
              access.cacheScope ?? "",
            )
          )

        : false;

  const departmentAdoptionDetail =

    currentAdoptionAccessValid &&

    departmentAdoptionDetailEnabled &&

    departmentAdoptionDetailQuery.isSuccess &&

    !departmentAdoptionDetailQuery.isError &&

    !departmentAdoptionDetailQuery.isFetching &&

    departmentAdoptionDetailQuery.fetchStatus === "idle" &&

    departmentAdoptionDetailQuery.data

      ? departmentAdoptionDetailQuery.data.data

      : null;

  /* =======================================
     Resolve Detailed Department Inventory
     ======================================= */

  const departmentLicenseDetail =

    departmentLicenseDetailEnabled &&

    departmentLicenseDetailQuery.isSuccess &&

    !departmentLicenseDetailQuery.isError &&

    !departmentLicenseDetailQuery.isFetching &&

    departmentLicenseDetailQuery.fetchStatus === "idle" &&

    departmentLicenseDetailQuery.data

      ? departmentLicenseDetailQuery.data.data

      : null;

  /* =======================================
     Map Validated Standard API Responses

     Restricted adoption remains separate
     from the standard analytics model.
     ======================================= */

  const data = mapDashboardAnalytics({

    overview:
      overviewQuery.data.data,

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

    departmentAdoptionDetail,

    departmentAdoptionAccessMode:
      currentAdoptionAccessValid

        ? departmentAdoptionAccessMode

        : "disabled",

    departmentLicenseDetail,

    error: null,

    isFetching,

    sections,
  };
}

/* =========================================
   Security and Privacy Notes

   - Existing Reader analytics preserved.
   - Production administrator access and
     local preview access remain separate.
   - Preview does not grant administrator
     identity or production privileges.
   - Explicit restricted preview activation.
   - Matching active preview session required.
   - Restricted adoption remains separate
     from the standard dashboard view model.
   - Failed or disabled restricted requests
     return null.
   - Restricted records hidden during
     fetching and paused revalidation.
   - Independent request states.
   - No mock data fallback.
   - No null-to-zero conversion.
   - No employee-level analytics.
   - No additional Graph API credentials.
   - No department prompt or application
     activity release.

   Application session management must
   trigger rendering, request cancellation
   and cache cleanup on session expiration,
   logout and role changes.

   Backend authentication, authorization
   and privacy approval remain authoritative.
   ========================================= */
