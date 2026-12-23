import {
  Activity,
  Clock3,
  Database,
  Eye,
  RefreshCw,
  ShieldCheck,
  Timer,
} from "lucide-react";

import type {
  AdminDatabaseHealth,
} from "../../../schemas/admin.schema";


/* ============================================================
   AI Usage Pulse
   Administration Dashboard Header

   Responsibilities
   - Administration page identity
   - Database connectivity status
   - Dashboard refresh information
   - Automatic refresh interval
   - Manual refresh controls
   - Local preview identification
   - Responsive presentation

   This component does not initiate API requests directly.
   ============================================================ */


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

export interface AdminHeaderProps {

  readonly databaseStatus:
    | AdminDatabaseHealth["status"]
    | null;

  readonly lastUpdatedAt: number | null;

  readonly refreshIntervalMs: number | null;

  readonly isLoading: boolean;

  readonly isFetching: boolean;

  readonly isPreview: boolean;

  readonly isRestricted: boolean;

  readonly onRefresh: () => void | Promise<void>;
}


/* ============================================================
   SECTION 02 - Database Status Presentation
   ============================================================ */

interface DatabaseStatusPresentation {

  readonly label: string;

  readonly containerClass: string;

  readonly indicatorClass: string;

  readonly iconClass: string;

  readonly description: string;
}


function getDatabaseStatusPresentation(

  status: AdminHeaderProps["databaseStatus"],

  isLoading: boolean,

  isRestricted: boolean,

): DatabaseStatusPresentation {

  if (isRestricted) {

    return {

      label: "Access restricted",

      containerClass:
        "border-slate-200 bg-slate-50 text-slate-600",

      indicatorClass:
        "bg-slate-400",

      iconClass:
        "text-slate-500",

      description:
        "Database monitoring requires authorized access.",

    };

  }

  if (
    isLoading &&
    status === null
  ) {

    return {

      label: "Checking connection",

      containerClass:
        "border-blue-200 bg-blue-50 text-blue-700",

      indicatorClass:
        "bg-blue-500 motion-safe:animate-pulse",

      iconClass:
        "text-blue-600",

      description:
        "Retrieving database connectivity information.",

    };

  }

  switch (status) {

    case "connected":

      return {

        label: "Database connected",

        containerClass:
          "border-emerald-200 bg-emerald-50 text-emerald-700",

        indicatorClass:
          "bg-emerald-500",

        iconClass:
          "text-emerald-600",

        description:
          "Database connectivity was confirmed during the latest dashboard check.",

      };

    case "unavailable":

      return {

        label: "Database unavailable",

        containerClass:
          "border-red-200 bg-red-50 text-red-700",

        indicatorClass:
          "bg-red-500",

        iconClass:
          "text-red-600",

        description:
          "The database connection is currently unavailable.",

      };

    case "unknown":

    default:

      return {

        label: "Connection unknown",

        containerClass:
          "border-slate-200 bg-slate-50 text-slate-600",

        indicatorClass:
          "bg-slate-400",

        iconClass:
          "text-slate-500",

        description:
          "Database connectivity information is unavailable.",

      };

  }

}


/* ============================================================
   SECTION 03 - Dashboard Timestamp Formatting
   ============================================================ */

function formatLastUpdated(

  timestamp: number | null,

): string {

  if (

    timestamp === null ||

    !Number.isFinite(timestamp) ||

    timestamp <= 0

  ) {

    return "Not refreshed yet";

  }

  const date = new Date(timestamp);

  if (
    Number.isNaN(date.getTime())
  ) {

    return "Refresh time unavailable";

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

      timeZoneName: "short",

    },

  ).format(date);

}


/* ============================================================
   SECTION 04 - Automatic Refresh Formatting
   ============================================================ */

function formatRefreshInterval(

  intervalMs: number | null,

): string {

  if (

    intervalMs === null ||

    !Number.isFinite(intervalMs) ||

    intervalMs <= 0

  ) {

    return "Auto-refresh paused";

  }

  const seconds = Math.max(

    1,

    Math.round(
      intervalMs / 1000,
    ),

  );

  if (seconds % 3600 === 0) {

    const hours = seconds / 3600;

    return (
      `Every ${hours} ` +
      `${hours === 1 ? "hour" : "hours"}`
    );

  }

  if (seconds % 60 === 0) {

    const minutes = seconds / 60;

    return (
      `Every ${minutes} ` +
      `${minutes === 1 ? "minute" : "minutes"}`
    );

  }

  return (
    `Every ${seconds} ` +
    `${seconds === 1 ? "second" : "seconds"}`
  );

}


/* ============================================================
   SECTION 05 - Database Connectivity Badge
   ============================================================ */

interface DatabaseStatusBadgeProps {

  readonly status:
    AdminHeaderProps["databaseStatus"];

  readonly isLoading: boolean;

  readonly isRestricted: boolean;
}


function DatabaseStatusBadge({

  status,

  isLoading,

  isRestricted,

}: DatabaseStatusBadgeProps) {

  const presentation =
    getDatabaseStatusPresentation(

      status,

      isLoading,

      isRestricted,

    );

  return (

    <div

      role="status"

      aria-live="polite"

      title={presentation.description}

      className={`
        inline-flex
        min-h-8
        items-center
        gap-2
        rounded-full
        border
        px-3
        py-1.5
        text-xs
        font-medium
        ${presentation.containerClass}
      `}

    >

      <span

        aria-hidden="true"

        className={`
          h-2
          w-2
          shrink-0
          rounded-full
          ${presentation.indicatorClass}
        `}

      />

      <Database

        size={14}

        strokeWidth={1.8}

        aria-hidden="true"

        className={presentation.iconClass}

      />

      <span>
        {presentation.label}
      </span>

    </div>

  );

}


/* ============================================================
   SECTION 06 - Local Preview Badge
   ============================================================ */

function AdminPreviewBadge() {

  return (

    <div

      title={
        "Read-only administration monitoring " +
        "through an authorized local development session."
      }

      className="
        inline-flex
        min-h-8
        items-center
        gap-1.5
        rounded-full
        border
        border-blue-200
        bg-blue-50
        px-3
        py-1.5
        text-xs
        font-medium
        text-blue-700
      "

    >

      <Eye

        size={14}

        strokeWidth={1.8}

        aria-hidden="true"

      />

      <span>
        Read-only preview
      </span>

    </div>

  );

}


/* ============================================================
   SECTION 07 - Manual Refresh Button
   ============================================================ */

interface AdminRefreshButtonProps {

  readonly isFetching: boolean;

  readonly disabled: boolean;

  readonly onRefresh: () => void | Promise<void>;
}


function AdminRefreshButton({

  isFetching,

  disabled,

  onRefresh,

}: AdminRefreshButtonProps) {

  return (

    <button

      type="button"

      disabled={
        disabled || isFetching
      }

      aria-busy={isFetching}

      aria-label={
        isFetching

          ? "Refreshing administration dashboard"

          : "Refresh administration dashboard"
      }

      onClick={() => {

        if (

          disabled ||

          isFetching

        ) {

          return;

        }

        void onRefresh();

      }}

      className="
        inline-flex
        min-h-10
        items-center
        justify-center
        gap-2
        rounded-xl
        border
        border-teal-700
        bg-teal-700
        px-4
        py-2.5
        text-sm
        font-medium
        text-white
        shadow-sm
        transition-colors
        duration-200
        hover:border-teal-800
        hover:bg-teal-800
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-teal-600
        disabled:cursor-not-allowed
        disabled:border-slate-200
        disabled:bg-slate-100
        disabled:text-slate-500
        disabled:shadow-none
      "

    >

      <RefreshCw

        size={16}

        strokeWidth={1.9}

        aria-hidden="true"

        className={
          isFetching

            ? "motion-safe:animate-spin"

            : undefined
        }

      />

      <span>

        {isFetching

          ? "Refreshing..."

          : "Refresh"}

      </span>

    </button>

  );

}


/* ============================================================
   SECTION 08 - Last Refresh Information
   ============================================================ */

interface AdminRefreshInformationProps {

  readonly lastUpdatedAt: number | null;

  readonly refreshIntervalMs: number | null;

  readonly isLoading: boolean;

  readonly isRestricted: boolean;
}


function AdminRefreshInformation({

  lastUpdatedAt,

  refreshIntervalMs,

  isLoading,

  isRestricted,

}: AdminRefreshInformationProps) {

  const lastUpdated = isRestricted

    ? "Unavailable"

    : isLoading && lastUpdatedAt === null

      ? "Loading..."

      : formatLastUpdated(
          lastUpdatedAt,
        );

  const refreshInterval = isRestricted

    ? "Auto-refresh paused"

    : formatRefreshInterval(
        refreshIntervalMs,
      );

  return (

    <div

      className="
        flex
        flex-col
        gap-3
        text-xs
        text-slate-500
        sm:flex-row
        sm:flex-wrap
        sm:items-center
        sm:gap-5
      "

    >

      <div

        className="
          inline-flex
          items-center
          gap-2
        "

      >

        <Clock3

          size={15}

          strokeWidth={1.8}

          aria-hidden="true"

          className="
            shrink-0
            text-slate-400
          "

        />

        <span>

          Last refreshed

          {" "}

          <span

            className="
              font-medium
              text-slate-700
            "

          >

            {lastUpdated}

          </span>

        </span>

      </div>


      <span

        aria-hidden="true"

        className="
          hidden
          h-4
          w-px
          bg-slate-200
          sm:block
        "

      />


      <div

        className="
          inline-flex
          items-center
          gap-2
        "

      >

        <Timer

          size={15}

          strokeWidth={1.8}

          aria-hidden="true"

          className="
            shrink-0
            text-slate-400
          "

        />

        <span>

          Dashboard refresh

          {" "}

          <span

            className="
              font-medium
              text-slate-700
            "

          >

            {refreshInterval}

          </span>

        </span>

      </div>

    </div>

  );

}


/* ============================================================
   SECTION 09 - Main Administration Dashboard Header
   ============================================================ */

export default function AdminHeader({

  databaseStatus,

  lastUpdatedAt,

  refreshIntervalMs,

  isLoading,

  isFetching,

  isPreview,

  isRestricted,

  onRefresh,

}: AdminHeaderProps) {

  return (

    <header

      aria-labelledby="admin-overview-title"

      className="
        overflow-hidden
        rounded-2xl
        border
        border-slate-200
        bg-white
        shadow-sm
      "

    >

      {/* ==================================================
          Main Header Content
          ================================================== */}

      <div

        className="
          flex
          flex-col
          gap-5
          p-5
          sm:p-6
          lg:flex-row
          lg:items-center
          lg:justify-between
        "

      >

        {/* ----------------------------------------------
            Page Identity
            ---------------------------------------------- */}

        <div

          className="
            flex
            min-w-0
            items-start
            gap-4
          "

        >

          <div

            className="
              flex
              h-13
              w-13
              shrink-0
              items-center
              justify-center
              rounded-2xl
              border
              border-teal-100
              bg-teal-50
              text-teal-700
            "

          >

            <ShieldCheck

              size={27}

              strokeWidth={1.8}

              aria-hidden="true"

            />

          </div>


          <div className="min-w-0">

            <div

              className="
                mb-1.5
                flex
                items-center
                gap-1.5
              "

            >

              <Activity

                size={13}

                strokeWidth={2}

                aria-hidden="true"

                className="text-teal-600"

              />

              <span

                className="
                  text-[10px]
                  font-semibold
                  uppercase
                  tracking-[0.15em]
                  text-teal-700
                "

              >

                System Administration

              </span>

            </div>


            <h1

              id="admin-overview-title"

              className="
                text-xl
                font-semibold
                tracking-tight
                text-slate-950
                sm:text-2xl
              "

            >

              Admin Overview

            </h1>


            <p

              className="
                mt-2
                max-w-2xl
                text-sm
                leading-6
                text-slate-500
              "

            >

              Monitor synchronization health, data freshness
              and operational performance across AI platforms.

            </p>

          </div>

        </div>


        {/* ----------------------------------------------
            Connection Status and Refresh Controls
            ---------------------------------------------- */}

        <div

          className="
            flex
            shrink-0
            flex-col
            gap-3
            sm:items-start
            lg:items-end
          "

        >

          <div

            className="
              flex
              flex-wrap
              items-center
              gap-2
            "

          >

            <DatabaseStatusBadge

              status={databaseStatus}

              isLoading={isLoading}

              isRestricted={isRestricted}

            />

            {isPreview && (

              <AdminPreviewBadge />

            )}

          </div>


          <AdminRefreshButton

            isFetching={isFetching}

            disabled={

              isRestricted ||

              isLoading

            }

            onRefresh={onRefresh}

          />

        </div>

      </div>


      {/* ==================================================
          Operational Information Footer
          ================================================== */}

      <div

        className="
          flex
          flex-col
          gap-3
          border-t
          border-slate-100
          bg-slate-50/70
          px-5
          py-4
          sm:px-6
          lg:flex-row
          lg:items-center
          lg:justify-between
        "

      >

        <AdminRefreshInformation

          lastUpdatedAt={lastUpdatedAt}

          refreshIntervalMs={refreshIntervalMs}

          isLoading={isLoading}

          isRestricted={isRestricted}

        />


        <div

          className="
            inline-flex
            items-center
            gap-2
            text-xs
            font-medium
            text-slate-500
          "

        >

          <Activity

            size={15}

            strokeWidth={1.8}

            aria-hidden="true"

            className={

              isFetching

                ? "text-blue-500 motion-safe:animate-pulse"

                : "text-slate-400"

            }

          />

          <span>

            {isRestricted

              ? "Monitoring restricted"

              : isFetching

                ? "Updating monitoring data"

                : "Operational monitoring"}

          </span>

        </div>

      </div>

    </header>

  );

}


/* ============================================================
   SECURITY AND IMPLEMENTATION NOTES
   ============================================================

   - Presentation component only.
   - No direct API requests.
   - No authentication decisions.
   - No production administrator impersonation.
   - No direct database connections.
   - No employee information displayed.
   - No hardcoded monitoring statistics.
   - No browser storage.
   - Refresh operations delegated to the parent component.
   - Dashboard refresh does not initiate synchronization.
   - Local preview is explicitly identified.
   - Database status reflects the latest available response.

   ============================================================ */