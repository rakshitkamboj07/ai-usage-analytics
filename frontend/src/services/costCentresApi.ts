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

import {
  apiClient as employeeSearchClient,
} from "./apiClient";

import {
  employeeSearchRequestSchema,
  employeeSearchResponseSchema,
} from "../schemas/costCentres.schema";

import type {
  EmployeeSearchResponse,
} from "../schemas/costCentres.schema";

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
  requestedEmployeeId: string | null = null,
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

  // Validate the employee identity before requesting a profile.

  if (
    requestedEmployeeId !== null &&
    (
      typeof requestedEmployeeId !== "string" ||
      requestedEmployeeId.length < 1 ||
      requestedEmployeeId.length > 128 ||
      /\s/.test(requestedEmployeeId)
    )
  ) {
    throw invalidRequestError();
  }

  const endpoint = buildEmployeeEndpoint(
    validatedDepartmentId,
  );

  const response = await apiClient.get(
    endpoint,
    {
      params: {
        period: validatedPeriod,

        ...(requestedEmployeeId !== null
          ? {
              employee_id: requestedEmployeeId,
            }
          : {}),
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

  // An individual profile request must return exactly
  // one matching employee.

  if (
    requestedEmployeeId !== null &&
    (
      employeeReport.employees.length !== 1 ||
      employeeReport.employees[0]?.employee_id !==
        requestedEmployeeId
    )
  ) {
    throw invalidResponseError(
      response.metadata,
    );
  }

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

/* ============================================================
   Global Employee Search Configuration
   ============================================================ */

const EMPLOYEE_SEARCH_ENDPOINT =
  "/cost-centres/departments/employees/search";


/* ============================================================
   Employee Search Request Options
   ============================================================ */

export interface EmployeeSearchOptions {

  readonly signal?: AbortSignal;

}


/* ============================================================
   Global Employee Search API

   - Cross-department employee search
   - Minimum two-character search
   - Maximum 100-character query
   - Maximum 20 employee results
   - Centralized authentication
   - Request cancellation
   - Runtime response validation
   ============================================================ */

export async function searchEmployees(
  query: string,
  options: EmployeeSearchOptions = {},
): Promise<EmployeeSearchResponse> {

  /* ----------------------------------------------------------
     01. Normalize Search Input
     ---------------------------------------------------------- */

  const normalizedQuery = query
    .trim()
    .replace(/\s+/g, " ");


  /* ----------------------------------------------------------
     02. Prevent Unnecessary Requests
     ---------------------------------------------------------- */

  if (normalizedQuery.length < 2) {

    return {
      results: [],
      total_results: 0,
    };

  }


  /* ----------------------------------------------------------
     03. Validate Search Request
     ---------------------------------------------------------- */

  const request =
    employeeSearchRequestSchema.parse({
      query: normalizedQuery,
    });


  /* ----------------------------------------------------------
     04. Check Request Cancellation
     ---------------------------------------------------------- */

  if (options.signal?.aborted) {

    throw new DOMException(
      "Employee search cancelled.",
      "AbortError",
    );

  }


  /* ----------------------------------------------------------
     05. Execute Authenticated Search
     ---------------------------------------------------------- */

  const response =
    await employeeSearchClient.post(
      EMPLOYEE_SEARCH_ENDPOINT,
      request,
      options.signal
        ? {
            signal: options.signal,
          }
        : {},
    );


  /* ----------------------------------------------------------
     06. Ignore Cancelled Responses
     ---------------------------------------------------------- */

  if (options.signal?.aborted) {

    throw new DOMException(
      "Employee search cancelled.",
      "AbortError",
    );

  }


  /* ----------------------------------------------------------
     07. Validate Employee Search Response
     ---------------------------------------------------------- */

  const validatedResponse =
    employeeSearchResponseSchema.safeParse(
      response.data,
    );

  if (!validatedResponse.success) {

    throw new Error(
      "Employee search returned an invalid response.",
    );

  }


  /* ----------------------------------------------------------
     08. Return Validated Employee Results
     ---------------------------------------------------------- */

  return validatedResponse.data;

}