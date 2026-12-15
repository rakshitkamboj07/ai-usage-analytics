import type {
  DataSourcesReport,
  DataSourcesViewModel,
  DatasetFreshnessItem,
  DatasetIdentifier,
  DatasetStatus,
  SyncRun,
  SyncErrorCode,
  SyncHistoryItem,
  SyncHealth,
  SynchronizationHealthView,
  InventoryCoverage,
  InventoryCoverageDay,
  InventoryCoverageView,
  DataDefinition,
} from "./dataSources.types";


/* =========================================
   SECTION 01 - Configuration
   ========================================= */

const DAY_MS = 24 * 60 * 60 * 1000;

const INVENTORY_WINDOW_DAYS = 30;


/*
  Presentation thresholds for monitoring.

  These are application-level monitoring
  thresholds and may be adjusted after
  operational review.
*/

const INVENTORY_DELAY_DAYS = 1;

const COPILOT_DELAY_DAYS = 3;


/* =========================================
   SECTION 02 - Date Helpers
   ========================================= */

function parseCalendarDate(
  value: string,
): number | null {

  const timestamp = Date.parse(
    `${value}T00:00:00.000Z`,
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  return timestamp;
}


function getUtcCalendarDate(
  timestamp: string,
): string | null {

  const parsed = new Date(timestamp);

  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed
    .toISOString()
    .slice(0, 10);
}


function calculateAgeDays(
  latestDate: string | null,
  reportingDate: string | null,
): number | null {

  if (
    latestDate === null ||
    reportingDate === null
  ) {
    return null;
  }

  const latest = parseCalendarDate(
    latestDate,
  );

  const reference = parseCalendarDate(
    reportingDate,
  );

  if (
    latest === null ||
    reference === null ||
    latest > reference
  ) {
    return null;
  }

  return Math.floor(
    (reference - latest) / DAY_MS,
  );
}


/* =========================================
   SECTION 03 - Dataset Freshness Status
   ========================================= */

function resolveDatasetStatus(
  id: DatasetIdentifier,
  ageDays: number | null,
): DatasetStatus {

  if (ageDays === null) {
    return "unavailable";
  }

  if (ageDays === 0) {
    return "current";
  }

  const isInventory =
    id === "license_inventory" ||
    id === "department_licenses";

  const threshold = isInventory
    ? INVENTORY_DELAY_DAYS
    : COPILOT_DELAY_DAYS;

  if (ageDays > threshold) {
    return "delayed";
  }

  return "available";
}


function resolveStatusLabel(
  status: DatasetStatus,
): string {

  switch (status) {

    case "current":
      return "Current";

    case "available":
      return "Available";

    case "delayed":
      return "Delayed";

    case "unavailable":
      return "Unavailable";

  }
}


/* =========================================
   SECTION 04 - Dataset Freshness Mapping
   ========================================= */

function createDataset(
  id: DatasetIdentifier,
  name: string,
  source: string,
  latestDate: string | null,
  reportingDate: string | null,
  description: string,
): DatasetFreshnessItem {

  const ageDays = calculateAgeDays(
    latestDate,
    reportingDate,
  );

  const status = resolveDatasetStatus(
    id,
    ageDays,
  );

  return {
    id,
    name,
    source,
    latestDate,
    ageDays,
    status,
    statusLabel: resolveStatusLabel(status),
    description,
  };
}


function mapDatasetFreshness(
  report: DataSourcesReport,
): DatasetFreshnessItem[] {

  const reportingDate = getUtcCalendarDate(
    report.generated_at,
  );

  const datasets = report.datasets;

  return [

    createDataset(
      "license_inventory",
      "License Inventory",
      "Microsoft Graph",
      datasets.license_inventory,
      reportingDate,
      "Latest complete inventory snapshot across supported license products.",
    ),

    createDataset(
      "copilot_usage_d90",
      "Copilot Usage",
      "Microsoft Graph",
      datasets.copilot_usage_d90,
      reportingDate,
      "Organization-level Microsoft 365 Copilot usage from the D90 reporting period.",
    ),

    createDataset(
      "department_licenses",
      "Department Licenses",
      "Microsoft Entra ID via Graph",
      datasets.department_licenses,
      reportingDate,
      "Latest stored department-level license allocation snapshot.",
    ),

    createDataset(
      "copilot_trends",
      "Copilot Trends",
      "Microsoft Graph",
      datasets.copilot_trends_refresh,
      reportingDate,
      datasets.copilot_trends_latest_observation
        ? `Historical Copilot reporting. Latest observation: ${datasets.copilot_trends_latest_observation}.`
        : "Historical organization-level Copilot reporting.",
    ),

  ];
}


/* =========================================
   SECTION 05 - Synchronization Error Labels
   ========================================= */

const ERROR_LABELS: Readonly<
  Record<SyncErrorCode, string>
> = {

  configuration_error:
    "Configuration issue",

  credential_error:
    "Authentication issue",

  graph_request_error:
    "Microsoft Graph request failed",

  data_validation_error:
    "Data validation failed",

  database_error:
    "Database operation failed",

  timeout:
    "Synchronization timed out",

  interrupted:
    "Synchronization interrupted",

  unexpected_error:
    "Unexpected synchronization error",

};


function resolveErrorLabel(
  errorCode: SyncErrorCode | null,
): string | null {

  if (errorCode === null) {
    return null;
  }

  return ERROR_LABELS[errorCode];
}


/* =========================================
   SECTION 06 - Synchronization History
   ========================================= */

function mapSyncRun(
  run: SyncRun,
): SyncHistoryItem {

  return {

    id: run.id,

    period: run.period_code,

    trigger: run.trigger_type,

    executionMode: run.execution_mode,

    status: run.status,

    startedAt: run.started_at,

    completedAt: run.completed_at,

    durationSeconds: run.duration_seconds,

    errorCode: run.error_code,

    errorLabel: resolveErrorLabel(
      run.error_code,
    ),

  };
}


/* =========================================
   SECTION 07 - Average Execution Duration
   ========================================= */

function calculateAverageDuration(
  runs: readonly SyncRun[],
): number | null {

  const durations = runs
    .filter(
      (run) =>
        run.execution_mode === "live" &&
        run.status !== "running",
    )
    .map(
      (run) => run.duration_seconds,
    )
    .filter(
      (duration): duration is number =>
        duration !== null &&
        Number.isFinite(duration) &&
        duration >= 0,
    );

  if (durations.length === 0) {
    return null;
  }

  const total = durations.reduce(
    (sum, duration) =>
      sum + duration,
    0,
  );

  return Math.round(
    (total / durations.length) * 100,
  ) / 100;
}


/* =========================================
   SECTION 08 - Synchronization Health
   ========================================= */

function mapSynchronizationHealth(
  health: SyncHealth,
): SynchronizationHealthView {

  const runs = health.recent_runs;

  const history = runs.map(
    mapSyncRun,
  );

  const completedLive = runs.filter(
    (run) =>
      run.execution_mode === "live" &&
      run.status !== "running",
  );

  const successfulLiveRuns =
    completedLive.filter(
      (run) => run.status === "succeeded",
    ).length;

  const failedLiveRuns =
    completedLive.filter(
      (run) => run.status === "failed",
    ).length;

  const interruptedLiveRuns =
    completedLive.filter(
      (run) => run.status === "interrupted",
    ).length;

  const runningAttempts = runs.filter(
    (run) => run.status === "running",
  ).length;

  const dryRunAttempts = runs.filter(
    (run) =>
      run.execution_mode === "dry_run",
  ).length;

  return {

    latestSuccessfulRun:
      health.last_successful_live !== null
        ? mapSyncRun(
            health.last_successful_live,
          )
        : null,

    latestAttempt:
      history[0] ?? null,

    totalAttempts:
      runs.length,

    completedLiveRuns:
      health.finished_live_count,

    successfulLiveRuns,

    failedLiveRuns,

    interruptedLiveRuns,

    runningAttempts,

    dryRunAttempts,

    successRate:
      health.success_rate_percent,

    averageDurationSeconds:
      calculateAverageDuration(runs),

    history,

  };
}


/* =========================================
   SECTION 09 - Inventory Coverage Calendar
   ========================================= */

function mapInventoryCoverage(
  coverage: InventoryCoverage | null,
): InventoryCoverageView | null {

  if (coverage === null) {
    return null;
  }

  const start = parseCalendarDate(
    coverage.window_start,
  );

  const end = parseCalendarDate(
    coverage.window_end,
  );

  if (
    start === null ||
    end === null ||
    end < start
  ) {
    return null;
  }

  const totalDays =
    (end - start) / DAY_MS + 1;

  if (
    totalDays !== INVENTORY_WINDOW_DAYS
  ) {
    return null;
  }

  const completeDates = new Set(
    coverage.complete_dates,
  );

  const calendar: InventoryCoverageDay[] =
    [];

  for (
    let index = 0;
    index < totalDays;
    index += 1
  ) {

    const timestamp =
      start + index * DAY_MS;

    const date = new Date(timestamp)
      .toISOString()
      .slice(0, 10);

    calendar.push({

      date,

      status: completeDates.has(date)
        ? "recorded"
        : "missing_or_incomplete",

    });
  }

  const recordedDays = calendar.filter(
    (day) => day.status === "recorded",
  ).length;

  const missingDays =
    totalDays - recordedDays;

  const coveragePercent = Math.round(
    (recordedDays / totalDays) * 10000,
  ) / 100;

  return {

    windowStart:
      coverage.window_start,

    windowEnd:
      coverage.window_end,

    totalDays,

    recordedDays,

    missingDays,

    coveragePercent,

    calendar,

  };
}


/* =========================================
   SECTION 10 - Metric Definitions
   ========================================= */

const DATA_DEFINITIONS:
  readonly DataDefinition[] = [

    {

      id: "dataset-freshness",

      title: "Dataset Freshness",

      description:
        "The number of UTC calendar days between the latest stored reporting date and the generation date of this report.",

      source:
        "Stored reporting dates and inventory snapshots.",

    },

    {

      id: "last-successful-sync",

      title: "Last Successful Synchronization",

      description:
        "The most recent successfully completed live Microsoft Graph synchronization. Dry runs are excluded.",

      source:
        "Microsoft Graph synchronization history.",

    },

    {

      id: "sync-success-rate",

      title: "Synchronization Success Rate",

      description:
        "Successful live executions divided by completed live executions among the latest 30 attempts, multiplied by 100. Failed and interrupted live runs are included in the denominator.",

      source:
        "Synchronization execution history.",

    },

    {

      id: "average-duration",

      title: "Average Execution Duration",

      description:
        "Average recorded duration in seconds across completed live synchronization attempts in the available history.",

      source:
        "Stored synchronization execution durations.",

    },

    {

      id: "inventory-coverage",

      title: "Inventory Coverage",

      description:
        "The percentage of the latest 30 calendar days containing a complete inventory snapshot for every currently active supported Microsoft Graph license product.",

      source:
        "Historical license inventory snapshots.",

    },

    {

      id: "missing-inventory",

      title: "Missing or Incomplete Inventory",

      description:
        "Dates for which complete inventory could not be verified. Missing observations do not establish zero license capacity or zero assignments.",

      source:
        "Historical inventory completeness checks.",

    },

    {

      id: "reporting-delay",

      title: "Reporting Delay",

      description:
        "Inventory datasets are flagged after more than one calendar day. Copilot reporting datasets are flagged after more than three calendar days. These thresholds are application monitoring preferences.",

      source:
        "Application monitoring configuration.",

    },

    {

      id: "live-vs-dry-run",

      title: "Live and Dry Run Executions",

      description:
        "Live executions can persist approved analytics. Dry runs validate synchronization operations without committing analytics data.",

      source:
        "Microsoft Graph synchronization supervisor.",

    },

    {

      id: "privacy",

      title: "Data Privacy",

      description:
        "This page displays reporting dates, inventory coverage and operational synchronization metadata. Employee-level activity, credentials and raw exception details are excluded.",

      source:
        "Application data release and privacy controls.",

    },

  ];


/* =========================================
   SECTION 11 - Unavailable Response
   ========================================= */

function unavailableViewModel():
  DataSourcesViewModel {

  return {

    dataAvailable: false,

    generatedAt: null,

    datasets: [],

    synchronization: null,

    inventoryCoverage: null,

    definitions: [],

    sourceLimitations: [],

  };
}


/* =========================================
   SECTION 12 - Main Data Sources Mapper
   ========================================= */

export function mapDataSources(
  report: DataSourcesReport | null | undefined,
): DataSourcesViewModel {

  if (
    report === null ||
    report === undefined
  ) {

    return unavailableViewModel();
  }

  return {

    dataAvailable: true,

    generatedAt:
      report.generated_at,

    datasets:
      mapDatasetFreshness(report),

    synchronization:
      mapSynchronizationHealth(
        report.sync_health,
      ),

    inventoryCoverage:
      mapInventoryCoverage(
        report.inventory_coverage,
      ),

    definitions:
      DATA_DEFINITIONS,

    sourceLimitations:
      [...report.source_limitations],

  };
}


/* =========================================
   DATA INTEGRITY NOTES

   - All operational metrics originate from
     the validated backend response.
   - Dataset age uses UTC calendar dates.
   - Missing reporting dates remain null.
   - Missing inventory dates are represented
     as missing or incomplete.
   - Calendar cells do not create inventory
     observations.
   - Dry runs are excluded from live success
     rates and average live duration.
   - Synchronization success does not prove
     current Microsoft Graph connectivity.
   - No credentials or employee-level data.
   - No fabricated operational metrics.
   ========================================= */