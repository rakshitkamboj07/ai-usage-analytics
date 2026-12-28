import {
  apiClient,
  ApiClientError,
} from "./apiClient";

import {
  costCentresOverviewSchema,
  departmentEmployeesSchema,
  costCentresOverviewQuerySchema,
  departmentEmployeesQuerySchema,
} from "../schemas/costCentres.schema";

import type {
  ApiResponse,
  ApiResponseMetadata,
} from "../types/api";

import type {
  CostCentresOverview,
  DepartmentEmployees,
  ReportingPeriod,
} from "../pages/cost-centres/costCentres.types";

/* =========================================
   AI Usage Pulse
   Cost Centres API Service

   Responsibilities
   - Department inventory requests
   - Employee directory requests
   - Request parameter validation
   - Response schema validation
   - Request cancellation
   - Safe error handling

   Authentication is handled centrally
   by the existing API client.
   ========================================= */

/* =========================================
   01. API Endpoints
   ========================================= */

const COST_CENTRES_OVERVIEW_ENDPOINT =
  "/cost-centres/overview";

const COST_CENTRES_DEPARTMENTS_ENDPOINT =
  "/cost-centres/departments";

/* =========================================
   02. Request Options
   ========================================= */

export interface CostCentreRequestOptions {
  readonly signal?: AbortSignal;
}

/* =========================================
   03. Invalid Request Error
   ========================================= */

function invalidRequestError(): ApiClientError {
  return new ApiClientError({
    code: "VALIDATION_ERROR",

    message:
      "The Cost Centres request contains invalid parameters.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}

/* =========================================
   04. Invalid Response Error

   Raw employee information and validation
   details are excluded from errors.
   ========================================= */

function invalidResponseError(
  metadata: ApiResponseMetadata,
): ApiClientError {
  return new ApiClientError({
    code: "INVALID_RESPONSE",

    message:
      "The Cost Centres service returned an invalid response.",

    status: metadata.status,

    requestId: metadata.requestId,

    retryable: false,

    retryAfterSeconds: null,
  });
}

/* =========================================
   05. Department Employee Endpoint
   ========================================= */

function buildEmployeeEndpoint(
  departmentId: number,
): string {
  if (
    !Number.isSafeInteger(departmentId) ||
    departmentId <= 0
  ) {
    throw invalidRequestError();
  }

  return (
    `${COST_CENTRES_DEPARTMENTS_ENDPOINT}` +
    `/${departmentId}/employees`
  );
}

/* =========================================
   06. Cost Centres Overview

   GET /api/v1/cost-centres/overview

   Supported reporting periods
   - D7
   - D28
   - D90
   ========================================= */

async function getCostCentresOverview(
  period: ReportingPeriod = "D90",
  options: CostCentreRequestOptions = {},
): Promise<ApiResponse<CostCentresOverview>> {
  const queryValidation =
    costCentresOverviewQuerySchema.safeParse({
      period,
    });

  if (!queryValidation.success) {
    throw invalidRequestError();
  }

  const response = await apiClient.get(
    COST_CENTRES_OVERVIEW_ENDPOINT,
    {
      params: {
        period: queryValidation.data.period,
      },

      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  const validation =
    costCentresOverviewSchema.safeParse(
      response.data,
    );

  if (!validation.success) {
    throw invalidResponseError(
      response.metadata,
    );
  }

  if (
    validation.data.period_code !==
    queryValidation.data.period
  ) {
    throw invalidResponseError(
      response.metadata,
    );
  }

  return {
    data: validation.data,

    metadata: response.metadata,
  };
}

/* =========================================
   07. Department Employee Directory

   GET /api/v1/cost-centres/departments/
       {department_id}/employees

   Employee information is requested
   for a selected department only.
   ========================================= */

async function getDepartmentEmployees(
  departmentId: number,
  period: ReportingPeriod = "D90",
  options: CostCentreRequestOptions = {},
): Promise<ApiResponse<DepartmentEmployees>> {
  const queryValidation =
    departmentEmployeesQuerySchema.safeParse({
      department_id: departmentId,

      period,
    });

  if (!queryValidation.success) {
    throw invalidRequestError();
  }

  const validatedDepartmentId =
    queryValidation.data.department_id;

  const validatedPeriod =
    queryValidation.data.period;

  const endpoint = buildEmployeeEndpoint(
    validatedDepartmentId,
  );

  const response = await apiClient.get(
    endpoint,
    {
      params: {
        period: validatedPeriod,
      },

      ...(options.signal
        ? { signal: options.signal }
        : {}),
    },
  );

  const validation =
    departmentEmployeesSchema.safeParse(
      response.data,
    );

  if (!validation.success) {
    throw invalidResponseError(
      response.metadata,
    );
  }

  const employeeReport = validation.data;

  /*
   * Confirm the response belongs to the
   * department that was requested.
   */

  if (
    employeeReport.department_id !==
    validatedDepartmentId
  ) {
    throw invalidResponseError(
      response.metadata,
    );
  }

  /*
   * Confirm the reporting period matches
   * the requested period.
   */

  if (
    employeeReport.period_code !==
    validatedPeriod
  ) {
    throw invalidResponseError(
      response.metadata,
    );
  }

  return {
    data: employeeReport,

    metadata: response.metadata,
  };
}

/* =========================================
   08. Public Cost Centres API
   ========================================= */

export const costCentresApi = Object.freeze({
  getCostCentresOverview,

  getDepartmentEmployees,
});