import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  githubCopilotLicenseUtilizationApi,
} from "../../services/githubCopilotLicenseUtilizationApi";

import {
  hasActivePreviewSession,
  hasAdminGrant,
  isPreviewEnabled,
  subscribePreviewSession,
} from "../../services/previewSession";

import type {
  GitHubCopilotLicenseUtilizationResponse,
} from "../../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - Query Configuration
// ============================================================

const QUERY_KEY =
  "github-copilot-license-utilization";

const STALE_TIME_MS =
  5 * 60 * 1000;

const CACHE_TIME_MS =
  10 * 60 * 1000;

const SESSION_CHECK_INTERVAL_MS =
  15 * 1000;

const MAX_RETRY_ATTEMPTS = 1;


// ============================================================
// SECTION 02 - Hook Options
// ============================================================

export interface GitHubLicenseUtilizationOptions {

  /**
   * Enables authenticated production access.
   */
  enabled?: boolean;

  /**
   * Unique identifier for the current authenticated session.
   */
  cacheScope?: string | null;

  /**
   * Indicates whether the current user is an administrator.
   */
  isAdmin?: boolean;

  /**
   * Allows the local administrator preview environment.
   */
  allowLocalPreview?: boolean;

}


// ============================================================
// SECTION 03 - Query Key Factory
// ============================================================

export const githubLicenseUtilizationQueryKeys =
  Object.freeze({

    all: [QUERY_KEY] as const,

    dashboard: (
      cacheScope: string | null,
      mode: "preview" | "production",
    ) => [

      QUERY_KEY,

      "dashboard",

      mode,

      cacheScope,

    ] as const,

  });


// ============================================================
// SECTION 04 - HTTP Error Detection
// ============================================================

function getHttpStatus(
  error: unknown,
): number | null {

  if (
    typeof error !== "object" ||
    error === null
  ) {
    return null;
  }

  if (
    "response" in error &&
    typeof error.response === "object" &&
    error.response !== null &&
    "status" in error.response &&
    typeof error.response.status === "number"
  ) {

    return error.response.status;

  }

  if (
    "status" in error &&
    typeof error.status === "number"
  ) {

    return error.status;

  }

  return null;

}


// ============================================================
// SECTION 05 - Request Cancellation Detection
// ============================================================

function isCancelledRequest(
  error: unknown,
): boolean {

  if (
    typeof error !== "object" ||
    error === null
  ) {
    return false;
  }

  if (
    "name" in error &&
    (
      error.name === "AbortError" ||
      error.name === "CanceledError" ||
      error.name === "CancelledError"
    )
  ) {

    return true;

  }

  if (
    "code" in error &&
    error.code === "ERR_CANCELED"
  ) {

    return true;

  }

  return false;

}


// ============================================================
// SECTION 06 - Response Validation Error Detection
// ============================================================

function isSchemaValidationError(
  error: unknown,
): boolean {

  return (

    typeof error === "object" &&

    error !== null &&

    "name" in error &&

    error.name === "ZodError"

  );

}


// ============================================================
// SECTION 07 - Safe Error Messages
// ============================================================

function getLicenseErrorMessage(
  error: unknown,
): string {

  const status = getHttpStatus(error);

  if (status === 401) {

    return (
      "Your session has expired. " +
      "Please sign in again."
    );

  }

  if (status === 403) {

    return (
      "Administrator access is required to view " +
      "GitHub Copilot license utilization."
    );

  }

  if (status === 404) {

    return (
      "The GitHub Copilot license utilization " +
      "endpoint is unavailable."
    );

  }

  if (status === 429) {

    return (
      "Too many requests. Please wait a moment " +
      "before refreshing the dashboard."
    );

  }

  if (status === 503) {

    return (
      "License analytics are temporarily unavailable. " +
      "Please verify that synchronization has completed."
    );

  }

  if (status !== null && status >= 500) {

    return (
      "The backend could not retrieve GitHub Copilot " +
      "license analytics. Please try again."
    );

  }

  if (isSchemaValidationError(error)) {

    return (
      "The license analytics response could not " +
      "be validated."
    );

  }

  if (isCancelledRequest(error)) {

    return "The license analytics request was cancelled.";

  }

  return (
    "GitHub Copilot license utilization could not be " +
    "retrieved. Check your administrator session " +
    "and backend connection."
  );

}


// ============================================================
// SECTION 08 - Retry Policy
// ============================================================

function shouldRetry(
  failureCount: number,
  error: unknown,
): boolean {

  if (failureCount >= MAX_RETRY_ATTEMPTS) {
    return false;
  }

  if (
    isCancelledRequest(error) ||
    isSchemaValidationError(error)
  ) {
    return false;
  }

  if (
    error instanceof Error &&
    error.name === "LicenseAccessError"
  ) {
    return false;
  }

  const status = getHttpStatus(error);

  if (status !== null) {

    return (
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504
    );

  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error
  ) {

    return (
      error.code === "ERR_NETWORK" ||
      error.code === "ECONNABORTED" ||
      error.code === "ETIMEDOUT"
    );

  }

  return false;

}


// ============================================================
// SECTION 09 - Preview Administrator Session
// ============================================================

function useLicensePreviewAccess(
  cacheScope: string | null,
  previewEnabled: boolean,
): boolean {

  const getSnapshot = useCallback(() => {

    if (
      !previewEnabled ||
      !cacheScope
    ) {
      return false;
    }

    return (
      hasActivePreviewSession(cacheScope) &&
      hasAdminGrant(cacheScope)
    );

  }, [
    cacheScope,
    previewEnabled,
  ]);

  const subscribedAccess = useSyncExternalStore(

    subscribePreviewSession,

    getSnapshot,

    () => false,

  );

  const [, setSessionRevision] = useState(0);

  useEffect(() => {

    if (
      !previewEnabled ||
      !cacheScope
    ) {
      return;
    }

    const checkSession = () => {

      setSessionRevision(
        (previous) => previous + 1,
      );

    };

    const interval = window.setInterval(
      checkSession,
      SESSION_CHECK_INTERVAL_MS,
    );

    const handleVisibilityChange = () => {

      if (document.visibilityState === "visible") {
        checkSession();
      }

    };

    window.addEventListener(
      "focus",
      checkSession,
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {

      window.clearInterval(interval);

      window.removeEventListener(
        "focus",
        checkSession,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );

    };

  }, [
    cacheScope,
    previewEnabled,
  ]);

  return subscribedAccess && getSnapshot();

}


// ============================================================
// SECTION 10 - License Utilization Hook
// ============================================================

export function useGitHubLicenseUtilization(
  options: GitHubLicenseUtilizationOptions = {},
) {

  const {

    enabled = false,

    cacheScope = null,

    isAdmin = false,

    allowLocalPreview = false,

  } = options;

  const queryClient = useQueryClient();

  const previewMode = isPreviewEnabled();

  const validCacheScope = (

    typeof cacheScope === "string" &&

    cacheScope.trim().length > 0

  )
    ? cacheScope
    : null;

  const previewAccess = useLicensePreviewAccess(

    validCacheScope,

    previewMode && allowLocalPreview,

  );

  const productionAccess = (

    !previewMode &&

    enabled &&

    isAdmin &&

    validCacheScope !== null

  );

  const localAdministratorAccess = (

    previewMode &&

    allowLocalPreview &&

    isAdmin &&

    validCacheScope !== null &&

    previewAccess

  );

  const canAccess = (

    productionAccess ||

    localAdministratorAccess

  );

  const mode = previewMode
    ? "preview"
    : "production";

  const queryKey = useMemo(

    () =>
      githubLicenseUtilizationQueryKeys.dashboard(
        validCacheScope,
        mode,
      ),

    [
      validCacheScope,
      mode,
    ],

  );


  // ==========================================================
  // SECTION 11 - Access Verification
  // ==========================================================

  const verifyAccess = useCallback(() => {

    if (
      !canAccess ||
      !validCacheScope ||
      !isAdmin
    ) {

      return false;

    }

    if (previewMode) {

      return (
        allowLocalPreview &&
        hasActivePreviewSession(validCacheScope) &&
        hasAdminGrant(validCacheScope)
      );

    }

    return enabled;

  }, [
    canAccess,
    validCacheScope,
    isAdmin,
    previewMode,
    allowLocalPreview,
    enabled,
  ]);


  // ==========================================================
  // SECTION 12 - Dashboard Query
  // ==========================================================

  const dashboardQuery = useQuery<
    GitHubCopilotLicenseUtilizationResponse,
    Error
  >({

    queryKey,

    enabled: canAccess,

    queryFn: async ({ signal }) => {

      if (!verifyAccess()) {

        const error = new Error(
          "Administrator verification required.",
        );

        error.name = "LicenseAccessError";

        throw error;

      }

      const response =
        await githubCopilotLicenseUtilizationApi
          .getDashboard({
            signal,
          });

      if (signal.aborted) {

        throw new DOMException(
          "Request cancelled.",
          "AbortError",
        );

      }

      if (!verifyAccess()) {

        const error = new Error(
          "Administrator session is no longer available.",
        );

        error.name = "LicenseAccessError";

        throw error;

      }

      return response;

    },

    staleTime: STALE_TIME_MS,

    gcTime: CACHE_TIME_MS,

    retry: shouldRetry,

    retryDelay: 1000,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    refetchOnMount: true,

    refetchInterval: false,

    throwOnError: false,

  });


  // ==========================================================
  // SECTION 13 - Authorization Error Detection
  // ==========================================================

  const errorStatus = getHttpStatus(
    dashboardQuery.error,
  );

  const authorizationError = (

    errorStatus === 401 ||

    errorStatus === 403 ||

    dashboardQuery.error?.name === "LicenseAccessError"

  );

  const accessDenied = (

    !canAccess ||

    authorizationError

  );


  // ==========================================================
  // SECTION 14 - Session Cache Protection
  // ==========================================================

  useEffect(() => {

    if (!validCacheScope || canAccess) {
      return;
    }

    void queryClient.cancelQueries({
      queryKey,
      exact: true,
    });

    queryClient.removeQueries({
      queryKey,
      exact: true,
    });

  }, [
    canAccess,
    validCacheScope,
    queryClient,
    queryKey,
  ]);


  useEffect(() => {

    if (!validCacheScope) {
      return;
    }

    return () => {

      if (
        previewMode &&
        (
          !hasActivePreviewSession(validCacheScope) ||
          !hasAdminGrant(validCacheScope)
        )
      ) {

        void queryClient.cancelQueries({
          queryKey,
          exact: true,
        });

        queryClient.removeQueries({
          queryKey,
          exact: true,
        });

      }

    };

  }, [
    previewMode,
    validCacheScope,
    queryClient,
    queryKey,
  ]);


  // ==========================================================
  // SECTION 15 - Safe Dashboard Data
  // ==========================================================

  const data = (
    canAccess &&
    !authorizationError
  )
    ? dashboardQuery.data ?? null
    : null;

  const dataAvailable = (
    data?.data_available === true
  );

  const kpis = dataAvailable
    ? data?.kpis ?? null
    : null;

  const dataQuality = dataAvailable
    ? data?.data_quality ?? null
    : null;


  // ==========================================================
  // SECTION 16 - Dashboard State
  // ==========================================================

  const isLoading = (

    canAccess &&

    dashboardQuery.isLoading

  );

  const isFetching = (

    canAccess &&

    dashboardQuery.isFetching

  );

  const isRefreshing = (

    canAccess &&

    dashboardQuery.isFetching &&

    !dashboardQuery.isLoading &&

    data !== null

  );

  const isError = (

    canAccess &&

    dashboardQuery.isError

  );

  const isEmpty = (

    canAccess &&

    !isLoading &&

    !isError &&

    data !== null &&

    !data.data_available

  );

  const hasLicenses = (

    dataAvailable &&

    (kpis?.assigned_licenses ?? 0) > 0

  );

  const hasPendingCancellations = (

    dataAvailable &&

    (data?.pending_cancellations.length ?? 0) > 0

  );

  const hasUsageRecords = (

    dataAvailable &&

    (
      dataQuality?.developers_with_usage_records ?? 0
    ) > 0

  );


  // ==========================================================
  // SECTION 17 - User-Friendly Error Messages
  // ==========================================================

  const errorMessage = useMemo(() => {

    if (!canAccess) {

      return (
        "Administrator access is required to view " +
        "GitHub Copilot license utilization."
      );

    }

    if (
      dashboardQuery.error?.name === "LicenseAccessError"
    ) {

      return (
        "Your administrator session is no longer available. " +
        "Please verify your administrator access again."
      );

    }

    if (!dashboardQuery.error) {
      return null;
    }

    return getLicenseErrorMessage(
      dashboardQuery.error,
    );

  }, [
    canAccess,
    dashboardQuery.error,
  ]);


  // ==========================================================
  // SECTION 18 - Manual Dashboard Refresh
  // ==========================================================

  const refetch = dashboardQuery.refetch;

  const refresh = useCallback(async (): Promise<void> => {

    if (
      !verifyAccess() ||
      dashboardQuery.isFetching
    ) {
      return;
    }

    await refetch({
      cancelRefetch: false,
      throwOnError: false,
    });

  }, [
    verifyAccess,
    dashboardQuery.isFetching,
    refetch,
  ]);


  // ==========================================================
  // SECTION 19 - Dashboard Data Collections
  // ==========================================================

  const utilizationDistribution = useMemo(

    () => data?.utilization_distribution ?? [],

    [data],

  );

  const usageFrequency = useMemo(

    () => data?.usage_frequency ?? [],

    [data],

  );

  const inactivityDistribution = useMemo(

    () => data?.inactivity_distribution ?? [],

    [data],

  );

  const licenseAgeDistribution = useMemo(

    () => data?.license_age_distribution ?? [],

    [data],

  );

  const licenseAgeActivity = useMemo(

    () => data?.license_age_activity ?? [],

    [data],

  );

  const planDistribution = useMemo(

    () => data?.plan_distribution ?? [],

    [data],

  );

  const pendingCancellations = useMemo(

    () => data?.pending_cancellations ?? [],

    [data],

  );

  const developers = useMemo(

    () => data?.developers ?? [],

    [data],

  );

  const insights = useMemo(

    () => data?.insights ?? [],

    [data],

  );


  // ==========================================================
  // SECTION 20 - Reporting Metadata
  // ==========================================================

  const enterprise =
    data?.enterprise ?? null;

  const snapshotId =
    data?.snapshot_id ?? null;

  const reportStart =
    data?.report_start ?? null;

  const reportEnd =
    data?.report_end ?? null;

  const referenceDate =
    data?.reference_date ?? null;

  const inventoryRetrievedAt =
    data?.inventory_retrieved_at ?? null;

  const lastSyncAt =
    data?.last_sync_at ?? null;

  const reportingDays =
    dataQuality?.reporting_days ?? null;

  const observedDays =
    dataQuality?.observed_days ?? null;

  const completeReportingPeriod = (

    dataQuality
      ?.complete_enterprise_reporting_period === true

  );


  // ==========================================================
  // SECTION 21 - Public Hook Response
  // ==========================================================

  return {

    // Authorization

    canAccess,

    accessDenied,

    authorizationError,

    previewMode,

    // Dashboard response

    data,

    dataAvailable,

    kpis,

    dataQuality,

    // Reporting metadata

    enterprise,

    snapshotId,

    reportStart,

    reportEnd,

    referenceDate,

    inventoryRetrievedAt,

    lastSyncAt,

    reportingDays,

    observedDays,

    completeReportingPeriod,

    // Dashboard states

    isLoading,

    isFetching,

    isRefreshing,

    isError,

    isEmpty,

    hasLicenses,

    hasPendingCancellations,

    hasUsageRecords,

    // Error handling

    errorMessage,

    errorStatus,

    // Analytics collections

    utilizationDistribution,

    usageFrequency,

    inactivityDistribution,

    licenseAgeDistribution,

    licenseAgeActivity,

    planDistribution,

    pendingCancellations,

    developers,

    insights,

    // Actions

    refresh,

    refetch: refresh,

  };

}


// ============================================================
// SECTION 22 - Exported Hook Result Type
// ============================================================

export type GitHubLicenseUtilizationResult =
  ReturnType<typeof useGitHubLicenseUtilization>;