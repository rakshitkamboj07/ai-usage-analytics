import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  useRef as useStudioRefreshRef,
  useEffect as useStudioCacheEffect,
} from "react";


import {
  skipToken,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  ApiClientError,
} from "../../services/apiClient";

import {
  copilotStudioDashboardApi,
  copilotStudioDashboardQuerySchema,
} from "../../services/copilotStudioDashboardApi";

import type {
  CopilotStudioDashboardFilters,
  CopilotStudioValidatedFilters,
} from "../../services/copilotStudioDashboardApi";

import {
  hasActivePreviewSession,
  hasAdminGrant,
  isPreviewEnabled,
  isAdminOverviewPreviewEnabled,
  subscribePreviewSession,
} from "../../services/previewSession";

import type {
  CopilotStudioDashboardResponse,
  CopilotStudioSnapshotStatusResponse,
} from "../../schemas/copilotStudioDashboard.schema";


/* ============================================================
   SECTION 01 - Query Configuration
   ============================================================ */

const DASHBOARD_STALE_TIME_MS = 600_000;

const SNAPSHOT_STALE_TIME_MS = 300_000;

const SESSION_CHECK_INTERVAL_MS = 1_000;

const STUDIO_CACHE_RETENTION_MS = 900_000;

const QUERY_NAMESPACE =
  "copilot-studio-dashboard";


/* ============================================================
   SECTION 02 - Hook Options
   ============================================================ */

export interface CopilotStudioDashboardOptions {

  readonly enabled?: boolean;

  readonly cacheScope?: string | null;

  readonly isAdmin?: boolean;

  readonly allowLocalPreview?: boolean;
}


/* ============================================================
   SECTION 03 - Session-Specific Query Keys
   ============================================================ */

export const copilotStudioDashboardQueryKeys =
  Object.freeze({

    scope: (
      scope: string,
    ) => [

      "analytics",

      scope,

      QUERY_NAMESPACE,

    ] as const,

    dashboard: (

      scope: string,

      filters: CopilotStudioValidatedFilters,

    ) => [

      "analytics",

      scope,

      QUERY_NAMESPACE,

      "dashboard",

      filters.days,

      filters.environment,

      filters.mode,

    ] as const,

    snapshot: (

      scope: string,

      filters: CopilotStudioValidatedFilters,

    ) => [

      "analytics",

      scope,

      QUERY_NAMESPACE,

      "snapshot-status",

      filters.environment,

      filters.mode,

    ] as const,
  });


/* ============================================================
   SECTION 04 - Cache Scope Validation
   ============================================================ */

function resolveCacheScope(

  options: CopilotStudioDashboardOptions,

): string | null {

  const scope = options.cacheScope;

  if (
    typeof scope !== "string" ||
    scope.trim().length === 0 ||
    scope === "disabled"
  ) {

    return null;
  }

  return scope;
}


/* ============================================================
   SECTION 05 - Administrator Access Validation

   Local development:
     Verified backend session and administrator grant.

   Production:
     Existing authenticated Azure SSO administrator.
     Backend authorization remains mandatory.
   ============================================================ */

function canAccessDashboard(

  options: CopilotStudioDashboardOptions,

): boolean {

  const scope =
    resolveCacheScope(options);

  if (
    options.enabled !== true ||
    options.isAdmin !== true ||
    scope === null
  ) {

    return false;
  }

  if (!isPreviewEnabled()) {

    return true;
  }

  return (

    options.allowLocalPreview !== false &&

    isAdminOverviewPreviewEnabled() &&

    hasActivePreviewSession(scope) &&

    hasAdminGrant(scope)
  );
}


/* ============================================================
   SECTION 06 - Reactive Session Subscription
   ============================================================ */

function subscribeDashboardAccess(

  listener: () => void,

): () => void {

  const unsubscribe =
    subscribePreviewSession(listener);

  const timer = isPreviewEnabled()

    ? window.setInterval(

        listener,

        SESSION_CHECK_INTERVAL_MS,
      )

    : null;

  return () => {

    unsubscribe();

    if (timer !== null) {

      window.clearInterval(
        timer,
      );
    }
  };
}


/* ============================================================
   SECTION 07 - Safe Authorization Errors
   ============================================================ */

function sessionAccessError(): ApiClientError {

  return new ApiClientError({

    code: "UNAUTHENTICATED",

    message:
      "A verified administrator session is required.",

    status: 401,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}


function isAuthorizationError(

  error: unknown,

): boolean {

  if (!(error instanceof ApiClientError)) {

    return false;
  }

  return (

    error.status === 401 ||

    error.status === 403 ||

    error.code === "UNAUTHENTICATED" ||

    error.code === "FORBIDDEN"
  );
}


/* ============================================================
   SECTION 08 - Safe Filter Validation Error
   ============================================================ */

function filterValidationError(): ApiClientError {

  return new ApiClientError({

    code: "VALIDATION_ERROR",

    message:
      "The selected Copilot Studio reporting filters are invalid.",

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}


/* ============================================================
   SECTION 09 - Complete Dashboard Hook
   ============================================================ */

export function useCopilotStudioDashboard(

  filters: CopilotStudioDashboardFilters = {},

  options: CopilotStudioDashboardOptions = {},

) {

  const queryClient =
    useQueryClient();

  const cacheScope =
    resolveCacheScope(options);

  const [deniedScope, setDeniedScope] =
    useState<string | null>(null);

  const previousScope =
    useRef<string | null>(null);


  /* ----------------------------------------------------------
     Validate administrator access
     ---------------------------------------------------------- */

  const administratorAccess =
    useSyncExternalStore(

      subscribeDashboardAccess,

      () => canAccessDashboard(
        options,
      ),

      () => false,
    );

  const accessDenied = (

    cacheScope !== null &&

    deniedScope === cacheScope
  );

  const accessAllowed = (

    administratorAccess &&

    !accessDenied
  );


  /* ----------------------------------------------------------
     Validate reporting filters
     ---------------------------------------------------------- */

  const filterValidation =
    copilotStudioDashboardQuerySchema.safeParse(
      filters,
    );

  const validatedFilters =
    filterValidation.success

      ? filterValidation.data

      : null;

  const fallbackFilters: CopilotStudioValidatedFilters = {

    days: 28,

    environment: "ALL",

    mode: "business",
  };

  const effectiveFilters =
    validatedFilters ?? fallbackFilters;

  const enabled = (

    accessAllowed &&

    cacheScope !== null &&

    validatedFilters !== null
  );

  const queryScope = enabled

    ? cacheScope!

    : "disabled";


  /* ==========================================================
     SECTION 10 - Complete Dashboard Query
     ========================================================== */

  // COPILOT_STUDIO_QUERY_CACHE_OPTIMIZATION

  const studioDashboardQueryKey = copilotStudioDashboardQueryKeys.dashboard(

        queryScope,

        effectiveFilters,
      );

  const studioRefreshKey = JSON.stringify(
    studioDashboardQueryKey,
  );

  const studioRefreshRequest = useStudioRefreshRef<{
    key: string;
    pending: boolean;
  } | null>(null);

  const takeStudioRefresh = (): boolean => {
    const request = studioRefreshRequest.current;

    if (
      request === null ||
      request.key !== studioRefreshKey ||
      !request.pending
    ) {
      return false;
    }

    request.pending = false;

    return true;
  };


      const studioCacheKeyParts: readonly unknown[] =
        studioDashboardQueryKey;

      const studioCacheScope = studioCacheKeyParts[1];

      const studioScopedCache =
        studioCacheKeyParts[0] === "analytics" &&
        typeof studioCacheScope === "string" &&
        studioCacheScope.length > 0 &&
        studioCacheKeyParts[2] === "copilot-studio-dashboard";

  const dashboardQuery =
    useQuery<CopilotStudioDashboardResponse>({

      queryKey:
        studioDashboardQueryKey,

      queryFn:

        enabled && validatedFilters !== null

          ? async ({ signal }) => {

              if (
                signal.aborted ||
                !canAccessDashboard(options)
              ) {

                throw sessionAccessError();
              }

              const response =
                await copilotStudioDashboardApi.getDashboard(

                  validatedFilters,

                  { ...(
{ signal }
), forceRefresh: takeStudioRefresh() },
                );

              if (
                signal.aborted ||
                !canAccessDashboard(options)
              ) {

                throw sessionAccessError();
              }

              return response.data;
            }

          : skipToken,

      enabled,

      staleTime:
        DASHBOARD_STALE_TIME_MS,

      gcTime: enabled && studioScopedCache ? STUDIO_CACHE_RETENTION_MS : 0,

      retry: false,

      retryOnMount: false,

      placeholderData: undefined,

      initialData: undefined,

      refetchOnMount: true,

      refetchOnWindowFocus: false,

      refetchOnReconnect: false,

      refetchInterval: false,

      refetchIntervalInBackground: false,
    });


  /* ==========================================================
     SECTION 11 - Snapshot Status Query
     ========================================================== */

  const snapshotQuery =
    useQuery<CopilotStudioSnapshotStatusResponse>({

      queryKey:
        copilotStudioDashboardQueryKeys.snapshot(

          queryScope,

          effectiveFilters,
        ),

      queryFn:

        enabled && validatedFilters !== null

          ? async ({ signal }) => {

              if (
                signal.aborted ||
                !canAccessDashboard(options)
              ) {

                throw sessionAccessError();
              }

              const response =
                await copilotStudioDashboardApi.getSnapshotStatus(

                  {

                    environment:
                      validatedFilters.environment,

                    mode:
                      validatedFilters.mode,
                  },

                  { signal },
                );

              if (
                signal.aborted ||
                !canAccessDashboard(options)
              ) {

                throw sessionAccessError();
              }

              return response.data;
            }

          : skipToken,

      enabled,

      staleTime:
        SNAPSHOT_STALE_TIME_MS,

      gcTime: enabled && studioScopedCache ? STUDIO_CACHE_RETENTION_MS : 0,

      retry: false,

      retryOnMount: false,

      placeholderData: undefined,

      initialData: undefined,

      refetchOnMount: true,

      refetchOnWindowFocus: false,

      refetchOnReconnect: false,

      refetchInterval: false,

      refetchIntervalInBackground: false,
    });


  /* ==========================================================
     SECTION 12 - Authorization Failure Handling
     ========================================================== */

  const authorizationError = (

    accessDenied ||

    isAuthorizationError(
      dashboardQuery.error,
    ) ||

    isAuthorizationError(
      snapshotQuery.error,
    )
  );

  useEffect(() => {

    if (
      authorizationError &&
      cacheScope !== null
    ) {

      setDeniedScope(
        cacheScope,
      );
    }

  }, [

    authorizationError,

    cacheScope,
  ]);


  /* ==========================================================
     SECTION 13 - Administrator Cache Protection

     Remove Studio dashboard records when administrator
     access expires or the authenticated scope changes.
     ========================================================== */

  const activeScope = (

    accessAllowed &&

    !authorizationError

  )

    ? cacheScope

    : null;

  useEffect(() => {

    const oldScope =
      previousScope.current;

    if (
      oldScope !== null &&
      oldScope !== activeScope
    ) {

      const queryKey =
        copilotStudioDashboardQueryKeys.scope(
          oldScope,
        );

      void queryClient.cancelQueries({

        queryKey,
      });

      queryClient.removeQueries({

        queryKey,
      });
    }

    previousScope.current =
      activeScope;

  }, [

    activeScope,

    queryClient,
  ]);


  /* ==========================================================
     SECTION 14 - Manual Refresh
     ========================================================== */

  const refreshDashboard =
    dashboardQuery.refetch;

  const refreshSnapshot =
    snapshotQuery.refetch;

  const studioOriginalRefresh = useCallback(

    async (): Promise<void> => {

      if (
        !enabled ||
        authorizationError ||
        !canAccessDashboard(options)
      ) {

        return;
      }

      await Promise.all([

        refreshDashboard({

          cancelRefetch: false,
        }),

        refreshSnapshot({

          cancelRefetch: false,
        }),
      ]);
    },

    [

      enabled,

      authorizationError,

      options,

      refreshDashboard,

      refreshSnapshot,
    ],
  );

  const refresh = useCallback(
    async (
      ...args: Parameters<typeof studioOriginalRefresh>
    ) => {
      const fetchStatus = queryClient.getQueryState(
        studioDashboardQueryKey,
      )?.fetchStatus;

      // A request is already running.
      // Do not trigger another Dataverse retrieval.
      if (
        (
          fetchStatus !== undefined &&
          fetchStatus !== "idle"
        ) ||
        studioRefreshRequest.current?.key === studioRefreshKey
      ) {
        return;
      }

      const ticket = {
        key: studioRefreshKey,
        pending: true,
      };

      studioRefreshRequest.current = ticket;

      try {
        // Run the complete original refresh callback.
        // All existing authorization checks and
        // dashboard/snapshot refetches are preserved.
        return await studioOriginalRefresh(
          ...args,
        );
      } finally {
        if (
          studioRefreshRequest.current === ticket
        ) {
          studioRefreshRequest.current = null;
        }
      }
    },
    [
      studioOriginalRefresh,
      queryClient,
      studioDashboardQueryKey,
      studioRefreshKey,
    ],
  );



  /* ==========================================================
     SECTION 15 - Protected Dashboard Response
     ========================================================== */

  const canDisplayData = (

    enabled &&

    !authorizationError
  );

  const data = (

    canDisplayData &&

    !isAuthorizationError(dashboardQuery.error)

  )

    ? dashboardQuery.data ?? null

    : null;

  const snapshot = (

    canDisplayData &&

    !isAuthorizationError(snapshotQuery.error)

  )

    ? snapshotQuery.data ?? null

    : null;


  /* ==========================================================
     SECTION 16 - Loading and Error States
     ========================================================== */

  const isLoading = (

    canDisplayData &&

    dashboardQuery.isPending
  );

  const isRefreshing = (

    canDisplayData &&

    !dashboardQuery.isPending &&

    (
      dashboardQuery.isFetching ||
      snapshotQuery.isFetching
    )
  );

  const error =

    authorizationError

      ? sessionAccessError()

      : !filterValidation.success

        ? filterValidationError()

        : enabled

          ? dashboardQuery.error

          : null;

  const snapshotError =

    canDisplayData

      ? snapshotQuery.error

      : null;

  const dataAvailable = (

    data !== null &&

    data.data_available
  );


  /* ==========================================================
     SECTION 17 - Public Dashboard Result
     ========================================================== */

  const studioCacheAccessAllowed = Boolean(
    (accessAllowed) && !authorizationError,
  );

  useStudioCacheEffect(() => {
    if (!studioScopedCache) {
      return;
    }

    const queryPrefix = [
      "analytics",
      studioCacheScope,
      "copilot-studio-dashboard",
    ] as const;

    if (!studioCacheAccessAllowed) {
      studioRefreshRequest.current = null;

      void queryClient.cancelQueries({
        queryKey: queryPrefix,
      });

      queryClient.removeQueries({
        queryKey: queryPrefix,
      });

      return;
    }

    return () => {
      queueMicrotask(() => {
        const queries = queryClient
          .getQueryCache()
          .findAll({
            queryKey: queryPrefix,
          });

        for (const query of queries) {
          if (query.getObserversCount() !== 0) {
            continue;
          }

          void queryClient.cancelQueries({
            queryKey: query.queryKey,
            exact: true,
          });

          queryClient.removeQueries({
            queryKey: query.queryKey,
            exact: true,
          });
        }
      });
    };
  }, [
    queryClient,
    studioScopedCache,
    studioCacheScope,
    studioCacheAccessAllowed,
  ]);

  return {

    // Complete validated response

    data,

    snapshot,


    // Administrator access

    accessAllowed:
      accessAllowed && !authorizationError,

    authorizationError,

    previewMode:
      isPreviewEnabled(),


    // Reporting configuration

    filters:
      effectiveFilters,

    reportingPeriod:

      data !== null

        ? {

            start:
              data.period_start,

            end:
              data.period_end,
          }

        : null,

    environments:
      data?.environments ?? [],

    generatedAt:
      data?.generated_at ?? null,

    lastSyncAt:
      snapshot?.last_sync_at ?? null,


    // Loading and availability

    enabled,

    dataAvailable,

    isLoading,

    isRefreshing,

    isFetching:
      canDisplayData && dashboardQuery.isFetching,

    isSnapshotLoading:
      canDisplayData && snapshotQuery.isPending,

    isError:
      error !== null && (authorizationError || !dataAvailable),

    error,

    snapshotError,

    refreshError:
      canDisplayData && dataAvailable
        ? dashboardQuery.error
        : null,

    lastUpdatedAt:
      canDisplayData && dashboardQuery.dataUpdatedAt > 0
        ? dashboardQuery.dataUpdatedAt
        : null,


    // Overview

    overview:
      data?.overview ?? null,


    // Agent analytics

    agents:
      data?.agents ?? [],

    agentInventory:
      data?.agent_inventory ?? null,

    componentAnalytics:
      data?.components ?? null,

    topics:
      data?.components.topics ?? [],


    // Conversation analytics

    conversationAnalytics:
      data?.conversation_analytics ?? null,

    conversationDailyTrend:
      data?.conversation_analytics.daily_trend ?? [],

    channelDistribution:
      data?.conversation_analytics.channel_distribution ?? [],

    outcomeDistribution:
      data?.conversation_analytics.outcome_distribution ?? [],

    engagementDistribution:
      data?.conversation_analytics.engagement_distribution ?? [],


    // Complete employee analytics

    employeeAnalytics:
      data?.employee_analytics ?? null,

    employees:
      data?.employee_analytics.employees ?? [],

    employeeUsageFrequency:
      data?.employee_analytics.usage_frequency ?? [],

    employeeDailyTrend:
      data?.employee_analytics.daily_trend ?? [],


    // Department analytics

    departmentAnalytics:
      data?.department_analytics ?? null,

    departments:
      data?.department_analytics.departments ?? [],

    departmentDailyTrend:
      data?.department_analytics.daily_trend ?? [],


    // Token analytics

    tokenAnalytics:
      data?.token_analytics ?? null,

    tokenDailyTrend:
      data?.token_analytics.daily_trend ?? [],

    agentTokenUsage:
      data?.token_analytics.agent_usage ?? [],

    environmentTokenUsage:
      data?.token_analytics.environment_usage ?? [],


    // Estimated cost analytics

    costAnalytics:
      data?.cost_analytics ?? null,

    costConfiguration:
      data?.cost_analytics.configuration ?? null,

    costOverview:
      data?.cost_analytics.overview ?? null,

    costDailyTrend:
      data?.cost_analytics.daily_trend ?? [],

    agentCosts:
      data?.cost_analytics.agent_costs ?? [],

    environmentCosts:
      data?.cost_analytics.environment_costs ?? [],


    // Data quality and reporting limitations

    dataQuality:
      data?.data_quality ?? null,

    dataPolicy:
      data?.data_policy ?? null,

    limitations:
      data?.limitations ?? [],

    officialBillingAvailable:
      false as const,


    // Actions

    refresh,
  };
}


/* ============================================================
   SECTION 18 - Exported Hook Result Type
   ============================================================ */

export type CopilotStudioDashboardResult =
  ReturnType<
    typeof useCopilotStudioDashboard
  >;