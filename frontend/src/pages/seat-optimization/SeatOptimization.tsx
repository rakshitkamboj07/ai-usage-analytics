
import { useState } from "react";

import {
  Armchair,
  CalendarDays,
  RefreshCw,
  LoaderCircle,
  TriangleAlert,
  ShieldCheck,
  Info,
  ChevronDown,
} from "lucide-react";

import {
  useDashboardOverview,
  useSeatOptimizationHistory,
} from "../../hooks/useAnalytics";

import {
  hasActivePreviewSession,
} from "../../services/previewSession";

import {
  mapSeatOptimization,
} from "./seatOptimization.mapper";

import {
  mapSeatOptimizationHistory,
} from "./seatOptimizationHistory.mapper";

import {
  mapHistoricalOptimizationActions,
  mergeOptimizationActions,
} from "./seatOptimizationHistory.actions";

import type {
  SeatOptimizationProps,
} from "./seatOptimization.types";

import type {
  SeatHistoryDays,
} from "./seatOptimizationHistory.types";

import CapacityProcurementAssessment from "./components/CapacityProcurementAssessment";
import CapacityDemandPlanning from "./components/CapacityDemandPlanning";
import OptimizationScenarioPlanner from "./components/OptimizationScenarioPlanner";
import OptimizationActionCenter from "./components/OptimizationActionCenter";

import LicenseOptimizationMatrix from "./components/LicenseOptimizationMatrix";
import PersistentSpareCapacity from "./components/PersistentSpareCapacity";
import LicenseCapacityMovement from "./components/LicenseCapacityMovement";


const HISTORY_PERIODS: readonly SeatHistoryDays[] = [
  7,
  30,
  60,
  90,
];

function formatDate(value: string | null): string {
  if (!value) return "Unavailable";

  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}


export default function SeatOptimization({
  enabled,
  cacheScope,
  canViewCosts = false,
}: SeatOptimizationProps) {

  const [historyDays, setHistoryDays] =
    useState<SeatHistoryDays>(30);

  // 01 - Session authorization

  const scope = cacheScope.trim();

  const accessEnabled =
    enabled === true &&
    scope.length > 0 &&
    scope !== "disabled" &&
    hasActivePreviewSession(scope);

  const queryOptions = {
    enabled: accessEnabled,
    cacheScope: accessEnabled
      ? scope
      : "disabled",
  };

  // 02 - Backend API connections

  const overviewQuery =
    useDashboardOverview(queryOptions);

  const historyQuery =
    useSeatOptimizationHistory(
      queryOptions,
      historyDays,
    );

  const canDisplayData =
    accessEnabled &&
    hasActivePreviewSession(scope);

  const overview =
    canDisplayData &&
    overviewQuery.isSuccess &&
    !overviewQuery.isError
      ? overviewQuery.data?.data ?? null
      : null;

  const historyReport =
    canDisplayData &&
    historyQuery.isSuccess &&
    !historyQuery.isError
      ? historyQuery.data?.data ?? null
      : null;

  // 03 - Dashboard view models

  const dashboard = mapSeatOptimization(
    overview,
    canDisplayData && canViewCosts,
  );

  const history = mapSeatOptimizationHistory(
    historyReport,
    historyDays,
  );

  const historicalActions =
    mapHistoricalOptimizationActions(
      history.optimizationMatrix,
    );

  const actions = mergeOptimizationActions(
    dashboard.actions,
    historicalActions,
  );

  const sourceLimitations = [
    ...new Set([
      ...dashboard.sourceLimitations,
      ...history.sourceLimitations,
    ]),
  ];

  const isRefreshing =
    overviewQuery.isFetching ||
    historyQuery.isFetching;

  function refreshAnalytics() {
    if (
      accessEnabled &&
      hasActivePreviewSession(scope)
    ) {
      void overviewQuery.refetch();
      void historyQuery.refetch();
    }
  }

  return (
    <main className="min-w-0 space-y-5 pb-6">

      {/* Page header */}

      <header className="flex flex-wrap items-start justify-between gap-4">

        <div className="flex items-start gap-3">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <Armchair size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Seat Optimization
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Optimize license capacity, procurement
              and allocation efficiency.
            </p>
          </div>

        </div>

        {canDisplayData && (
          <button
            type="button"
            disabled={isRefreshing}
            onClick={refreshAnalytics}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={
                isRefreshing ? "animate-spin" : ""
              }
            />

            Refresh data
          </button>
        )}

      </header>

      {!canDisplayData ? (

        <section className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-6 text-center">

          <ShieldCheck
            size={32}
            className="text-slate-400"
          />

          <h2 className="text-sm font-semibold text-slate-700">
            Authorized analytics access required
          </h2>

          <p className="text-xs text-slate-500">
            Connect to an approved analytics session.
          </p>

        </section>

      ) : (

        <>

          {/* Current inventory reporting date */}

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">

            <CalendarDays size={15} />

            <span>Inventory snapshot:</span>

            <span className="font-medium text-slate-700">
              {formatDate(dashboard.snapshotDate)}
            </span>

          </div>

          {/* Current capacity assessment */}

          {overviewQuery.isPending ? (

            <section
              role="status"
              className="flex min-h-[180px] items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white"
            >
              <LoaderCircle
                size={22}
                className="animate-spin text-teal-600"
              />

              <span className="text-sm text-slate-500">
                Loading current license inventory...
              </span>
            </section>

          ) : overviewQuery.isError ? (

            <section
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-white p-5"
            >
              <TriangleAlert
                size={22}
                className="shrink-0 text-amber-600"
              />

              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Unable to load current license inventory
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Refresh the data or verify your
                  authorized backend connection.
                </p>
              </div>
            </section>

          ) : (

            <CapacityProcurementAssessment
              data={dashboard.capacity}
            />

          )}

          {/* Historical reporting filter */}

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="flex items-start gap-3">

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <CalendarDays size={20} />
                </div>

                <div>

                  <h2 className="text-base font-semibold text-slate-900">
                    Historical Optimization Analysis
                  </h2>

                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Compare recorded capacity across
                    Copilot and Teams Premium products.
                  </p>

                </div>

              </div>

              <div
                role="group"
                aria-label="Historical reporting period"
                className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
              >

                {HISTORY_PERIODS.map(days => (

                  <button
                    key={days}
                    type="button"
                    aria-pressed={historyDays === days}
                    onClick={() => setHistoryDays(days)}
                    className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                      historyDays === days
                        ? "bg-white text-teal-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {days} days
                  </button>

                ))}

              </div>

            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">

              <CalendarDays size={14} />

              <span>Requested reporting window:</span>

              <span className="font-medium text-slate-700">
                {history.windowStart && history.windowEnd
                  ? `${formatDate(history.windowStart)} - ${formatDate(history.windowEnd)}`
                  : `${historyDays} days`}
              </span>

              {historyQuery.isFetching && (
                <LoaderCircle
                  size={14}
                  className="animate-spin text-teal-600"
                />
              )}

            </div>

          </section>

          {/* Historical analytics */}

          {historyQuery.isPending ? (

            <section
              role="status"
              className="flex min-h-[200px] items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white"
            >

              <LoaderCircle
                size={22}
                className="animate-spin text-teal-600"
              />

              <span className="text-sm text-slate-500">
                Loading historical optimization analytics...
              </span>

            </section>

          ) : historyQuery.isError ? (

            <section
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-amber-200 bg-white p-5"
            >

              <TriangleAlert
                size={22}
                className="shrink-0 text-amber-600"
              />

              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  Historical analytics unavailable
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Unable to retrieve validated historical
                  inventory. Refresh the data to retry.
                </p>
              </div>

            </section>

          ) : !history.dataAvailable ? (

            <section className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-6 text-center">

              <Info
                size={28}
                className="text-slate-400"
              />

              <h2 className="text-sm font-semibold text-slate-700">
                No historical observations available
              </h2>

              <p className="text-xs text-slate-500">
                Validated inventory snapshots are required
                for the selected reporting period.
              </p>

            </section>

          ) : (

            <>

              <LicenseOptimizationMatrix
                data={history.optimizationMatrix}
              />

              <PersistentSpareCapacity
                data={history.persistentCapacity}
              />

              <LicenseCapacityMovement
                data={history.capacityMovement}
              />

            </>

          )}

          {/* Current inventory planning */}

          <CapacityDemandPlanning
            products={dashboard.capacity.products}
          />

          <OptimizationScenarioPlanner
            products={dashboard.capacity.products}
          />

          {/* Current and historical recommendations */}

          <OptimizationActionCenter
            data={actions}
            dataAvailable={
              dashboard.dataAvailable ||
              history.dataAvailable
            }
          />

          {/* Data sources and limitations */}

          <details className="group rounded-xl border border-slate-200 bg-white shadow-sm">

            <summary className="flex cursor-pointer list-none items-center gap-3 p-5">

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Info size={19} />
              </div>

              <div className="flex-1">

                <h2 className="text-sm font-semibold text-slate-800">
                  Data Sources and Limitations
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Historical coverage, optimization
                  assumptions and privacy controls.
                </p>

              </div>

              <ChevronDown
                size={19}
                className="text-slate-400 transition-transform group-open:rotate-180"
              />

            </summary>

            <div className="space-y-5 border-t border-slate-100 p-5">

              <div className="grid gap-4 md:grid-cols-2">

                {dashboard.methodology.map(item => (

                  <div
                    key={item.title}
                    className="rounded-lg border border-slate-100 bg-slate-50/60 p-4"
                  >

                    <h3 className="text-xs font-semibold text-slate-800">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </p>

                  </div>

                ))}

                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-4">

                  <h3 className="text-xs font-semibold text-slate-800">
                    Historical Inventory
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Historical analytics use stored
                    product-specific Microsoft Graph
                    inventory snapshots. Missing dates
                    remain unavailable.
                  </p>

                </div>

              </div>

              <div>

                <h3 className="text-xs font-semibold text-slate-800">
                  Reporting limitations
                </h3>

                <ul className="mt-2 list-disc space-y-2 pl-4 text-xs leading-relaxed text-slate-500">

                  {sourceLimitations.map(item => (
                    <li key={item}>
                      {item}
                    </li>
                  ))}

                </ul>

              </div>

            </div>

          </details>

        </>

      )}

    </main>
  );
}
