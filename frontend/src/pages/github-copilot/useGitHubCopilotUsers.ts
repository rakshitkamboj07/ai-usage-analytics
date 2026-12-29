import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  githubCopilotUsersApi,
} from "../../services/githubCopilotUsersApi";

import {
  parseGitHubDeveloperId,
} from "../../schemas/githubCopilotUsers.schema";

import type {
  GitHubDeveloperActivityFilter,
  GitHubDeveloperLicenseFilter,
  GitHubDeveloperSortField,
  GitHubDeveloperSortDirection,
} from "../../schemas/githubCopilotUsers.schema";

import type {
  GitHubCopilotUsersParameters,
} from "../../services/githubCopilotUsersApi";

import {
  useGitHubScope,
} from "../admin/AdminIntegration";

// ============================================================
// SECTION 01 - Configuration
// ============================================================

const DEFAULT_PAGE = 1;

const DEFAULT_PAGE_SIZE = 10;

const DEFAULT_SORT_FIELD: GitHubDeveloperSortField =
  "active_days";

const DEFAULT_SORT_DIRECTION: GitHubDeveloperSortDirection =
  "desc";

const DEFAULT_ACTIVITY_FILTER: GitHubDeveloperActivityFilter =
  "all";

const DEFAULT_LICENSE_FILTER: GitHubDeveloperLicenseFilter =
  "all";

const SEARCH_DEBOUNCE_MS = 350;

const MAX_SEARCH_LENGTH = 100;

const MAX_PAGE_SIZE = 100;

const MAX_PAGE = 100000;

const DASHBOARD_STALE_TIME = 60_000;

const PROFILE_STALE_TIME = 60_000;

// ============================================================
// SECTION 02 - Directory Filter Types
// ============================================================

export interface GitHubDeveloperDirectoryFilters {
  search: string;

  activityStatus: GitHubDeveloperActivityFilter;

  licenseStatus: GitHubDeveloperLicenseFilter;

  sortBy: GitHubDeveloperSortField;

  sortDirection: GitHubDeveloperSortDirection;

  page: number;

  pageSize: number;
}

// ============================================================
// SECTION 03 - Default Directory Filters
// ============================================================

function createDefaultFilters():
  GitHubDeveloperDirectoryFilters {
  return {
    search: "",

    activityStatus: DEFAULT_ACTIVITY_FILTER,

    licenseStatus: DEFAULT_LICENSE_FILTER,

    sortBy: DEFAULT_SORT_FIELD,

    sortDirection: DEFAULT_SORT_DIRECTION,

    page: DEFAULT_PAGE,

    pageSize: DEFAULT_PAGE_SIZE,
  };
}

// ============================================================
// SECTION 04 - Query Keys
// ============================================================

export const githubCopilotUsersQueryKeys = {
  dashboard: (
    scope: string | null,
    parameters: GitHubCopilotUsersParameters,
  ) =>
    [
      "analytics",
      scope,
      "github-copilot",
      "users",
      "dashboard",
      parameters,
    ] as const,

  profile: (
    scope: string | null,
    githubUserId: number | null,
  ) =>
    [
      "analytics",
      scope,
      "github-copilot",
      "users",
      "profile",
      githubUserId,
    ] as const,
};

// ============================================================
// SECTION 05 - Search Normalization
// ============================================================

function normalizeDeveloperSearch(
  value: string,
): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .replace(/^@/, "")
    .slice(0, MAX_SEARCH_LENGTH);
}

// ============================================================
// SECTION 06 - GitHub Copilot Users Hook
// ============================================================

export function useGitHubCopilotUsers() {
  // ----------------------------------------------------------
  // Administrator Access
  // ----------------------------------------------------------

  const githubScope = useGitHubScope();

  const scope = githubScope || null;

  const enabled = Boolean(scope);

  // ----------------------------------------------------------
  // Directory State
  // ----------------------------------------------------------

  const [filters, setFilters] =
    useState<GitHubDeveloperDirectoryFilters>(
      createDefaultFilters,
    );

  const [searchInput, setSearchInput] =
    useState("");

  // ----------------------------------------------------------
  // Selected Developer State
  // ----------------------------------------------------------

  const [selection, setSelection] = useState<{
    scope: string;
    githubUserId: number;
  } | null>(null);

  const selectedDeveloperId =
    scope && selection?.scope === scope
      ? selection.githubUserId
      : null;

  // ==========================================================
  // SECTION 07 - Session Change Protection
  // ==========================================================

  useEffect(() => {
    setSearchInput("");

    setFilters(createDefaultFilters());

    setSelection(null);
  }, [scope]);

  // ==========================================================
  // SECTION 08 - Debounced Username Search
  // ==========================================================

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const normalizedSearch =
      normalizeDeveloperSearch(searchInput);

    if (normalizedSearch === filters.search) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setFilters((current) => ({
        ...current,

        search: normalizedSearch,

        page: DEFAULT_PAGE,
      }));
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [
    searchInput,
    filters.search,
    enabled,
    scope,
  ]);

  const isSearchPending =
    enabled &&
    normalizeDeveloperSearch(searchInput) !==
      filters.search;

  // ==========================================================
  // SECTION 09 - Dashboard Query Parameters
  // ==========================================================

  const parameters =
    useMemo<GitHubCopilotUsersParameters>(
      () => ({
        ...(filters.search
          ? { search: filters.search }
          : {}),

        activity_status: filters.activityStatus,

        license_status: filters.licenseStatus,

        sort_by: filters.sortBy,

        sort_direction: filters.sortDirection,

        page: filters.page,

        page_size: filters.pageSize,
      }),
      [filters],
    );

  // ==========================================================
  // SECTION 10 - Developer Dashboard Query
  // ==========================================================

  const dashboardQuery = useQuery({
    queryKey:
      githubCopilotUsersQueryKeys.dashboard(
        scope,
        parameters,
      ),

    queryFn: ({ signal }) => {
      if (!scope) {
        throw new Error(
          "Administrator verification required.",
        );
      }

      return githubCopilotUsersApi.getDashboard(
        parameters,
        { signal },
      );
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
  // SECTION 11 - Individual Developer Profile Query
  // ==========================================================

  const profileQuery = useQuery({
    queryKey:
      githubCopilotUsersQueryKeys.profile(
        scope,
        selectedDeveloperId,
      ),

    queryFn: ({ signal }) => {
      if (
        !scope ||
        selectedDeveloperId === null
      ) {
        throw new Error(
          "Developer profile access unavailable.",
        );
      }

      return githubCopilotUsersApi.getDeveloperProfile(
        selectedDeveloperId,
        { signal },
      );
    },

    enabled:
      enabled &&
      selectedDeveloperId !== null,

    staleTime: PROFILE_STALE_TIME,

    gcTime: 0,

    retry: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: false,

    placeholderData: undefined,
  });

  // ==========================================================
  // SECTION 12 - Dashboard Data Resolution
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

  // ----------------------------------------------------------
  // Dashboard Sections
  // ----------------------------------------------------------

  const kpis = data?.kpis ?? null;

  const developers = data?.developers ?? [];

  const activityDistribution =
    data?.activity_distribution ?? [];

  const developerRanking =
    data?.developer_ranking ?? [];

  const creditRanking =
    data?.credit_ranking ?? [];

  const productivityRanking =
    data?.productivity_ranking ?? [];

  const dailyActivity =
    data?.daily_activity ?? [];

  const insights =
    data?.insights ?? [];

  const dataQuality =
    data?.data_quality ?? null;

  const pagination =
    response?.pagination ?? null;

  const sourceLimitations =
    response?.source_limitations ?? [];

  // ==========================================================
  // SECTION 13 - Developer Profile Resolution
  // ==========================================================

  const profile =
    enabled &&
    selectedDeveloperId !== null &&
    !profileQuery.isError &&
    profileQuery.data?.developer.github_user_id ===
      selectedDeveloperId
      ? profileQuery.data
      : null;

  const selectedDeveloper =
    profile?.developer ?? null;

  const developerDailyActivity =
    profile?.daily_activity ?? [];

  const developerDataQuality =
    profile?.data_quality ?? null;

  const isProfileOpen =
    enabled &&
    selectedDeveloperId !== null;

  // ==========================================================
  // SECTION 14 - Username Search Controls
  // ==========================================================

  const updateSearch = useCallback(
    (value: string) => {
      setSearchInput(
        value.slice(0, MAX_SEARCH_LENGTH),
      );
    },
    [],
  );

  const clearSearch = useCallback(() => {
    setSearchInput("");

    setFilters((current) => ({
      ...current,

      search: "",

      page: DEFAULT_PAGE,
    }));
  }, []);

  // ==========================================================
  // SECTION 15 - Activity Status Filtering
  // ==========================================================

  const setActivityStatus = useCallback(
    (
      activityStatus: GitHubDeveloperActivityFilter,
    ) => {
      setFilters((current) => ({
        ...current,

        activityStatus,

        page: DEFAULT_PAGE,
      }));
    },
    [],
  );

  // ==========================================================
  // SECTION 16 - License Status Filtering
  // ==========================================================

  const setLicenseStatus = useCallback(
    (
      licenseStatus: GitHubDeveloperLicenseFilter,
    ) => {
      setFilters((current) => ({
        ...current,

        licenseStatus,

        page: DEFAULT_PAGE,
      }));
    },
    [],
  );

  // ==========================================================
  // SECTION 17 - Directory Sorting
  // ==========================================================

  const setSorting = useCallback(
    (
      sortBy: GitHubDeveloperSortField,
      sortDirection: GitHubDeveloperSortDirection,
    ) => {
      setFilters((current) => ({
        ...current,

        sortBy,

        sortDirection,

        page: DEFAULT_PAGE,
      }));
    },
    [],
  );

  const toggleSorting = useCallback(
    (sortBy: GitHubDeveloperSortField) => {
      setFilters((current) => {
        const sameField =
          current.sortBy === sortBy;

        const sortDirection:
          GitHubDeveloperSortDirection =
          sameField
            ? current.sortDirection === "asc"
              ? "desc"
              : "asc"
            : sortBy === "github_login"
              ? "asc"
              : "desc";

        return {
          ...current,

          sortBy,

          sortDirection,

          page: DEFAULT_PAGE,
        };
      });
    },
    [],
  );

  // ==========================================================
  // SECTION 18 - Pagination Controls
  // ==========================================================

  const setPage = useCallback(
    (page: number) => {
      if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        page > MAX_PAGE
      ) {
        return;
      }

      if (
        pagination &&
        page > Math.max(
          1,
          pagination.total_pages,
        )
      ) {
        return;
      }

      setFilters((current) => ({
        ...current,

        page,
      }));
    },
    [pagination],
  );

  const nextPage = useCallback(() => {
    if (
      !pagination?.has_next ||
      dashboardQuery.isFetching
    ) {
      return;
    }

    setPage(pagination.page + 1);
  }, [
    pagination,
    dashboardQuery.isFetching,
    setPage,
  ]);

  const previousPage = useCallback(() => {
    if (
      !pagination?.has_previous ||
      dashboardQuery.isFetching
    ) {
      return;
    }

    setPage(pagination.page - 1);
  }, [
    pagination,
    dashboardQuery.isFetching,
    setPage,
  ]);

  const setPageSize = useCallback(
    (pageSize: number) => {
      if (
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > MAX_PAGE_SIZE
      ) {
        return;
      }

      setFilters((current) => ({
        ...current,

        pageSize,

        page: DEFAULT_PAGE,
      }));
    },
    [],
  );

  // ==========================================================
  // SECTION 19 - Reset Directory Filters
  // ==========================================================

  const resetFilters = useCallback(() => {
    setSearchInput("");

    setFilters(createDefaultFilters());
  }, []);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.activityStatus !==
      DEFAULT_ACTIVITY_FILTER ||
    filters.licenseStatus !==
      DEFAULT_LICENSE_FILTER ||
    filters.sortBy !== DEFAULT_SORT_FIELD ||
    filters.sortDirection !==
      DEFAULT_SORT_DIRECTION ||
    filters.pageSize !== DEFAULT_PAGE_SIZE;

  // ==========================================================
  // SECTION 20 - Developer Profile Controls
  // ==========================================================

  const openDeveloperProfile = useCallback(
    (githubUserId: number) => {
      if (!scope) {
        return;
      }

      const validatedId =
        parseGitHubDeveloperId(githubUserId);

      setSelection({
        scope,

        githubUserId: validatedId,
      });
    },
    [scope],
  );

  const closeDeveloperProfile =
    useCallback(() => {
      setSelection(null);
    }, []);

  // ==========================================================
  // SECTION 21 - Manual Dashboard Refresh
  // ==========================================================

  const {
    refetch: refetchDashboard,
  } = dashboardQuery;

  const {
    refetch: refetchProfile,
  } = profileQuery;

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

  const refreshDeveloperProfile =
    useCallback(async () => {
      if (
        !scope ||
        selectedDeveloperId === null
      ) {
        return;
      }

      await refetchProfile({
        cancelRefetch: false,
      });
    }, [
      scope,
      selectedDeveloperId,
      refetchProfile,
    ]);

  const refreshAll =
    useCallback(async () => {
      if (!scope) {
        return;
      }

      await Promise.all([
        refetchDashboard({
          cancelRefetch: false,
        }),

        selectedDeveloperId !== null
          ? refetchProfile({
              cancelRefetch: false,
            })
          : Promise.resolve(),
      ]);
    }, [
      scope,
      selectedDeveloperId,
      refetchDashboard,
      refetchProfile,
    ]);

  // ==========================================================
  // SECTION 22 - Dashboard Loading States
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
    ? "Unable to retrieve GitHub Copilot developer analytics."
    : null;

  // ==========================================================
  // SECTION 23 - Developer Profile Loading States
  // ==========================================================

  const isProfileLoading =
    isProfileOpen &&
    profileQuery.isPending;

  const isProfileFetching =
    isProfileOpen &&
    profileQuery.isFetching;

  const isProfileRefreshing =
    isProfileOpen &&
    profileQuery.isRefetching;

  const isProfileError =
    isProfileOpen &&
    profileQuery.isError;

  const profileErrorMessage =
    isProfileError
      ? "Unable to retrieve the selected developer profile."
      : null;

  // ==========================================================
  // SECTION 24 - Directory Summary
  // ==========================================================

  const totalRecords =
    pagination?.total_records ?? 0;

  const totalPages =
    pagination?.total_pages ?? 0;

  const firstRecord =
    pagination && developers.length > 0
      ? (pagination.page - 1) *
          pagination.page_size +
        1
      : 0;

  const lastRecord =
    firstRecord > 0
      ? Math.min(
          firstRecord + developers.length - 1,
          totalRecords,
        )
      : 0;

  const isDirectoryEmpty =
    dataAvailable &&
    !isFetching &&
    developers.length === 0;

  // ==========================================================
  // SECTION 25 - Public Hook Interface
  // ==========================================================

  return {
    // --------------------------------------------------------
    // Access
    // --------------------------------------------------------

    enabled,

    // --------------------------------------------------------
    // Dashboard Data
    // --------------------------------------------------------

    data,

    dataAvailable,

    noDataAvailable,

    enterprise:
      response?.enterprise ?? null,

    reportStart:
      response?.report_start ?? null,

    reportEnd:
      response?.report_end ?? null,

    snapshotId:
      response?.snapshot_id ?? null,

    // --------------------------------------------------------
    // Analytics
    // --------------------------------------------------------

    kpis,

    developers,

    activityDistribution,

    developerRanking,

    creditRanking,

    productivityRanking,

    dailyActivity,

    insights,

    dataQuality,

    sourceLimitations,

    // --------------------------------------------------------
    // Dashboard Status
    // --------------------------------------------------------

    isLoading,

    isFetching,

    isRefreshing,

    isError,

    errorMessage,

    // --------------------------------------------------------
    // Search
    // --------------------------------------------------------

    searchInput,

    updateSearch,

    clearSearch,

    isSearchPending,

    // --------------------------------------------------------
    // Filters and Sorting
    // --------------------------------------------------------

    filters,

    setActivityStatus,

    setLicenseStatus,

    setSorting,

    toggleSorting,

    resetFilters,

    hasActiveFilters,

    // --------------------------------------------------------
    // Pagination
    // --------------------------------------------------------

    pagination,

    totalRecords,

    totalPages,

    firstRecord,

    lastRecord,

    setPage,

    nextPage,

    previousPage,

    setPageSize,

    isDirectoryEmpty,

    // --------------------------------------------------------
    // Developer Profile
    // --------------------------------------------------------

    profile,

    selectedDeveloper,

    selectedDeveloperId,

    developerDailyActivity,

    developerDataQuality,

    openDeveloperProfile,

    closeDeveloperProfile,

    isProfileOpen,

    isProfileLoading,

    isProfileFetching,

    isProfileRefreshing,

    isProfileError,

    profileErrorMessage,

    // --------------------------------------------------------
    // Refresh Controls
    // --------------------------------------------------------

    refreshDashboard,

    refreshDeveloperProfile,

    refreshAll,
  };
}

// ============================================================
// SECTION 26 - Exported Hook Return Type
// ============================================================

export type GitHubCopilotUsersHook =
  ReturnType<typeof useGitHubCopilotUsers>;