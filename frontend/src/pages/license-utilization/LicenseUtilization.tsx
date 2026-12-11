/* =========================================================
   AI Usage Pulse
   License Utilization - Main Dashboard Page
   ========================================================= */

import { useState } from "react";

import {
  ShieldCheck,
  RefreshCw,
  CalendarDays,
  Database,
  CircleAlert,
  LoaderCircle,
  Info,
  Package,
} from "lucide-react";

import {
  useDashboardOverview,
  useDepartmentLicenseBreakdown,
  useLicenseHistory,
} from "../../hooks/useAnalytics";

import {
  hasActivePreviewSession,
} from "../../services/previewSession";

import {
  mapLicenseUtilization,
} from "./licenseUtilization.mapper";

import {
  formatSnapshotDate,
  formatCount,
} from "./licenseUtilization.utils";

import type {
  LicenseUtilizationProps,
  LicenseSectionStatus,
} from "./licenseUtilization.types";


/* =========================================================
   SECTION 01 - Dashboard Components
   ========================================================= */

import LicenseKpiCards from
  "./components/LicenseKpiCards";

import ProductLicenseCard from
  "./components/ProductLicenseCard";

import LicenseCapacityMap from
  "./components/LicenseCapacityMap";

import LicenseHealthMonitor from
  "./components/LicenseHealthMonitor";

import LicenseUtilizationTrend from
  "./components/LicenseUtilizationTrend";

import LicenseAllocationChart from
  "./components/LicenseAllocationChart";

import DepartmentLicenseMatrix from
  "./components/DepartmentLicenseMatrix";

import LicenseInventoryTable from
  "./components/LicenseInventoryTable";

import LicenseActionCenter from
  "./components/LicenseActionCenter";


/* =========================================================
   SECTION 02 - Query Status Helpers
   ========================================================= */

interface QueryStatusInput {
  readonly isError: boolean;
  readonly isSuccess: boolean;
  readonly isFetching: boolean;
}

function resolveSectionStatus(
  accessEnabled: boolean,
  query: QueryStatusInput,
): LicenseSectionStatus {

  if (!accessEnabled) {
    return "disabled";
  }

  if (query.isError) {
    return "error";
  }

  if (query.isFetching) {
    return "loading";
  }

  if (query.isSuccess) {
    return "success";
  }

  return "loading";
}


/* =========================================================
   SECTION 03 - Historical Reporting Configuration
   ========================================================= */

type HistoryDays = 30 | 60 | 90;

const HISTORY_OPTIONS: readonly HistoryDays[] = [
  30,
  60,
  90,
];


/* =========================================================
   SECTION 04 - Main License Utilization Page
   ========================================================= */

export default function LicenseUtilization({
  enabled = false,
  cacheScope,
}: LicenseUtilizationProps) {

  const [historyDays, setHistoryDays] =
    useState<HistoryDays>(90);


  /* =======================================================
     SECTION 05 - Session Authorization
     ======================================================= */

  const scope = cacheScope?.trim() ?? "";

  const accessEnabled =
    enabled === true &&
    scope.length > 0 &&
    scope !== "disabled" &&
    hasActivePreviewSession(scope);

  const resolvedScope =
    accessEnabled
      ? scope
      : "disabled";

  const queryOptions = {
    enabled: accessEnabled,
    cacheScope: resolvedScope,
  };


  /* =======================================================
     SECTION 06 - Existing Backend API Connections
     ======================================================= */

  const overviewQuery =
    useDashboardOverview(queryOptions);

  const historyQuery =
    useLicenseHistory(
      historyDays,
      queryOptions,
    );

  const departmentQuery =
    useDepartmentLicenseBreakdown(
      queryOptions,
    );


  /* =======================================================
     SECTION 07 - Revalidate Display Authorization
     ======================================================= */

  const canDisplayData =
    accessEnabled &&
    hasActivePreviewSession(scope);

  const overviewStatus =
    resolveSectionStatus(
      canDisplayData,
      overviewQuery,
    );

  const historyStatus =
    resolveSectionStatus(
      canDisplayData,
      historyQuery,
    );

  const departmentQueryStatus =
    resolveSectionStatus(
      canDisplayData,
      departmentQuery,
    );


  /* =======================================================
     SECTION 08 - Extract Authorized API Responses
     ======================================================= */

  const overview =
    overviewStatus === "success" &&
    overviewQuery.isSuccess
      ? overviewQuery.data.data
      : null;

  const history =
    historyStatus === "success" &&
    historyQuery.isSuccess
      ? historyQuery.data.data
      : null;

  const departmentLicenses =
    overviewStatus === "success" &&
    departmentQueryStatus === "success" &&
    departmentQuery.isSuccess
      ? departmentQuery.data.data
      : null;


  /* =======================================================
     SECTION 09 - Central Data Transformation
     ======================================================= */

  const pageData = mapLicenseUtilization({
    overview,
    history,
    departmentLicenses,
  });

  const {
    products,
    capacityMap,
    healthItems,
    allocation,
    departmentMatrix,
    inventory,
    actions,
    sourceLimitations,
  } = pageData;


  /* =======================================================
     SECTION 10 - Department Matrix Dependencies
     ======================================================= */

  const departmentStatus: LicenseSectionStatus =
    overviewStatus !== "success"
      ? overviewStatus
      : departmentQueryStatus;


  /* =======================================================
     SECTION 11 - Request Status
     ======================================================= */

  const isRefreshing =
    canDisplayData &&
    (
      overviewQuery.isFetching ||
      historyQuery.isFetching ||
      departmentQuery.isFetching
    );

  const hasRequestError =
    canDisplayData &&
    (
      overviewQuery.isError ||
      historyQuery.isError ||
      departmentQuery.isError
    );

  const hasInventory =
    canDisplayData &&
    overviewStatus === "success" &&
    products.length > 0;

  const hasOverview =
    hasInventory &&
    pageData.overview.dataAvailable;


  /* =======================================================
     SECTION 12 - Refresh Authorized Analytics
     ======================================================= */

  async function handleRefresh() {

    if (
      !accessEnabled ||
      !hasActivePreviewSession(scope) ||
      isRefreshing
    ) {
      return;
    }

    await Promise.allSettled([
      overviewQuery.refetch(),
      historyQuery.refetch(),
      departmentQuery.refetch(),
    ]);
  }


  /* =======================================================
     SECTION 13 - Main Dashboard Layout
     ======================================================= */

  return (

    <main
      className="
        @container
        w-full min-w-0
        space-y-6 pb-8
      "
    >

      {/* ===============================================
          PAGE HEADER
          =============================================== */}

      <header className="
        flex flex-col gap-4
        lg:flex-row lg:items-center
        lg:justify-between
      ">

        <div className="
          flex min-w-0 items-center gap-4
        ">

          <div className="
            flex h-12 w-12 shrink-0
            items-center justify-center
            rounded-xl bg-emerald-100
            text-emerald-700
          ">

            <ShieldCheck
              size={26}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <p className="
              text-[10px] font-semibold
              uppercase tracking-wider
              text-emerald-700
            ">
              Infocepts AI Usage Analytics
            </p>

            <h1 className="
              mt-1 text-2xl font-bold
              tracking-tight text-slate-900
            ">
              License Utilization
            </h1>

            <p className="
              mt-1 text-sm leading-relaxed
              text-slate-500
            ">
              Enterprise license intelligence,
              subscription capacity and
              allocation management.
            </p>

          </div>

        </div>


        {/* Refresh Button */}

        <button
          type="button"
          disabled={
            !canDisplayData ||
            isRefreshing
          }
          onClick={() => {
            void handleRefresh();
          }}
          className="
            inline-flex w-fit shrink-0
            items-center justify-center gap-2
            rounded-lg border border-slate-200
            bg-white px-4 py-2.5
            text-xs font-semibold text-slate-700
            shadow-sm transition-colors
            hover:bg-slate-50
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-emerald-500
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >

          <RefreshCw
            size={15}
            className={
              isRefreshing
                ? "animate-spin"
                : ""
            }
            aria-hidden="true"
          />

          {isRefreshing
            ? "Refreshing..."
            : "Refresh Analytics"}

        </button>

      </header>


      {/* ===============================================
          AUTHORIZATION STATUS
          =============================================== */}

      {!canDisplayData && (

        <section
          role="status"
          className="
            flex items-start gap-3
            rounded-xl border border-amber-200
            bg-amber-50 p-4
          "
        >

          <ShieldCheck
            size={21}
            className="
              mt-0.5 shrink-0
              text-amber-600
            "
            aria-hidden="true"
          />

          <div>

            <p className="
              text-sm font-semibold
              text-amber-900
            ">
              Analytics Session Required
            </p>

            <p className="
              mt-1 text-xs leading-relaxed
              text-amber-700
            ">
              Start an authorized analytics
              session to view company license
              inventory and historical records.
            </p>

          </div>

        </section>

      )}


      {/* ===============================================
          API ERROR NOTIFICATION
          =============================================== */}

      {hasRequestError && (

        <section
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 p-4
          "
        >

          <CircleAlert
            size={21}
            className="
              mt-0.5 shrink-0 text-red-600
            "
            aria-hidden="true"
          />

          <div>

            <p className="
              text-sm font-semibold
              text-red-800
            ">
              Some Analytics Are Unavailable
            </p>

            <p className="
              mt-1 text-xs leading-relaxed
              text-red-700
            ">
              One or more analytics requests
              could not be completed.
              Successfully retrieved sections
              remain independently available.
              Verify backend connectivity and
              your active preview session.
            </p>

          </div>

        </section>

      )}


      {/* ===============================================
          INVENTORY SNAPSHOT INFORMATION
          =============================================== */}

      {hasInventory && (

        <section className="
          flex flex-wrap items-center
          justify-between gap-3
          rounded-xl border border-slate-200
          bg-white px-4 py-3 shadow-sm
        ">

          <div className="
            flex items-center gap-2
            text-xs text-slate-600
          ">

            <Database
              size={16}
              className="text-emerald-600"
              aria-hidden="true"
            />

            <span>
              Source:
            </span>

            <strong className="
              font-semibold text-slate-800
            ">
              Microsoft Graph Inventory
            </strong>

          </div>

          <div className="
            flex items-center gap-2
            text-xs text-slate-600
          ">

            <CalendarDays
              size={15}
              className="text-blue-600"
              aria-hidden="true"
            />

            <span>
              Inventory snapshot:
            </span>

            <strong className="
              font-semibold text-slate-800
            ">

              {formatSnapshotDate(
                pageData.overview.snapshotDate,
              )}

            </strong>

          </div>

          <div className="
            flex items-center gap-2
            text-xs text-slate-600
          ">

            <Package
              size={15}
              className="text-violet-600"
              aria-hidden="true"
            />

            {formatCount(products.length)}
            {" "}licensed products

          </div>

        </section>

      )}


      {/* ===============================================
          COMPONENT 01 - LICENSE KPI CARDS
          =============================================== */}

      <LicenseKpiCards
        data={pageData.overview}
        status={overviewStatus}
      />


      {/* ===============================================
          COMPONENT 02 - PRODUCT LICENSE CARDS
          =============================================== */}

      <section
        aria-label="Product license intelligence"
        className="space-y-4"
      >

        <div>

          <h2 className="
            text-lg font-semibold
            tracking-tight text-slate-900
          ">
            Product License Intelligence
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Individual subscription capacity,
            assignment levels and license health.
          </p>

        </div>

        {hasInventory ? (

          <div className="
            grid grid-cols-1
            items-stretch gap-4
            @min-[650px]:grid-cols-2
            @min-[1050px]:grid-cols-3
          ">

            {products.map((product) => (

              <ProductLicenseCard
                key={product.productId}
                product={product}
              />

            ))}

          </div>

        ) : (

          <div
            role={
              overviewStatus === "error"
                ? "alert"
                : "status"
            }
            className="
              flex min-h-48 flex-col
              items-center justify-center
              gap-3 rounded-xl border
              border-dashed border-slate-200
              bg-white p-6 text-center
            "
          >

            {overviewStatus === "loading" ? (

              <LoaderCircle
                size={27}
                className="
                  animate-spin text-blue-600
                "
                aria-hidden="true"
              />

            ) : (

              <Package
                size={30}
                className="text-slate-400"
                aria-hidden="true"
              />

            )}

            <p className="
              text-sm font-medium
              text-slate-600
            ">

              {overviewStatus === "loading"
                ? "Loading product inventory..."
                : overviewStatus === "error"
                  ? "Unable to load product inventory"
                  : overviewStatus === "disabled"
                    ? "Authorized session required"
                    : "No validated product inventory available"}

            </p>

          </div>

        )}

      </section>


      {/* ===============================================
          COMPONENTS 03 & 04
          CAPACITY MAP AND HEALTH MONITOR
          =============================================== */}

      <section
        aria-label="License capacity and health"
        className="space-y-4"
      >

        <div>

          <h2 className="
            text-lg font-semibold
            tracking-tight text-slate-900
          ">
            Capacity &amp; Health Intelligence
          </h2>

          <p className="
            mt-1 text-xs leading-relaxed
            text-slate-500
          ">
            Visual seat allocation and
            subscription capacity assessments.
          </p>

        </div>

        <div className="
          grid grid-cols-1
          items-stretch gap-5
          @min-[1100px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]
        ">

          <div className="min-w-0">

            <LicenseCapacityMap
              products={capacityMap}
              status={overviewStatus}
            />

          </div>

          <div className="min-w-0">

            <LicenseHealthMonitor
              items={healthItems}
              status={overviewStatus}
            />

          </div>

        </div>

      </section>


      {/* ===============================================
          COMPONENTS 05 & 06
          HISTORICAL TREND AND ALLOCATION CHART
          =============================================== */}

      <section
        aria-label="Historical and allocation analytics"
        className="space-y-4"
      >

        <div className="
          flex flex-wrap items-start
          justify-between gap-3
        ">

          <div>

            <h2 className="
              text-lg font-semibold
              tracking-tight text-slate-900
            ">
              License Allocation Analytics
            </h2>

            <p className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            ">
              Historical Teams Premium inventory
              and current product allocation.
            </p>

          </div>


          {/* Historical Period Selection */}

          <div className="
            flex flex-wrap items-center gap-2
          ">

            <span className="
              text-[11px] font-medium
              text-slate-500
            ">
              History:
            </span>

            <div
              role="group"
              aria-label="Historical license reporting period"
              className="
                inline-flex items-center gap-1
                rounded-lg border
                border-slate-200 bg-white p-1
              "
            >

              {HISTORY_OPTIONS.map((days) => (

                <button
                  key={days}
                  type="button"
                  aria-pressed={historyDays === days}
                  disabled={!canDisplayData}
                  onClick={() =>
                    setHistoryDays(days)
                  }
                  className={`
                    rounded-md px-3 py-2
                    text-[11px] font-medium
                    transition-colors
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-violet-500
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                    ${
                      historyDays === days
                        ? "bg-violet-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }
                  `}
                >

                  {days}D

                </button>

              ))}

            </div>

          </div>

        </div>

        <div className="
          grid grid-cols-1
          items-stretch gap-5
          @min-[1150px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]
        ">

          <div className="min-w-0">

            <LicenseUtilizationTrend
              data={pageData.history}
              status={historyStatus}
            />

          </div>

          <div className="min-w-0">

            <LicenseAllocationChart
              data={allocation}
              utilizationPercent={
                pageData.overview.utilizationPercent
              }
              status={overviewStatus}
            />

          </div>

        </div>

      </section>


      {/* ===============================================
          COMPONENT 07 - DEPARTMENT LICENSE MATRIX
          =============================================== */}

      <DepartmentLicenseMatrix
        data={departmentMatrix}
        status={departmentStatus}
      />


      {/* ===============================================
          COMPONENT 08 - DETAILED INVENTORY TABLE
          =============================================== */}

      <LicenseInventoryTable
        data={inventory}
        status={overviewStatus}
      />


      {/* ===============================================
          COMPONENT 09 - LICENSE ACTION CENTER
          =============================================== */}

      <LicenseActionCenter
        actions={actions}
        status={overviewStatus}
      />


      {/* ===============================================
          SOURCE LIMITATIONS
          =============================================== */}

      {canDisplayData &&
        sourceLimitations.length > 0 && (

          <details className="
            rounded-xl border border-slate-200
            bg-white shadow-sm
          ">

            <summary className="
              cursor-pointer rounded-xl
              px-5 py-4 text-sm font-semibold
              text-slate-700
              hover:bg-slate-50
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
            ">

              <span className="
                inline-flex items-center gap-2
              ">

                <Info
                  size={17}
                  className="text-blue-600"
                  aria-hidden="true"
                />

                Data Sources &amp; Reporting Limitations

              </span>

            </summary>

            <ul className="
              space-y-2 border-t
              border-slate-100
              px-8 py-4 text-xs
              leading-relaxed text-slate-500
            ">

              {Array.from(
                new Set(sourceLimitations),
              ).map((limitation) => (

                <li
                  key={limitation}
                  className="list-disc"
                >
                  {limitation}
                </li>

              ))}

            </ul>

          </details>

        )}


      {/* ===============================================
          DATA INTEGRITY FOOTER
          =============================================== */}

      <footer className="
        flex items-start gap-2
        border-t border-slate-200
        px-1 pt-4 text-[11px]
        leading-relaxed text-slate-500
      ">

        <ShieldCheck
          size={16}
          className="
            mt-0.5 shrink-0
            text-emerald-600
          "
          aria-hidden="true"
        />

        <div>

          <p>

            License analytics are based on
            authorized Microsoft Graph
            inventory records. License
            allocation represents seat
            assignments rather than actual
            employee activity.

          </p>

          <p className="mt-1">

            Missing and privacy-suppressed
            values are not replaced with
            estimated data.

          </p>

          {hasOverview && (

            <p className="mt-1">

              Inventory snapshot:{" "}

              {formatSnapshotDate(
                pageData.overview.snapshotDate,
              )}

            </p>

          )}

        </div>

      </footer>

    </main>

  );
}