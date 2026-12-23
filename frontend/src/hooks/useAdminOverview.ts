/* ============================================================
   AI Usage Pulse
   Administration Overview React Query Hook

   Responsibilities
   - Administration overview data retrieval
   - Authenticated preview session validation
   - Session-specific query cache isolation
   - Automatic dashboard refresh
   - Manual refresh support
   - Request cancellation
   - Loading and error state management
   - Controlled data availability

   Backend authorization remains authoritative.
   ============================================================ */

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  skipToken,
  useQuery,
} from "@tanstack/react-query";

import { adminApi } from "../services/adminApi";

import {
  hasActivePreviewSession,
  isAdminOverviewPreviewEnabled,
  isPreviewEnabled,
} from "../services/previewSession";

import type {
  AdminOverview,
} from "../schemas/admin.schema";


/* ============================================================
   SECTION 01 - Refresh Configuration
   ============================================================ */

const ADMIN_REFRESH_INTERVAL_MS =
  5 * 60 * 1000;

const ADMIN_STALE_TIME_MS =
  60 * 1000;

const SESSION_CHECK_INTERVAL_MS =
  15 * 1000;


/* ============================================================
   SECTION 02 - Hook Configuration
   ============================================================ */

export interface AdminOverviewOptions {

  /**
   * Explicitly enable administration data retrieval.
   */
  readonly enabled: boolean;

  /**
   * Unique identifier for the current authenticated session.
   *
   * Must never contain an access token or preview token.
   */
  readonly cacheScope: string | null;

  /**
   * Indicates that the current authenticated production
   * session has passed administrator access verification.
   *
   * The backend independently validates authorization.
   */
  readonly administratorAccess?: boolean;

  /**
   * Enable automatic refresh while the dashboard is active.
   */
  readonly autoRefresh?: boolean;
}


/* ============================================================
   SECTION 03 - Administration Dashboard States
   ============================================================ */

export type AdminOverviewStatus =
  | "disabled"
  | "restricted"
  | "loading"
  | "success"
  | "error";


/* ============================================================
   SECTION 04 - Hook Response
   ============================================================ */

export interface AdminOverviewResult {

  readonly data: AdminOverview | null;

  readonly status: AdminOverviewStatus;

  readonly isLoading: boolean;

  readonly isFetching: boolean;

  readonly isRefreshing: boolean;

  readonly isError: boolean;

  readonly isSuccess: boolean;

  readonly isEnabled: boolean;

  readonly isPreview: boolean;

  readonly isRestricted: boolean;

  readonly errorMessage: string | null;

  readonly lastUpdatedAt: number | null;

  readonly refreshIntervalMs: number | null;

  readonly refresh: () => Promise<void>;
}


/* ============================================================
   SECTION 05 - Query Keys

   Cache entries are isolated by session and access mode.

   Access tokens must never appear in query keys.
   ============================================================ */

export const adminQueryKeys = {

  all: [
    "administration",
  ] as const,

  overview: (

    cacheScope: string,

    mode: "preview" | "production",

  ) => [

    "administration",

    "overview",

    mode,

    cacheScope,

  ] as const,

};


/* ============================================================
   SECTION 06 - Cache Scope Validation
   ============================================================ */

function isValidCacheScope(
  cacheScope: string | null,
): cacheScope is string {

  return (

    typeof cacheScope === "string" &&

    cacheScope.trim().length > 0 &&

    cacheScope !== "disabled"

  );
}


/* ============================================================
   SECTION 07 - Administration Request Eligibility
   ============================================================ */

function canRequestAdminOverview(
  options: AdminOverviewOptions,
): boolean {

  if (!options.enabled) {
    return false;
  }

  if (
    !isValidCacheScope(
      options.cacheScope,
    )
  ) {
    return false;
  }

  if (isPreviewEnabled()) {

    return (

      isAdminOverviewPreviewEnabled() &&

      hasActivePreviewSession(
        options.cacheScope,
      )

    );
  }

  return (
    options.administratorAccess === true
  );
}


/* ============================================================
   SECTION 08 - Safe HTTP Status Extraction
   ============================================================ */

function getHttpStatus(
  error: unknown,
): number | null {

  if (

    typeof error !== "object" ||

    error === null ||

    !("status" in error)

  ) {
    return null;
  }

  const status = error.status;

  if (

    typeof status !== "number" ||

    !Number.isInteger(status)

  ) {
    return null;
  }

  return status;
}


/* ============================================================
   SECTION 09 - Controlled Error Messages

   Do not expose raw API errors, database exceptions,
   credentials or validation payloads.
   ============================================================ */

function getAdminErrorMessage(
  error: unknown,
): string {

  const status = getHttpStatus(error);

  switch (status) {

    case 401:

      return (
        "Your session has expired or is unavailable. " +
        "Please sign in again."
      );

    case 403:

      return (
        "You do not have permission to view " +
        "the administration overview."
      );

    case 404:

      return (
        "The administration overview service " +
        "is unavailable."
      );

    case 429:

      return (
        "Too many requests were received. " +
        "Please try again later."
      );

    case 503:

      return (
        "Administration monitoring is temporarily " +
        "unavailable. Please try again later."
      );

    default:

      return (
        "Unable to retrieve administration data. " +
        "Please try again."
      );
  }
}


/* ============================================================
   SECTION 10 - Main Administration Overview Hook
   ============================================================ */

export function useAdminOverview(
  options: AdminOverviewOptions,
): AdminOverviewResult {

  const {

    enabled,

    cacheScope,

    administratorAccess = false,

    autoRefresh = true,

  } = options;


  /* ----------------------------------------------------------
     Determine current access mode
     ---------------------------------------------------------- */

  const previewMode = isPreviewEnabled();

  const accessMode = previewMode

    ? "preview"

    : "production";


  /* ----------------------------------------------------------
     Preview session expiration monitoring

     The application-level preview session remains responsible
     for ending expired sessions.

     This additional check prevents the hook from continuing
     to display preview data after session expiration.
     ---------------------------------------------------------- */

  const [, setSessionCheck] = useState(0);

  useEffect(() => {

    if (

      !previewMode ||

      !enabled ||

      !isValidCacheScope(cacheScope)

    ) {
      return;
    }

    const interval = window.setInterval(

      () => {

        if (

          !hasActivePreviewSession(
            cacheScope,
          )

        ) {

          setSessionCheck(
            (current) => current + 1,
          );

          window.clearInterval(interval);
        }

      },

      SESSION_CHECK_INTERVAL_MS,

    );

    return () => {

      window.clearInterval(
        interval,
      );

    };

  }, [

    previewMode,

    enabled,

    cacheScope,

  ]);


  /* ----------------------------------------------------------
     Resolve current request eligibility
     ---------------------------------------------------------- */

  const requestEnabled =
    canRequestAdminOverview({

      enabled,

      cacheScope,

      administratorAccess,

    });

  const resolvedCacheScope = requestEnabled

    ? cacheScope ?? "disabled"

    : "disabled";


  /* ----------------------------------------------------------
     Administration overview query
     ---------------------------------------------------------- */

  const query = useQuery({

    queryKey: adminQueryKeys.overview(

      resolvedCacheScope,

      accessMode,

    ),

    queryFn: requestEnabled

      ? async ({ signal }) => {

          const permitted =
            canRequestAdminOverview({

              enabled,

              cacheScope,

              administratorAccess,

            });

          if (!permitted) {

            throw new Error(
              "Administration access is unavailable.",
            );

          }

          const response =
            await adminApi.getAdminOverview({
              signal,
            });

          return response.data;

        }

      : skipToken,

    enabled: requestEnabled,

    staleTime: ADMIN_STALE_TIME_MS,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    placeholderData: undefined,

    initialData: undefined,

    refetchOnMount: "always",

    refetchInterval: (currentQuery) => {

      if (

        !autoRefresh ||

        !requestEnabled ||

        currentQuery.state.status === "error"

      ) {
        return false;
      }

      const permitted =
        canRequestAdminOverview({

          enabled,

          cacheScope,

          administratorAccess,

        });

      return permitted

        ? ADMIN_REFRESH_INTERVAL_MS

        : false;

    },

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: (currentQuery) => {

      return (

        requestEnabled &&

        autoRefresh &&

        currentQuery.state.status !== "error" &&

        canRequestAdminOverview({

          enabled,

          cacheScope,

          administratorAccess,

        })

      );

    },

    refetchOnReconnect: (currentQuery) => {

      return (

        requestEnabled &&

        autoRefresh &&

        currentQuery.state.status !== "error" &&

        canRequestAdminOverview({

          enabled,

          cacheScope,

          administratorAccess,

        })

      );

    },

  });


  /* ----------------------------------------------------------
     Manual refresh
     ---------------------------------------------------------- */

  const {

    refetch,

    isFetching,

  } = query;

  const refresh = useCallback(

    async (): Promise<void> => {

      if (

        !requestEnabled ||

        isFetching

      ) {
        return;
      }

      const permitted =
        canRequestAdminOverview({

          enabled,

          cacheScope,

          administratorAccess,

        });

      if (!permitted) {
        return;
      }

      await refetch({

        cancelRefetch: false,

        throwOnError: false,

      });

    },

    [

      requestEnabled,

      isFetching,

      enabled,

      cacheScope,

      administratorAccess,

      refetch,

    ],

  );


  /* ----------------------------------------------------------
     Authorization and error state
     ---------------------------------------------------------- */

  const httpStatus = getHttpStatus(
    query.error,
  );

  const authorizationRejected = (

    httpStatus === 401 ||

    httpStatus === 403

  );

  const restricted = (

    enabled &&

    (

      !requestEnabled ||

      authorizationRejected

    )

  );


  /* ----------------------------------------------------------
     Response availability

     Previously retrieved data is withheld when a request
     fails or the active session loses access.
     ---------------------------------------------------------- */

  const availableData: AdminOverview | null = (

    requestEnabled &&

    !restricted &&

    query.isSuccess &&

    !query.isError

  )

    ? query.data

    : null;


  /* ----------------------------------------------------------
     Resolve dashboard presentation state
     ---------------------------------------------------------- */

  let status: AdminOverviewStatus;

  if (!enabled) {

    status = "disabled";

  } else if (restricted) {

    status = "restricted";

  } else if (query.isError) {

    status = "error";

  } else if (availableData !== null) {

    status = "success";

  } else {

    status = "loading";

  }


  /* ----------------------------------------------------------
     Safe error message
     ---------------------------------------------------------- */

  let errorMessage: string | null = null;

  if (

    restricted &&

    !requestEnabled

  ) {

    errorMessage = previewMode

      ? (
          "Administration monitoring requires an active " +
          "and approved local preview session."
        )

      : (
          "Administrator authorization is required " +
          "to view this dashboard."
        );

  } else if (

    requestEnabled &&

    query.isError

  ) {

    errorMessage = getAdminErrorMessage(
      query.error,
    );

  }


  /* ----------------------------------------------------------
     Return controlled dashboard state
     ---------------------------------------------------------- */

  return {

    data: availableData,

    status,

    isLoading:
      status === "loading",

    isFetching:
      requestEnabled &&
      query.isFetching,

    isRefreshing:
      requestEnabled &&
      query.isFetching &&
      availableData !== null,

    isError:
      status === "error",

    isSuccess:
      status === "success",

    isEnabled:
      requestEnabled,

    isPreview:
      previewMode,

    isRestricted:
      restricted,

    errorMessage,

    lastUpdatedAt:

      availableData !== null &&

      query.dataUpdatedAt > 0

        ? query.dataUpdatedAt

        : null,

    refreshIntervalMs:

      requestEnabled &&

      autoRefresh &&

      !query.isError

        ? ADMIN_REFRESH_INTERVAL_MS

        : null,

    refresh,

  };

}


/* ============================================================
   SECURITY AND IMPLEMENTATION NOTES
   ============================================================

   - Existing administration API service reused.
   - Backend authorization remains authoritative.
   - Existing preview session verification retained.
   - Production access requires verified administrator state.
   - No administrator authorization is inferred from preview.
   - No credentials stored in query keys.
   - Session-specific cache isolation.
   - No persistent browser storage by this hook.
   - No direct Microsoft Graph requests.
   - No synchronization operations initiated.
   - No database write operations.
   - No fabricated dashboard data.
   - Automatic retry disabled.
   - Background polling disabled for inactive tabs.
   - Request cancellation supported.
   - Cached results hidden after authorization rejection.
   - Missing operational metrics remain unavailable.
   - Raw backend errors excluded from dashboard messages.

   ============================================================ */