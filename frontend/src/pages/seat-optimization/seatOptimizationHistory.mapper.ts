
import type {
  SeatHistoryDays,
  ProductLicenseHistory,
  SeatOptimizationHistoryReport,
  SeatOptimizationHistoryViewModel,
  PersistentSpareCapacityItem,
  ProductCapacityMovement,
  LicenseOptimizationMatrixItem,
  HistoryCoverageStatus,
  CapacityDirection,
  CapacityRiskLevel,
} from "./seatOptimizationHistory.types";


// 01 - Historical coverage

function resolveCoverage(
  product: ProductLicenseHistory,
): HistoryCoverageStatus {

  if (
    !product.data_available ||
    product.observed_days === 0
  ) {
    return "unavailable";
  }

  return product.coverage_complete
    ? "complete"
    : "partial";
}


function resolveDirection(
  change: number | null,
): CapacityDirection {

  if (change === null) return "unavailable";

  if (change > 0) return "increasing";

  if (change < 0) return "declining";

  return "stable";
}


function latestObservation(
  product: ProductLicenseHistory,
) {
  return product.observations[
    product.observations.length - 1
  ] ?? null;
}


// 02 - Persistent Spare Capacity

export function mapPersistentSpareCapacity(
  products: readonly ProductLicenseHistory[],
): PersistentSpareCapacityItem[] {

  return products.map(product => {

    const latest = latestObservation(product);

    return {
      toolId: product.tool_id,

      toolName: product.tool_name,

      productCategory: product.product_category,

      minimumAvailableSeats:
        product.minimum_available_seats,

      maximumAvailableSeats:
        product.maximum_available_seats,

      latestAvailableSeats:
        latest?.available_seats ?? null,

      observedDays: product.observed_days,

      requestedDays: product.requested_days,

      coveragePercent:
        Math.round(
          product.observed_days /
          product.requested_days * 1000,
        ) / 10,

      coverageStatus:
        resolveCoverage(product),

      firstSnapshotDate:
        product.first_snapshot_date,

      latestSnapshotDate:
        product.latest_snapshot_date,
    };
  });
}


// 03 - Historical Capacity Movement

export function mapCapacityMovement(
  products: readonly ProductLicenseHistory[],
): ProductCapacityMovement[] {

  return products.map(product => ({

    toolId: product.tool_id,

    toolName: product.tool_name,

    productCategory: product.product_category,

    capacityChange: product.capacity_change,

    direction:
      resolveDirection(product.capacity_change),

    observedDays: product.observed_days,

    requestedDays: product.requested_days,

    observations: product.observations.map(row => ({

      snapshotDate: row.snapshot_date,

      availableSeats: row.available_seats,

      overallocatedSeats: row.overallocated_seats,

      enabledSeats: row.enabled_seats,

      assignedSeats: row.assigned_seats,
    })),
  }));
}


// 04 - Optimization Risk Assessment

interface RiskAssessment {
  readonly riskLevel: CapacityRiskLevel;
  readonly optimizationFocus: string;
  readonly recommendedAction: string;
}

function assessCapacityRisk(
  product: ProductLicenseHistory,
  windowEnd: string,
): RiskAssessment {

  const latest = latestObservation(product);

  if (!product.data_available || !latest) {

    return {
      riskLevel: "unavailable",

      optimizationFocus:
        "Historical inventory unavailable",

      recommendedAction:
        "Wait for validated inventory observations.",
    };
  }

  // Do not classify stale observations as current capacity.

  if (latest.snapshot_date !== windowEnd) {

    return {
      riskLevel: "unavailable",

      optimizationFocus:
        "Latest inventory requires refresh",

      recommendedAction:
        "Verify current inventory before making capacity decisions.",
    };
  }

  if (latest.overallocated_seats > 0) {

    return {
      riskLevel: "high",

      optimizationFocus:
        "Existing capacity exception",

      recommendedAction:
        `Review the ${latest.overallocated_seats} ` +
        "overallocated seat(s) and reconcile product entitlements.",
    };
  }

  if (product.overallocation_days > 0) {

    return {
      riskLevel: "medium",

      optimizationFocus:
        "Historical capacity exceptions",

      recommendedAction:
        `Review overallocation recorded on ` +
        `${product.overallocation_days} of ` +
        `${product.observed_days} observed days.`,
    };
  }

  if (latest.available_seats === 0) {

    return {
      riskLevel: "medium",

      optimizationFocus:
        "No spare capacity",

      recommendedAction:
        "Validate upcoming demand before approving additional assignments.",
    };
  }

  if (
    product.capacity_change !== null &&
    product.capacity_change < 0
  ) {

    return {
      riskLevel: "medium",

      optimizationFocus:
        "Declining spare capacity",

      recommendedAction:
        "Monitor capacity movement and assess future business requirements.",
    };
  }

  if (product.observed_days < 2) {

    return {
      riskLevel: "unavailable",

      optimizationFocus:
        "Insufficient historical observations",

      recommendedAction:
        "Collect additional snapshots before assessing historical capacity risk.",
    };
  }

  if (
    product.minimum_available_seats !== null &&
    product.minimum_available_seats > 0
  ) {

    return {
      riskLevel: "low",

      optimizationFocus:
        "Observed persistent spare capacity",

      recommendedAction:
        "Review existing capacity before additional procurement.",
    };
  }

  return {
    riskLevel: "medium",

    optimizationFocus:
      "Variable spare capacity",

    recommendedAction:
      "Monitor inventory changes and validate future demand.",
  };
}


// 05 - License Optimization Matrix

export function mapLicenseOptimizationMatrix(
  products: readonly ProductLicenseHistory[],
  windowEnd: string,
): LicenseOptimizationMatrixItem[] {

  const priorityOrder: Record<CapacityRiskLevel, number> = {
    high: 0,
    medium: 1,
    low: 2,
    unavailable: 3,
  };

  return products.map(product => {

    const latest = latestObservation(product);

    const assessment = assessCapacityRisk(
      product,
      windowEnd,
    );

    const currentSnapshot =
      latest?.snapshot_date === windowEnd
        ? latest
        : null;

    return {
      toolId: product.tool_id,

      toolName: product.tool_name,

      productCategory: product.product_category,

      currentAvailableSeats:
        currentSnapshot?.available_seats ?? null,

      currentOverallocatedSeats:
        currentSnapshot?.overallocated_seats ?? null,

      persistentSpareCapacity:
        product.minimum_available_seats,

      capacityChange:
        product.capacity_change,

      overallocationDays:
        product.overallocation_days,

      observedDays:
        product.observed_days,

      requestedDays:
        product.requested_days,

      coverageStatus:
        resolveCoverage(product),

      riskLevel:
        assessment.riskLevel,

      optimizationFocus:
        assessment.optimizationFocus,

      recommendedAction:
        assessment.recommendedAction,
    };

  }).sort(
    (a, b) =>
      priorityOrder[a.riskLevel] -
      priorityOrder[b.riskLevel] ||
      a.toolName.localeCompare(b.toolName),
  );
}


// 06 - Complete Historical Dashboard

export function mapSeatOptimizationHistory(
  report: SeatOptimizationHistoryReport | null,
  requestedDays: SeatHistoryDays = 30,
): SeatOptimizationHistoryViewModel {

  if (
    !report ||
    report.requested_days !== requestedDays
  ) {

    return {
      dataAvailable: false,

      requestedDays,

      windowStart: null,

      windowEnd: null,

      persistentCapacity: [],

      capacityMovement: [],

      optimizationMatrix: [],

      sourceLimitations: [
        "Validated historical inventory is unavailable.",
      ],
    };
  }

  const limitations = new Set<string>([
    ...report.source_limitations,

    "Minimum spare capacity reflects recorded snapshots only.",

    "Missing dates do not represent zero capacity.",

    "Historical spare capacity does not establish recoverable licenses.",

    "Capacity risk classifications are advisory and require business review.",
  ]);

  if (
    report.products.some(
      product => !product.coverage_complete,
    )
  ) {

    limitations.add(
      "Historical reporting coverage is incomplete for one or more products.",
    );
  }

  return {
    dataAvailable: report.data_available,

    requestedDays: report.requested_days,

    windowStart: report.window_start,

    windowEnd: report.window_end,

    persistentCapacity:
      mapPersistentSpareCapacity(report.products),

    capacityMovement:
      mapCapacityMovement(report.products),

    optimizationMatrix:
      mapLicenseOptimizationMatrix(
        report.products,
        report.window_end,
      ),

    sourceLimitations: [...limitations],
  };
}
