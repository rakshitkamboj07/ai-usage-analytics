
export type SeatHistoryDays = 7 | 30 | 60 | 90;

export type SeatHistoryProductCategory =
  | "paid_copilot"
  | "teams_premium";

export type CapacityDirection =
  | "increasing"
  | "declining"
  | "stable"
  | "unavailable";

export type HistoryCoverageStatus =
  | "complete"
  | "partial"
  | "unavailable";


// 01 - Historical inventory observation

export interface SeatHistoryObservation {
  readonly snapshot_date: string;

  readonly enabled_seats: number;

  readonly assigned_seats: number;

  readonly available_seats: number;

  readonly overallocated_seats: number;

  readonly allocation_percent: number | null;

  readonly product_count: number;
}


// 02 - Product-specific historical inventory

export interface ProductLicenseHistory {
  readonly tool_id: number;

  readonly tool_name: string;

  readonly product_category:
    SeatHistoryProductCategory;

  readonly requested_days: number;

  readonly observed_days: number;

  readonly first_snapshot_date: string | null;

  readonly latest_snapshot_date: string | null;

  readonly data_available: boolean;

  readonly coverage_complete: boolean;

  readonly minimum_available_seats: number | null;

  readonly maximum_available_seats: number | null;

  readonly capacity_change: number | null;

  readonly overallocation_days: number;

  readonly observations:
    readonly SeatHistoryObservation[];
}


// 03 - Backend API response

export interface SeatOptimizationHistoryReport {
  readonly requested_days: number;

  readonly window_start: string;

  readonly window_end: string;

  readonly data_available: boolean;

  readonly products:
    readonly ProductLicenseHistory[];

  readonly source_limitations:
    readonly string[];
}


// 04 - Persistent spare capacity

export interface PersistentSpareCapacityItem {
  readonly toolId: number;

  readonly toolName: string;

  readonly productCategory:
    SeatHistoryProductCategory;

  readonly minimumAvailableSeats: number | null;

  readonly maximumAvailableSeats: number | null;

  readonly latestAvailableSeats: number | null;

  readonly observedDays: number;

  readonly requestedDays: number;

  readonly coveragePercent: number;

  readonly coverageStatus: HistoryCoverageStatus;

  readonly firstSnapshotDate: string | null;

  readonly latestSnapshotDate: string | null;
}


// 05 - Historical capacity movement

export interface CapacityMovementPoint {
  readonly snapshotDate: string;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly enabledSeats: number;

  readonly assignedSeats: number;
}

export interface ProductCapacityMovement {
  readonly toolId: number;

  readonly toolName: string;

  readonly productCategory:
    SeatHistoryProductCategory;

  readonly capacityChange: number | null;

  readonly direction: CapacityDirection;

  readonly observedDays: number;

  readonly requestedDays: number;

  readonly observations:
    readonly CapacityMovementPoint[];
}


// 06 - License optimization matrix

export type CapacityRiskLevel =
  | "high"
  | "medium"
  | "low"
  | "unavailable";

export interface LicenseOptimizationMatrixItem {
  readonly toolId: number;

  readonly toolName: string;

  readonly productCategory:
    SeatHistoryProductCategory;

  readonly currentAvailableSeats: number | null;

  readonly currentOverallocatedSeats: number | null;

  readonly persistentSpareCapacity: number | null;

  readonly capacityChange: number | null;

  readonly overallocationDays: number;

  readonly observedDays: number;

  readonly requestedDays: number;

  readonly coverageStatus: HistoryCoverageStatus;

  readonly riskLevel: CapacityRiskLevel;

  readonly optimizationFocus: string;

  readonly recommendedAction: string;
}


// 07 - Complete historical view model

export interface SeatOptimizationHistoryViewModel {
  readonly dataAvailable: boolean;

  readonly requestedDays: number;

  readonly windowStart: string | null;

  readonly windowEnd: string | null;

  readonly persistentCapacity:
    readonly PersistentSpareCapacityItem[];

  readonly capacityMovement:
    readonly ProductCapacityMovement[];

  readonly optimizationMatrix:
    readonly LicenseOptimizationMatrixItem[];

  readonly sourceLimitations:
    readonly string[];
}
