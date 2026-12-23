import {
  AlertCircle,
  LockKeyhole,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

import { useAdminOverview } from "../../hooks/useAdminOverview";

import AdminHeader from "./components/AdminHeader";

import AdminKpiCards from "./components/AdminKpiCards";

import AdminAutomationOverview from "./components/AdminAutomationOverview";

import AdminSyncHealthChart from "./components/AdminSyncHealthChart";

import AdminPerformanceChart from "./components/AdminPerformanceChart";

import AdminTriggerChart from "./components/AdminTriggerChart";

import AdminDatasetFreshness from "./components/AdminDatasetFreshness";

import AdminSystemHealth from "./components/AdminSystemHealth";

import AdminExecutionHistory from "./components/AdminExecutionHistory";

// ============================================================
// AI Usage Pulse - Administration Dashboard
// ============================================================

export interface AdminOverviewProps {
  enabled: boolean;

  cacheScope: string | null;

  administratorAccess?: boolean;

  autoRefresh?: boolean;
}

// ============================================================
// Loading State
// ============================================================

function AdminDashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading administration dashboard"
      className="space-y-5"
    >
      <span className="sr-only">
        Loading administration dashboard...
      </span>

      <AdminKpiCards
        data={null}
        isLoading={true}
        isRestricted={false}
      />

      <div
        className="
          motion-safe:animate-pulse rounded-2xl
          border border-slate-200 bg-white p-6
        "
      >
        <div className="h-5 w-48 rounded bg-slate-100" />

        <div
          className="
            mt-6 grid grid-cols-1 gap-4
            sm:grid-cols-2 xl:grid-cols-4
          "
        >
          {Array.from({ length: 4 }).map(
            (_, index) => (
              <div
                key={index}
                className="h-28 rounded-xl bg-slate-100"
              />
            ),
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {Array.from({ length: 2 }).map(
          (_, index) => (
            <div
              key={index}
              className="
                motion-safe:animate-pulse rounded-2xl
                border border-slate-200 bg-white p-6
              "
            >
              <div className="h-5 w-48 rounded bg-slate-100" />

              <div className="mt-6 h-64 rounded-xl bg-slate-100" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}

// ============================================================
// Restricted Access State
// ============================================================

function AdminRestrictedState() {
  return (
    <section
      role="alert"
      className="
        flex min-h-96 flex-col items-center
        justify-center rounded-2xl
        border border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >
      <div
        className="
          flex h-16 w-16 items-center
          justify-center rounded-2xl
          bg-amber-50 text-amber-600
        "
      >
        <LockKeyhole size={30} />
      </div>

      <h2 className="mt-5 text-xl font-semibold text-slate-900">
        Administrator access required
      </h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
        This dashboard contains operational information
        available to authorized administrators.
        Contact your administrator if you require access.
      </p>
    </section>
  );
}

// ============================================================
// Disabled Session State
// ============================================================

function AdminDisabledState() {
  return (
    <section
      className="
        flex min-h-80 flex-col items-center
        justify-center rounded-2xl
        border border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >
      <div
        className="
          flex h-16 w-16 items-center
          justify-center rounded-2xl
          bg-slate-100 text-slate-500
        "
      >
        <ShieldAlert size={30} />
      </div>

      <h2 className="mt-5 text-xl font-semibold text-slate-900">
        Administration unavailable
      </h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
        An authorized session is required to load
        administration data.
      </p>
    </section>
  );
}

// ============================================================
// Error State
// ============================================================

interface AdminErrorStateProps {
  isFetching: boolean;

  onRetry: () => void | Promise<void>;
}

function AdminErrorState({
  isFetching,
  onRetry,
}: AdminErrorStateProps) {
  return (
    <section
      role="alert"
      className="
        flex min-h-96 flex-col items-center
        justify-center rounded-2xl
        border border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >
      <div
        className="
          flex h-16 w-16 items-center
          justify-center rounded-2xl
          bg-red-50 text-red-600
        "
      >
        <AlertCircle size={30} />
      </div>

      <h2 className="mt-5 text-xl font-semibold text-slate-900">
        Unable to load administration data
      </h2>

      <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">
        The administration service could not provide
        the latest overview. Check your connection and
        try again.
      </p>

      <button
        type="button"
        disabled={isFetching}
        onClick={() => void onRetry()}
        className="
          mt-6 inline-flex items-center gap-2
          rounded-xl bg-teal-700 px-5 py-2.5
          text-sm font-medium text-white
          hover:bg-teal-800
          disabled:cursor-not-allowed
          disabled:opacity-50
        "
      >
        <RefreshCw
          size={16}
          className={
            isFetching
              ? "motion-safe:animate-spin"
              : ""
          }
        />

        {isFetching ? "Retrying..." : "Try again"}
      </button>
    </section>
  );
}

// ============================================================
// Main Administration Page
// ============================================================

export default function AdminOverview({
  enabled,
  cacheScope,
  administratorAccess,
  autoRefresh = true,
}: AdminOverviewProps) {
  const overview = useAdminOverview({
    enabled,

    cacheScope,

    autoRefresh,

    ...(administratorAccess === undefined
      ? {}
      : { administratorAccess }),
  });

  const {
    data,
    isLoading,
    isFetching,
    isError,
    isEnabled,
    isPreview,
    isRestricted,
    lastUpdatedAt,
    refreshIntervalMs,
    refresh,
  } = overview;

  // ----------------------------------------------------------
  // Restricted or disabled sessions must never render
  // previously cached administration information.
  // ----------------------------------------------------------

  if (isRestricted) {
    return (
      <div className="min-w-0 space-y-5">
        <AdminRestrictedState />
      </div>
    );
  }

  if (!enabled || !isEnabled || !cacheScope) {
    return (
      <div className="min-w-0 space-y-5">
        <AdminDisabledState />
      </div>
    );
  }

  // ----------------------------------------------------------
  // Administration dashboard
  // ----------------------------------------------------------

  return (
    <div
      className="
        min-w-0 space-y-5 pb-6
      "
      aria-busy={isFetching}
    >
      <AdminHeader
        databaseStatus={
          isError
            ? null
            : data?.database.status ?? null
        }
        lastUpdatedAt={lastUpdatedAt}
        refreshIntervalMs={refreshIntervalMs}
        isLoading={isLoading}
        isFetching={isFetching}
        isPreview={isPreview}
        isRestricted={isRestricted}
        onRefresh={refresh}
      />

      {isLoading && !data ? (
        <AdminDashboardSkeleton />
      ) : isError || !data ? (
        <AdminErrorState
          isFetching={isFetching}
          onRetry={refresh}
        />
      ) : (
        <>
          {/* Primary administration metrics */}

          <AdminKpiCards
            data={data}
            isLoading={false}
            isRestricted={false}
          />

          {/* Synchronization automation */}

          <AdminAutomationOverview
            data={data}
          />

          {/* Synchronization analytics */}

          <div
            className="
              grid min-w-0 grid-cols-1
              gap-5 xl:grid-cols-5
            "
          >
            <div className="min-w-0 xl:col-span-2">
              <AdminSyncHealthChart
                data={data}
              />
            </div>

            <div className="min-w-0 xl:col-span-3">
              <AdminPerformanceChart
                data={data}
              />
            </div>
          </div>

          {/* Execution triggers and dataset freshness */}

          <div
            className="
              grid min-w-0 grid-cols-1
              gap-5 xl:grid-cols-5
            "
          >
            <div className="min-w-0 xl:col-span-2">
              <AdminTriggerChart
                data={data}
              />
            </div>

            <div className="min-w-0 xl:col-span-3">
              <AdminDatasetFreshness
                data={data}
              />
            </div>
          </div>

          {/* Database and operational health */}

          <AdminSystemHealth
            data={data}
          />

          {/* Recent execution history */}

          <AdminExecutionHistory
            runs={data.recent_runs}
          />

          {/* Read-only monitoring information */}

          <footer
            className="
              flex flex-wrap items-center
              justify-between gap-2 px-1
              text-xs text-slate-400
            "
          >
            <span>
              Administration · Read-only monitoring
            </span>

            <span>
              Refreshing this dashboard does not start
              a synchronization.
            </span>
          </footer>
        </>
      )}
    </div>
  );
}