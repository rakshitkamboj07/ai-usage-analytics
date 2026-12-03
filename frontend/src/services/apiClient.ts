
import axios from "axios";

import type {
  AxiosInstance,
  AxiosResponse,
} from "axios";

import type {
  ApiError,
  ApiErrorCode,
  ApiRequestOptions,
  ApiResponse,
} from "../types/api";

import {
  isPreviewEnabled,
  getPreviewAuthorization,
} from "./previewSession";

/* =========================================
   AI Usage Pulse - Central API Client
   ========================================= */

const REQUEST_TIMEOUT_MS = 30_000;

const MAX_RETRY_AFTER_SECONDS = 300;

const PREVIEW_API_BASE_URL =
  "http://127.0.0.1:8001/api/v1";

/* =========================================
   Safe API Error
   ========================================= */

export class ApiClientError
  extends Error
  implements ApiError
{
  readonly code: ApiErrorCode;
  readonly status: number | null;
  readonly requestId: string | null;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;

  constructor(error: ApiError) {
    super(error.message);

    this.name = "ApiClientError";
    this.code = error.code;
    this.status = error.status;
    this.requestId = error.requestId;
    this.retryable = error.retryable;
    this.retryAfterSeconds =
      error.retryAfterSeconds;
  }
}

/* =========================================
   Configuration and Authorization Errors
   ========================================= */

function configurationError(): ApiClientError {
  return new ApiClientError({
    code: "CONFIGURATION_ERROR",
    message: "The API configuration is invalid.",
    status: null,
    requestId: null,
    retryable: false,
    retryAfterSeconds: null,
  });
}

function previewAuthorizationError(): ApiClientError {
  return new ApiClientError({
    code: "UNAUTHENTICATED",
    message:
      "A valid local preview session is required.",
    status: null,
    requestId: null,
    retryable: false,
    retryAfterSeconds: null,
  });
}

/* =========================================
   Backend URL Validation
   ========================================= */

function resolveApiBaseUrl(): string {
  if (isPreviewEnabled()) {
    return PREVIEW_API_BASE_URL;
  }

  const configuredUrl =
    import.meta.env.VITE_API_BASE_URL;

  if (
    typeof configuredUrl !== "string" ||
    configuredUrl.trim().length === 0
  ) {
    throw configurationError();
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(configuredUrl.trim());
  } catch {
    throw configurationError();
  }

  const isLocalhost =
    parsedUrl.hostname === "localhost" ||
    parsedUrl.hostname === "127.0.0.1" ||
    parsedUrl.hostname === "[::1]";

  const allowsLocalHttp =
    import.meta.env.DEV &&
    isLocalhost &&
    parsedUrl.protocol === "http:";

  if (
    parsedUrl.protocol !== "https:" &&
    !allowsLocalHttp
  ) {
    throw configurationError();
  }

  if (
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw configurationError();
  }

  const normalizedPath =
    parsedUrl.pathname.replace(/\/+$/, "");

  if (normalizedPath !== "/api/v1") {
    throw configurationError();
  }

  const baseUrl =
    `${parsedUrl.origin}${normalizedPath}`;

  if (baseUrl === PREVIEW_API_BASE_URL) {
    throw configurationError();
  }

  return baseUrl;
}

/* =========================================
   Endpoint Path Validation
   ========================================= */

function validateEndpointPath(
  endpoint: string,
): void {
  const validPath =
    /^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/;

  if (!validPath.test(endpoint)) {
    throw configurationError();
  }
}

/* =========================================
   Axios Instance
   ========================================= */

let apiInstance: AxiosInstance | null = null;

let currentBaseUrl: string | null = null;

function getApiInstance(
  baseUrl: string,
): AxiosInstance {
  if (
    apiInstance !== null &&
    currentBaseUrl === baseUrl
  ) {
    return apiInstance;
  }

  apiInstance = axios.create({
    baseURL: baseUrl,

    timeout: REQUEST_TIMEOUT_MS,

    withCredentials: false,

    allowAbsoluteUrls: false,

    responseType: "json",

    transitional: {
      silentJSONParsing: false,
      forcedJSONParsing: true,
      clarifyTimeoutError: true,
    },

    headers: {
      Accept: "application/json",
    },

    validateStatus: (status) =>
      status >= 200 && status < 300,
  });

  currentBaseUrl = baseUrl;

  return apiInstance;
}

/* =========================================
   Request ID Validation
   ========================================= */

function normalizeRequestId(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  return uuidPattern.test(value)
    ? value
    : null;
}

/* =========================================
   Retry-After Header
   ========================================= */

function parseRetryAfter(
  value: unknown,
): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalizedValue = value.trim();

  if (/^\d+$/.test(normalizedValue)) {
    const seconds = Number(normalizedValue);

    if (!Number.isSafeInteger(seconds)) {
      return null;
    }

    return Math.min(
      seconds,
      MAX_RETRY_AFTER_SECONDS,
    );
  }

  const timestamp = Date.parse(normalizedValue);

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const seconds = Math.max(
    0,
    Math.ceil((timestamp - Date.now()) / 1000),
  );

  return Math.min(
    seconds,
    MAX_RETRY_AFTER_SECONDS,
  );
}

/* =========================================
   HTTP Status Classification
   ========================================= */

interface ErrorClassification {
  readonly code: ApiErrorCode;
  readonly message: string;
  readonly retryable: boolean;
}

function classifyHttpStatus(
  status: number,
): ErrorClassification {
  switch (status) {
    case 400:
      return {
        code: "BAD_REQUEST",
        message: "The API request is invalid.",
        retryable: false,
      };

    case 401:
      return {
        code: "UNAUTHENTICATED",
        message:
          "Authentication is required to access analytics.",
        retryable: false,
      };

    case 403:
      return {
        code: "FORBIDDEN",
        message:
          "You do not have permission to access this resource.",
        retryable: false,
      };

    case 404:
      return {
        code: "NOT_FOUND",
        message:
          "The requested resource was not found.",
        retryable: false,
      };

    case 405:
      return {
        code: "METHOD_NOT_ALLOWED",
        message:
          "The requested operation is not supported.",
        retryable: false,
      };

    case 408:
      return {
        code: "TIMEOUT",
        message: "The request timed out.",
        retryable: true,
      };

    case 409:
      return {
        code: "CONFLICT",
        message:
          "The request conflicts with the current resource state.",
        retryable: false,
      };

    case 422:
      return {
        code: "VALIDATION_ERROR",
        message:
          "The request parameters are invalid.",
        retryable: false,
      };

    case 429:
      return {
        code: "RATE_LIMITED",
        message:
          "Too many requests. Please try again later.",
        retryable: true,
      };

    case 501:
      return {
        code: "METHOD_NOT_ALLOWED",
        message:
          "This analytics operation is not currently supported.",
        retryable: false,
      };

    case 502:
    case 504:
      return {
        code: "SERVICE_UNAVAILABLE",
        message:
          "The analytics service is temporarily unavailable.",
        retryable: true,
      };

    case 503:
      return {
        code: "SERVICE_UNAVAILABLE",
        message:
          "Analytics data is currently unavailable.",
        retryable: false,
      };

    default:
      if (status >= 500 && status <= 599) {
        return {
          code: "SERVER_ERROR",
          message:
            "The server could not complete the request.",
          retryable: false,
        };
      }

      return {
        code: "UNKNOWN_ERROR",
        message:
          "The request could not be completed.",
        retryable: false,
      };
  }
}

/* =========================================
   Normalize API Errors

   Never expose raw request configuration,
   authorization headers or server traces.
   ========================================= */

export function normalizeApiError(
  error: unknown,
): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new ApiClientError({
      code: "REQUEST_CANCELLED",
      message: "The request was cancelled.",
      status: null,
      requestId: null,
      retryable: false,
      retryAfterSeconds: null,
    });
  }

  if (axios.isAxiosError(error)) {
    const response = error.response;

    if (response) {
      const status = response.status;

      const classification =
        classifyHttpStatus(status);

      return new ApiClientError({
        ...classification,

        status,

        requestId: normalizeRequestId(
          response.headers["x-request-id"],
        ),

        retryAfterSeconds: parseRetryAfter(
          response.headers["retry-after"],
        ),
      });
    }

    if (
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    ) {
      return new ApiClientError({
        code: "TIMEOUT",
        message:
          "The analytics request timed out.",
        status: null,
        requestId: null,
        retryable: true,
        retryAfterSeconds: null,
      });
    }

    if (error.code === "ERR_NETWORK") {
      return new ApiClientError({
        code: "NETWORK_ERROR",
        message:
          "Unable to connect to the analytics service.",
        status: null,
        requestId: null,
        retryable: true,
        retryAfterSeconds: null,
      });
    }

    if (error.code === "ERR_BAD_RESPONSE") {
      return new ApiClientError({
        code: "INVALID_RESPONSE",
        message:
          "The server returned an invalid response.",
        status: null,
        requestId: null,
        retryable: false,
        retryAfterSeconds: null,
      });
    }
  }

  return new ApiClientError({
    code: "UNKNOWN_ERROR",
    message:
      "An unexpected request error occurred.",
    status: null,
    requestId: null,
    retryable: false,
    retryAfterSeconds: null,
  });
}

/* =========================================
   Response Metadata
   ========================================= */

function normalizeResponse(
  response: AxiosResponse<unknown>,
): ApiResponse<unknown> {
  return {
    data: response.data,

    metadata: {
      status: response.status,

      requestId: normalizeRequestId(
        response.headers["x-request-id"],
      ),
    },
  };
}

/* =========================================
   Preview Authorization

   Authorization is generated per request.
   Tokens are never assigned to Axios
   global or instance defaults.
   ========================================= */

function resolveAuthorizationHeaders(
  baseUrl: string,
  endpoint: string,
): Record<string, string> {
  if (!isPreviewEnabled()) {
    return {};
  }

  if (baseUrl !== PREVIEW_API_BASE_URL) {
    throw configurationError();
  }

  try {
    return {
      Authorization: getPreviewAuthorization(
        baseUrl,
        endpoint,
      ),
    };
  } catch {
    throw previewAuthorizationError();
  }
}

/* =========================================
   Central GET Request
   ========================================= */

async function get(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<unknown>> {
  try {
    validateEndpointPath(endpoint);

    const baseUrl = resolveApiBaseUrl();

    const headers =
      resolveAuthorizationHeaders(
        baseUrl,
        endpoint,
      );

    const response =
      await getApiInstance(baseUrl).get<unknown>(
        endpoint,
        {
          params: options.params,
          signal: options.signal,
          headers,
        },
      );

    return normalizeResponse(response);
  } catch (error: unknown) {
    throw normalizeApiError(error);
  }
}

/* =========================================
   Public API Client

   Analytics endpoints remain read-only.
   ========================================= */

export const apiClient = Object.freeze({
  get,
});
