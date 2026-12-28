/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Data Hook
   ========================================================= */

import {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  useRecommendations,
} from "../../../hooks/useAnalytics";

import {
  mapRecommendationReport,
} from "../recommendations.mapper";

import type {
  RecommendationRow,
} from "../recommendations.mapper";

import {
  DEFAULT_RECOMMENDATION_FILTERS,
  formatDate,
  formatDateRange,
  getCategorySummary,
  getPrioritySummary,
  getVisibleRecommendations,
  hasActiveFilters,
} from "../recommendations.utils";

import type {
  CategoryFilter,
  PriorityFilter,
  RecommendationFilterState,
  RecommendationSort,
} from "../recommendations.utils";

/* =========================================================
   SECTION 01 - Dashboard Access Configuration
   ========================================================= */

export interface RecommendationDashboardOptions {

  readonly enabled: boolean;

  readonly cacheScope: string;

}

/* =========================================================
   SECTION 02 - Dashboard Hook
   ========================================================= */

export function useRecommendationDashboard({
  enabled,
  cacheScope,
}: RecommendationDashboardOptions) {

  /* =======================================================
     SECTION 03 - Validate Access Configuration
     ======================================================= */

  const normalizedScope = cacheScope.trim();

  const canFetch =
    enabled === true &&
    normalizedScope.length > 0 &&
    normalizedScope !== "disabled";

  /* =======================================================
     SECTION 04 - Backend API Integration

     GET /api/v1/recommendations

     Authentication and response validation are handled
     by the existing analytics API infrastructure.
     ======================================================= */

  const query = useRecommendations({

    enabled: canFetch,

    cacheScope: canFetch
      ? normalizedScope
      : "disabled",

  });

  const {
    data: response,
    isFetching,
    isError,
    isLoading,
    refetch,
    dataUpdatedAt,
  } = query;

  /* =======================================================
     SECTION 05 - Dashboard Data Mapping
     ======================================================= */

  const dashboard = useMemo(() => {

    if (
      !canFetch ||
      isError ||
      !response?.data
    ) {
      return null;
    }

    return mapRecommendationReport(
      response.data,
    );

  }, [
    canFetch,
    isError,
    response,
  ]);

  /* =======================================================
     SECTION 06 - Data Availability
     ======================================================= */

  const dataAvailable =
    dashboard?.data_available === true;

  const recommendations =
    useMemo<readonly RecommendationRow[]>(() => {

      if (!dashboard || !dataAvailable) {
        return [];
      }

      return dashboard.recommendations;

    }, [
      dashboard,
      dataAvailable,
    ]);

  /* =======================================================
     SECTION 07 - Dashboard KPI Metrics
     ======================================================= */

  const metrics = dataAvailable
    ? dashboard?.metrics ?? null
    : null;

  /* =======================================================
     SECTION 08 - Priority Summary
     ======================================================= */

  const prioritySummary = useMemo(() => {

    return getPrioritySummary(
      recommendations,
    );

  }, [recommendations]);

  /* =======================================================
     SECTION 09 - Category Summary
     ======================================================= */

  const categorySummary = useMemo(() => {

    return getCategorySummary(
      recommendations,
    );

  }, [recommendations]);

  /* =======================================================
     SECTION 10 - Filter State
     ======================================================= */

  const [filters, setFilters] =
    useState<RecommendationFilterState>(
      DEFAULT_RECOMMENDATION_FILTERS,
    );

  /* =======================================================
     SECTION 11 - Search Handler
     ======================================================= */

  const setSearch = useCallback(
    (search: string) => {

      setFilters(previous => ({
        ...previous,
        search,
      }));

    },
    [],
  );

  /* =======================================================
     SECTION 12 - Priority Filter
     ======================================================= */

  const setPriority = useCallback(
    (priority: PriorityFilter) => {

      setFilters(previous => ({
        ...previous,
        priority,
      }));

    },
    [],
  );

  /* =======================================================
     SECTION 13 - Category Filter
     ======================================================= */

  const setCategory = useCallback(
    (category: CategoryFilter) => {

      setFilters(previous => ({
        ...previous,
        category,
      }));

    },
    [],
  );

  /* =======================================================
     SECTION 14 - Sort Handler
     ======================================================= */

  const setSort = useCallback(
    (sort: RecommendationSort) => {

      setFilters(previous => ({
        ...previous,
        sort,
      }));

    },
    [],
  );

  /* =======================================================
     SECTION 15 - Reset Filters
     ======================================================= */

  const resetFilters = useCallback(() => {

    setFilters(
      DEFAULT_RECOMMENDATION_FILTERS,
    );

  }, []);

  /* =======================================================
     SECTION 16 - Active Filters
     ======================================================= */

  const filtersActive = useMemo(() => {

    return hasActiveFilters(filters);

  }, [filters]);

  /* =======================================================
     SECTION 17 - Filtered Recommendation Queue
     ======================================================= */

  const visibleRecommendations = useMemo(() => {

    return getVisibleRecommendations(
      recommendations,
      filters,
    );

  }, [
    recommendations,
    filters,
  ]);

  /* =======================================================
     SECTION 18 - Recommendation Selection
     ======================================================= */

  const [selectedKey, setSelectedKey] =
    useState<string | null>(null);

  const selectRecommendation = useCallback(
    (key: string) => {

      setSelectedKey(key);

    },
    [],
  );

  /* =======================================================
     SECTION 19 - Selected Recommendation Details

     Automatically selects the first visible item when
     the previous selection is unavailable.
     ======================================================= */

  const selectedRecommendation =
    useMemo<RecommendationRow | null>(() => {

      if (visibleRecommendations.length === 0) {
        return null;
      }

      const selected =
        visibleRecommendations.find(
          item => item.key === selectedKey,
        );

      return (
        selected ??
        visibleRecommendations[0] ??
        null
      );

    }, [
      selectedKey,
      visibleRecommendations,
    ]);

  /* =======================================================
     SECTION 20 - Reporting Metadata
     ======================================================= */

  const reportingPeriod = dashboard
    ? formatDateRange(
        dashboard.start_date,
        dashboard.end_date,
      )
    : "Reporting period unavailable";

  const reportRefreshDate = formatDate(
    dashboard?.report_refresh_date,
  );

  const licenseSnapshotDate = formatDate(
    dashboard?.license_snapshot_date,
  );

  const periodCode =
    dashboard?.period_code ?? null;

  /* =======================================================
     SECTION 21 - Source Limitations
     ======================================================= */

  const sourceLimitations = useMemo(() => {

    return dashboard?.source_limitations ?? [];

  }, [dashboard]);

  /* =======================================================
     SECTION 22 - Dashboard Refresh

     Requests the latest available backend report.
     This does not trigger a Microsoft Graph sync.
     ======================================================= */

  const refresh = useCallback(async () => {

    if (!canFetch || isFetching) {
      return;
    }

    await refetch();

  }, [
    canFetch,
    isFetching,
    refetch,
  ]);

  /* =======================================================
     SECTION 23 - Dashboard Status
     ======================================================= */

  const loading =
    canFetch && isLoading;

  const refreshing =
    canFetch &&
    isFetching &&
    !isLoading;

  const hasError =
    canFetch && isError;

  const accessDisabled = !canFetch;

  const noData =
    canFetch &&
    !loading &&
    !hasError &&
    dashboard !== null &&
    !dataAvailable;

  const isEmpty =
    dataAvailable &&
    recommendations.length === 0;

  const noMatchingResults =
    dataAvailable &&
    recommendations.length > 0 &&
    visibleRecommendations.length === 0;

  /* =======================================================
     SECTION 24 - Last Successful Fetch
     ======================================================= */

  const lastFetchedAt =
    canFetch &&
    !hasError &&
    dataUpdatedAt > 0
      ? new Date(dataUpdatedAt)
      : null;

  /* =======================================================
     SECTION 25 - Public Dashboard Interface
     ======================================================= */

  return {

    /* Dashboard data */

    dashboard,

    dataAvailable,

    metrics,

    /* Recommendation collections */

    recommendations,

    visibleRecommendations,

    totalCount: recommendations.length,

    visibleCount: visibleRecommendations.length,

    /* Analytics summaries */

    prioritySummary,

    categorySummary,

    /* Selected recommendation */

    selectedRecommendation,

    selectedKey:
      selectedRecommendation?.key ?? null,

    selectRecommendation,

    /* Filters */

    filters,

    filtersActive,

    setSearch,

    setPriority,

    setCategory,

    setSort,

    resetFilters,

    /* Reporting metadata */

    reportingPeriod,

    reportRefreshDate,

    licenseSnapshotDate,

    periodCode,

    lastFetchedAt,

    sourceLimitations,

    /* Request status */

    loading,

    refreshing,

    hasError,

    accessDisabled,

    noData,

    isEmpty,

    noMatchingResults,

    /* Actions */

    refresh,

  };

}

/* =========================================================
   SECTION 26 - Dashboard Hook Return Type
   ========================================================= */

export type RecommendationDashboardState =
  ReturnType<typeof useRecommendationDashboard>;