import type { DataSourcesReport } from "../pages/data-sources/dataSources.types";

import type {
  SeatOptimizationHistoryReport,
  SeatHistoryDays,
} from "../pages/seat-optimization/seatOptimizationHistory.types";


import { z } from "zod";

import {
  apiClient,
  ApiClientError,
} from "./apiClient";

import {
  analyticsResponseSchemas,
} from "../schemas/analytics.schema";

import type {
  ApiRequestOptions,
  ApiResponse,
} from "../types/api";

import type {
  AnalyticsEndpoint,
  AnalyticsEndpointResponses,
  DashboardOverview,
  DashboardTrends,
  LicenseHistoryReport,
  DepartmentBreakdown,
  DepartmentLicenseBreakdown,
  UsageSummary,
  UsageSummaryQuery,
  CostOverview,
  DepartmentCostBreakdown,
  RecommendationReport,
} from "../types/analytics";

/* =========================================
   AI Usage Pulse - Analytics API Service

   Responsibilities:
   - Backend endpoint communication.
   - Runtime response validation.
   - Supported query parameter validation.
   - Safe error propagation.
   - Request cancellation.

   Authentication is managed centrally
   through apiClient.
   ========================================= */

/* =========================================
   SECTION 01 - Typed Schema Registry
   ========================================= */

type AnalyticsSchemaRegistry = {
  readonly [Endpoint in AnalyticsEndpoint]:
    z.ZodType<AnalyticsEndpointResponses[Endpoint]>;
};

const responseSchemas: Partial<AnalyticsSchemaRegistry> =
  analyticsResponseSchemas;

/* =========================================
   SECTION 02 - Request Options
   ========================================= */

export interface AnalyticsRequestOptions {
  readonly signal?: AbortSignal;
}

/* =========================================
   SECTION 03 - Usage Query Validation
   ========================================= */

const usageSummaryQuerySchema = z.strictObject({
  department_id: z
    .number()
    .int()
    .positive()
    .max(Number.MAX_SAFE_INTEGER)
    .optional(),
});

/* =========================================
   SECTION 04 - Safe Validation Errors
   ========================================= */

function invalidResponseError(
  status: number,
  requestId: string | null,
): ApiClientError {
  return new ApiClientError({
    code: "INVALID_RESPONSE",

    message:
      "The analytics service returned an invalid response.",

    status,

    requestId,

    retryable: false,

    retryAfterSeconds: null,
  });
}

function invalidQueryError(): ApiClientError {
  return new ApiClientError({
    code: "VALIDATION_ERROR",

    message:
      "The analytics request contains invalid parameters.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}

/* =========================================
   SECTION 05 - Central Analytics Request

   All analytics responses pass through
   runtime validation before being returned.

   Raw response bodies and Zod validation
   issues are not included in exposed errors.
   ========================================= */

async function requestAnalytics<
  Endpoint extends AnalyticsEndpoint,
>(
  endpoint: Endpoint,
  options: ApiRequestOptions = {},
): Promise<
  ApiResponse<AnalyticsEndpointResponses[Endpoint]>
> {
  const response = await apiClient.get(
    endpoint,
    options,
  );

  const schema = responseSchemas[endpoint];

  if (!schema) {
    throw invalidResponseError(
      response.metadata.status,
      response.metadata.requestId,
    );
  }

  const validation = schema.safeParse(
    response.data,
  );

  if (!validation.success) {
    throw invalidResponseError(
      response.metadata.status,
      response.metadata.requestId,
    );
  }

  return {
    data: validation.data,

    metadata: response.metadata,
  };
}

/* =========================================
   SECTION 06 - Dashboard Overview

   GET /api/v1/dashboard/overview

   Required role:
   Analytics.Reader or Analytics.Admin
   ========================================= */

async function getDashboardOverview(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DashboardOverview>> {
  return requestAnalytics(
    "/dashboard/overview",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 07 - Dashboard Trends

   GET /api/v1/dashboard/trends

   Required role:
   Analytics.Reader or Analytics.Admin
   ========================================= */

async function getDashboardTrends(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DashboardTrends>> {
  return requestAnalytics(
    "/dashboard/trends",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 08 - Protected Department Usage

   GET /api/v1/dashboard/departments

   Required role:
   Analytics.Reader or Analytics.Admin

   Standard backend privacy suppression
   remains enforced.
   ========================================= */

/* =========================================
   Data Sources - Operational Monitoring

   GET /api/v1/dashboard/data-sources

   Read-only analytics endpoint.
   Existing authentication and privacy
   controls remain authoritative.
   ========================================= */

async function getDataSources(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DataSourcesReport>> {

  return requestAnalytics(
    "/dashboard/data-sources",
    {
      signal: options.signal,
    },
  );
}


async function getSeatOptimizationHistory(
  options: AnalyticsRequestOptions = {},
  days: SeatHistoryDays = 90,
): Promise<ApiResponse<SeatOptimizationHistoryReport>> {
  return requestAnalytics(
    "/dashboard/seat-optimization/history",
    {
      signal: options.signal,
      params: {
        days,
      },
    },
  );
}

/* =========================================
   Historical License Inventory

   Supports both existing calling conventions.
   Valid reporting range is 1 to 90 days.
   ========================================= */

async function getLicenseHistory(
  daysOrOptions: number | AnalyticsRequestOptions = {},
  optionsOrDays: AnalyticsRequestOptions | number = {},
): Promise<ApiResponse<LicenseHistoryReport>> {

  const days =
    typeof daysOrOptions === "number"
      ? daysOrOptions
      : typeof optionsOrDays === "number"
        ? optionsOrDays
        : 90;

  const options =
    typeof daysOrOptions === "number"
      ? typeof optionsOrDays === "number"
        ? {}
        : optionsOrDays
      : daysOrOptions;

  if (
    typeof daysOrOptions === "number" &&
    typeof optionsOrDays === "number"
  ) {
    throw invalidQueryError();
  }

  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 90
  ) {
    throw invalidQueryError();
  }

  return requestAnalytics(
    "/dashboard/license-history",
    {
      signal: options.signal,
      params: { days },
    },
  );
}


/* =========================================
   Protected Department Usage
   ========================================= */

async function getDepartmentBreakdown(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DepartmentBreakdown>> {
  return requestAnalytics(
    "/dashboard/departments",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 09 - Detailed Department Adoption

   GET /api/v1/dashboard/department-adoption/detail

   Required role:
   Analytics.Admin

   Requires separate backend privacy
   persistence and release approval.

   Returns exact reported and active
   Copilot user counts for eligible
   department populations.

   No employee-level records, prompt
   counts or application metrics.

   Restricted responses use their own
   dedicated runtime validation schema.

   The frontend query layer must prevent
   requests from unauthorized sessions.

   Backend authorization remains authoritative.
   ========================================= */

async function getDepartmentAdoptionDetail(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DepartmentBreakdown>> {
  return requestAnalytics(
    "/dashboard/department-adoption/detail",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 10 - Protected Department Licenses

   GET /api/v1/dashboard/department-licenses

   Required role:
   Analytics.Reader or Analytics.Admin

   Standard privacy suppression remains
   enforced by the backend.
   ========================================= */

async function getDepartmentLicenseBreakdown(
  options: AnalyticsRequestOptions = {},
): Promise<
  ApiResponse<DepartmentLicenseBreakdown>
> {
  return requestAnalytics(
    "/dashboard/department-licenses",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 11 - Detailed Department Licenses

   GET /api/v1/dashboard/department-licenses/detail

   Required role:
   Analytics.Admin

   Requires approved backend privacy controls.

   This endpoint may return exact department
   license assignment counts, including
   smaller department populations.

   Uses its dedicated detailed inventory
   response schema.

   The frontend must not request this endpoint
   for Readers or unauthenticated sessions.

   Backend authorization remains authoritative.
   ========================================= */

async function getDepartmentLicenseDetail(
  options: AnalyticsRequestOptions = {},
): Promise<
  ApiResponse<DepartmentLicenseBreakdown>
> {
  return requestAnalytics(
    "/dashboard/department-licenses/detail",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 12 - Usage Summary

   GET /api/v1/usage/summary

   Supported optional filter:
   department_id

   Required role:
   Analytics.Reader or Analytics.Admin
   ========================================= */

async function getUsageSummary(
  query: UsageSummaryQuery = {},
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<UsageSummary>> {
  const validation =
    usageSummaryQuerySchema.safeParse(query);

  if (!validation.success) {
    throw invalidQueryError();
  }

  const departmentId =
    validation.data.department_id;

  return requestAnalytics(
    "/usage/summary",
    {
      signal: options.signal,

      params:
        departmentId === undefined
          ? {}
          : {
              department_id: departmentId,
            },
    },
  );
}

/* =========================================
   SECTION 13 - Cost Overview

   GET /api/v1/cost/overview

   Required role:
   Analytics.Admin

   Authorization is enforced by FastAPI.
   Financial values remain decimal strings.
   ========================================= */

async function getCostOverview(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<CostOverview>> {
  return requestAnalytics(
    "/cost/overview",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 14 - Department Cost Analytics

   GET /api/v1/cost/departments

   Required role:
   Analytics.Admin
   ========================================= */

async function getDepartmentCostBreakdown(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<DepartmentCostBreakdown>> {
  return requestAnalytics(
    "/cost/departments",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 15 - Recommendations

   GET /api/v1/recommendations

   Required role:
   Analytics.Reader or Analytics.Admin
   ========================================= */

async function getRecommendations(
  options: AnalyticsRequestOptions = {},
): Promise<ApiResponse<RecommendationReport>> {
  return requestAnalytics(
    "/recommendations",
    {
      signal: options.signal,
    },
  );
}

/* =========================================
   SECTION 16 - Public Analytics API
   ========================================= */

export const analyticsApi = Object.freeze({
  getDashboardOverview,

  getDashboardTrends,

  getLicenseHistory,

  getDataSources,

  getSeatOptimizationHistory,

  getDepartmentBreakdown,

  getDepartmentAdoptionDetail,

  getDepartmentLicenseBreakdown,

  getDepartmentLicenseDetail,

  getUsageSummary,

  getCostOverview,

  getDepartmentCostBreakdown,

  getRecommendations,
});

/* =========================================
   Security and Privacy Notes

   - No direct Microsoft Graph requests.
   - No credentials stored in this service.
   - No authentication bypass.
   - No automatic fallback to mock data.
   - No raw backend error exposure.
   - No automatic null-to-zero conversion.
   - No unsupported reporting filters.
   - No automatic financial conversions.
   - No employee-level leaderboard requests.
   - Separate protected and detailed
     department license endpoints.
   - Separate protected department usage
     and restricted adoption endpoints.
   - Dedicated runtime response schemas
     for restricted analytics.
   - Detailed department adoption requires
     administrator authorization and
     separate backend privacy approval.
   - Detailed inventory requires administrator
     authorization and backend privacy approval.

   Request caching and retry policies are
   managed by the TanStack Query layer.

   Restricted analytics must not be persisted
   in browser storage or shared across
   authenticated user sessions.

   Backend authorization and privacy release
   controls remain authoritative.
   ========================================= */
