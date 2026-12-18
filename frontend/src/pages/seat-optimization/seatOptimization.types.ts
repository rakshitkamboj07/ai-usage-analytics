
/* ============================================================
   SEAT OPTIMIZATION
   TypeScript Data Contracts
   ============================================================ */

export type OptimizationPriority =
  | "high"
  | "medium"
  | "low";

export type CapacityStatus =
  | "available"
  | "fully_allocated"
  | "overallocated";

export type ProcurementStatus =
  | "review_existing_capacity"
  | "review_future_demand"
  | "resolve_capacity_exception";

export type OptimizationDataStatus =
  | "available"
  | "unavailable"
  | "unauthorized"
  | "loading"
  | "error";

export type ScenarioMode =
  | "reduce"
  | "increase";


/* ============================================================
   SECTION 01 - Page Access
   ============================================================ */

export interface SeatOptimizationProps {
  readonly enabled: boolean;

  readonly cacheScope: string;

  readonly canViewCosts?: boolean;
}


/* ============================================================
   SECTION 02 - Product Capacity
   ============================================================ */

export interface ProductCapacityAssessment {
  readonly toolId: number;

  readonly toolName: string;

  readonly productCategory: string;

  readonly snapshotDate: string;

  readonly purchasedSeats: number;

  readonly assignedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly allocationPercent: number | null;

  readonly capacityStatus: CapacityStatus;

  readonly procurementStatus: ProcurementStatus;

  readonly procurementAssessment: string;
}


/* ============================================================
   SECTION 03 - Capacity Summary
   ============================================================ */

export interface CapacityOptimizationSummary {
  readonly snapshotDate: string | null;

  readonly productCount: number;

  readonly productsWithAvailableCapacity: number;

  readonly productsWithCapacityExceptions: number;

  readonly fullyAllocatedProducts: number;

  readonly totalAvailableSeats: number | null;

  readonly totalOverallocatedSeats: number | null;

  readonly products:
    readonly ProductCapacityAssessment[];
}


/* ============================================================
   SECTION 04 - Redistribution Assessment
   ============================================================ */

export interface RedistributionOpportunity {
  readonly id: string;

  readonly toolId: number;

  readonly toolName: string;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly assessment: string;

  readonly requiresEligibilityReview: boolean;

  readonly confirmedTransferableSeats: number | null;

  readonly priority: OptimizationPriority;
}


/* ============================================================
   SECTION 05 - Procurement Intelligence
   ============================================================ */

export interface ProcurementAssessment {
  readonly toolId: number;

  readonly toolName: string;

  readonly status: ProcurementStatus;

  readonly availableSeats: number;

  readonly capacityShortfall: number;

  readonly recommendedAction: string;

  readonly requiresDemandValidation: boolean;
}


/* ============================================================
   SECTION 06 - Financial Optimization
   ============================================================ */

export interface ProductCostAssessment {
  readonly toolId: number;

  readonly toolName: string;

  readonly currency: string | null;

  readonly monthlyUnitCost: number | null;

  readonly annualUnitCost: number | null;

  readonly availableCapacityMonthlyCost:
    number | null;

  readonly availableCapacityAnnualCost:
    number | null;

  readonly pricingAvailable: boolean;

  readonly pricingVerified: boolean;
}

export interface CostOptimizationAssessment {
  readonly status: OptimizationDataStatus;

  readonly pricingAvailable: boolean;

  readonly pricingComplete: boolean;

  readonly products:
    readonly ProductCostAssessment[];

  readonly sourceLimitations:
    readonly string[];
}


/* ============================================================
   SECTION 07 - Optimization Scenario Planner
   ============================================================ */

export interface OptimizationScenarioInput {
  readonly toolId: number;

  readonly mode: ScenarioMode;

  readonly seatAdjustment: number;

  readonly assumedMonthlyUnitCost:
    number | null;

  readonly currency: string | null;
}

export interface OptimizationScenarioResult {
  readonly valid: boolean;

  readonly validationMessage: string | null;

  readonly toolId: number;

  readonly currentPurchasedSeats: number;

  readonly currentAssignedSeats: number;

  readonly projectedPurchasedSeats: number | null;

  readonly projectedAssignedSeats: number;

  readonly projectedAvailableSeats: number | null;

  readonly projectedOverallocatedSeats: number | null;

  readonly currentAllocationPercent: number | null;

  readonly projectedAllocationPercent: number | null;

  readonly modeledMonthlyCostChange: number | null;

  readonly modeledAnnualCostChange: number | null;

  readonly currency: string | null;

  readonly isHypothetical: true;
}


/* ============================================================
   SECTION 08 - Recommended Actions
   ============================================================ */

export type OptimizationActionCategory =
  | "capacity"
  | "redistribution"
  | "procurement"
  | "pricing"
  | "financial";

export interface OptimizationAction {
  readonly id: string;

  readonly toolId: number | null;

  readonly title: string;

  readonly description: string;

  readonly evidence: string;

  readonly recommendedAction: string;

  readonly category: OptimizationActionCategory;

  readonly priority: OptimizationPriority;

  readonly requiresManualReview: boolean;
}


/* ============================================================
   SECTION 09 - Data Sources and Limitations
   ============================================================ */

export interface OptimizationMethodology {
  readonly title: string;

  readonly description: string;
}


/* ============================================================
   SECTION 10 - Complete Dashboard View Model
   ============================================================ */

export interface SeatOptimizationViewModel {
  readonly dataAvailable: boolean;

  readonly snapshotDate: string | null;

  readonly capacity:
    CapacityOptimizationSummary;

  readonly redistribution:
    readonly RedistributionOpportunity[];

  readonly procurement:
    readonly ProcurementAssessment[];

  readonly costs:
    CostOptimizationAssessment;

  readonly actions:
    readonly OptimizationAction[];

  readonly methodology:
    readonly OptimizationMethodology[];

  readonly sourceLimitations:
    readonly string[];
}


/* ============================================================
   DATA INTEGRITY RULES

   - No fabricated analytics.
   - No employee-level information.
   - No repeated active/inactive user KPIs.
   - No automatic license reassignment.
   - No assumed cross-product compatibility.
   - No unverified financial savings.
   - Missing financial values remain null.
   - Product-specific capacity is preserved.
   - Scenario calculations are hypothetical.
   - Backend authorization remains authoritative.

   ============================================================ */
