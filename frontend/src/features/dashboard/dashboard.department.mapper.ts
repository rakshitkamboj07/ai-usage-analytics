import type {
  DepartmentAdoptionItem,
} from "../../types/department.types";

import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

/* =========================================
   AI Usage Pulse - Department Usage Mapper

   Uses released Microsoft Graph department
   aggregates through the backend API.

   No mock data or inferred user counts.
   ========================================= */

export interface DepartmentUsageChartData {
  readonly items: DepartmentAdoptionItem[];

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;

  readonly unavailableReason: string | null;

  readonly hasUnavailableDepartments: boolean;
}

/* =========================================
   Configuration
   ========================================= */

const SUPPORTED_PERIOD = "D90";

const REPORTING_DAYS = 90;

const MINIMUM_GROUP_SIZE = 10;

const MILLISECONDS_PER_DAY = 86_400_000;

/* =========================================
   Unavailable State
   ========================================= */

function unavailable(
  reason: string,
): DepartmentUsageChartData {
  return {
    items: [],

    periodStart: null,

    periodEnd: null,

    reportRefreshDate: null,

    unavailableReason: reason,

    hasUnavailableDepartments: false,
  };
}

/* =========================================
   Count Validation
   ========================================= */

function isValidCount(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isEligibleGroup(
  count: number,
): boolean {
  return (
    isValidCount(count) &&
    (
      count === 0 ||
      count >= MINIMUM_GROUP_SIZE
    )
  );
}

/* =========================================
   Date Validation
   ========================================= */

function isValidDate(
  value: unknown,
): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

/* =========================================
   Department Usage Chart Mapper
   ========================================= */

export function mapDepartmentUsageChart(
  dashboard: DashboardAnalyticsViewModel | null,
): DepartmentUsageChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailable(
      "Copilot department analytics are unavailable.",
    );
  }

  const breakdown = dashboard.departments;

  if (breakdown === null) {
    return unavailable(
      "Department usage data has not been retrieved.",
    );
  }

  const {
    period_start,
    period_end,
    report_refresh_date,
    departments,
  } = breakdown;

  /* Validate reporting metadata */

  if (
    dashboard.reporting.periodCode !==
      SUPPORTED_PERIOD ||
    !isValidDate(period_start) ||
    !isValidDate(period_end) ||
    !isValidDate(report_refresh_date)
  ) {
    return unavailable(
      "A supported department reporting period is unavailable.",
    );
  }

  /* Ensure department and overview
     reporting snapshots are aligned */

  if (
    period_start !== dashboard.reporting.periodStart ||
    period_end !== dashboard.reporting.periodEnd ||
    report_refresh_date !==
      dashboard.reporting.reportRefreshDate ||
    period_end !== report_refresh_date
  ) {
    return unavailable(
      "Department and organization reporting periods do not match.",
    );
  }

  const startTimestamp = Date.parse(
    `${period_start}T00:00:00.000Z`,
  );

  const endTimestamp = Date.parse(
    `${period_end}T00:00:00.000Z`,
  );

  const inclusiveDays =
    (endTimestamp - startTimestamp) /
      MILLISECONDS_PER_DAY + 1;

  if (inclusiveDays !== REPORTING_DAYS) {
    return unavailable(
      "A consistent 90-day department reporting period is unavailable.",
    );
  }

  /* Map released department records */

  const items: DepartmentAdoptionItem[] = [];

  const seenDepartments = new Set<string>();

  let hasUnavailableDepartments = false;

  for (const record of departments) {
    const department =
      record.department.trim();

    const departmentKey =
      department.toLowerCase();

    if (
      department.length === 0 ||
      seenDepartments.has(departmentKey)
    ) {
      return unavailable(
        "Invalid or duplicate department records were detected.",
      );
    }

    seenDepartments.add(departmentKey);

    const reportedUsers =
      record.reported_users;

    const activeUsers =
      record.copilot_active_users;

    /* Never reconstruct missing metrics */

    if (
      reportedUsers === null ||
      activeUsers === null
    ) {
      hasUnavailableDepartments = true;

      continue;
    }

    /* Reject inconsistent user counts */

    if (
      !isValidCount(reportedUsers) ||
      !isValidCount(activeUsers) ||
      activeUsers > reportedUsers
    ) {
      return unavailable(
        "Department usage contains inconsistent user counts.",
      );
    }

    /* Protect small reporting populations */

    if (
      reportedUsers < MINIMUM_GROUP_SIZE
    ) {
      hasUnavailableDepartments = true;

      continue;
    }

    const inactiveUsers =
      reportedUsers - activeUsers;

    /* Additional conservative privacy check.
       Backend privacy remains authoritative. */

    if (
      !isEligibleGroup(activeUsers) ||
      !isEligibleGroup(inactiveUsers)
    ) {
      hasUnavailableDepartments = true;

      continue;
    }

    /* Calculate adoption among reported users */

    const adoptionRate =
      (activeUsers / reportedUsers) * 100;

    if (
      !Number.isFinite(adoptionRate) ||
      adoptionRate < 0 ||
      adoptionRate > 100
    ) {
      return unavailable(
        "Invalid department usage percentages were detected.",
      );
    }

    items.push({
      id: `department-${departmentKey}`,

      department,

      adoptionRate,
    });
  }

  /* Highest usage percentage first */

  items.sort(
    (left, right) =>
      right.adoptionRate - left.adoptionRate ||
      left.department.localeCompare(
        right.department,
        "en",
      ),
  );

  return {
    items,

    periodStart: period_start,

    periodEnd: period_end,

    reportRefreshDate: report_refresh_date,

    unavailableReason:
      items.length === 0
        ? "Department usage percentages are unavailable or privacy-suppressed."
        : null,

    hasUnavailableDepartments,
  };
}

/* =========================================
   Data Integrity Notes

   - No mock data.
   - No hardcoded adoption percentages.
   - No reconstruction of suppressed counts.
   - No division by zero.
   - No duplicate departments.
   - No mixed reporting periods.
   - Genuine zero activity is preserved.
   - Missing metrics remain unavailable.
   - Active and inactive groups are protected.
   - Backend privacy remains authoritative.

   Department usage represents adoption
   among reported Copilot users, not the
   complete departmental workforce.
   ========================================= */