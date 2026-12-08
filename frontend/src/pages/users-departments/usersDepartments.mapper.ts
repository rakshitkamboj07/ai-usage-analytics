/* =========================================
   AI Usage Pulse
   Users & Departments Analytics Mapper
   ========================================= */

import type {
  DashboardOverview,
  DepartmentBreakdown,
} from "../../types/analytics";

import type {
  NullableCount,
  UserAnalyticsSummary,
  UserActivityChartItem,
  DepartmentUserChartItem,
  DepartmentAnalyticsSummary,
  UsersDepartmentsViewModel,
} from "./usersDepartments.types";

/* =========================================
   SECTION 01 - Count Validation
   ========================================= */

function validateCount(
  value: number | null | undefined,
): NullableCount {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}

/* =========================================
   SECTION 02 - Inactive User Calculation
   ========================================= */

function calculateInactiveUsers(
  reportedUsers: NullableCount,
  activeUsers: NullableCount,
): NullableCount {
  if (
    reportedUsers === null ||
    activeUsers === null ||
    activeUsers > reportedUsers
  ) {
    return null;
  }

  return reportedUsers - activeUsers;
}

/* =========================================
   SECTION 03 - Adoption Rate Calculation
   ========================================= */

function calculateAdoptionRate(
  reportedUsers: NullableCount,
  activeUsers: NullableCount,
): NullableCount {
  if (
    reportedUsers === null ||
    activeUsers === null ||
    reportedUsers === 0 ||
    activeUsers > reportedUsers
  ) {
    return null;
  }

  return Number(
    ((activeUsers / reportedUsers) * 100).toFixed(1),
  );
}

/* =========================================
   SECTION 04 - User Analytics Summary
   ========================================= */

export function mapUserAnalytics(
  overview: DashboardOverview | null,
): UserAnalyticsSummary {
  const dataAvailable =
    overview?.data_available === true;

  const reportedUsers = dataAvailable
    ? validateCount(overview?.reported_users)
    : null;

  const rawActiveUsers = dataAvailable
    ? validateCount(overview?.active_users)
    : null;

  const activeUsers =
    reportedUsers !== null &&
    rawActiveUsers !== null &&
    rawActiveUsers > reportedUsers
      ? null
      : rawActiveUsers;

  return {
    reportedUsers,

    activeUsers,

    inactiveUsers: calculateInactiveUsers(
      reportedUsers,
      activeUsers,
    ),

    adoptionRate: calculateAdoptionRate(
      reportedUsers,
      activeUsers,
    ),

    periodStart: overview?.period_start ?? null,

    periodEnd: overview?.period_end ?? null,

    reportRefreshDate:
      overview?.report_refresh_date ?? null,

    dataAvailable,
  };
}

/* =========================================
   SECTION 05 - User Activity Chart Data
   ========================================= */

export function mapUserActivityChart(
  users: UserAnalyticsSummary,
): UserActivityChartItem[] {
  if (!users.dataAvailable) {
    return [];
  }

  return [
    {
      name: "Active Users",
      value: users.activeUsers,
      color: "#0D9488",
    },
    {
      name: "Inactive Users",
      value: users.inactiveUsers,
      color: "#94A3B8",
    },
  ];
}

/* =========================================
   SECTION 06 - Department Analytics
   ========================================= */

export function mapDepartmentAnalytics(
  response: DepartmentBreakdown | null,
): DepartmentAnalyticsSummary {
  const departments: DepartmentUserChartItem[] =
    (response?.departments ?? [])
      .filter(
        (item) => item.department.trim().length > 0,
      )
      .map((item) => {
        const reportedUsers = validateCount(
          item.reported_users,
        );

        const rawActiveUsers = validateCount(
          item.copilot_active_users,
        );

        const activeUsers =
          reportedUsers !== null &&
          rawActiveUsers !== null &&
          rawActiveUsers > reportedUsers
            ? null
            : rawActiveUsers;

        return {
          department: item.department,

          reportedUsers,

          activeUsers,

          adoptionRate: calculateAdoptionRate(
            reportedUsers,
            activeUsers,
          ),
        };
      })
      .sort((first, second) => {
        if (first.reportedUsers === null) {
          return second.reportedUsers === null
            ? first.department.localeCompare(
                second.department,
              )
            : 1;
        }

        if (second.reportedUsers === null) {
          return -1;
        }

        return (
          second.reportedUsers -
            first.reportedUsers ||
          first.department.localeCompare(
            second.department,
          )
        );
      });

  return {
    departments,

    availableDepartments: departments.length,

    departmentsWithReportedUsers:
      departments.filter(
        (item) => item.reportedUsers !== null,
      ).length,

    departmentsWithActiveUsers:
      departments.filter(
        (item) => item.activeUsers !== null,
      ).length,

    periodStart: response?.period_start ?? null,

    periodEnd: response?.period_end ?? null,

    reportRefreshDate:
      response?.report_refresh_date ?? null,
  };
}

/* =========================================
   SECTION 07 - Combined Page View Model
   ========================================= */

export function mapUsersDepartments(
  overview: DashboardOverview | null,
  departments: DepartmentBreakdown | null,
): UsersDepartmentsViewModel {
  const users = mapUserAnalytics(overview);

  return {
    users,

    userActivity: mapUserActivityChart(users),

    departmentAnalytics:
      mapDepartmentAnalytics(departments),
  };
}

/* =========================================
   SECTION 08 - Display Formatting
   ========================================= */

export function formatCount(
  value: NullableCount,
): string {
  return value === null
    ? "N/A"
    : new Intl.NumberFormat("en-US").format(value);
}

export function formatPercentage(
  value: NullableCount,
): string {
  return value === null
    ? "N/A"
    : `${value.toFixed(1)}%`;
}

/* =========================================
   Security and Data Quality Rules

   - No hardcoded analytics values.
   - No mock data fallback.
   - No null-to-zero conversion.
   - No employee-level data processing.
   - No reconstruction of suppressed groups.
   - No unsupported adoption calculations.
   - Backend privacy controls preserved.
   ========================================= */