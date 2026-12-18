import { useState } from "react";

import {
  Activity,
  CircleCheck,
  Clock3,
  RefreshCw,
  TriangleAlert,
  Timer,
  Info,
} from "lucide-react";

import type {
  SynchronizationHealthView,
  SyncHistoryItem,
} from "../dataSources.types";


/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface SynchronizationHealthProps {

  readonly data:
    SynchronizationHealthView | null;

}


/* =========================================
   SECTION 02 - Date and Time Formatting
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
  ).format(date) + " IST";

}


/* =========================================
   SECTION 03 - Duration Formatting
   ========================================= */

function formatDuration(
  seconds: number | null,
): string {

  if (
    seconds === null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return "Unavailable";
  }

  if (seconds < 60) {

    return `${Number(seconds.toFixed(2))}s`;

  }

  const minutes = Math.floor(
    seconds / 60,
  );

  const remaining = Math.floor(
    seconds % 60,
  );

  return `${minutes}m ${remaining}s`;

}


/* =========================================
   SECTION 04 - Status Formatting
   ========================================= */

function getStatusLabel(
  run: SyncHistoryItem,
): string {

  switch (run.status) {

    case "succeeded":
      return "Succeeded";

    case "failed":
      return "Failed";

    case "interrupted":
      return "Interrupted";

    case "running":
      return "Running";

  }

}


function getBarColor(
  run: SyncHistoryItem,
): string {

  if (run.executionMode === "dry_run") {

    return "bg-slate-300 hover:bg-slate-400";

  }

  switch (run.status) {

    case "succeeded":
      return "bg-emerald-500 hover:bg-emerald-600";

    case "failed":
      return "bg-rose-500 hover:bg-rose-600";

    case "interrupted":
      return "bg-amber-400 hover:bg-amber-500";

    case "running":
      return "bg-blue-500 hover:bg-blue-600";

  }

}


function getStatusTextColor(
  run: SyncHistoryItem,
): string {

  switch (run.status) {

    case "succeeded":
      return "text-emerald-700";

    case "failed":
      return "text-rose-700";

    case "interrupted":
      return "text-amber-700";

    case "running":
      return "text-blue-700";

  }

}


/* =========================================
   SECTION 05 - Chart Bar Height
   ========================================= */

function calculateBarHeight(
  duration: number | null,
  maximumDuration: number,
): number {

  if (
    duration === null ||
    maximumDuration <= 0
  ) {
    return 8;
  }

  return Math.max(
    8,
    Math.min(
      100,
      (duration / maximumDuration) * 100,
    ),
  );

}


/* =========================================
   SECTION 06 - Chart Legend
   ========================================= */

const LEGEND_ITEMS = [

  {
    label: "Successful",
    color: "bg-emerald-500",
  },

  {
    label: "Failed",
    color: "bg-rose-500",
  },

  {
    label: "Interrupted",
    color: "bg-amber-400",
  },

  {
    label: "Running",
    color: "bg-blue-500",
  },

  {
    label: "Dry run",
    color: "bg-slate-300",
  },

] as const;


/* =========================================
   SECTION 07 - Empty State
   ========================================= */

function EmptyState() {

  return (

    <div
      className="
        flex min-h-[280px]
        flex-col items-center
        justify-center gap-3
        px-6 py-8 text-center
      "
    >

      <div
        className="
          flex h-12 w-12
          items-center justify-center
          rounded-xl bg-slate-100
        "
      >

        <Activity
          size={24}
          className="text-slate-400"
          aria-hidden="true"
        />

      </div>

      <div>

        <h3
          className="
            text-sm font-medium
            text-slate-700
          "
        >
          Synchronization history unavailable
        </h3>

        <p
          className="
            mt-1 text-xs
            leading-relaxed
            text-slate-500
          "
        >
          No synchronization records
          are currently available.
        </p>

      </div>

    </div>

  );

}


/* =========================================
   SECTION 08 - Latest Successful Run
   ========================================= */

function LatestSuccessfulRun({
  run,
}: {
  readonly run: SyncHistoryItem | null;
}) {

  if (run === null) {

    return (

      <div
        className="
          flex items-start gap-3
          rounded-xl border
          border-amber-100
          bg-amber-50/60 p-4
        "
      >

        <TriangleAlert
          size={20}
          className="shrink-0 text-amber-600"
          aria-hidden="true"
        />

        <div>

          <p
            className="
              text-sm font-semibold
              text-slate-800
            "
          >
            No successful live sync recorded
          </p>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            A successful live execution
            is required to establish this date.
          </p>

        </div>

      </div>

    );

  }


  return (

    <div
      className="
        flex flex-wrap items-start
        justify-between gap-3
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
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-full bg-emerald-50
          "
        >

          <CircleCheck
            size={22}
            className="text-emerald-600"
            aria-hidden="true"
          />

        </div>

        <div>

          <h3
            className="
              text-sm font-semibold
              text-slate-800
            "
          >
            Last successful live sync
          </h3>

          <p
            className="
              mt-1 text-xs
              tabular-nums
              text-slate-500
            "
          >
            {formatDateTime(run.completedAt)}
          </p>

          <div
            className="
              mt-2 flex flex-wrap
              items-center gap-2
              text-xs text-slate-500
            "
          >

            <span>
              Run #{run.id}
            </span>

            <span
              className="text-slate-300"
              aria-hidden="true"
            >
              •
            </span>

            <span>
              {run.trigger === "scheduled"
                ? "Scheduled"
                : "Manual"}
            </span>

            <span
              className="text-slate-300"
              aria-hidden="true"
            >
              •
            </span>

            <span
              className="
                inline-flex items-center
                gap-1
              "
            >

              <Timer
                size={13}
                aria-hidden="true"
              />

              {formatDuration(
                run.durationSeconds,
              )}

            </span>

          </div>

        </div>

      </div>

      <span
        className="
          inline-flex items-center
          gap-1.5 rounded-full
          border border-emerald-200
          bg-emerald-50 px-2.5 py-1
          text-xs font-medium
          text-emerald-700
        "
      >

        <span
          className="
            h-1.5 w-1.5
            rounded-full bg-emerald-500
          "
        />

        Succeeded

      </span>

    </div>

  );

}


/* =========================================
   SECTION 09 - Execution Details
   ========================================= */

function ExecutionDetails({
  run,
}: {
  readonly run: SyncHistoryItem;
}) {

  return (

    <div
      className="
        mt-3 rounded-xl
        border border-slate-100
        bg-slate-50 px-4 py-3
      "
    >

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >

        <div
          className="
            flex flex-wrap items-center
            gap-2
          "
        >

          <span
            className="
              text-xs font-semibold
              text-slate-800
            "
          >
            Run #{run.id}
          </span>

          <span
            className="
              rounded-md border
              border-slate-200 bg-white
              px-2 py-0.5
              text-[11px] font-medium
              text-slate-600
            "
          >

            {run.executionMode === "live"
              ? "Live"
              : "Dry run"}

          </span>

        </div>

        <span
          className={`
            text-xs font-semibold
            ${getStatusTextColor(run)}
          `}
        >

          {getStatusLabel(run)}

        </span>

      </div>

      <div
        className="
          mt-2 flex flex-wrap
          items-center justify-between
          gap-2 text-xs text-slate-500
        "
      >

        <span>
          {formatDateTime(run.startedAt)}
        </span>

        <span
          className="
            font-medium tabular-nums
            text-slate-700
          "
        >

          {run.status === "running"
            ? "In progress"
            : formatDuration(
                run.durationSeconds,
              )}

        </span>

      </div>

      {run.errorLabel !== null && (

        <p
          className="
            mt-2 text-xs
            font-medium text-rose-600
          "
        >

          {run.errorLabel}

        </p>

      )}

    </div>

  );

}


/* =========================================
   SECTION 10 - Interactive Activity Chart
   ========================================= */

function SynchronizationActivity({
  history,
}: {
  readonly history:
    readonly SyncHistoryItem[];
}) {

  const [
    selectedRunId,
    setSelectedRunId,
  ] = useState<number | null>(null);

  // Backend provides newest attempt first.
  // Display the chart from oldest to newest.

  const chronological = [
    ...history,
  ].reverse();

  const maximumDuration = Math.max(
    1,
    ...chronological.map(
      (run) => run.durationSeconds ?? 0,
    ),
  );

  const selectedRun =
    chronological.find(
      (run) => run.id === selectedRunId,
    ) ?? history[0];


  return (

    <div>

      {/* Chart header */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >

        <p
          className="
            text-xs font-semibold
            text-slate-700
          "
        >
          Synchronization activity
        </p>

        <span
          className="
            text-xs text-slate-400
          "
        >
          Latest {history.length} attempts
        </span>

      </div>


      {/* Execution duration bars */}

      <div
        role="group"
        aria-label="Recent synchronization durations"
        className="
          mt-4 flex h-24
          items-end gap-1
          border-b border-slate-100
          pb-1
        "
      >

        {chronological.map((run) => {

          const selected =
            run.id === selectedRun?.id;

          const height = calculateBarHeight(
            run.durationSeconds,
            maximumDuration,
          );

          return (

            <button
              type="button"
              key={run.id}
              aria-pressed={selected}
              aria-label={
                `Run ${run.id}, ` +
                `${run.executionMode === "live"
                  ? "Live"
                  : "Dry run"}, ` +
                `${getStatusLabel(run)}, ` +
                `${run.status === "running"
                  ? "In progress"
                  : formatDuration(run.durationSeconds)}, ` +
                formatDateTime(run.startedAt)
              }
              onMouseEnter={() =>
                setSelectedRunId(run.id)
              }
              onFocus={() =>
                setSelectedRunId(run.id)
              }
              onClick={() =>
                setSelectedRunId(run.id)
              }
              className="
                group flex h-full
                min-w-0 max-w-5
                flex-1 items-end
                rounded-sm
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-teal-600
              "
            >

              <span
                aria-hidden="true"
                style={{
                  height: `${height}%`,
                }}
                className={`
                  block w-full
                  rounded-t-[3px]
                  transition-all
                  duration-200
                  ${getBarColor(run)}
                  ${
                    selected
                      ? "opacity-100 ring-1 ring-slate-400 ring-offset-1"
                      : "opacity-80"
                  }
                  ${
                    run.status === "running"
                      ? "animate-pulse"
                      : ""
                  }
                `}
              />

            </button>

          );

        })}

      </div>


      {/* Chart timeline labels */}

      <div
        className="
          mt-2 flex items-center
          justify-between
          text-[11px] text-slate-400
        "
      >

        <span>Oldest</span>

        <span>Duration in seconds</span>

        <span>Latest</span>

      </div>


      {/* Chart legend */}

      <div
        className="
          mt-4 flex flex-wrap
          items-center gap-x-4 gap-y-2
        "
      >

        {LEGEND_ITEMS.map((item) => (

          <div
            key={item.label}
            className="
              flex items-center gap-1.5
            "
          >

            <span
              aria-hidden="true"
              className={`
                h-2.5 w-2.5
                rounded-sm
                ${item.color}
              `}
            />

            <span
              className="
                text-[11px]
                text-slate-500
              "
            >
              {item.label}
            </span>

          </div>

        ))}

      </div>


      {/* Selected run information */}

      {selectedRun && (

        <ExecutionDetails
          run={selectedRun}
        />

      )}

    </div>

  );

}


/* =========================================
   SECTION 11 - Main Component
   ========================================= */

export default function SynchronizationHealth({
  data,
}: SynchronizationHealthProps) {

  const successRate =
    data?.successRate ?? null;

  const unsuccessfulRuns =
    data !== null
      ? data.failedLiveRuns +
        data.interruptedLiveRuns
      : null;


  return (

    <section
      aria-labelledby="sync-health-title"
      className="
        flex h-full min-w-0
        flex-col overflow-hidden
        rounded-2xl border
        border-slate-200
        bg-white shadow-sm
      "
    >

      {/* Header */}

      <div
        className="
          flex items-start
          justify-between gap-3
          px-5 pt-5 sm:px-6
        "
      >

        <div>

          <h2
            id="sync-health-title"
            className="
              text-base font-semibold
              tracking-tight text-slate-900
            "
          >
            Synchronization Health
          </h2>

          <p
            className="
              mt-1 text-xs
              leading-relaxed
              text-slate-500
            "
          >
            Microsoft Graph synchronization
            performance and execution history.
          </p>

        </div>

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-teal-50
            text-teal-700
          "
        >

          <Activity
            size={21}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

      </div>


      {data === null ||
      (
        data.history.length === 0 &&
        data.latestSuccessfulRun === null
      ) ? (

        <EmptyState />

      ) : (

        <>

          {/* Latest successful sync */}

          <div className="px-5 py-5 sm:px-6">

            <LatestSuccessfulRun
              run={data.latestSuccessfulRun}
            />

          </div>


          {/* Latest unsuccessful live attempt */}

          {data.latestAttempt !== null &&
            data.latestAttempt.executionMode === "live" &&
            (
              data.latestAttempt.status === "failed" ||
              data.latestAttempt.status === "interrupted"
            ) && (

              <div
                className="
                  mx-5 mb-4 flex items-start
                  gap-2 rounded-lg
                  border border-rose-100
                  bg-rose-50 p-3 sm:mx-6
                "
              >

                <TriangleAlert
                  size={16}
                  className="
                    shrink-0 text-rose-600
                  "
                  aria-hidden="true"
                />

                <div>

                  <p
                    className="
                      text-xs font-semibold
                      text-rose-700
                    "
                  >
                    Latest live attempt was unsuccessful
                  </p>

                  <p
                    className="
                      mt-1 text-xs
                      text-rose-600
                    "
                  >
                    {data.latestAttempt.errorLabel ??
                      "Review synchronization history."}
                  </p>

                </div>

              </div>

          )}


          {/* Performance metrics */}

          <div
            className="
              mx-5 grid grid-cols-3
              gap-3 border-y
              border-slate-100
              py-4 sm:mx-6
            "
          >

            {/* Success rate */}

            <div className="min-w-0">

              <div
                className="
                  flex items-center
                  gap-1.5 text-slate-500
                "
              >

                <CircleCheck
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span className="text-xs">
                  Success rate
                </span>

              </div>

              <p
                className="
                  mt-2 text-xl
                  font-semibold
                  tracking-tight
                  tabular-nums
                  text-slate-900
                "
              >

                {successRate === null
                  ? "—"
                  : `${successRate.toFixed(2)}%`}

              </p>

              <p
                className="
                  mt-1 text-[11px]
                  text-slate-400
                "
              >

                {data.successfulLiveRuns} of{" "}
                {data.completedLiveRuns} completed

              </p>

            </div>


            {/* Average execution duration */}

            <div
              className="
                min-w-0 border-l
                border-slate-100 pl-3
              "
            >

              <div
                className="
                  flex items-center
                  gap-1.5 text-slate-500
                "
              >

                <Clock3
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span className="text-xs">
                  Avg. duration
                </span>

              </div>

              <p
                className="
                  mt-2 text-xl
                  font-semibold
                  tracking-tight
                  tabular-nums
                  text-slate-900
                "
              >

                {data.averageDurationSeconds === null
                  ? "—"
                  : formatDuration(
                      data.averageDurationSeconds,
                    )}

              </p>

              <p
                className="
                  mt-1 text-[11px]
                  text-slate-400
                "
              >
                Completed live runs
              </p>

            </div>


            {/* Unsuccessful runs */}

            <div
              className="
                min-w-0 border-l
                border-slate-100 pl-3
              "
            >

              <div
                className="
                  flex items-center
                  gap-1.5 text-slate-500
                "
              >

                <TriangleAlert
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span className="text-xs">
                  Unsuccessful
                </span>

              </div>

              <p
                className={`
                  mt-2 text-xl
                  font-semibold
                  tracking-tight
                  tabular-nums
                  ${
                    unsuccessfulRuns !== null &&
                    unsuccessfulRuns > 0
                      ? "text-rose-600"
                      : "text-slate-900"
                  }
                `}
              >

                {unsuccessfulRuns ?? "—"}

              </p>

              <p
                className="
                  mt-1 text-[11px]
                  text-slate-400
                "
              >
                Failed or interrupted
              </p>

            </div>

          </div>


          {/* Activity chart */}

          {data.history.length > 0 && (

            <div
              className="
                flex-1 px-5
                py-5 sm:px-6
              "
            >

              <SynchronizationActivity
                history={data.history}
              />

            </div>

          )}


          {/* Running synchronization indicator */}

          {data.runningAttempts > 0 && (

            <div
              className="
                mx-5 mb-4 flex items-center
                gap-2 rounded-lg
                border border-blue-100
                bg-blue-50 px-3 py-2
                text-xs text-blue-700
                sm:mx-6
              "
            >

              <RefreshCw
                size={14}
                className="animate-spin"
                aria-hidden="true"
              />

              {data.runningAttempts} synchronization
              {data.runningAttempts === 1
                ? " is"
                : "s are"} currently running

            </div>

          )}


          {/* Footer */}

          <div
            className="
              mt-auto flex items-start
              gap-2 border-t
              border-slate-100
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
              Performance metrics include completed
              live executions among the latest{" "}
              {data.totalAttempts} attempts.
              Dry runs and running executions
              are excluded from the calculations.
            </p>

          </div>

        </>

      )}

    </section>

  );

}