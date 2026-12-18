import {
  Database,
  RefreshCw,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
  Info,
  Clock3,
} from "lucide-react";

import {
  useDataSources,
} from "../../hooks/useAnalytics";

import {
  hasActivePreviewSession,
} from "../../services/previewSession";

import {
  mapDataSources,
} from "./dataSources.mapper";

import type {
  DataSourcesProps,
} from "./dataSources.types";

import DatasetFreshness
  from "./components/DatasetFreshness";

import SynchronizationHealth
  from "./components/SynchronizationHealth";

import InventoryCoverage
  from "./components/InventoryCoverage";

import SynchronizationHistory
  from "./components/SynchronizationHistory";

import DataGovernance
  from "./components/DataGovernance";


/* =========================================
   SECTION 01 - Report Timestamp Formatting
   ========================================= */

function formatReportTimestamp(
  value: string | null,
): string {

  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    },
  ).format(date) + " IST";

}


/* =========================================
   SECTION 02 - Loading State
   ========================================= */

function LoadingState() {

  return (

    <section
      role="status"
      aria-label="Loading data sources"
      className="space-y-5"
    >

      {/* Dataset table skeleton */}

      <div
        className="
          rounded-2xl border
          border-slate-200 bg-white
          p-6 shadow-sm
        "
      >

        <div
          className="
            animate-pulse space-y-5
            motion-reduce:animate-none
          "
        >

          <div
            className="
              h-5 w-44 rounded-md
              bg-slate-200
            "
          />

          <div
            className="
              h-3 w-2/3 max-w-md
              rounded-md bg-slate-100
            "
          />

          <div
            className="
              h-10 w-full rounded-lg
              bg-slate-100
            "
          />

          {Array.from(
            { length: 4 },
            (_, index) => (

              <div
                key={index}
                className="
                  flex items-center
                  gap-4 border-b
                  border-slate-100 pb-4
                "
              >

                <div
                  className="
                    h-10 w-10 shrink-0
                    rounded-xl bg-slate-100
                  "
                />

                <div
                  className="
                    h-4 flex-1 rounded
                    bg-slate-100
                  "
                />

                <div
                  className="
                    hidden h-4 flex-1
                    rounded bg-slate-100
                    sm:block
                  "
                />

                <div
                  className="
                    hidden h-4 w-28
                    rounded bg-slate-100
                    md:block
                  "
                />

                <div
                  className="
                    h-6 w-20 rounded-full
                    bg-slate-100
                  "
                />

              </div>

            ),
          )}

        </div>

      </div>


      {/* Monitoring cards skeleton */}

      <div
        className="
          grid grid-cols-1
          gap-5 xl:grid-cols-2
        "
      >

        {Array.from(
          { length: 2 },
          (_, index) => (

            <div
              key={index}
              className="
                min-h-[300px]
                rounded-2xl border
                border-slate-200
                bg-white p-6 shadow-sm
              "
            >

              <div
                className="
                  animate-pulse space-y-5
                  motion-reduce:animate-none
                "
              >

                <div
                  className="
                    h-5 w-48
                    rounded bg-slate-200
                  "
                />

                <div
                  className="
                    h-3 w-3/4
                    rounded bg-slate-100
                  "
                />

                <div
                  className="
                    h-12 w-36
                    rounded-lg bg-slate-100
                  "
                />

                <div
                  className="
                    h-28 w-full
                    rounded-xl bg-slate-100
                  "
                />

              </div>

            </div>

          ),
        )}

      </div>


      <div
        className="
          flex items-center justify-center
          gap-2 py-2 text-sm text-slate-500
        "
      >

        <LoaderCircle
          size={18}
          className="
            animate-spin text-teal-600
            motion-reduce:animate-none
          "
          aria-hidden="true"
        />

        Loading data source information...

      </div>

    </section>

  );

}


/* =========================================
   SECTION 03 - Access Required
   ========================================= */

function AccessRequired() {

  return (

    <section
      className="
        flex min-h-[340px]
        flex-col items-center
        justify-center gap-4
        rounded-2xl border
        border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >

      <div
        className="
          flex h-14 w-14
          items-center justify-center
          rounded-2xl bg-slate-100
        "
      >

        <ShieldCheck
          size={28}
          className="text-slate-500"
          aria-hidden="true"
        />

      </div>

      <div>

        <h2
          className="
            text-base font-semibold
            text-slate-800
          "
        >
          Authorized analytics access required
        </h2>

        <p
          className="
            mt-2 max-w-md text-sm
            leading-relaxed text-slate-500
          "
        >
          Connect to an approved analytics session
          to view dataset freshness, inventory
          coverage and synchronization history.
        </p>

      </div>

    </section>

  );

}


/* =========================================
   SECTION 04 - Error State
   ========================================= */

function ErrorState({
  onRetry,
  isFetching,
}: {
  readonly onRetry: () => void;
  readonly isFetching: boolean;
}) {

  return (

    <section
      role="alert"
      className="
        flex min-h-[320px]
        flex-col items-center
        justify-center gap-4
        rounded-2xl border
        border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >

      <div
        className="
          flex h-14 w-14
          items-center justify-center
          rounded-2xl bg-amber-50
        "
      >

        <TriangleAlert
          size={28}
          className="text-amber-600"
          aria-hidden="true"
        />

      </div>

      <div>

        <h2
          className="
            text-base font-semibold
            text-slate-800
          "
        >
          Unable to load data sources
        </h2>

        <p
          className="
            mt-2 max-w-md text-sm
            leading-relaxed text-slate-500
          "
        >
          The monitoring information could not
          be retrieved. Verify your connection
          or authorized session and try again.
        </p>

      </div>

      <button
        type="button"
        onClick={onRetry}
        disabled={isFetching}
        className="
          inline-flex items-center gap-2
          rounded-lg bg-teal-700
          px-4 py-2.5 text-sm
          font-medium text-white
          transition-colors
          hover:bg-teal-800
          disabled:cursor-not-allowed
          disabled:opacity-50
          focus-visible:outline-2
          focus-visible:outline-offset-2
          focus-visible:outline-teal-700
        "
      >

        <RefreshCw
          size={16}
          className={
            isFetching
              ? "animate-spin"
              : ""
          }
          aria-hidden="true"
        />

        {isFetching
          ? "Retrying..."
          : "Try again"}

      </button>

    </section>

  );

}


/* =========================================
   SECTION 05 - Unavailable Data State
   ========================================= */

function UnavailableState() {

  return (

    <section
      className="
        flex min-h-[300px]
        flex-col items-center
        justify-center gap-4
        rounded-2xl border
        border-slate-200 bg-white
        p-8 text-center shadow-sm
      "
    >

      <div
        className="
          flex h-14 w-14
          items-center justify-center
          rounded-2xl bg-sky-50
        "
      >

        <Info
          size={28}
          className="text-sky-600"
          aria-hidden="true"
        />

      </div>

      <div>

        <h2
          className="
            text-base font-semibold
            text-slate-800
          "
        >
          Monitoring information unavailable
        </h2>

        <p
          className="
            mt-2 max-w-md text-sm
            leading-relaxed text-slate-500
          "
        >
          Verified data source information
          is currently unavailable.
        </p>

      </div>

    </section>

  );

}


/* =========================================
   SECTION 06 - Main Data Sources Page
   ========================================= */

export default function DataSources({
  enabled,
  cacheScope,
}: DataSourcesProps) {

  /* =======================================
     Session authorization
     ======================================= */

  const scope = cacheScope.trim();

  const accessEnabled =
    enabled === true &&
    scope.length > 0 &&
    scope !== "disabled" &&
    hasActivePreviewSession(scope);


  /* =======================================
     Backend API connection
     ======================================= */

  const dataSourcesQuery = useDataSources({

    enabled: accessEnabled,

    cacheScope: accessEnabled
      ? scope
      : "disabled",

  });


  /* =======================================
     Display authorization
     ======================================= */

  const canDisplayData =
    accessEnabled &&
    hasActivePreviewSession(scope);


  /* =======================================
     Validated backend response
     ======================================= */

  const report =
    canDisplayData &&
    dataSourcesQuery.isSuccess &&
    !dataSourcesQuery.isError
      ? dataSourcesQuery.data?.data ?? null
      : null;


  /* =======================================
     Dashboard view model
     ======================================= */

  const dashboard = mapDataSources(
    report,
  );


  /* =======================================
     Manual data refresh
     ======================================= */

  function handleRefresh() {

    if (
      !canDisplayData ||
      dataSourcesQuery.isFetching ||
      !hasActivePreviewSession(scope)
    ) {
      return;
    }

    void dataSourcesQuery.refetch();

  }


  /* =======================================
     Render dashboard
     ======================================= */

  return (

    <main
      className="
        min-w-0 space-y-5 pb-6
      "
    >

      {/* =================================
          Page header
          ================================= */}

      <header
        className="
          flex flex-wrap items-start
          justify-between gap-4
        "
      >

        <div
          className="
            flex min-w-0
            items-start gap-3
          "
        >

          <div
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-teal-50
              text-teal-700
            "
          >

            <Database
              size={25}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h1
              className="
                text-2xl font-semibold
                tracking-tight
                text-slate-900
              "
            >
              Data Sources
            </h1>

            <p
              className="
                mt-1 text-sm
                leading-relaxed
                text-slate-500
              "
            >
              Monitor dataset freshness,
              synchronization health and
              historical inventory coverage.
            </p>

          </div>

        </div>


        {/* Refresh controls */}

        {canDisplayData && (

          <div
            className="
              flex flex-wrap items-center
              gap-3
            "
          >

            {dashboard.generatedAt !== null && (

              <div
                className="
                  hidden items-center
                  gap-2 text-xs
                  text-slate-500
                  lg:flex
                "
              >

                <Clock3
                  size={14}
                  className="text-slate-400"
                  aria-hidden="true"
                />

                <div>

                  <p
                    className="
                      text-[11px]
                      text-slate-400
                    "
                  >
                    Report generated
                  </p>

                  <p
                    className="
                      mt-0.5 font-medium
                      tabular-nums
                      text-slate-600
                    "
                  >
                    {formatReportTimestamp(
                      dashboard.generatedAt,
                    )}
                  </p>

                </div>

              </div>

            )}


            <button
              type="button"
              onClick={handleRefresh}
              disabled={dataSourcesQuery.isFetching}
              aria-label="Refresh data source information"
              title="Retrieve the latest stored monitoring information"
              className="
                inline-flex h-10
                items-center justify-center
                gap-2 rounded-lg
                bg-teal-700 px-4
                text-sm font-medium
                text-white shadow-sm
                transition-colors
                hover:bg-teal-800
                disabled:cursor-not-allowed
                disabled:opacity-60
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-teal-700
              "
            >

              <RefreshCw
                size={16}
                strokeWidth={2}
                aria-hidden="true"
                className={
                  dataSourcesQuery.isFetching
                    ? "animate-spin motion-reduce:animate-none"
                    : ""
                }
              />

              {dataSourcesQuery.isFetching
                ? "Refreshing..."
                : "Refresh"}

            </button>

          </div>

        )}

      </header>


      {/* =================================
          Authorization and loading states
          ================================= */}

      {!canDisplayData ? (

        <AccessRequired />

      ) : dataSourcesQuery.isPending ? (

        <LoadingState />

      ) : dataSourcesQuery.isError ? (

        <ErrorState
          onRetry={handleRefresh}
          isFetching={
            dataSourcesQuery.isFetching
          }
        />

      ) : !dashboard.dataAvailable ? (

        <UnavailableState />

      ) : (

        <>

          {/* Mobile report timestamp */}

          {dashboard.generatedAt !== null && (

            <div
              className="
                flex items-center
                gap-2 text-xs
                text-slate-500 lg:hidden
              "
            >

              <Clock3
                size={14}
                aria-hidden="true"
              />

              <span>
                Report generated
              </span>

              <span
                className="
                  font-medium tabular-nums
                  text-slate-700
                "
              >
                {formatReportTimestamp(
                  dashboard.generatedAt,
                )}
              </span>

            </div>

          )}


          {/* =================================
              SECTION 07 - Dataset Freshness
              ================================= */}

          <DatasetFreshness
            datasets={dashboard.datasets}
          />


          {/* =================================
              SECTION 08 - Monitoring Cards
              ================================= */}

          <div
            className="
              grid min-w-0 grid-cols-1
              items-stretch gap-5
              xl:grid-cols-2
            "
          >

            {/* Synchronization Health */}

            <SynchronizationHealth
              data={dashboard.synchronization}
            />


            {/* Inventory Coverage */}

            <InventoryCoverage
              data={dashboard.inventoryCoverage}
            />

          </div>


          {/* =================================
              SECTION 09 - Synchronization History
              ================================= */}

          <SynchronizationHistory
            history={
              dashboard.synchronization?.history
              ?? []
            }
          />


          {/* =================================
              SECTION 10 - Metric Definitions
              and Privacy
              ================================= */}

          <DataGovernance
            definitions={dashboard.definitions}
            sourceLimitations={
              dashboard.sourceLimitations
            }
          />

        </>

      )}

    </main>

  );

}


/* =========================================
   DATA SOURCES IMPLEMENTATION NOTES

   - Uses the authenticated analytics API.
   - Uses session-specific React Query caching.
   - Uses validated backend responses.
   - Automatic refresh is managed by useDataSources.
   - Manual refresh retrieves stored metadata.
   - Manual refresh does not trigger Graph sync.
   - No hardcoded operational metrics.
   - No fallback to sample datasets.
   - No direct PostgreSQL connection.
   - No direct Microsoft Graph requests.
   - No employee-level activity information.
   - No credentials stored in browser storage.
   - Preview session authorization remains
     required until deployment SSO integration.
   - Backend authorization remains authoritative.
   ========================================= */