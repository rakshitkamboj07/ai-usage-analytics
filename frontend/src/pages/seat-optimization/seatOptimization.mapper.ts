
import type {
  DashboardOverview,
  LicenseUtilization,
} from "../../types/analytics";

import type {
  CapacityOptimizationSummary,
  CapacityStatus,
  ProcurementStatus,
  ProductCapacityAssessment,
  RedistributionOpportunity,
  ProcurementAssessment,
  CostOptimizationAssessment,
  OptimizationScenarioInput,
  OptimizationScenarioResult,
  OptimizationAction,
  OptimizationMethodology,
  SeatOptimizationViewModel,
} from "./seatOptimization.types";


// 01 - Validation

function isCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const timestamp = Date.parse(value);

  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === value
  );
}

function safeSum(values: readonly number[]): number | null {
  let total = 0;

  for (const value of values) {
    if (!isCount(value)) return null;

    total += value;

    if (!Number.isSafeInteger(total)) return null;
  }

  return total;
}

function allocation(
  assigned: number,
  purchased: number,
): number | null {
  if (purchased <= 0) return null;

  return Math.round((assigned / purchased) * 10000) / 100;
}


// 02 - Product Capacity

export function mapProductCapacity(
  row: LicenseUtilization,
): ProductCapacityAssessment | null {

  if (
    !isCount(row.tool_id) ||
    row.tool_id === 0 ||
    !row.tool_name.trim() ||
    !row.product_category.trim() ||
    !isDate(row.snapshot_date) ||
    !isCount(row.purchased_seats) ||
    !isCount(row.consumed_seats) ||
    !isCount(row.available_seats) ||
    !isCount(row.overallocated_seats)
  ) {
    return null;
  }

  const purchased = row.purchased_seats;
  const assigned = row.consumed_seats;

  const available = Math.max(purchased - assigned, 0);
  const overallocated = Math.max(assigned - purchased, 0);

  if (
    available !== row.available_seats ||
    overallocated !== row.overallocated_seats
  ) {
    return null;
  }

  const capacityStatus: CapacityStatus =
    overallocated > 0
      ? "overallocated"
      : available > 0
        ? "available"
        : "fully_allocated";

  const procurementStatus: ProcurementStatus =
    overallocated > 0
      ? "resolve_capacity_exception"
      : available > 0
        ? "review_existing_capacity"
        : "review_future_demand";

  const procurementAssessment =
    overallocated > 0
      ? "Review assignments and product entitlements."
      : available > 0
        ? "Review existing capacity before additional procurement."
        : "Validate upcoming demand before purchasing additional seats.";

  return {
    toolId: row.tool_id,
    toolName: row.tool_name,
    productCategory: row.product_category,
    snapshotDate: row.snapshot_date,
    purchasedSeats: purchased,
    assignedSeats: assigned,
    availableSeats: available,
    overallocatedSeats: overallocated,
    allocationPercent: allocation(assigned, purchased),
    capacityStatus,
    procurementStatus,
    procurementAssessment,
  };
}


// 03 - Capacity Summary

function emptyCapacity(): CapacityOptimizationSummary {
  return {
    snapshotDate: null,
    productCount: 0,
    productsWithAvailableCapacity: 0,
    productsWithCapacityExceptions: 0,
    fullyAllocatedProducts: 0,
    totalAvailableSeats: null,
    totalOverallocatedSeats: null,
    products: [],
  };
}

export function mapCapacityOptimization(
  overview: DashboardOverview | null,
): CapacityOptimizationSummary {

  if (!overview?.license_utilization.length) {
    return emptyCapacity();
  }

  const products: ProductCapacityAssessment[] = [];
  const ids = new Set<number>();
  const dates = new Set<string>();

  for (const row of overview.license_utilization) {
    const product = mapProductCapacity(row);

    if (!product || ids.has(product.toolId)) {
      return emptyCapacity();
    }

    ids.add(product.toolId);
    dates.add(product.snapshotDate);
    products.push(product);
  }

  if (dates.size !== 1) {
    return emptyCapacity();
  }

  products.sort(
    (a, b) =>
      b.overallocatedSeats - a.overallocatedSeats ||
      a.toolName.localeCompare(b.toolName),
  );

  return {
    snapshotDate: products[0]?.snapshotDate ?? null,

    productCount: products.length,

    productsWithAvailableCapacity:
      products.filter(p => p.availableSeats > 0).length,

    productsWithCapacityExceptions:
      products.filter(p => p.overallocatedSeats > 0).length,

    fullyAllocatedProducts:
      products.filter(
        p => p.capacityStatus === "fully_allocated",
      ).length,

    totalAvailableSeats:
      safeSum(products.map(p => p.availableSeats)),

    totalOverallocatedSeats:
      safeSum(products.map(p => p.overallocatedSeats)),

    products,
  };
}


// 04 - Redistribution

export function mapRedistributionOpportunities(
  products: readonly ProductCapacityAssessment[],
): RedistributionOpportunity[] {

  return products
    .filter(
      p => p.availableSeats > 0 || p.overallocatedSeats > 0,
    )
    .map(p => ({
      id: `redistribution-${p.toolId}`,
      toolId: p.toolId,
      toolName: p.toolName,
      availableSeats: p.availableSeats,
      overallocatedSeats: p.overallocatedSeats,

      assessment: p.overallocatedSeats > 0
        ? "Review existing assignments and entitlement eligibility."
        : "Available capacity may support eligible business demand.",

      requiresEligibilityReview: true,
      confirmedTransferableSeats: null,

      priority: p.overallocatedSeats > 0
        ? "high"
        : "medium",
    }));
}


// 05 - Procurement

export function mapProcurementAssessments(
  products: readonly ProductCapacityAssessment[],
): ProcurementAssessment[] {

  return products.map(p => ({
    toolId: p.toolId,
    toolName: p.toolName,
    status: p.procurementStatus,
    availableSeats: p.availableSeats,
    capacityShortfall: p.overallocatedSeats,
    recommendedAction: p.procurementAssessment,
    requiresDemandValidation: true,
  }));
}


// 06 - Financial Availability

export function mapCostOptimization(
  products: readonly ProductCapacityAssessment[],
  canViewCosts = false,
): CostOptimizationAssessment {

  if (!canViewCosts) {
    return {
      status: "unauthorized",
      pricingAvailable: false,
      pricingComplete: false,
      products: [],
      sourceLimitations: [
        "Verified financial analytics require authorized access.",
      ],
    };
  }

  return {
    status: "unavailable",
    pricingAvailable: false,
    pricingComplete: false,

    products: products.map(p => ({
      toolId: p.toolId,
      toolName: p.toolName,
      currency: null,
      monthlyUnitCost: null,
      annualUnitCost: null,
      availableCapacityMonthlyCost: null,
      availableCapacityAnnualCost: null,
      pricingAvailable: false,
      pricingVerified: false,
    })),

    sourceLimitations: [
      "Verified license pricing has not been connected.",
      "Available capacity does not establish actual savings.",
    ],
  };
}


// 07 - Scenario Planner

export function calculateOptimizationScenario(
  product: ProductCapacityAssessment,
  input: OptimizationScenarioInput,
): OptimizationScenarioResult {

  const base = {
    toolId: product.toolId,
    currentPurchasedSeats: product.purchasedSeats,
    currentAssignedSeats: product.assignedSeats,
    projectedAssignedSeats: product.assignedSeats,
    currentAllocationPercent: product.allocationPercent,
    currency: input.currency,
    isHypothetical: true as const,
  };

  function invalid(
    message: string,
  ): OptimizationScenarioResult {
    return {
      ...base,
      valid: false,
      validationMessage: message,
      projectedPurchasedSeats: null,
      projectedAvailableSeats: null,
      projectedOverallocatedSeats: null,
      projectedAllocationPercent: null,
      modeledMonthlyCostChange: null,
      modeledAnnualCostChange: null,
    };
  }

  if (input.toolId !== product.toolId) {
    return invalid("Invalid license product.");
  }

  if (
    input.mode !== "reduce" &&
    input.mode !== "increase"
  ) {
    return invalid("Invalid scenario mode.");
  }

  if (!isCount(input.seatAdjustment)) {
    return invalid("Enter a valid seat adjustment.");
  }

  if (
    input.mode === "reduce" &&
    input.seatAdjustment > product.availableSeats
  ) {
    return invalid(
      "Seat reduction cannot exceed available capacity.",
    );
  }

  const adjustment =
    input.mode === "reduce"
      ? -input.seatAdjustment
      : input.seatAdjustment;

  const projected =
    product.purchasedSeats + adjustment;

  if (!isCount(projected)) {
    return invalid("Invalid projected capacity.");
  }

  const price = input.assumedMonthlyUnitCost;

  if (
    price !== null &&
    (!Number.isFinite(price) || price < 0)
  ) {
    return invalid("Enter a valid assumed monthly price.");
  }

  const currencyValid =
    typeof input.currency === "string" &&
    /^[A-Z]{3}$/.test(input.currency);

  if (price !== null && !currencyValid) {
    return invalid("Select a valid scenario currency.");
  }

  const monthlyChange =
    price !== null
      ? adjustment * price
      : null;

  const annualChange =
    monthlyChange !== null
      ? monthlyChange * 12
      : null;

  if (
    (monthlyChange !== null &&
      !Number.isFinite(monthlyChange)) ||
    (annualChange !== null &&
      !Number.isFinite(annualChange))
  ) {
    return invalid("Scenario cost exceeds supported limits.");
  }

  return {
    ...base,
    valid: true,
    validationMessage: null,

    projectedPurchasedSeats: projected,

    projectedAvailableSeats:
      Math.max(projected - product.assignedSeats, 0),

    projectedOverallocatedSeats:
      Math.max(product.assignedSeats - projected, 0),

    projectedAllocationPercent:
      allocation(product.assignedSeats, projected),

    modeledMonthlyCostChange: monthlyChange,
    modeledAnnualCostChange: annualChange,
  };
}


// 08 - Recommended Actions

export function mapOptimizationActions(
  products: readonly ProductCapacityAssessment[],
): OptimizationAction[] {

  const actions: OptimizationAction[] = [];

  for (const product of products) {

    if (product.overallocatedSeats > 0) {
      actions.push({
        id: `capacity-${product.toolId}`,
        toolId: product.toolId,
        title: "Resolve capacity exception",
        description: product.toolName,

        evidence:
          `${product.overallocatedSeats} seat(s) above capacity.`,

        recommendedAction:
          "Review entitlement and current assignments.",

        category: "capacity",
        priority: "high",
        requiresManualReview: true,
      });
    }

    if (product.availableSeats > 0) {
      actions.push({
        id: `procurement-${product.toolId}`,
        toolId: product.toolId,
        title: "Review existing license capacity",
        description: product.toolName,

        evidence:
          `${product.availableSeats} unassigned seat(s).`,

        recommendedAction:
          "Assess upcoming demand before additional procurement.",

        category: "procurement",
        priority: "medium",
        requiresManualReview: true,
      });
    }

    if (product.capacityStatus === "fully_allocated") {
      actions.push({
        id: `demand-${product.toolId}`,
        toolId: product.toolId,
        title: "Review future capacity requirements",
        description: product.toolName,
        evidence: "No available purchased capacity.",

        recommendedAction:
          "Validate business demand before increasing capacity.",

        category: "procurement",
        priority: "low",
        requiresManualReview: true,
      });
    }
  }

  const order = {
    high: 0,
    medium: 1,
    low: 2,
  };

  return actions.sort(
    (a, b) => order[a.priority] - order[b.priority],
  );
}


// 09 - Methodology

const methodology: readonly OptimizationMethodology[] = [
  {
    title: "Data Source",
    description:
      "Validated Microsoft Graph license inventory.",
  },
  {
    title: "Capacity Assessment",
    description:
      "Purchased and assigned seats are compared per product.",
  },
  {
    title: "Redistribution",
    description:
      "Product compatibility and assignment eligibility require manual verification.",
  },
  {
    title: "Financial Scenarios",
    description:
      "Modeled cost changes are hypothetical and do not establish realized savings.",
  },
  {
    title: "Privacy and Security",
    description:
      "Aggregate analytics only. No employee-level information or automatic license modifications.",
  },
];


// 10 - Dashboard View Model

export function mapSeatOptimization(
  overview: DashboardOverview | null,
  canViewCosts = false,
): SeatOptimizationViewModel {

  const capacity = mapCapacityOptimization(overview);

  const products = capacity.products;

  const costs = mapCostOptimization(
    products,
    canViewCosts,
  );

  const sourceLimitations = new Set<string>([
    ...(overview?.source_limitations ?? []),
    ...costs.sourceLimitations,

    "Available seats are not confirmed recoverable expenditure.",

    "Different license products are not automatically interchangeable.",

    "Optimization actions require manual review.",
  ]);

  if (products.length === 0) {
    sourceLimitations.add(
      "A consistent license inventory snapshot is unavailable.",
    );
  }

  return {
    dataAvailable: products.length > 0,

    snapshotDate: capacity.snapshotDate,

    capacity,

    redistribution:
      mapRedistributionOpportunities(products),

    procurement:
      mapProcurementAssessments(products),

    costs,

    actions:
      mapOptimizationActions(products),

    methodology,

    sourceLimitations: [...sourceLimitations],
  };
}
