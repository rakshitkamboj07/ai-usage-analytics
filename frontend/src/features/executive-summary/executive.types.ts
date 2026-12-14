
/* =========================================
   AI Usage Pulse - Executive Summary

   SECTION 01 - Supported Products
   ========================================= */

export type ExecutiveProduct =
  | "paid_copilot"
  | "teams_premium";

/* =========================================
   SECTION 02 - Availability and Status
   ========================================= */

export type ExecutiveDataStatus =
  | "available"
  | "partial"
  | "unavailable";

export type ExecutiveInsightTone =
  | "info"
  | "success"
  | "warning"
  | "neutral";

export type ExecutivePriority =
  | "high"
  | "medium"
  | "low";

export type ExecutiveMetricUnit =
  | "count"
  | "percent"
  | "percentage_points"
  | "decimal"
  | "days"
  | "seats";

/* =========================================
   SECTION 03 - Reporting Context
   ========================================= */

export interface ExecutiveReportingContext {
  readonly product: ExecutiveProduct;

  readonly periodStart: string | null;
  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;
  readonly snapshotDate: string | null;

  readonly observationCount: number | null;
  readonly requestedDays: number | null;

  readonly status: ExecutiveDataStatus;

  readonly sourceLimitations: readonly string[];
}

/* =========================================
   SECTION 04 - Executive Metrics
   ========================================= */

export interface ExecutiveMetric {
  readonly id: string;
  readonly label: string;

  readonly product: ExecutiveProduct;

  readonly value: number | null;
  readonly unit: ExecutiveMetricUnit;

  readonly description: string;

  readonly unavailableReason: string | null;
}

/* =========================================
   SECTION 05 - Executive Briefing
   ========================================= */

export interface ExecutiveProductBriefing {
  readonly product: ExecutiveProduct;

  readonly title: string;
  readonly narrative: string;

  readonly tone: ExecutiveInsightTone;
  readonly status: ExecutiveDataStatus;
}

export interface ExecutiveBriefing {
  readonly headline: string;

  readonly copilot: ExecutiveProductBriefing;
  readonly teamsPremium: ExecutiveProductBriefing;

  readonly managementFocus: string;
}

/* =========================================
   SECTION 06 - AI Portfolio Overview
   ========================================= */

export interface ExecutivePortfolioItem {
  readonly product: ExecutiveProduct;

  readonly title: string;
  readonly description: string;

  readonly metrics: readonly ExecutiveMetric[];

  readonly status: ExecutiveDataStatus;
}

/* =========================================
   SECTION 07 - Enterprise Intelligence IDs
   ========================================= */

export type ExecutiveInsightId =
  | "adoption-opportunity"
  | "engagement-depth"
  | "application-preference"
  | "usage-behaviour"
  | "capacity-imbalance"
  | "persistent-allocation-risk"
  | "department-concentration"
  | "capacity-assignment-movement";

/* =========================================
   SECTION 08 - Supporting Evidence
   ========================================= */

export interface ExecutiveEvidence {
  readonly id: string;
  readonly label: string;

  readonly value: number | string | null;

  readonly unit: ExecutiveMetricUnit | null;

  readonly description: string | null;
}

/* =========================================
   SECTION 09 - Intelligence Detail Panels
   ========================================= */

export interface ExecutiveDetailColumn {
  readonly id: string;
  readonly label: string;

  readonly alignment: "left" | "right";
}

export interface ExecutiveDetailRow {
  readonly id: string;

  readonly values: Readonly<
    Record<string, string | number | null>
  >;
}

export interface ExecutiveDetailTable {
  readonly title: string;

  readonly columns:
    readonly ExecutiveDetailColumn[];

  readonly rows:
    readonly ExecutiveDetailRow[];

  readonly unavailableReason: string | null;
}

export interface ExecutiveInsightDetail {
  readonly summary: string;

  readonly metrics: readonly ExecutiveMetric[];

  readonly evidence: readonly ExecutiveEvidence[];

  readonly tables: readonly ExecutiveDetailTable[];

  readonly businessInterpretation: string;

  readonly recommendedActions: readonly string[];

  readonly methodology: readonly string[];

  readonly limitations: readonly string[];
}

/* =========================================
   SECTION 10 - Enterprise Intelligence
   ========================================= */

export interface ExecutiveInsight {
  readonly id: ExecutiveInsightId;

  readonly product: ExecutiveProduct;

  readonly title: string;
  readonly headline: string;
  readonly description: string;

  readonly tone: ExecutiveInsightTone;
  readonly status: ExecutiveDataStatus;

  readonly unavailableReason: string | null;

  readonly detail: ExecutiveInsightDetail;
}

/* =========================================
   SECTION 11 - Performance Movement
   ========================================= */

export type ExecutiveMovementDirection =
  | "increased"
  | "decreased"
  | "stable"
  | "unavailable";

export interface ExecutivePerformanceMovement {
  readonly id: string;

  readonly product: ExecutiveProduct;

  readonly label: string;

  readonly previousValue: number | null;
  readonly currentValue: number | null;

  readonly change: number | null;

  readonly unit: ExecutiveMetricUnit;
  readonly changeUnit: ExecutiveMetricUnit;

  readonly direction: ExecutiveMovementDirection;

  readonly previousDate: string | null;
  readonly currentDate: string | null;

  readonly interpretation: string;

  readonly unavailableReason: string | null;
}

/* =========================================
   SECTION 12 - Adoption Opportunities
   ========================================= */

export interface ExecutiveOpportunity {
  readonly id: string;

  readonly product: ExecutiveProduct;

  readonly title: string;
  readonly description: string;

  readonly evidence: readonly ExecutiveEvidence[];

  readonly recommendedAction: string;

  readonly status: ExecutiveDataStatus;

  readonly relatedInsightId: ExecutiveInsightId;
}

/* =========================================
   SECTION 13 - Management Attention
   ========================================= */

export interface ExecutiveAttentionItem {
  readonly id: string;

  readonly product: ExecutiveProduct;

  readonly title: string;
  readonly description: string;

  readonly priority: ExecutivePriority;
  readonly tone: ExecutiveInsightTone;

  readonly evidence: readonly ExecutiveEvidence[];

  readonly relatedInsightId:
    ExecutiveInsightId | null;
}

/* =========================================
   SECTION 14 - Strategic Action Plan
   ========================================= */

export type ExecutiveActionArea =
  | "adoption"
  | "engagement"
  | "application_enablement"
  | "license_management"
  | "procurement"
  | "data_quality";

export interface ExecutiveActionItem {
  readonly id: string;

  readonly product: ExecutiveProduct;

  readonly priority: ExecutivePriority;

  readonly action: string;
  readonly rationale: string;

  readonly focusArea: ExecutiveActionArea;

  readonly evidence: readonly ExecutiveEvidence[];

  readonly relatedInsightId:
    ExecutiveInsightId | null;
}

/* =========================================
   SECTION 15 - Reporting Confidence
   ========================================= */

export interface ExecutiveReportingConfidence {
  readonly status: ExecutiveDataStatus;

  readonly copilot: ExecutiveReportingContext;

  readonly teamsPremium: ExecutiveReportingContext;

  readonly methodology: readonly string[];

  readonly privacyNotes: readonly string[];

  readonly limitations: readonly string[];
}

/* =========================================
   SECTION 16 - Executive Summary View Model
   ========================================= */

export interface ExecutiveSummaryViewModel {
  readonly briefing: ExecutiveBriefing;

  readonly performanceMetrics:
    readonly ExecutiveMetric[];

  readonly portfolio:
    readonly ExecutivePortfolioItem[];

  readonly insights:
    readonly ExecutiveInsight[];

  readonly performanceMovement:
    readonly ExecutivePerformanceMovement[];

  readonly opportunities:
    readonly ExecutiveOpportunity[];

  readonly managementAttention:
    readonly ExecutiveAttentionItem[];

  readonly strategicActions:
    readonly ExecutiveActionItem[];

  readonly reportingConfidence:
    ExecutiveReportingConfidence;
}

/* =========================================
   Architecture and Data Integrity Notes

   - Separate Copilot and Teams Premium scope.
   - Eight supported intelligence categories.
   - Independent reporting periods.
   - Explicit data availability states.
   - Null values remain unavailable.
   - No fabricated business metrics.
   - No arbitrary enterprise health scores.
   - No unsupported financial savings.
   - No employee-level activity information.
   - Department evidence requires authorized
     and privacy-approved backend release.
   - Historical comparisons require
     compatible reporting observations.
   - Allocation does not represent usage.
   - Assignment movement does not establish
     actual employee demand.
   - Recommendations require supporting
     evidence.
   - Backend authorization remains
     authoritative.

   ========================================= */
