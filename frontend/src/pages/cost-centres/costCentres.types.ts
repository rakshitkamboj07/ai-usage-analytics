/* =========================================
   AI Usage Pulse
   Cost Centres Dashboard
   TypeScript Definitions
   ========================================= */

export type NullableNumber = number | null;

export type NullableString = string | null;

export type NullableBoolean = boolean | null;

export type ReportingPeriod = "D7" | "D28" | "D90";

export type ProductCategory =
  | "paid_copilot"
  | "teams_premium";

/* =========================================
   01. Backend API Response Types
   ========================================= */

export interface ProductAssignment {
  readonly tool_id: number;

  readonly tool_name: string;

  readonly product_category: string;

  readonly assigned_seats: NullableNumber;
}

export interface DepartmentSummary {
  readonly department_id: number;

  readonly department: string;

  readonly cost_center: NullableString;

  readonly directory_users: NullableNumber;

  readonly active_copilot_users: NullableNumber;

  readonly products: readonly ProductAssignment[];
}

export interface CostCentresOverview {
  readonly snapshot_date: NullableString;

  readonly period_code: ReportingPeriod;

  readonly report_refresh_date: NullableString;

  readonly departments: readonly DepartmentSummary[];

  readonly source_limitations: readonly string[];
}

export interface EmployeeUsage {

  readonly employee_id?: NullableString | undefined;
  readonly display_name: NullableString;

  readonly copilot_paid: NullableBoolean;

  readonly teams_premium: NullableBoolean;

  readonly active_days: NullableNumber;

  readonly prompts_all_apps: NullableNumber;

  readonly last_activity_date: NullableString;
}

export interface DepartmentEmployees {
  readonly department_id: number;

  readonly period_code: ReportingPeriod;

  readonly report_refresh_date: NullableString;

  readonly employees: readonly EmployeeUsage[];

  readonly source_limitations: readonly string[];
}

/* =========================================
   02. Dashboard View Modes
   ========================================= */

export type DepartmentViewMode =
  | "grid"
  | "table";

export type DepartmentFilter =
  | "all"
  | "copilot_paid"
  | "teams_premium"
  | "both"
  | "any_premium"
  | "no_premium";

export type DepartmentSort =
  | "name_asc"
  | "name_desc"
  | "copilot_desc"
  | "teams_desc"
  | "assignments_desc";

/* =========================================
   03. Employee Activity Classification
   ========================================= */

export type UsageFrequency =
  | "very_high"
  | "high"
  | "moderate"
  | "low"
  | "inactive"
  | "unavailable";

export type EmployeeActivityStatus =
  | "active"
  | "inactive"
  | "unavailable";

export type LicenseStatus =
  | "assigned"
  | "not_assigned"
  | "unavailable";

export type EmployeeLicenseFilter =
  | "all"
  | "copilot_paid"
  | "teams_premium"
  | "both"
  | "any_premium"
  | "no_premium"
  | "unavailable";

export type EmployeeActivityFilter =
  | "all"
  | "active"
  | "inactive"
  | "unavailable";

export type EmployeeSort =
  | "name_asc"
  | "name_desc"
  | "active_days_desc"
  | "prompts_desc"
  | "last_activity_desc";

/* =========================================
   04. Cost Centre KPI Cards
   ========================================= */

export interface CostCentreKpis {
  readonly totalDepartments: number;

  readonly copilotDepartments: number;

  readonly teamsPremiumDepartments: number;

  readonly bothProductDepartments: number;

  readonly anyPremiumDepartments: number;

  readonly noPremiumDepartments: number;

  readonly copilotAssignments: NullableNumber;

  readonly teamsPremiumAssignments: NullableNumber;

  readonly totalAssignments: NullableNumber;

  readonly snapshotDate: NullableString;

  readonly reportingPeriod: ReportingPeriod;
}

/* =========================================
   05. Department Dashboard View Model
   ========================================= */

export interface DepartmentViewModel {
  readonly id: number;

  readonly name: string;

  readonly costCentre: NullableString;

  readonly employeeCount: NullableNumber;

  readonly copilotAssigned: NullableNumber;

  readonly teamsPremiumAssigned: NullableNumber;

  readonly totalAssignments: NullableNumber;

  readonly activeCopilotUsers: NullableNumber;

  readonly hasCopilot: NullableBoolean;

  readonly hasTeamsPremium: NullableBoolean;

  readonly hasBothProducts: NullableBoolean;

  readonly hasAnyPremium: NullableBoolean;

  readonly products: readonly ProductAssignment[];
}

/* =========================================
   06. Employee Dashboard View Model
   ========================================= */

export interface EmployeeViewModel {

  readonly employeeId?: NullableString;
  readonly displayName: NullableString;

  readonly initials: string;

  readonly copilotPaid: LicenseStatus;

  readonly teamsPremium: LicenseStatus;

  readonly hasAnyPremium: NullableBoolean;

  readonly hasBothProducts: NullableBoolean;

  readonly activeDays: NullableNumber;

  readonly totalPrompts: NullableNumber;

  readonly lastActivityDate: NullableString;

  readonly activityStatus: EmployeeActivityStatus;

  readonly usageFrequency: UsageFrequency;

  readonly activityPercentage: NullableNumber;

  readonly averagePromptsPerActiveDay: NullableNumber;

  readonly reportingPeriod: ReportingPeriod;

  readonly activityAvailable: boolean;
}

/* =========================================
   07. Department Employee Summary
   ========================================= */

export interface EmployeeSummary {
  readonly totalEmployees: number;

  readonly copilotPaidEmployees: number;

  readonly teamsPremiumEmployees: number;

  readonly employeesWithBothProducts: number;

  readonly employeesWithAnyPremium: number;

  readonly employeesWithoutPremium: number;

  readonly employeesWithUnknownLicenses: number;

  readonly activeEmployees: number;

  readonly inactiveEmployees: number;

  readonly unavailableEmployees: number;

  readonly activityCoveragePercentage: NullableNumber;

  readonly activityRateAmongReported: NullableNumber;

  readonly reportedPrompts: NullableNumber;

  readonly averageActiveDays: NullableNumber;

  readonly reportRefreshDate: NullableString;
}

/* =========================================
   08. Department Explorer Filters
   ========================================= */

export interface DepartmentFilters {
  readonly search: string;

  readonly productFilter: DepartmentFilter;

  readonly sortBy: DepartmentSort;

  readonly viewMode: DepartmentViewMode;
}

/* =========================================
   09. Employee Directory Filters
   ========================================= */

export interface EmployeeFilters {
  readonly search: string;

  readonly licenseFilter: EmployeeLicenseFilter;

  readonly activityFilter: EmployeeActivityFilter;

  readonly frequencyFilter: UsageFrequency | "all";

  readonly sortBy: EmployeeSort;
}

/* =========================================
   10. Pagination
   ========================================= */

export interface PaginationState {
  readonly currentPage: number;

  readonly pageSize: number;

  readonly totalRecords: number;

  readonly totalPages: number;

  readonly startIndex: number;

  readonly endIndex: number;

  readonly hasNextPage: boolean;

  readonly hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  readonly items: readonly T[];

  readonly pagination: PaginationState;
}

/* =========================================
   11. Dashboard Data
   ========================================= */

export interface CostCentresDashboardData {
  readonly kpis: CostCentreKpis;

  readonly departments: readonly DepartmentViewModel[];

  readonly snapshotDate: NullableString;

  readonly reportingPeriod: ReportingPeriod;

  readonly sourceLimitations: readonly string[];
}

/* =========================================
   12. Employee Directory Data
   ========================================= */

export interface EmployeeDirectoryData {
  readonly departmentId: number;

  readonly reportingPeriod: ReportingPeriod;

  readonly reportRefreshDate: NullableString;

  readonly employees: readonly EmployeeViewModel[];

  readonly summary: EmployeeSummary;

  readonly sourceLimitations: readonly string[];
}

/* =========================================
   13. Usage Frequency Display
   ========================================= */

export interface UsageFrequencyDisplay {
  readonly label: string;

  readonly description: string;

  readonly textClass: string;

  readonly backgroundClass: string;

  readonly indicatorClass: string;
}

/* =========================================
   14. License Badge Display
   ========================================= */

export interface LicenseBadgeDisplay {
  readonly label: string;

  readonly status: LicenseStatus;

  readonly textClass: string;

  readonly backgroundClass: string;

  readonly borderClass: string;
}