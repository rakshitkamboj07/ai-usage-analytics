import {
  isAzureSsoProduction,
  getAzureApiBaseUrl,
  hasVerifiedAzureAdmin,
  invalidateAzureAdministrator,
} from "./azureSso";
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

/* ============================================================
   SECTION 01 - Central API Configuration
   ============================================================ */

const REQUEST_TIMEOUT_MS = 30_000;

const COPILOT_STUDIO_TIMEOUT_MS = 180_000;

const EXPORT_TIMEOUT_MS = 120_000;

const MAX_RETRY_AFTER_SECONDS = 300;

const PREVIEW_API_BASE_URL =
  "http://127.0.0.1:8001/api/v1";

/* ============================================================
   SECTION 02 - Binary Download Contract
   ============================================================ */

export interface ApiBinaryResponse {
  readonly data: Blob;

  readonly contentType: string;

  readonly contentDisposition: string | null;

  readonly metadata: {
    readonly status: number;
    readonly requestId: string | null;
  };
}

/* ============================================================
   SECTION 03 - Access Token Provider
   ============================================================ */

export type AccessTokenProvider =
  () => Promise<string>;

let accessTokenProvider:
  AccessTokenProvider | null = null;

export function setAccessTokenProvider(
  provider: AccessTokenProvider | null,
): void {
  accessTokenProvider = provider;
}

/* ============================================================
   SECTION 04 - Safe API Error
   ============================================================ */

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

/* ============================================================
   SECTION 05 - Safe Configuration Errors
   ============================================================ */

function configurationError(): ApiClientError {
  return new ApiClientError({
    code: "CONFIGURATION_ERROR",

    message:
      "The API configuration is invalid.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}

function authorizationError(
  preview = false,
): ApiClientError {
  return new ApiClientError({
    code: "UNAUTHENTICATED",

    message: preview
      ? "A valid local preview session is required."
      : "A valid authenticated session is required.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}

function invalidResponseError(): ApiClientError {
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

/* ============================================================
   SECTION 06 - Backend URL Validation
   ============================================================ */

function resolveApiBaseUrl(): string {

  if (isAzureSsoProduction()) {
    return getAzureApiBaseUrl();
  }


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
    parsedUrl = new URL(
      configuredUrl.trim(),
    );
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

/* ============================================================
   SECTION 07 - Endpoint Path Validation
   ============================================================ */

function validateEndpointPath(
  endpoint: string,
): void {
  const validPath =
    /^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/;

  if (!validPath.test(endpoint)) {
    throw configurationError();
  }
}

/* ============================================================
   SECTION 08 - Axios Instance
   ============================================================ */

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

    withCredentials: isAzureSsoProduction(),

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

  if (isAzureSsoProduction()) {

    apiInstance.interceptors.response.use(

      (response) => {

        const contentType = String(
          response.headers["content-type"] ?? "",
        ).toLowerCase();

        if (contentType.includes("text/html")) {

          invalidateAzureAdministrator();

          throw authorizationError();
        }

        return response;
      },

      (error: unknown) => {

        if (
          axios.isAxiosError(error) &&
          error.response?.status === 401
        ) {
          invalidateAzureAdministrator();
        }

        return Promise.reject(error);
      },

    );

  }


  currentBaseUrl = baseUrl;

  return apiInstance;
}

/* ============================================================
   SECTION 09 - Request ID Validation
   ============================================================ */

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

/* ============================================================
   SECTION 10 - Retry-After Header
   ============================================================ */

function parseRetryAfter(
  value: unknown,
): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalizedValue = value.trim();

  if (/^\d+$/.test(normalizedValue)) {
    const seconds = Number(
      normalizedValue,
    );

    if (!Number.isSafeInteger(seconds)) {
      return null;
    }

    return Math.min(
      seconds,
      MAX_RETRY_AFTER_SECONDS,
    );
  }

  const timestamp = Date.parse(
    normalizedValue,
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const seconds = Math.max(
    0,
    Math.ceil(
      (timestamp - Date.now()) / 1000,
    ),
  );

  return Math.min(
    seconds,
    MAX_RETRY_AFTER_SECONDS,
  );
}

/* ============================================================
   SECTION 11 - HTTP Status Classification
   ============================================================ */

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
        message:
          "The API request is invalid.",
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
        message:
          "The request timed out.",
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
      if (
        status >= 500 &&
        status <= 599
      ) {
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

/* ============================================================
   SECTION 12 - Normalize API Errors
   ============================================================ */

export function normalizeApiError(
  error: unknown,
): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new ApiClientError({
      code: "REQUEST_CANCELLED",

      message:
        "The request was cancelled.",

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

    if (
      error.code === "ERR_BAD_RESPONSE"
    ) {
      return invalidResponseError();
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

/* ============================================================
   SECTION 13 - Non-Retryable Mutation Errors

   A POST request may have reached the backend
   even when the frontend receives a timeout.
   Do not automatically retry report generation.
   ============================================================ */

function normalizeMutationError(
  error: unknown,
): ApiClientError {
  const normalized =
    normalizeApiError(error);

  if (!normalized.retryable) {
    return normalized;
  }

  return new ApiClientError({
    code: normalized.code,

    message: normalized.message,

    status: normalized.status,

    requestId: normalized.requestId,

    retryable: false,

    retryAfterSeconds:
      normalized.retryAfterSeconds,
  });
}

/* ============================================================
   SECTION 14 - Response Metadata
   ============================================================ */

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

/* ============================================================
   SECTION 15 - Authorization Headers

   Tokens are resolved for each request.
   No global Axios authorization defaults.
   No token persistence in this module.
   ============================================================ */

async function resolveAuthorizationHeaders(
  baseUrl: string,
  endpoint: string,
  requireAuthentication = false,
): Promise<Record<string, string>> {

  if (isAzureSsoProduction()) {

    if (
      baseUrl !== getAzureApiBaseUrl() ||
      !hasVerifiedAzureAdmin()
    ) {
      throw authorizationError();
    }

    // Azure App Service authenticates the same-origin
    // request using its managed session cookie.

    return {};
  }


  if (isPreviewEnabled()) {
    if (baseUrl !== PREVIEW_API_BASE_URL) {
      throw configurationError();
    }

    try {
      return {
        Authorization:
          getPreviewAuthorization(
            baseUrl,
            endpoint,
          ),
      };
    } catch {
      throw authorizationError(true);
    }
  }

  if (accessTokenProvider === null) {
    if (requireAuthentication) {
      throw authorizationError();
    }

    // Preserve existing GET behaviour until
    // production Entra integration is connected.
    // Backend authentication remains mandatory.

    return {};
  }

  let token: string;

  try {
    token = await accessTokenProvider();
  } catch {
    throw authorizationError();
  }

  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 32_768 ||
    /\s/.test(token)
  ) {
    throw authorizationError();
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

/* ============================================================
   SECTION 16 - Central GET Request
   ============================================================ */

async function get(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<unknown>> {
  try {
    validateEndpointPath(endpoint);

    const baseUrl =
      resolveApiBaseUrl();

    const headers =
      await resolveAuthorizationHeaders(
        baseUrl,
        endpoint,
        endpoint.startsWith(
          "/report-exports/",
        ),
      );

    const response =
      await getApiInstance(baseUrl)
        .get<unknown>(
          endpoint,
          {
            params: options.params,
            timeout:
              endpoint === "/copilot-studio/analytics"
                ? COPILOT_STUDIO_TIMEOUT_MS
                : REQUEST_TIMEOUT_MS,

            signal: options.signal,

            headers,
          },
        );

    return normalizeResponse(response);

  } catch (error: unknown) {
    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 17 - Central POST Request
   ============================================================ */

async function post(
  endpoint: string,
  body: unknown,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<unknown>> {
  try {
    validateEndpointPath(endpoint);

    const baseUrl =
      resolveApiBaseUrl();

    const authorization =
      await resolveAuthorizationHeaders(
        baseUrl,
        endpoint,
        true,
      );

    const timeout =
      endpoint === "/report-exports/generate"
        ? EXPORT_TIMEOUT_MS
        : REQUEST_TIMEOUT_MS;

    const response =
      await getApiInstance(baseUrl)
        .post<unknown>(
          endpoint,
          body,
          {
            params: options.params,

            signal: options.signal,

            timeout,

            headers: {
              ...authorization,

              Accept: "application/json",

              "Content-Type":
                "application/json",
            },
          },
        );

    return normalizeResponse(response);

  } catch (error: unknown) {
    throw normalizeMutationError(error);
  }
}

/* ============================================================
   SECTION 18 - Binary Response Validation
   ============================================================ */

const ALLOWED_BINARY_CONTENT_TYPES =
  new Set([
    "application/pdf",

    "application/vnd.openxmlformats-officedocument"
      + ".spreadsheetml.sheet",

    "text/csv",
  ]);

function normalizeContentType(
  value: unknown,
): string {
  if (typeof value !== "string") {
    throw invalidResponseError();
  }

  const contentType = value
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (
    !contentType ||
    !ALLOWED_BINARY_CONTENT_TYPES.has(
      contentType,
    )
  ) {
    throw invalidResponseError();
  }

  return contentType;
}

/* ============================================================
   SECTION 19 - Authenticated Binary Download
   ============================================================ */

async function download(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<ApiBinaryResponse> {
  try {
    validateEndpointPath(endpoint);

    const baseUrl =
      resolveApiBaseUrl();

    const authorization =
      await resolveAuthorizationHeaders(
        baseUrl,
        endpoint,
        true,
      );

    const response =
      await getApiInstance(baseUrl)
        .get<Blob>(
          endpoint,
          {
            params: options.params,

            signal: options.signal,

            responseType: "blob",

            timeout: EXPORT_TIMEOUT_MS,

            headers: {
              ...authorization,

              Accept: [
                "application/pdf",

                "application/vnd.openxmlformats-officedocument"
                  + ".spreadsheetml.sheet",

                "text/csv",
              ].join(", "),
            },
          },
        );

    const contentType =
      normalizeContentType(
        response.headers["content-type"],
      );

    if (
      !(response.data instanceof Blob) ||
      response.data.size === 0
    ) {
      throw invalidResponseError();
    }

    const contentDisposition =
      response.headers[
        "content-disposition"
      ];

    return {
      data: response.data,

      contentType,

      contentDisposition:
        typeof contentDisposition === "string"
          ? contentDisposition
          : null,

      metadata: {
        status: response.status,

        requestId: normalizeRequestId(
          response.headers["x-request-id"],
        ),
      },
    };

  } catch (error: unknown) {
    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 20 - Public API Client
   ============================================================ */

export const apiClient = Object.freeze({
  get,
  post,
  download,
});

/* ============================================================
   IMPLEMENTATION NOTES

   - Existing GET interface preserved.
   - Existing URL and endpoint validation preserved.
   - Existing preview authorization preserved.
   - Production access token provider interface.
   - Authenticated POST requests.
   - Authenticated binary downloads.
   - PDF, XLSX and CSV content type validation.
   - Empty download rejection.
   - Request cancellation preserved.
   - Safe API error normalization.
   - POST failures marked non-retryable.
   - Extended report generation timeout.
   - No hardcoded production access tokens.
   - No public file download URLs.
   - No automatic report generation retries.
   - Backend authorization remains authoritative.

   ============================================================ */
export function hasAccessTokenProvider() {

  if (isAzureSsoProduction()) {
    return hasVerifiedAzureAdmin();
  }


  return typeof accessTokenProvider === "function"
}
