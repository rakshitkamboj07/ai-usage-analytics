import { useCallback } from "react";

import { useQuery } from "@tanstack/react-query";

import {
  githubCopilotSurfacesApi,
} from "../../services/githubCopilotSurfacesApi";

import {
  useGitHubScope,
} from "../admin/AdminIntegration";

// ============================================================
// SECTION 01 - Configuration
// ============================================================

const DASHBOARD_STALE_TIME = 60_000;

// ============================================================
// SECTION 02 - Session Scoped Query Keys
// ============================================================

export const githubCopilotSurfacesQueryKeys = {
  dashboard: (scope: string | null) =>
    [
      "analytics",
      scope,
      "github-copilot",
      "surfaces",
      "dashboard",
    ] as const,
};

// ============================================================
// SECTION 03 - GitHub Copilot Surface Analytics Hook
// ============================================================

export function useGitHubCopilotSurfaces() {
  // ----------------------------------------------------------
  // Administrator Access
  // ----------------------------------------------------------

  const githubScope = useGitHubScope();

  const scope = githubScope || null;

  const enabled = Boolean(scope);

  // ==========================================================
  // SECTION 04 - Dashboard Query
  // ==========================================================

  const dashboardQuery = useQuery({
    queryKey:
      githubCopilotSurfacesQueryKeys.dashboard(
        scope,
      ),

    queryFn: ({ signal }) => {
      if (!scope) {
        throw new Error(
          "Administrator verification required.",
        );
      }

      return githubCopilotSurfacesApi.getDashboard({
        signal,
      });
    },

    enabled,

    staleTime: DASHBOARD_STALE_TIME,

    gcTime: 0,

    retry: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    placeholderData: undefined,
  });

  // ==========================================================
  // SECTION 05 - Dashboard Data Resolution
  // ==========================================================

  const response =
    enabled && !dashboardQuery.isError
      ? dashboardQuery.data
      : undefined;

  const data =
    response?.data_available === true
      ? response
      : null;

  const dataAvailable = data !== null;

  const noDataAvailable =
    enabled &&
    response?.data_available === false;

  // ==========================================================
  // SECTION 06 - Token KPI Cards
  // ==========================================================

  const kpis = data?.kpis ?? null;

  const totalTokens =
    kpis?.total_tokens ?? null;

  const promptTokens =
    kpis?.prompt_tokens ?? null;

  const outputTokens =
    kpis?.output_tokens ?? null;

  const totalRequests =
    kpis?.total_requests ?? null;

  const totalSessions =
    kpis?.total_sessions ?? null;

  const averageTokensPerRequest =
    kpis?.avg_tokens_per_request ?? null;

  const developersWithTokenRecords =
    kpis?.developers_with_token_records ?? null;

  const clientCount =
    kpis?.client_count ?? null;

  const modelCount =
    kpis?.model_count ?? null;

  // ==========================================================
  // SECTION 07 - Token Summaries
  // ==========================================================

  const tokenSummary =
    data?.token_summary ?? null;

  const modelTokenSummary =
    data?.model_token_summary ?? null;

  // ==========================================================
  // SECTION 08 - Daily Token Analytics
  // ==========================================================

  const dailyTokenUsage =
    data?.daily_token_usage ?? [];

  const tokenDistribution =
    data?.token_distribution ?? [];

  // ==========================================================
  // SECTION 09 - Client and Model Analytics
  // ==========================================================

  const clients =
    data?.clients ?? [];

  const modelTokenUsage =
    data?.model_token_usage ?? [];

  const clientModelUsage =
    data?.client_model_usage ?? [];

  const modelSelectionUsage =
    data?.model_selection_usage ?? [];

  const clientModelDetails =
    data?.client_model_details ?? [];

  // ==========================================================
  // SECTION 10 - Surface Productivity Analytics
  // ==========================================================

  const ides =
    data?.ides ?? [];

  const features =
    data?.features ?? [];

  const languages =
    data?.languages ?? [];

  const models =
    data?.models ?? [];

  const languageFeatures =
    data?.language_features ?? [];

  const languageModels =
    data?.language_models ?? [];

  const modelFeatures =
    data?.model_features ?? [];

  // ==========================================================
  // SECTION 11 - Advanced Copilot Capabilities
  // ==========================================================

  const plugins =
    data?.plugins ?? [];

  const skills =
    data?.skills ?? [];

  const mcp =
    data?.mcp ?? [];

  const slashCommands =
    data?.slash_commands ?? [];

  const cli =
    data?.cli ?? [];

  // ==========================================================
  // SECTION 12 - Reporting Data Quality
  // ==========================================================

  const dataQuality =
    data?.data_quality ?? null;

  const sourceLimitations =
    response?.source_limitations ?? [];

  const completeTokenCoverage =
    dataQuality?.complete_token_coverage ?? false;

  const completeModelTokenCoverage =
    dataQuality?.complete_model_token_coverage ?? false;

  const completeAverageCoverage =
    dataQuality?.complete_average_coverage ?? false;

  const observedDays =
    dataQuality?.observed_days ?? null;

  const missingDays =
    dataQuality?.missing_days ?? null;

  // ==========================================================
  // SECTION 13 - Analytics Availability
  // ==========================================================

  const hasTokenData =
    dataAvailable &&
    totalTokens !== null;

  const hasClientData =
    clients.length > 0;

  const hasModelData =
    modelTokenUsage.length > 0;

  const hasDailyTokenData =
    dailyTokenUsage.some(
      (row) => row.total_tokens !== null,
    );

  const hasSurfaceData =
    (dataQuality?.surface_records ?? 0) > 0;

  // ==========================================================
  // SECTION 14 - Dashboard Loading States
  // ==========================================================

  const isLoading =
    enabled &&
    dashboardQuery.isPending;

  const isFetching =
    enabled &&
    dashboardQuery.isFetching;

  const isRefreshing =
    enabled &&
    dashboardQuery.isRefetching;

  const isError =
    enabled &&
    dashboardQuery.isError;

  const errorMessage = isError
    ? "Unable to retrieve GitHub Copilot surface analytics."
    : null;

  // ==========================================================
  // SECTION 15 - Manual Dashboard Refresh
  // ==========================================================

  const {
    refetch: refetchDashboard,
  } = dashboardQuery;

  const refreshDashboard =
    useCallback(async () => {
      if (!scope) {
        return;
      }

      await refetchDashboard({
        cancelRefetch: false,
      });
    }, [
      scope,
      refetchDashboard,
    ]);

  // ==========================================================
  // SECTION 16 - Public Hook Interface
  // ==========================================================

  return {
    // Administrator access

    enabled,

    // Dashboard response

    data,

    dataAvailable,

    noDataAvailable,

    // Reporting metadata

    enterprise:
      response?.enterprise ?? null,

    periodCode:
      response?.period_code ?? null,

    reportStart:
      response?.report_start ?? null,

    reportEnd:
      response?.report_end ?? null,

    snapshotId:
      response?.snapshot_id ?? null,

    // KPI cards

    kpis,

    totalTokens,

    promptTokens,

    outputTokens,

    totalRequests,

    totalSessions,

    averageTokensPerRequest,

    developersWithTokenRecords,

    clientCount,

    modelCount,

    // Token summaries

    tokenSummary,

    modelTokenSummary,

    // Token trends

    dailyTokenUsage,

    tokenDistribution,

    // Client and model analytics

    clients,

    modelTokenUsage,

    clientModelUsage,

    modelSelectionUsage,

    clientModelDetails,

    // Surface analytics

    ides,

    features,

    languages,

    models,

    languageFeatures,

    languageModels,

    modelFeatures,

    // Advanced capabilities

    plugins,

    skills,

    mcp,

    slashCommands,

    cli,

    // Data quality

    dataQuality,

    sourceLimitations,

    completeTokenCoverage,

    completeModelTokenCoverage,

    completeAverageCoverage,

    observedDays,

    missingDays,

    // Data availability

    hasTokenData,

    hasClientData,

    hasModelData,

    hasDailyTokenData,

    hasSurfaceData,

    // Loading states

    isLoading,

    isFetching,

    isRefreshing,

    isError,

    errorMessage,

    // Refresh controls

    refreshDashboard,
  };
}

// ============================================================
// SECTION 17 - Exported Hook Return Type
// ============================================================

export type GitHubCopilotSurfacesHook =
  ReturnType<typeof useGitHubCopilotSurfaces>;