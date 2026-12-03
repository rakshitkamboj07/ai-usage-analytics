
/* =========================================
   AI Usage Pulse - Common API Contracts

   Shared types for frontend communication
   with the FastAPI backend.
   ========================================= */

/* =========================================
   HTTP Methods
   ========================================= */

export type ApiHttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE";

/* =========================================
   API Error Categories
   ========================================= */

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "REQUEST_CANCELLED"
  | "INVALID_RESPONSE"
  | "CONFIGURATION_ERROR"
  | "UNKNOWN_ERROR";

/* =========================================
   Normalized API Error

   Used by the API client to expose safe,
   consistent error information.

   Raw HTTP responses, request headers,
   credentials and stack traces must not
   be exposed through this interface.
   ========================================= */

export interface ApiError {
  readonly code: ApiErrorCode;
  readonly message: string;
  readonly status: number | null;
  readonly requestId: string | null;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
}

/* =========================================
   FastAPI Validation Error Detail

   Backend responses must be validated
   before being used by the frontend.
   ========================================= */

export interface ApiValidationIssue {
  readonly loc: readonly (string | number)[];
  readonly msg: string;
  readonly type: string;
}

/* =========================================
   FastAPI Error Response
   ========================================= */

export interface FastApiErrorResponse {
  readonly detail?:
    | string
    | readonly ApiValidationIssue[];

  readonly message?: string;
  readonly request_id?: string;
}

/* =========================================
   API Query Parameters
   ========================================= */

export type ApiQueryValue =
  | string
  | number
  | boolean
  | null
  | undefined;

export type ApiQueryParams = Readonly<
  Record<string, ApiQueryValue>
>;

/* =========================================
   API Request Options

   AbortSignal allows cancellation when
   components unmount or requests become
   obsolete.

   Authentication headers will be managed
   centrally by the API client.
   ========================================= */

export interface ApiRequestOptions {
  readonly params?: ApiQueryParams;
  readonly signal?: AbortSignal;
}

/* =========================================
   API Response Metadata

   Request IDs support troubleshooting
   without exposing sensitive information.
   ========================================= */

export interface ApiResponseMetadata {
  readonly status: number;
  readonly requestId: string | null;
}

/* =========================================
   API Response

   Internal frontend response structure.

   This is not an assumption that FastAPI
   wraps its response bodies in an envelope.
   ========================================= */

export interface ApiResponse<T> {
  readonly data: T;
  readonly metadata: ApiResponseMetadata;
}

/* =========================================
   Backend Health Response
   ========================================= */

export interface ApiHealthResponse {
  readonly status: string;
}

/* =========================================
   API Request State

   Distinguishes loading, successful,
   unavailable and failed requests.
   ========================================= */

export type ApiRequestState<T> =
  | {
      readonly status: "idle";
    }
  | {
      readonly status: "loading";
    }
  | {
      readonly status: "success";
      readonly data: T;
    }
  | {
      readonly status: "unavailable";
      readonly reason: string;
    }
  | {
      readonly status: "error";
      readonly error: ApiError;
    };
