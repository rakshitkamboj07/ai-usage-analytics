/* =========================================
   SECTION 01 - Synchronization Types
   ========================================= */

export type SyncPeriod =
  | "D7"
  | "D90"
  | "D180";

export type SyncTrigger =
  | "manual"
  | "scheduled";

export type SyncExecutionMode =
  | "live"
  | "dry_run";

export type SyncStatus =
  | "running"
  | "succeeded"
  | "failed"
  | "interrupted";

export type SyncErrorCode =
  | "configuration_error"
  | "credential_error"
  | "graph_request_error"
  | "data_validation_error"
  | "database_error"
  | "timeout"
  | "interrupted"
  | "unexpected_error";


/* =========================================
   SECTION 02 - Synchronization Run
   ========================================= */

export interface SyncRun {
  readonly id: number;

  readonly period_code: SyncPeriod;

  readonly trigger_type: SyncTrigger;

  readonly execution_mode: SyncExecutionMode;

  readonly status: SyncStatus;

  readonly started_at: string;

  readonly completed_at: string | null;

  readonly duration_seconds: number | null;

  readonly error_code: SyncErrorCode | null;
}


/* =========================================
   SECTION 03 - Synchronization Health
   ========================================= */

export interface SyncHealth {
  readonly last_successful_live:
    SyncRun | null;

  readonly recent_runs:
    readonly SyncRun[];

  readonly finished_live_count:
    number;

  readonly success_rate_percent:
    number | null;
}


/* =========================================
   SECTION 04 - Dataset Freshness
   ========================================= */

export interface DatasetDates {
  readonly license_inventory:
    string | null;

  readonly copilot_usage_d90:
    string | null;

  readonly department_licenses:
    string | null;

  readonly copilot_trends_refresh:
    string | null;

  readonly copilot_trends_latest_observation:
    string | null;
}


/* =========================================
   SECTION 05 - Historical Inventory Coverage
   ========================================= */

export interface InventoryCoverage {
  readonly window_start: string;

  readonly window_end: string;

  readonly complete_dates:
    readonly string[];
}


/* =========================================
   SECTION 06 - Backend API Response
   ========================================= */

export interface DataSourcesReport {
  readonly generated_at: string;

  readonly datasets: DatasetDates;

  readonly sync_health: SyncHealth;

  readonly inventory_coverage:
    InventoryCoverage | null;

  readonly source_limitations:
    readonly string[];
}


/* =========================================
   SECTION 07 - Page Access Properties
   ========================================= */

export interface DataSourcesProps {
  readonly enabled: boolean;

  readonly cacheScope: string;
}


/* =========================================
   SECTION 08 - Dataset Presentation
   ========================================= */

export type DatasetStatus =
  | "current"
  | "available"
  | "delayed"
  | "unavailable";

export type DatasetIdentifier =
  | "license_inventory"
  | "copilot_usage_d90"
  | "department_licenses"
  | "copilot_trends";

export interface DatasetFreshnessItem {
  readonly id: DatasetIdentifier;

  readonly name: string;

  readonly source: string;

  readonly latestDate: string | null;

  readonly ageDays: number | null;

  readonly status: DatasetStatus;

  readonly statusLabel: string;

  readonly description: string;
}


/* =========================================
   SECTION 09 - Synchronization Presentation
   ========================================= */

export interface SyncHistoryItem {
  readonly id: number;

  readonly period: SyncPeriod;

  readonly trigger: SyncTrigger;

  readonly executionMode: SyncExecutionMode;

  readonly status: SyncStatus;

  readonly startedAt: string;

  readonly completedAt: string | null;

  readonly durationSeconds: number | null;

  readonly errorCode: SyncErrorCode | null;

  readonly errorLabel: string | null;
}


export interface SynchronizationHealthView {
  readonly latestSuccessfulRun:
    SyncHistoryItem | null;

  readonly latestAttempt:
    SyncHistoryItem | null;

  readonly totalAttempts: number;

  readonly completedLiveRuns: number;

  readonly successfulLiveRuns: number;

  readonly failedLiveRuns: number;

  readonly interruptedLiveRuns: number;

  readonly runningAttempts: number;

  readonly dryRunAttempts: number;

  readonly successRate: number | null;

  readonly averageDurationSeconds:
    number | null;

  readonly history:
    readonly SyncHistoryItem[];
}


/* =========================================
   SECTION 10 - Inventory Coverage Calendar
   ========================================= */

export type CoverageDayStatus =
  | "recorded"
  | "missing_or_incomplete";

export interface InventoryCoverageDay {
  readonly date: string;

  readonly status: CoverageDayStatus;
}


export interface InventoryCoverageView {
  readonly windowStart: string;

  readonly windowEnd: string;

  readonly totalDays: number;

  readonly recordedDays: number;

  readonly missingDays: number;

  readonly coveragePercent: number;

  readonly calendar:
    readonly InventoryCoverageDay[];
}


/* =========================================
   SECTION 11 - Data Dictionary
   ========================================= */

export interface DataDefinition {
  readonly id: string;

  readonly title: string;

  readonly description: string;

  readonly source: string;
}


/* =========================================
   SECTION 12 - Complete Page View Model
   ========================================= */

export interface DataSourcesViewModel {
  readonly dataAvailable: boolean;

  readonly generatedAt: string | null;

  readonly datasets:
    readonly DatasetFreshnessItem[];

  readonly synchronization:
    SynchronizationHealthView | null;

  readonly inventoryCoverage:
    InventoryCoverageView | null;

  readonly definitions:
    readonly DataDefinition[];

  readonly sourceLimitations:
    readonly string[];
}


/* =========================================
   DATA INTEGRITY AND PRIVACY NOTES

   - Missing reporting dates remain null.
   - Missing inventory dates are never
     interpreted as zero license capacity.
   - Only completed live synchronization
     attempts contribute to success rates.
   - Dry runs remain separately identifiable.
   - Execution timestamps and dataset
     reporting dates remain independent.
   - Synchronization success alone does not
     establish current provider connectivity.
   - No employee-level information.
   - No credentials or access tokens.
   - Runtime response validation is required
     before mapping backend data.
   - Backend authorization remains authoritative.
   ========================================= */