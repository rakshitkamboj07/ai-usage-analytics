import type { DataSourcesReport } from "../pages/data-sources/dataSources.types";

import type {
  SeatOptimizationHistoryReport,
} from "../pages/seat-optimization/seatOptimizationHistory.types";

/* =========================================
   AI Usage Pulse - Analytics API Contracts

   These interfaces represent the JSON
   response contracts exposed by FastAPI.

   Backend schema sources:
   - app/schemas/dashboard.py
   - app/schemas/usage.py
   - app/schemas/cost.py
   - app/schemas/recommendation.py

   Preserve backend field names.
   Never replace unavailable values with zero.
   ========================================= */

/* =========================================
   Shared Analytics Types
   ========================================= */

export type IsoDate = string;

export type DecimalString = string;

export type NullableNumber = number | null;

export type NullableDate = IsoDate | null;

export type NullableDecimal = DecimalString | null;

export type BillingPeriod = "monthly" | "annual";

export type SupportedReportingPeriod = "D90";

export type ApplicationActiveUsers = Readonly<
  Record<string, NullableNumber>
>;

/**
 * Microsoft Graph organization-level D90 summary.
 * Missing or privacy-suppressed counts remain null.
 */
export type SummaryApplicationKey =
  | "copilot_chat"
  | "copilot_chat_work"
  | "edge_copilot";

export type SummaryApplicationActiveUsers = Readonly<
  Partial<Record<SummaryApplicationKey, NullableNumber>>
>;

export interface SourceLimitations {
  readonly source_limitations: readonly string[];
}

/* =========================================
   SECTION 01 - Dashboard Overview
   ========================================= */

export interface LicenseUtilization {
  readonly tool_id: number;
  readonly tool_name: string;
  readonly product_category: string;

  readonly snapshot_date: IsoDate;

  readonly purchased_seats: number;
  readonly consumed_seats: number;

  readonly available_seats: number;
  readonly overallocated_seats: number;

  readonly utilization_percent: NullableNumber;
}

export interface DashboardOverview
  extends SourceLimitations {
  readonly period_start: NullableDate;
  readonly period_end: NullableDate;
  readonly period_code: string;

  readonly report_refresh_date: NullableDate;

  readonly headcount: NullableNumber;
  readonly reported_users: NullableNumber;
  readonly active_users: NullableNumber;

  readonly total_prompts: NullableNumber;
  readonly total_meetings: NullableNumber;

  readonly prompts_chat_work: NullableNumber;
  readonly prompts_chat_web: NullableNumber;

  readonly total_active_days: NullableNumber;

  readonly app_active_users: ApplicationActiveUsers;

  readonly observed_app_active_users: ApplicationActiveUsers;

  /**
   * Approved Microsoft Graph application summary counts.
   * Kept separate from observed application activity.
   */
  readonly summary_app_active_users?: SummaryApplicationActiveUsers;

  readonly license_utilization:
    readonly LicenseUtilization[];

  readonly data_available: boolean;
}

/* =========================================
   SECTION 02 - Dashboard Trends
   ========================================= */

export interface DailyPromptTrend {
  readonly usage_date: IsoDate;

  readonly tool_id: number;
  readonly tool_name: string;

  readonly prompts: number;
}

export interface CopilotPeriodSummary {
  readonly report_refresh_date: IsoDate;
  readonly period_code: string;

  readonly reported_users: NullableNumber;
  readonly prompts: NullableNumber;
  readonly active_users: NullableNumber;
  readonly total_active_days: NullableNumber;
}

/**
 * Organization-level historical observation.
 *
 * Null represents unavailable or
 * privacy-suppressed activity.
 *
 * Observations must not be summed into
 * monthly unique active-user counts.
 */
export interface CopilotHistoricalObservation {
  readonly report_date: IsoDate;

  readonly active_users: NullableNumber;

  readonly adoption_rate: NullableNumber;
}

/**
 * Historical Copilot reporting snapshot.
 *
 * Its reporting window is independent
 * of the existing D90 aggregate summary.
 */
export interface CopilotHistoricalTrend
  extends SourceLimitations {
  readonly period_code: SupportedReportingPeriod;

  readonly report_refresh_date: NullableDate;

  readonly period_start: NullableDate;
  readonly period_end: NullableDate;

  readonly data_available: boolean;

  readonly observations:
    readonly CopilotHistoricalObservation[];
}

export interface DashboardTrends
  extends SourceLimitations {
  readonly period_start: NullableDate;
  readonly period_end: NullableDate;

  readonly daily_prompts:
    readonly DailyPromptTrend[];

  readonly copilot_d90:
    CopilotPeriodSummary | null;

  readonly historical_copilot_trend:
    CopilotHistoricalTrend;
}

/* =========================================
   SECTION 03 - Department Usage Analytics

   Shared response structure for:

   - Protected department usage analytics.
   - Administrator-only department adoption.

   The endpoints have separate authorization
   and runtime privacy validation policies.

   Detailed department adoption contains
   reported and active Copilot user counts.

   Detailed adoption does not authorize
   department-level prompt counts,
   application activity or individual usage.
   ========================================= */

export interface DepartmentUsage {
  readonly department: string;

  readonly headcount: NullableNumber;
  readonly reported_users: NullableNumber;

  readonly daily_active_users: NullableNumber;
  readonly daily_prompts: NullableNumber;

  readonly copilot_active_users: NullableNumber;
  readonly copilot_prompts: NullableNumber;

  readonly total_prompts: NullableNumber;
  readonly total_active_days: NullableNumber;
}

export interface DepartmentBreakdown
  extends SourceLimitations {
  readonly period_start: NullableDate;
  readonly period_end: NullableDate;

  readonly report_refresh_date: NullableDate;

  readonly departments:
    readonly DepartmentUsage[];
}

/* =========================================
   SECTION 04 - Department License Analytics

   Shared response structure for:

   - Protected department license inventory.
   - Administrator-only detailed inventory.

   The endpoints have separate authorization
   and runtime privacy validation policies.

   Detailed inventory may contain department
   populations and assignment counts below 10
   when backend privacy approval is enabled.
   ========================================= */

export interface DepartmentLicenseUsage {
  readonly department_id: number;
  readonly department: string;

  readonly tool_id: number;
  readonly tool_name: string;
  readonly product_category: string;

  readonly snapshot_date: IsoDate;

  readonly directory_users: number;
  readonly assigned_seats: number;

  readonly assignment_percent: NullableNumber;
}

export interface DepartmentLicenseBreakdown
  extends SourceLimitations {
  readonly departments:
    readonly DepartmentLicenseUsage[];
}

/* =========================================
   SECTION 05 - Usage Analytics

   Only supported query parameters should
   be exposed through the API service.

   Custom date ranges and tool-level filters
   are not currently supported by the
   usage summary endpoint.
   ========================================= */

export interface UsageSummaryQuery {
  readonly department_id?: number;
}

export interface UsageSummary
  extends SourceLimitations {
  readonly start_date: NullableDate;
  readonly end_date: NullableDate;

  readonly period_code: string;
  readonly report_refresh_date: NullableDate;

  readonly tool_id: NullableNumber;
  readonly department_id: NullableNumber;

  readonly scope: string;

  readonly reported_users: NullableNumber;
  readonly active_users: NullableNumber;

  readonly request_count: NullableNumber;

  readonly prompts_chat_work: NullableNumber;
  readonly prompts_chat_web: NullableNumber;
  readonly total_active_days: NullableNumber;

  readonly input_tokens: NullableNumber;
  readonly output_tokens: NullableNumber;

  readonly cost: NullableDecimal;

  readonly app_active_users: ApplicationActiveUsers;

  readonly data_available: boolean;
}

/* =========================================
   SECTION 06 - License Cost Analytics

   Cost endpoints require Analytics.Admin.

   Financial values must remain decimal
   strings until explicitly formatted or
   processed using precision-safe logic.
   ========================================= */

export interface LicenseCostSummary
  extends SourceLimitations {
  readonly tool_id: number;
  readonly tool_name: string;
  readonly product_category: string;

  readonly snapshot_date: NullableDate;

  readonly currency: string | null;
  readonly billing_period: BillingPeriod | null;

  readonly unit_price: NullableDecimal;

  readonly billable_seats: NullableNumber;
  readonly enabled_seats: NullableNumber;
  readonly consumed_seats: NullableNumber;
  readonly available_seats: NullableNumber;
  readonly overallocated_seats: NullableNumber;

  readonly active_users: NullableNumber;
  readonly activity_period: string | null;

  readonly utilization_percent: NullableDecimal;

  readonly billing_period_cost: NullableDecimal;

  readonly monthly_equivalent_cost: NullableDecimal;

  readonly annual_projected_cost: NullableDecimal;

  readonly assigned_license_cost: NullableDecimal;

  readonly unassigned_license_cost: NullableDecimal;

  readonly cost_per_active_user: NullableDecimal;

  readonly potential_monthly_savings: NullableDecimal;

  readonly potential_annual_savings: NullableDecimal;

  readonly realized_savings: NullableDecimal;

  readonly pricing_effective_from: NullableDate;
  readonly pricing_effective_to: NullableDate;

  readonly renewal_date: NullableDate;

  readonly pricing_available: boolean;
}

/* =========================================
   SECTION 07 - Currency Cost Summary

   Never combine monetary values from
   different currencies without an
   approved conversion mechanism.
   ========================================= */

export interface CurrencyCostSummary {
  readonly currency: string;

  readonly monthly_equivalent_cost: NullableDecimal;

  readonly annual_projected_cost: NullableDecimal;

  readonly potential_monthly_savings: NullableDecimal;

  readonly potential_annual_savings: NullableDecimal;

  readonly priced_tools: number;
}

/* =========================================
   SECTION 08 - Cost Overview
   ========================================= */

export interface CostOverview
  extends SourceLimitations {
  readonly as_of_date: IsoDate;

  readonly total_tools: number;
  readonly priced_tools: number;
  readonly unpriced_tools: number;

  readonly data_available: boolean;
  readonly pricing_available: boolean;
  readonly pricing_complete: boolean;

  readonly currency_totals:
    readonly CurrencyCostSummary[];

  readonly licenses:
    readonly LicenseCostSummary[];
}

/* =========================================
   SECTION 09 - Department Cost Analytics
   ========================================= */

export interface DepartmentCostRecord {
  readonly department_id: number;
  readonly department: string;

  readonly tool_id: number;
  readonly tool_name: string;
  readonly product_category: string;

  readonly snapshot_date: IsoDate;

  readonly currency: string | null;
  readonly billing_period: BillingPeriod | null;

  readonly directory_users: number;
  readonly assigned_seats: number;

  readonly assignment_percent: NullableDecimal;

  readonly allocated_monthly_cost: NullableDecimal;

  readonly allocated_annual_cost: NullableDecimal;

  readonly pricing_available: boolean;
}

export interface DepartmentCostBreakdown
  extends SourceLimitations {
  readonly as_of_date: IsoDate;

  readonly departments:
    readonly DepartmentCostRecord[];

  readonly data_available: boolean;
}

/* =========================================
   SECTION 10 - Recommendation Analytics
   ========================================= */

export type RecommendationCategory =
  | "license_optimization"
  | "adoption"
  | "data_quality";

export type RecommendationPriority =
  | "high"
  | "medium"
  | "low";

export type RecommendationEvidenceValue =
  | number
  | string
  | null;

export type RecommendationEvidence = Readonly<
  Record<string, RecommendationEvidenceValue>
>;

export interface Recommendation {
  readonly code: string;
  readonly title: string;

  readonly category: RecommendationCategory;
  readonly priority: RecommendationPriority;

  readonly rationale: string;
  readonly recommended_action: string;

  readonly tool_id: NullableNumber;
  readonly tool_name: string | null;

  readonly affected_count: NullableNumber;

  readonly evidence: RecommendationEvidence;
}

export interface RecommendationReport
  extends SourceLimitations {
  readonly start_date: NullableDate;
  readonly end_date: NullableDate;

  readonly period_code: SupportedReportingPeriod;

  readonly report_refresh_date: NullableDate;
  readonly license_snapshot_date: NullableDate;

  readonly data_available: boolean;

  readonly recommendations:
    readonly Recommendation[];
}

/* =========================================
   SECTION 11 - Analytics Endpoint Contracts

   Maps supported analytics endpoints to
   their corresponding response types.

   Paths are relative to /api/v1.
   ========================================= */

export interface AnalyticsEndpointResponses {
  readonly "/dashboard/data-sources":
    DataSourcesReport;

  readonly "/dashboard/seat-optimization/history":
    SeatOptimizationHistoryReport;

  readonly "/dashboard/license-history":
    LicenseHistoryReport;

  readonly "/dashboard/overview":
    DashboardOverview;

  readonly "/dashboard/trends":
    DashboardTrends;

  // Standard protected department usage.
  // Analytics.Reader or Analytics.Admin.
  readonly "/dashboard/departments":
    DepartmentBreakdown;

  // Restricted department adoption detail.
  // Analytics.Admin and privacy approval required.
  readonly "/dashboard/department-adoption/detail":
    DepartmentBreakdown;

  // Standard protected inventory.
  // Analytics.Reader or Analytics.Admin.
  readonly "/dashboard/department-licenses":
    DepartmentLicenseBreakdown;

  // Detailed department inventory.
  // Analytics.Admin and privacy approval required.
  readonly "/dashboard/department-licenses/detail":
    DepartmentLicenseBreakdown;

  readonly "/usage/summary":
    UsageSummary;

  readonly "/cost/overview":
    CostOverview;

  readonly "/cost/departments":
    DepartmentCostBreakdown;

  readonly "/recommendations":
    RecommendationReport;
}

export type AnalyticsEndpoint =
  keyof AnalyticsEndpointResponses;

export type AnalyticsEndpointResponse<
  TEndpoint extends AnalyticsEndpoint,
> = AnalyticsEndpointResponses[TEndpoint];

/* =========================================
   Privacy and Availability Notes

   - Null does not mean zero.
   - Empty arrays do not prove zero activity.
   - License allocation does not prove usage.
   - Directory users do not prove headcount.
   - Enabled seats do not prove billed seats.
   - D90 aggregates are not daily trends.
   - Historical observations have their own
     reporting window.
   - Historical active-user counts must not
     be summed into monthly unique users.
   - Application user counts may overlap.
   - Cost totals must remain currency-specific.
   - Detailed department license inventory
     requires administrator authorization.
   - Detailed department adoption requires
     administrator authorization and
     separate backend privacy approval.
   - Department adoption is calculated using
     active Copilot users divided by
     reported Copilot users.
   - Department adoption is not workforce
     adoption or license utilization.
   - Protected and detailed endpoints must
     use separate runtime validation policies.
   - Restricted department analytics must
     not be shared across authenticated
     user sessions.
   - Small department counts may carry
     indirect identification risks.
   - Department adoption detail does not
     authorize prompt or application metrics.

   Employee-level leaderboard contracts
   are intentionally excluded pending
   information security clarification.

   Backend authorization and privacy
   approval remain authoritative.
   ========================================= */


/* =========================================
   Historical License Inventory

   Organization-level Teams Premium snapshots.
   License allocation is not employee activity.
   ========================================= */

export interface LicenseHistoryObservation {
  readonly snapshot_date: IsoDate;

  readonly enabled_seats: number;

  readonly assigned_seats: number;

  readonly available_seats: number;

  readonly overallocated_seats: number;

  readonly allocation_percent: NullableNumber;

  readonly product_count: number;
}

export interface LicenseHistoryReport
  extends SourceLimitations {

  readonly product_category: "teams_premium";

  readonly requested_days: number;

  readonly period_start: NullableDate;

  readonly period_end: NullableDate;

  readonly latest_snapshot_date: NullableDate;

  readonly data_available: boolean;

  readonly observations:
    readonly LicenseHistoryObservation[];
}
