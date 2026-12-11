/* =========================================================
   AI Usage Pulse
   License Utilization - Type Definitions
   ========================================================= */


/* =========================================================
   SECTION 01 - Common Types
   ========================================================= */

export type NullableNumber = number | null;

export type LicenseSectionStatus =
  | "loading"
  | "success"
  | "error"
  | "disabled";

export type LicenseHealthStatus =
  | "healthy"
  | "available"
  | "near_capacity"
  | "fully_allocated"
  | "overallocated"
  | "unavailable";

export type LicensePriority =
  | "high"
  | "medium"
  | "low"
  | "info";

export type LicenseProductCategory = string;


/* =========================================================
   SECTION 02 - Main Page Props
   ========================================================= */

export interface LicenseUtilizationProps {
  readonly enabled?: boolean;
  readonly cacheScope?: string;
}


/* =========================================================
   SECTION 03 - Backend License Inventory
   ========================================================= */

export interface LicenseInventoryRecord {
  readonly tool_id: number;
  readonly tool_name: string;
  readonly product_category: string;
  readonly snapshot_date: string;

  readonly purchased_seats: number;
  readonly consumed_seats: number;

  readonly available_seats: number;
  readonly overallocated_seats: number;

  readonly utilization_percent: NullableNumber;
}


/* =========================================================
   SECTION 04 - License Overview KPI Metrics
   ========================================================= */

export interface LicenseOverviewMetrics {
  readonly totalEnabledSeats: NullableNumber;

  readonly totalAssignedSeats: NullableNumber;

  readonly totalAvailableSeats: NullableNumber;

  readonly totalOverallocatedSeats: NullableNumber;

  readonly utilizationPercent: NullableNumber;

  readonly totalLicensedProducts: NullableNumber;

  readonly snapshotDate: string | null;

  readonly dataAvailable: boolean;
}


/* =========================================================
   SECTION 05 - Product License Intelligence
   ========================================================= */

export interface ProductLicense {
  readonly productId: number;

  readonly productName: string;

  readonly shortName: string;

  readonly productCategory: LicenseProductCategory;

  readonly enabledSeats: number;

  readonly assignedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly utilizationPercent: NullableNumber;

  readonly healthStatus: LicenseHealthStatus;

  readonly snapshotDate: string;

  readonly color: string;
}


/* =========================================================
   SECTION 06 - License Capacity Map
   ========================================================= */

export type LicenseSeatStatus =
  | "assigned"
  | "available"
  | "overallocated";

export interface LicenseSeat {
  readonly seatNumber: number;

  readonly status: LicenseSeatStatus;
}

export interface LicenseCapacityData {
  readonly productId: number;

  readonly productName: string;

  readonly totalCapacity: number;

  readonly assignedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly utilizationPercent: NullableNumber;

  readonly snapshotDate: string;
}


/* =========================================================
   SECTION 07 - License Health Monitor
   ========================================================= */

export interface LicenseHealthItem {
  readonly id: string;

  readonly title: string;

  readonly description: string;

  readonly status: LicenseHealthStatus;

  readonly priority: LicensePriority;

  readonly productId: number | null;

  readonly productName: string | null;
}


/* =========================================================
   SECTION 08 - Historical License Utilization
   ========================================================= */

export interface LicenseTrendPoint {
  readonly snapshotDate: string;

  readonly enabledSeats: NullableNumber;

  readonly assignedSeats: NullableNumber;

  readonly availableSeats: NullableNumber;

  readonly overallocatedSeats: NullableNumber;

  readonly utilizationPercent: NullableNumber;
}

export interface LicenseHistoryData {
  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly dataAvailable: boolean;

  readonly observations: readonly LicenseTrendPoint[];

  readonly sourceLimitations: readonly string[];
}


/* =========================================================
   SECTION 09 - Product License Comparison
   ========================================================= */

export interface LicenseComparisonItem {
  readonly productId: number;

  readonly productName: string;

  readonly shortName: string;

  readonly enabledSeats: number;

  readonly assignedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly utilizationPercent: NullableNumber;

  readonly color: string;
}


/* =========================================================
   SECTION 10 - License Allocation Overview
   ========================================================= */

export interface LicenseAllocationItem {
  readonly id: LicenseSeatStatus;

  readonly name: string;

  readonly value: number;

  readonly color: string;
}


/* =========================================================
   SECTION 11 - Backend Department License Data
   ========================================================= */

export interface DepartmentLicenseRecord {
  readonly department_id: number;

  readonly department: string;

  readonly tool_id: number;

  readonly tool_name: string;

  readonly product_category: string;

  readonly snapshot_date: string;

  readonly directory_users: number;

  readonly assigned_seats: number;

  readonly assignment_percent: NullableNumber;
}


/* =========================================================
   SECTION 12 - Department License Matrix
   ========================================================= */

export interface DepartmentLicenseMatrixColumn {
  readonly productId: number;

  readonly productName: string;

  readonly shortName: string;

  readonly color: string;
}

export interface DepartmentLicenseMatrixRow {
  readonly departmentId: number;

  readonly departmentName: string;

  readonly directoryUsers: NullableNumber;

  readonly productAssignments: Readonly<
    Record<number, NullableNumber>
  >;

  readonly totalAssignedSeats: NullableNumber;

  readonly snapshotDate: string | null;
}

export interface DepartmentLicenseMatrixData {
  readonly columns:
    readonly DepartmentLicenseMatrixColumn[];

  readonly rows:
    readonly DepartmentLicenseMatrixRow[];

  readonly dataAvailable: boolean;

  readonly snapshotDate: string | null;

  readonly sourceLimitations: readonly string[];
}


/* =========================================================
   SECTION 13 - Detailed License Inventory
   ========================================================= */

export interface LicenseInventoryTableRow {
  readonly productId: number;

  readonly productName: string;

  readonly productCategory: LicenseProductCategory;

  readonly enabledSeats: number;

  readonly assignedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly utilizationPercent: NullableNumber;

  readonly healthStatus: LicenseHealthStatus;

  readonly snapshotDate: string;
}


/* =========================================================
   SECTION 14 - License Intelligence & Action Center
   ========================================================= */

export type LicenseActionCategory =
  | "allocation_opportunity"
  | "capacity_planning"
  | "overallocation"
  | "inventory_review"
  | "data_availability";

export interface LicenseAction {
  readonly id: string;

  readonly category: LicenseActionCategory;

  readonly title: string;

  readonly description: string;

  readonly recommendation: string;

  readonly priority: LicensePriority;

  readonly productId: number | null;

  readonly productName: string | null;

  readonly affectedSeats: NullableNumber;
}


/* =========================================================
   SECTION 15 - Complete License Utilization View Model
   ========================================================= */

export interface LicenseUtilizationViewModel {
  readonly overview: LicenseOverviewMetrics;

  readonly products: readonly ProductLicense[];

  readonly capacityMap: readonly LicenseCapacityData[];

  readonly healthItems: readonly LicenseHealthItem[];

  readonly history: LicenseHistoryData;

  readonly comparison: readonly LicenseComparisonItem[];

  readonly allocation: readonly LicenseAllocationItem[];

  readonly departmentMatrix: DepartmentLicenseMatrixData;

  readonly inventory: readonly LicenseInventoryTableRow[];

  readonly actions: readonly LicenseAction[];

  readonly sourceLimitations: readonly string[];

  readonly dataAvailable: boolean;
}


/* =========================================================
   SECTION 16 - Component Props
   ========================================================= */

export interface LicenseKpiCardsProps {
  readonly data: LicenseOverviewMetrics;

  readonly status: LicenseSectionStatus;
}

export interface ProductLicenseCardProps {
  readonly product: ProductLicense;
}

export interface LicenseCapacityMapProps {
  readonly products: readonly LicenseCapacityData[];

  readonly status: LicenseSectionStatus;
}

export interface LicenseHealthMonitorProps {
  readonly items: readonly LicenseHealthItem[];

  readonly status: LicenseSectionStatus;
}

export interface LicenseUtilizationTrendProps {
  readonly data: LicenseHistoryData;

  readonly status: LicenseSectionStatus;
}

export interface LicenseAllocationChartProps {
  readonly data: readonly LicenseAllocationItem[];

  readonly utilizationPercent: NullableNumber;

  readonly status: LicenseSectionStatus;
}

export interface DepartmentLicenseMatrixProps {
  readonly data: DepartmentLicenseMatrixData;

  readonly status: LicenseSectionStatus;
}

export interface LicenseInventoryTableProps {
  readonly data: readonly LicenseInventoryTableRow[];

  readonly status: LicenseSectionStatus;
}

export interface LicenseActionCenterProps {
  readonly actions: readonly LicenseAction[];

  readonly status: LicenseSectionStatus;
}