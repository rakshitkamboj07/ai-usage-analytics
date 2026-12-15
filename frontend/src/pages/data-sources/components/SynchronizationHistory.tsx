import {
  Fragment,
  useState,
} from "react";

import {
  History,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock3,
  RefreshCw,
  TriangleAlert,
  CalendarClock,
  MousePointerClick,
  RotateCcw,
  Info,
  Timer,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  SyncHistoryItem,
  SyncStatus,
  SyncExecutionMode,
} from "../dataSources.types";


/* =========================================
   SECTION 01 - Component Configuration
   ========================================= */

interface SynchronizationHistoryProps {
  readonly history: readonly SyncHistoryItem[];
}

type StatusFilter = SyncStatus | "all";

type ModeFilter = SyncExecutionMode | "all";

const PAGE_SIZE = 5;


/* =========================================
   SECTION 02 - Status Configuration
   ========================================= */

interface StatusConfiguration {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly className: string;
}

const STATUS_CONFIG: Readonly<
  Record<SyncStatus, StatusConfiguration>
> = {

  succeeded: {
    label: "Succeeded",
    icon: CircleCheck,
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
  },

  failed: {
    label: "Failed",
    icon: CircleX,
    className:
      "border-rose-200 bg-rose-50 text-rose-700",
  },

  interrupted: {
    label: "Interrupted",
    icon: TriangleAlert,
    className:
      "border-amber-200 bg-amber-50 text-amber-700",
  },

  running: {
    label: "Running",
    icon: RefreshCw,
    className:
      "border-blue-200 bg-blue-50 text-blue-700",
  },

};


/* =========================================
   SECTION 03 - Date and Time Formatting
   ========================================= */

function formatDateTime(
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
  ).format(date);

}


function formatDuration(
  seconds: number | null,
): string {

  if (
    seconds === null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return "—";
  }

  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);

  const remaining = seconds % 60;

  return `${minutes}m ${remaining}s`;

}


/* =========================================
   SECTION 04 - Status Badge
   ========================================= */

function StatusBadge({
  status,
}: {
  readonly status: SyncStatus;
}) {

  const config = STATUS_CONFIG[status];

  const Icon = config.icon;

  return (

    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        border px-2.5 py-1
        text-xs font-medium
        ${config.className}
      `}
    >

      <Icon
        size={13}
        aria-hidden="true"
        className={
          status === "running"
            ? "animate-spin motion-reduce:animate-none"
            : ""
        }
      />

      {config.label}

    </span>

  );

}


/* =========================================
   SECTION 05 - Execution Mode Badge
   ========================================= */

function ModeBadge({
  mode,
}: {
  readonly mode: SyncExecutionMode;
}) {

  const live = mode === "live";

  return (

    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-md
        border px-2.5 py-1
        text-xs font-medium
        ${
          live
            ? "border-teal-100 bg-teal-50 text-teal-700"
            : "border-slate-200 bg-slate-50 text-slate-600"
        }
      `}
    >

      <span
        aria-hidden="true"
        className={`
          h-1.5 w-1.5 rounded-full
          ${
            live
              ? "bg-teal-500"
              : "bg-slate-400"
          }
        `}
      />

      {live ? "Live" : "Dry run"}

    </span>

  );

}


/* =========================================
   SECTION 06 - Expanded Execution Details
   ========================================= */

function ExecutionDetails({
  run,
}: {
  readonly run: SyncHistoryItem;
}) {

  return (

    <div
      id={`sync-details-${run.id}`}
      className="
        mx-4 mb-4 rounded-xl
        border border-slate-200
        bg-slate-50 p-4
      "
    >

      <div
        className="
          mb-4 flex items-center
          gap-2
        "
      >

        <Info
          size={16}
          className="text-teal-600"
          aria-hidden="true"
        />

        <h3
          className="
            text-sm font-semibold
            text-slate-800
          "
        >
          Execution Details
        </h3>

        <span
          className="
            text-xs font-medium
            text-slate-400
          "
        >
          #{run.id}
        </span>

      </div>

      <dl
        className="
          grid grid-cols-2 gap-5
          lg:grid-cols-4
        "
      >

        <div>

          <dt className="text-xs text-slate-500">
            Started at (IST)
          </dt>

          <dd
            className="
              mt-1 text-xs font-medium
              tabular-nums text-slate-800
            "
          >
            {formatDateTime(run.startedAt)}
          </dd>

        </div>

        <div>

          <dt className="text-xs text-slate-500">
            Completed at (IST)
          </dt>

          <dd
            className="
              mt-1 text-xs font-medium
              tabular-nums text-slate-800
            "
          >

            {run.status === "running"
              ? "In progress"
              : formatDateTime(run.completedAt)}

          </dd>

        </div>

        <div>

          <dt className="text-xs text-slate-500">
            Reporting period
          </dt>

          <dd
            className="
              mt-1 text-xs font-medium
              text-slate-800
            "
          >
            {run.period}
          </dd>

        </div>

        <div>

          <dt className="text-xs text-slate-500">
            Execution duration
          </dt>

          <dd
            className="
              mt-1 text-xs font-medium
              tabular-nums text-slate-800
            "
          >

            {run.status === "running"
              ? "In progress"
              : formatDuration(run.durationSeconds)}

          </dd>

        </div>

      </dl>


      {/* Sanitized error information */}

      {run.errorLabel !== null && (

        <div
          className="
            mt-4 flex items-start
            gap-2 rounded-lg
            border border-rose-100
            bg-rose-50 p-3
          "
        >

          <TriangleAlert
            size={16}
            className="shrink-0 text-rose-600"
            aria-hidden="true"
          />

          <div>

            <p
              className="
                text-xs font-semibold
                text-rose-700
              "
            >
              {run.errorLabel}
            </p>

            <p
              className="
                mt-1 text-xs
                leading-relaxed
                text-rose-600
              "
            >
              Review the synchronization service
              with an authorized administrator.
            </p>

          </div>

        </div>

      )}


      {/* Dry run explanation */}

      {run.executionMode === "dry_run" && (

        <div
          className="
            mt-4 flex items-start gap-2
            rounded-lg border border-sky-100
            bg-sky-50 p-3
          "
        >

          <Info
            size={15}
            className="shrink-0 text-sky-600"
            aria-hidden="true"
          />

          <p className="text-xs text-sky-700">
            This execution was a validation run.
            Analytics changes were not committed.
          </p>

        </div>

      )}

    </div>

  );

}


/* =========================================
   SECTION 07 - Main Component
   ========================================= */

export default function SynchronizationHistory({
  history,
}: SynchronizationHistoryProps) {

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [modeFilter, setModeFilter] =
    useState<ModeFilter>("all");

  const [page, setPage] =
    useState(1);

  const [expandedRun, setExpandedRun] =
    useState<number | null>(null);


  /* =======================================
     SECTION 08 - Filter Records
     ======================================= */

  const normalizedSearch = search
    .trim()
    .replace(/^#/, "")
    .toLowerCase();

  const filteredHistory = history.filter(
    (run) => {

      const matchesSearch =
        normalizedSearch.length === 0 ||
        String(run.id).includes(
          normalizedSearch,
        );

      const matchesStatus =
        statusFilter === "all" ||
        run.status === statusFilter;

      const matchesMode =
        modeFilter === "all" ||
        run.executionMode === modeFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesMode
      );

    },
  );


  /* =======================================
     SECTION 09 - Pagination
     ======================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredHistory.length / PAGE_SIZE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleHistory = filteredHistory.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  const firstRecord =
    filteredHistory.length > 0
      ? startIndex + 1
      : 0;

  const lastRecord = Math.min(
    startIndex + PAGE_SIZE,
    filteredHistory.length,
  );

  const filtersActive =
    search.length > 0 ||
    statusFilter !== "all" ||
    modeFilter !== "all";


  function resetPagination() {

    setPage(1);

    setExpandedRun(null);

  }


  function resetFilters() {

    setSearch("");

    setStatusFilter("all");

    setModeFilter("all");

    resetPagination();

  }


  function changePage(
    nextPage: number,
  ) {

    if (
      nextPage < 1 ||
      nextPage > totalPages
    ) {
      return;
    }

    setPage(nextPage);

    setExpandedRun(null);

  }


  /* =======================================
     SECTION 10 - Render Component
     ======================================= */

  return (

    <section
      aria-labelledby="sync-history-title"
      className="
        min-w-0 overflow-hidden
        rounded-2xl border
        border-slate-200
        bg-white shadow-sm
      "
    >

      {/* Header */}

      <div
        className="
          flex flex-wrap items-start
          justify-between gap-4
          px-5 py-5 sm:px-6
        "
      >

        <div>

          <h2
            id="sync-history-title"
            className="
              text-base font-semibold
              tracking-tight text-slate-900
            "
          >
            Recent Synchronization History
          </h2>

          <p
            className="
              mt-1 text-xs leading-relaxed
              text-slate-500
            "
          >
            Review recent Microsoft Graph execution
            outcomes, durations and trigger types.
          </p>

        </div>

        <div
          className="
            inline-flex items-center
            gap-2 rounded-lg
            border border-slate-200
            bg-slate-50 px-3 py-1.5
            text-xs font-medium
            text-slate-600
          "
        >

          <History
            size={15}
            aria-hidden="true"
          />

          {history.length} recent attempts

        </div>

      </div>


      {/* Search and filters */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          px-5 pb-5 sm:px-6
        "
      >

        <div
          className="
            relative w-full
            sm:w-64
          "
        >

          <Search
            size={16}
            className="
              pointer-events-none
              absolute left-3 top-1/2
              -translate-y-1/2
              text-slate-400
            "
            aria-hidden="true"
          />

          <input
            type="search"
            value={search}
            placeholder="Search run ID..."
            aria-label="Search synchronization run ID"
            onChange={(event) => {

              setSearch(event.target.value);

              resetPagination();

            }}
            className="
              h-10 w-full rounded-lg
              border border-slate-200
              bg-white pl-9 pr-3
              text-sm text-slate-700
              outline-none
              placeholder:text-slate-400
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          />

        </div>


        <div
          className="
            flex flex-wrap items-center
            gap-2
          "
        >

          {/* Status filter */}

          <select
            value={statusFilter}
            aria-label="Filter by synchronization status"
            onChange={(event) => {

              setStatusFilter(
                event.target.value as StatusFilter,
              );

              resetPagination();

            }}
            className="
              h-10 rounded-lg border
              border-slate-200 bg-white
              px-3 text-sm text-slate-600
              outline-none
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          >

            <option value="all">
              All statuses
            </option>

            <option value="succeeded">
              Succeeded
            </option>

            <option value="failed">
              Failed
            </option>

            <option value="interrupted">
              Interrupted
            </option>

            <option value="running">
              Running
            </option>

          </select>


          {/* Execution mode filter */}

          <select
            value={modeFilter}
            aria-label="Filter by execution mode"
            onChange={(event) => {

              setModeFilter(
                event.target.value as ModeFilter,
              );

              resetPagination();

            }}
            className="
              h-10 rounded-lg border
              border-slate-200 bg-white
              px-3 text-sm text-slate-600
              outline-none
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          >

            <option value="all">
              All modes
            </option>

            <option value="live">
              Live
            </option>

            <option value="dry_run">
              Dry run
            </option>

          </select>


          {/* Reset filters */}

          {filtersActive && (

            <button
              type="button"
              onClick={resetFilters}
              className="
                inline-flex h-10 items-center
                gap-1.5 rounded-lg
                border border-slate-200
                bg-white px-3 text-xs
                font-medium text-slate-600
                transition-colors
                hover:bg-slate-50
              "
            >

              <RotateCcw
                size={14}
                aria-hidden="true"
              />

              Reset

            </button>

          )}

        </div>

      </div>


      {/* Synchronization history table */}

      <div
        className="
          overflow-x-auto
          px-5 sm:px-6
        "
      >

        <table
          className="
            w-full min-w-[850px]
            border-collapse text-left
          "
        >

          <thead>

            <tr
              className="
                bg-slate-50 text-xs
                font-semibold text-slate-600
              "
            >

              <th
                scope="col"
                className="rounded-l-lg px-4 py-3"
              >
                Run ID
              </th>

              <th
                scope="col"
                className="px-4 py-3"
              >
                Started at (IST)
              </th>

              <th
                scope="col"
                className="px-4 py-3"
              >
                Trigger
              </th>

              <th
                scope="col"
                className="px-4 py-3"
              >
                Mode
              </th>

              <th
                scope="col"
                className="px-4 py-3"
              >
                Duration
              </th>

              <th
                scope="col"
                className="px-4 py-3"
              >
                Status
              </th>

              <th
                scope="col"
                className="
                  w-12 rounded-r-lg
                  px-3 py-3
                "
              >
                <span className="sr-only">
                  Execution details
                </span>
              </th>

            </tr>

          </thead>


          <tbody>

            {visibleHistory.map((run) => {

              const expanded =
                expandedRun === run.id;

              const TriggerIcon =
                run.trigger === "scheduled"
                  ? CalendarClock
                  : MousePointerClick;

              return (

                <Fragment key={run.id}>

                  <tr
                    className={`
                      border-b border-slate-100
                      transition-colors
                      ${
                        expanded
                          ? "bg-slate-50/60"
                          : "hover:bg-slate-50/70"
                      }
                    `}
                  >

                    {/* Run ID */}

                    <td
                      className="
                        whitespace-nowrap
                        px-4 py-4
                        text-sm font-semibold
                        tabular-nums text-slate-800
                      "
                    >
                      #{run.id}
                    </td>


                    {/* Started time */}

                    <td
                      className="
                        whitespace-nowrap
                        px-4 py-4
                      "
                    >

                      <div
                        className="
                          flex items-center
                          gap-2 text-sm
                          tabular-nums text-slate-600
                        "
                      >

                        <Clock3
                          size={15}
                          className="text-slate-400"
                          aria-hidden="true"
                        />

                        {formatDateTime(
                          run.startedAt,
                        )}

                      </div>

                    </td>


                    {/* Trigger */}

                    <td
                      className="
                        whitespace-nowrap
                        px-4 py-4
                      "
                    >

                      <div
                        className="
                          flex items-center
                          gap-2 text-sm
                          text-slate-600
                        "
                      >

                        <TriggerIcon
                          size={15}
                          className="text-slate-400"
                          aria-hidden="true"
                        />

                        {run.trigger === "scheduled"
                          ? "Scheduled"
                          : "Manual"}

                      </div>

                    </td>


                    {/* Execution mode */}

                    <td className="px-4 py-4">

                      <ModeBadge
                        mode={run.executionMode}
                      />

                    </td>


                    {/* Execution duration */}

                    <td
                      className="
                        whitespace-nowrap
                        px-4 py-4
                      "
                    >

                      <div
                        className="
                          flex items-center
                          gap-1.5 text-sm
                          tabular-nums text-slate-600
                        "
                      >

                        <Timer
                          size={15}
                          className="text-slate-400"
                          aria-hidden="true"
                        />

                        {run.status === "running"
                          ? "In progress"
                          : formatDuration(
                              run.durationSeconds,
                            )}

                      </div>

                    </td>


                    {/* Status */}

                    <td className="px-4 py-4">

                      <StatusBadge
                        status={run.status}
                      />

                    </td>


                    {/* Expand details */}

                    <td
                      className="
                        px-3 py-4 text-right
                      "
                    >

                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={
                          expanded
                            ? `sync-details-${run.id}`
                            : undefined
                        }
                        aria-label={
                          expanded
                            ? `Hide run ${run.id} details`
                            : `Show run ${run.id} details`
                        }
                        onClick={() => {

                          setExpandedRun(
                            expanded
                              ? null
                              : run.id,
                          );

                        }}
                        className="
                          inline-flex h-8 w-8
                          items-center justify-center
                          rounded-lg text-slate-400
                          transition-colors
                          hover:bg-slate-100
                          hover:text-slate-700
                          focus-visible:outline-2
                          focus-visible:outline-teal-600
                        "
                      >

                        <ChevronDown
                          size={17}
                          aria-hidden="true"
                          className={`
                            transition-transform
                            duration-200
                            ${
                              expanded
                                ? "rotate-180"
                                : ""
                            }
                          `}
                        />

                      </button>

                    </td>

                  </tr>


                  {/* Expandable information */}

                  {expanded && (

                    <tr>

                      <td
                        colSpan={7}
                        className="pt-3"
                      >

                        <ExecutionDetails
                          run={run}
                        />

                      </td>

                    </tr>

                  )}

                </Fragment>

              );

            })}


            {/* Empty results */}

            {visibleHistory.length === 0 && (

              <tr>

                <td
                  colSpan={7}
                  className="px-6 py-12"
                >

                  <div
                    className="
                      flex flex-col items-center
                      justify-center gap-3
                      text-center
                    "
                  >

                    <History
                      size={30}
                      className="text-slate-300"
                      aria-hidden="true"
                    />

                    <div>

                      <p
                        className="
                          text-sm font-medium
                          text-slate-700
                        "
                      >

                        {filtersActive
                          ? "No matching synchronization runs"
                          : "No synchronization history available"}

                      </p>

                      <p
                        className="
                          mt-1 text-xs
                          text-slate-500
                        "
                      >

                        {filtersActive
                          ? "Try changing your search or filters."
                          : "Execution records will appear here when available."}

                      </p>

                    </div>

                    {filtersActive && (

                      <button
                        type="button"
                        onClick={resetFilters}
                        className="
                          text-xs font-medium
                          text-teal-700
                          hover:underline
                        "
                      >
                        Clear all filters
                      </button>

                    )}

                  </div>

                </td>

              </tr>

            )}

          </tbody>

        </table>

      </div>


      {/* Pagination */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
          px-5 py-4 sm:px-6
        "
      >

        <p
          aria-live="polite"
          className="
            text-xs text-slate-500
          "
        >

          Showing{" "}

          <span
            className="
              font-semibold text-slate-700
            "
          >
            {firstRecord}–{lastRecord}
          </span>

          {" "}of{" "}

          <span
            className="
              font-semibold text-slate-700
            "
          >
            {filteredHistory.length}
          </span>

          {" "}records

        </p>


        {filteredHistory.length > 0 && (

          <nav
            aria-label="Synchronization history pagination"
            className="
              flex flex-wrap items-center
              gap-1.5
            "
          >

            <button
              type="button"
              disabled={currentPage <= 1}
              aria-label="Previous page"
              onClick={() =>
                changePage(currentPage - 1)
              }
              className="
                flex h-8 w-8 items-center
                justify-center rounded-lg
                border border-slate-200
                text-slate-600
                hover:bg-slate-50
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >

              <ChevronLeft
                size={16}
                aria-hidden="true"
              />

            </button>


            {Array.from(
              { length: totalPages },
              (_, index) => index + 1,
            ).map((pageNumber) => (

              <button
                key={pageNumber}
                type="button"
                aria-label={`Page ${pageNumber}`}
                aria-current={
                  currentPage === pageNumber
                    ? "page"
                    : undefined
                }
                onClick={() =>
                  changePage(pageNumber)
                }
                className={`
                  flex h-8 w-8 items-center
                  justify-center rounded-lg
                  border text-xs font-medium
                  transition-colors
                  ${
                    currentPage === pageNumber
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }
                `}
              >
                {pageNumber}
              </button>

            ))}


            <button
              type="button"
              disabled={currentPage >= totalPages}
              aria-label="Next page"
              onClick={() =>
                changePage(currentPage + 1)
              }
              className="
                flex h-8 w-8 items-center
                justify-center rounded-lg
                border border-slate-200
                text-slate-600
                hover:bg-slate-50
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >

              <ChevronRight
                size={16}
                aria-hidden="true"
              />

            </button>

          </nav>

        )}

      </div>


      {/* Footer */}

      <div
        className="
          flex items-start gap-2
          border-t border-slate-100
          bg-slate-50/50
          px-5 py-3.5 sm:px-6
        "
      >

        <Info
          size={15}
          className="
            mt-0.5 shrink-0
            text-slate-400
          "
          aria-hidden="true"
        />

        <p
          className="
            text-xs leading-relaxed
            text-slate-500
          "
        >
          History includes up to 30 recent
          synchronization attempts. All execution
          timestamps are displayed in Indian
          Standard Time (IST).
        </p>

      </div>

    </section>

  );

}