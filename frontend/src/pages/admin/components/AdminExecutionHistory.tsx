import {
  useMemo,
  useState,
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  History,
  RotateCcw,
  Search,
} from "lucide-react";

import type {
  AdminSyncRun,
} from "../../../schemas/admin.schema";

import {
  formatAdminDateTime,
  formatAdminDuration,
  formatAdminLabel,
  getAdminStatusClasses,
  getAdminStatusLabel,
  getAdminTriggerLabel,
} from "../admin.utils";

interface AdminExecutionHistoryProps {
  runs: readonly AdminSyncRun[];
}

const PAGE_SIZE = 10;

export default function AdminExecutionHistory({
  runs,
}: AdminExecutionHistoryProps) {
  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [triggerFilter, setTriggerFilter] =
    useState("all");

  const [page, setPage] = useState(1);

  const filteredRuns = useMemo(() => {
    const query = search.trim().toLowerCase();

    return runs.filter((run) => {
      if (
        statusFilter !== "all" &&
        run.status !== statusFilter
      ) {
        return false;
      }

      if (
        triggerFilter !== "all" &&
        run.trigger_type !== triggerFilter
      ) {
        return false;
      }

      if (!query) {
        return true;
      }

      const searchableText = [
        String(run.id),

        `#${run.id}`,

        run.source,

        formatAdminLabel(run.source),

        run.period_code,

        run.status,

        getAdminStatusLabel(run.status),

        run.trigger_type,

        run.error_code ?? "",

        run.error_code
          ? formatAdminLabel(run.error_code)
          : "",

        formatAdminDateTime(run.started_at),
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [
    runs,
    search,
    statusFilter,
    triggerFilter,
  ]);

  const pageCount = Math.max(
    1,
    Math.ceil(filteredRuns.length / PAGE_SIZE),
  );

  const currentPage = Math.min(
    page,
    pageCount,
  );

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const currentRuns = filteredRuns.slice(
    startIndex,
    startIndex + PAGE_SIZE,
  );

  function resetFilters() {
    setSearch("");

    setStatusFilter("all");

    setTriggerFilter("all");

    setPage(1);
  }

  const hasFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    triggerFilter !== "all";

  return (
    <section
      className="
        min-w-0 overflow-hidden rounded-2xl
        border border-slate-200 bg-white shadow-sm
      "
    >
      <div className="p-5 sm:p-6">
        <div
          className="
            flex flex-wrap items-start
            justify-between gap-3
          "
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Synchronization History
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Recent live executions and their results.
              All timestamps are shown in IST.
            </p>
          </div>

          <span
            className="
              rounded-full bg-slate-100 px-3 py-1.5
              text-xs font-medium text-slate-600
            "
          >
            {runs.length} recent executions
          </span>
        </div>

        <div
          className="
            mt-5 flex flex-col gap-3
            lg:flex-row lg:items-center
          "
        >
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              className="
                pointer-events-none absolute left-3
                top-1/2 -translate-y-1/2 text-slate-400
              "
            />

            <input
              type="search"
              value={search}
              aria-label="Search synchronization history"
              placeholder="Search execution ID, source or error..."
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="
                w-full rounded-xl border border-slate-200
                bg-white py-2.5 pl-10 pr-3 text-sm
                text-slate-700 outline-none
                placeholder:text-slate-400
                focus:border-teal-500
                focus:ring-2 focus:ring-teal-100
              "
            />
          </div>

          <select
            aria-label="Filter by execution status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="
              rounded-xl border border-slate-200
              bg-white px-3 py-2.5 text-sm
              text-slate-700 outline-none
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          >
            <option value="all">All statuses</option>

            <option value="succeeded">Successful</option>

            <option value="failed">Failed</option>

            <option value="interrupted">Interrupted</option>

            <option value="running">Running</option>
          </select>

          <select
            aria-label="Filter by execution trigger"
            value={triggerFilter}
            onChange={(event) => {
              setTriggerFilter(event.target.value);
              setPage(1);
            }}
            className="
              rounded-xl border border-slate-200
              bg-white px-3 py-2.5 text-sm
              text-slate-700 outline-none
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          >
            <option value="all">All triggers</option>

            <option value="scheduled">Scheduled</option>

            <option value="manual">Manual</option>
          </select>

          <button
            type="button"
            disabled={!hasFilters}
            onClick={resetFilters}
            className="
              inline-flex items-center justify-center
              gap-2 rounded-xl border border-slate-200
              bg-white px-4 py-2.5 text-sm
              font-medium text-slate-600
              hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <RotateCcw size={15} />

            Reset
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1150px] text-left">
          <thead
            className="
              border-y border-slate-200
              bg-slate-50
            "
          >
            <tr>
              {[
                "Execution ID",
                "Source",
                "Period",
                "Status",
                "Trigger",
                "Started",
                "Completed",
                "Duration",
                "Error category",
              ].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="
                    whitespace-nowrap px-5 py-3.5
                    text-xs font-semibold text-slate-500
                  "
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {currentRuns.map((run) => (
              <tr
                key={run.id}
                className="transition-colors hover:bg-slate-50/70"
              >
                <td
                  className="
                    whitespace-nowrap px-5 py-4
                    text-sm font-semibold text-slate-800
                  "
                >
                  #{run.id}
                </td>

                <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                  {formatAdminLabel(run.source)}
                </td>

                <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                  {run.period_code || "N/A"}
                </td>

                <td className="whitespace-nowrap px-5 py-4">
                  <span
                    className={`
                      inline-flex items-center gap-1.5
                      rounded-full border px-2.5 py-1
                      text-xs font-medium
                      ${getAdminStatusClasses(run.status)}
                    `}
                  >
                    <span
                      className={`
                        h-1.5 w-1.5 rounded-full
                        bg-current
                        ${
                          run.status === "running"
                            ? "motion-safe:animate-pulse"
                            : ""
                        }
                      `}
                    />

                    {getAdminStatusLabel(run.status)}
                  </span>
                </td>

                <td className="whitespace-nowrap px-5 py-4">
                  <span
                    className={`
                      rounded-lg px-2.5 py-1
                      text-xs font-medium
                      ${
                        run.trigger_type === "scheduled"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-violet-50 text-violet-700"
                      }
                    `}
                  >
                    {getAdminTriggerLabel(
                      run.trigger_type,
                    )}
                  </span>
                </td>

                <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                  {formatAdminDateTime(
                    run.started_at,
                  )}
                </td>

                <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                  {run.status === "running"
                    ? "In progress"
                    : formatAdminDateTime(
                        run.completed_at,
                      )}
                </td>

                <td
                  className="
                    whitespace-nowrap px-5 py-4
                    text-sm font-medium text-slate-700
                    tabular-nums
                  "
                >
                  {formatAdminDuration(
                    run.duration_seconds,
                  )}
                </td>

                <td className="whitespace-nowrap px-5 py-4 text-xs">
                  {run.error_code ? (
                    <span className="text-red-600">
                      {formatAdminLabel(
                        run.error_code,
                      )}
                    </span>
                  ) : (
                    <span className="text-slate-400">
                      —
                    </span>
                  )}
                </td>
              </tr>
            ))}

            {currentRuns.length === 0 && (
              <tr>
                <td colSpan={9}>
                  <div
                    className="
                      flex min-h-48 flex-col
                      items-center justify-center
                      gap-3 p-8 text-center
                    "
                  >
                    <History
                      size={30}
                      className="text-slate-300"
                    />

                    <p className="text-sm font-medium text-slate-600">
                      {runs.length === 0
                        ? "No execution history available"
                        : "No matching executions"}
                    </p>

                    {hasFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="
                          text-sm font-medium
                          text-teal-700 hover:underline
                        "
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div
        className="
          flex flex-wrap items-center justify-between
          gap-4 border-t border-slate-200
          px-5 py-4 sm:px-6
        "
      >
        <p className="text-xs text-slate-500">
          Showing{" "}
          {filteredRuns.length === 0
            ? 0
            : startIndex + 1}
          {" "}–{" "}
          {Math.min(
            startIndex + PAGE_SIZE,
            filteredRuns.length,
          )}
          {" "}of {filteredRuns.length} executions
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() =>
              setPage(Math.max(1, currentPage - 1))
            }
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-500 hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronLeft size={16} />
          </button>

          <span className="text-xs font-medium text-slate-600">
            Page {currentPage} of {pageCount}
          </span>

          <button
            type="button"
            aria-label="Next page"
            disabled={currentPage >= pageCount}
            onClick={() =>
              setPage(
                Math.min(pageCount, currentPage + 1),
              )
            }
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-500 hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}