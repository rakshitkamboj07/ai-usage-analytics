import { z } from "zod";

import {
  apiClient,
  ApiClientError,
} from "./apiClient";

import type {
  ApiResponse,
  ApiResponseMetadata,
} from "../types/api";

import {
  copilotStudioEnvironmentScopeSchema,
  copilotStudioConversationModeSchema,
  parseCopilotStudioDashboardResponse,
  parseCopilotStudioSnapshotStatusResponse,
} from "../schemas/copilotStudioDashboard.schema";

import type {
  CopilotStudioDashboardResponse,
  CopilotStudioSnapshotStatusResponse,
  CopilotStudioEnvironmentScope,
  CopilotStudioConversationMode,
} from "../schemas/copilotStudioDashboard.schema";


/* ============================================================
   SECTION 01 - API Endpoints
   ============================================================ */

export const COPILOT_STUDIO_DASHBOARD_ENDPOINT =
  "/copilot-studio/analytics";

export const COPILOT_STUDIO_SNAPSHOT_STATUS_ENDPOINT =
  "/copilot-studio/analytics/snapshot-status";


/* ============================================================
   SECTION 02 - Reporting Defaults
   ============================================================ */

export const DEFAULT_STUDIO_REPORTING_DAYS = 28;

export const DEFAULT_STUDIO_ENVIRONMENT =
  "ALL" as const;

export const DEFAULT_STUDIO_CONVERSATION_MODE =
  "business" as const;


/* ============================================================
   SECTION 03 - Request Types
   ============================================================ */

export interface CopilotStudioDashboardFilters {

  readonly days?: number;

  readonly environment?: CopilotStudioEnvironmentScope;

  readonly mode?: CopilotStudioConversationMode;
}


export interface CopilotStudioSnapshotFilters {

  readonly environment?: CopilotStudioEnvironmentScope;

  readonly mode?: CopilotStudioConversationMode;
}


export interface CopilotStudioRequestOptions {

  readonly signal?: AbortSignal;
}


/* ============================================================
   SECTION 04 - Dashboard Request Validation
   ============================================================ */

export const copilotStudioDashboardQuerySchema =
  z.object({

    days: z
      .number()
      .int()
      .min(1)
      .max(90)
      .default(
        DEFAULT_STUDIO_REPORTING_DAYS,
      ),

    environment:
      copilotStudioEnvironmentScopeSchema.default(
        DEFAULT_STUDIO_ENVIRONMENT,
      ),

    mode:
      copilotStudioConversationModeSchema.default(
        DEFAULT_STUDIO_CONVERSATION_MODE,
      ),

  }).strict();


/* ============================================================
   SECTION 05 - Snapshot Query Validation
   ============================================================ */

export const copilotStudioSnapshotQuerySchema =
  z.object({

    environment:
      copilotStudioEnvironmentScopeSchema.default(
        DEFAULT_STUDIO_ENVIRONMENT,
      ),

    mode:
      copilotStudioConversationModeSchema.default(
        DEFAULT_STUDIO_CONVERSATION_MODE,
      ),

  }).strict();


/* ============================================================
   SECTION 06 - Validated Filter Types
   ============================================================ */

export type CopilotStudioValidatedFilters =
  z.infer<
    typeof copilotStudioDashboardQuerySchema
  >;

export type CopilotStudioValidatedSnapshotFilters =
  z.infer<
    typeof copilotStudioSnapshotQuerySchema
  >;


/* ============================================================
   SECTION 07 - Safe Request Errors
   ============================================================ */

function invalidRequestError(): ApiClientError {

  return new ApiClientError({

    code: "VALIDATION_ERROR",

    message:
      "The Copilot Studio request contains invalid filters.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}


/* ============================================================
   SECTION 08 - Safe Response Errors

   Raw analytics, employee information and transcript
   data must never appear in frontend error messages.
   ============================================================ */

function invalidResponseError(

  metadata: ApiResponseMetadata,

): ApiClientError {

  return new ApiClientError({

    code: "INVALID_RESPONSE",

    message:
      "Copilot Studio returned an invalid analytics response.",

    status: metadata.status,

    requestId: metadata.requestId,

    retryable: false,

    retryAfterSeconds: null,
  });
}


/* ============================================================
   SECTION 09 - Dashboard Filter Normalization
   ============================================================ */

export function normalizeCopilotStudioFilters(

  filters: CopilotStudioDashboardFilters = {},

): CopilotStudioValidatedFilters {

  const result =
    copilotStudioDashboardQuerySchema.safeParse(
      filters,
    );

  if (!result.success) {

    throw invalidRequestError();
  }

  return result.data;
}


/* ============================================================
   SECTION 10 - Snapshot Filter Normalization
   ============================================================ */

export function normalizeCopilotStudioSnapshotFilters(

  filters: CopilotStudioSnapshotFilters = {},

): CopilotStudioValidatedSnapshotFilters {

  const result =
    copilotStudioSnapshotQuerySchema.safeParse(
      filters,
    );

  if (!result.success) {

    throw invalidRequestError();
  }

  return result.data;
}


/* ============================================================
   SECTION 11 - Dashboard Response Scope Validation
   ============================================================ */

function validateDashboardScope(

  data: CopilotStudioDashboardResponse,

  filters: CopilotStudioValidatedFilters,

  metadata: ApiResponseMetadata,

): void {

  if (
    data.environment_scope !==
    filters.environment
  ) {

    throw invalidResponseError(
      metadata,
    );
  }

  if (
    data.mode !== filters.mode
  ) {

    throw invalidResponseError(
      metadata,
    );
  }
}


/* ============================================================
   SECTION 12 - Snapshot Response Scope Validation
   ============================================================ */

function validateSnapshotScope(

  data: CopilotStudioSnapshotStatusResponse,

  filters: CopilotStudioValidatedSnapshotFilters,

  metadata: ApiResponseMetadata,

): void {

  if (!data.data_available) {

    return;
  }

  if (
    data.environment_scope !==
    filters.environment
  ) {

    throw invalidResponseError(
      metadata,
    );
  }

  if (
    data.mode !== filters.mode
  ) {

    throw invalidResponseError(
      metadata,
    );
  }

  if (
    data.sync_run_id === null ||
    data.sync_run_id === undefined ||
    data.sync_run_id <= 0 ||
    !data.last_sync_at
  ) {

    throw invalidResponseError(
      metadata,
    );
  }

  if (
    !data.period_start ||
    !data.period_end ||
    Date.parse(data.period_start) >=
      Date.parse(data.period_end)
  ) {

    throw invalidResponseError(
      metadata,
    );
  }
}


/* ============================================================
   SECTION 13 - Get Complete Copilot Studio Dashboard

   GET /api/v1/copilot-studio/analytics

   Includes:

   - Agent inventory
   - Components and topics
   - Conversation analytics
   - Employee-level analytics
   - Department analytics
   - Token usage
   - Estimated USD and INR costs

   Authentication is managed by the central API client.
   ============================================================ */

async function getDashboard(

  filters: CopilotStudioDashboardFilters = {},

  options: (CopilotStudioRequestOptions) & { forceRefresh?: boolean } = {},

): Promise<
  ApiResponse<CopilotStudioDashboardResponse>
> {

  const validatedFilters =
    normalizeCopilotStudioFilters(
      filters,
    );

  const response = await apiClient.get(

    COPILOT_STUDIO_DASHBOARD_ENDPOINT,

    {

      params: {
        ...(
          {

        days:
          validatedFilters.days,

        environment:
          validatedFilters.environment,

        mode:
          validatedFilters.mode,
      }
        ),
        /* copilot-studio-cache-refresh */
        ...(options?.forceRefresh === true
          ? { refresh: true }
          : {}),
      },

      ...(options.signal

        ? {
            signal: options.signal,
          }

        : {}),
    },
  );

  let data: CopilotStudioDashboardResponse;

  try {

    data =
      parseCopilotStudioDashboardResponse(
        response.data,
      );

  } catch {

    throw invalidResponseError(
      response.metadata,
    );
  }

  validateDashboardScope(

    data,

    validatedFilters,

    response.metadata,
  );

  return {

    data,

    metadata:
      response.metadata,
  };
}


/* ============================================================
   SECTION 14 - Get Latest Snapshot Status

   GET /api/v1/copilot-studio/analytics/snapshot-status

   This endpoint reports database synchronization
   metadata separately from live dashboard data.
   ============================================================ */

async function getSnapshotStatus(

  filters: CopilotStudioSnapshotFilters = {},

  options: CopilotStudioRequestOptions = {},

): Promise<
  ApiResponse<CopilotStudioSnapshotStatusResponse>
> {

  const validatedFilters =
    normalizeCopilotStudioSnapshotFilters(
      filters,
    );

  const response = await apiClient.get(

    COPILOT_STUDIO_SNAPSHOT_STATUS_ENDPOINT,

    {

      params: {

        environment:
          validatedFilters.environment,

        mode:
          validatedFilters.mode,
      },

      ...(options.signal

        ? {
            signal: options.signal,
          }

        : {}),
    },
  );

  let data: CopilotStudioSnapshotStatusResponse;

  try {

    data =
      parseCopilotStudioSnapshotStatusResponse(
        response.data,
      );

  } catch {

    throw invalidResponseError(
      response.metadata,
    );
  }

  validateSnapshotScope(

    data,

    validatedFilters,

    response.metadata,
  );

  return {

    data,

    metadata:
      response.metadata,
  };
}


/* ============================================================
   SECTION 15 - Public API Service
   ============================================================ */

export const copilotStudioDashboardApi = {

  getDashboard,

  getSnapshotStatus,
};


/* ============================================================
   SECTION 16 - Public API Service Type
   ============================================================ */

export type CopilotStudioDashboardApi =
  typeof copilotStudioDashboardApi;