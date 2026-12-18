
import type {
  OptimizationAction,
  OptimizationPriority,
} from "./seatOptimization.types";

import type {
  LicenseOptimizationMatrixItem,
} from "./seatOptimizationHistory.types";


export function mapHistoricalOptimizationActions(
  products: readonly LicenseOptimizationMatrixItem[],
): OptimizationAction[] {

  const actions: OptimizationAction[] = [];

  for (const product of products) {

    if (product.observedDays < 2) {
      continue;
    }

    const name = product.toolName.replace(/_/g, " ");

    // 01 - Recurring capacity exceptions

    if (product.overallocationDays >= 2) {

      const priority: OptimizationPriority =
        (product.currentOverallocatedSeats ?? 0) > 0
          ? "high"
          : "medium";

      actions.push({
        id: `historical-exception-${product.toolId}`,

        toolId: product.toolId,

        title: "Review recurring capacity exceptions",

        description: name,

        evidence:
          `Overallocation recorded on ` +
          `${product.overallocationDays} of ` +
          `${product.observedDays} observed days.`,

        recommendedAction:
          "Investigate recurring allocation exceptions " +
          "and reconcile product-specific entitlements.",

        category: "capacity",

        priority,

        requiresManualReview: true,
      });
    }

    // 02 - Observed persistent spare capacity

    if (
      product.persistentSpareCapacity !== null &&
      product.persistentSpareCapacity > 0
    ) {

      actions.push({
        id: `persistent-capacity-${product.toolId}`,

        toolId: product.toolId,

        title: "Review consistently available capacity",

        description: name,

        evidence:
          `At least ${product.persistentSpareCapacity} ` +
          `spare seat(s) across ${product.observedDays} ` +
          `recorded snapshots within the requested ` +
          `${product.requestedDays}-day window.`,

        recommendedAction:
          "Validate current capacity, upcoming demand " +
          "and subscription terms before considering " +
          "procurement or capacity adjustments.",

        category: "procurement",

        priority: "medium",

        requiresManualReview: true,
      });
    }

    // 03 - Declining spare capacity

    if (
      product.capacityChange !== null &&
      product.capacityChange < 0
    ) {

      actions.push({
        id: `declining-capacity-${product.toolId}`,

        toolId: product.toolId,

        title: "Monitor declining spare capacity",

        description: name,

        evidence:
          `Spare capacity decreased by ` +
          `${Math.abs(product.capacityChange)} seat(s) ` +
          `between the first and latest recorded snapshots.`,

        recommendedAction:
          "Review upcoming business requirements and " +
          "verify current capacity before approving " +
          "additional license assignments.",

        category: "procurement",

        priority: "medium",

        requiresManualReview: true,
      });
    }
  }

  return actions;
}


// 04 - Combine current and historical recommendations

export function mergeOptimizationActions(
  currentActions: readonly OptimizationAction[],
  historicalActions: readonly OptimizationAction[],
): OptimizationAction[] {

  const actions = new Map<string, OptimizationAction>();

  for (const action of [
    ...currentActions,
    ...historicalActions,
  ]) {

    actions.set(action.id, action);
  }

  const priorityOrder: Record<
    OptimizationPriority,
    number
  > = {
    high: 0,
    medium: 1,
    low: 2,
  };

  return [...actions.values()].sort(
    (a, b) =>
      priorityOrder[a.priority] -
      priorityOrder[b.priority] ||
      a.description.localeCompare(b.description) ||
      a.title.localeCompare(b.title),
  );
}
