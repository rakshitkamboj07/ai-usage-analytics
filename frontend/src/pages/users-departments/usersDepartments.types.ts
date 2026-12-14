/* =========================================
   AI Usage Pulse
   Users & Departments Analytics Types
   ========================================= */

export type NullableCount = number | null;

export type AnalyticsSectionStatus =
  | "disabled"
  | "loading"
  | "success"
  | "error";

/* =========================================
   SECTION 01 - User Analytics Summary
   ========================================= */

export interface UserAnalyticsSummary {
  readonly reportedUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly inactiveUsers: NullableCount;

  readonly adoptionRate: NullableCount;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;

  readonly dataAvailable: boolean;
}

/* =========================================
   SECTION 02 - User Activity Chart
   ========================================= */

export interface UserActivityChartItem {
  readonly name: string;

  readonly value: NullableCount;

  readonly color: string;
}

export interface UserActivityChartProps {
  readonly data: readonly UserActivityChartItem[];

  readonly status: AnalyticsSectionStatus;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;
}

/* =========================================
   SECTION 03 - Department Analytics
   ========================================= */

export interface DepartmentUserChartItem {
  readonly department: string;

  readonly reportedUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly adoptionRate: NullableCount;
}

export interface DepartmentUserChartProps {
  readonly data: readonly DepartmentUserChartItem[];

  readonly status: AnalyticsSectionStatus;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;
}

/* =========================================
   SECTION 04 - Department Summary
   ========================================= */

export interface DepartmentAnalyticsSummary {
  readonly departments:
    readonly DepartmentUserChartItem[];

  readonly availableDepartments: number;

  readonly departmentsWithReportedUsers: number;

  readonly departmentsWithActiveUsers: number;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;
}

/* =========================================
   SECTION 05 - Page View Model
   ========================================= */

export interface UsersDepartmentsViewModel {
  readonly users: UserAnalyticsSummary;

  readonly userActivity:
    readonly UserActivityChartItem[];

  readonly departmentAnalytics:
    DepartmentAnalyticsSummary;
}

/* =========================================
   SECTION 06 - Page Access Configuration
   ========================================= */

export interface UsersDepartmentsProps {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
}

/* =========================================
   Data Privacy Rules

   - Null represents unavailable data.
   - Never replace null values with zero.
   - No hardcoded employee information.
   - No mock analytics.
   - Department adoption requires both
     reported and active user counts.
   - Backend privacy controls remain
     authoritative.
   ========================================= */