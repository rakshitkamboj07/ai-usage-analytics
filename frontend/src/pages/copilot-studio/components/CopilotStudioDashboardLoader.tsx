import {
  useEffect,
  useState,
} from "react";

import {
  Clock3,
  Loader2,
  RefreshCw,
} from "lucide-react";

// ============================================================
// SECTION 01 - Component Types
// ============================================================

export type CopilotStudioLoaderMode =
  | "initial"
  | "refresh";

export interface CopilotStudioDashboardLoaderProps {
  readonly mode?: CopilotStudioLoaderMode;
  readonly className?: string;
}

interface SkeletonProps {
  readonly className?: string;
}

// ============================================================
// SECTION 02 - Loading Configuration
// ============================================================

const ELAPSED_UPDATE_INTERVAL_MS = 1000;

const EXTENDED_WAIT_SECONDS = 30;

const KPI_SKELETON_COUNT = 4;

const TABLE_SKELETON_ROWS = 5;

const CHART_BAR_HEIGHTS = [
  "h-[28%]",
  "h-[46%]",
  "h-[37%]",
  "h-[62%]",
  "h-[48%]",
  "h-[78%]",
  "h-[52%]",
  "h-[68%]",
  "h-[86%]",
  "h-[57%]",
  "h-[72%]",
  "h-[46%]",
] as const;

// ============================================================
// SECTION 03 - Elapsed Time Utilities
// ============================================================

function getCurrentTime(): number {
  return typeof performance !== "undefined"
    ? performance.now()
    : Date.now();
}

function formatElapsedTime(
  elapsedSeconds: number,
): string {
  const hours = Math.floor(
    elapsedSeconds / 3600,
  );

  const minutes = Math.floor(
    (elapsedSeconds % 3600) / 60,
  );

  const seconds =
    elapsedSeconds % 60;

  const formattedMinutes = String(
    minutes,
  ).padStart(2, "0");

  const formattedSeconds = String(
    seconds,
  ).padStart(2, "0");

  if (hours > 0) {
    return (
      `${hours}:${formattedMinutes}:${formattedSeconds}`
    );
  }

  return (
    `${formattedMinutes}:${formattedSeconds}`
  );
}

function useElapsedLoadingTime(): number {
  const [startedAt] = useState(
    getCurrentTime,
  );

  const [
    elapsedSeconds,
    setElapsedSeconds,
  ] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const elapsed = Math.max(
        0,
        Math.floor(
          (getCurrentTime() - startedAt) / 1000,
        ),
      );

      setElapsedSeconds(elapsed);
    }, ELAPSED_UPDATE_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [startedAt]);

  return elapsedSeconds;
}

// ============================================================
// SECTION 04 - Reusable Skeleton
// ============================================================

function Skeleton({
  className = "",
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={[
        "rounded-md",
        "bg-slate-200/70",
        "dark:bg-slate-800",
        className,
      ].join(" ")}
    />
  );
}

// ============================================================
// SECTION 05 - Indeterminate Loading Indicator
// ============================================================

function LoadingProgress() {
  return (
    <div
      role="progressbar"
      aria-label="Analytics request in progress"
      className="
        relative
        h-1.5
        w-full
        overflow-hidden
        rounded-full
        bg-teal-100
        dark:bg-teal-950
      "
    >
      <div
        className="
          h-full
          w-full
          rounded-full
          bg-gradient-to-r
          from-teal-200
          via-teal-500
          to-teal-200
          motion-safe:animate-pulse
          dark:from-teal-900
          dark:via-teal-500
          dark:to-teal-900
        "
      />
    </div>
  );
}

// ============================================================
// SECTION 06 - Loading Status
// ============================================================

interface LoadingStatusProps {
  readonly mode: CopilotStudioLoaderMode;
  readonly elapsedSeconds: number;
}

function LoadingStatus({
  mode,
  elapsedSeconds,
}: LoadingStatusProps) {
  const isRefresh =
    mode === "refresh";

  const isExtendedWait =
    elapsedSeconds >= EXTENDED_WAIT_SECONDS;

  const StatusIcon = isRefresh
    ? RefreshCw
    : Loader2;

  const title = isRefresh
    ? "Refreshing analytics"
    : "Loading Copilot Studio analytics";

  const description = isExtendedWait
    ? "Still waiting for the analytics response. Uncached requests can take longer."
    : isRefresh
      ? "Retrieving the latest analytics from the backend."
      : "Retrieving agent usage, employee activity and estimated costs.";

  return (
    <div
      className="
        overflow-hidden
        rounded-xl
        border
        border-teal-100
        bg-white
        shadow-sm
        dark:border-teal-900/60
        dark:bg-slate-900
      "
    >
      <div
        className="
          flex
          flex-col
          gap-4
          p-4
          sm:flex-row
          sm:items-center
          sm:justify-between
          sm:p-5
        "
      >
        <div className="flex min-w-0 items-center gap-4">
          <div
            className="
              flex
              h-11
              w-11
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-teal-50
              text-teal-600
              dark:bg-teal-950/60
              dark:text-teal-400
            "
          >
            <StatusIcon
              aria-hidden="true"
              className="
                h-5
                w-5
                motion-safe:animate-spin
              "
            />
          </div>

          <div
            role="status"
            aria-live="polite"
            className="min-w-0"
          >
            <h3
              className="
                text-sm
                font-semibold
                text-slate-900
                dark:text-slate-100
              "
            >
              {title}
            </h3>

            <p
              className="
                mt-1
                text-xs
                leading-relaxed
                text-slate-500
                dark:text-slate-400
              "
            >
              {description}
            </p>
          </div>
        </div>

        <div
          className="
            flex
            shrink-0
            items-center
            gap-2
            self-start
            rounded-lg
            border
            border-slate-200
            bg-slate-50
            px-3
            py-2
            text-xs
            text-slate-600
            sm:self-auto
            dark:border-slate-700
            dark:bg-slate-800
            dark:text-slate-300
          "
        >
          <Clock3
            aria-hidden="true"
            className="
              h-3.5
              w-3.5
              text-slate-400
            "
          />

          <span>Elapsed</span>

          <span
            className="
              font-semibold
              tabular-nums
              text-slate-900
              dark:text-white
            "
          >
            {formatElapsedTime(elapsedSeconds)}
          </span>
        </div>
      </div>

      <LoadingProgress />
    </div>
  );
}

// ============================================================
// SECTION 07 - KPI Card Skeleton
// ============================================================

function KpiSkeletonCard() {
  return (
    <div
      className="
        min-w-0
        rounded-xl
        border
        border-slate-200
        bg-white
        p-4
        shadow-sm
        dark:border-slate-800
        dark:bg-slate-900
      "
    >
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="mt-1 h-3 w-28 max-w-[65%]" />

        <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
      </div>

      <Skeleton className="mt-3 h-7 w-20" />

      <Skeleton className="mt-3 h-2.5 w-36 max-w-full" />
    </div>
  );
}

// ============================================================
// SECTION 08 - Chart Skeleton
// ============================================================

function ChartSkeletonCard() {
  return (
    <div
      className="
        min-w-0
        rounded-xl
        border
        border-slate-200
        bg-white
        p-5
        shadow-sm
        dark:border-slate-800
        dark:bg-slate-900
      "
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-40 max-w-full" />

          <Skeleton className="mt-2 h-2.5 w-56 max-w-full" />
        </div>

        <Skeleton className="h-7 w-16 shrink-0 rounded-lg" />
      </div>

      <div className="mt-6 flex h-44 gap-3">
        <div
          className="
            flex
            w-7
            shrink-0
            flex-col
            justify-between
            py-1
          "
        >
          {Array.from({
            length: 5,
          }).map((_, index) => (
            <Skeleton
              key={`axis-${index}`}
              className="h-2 w-5"
            />
          ))}
        </div>

        <div
          className="
            relative
            flex
            min-w-0
            flex-1
            items-end
            gap-2
            border-b
            border-slate-200
            pb-1
            dark:border-slate-700
          "
        >
          {CHART_BAR_HEIGHTS.map(
            (height, index) => (
              <Skeleton
                key={`bar-${index}`}
                className={[
                  "min-w-0 flex-1 rounded-t-sm rounded-b-none",
                  height,
                ].join(" ")}
              />
            ),
          )}
        </div>
      </div>

      <div className="ml-10 mt-3 flex justify-between gap-3">
        {Array.from({
          length: 4,
        }).map((_, index) => (
          <Skeleton
            key={`label-${index}`}
            className="h-2 w-9"
          />
        ))}
      </div>

      <div className="mt-5 flex justify-center gap-5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-2.5 w-2.5 rounded-full" />

          <Skeleton className="h-2.5 w-16" />
        </div>

        <div className="flex items-center gap-2">
          <Skeleton className="h-2.5 w-2.5 rounded-full" />

          <Skeleton className="h-2.5 w-16" />
        </div>
      </div>
    </div>
  );
}

// ============================================================
// SECTION 09 - Table Skeleton
// ============================================================

function TableSkeletonCard() {
  return (
    <div
      className="
        min-w-0
        overflow-hidden
        rounded-xl
        border
        border-slate-200
        bg-white
        shadow-sm
        dark:border-slate-800
        dark:bg-slate-900
      "
    >
      <div className="p-5">
        <Skeleton className="h-4 w-44" />

        <Skeleton className="mt-2 h-2.5 w-60 max-w-full" />
      </div>

      <div
        className="
          grid
          grid-cols-3
          gap-4
          border-y
          border-slate-100
          bg-slate-50
          px-5
          py-3
          sm:grid-cols-4
          dark:border-slate-800
          dark:bg-slate-800/50
        "
      >
        <Skeleton className="h-3 w-20 max-w-full" />

        <Skeleton className="h-3 w-16 max-w-full" />

        <Skeleton className="h-3 w-16 max-w-full" />

        <Skeleton className="hidden h-3 w-16 max-w-full sm:block" />
      </div>

      {Array.from({
        length: TABLE_SKELETON_ROWS,
      }).map((_, index) => (
        <div
          key={`table-row-${index}`}
          className="
            grid
            grid-cols-3
            items-center
            gap-4
            border-b
            border-slate-100
            px-5
            py-4
            last:border-b-0
            sm:grid-cols-4
            dark:border-slate-800
          "
        >
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />

            <Skeleton className="h-3 w-24 max-w-full" />
          </div>

          <Skeleton className="h-3 w-12 max-w-full" />

          <Skeleton className="h-3 w-16 max-w-full" />

          <Skeleton className="hidden h-3 w-14 sm:block" />
        </div>
      ))}
    </div>
  );
}

// ============================================================
// SECTION 10 - Main Dashboard Loader
// ============================================================

export function CopilotStudioDashboardLoader({
  mode = "initial",
  className = "",
}: CopilotStudioDashboardLoaderProps) {
  const elapsedSeconds =
    useElapsedLoadingTime();

  // Refresh mode displays a compact status banner.
  // The parent dashboard keeps existing analytics mounted.

  if (mode === "refresh") {
    return (
      <div className={className}>
        <LoadingStatus
          mode={mode}
          elapsedSeconds={elapsedSeconds}
        />
      </div>
    );
  }

  // Initial mode displays skeleton content while
  // the first analytics response is being retrieved.

  return (
    <section
      aria-label="Copilot Studio analytics loading"
      aria-busy="true"
      className={[
        "min-w-0 space-y-5",
        className,
      ].join(" ")}
    >
      <LoadingStatus
        mode={mode}
        elapsedSeconds={elapsedSeconds}
      />

      <div
        aria-hidden="true"
        className="
          space-y-5
          motion-safe:animate-pulse
        "
      >
        <div
          className="
            grid
            grid-cols-1
            gap-4
            sm:grid-cols-2
            xl:grid-cols-4
          "
        >
          {Array.from({
            length: KPI_SKELETON_COUNT,
          }).map((_, index) => (
            <KpiSkeletonCard
              key={`kpi-${index}`}
            />
          ))}
        </div>

        <div
          className="
            grid
            grid-cols-1
            gap-4
            xl:grid-cols-2
          "
        >
          <ChartSkeletonCard />

          <ChartSkeletonCard />
        </div>

        <TableSkeletonCard />
      </div>
    </section>
  );
}

export default CopilotStudioDashboardLoader;