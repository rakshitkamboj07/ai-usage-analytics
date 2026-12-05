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

const responseSchemas: AnalyticsSchemaRegistry = {
  ...analyticsResponseSchemas,
  "/dashboard/department-licenses/detail":
    analyticsResponseSchemas["/dashboard/department-licenses"],
};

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
   SECTION 08 - Department Usage

   GET /api/v1/dashboard/departments

   Required role:
   Analytics.Reader or Analytics.Admin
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
   SECTION 09 - Protected Department Licenses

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
   SECTION 10 - Detailed Department Licenses

   GET /api/v1/dashboard/department-licenses/detail

   Required role:
   Analytics.Admin

   Requires approved backend privacy controls.

   This endpoint may return exact department
   license assignment counts, including
   smaller department populations.

   The frontend must not request this endpoint
   for Readers or unauthenticated sessions.

   Backend authorization remains authoritative.
   ========================================= */

async function getDepartmentLicenseDetail(
  options: AnalyticsRequestOptions = {},
): Promise<
  ApiResponse<DepartmentLicenseBreakdown>
> {
  const response = await apiClient.get(
    "/dashboard/department-licenses/detail",
    {
      signal: options.signal,
    },
  );

  const validation = responseSchemas[
    "/dashboard/department-licenses"
  ].safeParse(response.data);

  if (!validation.success) {
    throw invalidResponseError(
      response.metadata.status,
      response.metadata.requestId,
    );
  }

  return {
    data: validation.data as DepartmentLicenseBreakdown,
    metadata: response.metadata,
  };
}

/* =========================================
   SECTION 11 - Usage Summary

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
   SECTION 12 - Cost Overview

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
   SECTION 13 - Department Cost Analytics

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
   SECTION 14 - Recommendations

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
   SECTION 15 - Public Analytics API
   ========================================= */

export const analyticsApi = Object.freeze({
  getDashboardOverview,

  getDashboardTrends,

  getDepartmentBreakdown,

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
   - Detailed inventory requires administrator
     authorization and backend privacy approval.

   Request caching and retry policies are
   managed by the TanStack Query layer.

   Detailed inventory must not be persisted
   in browser storage or shared across
   authenticated user sessions.

   Backend authorization and privacy release
   controls remain authoritative.
   ========================================= */