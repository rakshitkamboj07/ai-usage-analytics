/* ============================================================
   AI Usage Pulse
   Administration API Service

   Responsibilities
   - Administrator access verification
   - Administration overview retrieval
   - Backend response validation
   - Preview session integration
   - Request cancellation
   - Controlled error handling

   Authentication is managed by the existing API client.
   ============================================================ */

import {
  apiClient,
  ApiClientError,
} from "./apiClient";

import {
  isPreviewEnabled,
  isAdminOverviewPreviewEnabled,
} from "./previewSession";

import {
  adminAccessSchema,
  adminOverviewSchema,
} from "../schemas/admin.schema";

import type {
  AdminAccess,
  AdminOverview,
} from "../schemas/admin.schema";

import type {
  ApiResponse,
  ApiResponseMetadata,
} from "../types/api";


/* ============================================================
   SECTION 01 - Administration API Endpoints
   ============================================================ */

const ADMIN_ACCESS_ENDPOINT =
  "/admin/access";

const ADMIN_OVERVIEW_ENDPOINT =
  "/admin/overview";


/* ============================================================
   SECTION 02 - Request Configuration
   ============================================================ */

export interface AdminRequestOptions {
  readonly signal?: AbortSignal;
}


/* ============================================================
   SECTION 03 - Invalid Response Protection

   Backend response details and raw validation errors
   must not be exposed through application messages.
   ============================================================ */

function invalidAdminResponseError(
  metadata: ApiResponseMetadata,
): ApiClientError {
  return new ApiClientError({
    code: "INVALID_RESPONSE",

    message:
      "The administration service returned an invalid response.",

    status: metadata.status,

    requestId: metadata.requestId,

    retryable: false,

    retryAfterSeconds: null,
  });
}


/* ============================================================
   SECTION 04 - Preview Request Protection

   Local development preview does not establish a
   production administrator identity.
   ============================================================ */

function restrictedAdminRequestError():
  ApiClientError {

  return new ApiClientError({
    code: "VALIDATION_ERROR",

    message:
      "This administration request is unavailable in the current session.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}


/* ============================================================
   SECTION 05 - Administrator Access Verification

   GET /api/v1/admin/access

   Production authentication only.

   The backend independently validates the authenticated
   administrator role.

   Local preview must never simulate production
   administrator authorization.
   ============================================================ */

async function getAdminAccess(
  options: AdminRequestOptions = {},
): Promise<ApiResponse<AdminAccess>> {

  if (isPreviewEnabled()) {
    throw restrictedAdminRequestError();
  }

  const response = await apiClient.get(
    ADMIN_ACCESS_ENDPOINT,
    {
      ...(options.signal
        ? {
            signal: options.signal,
          }
        : {}),
    },
  );

  const validation =
    adminAccessSchema.safeParse(
      response.data,
    );

  if (!validation.success) {
    throw invalidAdminResponseError(
      response.metadata,
    );
  }

  return {
    data: validation.data,

    metadata: response.metadata,
  };
}


/* ============================================================
   SECTION 06 - Administration Overview

   GET /api/v1/admin/overview

   Provides:
   - Database connectivity
   - Historical synchronization statistics
   - Last 24-hour execution statistics
   - Synchronization performance
   - Dataset freshness
   - Automation schedule availability
   - Processing counter availability
   - Recent synchronization history

   Local preview requires its own explicit configuration.
   Backend authorization remains mandatory.
   ============================================================ */

async function getAdminOverview(
  options: AdminRequestOptions = {},
): Promise<ApiResponse<AdminOverview>> {

  if (
    isPreviewEnabled() &&
    !isAdminOverviewPreviewEnabled()
  ) {
    throw restrictedAdminRequestError();
  }

  const response = await apiClient.get(
    ADMIN_OVERVIEW_ENDPOINT,
    {
      ...(options.signal
        ? {
            signal: options.signal,
          }
        : {}),
    },
  );

  const validation =
    adminOverviewSchema.safeParse(
      response.data,
    );

  if (!validation.success) {
    throw invalidAdminResponseError(
      response.metadata,
    );
  }

  return {
    data: validation.data,

    metadata: response.metadata,
  };
}


/* ============================================================
   SECTION 07 - Public Administration API Service
   ============================================================ */

export const adminApi = Object.freeze({
  getAdminAccess,

  getAdminOverview,
});


/* ============================================================
   SECTION 08 - Exported Service Type
   ============================================================ */

export type AdminApi = typeof adminApi;


/* ============================================================
   SECURITY AND IMPLEMENTATION NOTES
   ============================================================

   - Existing centralized API client reused.
   - Backend authorization remains authoritative.
   - No administrator impersonation.
   - No direct Microsoft Graph requests.
   - No database connections from the frontend.
   - No access tokens stored in this service.
   - No localStorage or sessionStorage usage.
   - No hardcoded API credentials.
   - No hardcoded operational metrics.
   - No fabricated fallback dashboard data.
   - Request cancellation supported.
   - API response metadata preserved.
   - Zod response validation enforced.
   - Unavailable metrics remain null.
   - Invalid response details are not exposed.
   - No administrative write operations.
   - Local preview access verification is restricted.
   - Production administrator authorization is separate.

   ============================================================ */