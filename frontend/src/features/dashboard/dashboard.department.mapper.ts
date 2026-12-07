
import type {
  DepartmentAdoptionItem,
} from "../../types/department.types";

import type {
  DepartmentBreakdown,
} from "../../types/analytics";

import {
  departmentAdoptionDetailSchema,
} from "../../schemas/analytics.schema";

import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

/* =========================================
   AI Usage Pulse - Department Usage Mapper

   Supports:

   - Protected department usage analytics.
   - Restricted administrator adoption.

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

const MAXIMUM_USER_COUNT = 2_147_483_647;

const MILLISECONDS_PER_DAY = 86_400_000;

type DepartmentMappingPolicy =
  | "protected"
  | "restricted-adoption";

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
   Shared Department Mapping

   The protected policy retains active
   and inactive group suppression.

   Restricted adoption accepts exact
   counts released by the dedicated
   administrator endpoint.

   Both policies retain minimum population,
   reporting-window and count validation.

   This internal function does not grant
   authorization to restricted data.
   ========================================= */

function mapDepartmentBreakdown(
  dashboard: DashboardAnalyticsViewModel | null,

  breakdown: DepartmentBreakdown | null,

  policy: DepartmentMappingPolicy,
): DepartmentUsageChartData {

  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailable(
      "Copilot department analytics are unavailable.",
    );
  }

  if (breakdown === null) {
    return unavailable(
      "Department usage data has not been retrieved.",
    );
  }

  const restrictedAdoption =
    policy === "restricted-adoption";

  const {
    period_start,
    period_end,
    report_refresh_date,
    departments,
  } = breakdown;

  /* =======================================
     Empty Restricted Reports

     Empty responses do not indicate
     zero department activity.
     ======================================= */

  if (
    restrictedAdoption &&
    departments.length === 0
  ) {
    return unavailable(
      "Restricted department adoption data is unavailable.",
    );
  }

  /* =======================================
     Validate Reporting Metadata
     ======================================= */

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

  /* =======================================
     Align Organization and Department
     Reporting Snapshots
     ======================================= */

  if (
    period_start !==
      dashboard.reporting.periodStart ||

    period_end !==
      dashboard.reporting.periodEnd ||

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

  /* =======================================
     Map Released Department Records
     ======================================= */

  const items: DepartmentAdoptionItem[] = [];

  const seenDepartments = new Set<string>();

  let hasUnavailableDepartments = false;

  for (const record of departments) {

    const department =
      record.department.trim();

    const departmentKey =
      department.toLowerCase();

    /* Reject invalid or duplicate names */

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

    /* =====================================
       Missing Metrics

       Protected records may contain
       privacy-suppressed null values.

       Restricted records must contain
       both exact source counts.
       ===================================== */

    if (
      reportedUsers === null ||
      activeUsers === null
    ) {

      if (restrictedAdoption) {
        return unavailable(
          "Restricted department adoption contains missing user counts.",
        );
      }

      hasUnavailableDepartments = true;

      continue;
    }

    /* =====================================
       Count Consistency
       ===================================== */

    if (
      !isValidCount(reportedUsers) ||
      !isValidCount(activeUsers) ||
      activeUsers > reportedUsers
    ) {
      return unavailable(
        "Department usage contains inconsistent user counts.",
      );
    }

    if (
      restrictedAdoption &&
      (
        reportedUsers > MAXIMUM_USER_COUNT ||
        activeUsers > MAXIMUM_USER_COUNT
      )
    ) {
      return unavailable(
        "Restricted department adoption contains invalid user counts.",
      );
    }

    /* =====================================
       Minimum Department Population

       Both policies require at least
       10 reported Copilot users.

       Restricted adoption does not
       authorize smaller populations.
       ===================================== */

    if (
      reportedUsers < MINIMUM_GROUP_SIZE
    ) {

      if (restrictedAdoption) {
        return unavailable(
          "Restricted department adoption contains an ineligible population.",
        );
      }

      hasUnavailableDepartments = true;

      continue;
    }

    const inactiveUsers =
      reportedUsers - activeUsers;

    /* =====================================
       Protected Reader Privacy Checks

       Standard department analytics
       retain active and complementary
       inactive group suppression.

       Only the separate restricted
       adoption response may contain
       approved exact small activity counts.
       ===================================== */

    if (
      !restrictedAdoption &&
      (
        !isEligibleGroup(activeUsers) ||
        !isEligibleGroup(inactiveUsers)
      )
    ) {
      hasUnavailableDepartments = true;

      continue;
    }

    /* =====================================
       Calculate Department Adoption

       Active Copilot users divided by
       reported Copilot users.

       This is not workforce adoption
       or license utilization.
       ===================================== */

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

  /* =======================================
     Highest Adoption Percentage First
     ======================================= */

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
   Protected Department Usage Mapper

   Available to standard dashboard charts.

   Existing reader privacy checks remain
   unchanged.
   ========================================= */

export function mapDepartmentUsageChart(
  dashboard: DashboardAnalyticsViewModel | null,
): DepartmentUsageChartData {

  return mapDepartmentBreakdown(
    dashboard,

    dashboard?.departments ?? null,

    "protected",
  );
}

/* =========================================
   Restricted Department Adoption Mapper

   Must receive data from the dedicated
   administrator adoption endpoint.

   The caller must verify current access
   and successful request completion.

   Never substitute protected reader
   records for restricted endpoint data.

   Runtime schema validation does not
   replace backend authorization.
   ========================================= */

export function mapDepartmentAdoptionDetailChart(
  dashboard: DashboardAnalyticsViewModel | null,

  detail: DepartmentBreakdown | null,
): DepartmentUsageChartData {

  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailable(
      "Copilot department analytics are unavailable.",
    );
  }

  if (detail === null) {
    return unavailable(
      "Restricted department adoption data has not been retrieved.",
    );
  }

  /* =======================================
     Revalidate Restricted Response

     Reject invalid counts, duplicate
     departments, unsupported metrics
     and inconsistent reporting dates.
     ======================================= */

  const validation =
    departmentAdoptionDetailSchema.safeParse(
      detail,
    );

  if (!validation.success) {
    return unavailable(
      "Restricted department adoption contains an invalid response.",
    );
  }

  return mapDepartmentBreakdown(
    dashboard,

    validation.data,

    "restricted-adoption",
  );
}

/* =========================================
   Data Integrity and Privacy Notes

   - No mock data.
   - No hardcoded adoption percentages.
   - No reconstruction of suppressed counts.
   - No division by zero.
   - No duplicate departments.
   - No mixed reporting periods.
   - Genuine zero activity is preserved.
   - Missing metrics remain unavailable.
   - Minimum department population retained.
   - Standard active and inactive group
     suppression remains unchanged.
   - Restricted adoption uses a separate
     endpoint and runtime schema.
   - Restricted adoption does not authorize
     department prompt or application metrics.
   - Restricted records must not enter
     standard Reader-level analytics.
   - No automatic fallback to restricted
     data when protected data is unavailable.

   Department adoption represents usage
   among reported Copilot users, not the
   complete departmental workforce.

   Backend authorization, privacy approval
   and residual population checks remain
   authoritative.
   ========================================= */
