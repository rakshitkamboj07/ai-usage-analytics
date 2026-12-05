
import type {
  LicenseItem,
} from "../../components/charts/LicenseUtilization";

import type {
  DepartmentLicenseInventoryItem,
} from "../../components/charts/DepartmentLicenseChart";

import type {
  EngagementReport,
} from "../../components/charts/EngagementChart";

import type {
  CopilotPromptMixReport,
} from "../../components/charts/UsageMixChart";

import type {
  LicenseUtilization,
  DepartmentLicenseUsage,
} from "../../types/analytics";

import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

/* =========================================
   AI Usage Pulse - Dashboard Chart Mapper

   Converts validated backend analytics
   into existing chart component contracts.

   No network requests.
   No mock data.
   No React runtime dependencies.
   ========================================= */

/* =========================================
   SECTION 01 - Chart View Models
   ========================================= */

export interface LicenseInventoryChartData {
  readonly items: readonly LicenseItem[];
  readonly snapshotDate: string | null;
  readonly unavailableReason: string | null;
}

export interface DepartmentLicenseChartData {
  readonly items:
    readonly DepartmentLicenseInventoryItem[];

  readonly snapshotDate: string | null;
  readonly unavailableReason: string | null;
}

export interface EngagementChartData {
  readonly report: EngagementReport | null;
  readonly reportRefreshDate: string | null;
  readonly unavailableReason: string | null;
}

export interface PromptMixChartData {
  readonly report: CopilotPromptMixReport | null;
  readonly reportRefreshDate: string | null;
  readonly unavailableReason: string | null;
}

/* =========================================
   SECTION 02 - Supported Product Categories
   ========================================= */

const PAID_COPILOT_CATEGORY = "paid_copilot";

const TEAMS_PREMIUM_CATEGORY = "teams_premium";

type SupportedProductCategory =
  | typeof PAID_COPILOT_CATEGORY
  | typeof TEAMS_PREMIUM_CATEGORY;

/* =========================================
   SECTION 03 - Chart Configuration
   ========================================= */

const LICENSE_COLORS = Object.freeze({
  paidCopilot: "#2563EB",
  teamsPremium: "#0D9488",
});

const COPILOT_PERIOD_CODE = "D90";

const COPILOT_PERIOD_DAYS = 90;

/*
 * Additional conservative frontend check.
 * Backend privacy controls remain authoritative.
 */

const MINIMUM_ENGAGEMENT_GROUP_SIZE = 10;

/* =========================================
   SECTION 04 - Internal Data Contracts
   ========================================= */

interface DepartmentInventoryGroup {
  readonly departmentId: number;
  readonly department: string;
  readonly directoryUsers: number;

  readonly licenses:
    Map<number, DepartmentLicenseUsage>;
}

/* =========================================
   SECTION 05 - Unavailable Chart States
   ========================================= */

function unavailableInventory(
  reason: string,
): LicenseInventoryChartData {
  return {
    items: [],
    snapshotDate: null,
    unavailableReason: reason,
  };
}

function unavailableDepartmentInventory(
  reason: string,
): DepartmentLicenseChartData {
  return {
    items: [],
    snapshotDate: null,
    unavailableReason: reason,
  };
}

function unavailableEngagement(
  reason: string,
): EngagementChartData {
  return {
    report: null,
    reportRefreshDate: null,
    unavailableReason: reason,
  };
}

function unavailablePromptMix(
  reason: string,
): PromptMixChartData {
  return {
    report: null,
    reportRefreshDate: null,
    unavailableReason: reason,
  };
}

/* =========================================
   SECTION 06 - Shared Validation
   ========================================= */

function isValidCount(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isValidIdentifier(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value > 0
  );
}

function isValidSnapshotDate(
  value: string,
): boolean {
  if (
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

function isSupportedCategory(
  category: string,
): category is SupportedProductCategory {
  return (
    category === PAID_COPILOT_CATEGORY ||
    category === TEAMS_PREMIUM_CATEGORY
  );
}

function safeAdd(
  left: number,
  right: number,
): number | null {
  if (
    !isValidCount(left) ||
    !isValidCount(right)
  ) {
    return null;
  }

  const result = left + right;

  return isValidCount(result)
    ? result
    : null;
}

/* =========================================
   SECTION 07 - License Inventory Validation
   ========================================= */

function isSupportedLicense(
  license: LicenseUtilization,
): boolean {
  return isSupportedCategory(
    license.product_category,
  );
}

function isValidLicense(
  license: LicenseUtilization,
): boolean {
  if (
    !isValidIdentifier(license.tool_id) ||
    license.tool_name.trim().length === 0 ||
    !isValidSnapshotDate(license.snapshot_date)
  ) {
    return false;
  }

  if (
    !isValidCount(license.purchased_seats) ||
    !isValidCount(license.consumed_seats) ||
    !isValidCount(license.available_seats) ||
    !isValidCount(license.overallocated_seats)
  ) {
    return false;
  }

  const expectedAvailable = Math.max(
    license.purchased_seats -
      license.consumed_seats,
    0,
  );

  const expectedOverallocated = Math.max(
    license.consumed_seats -
      license.purchased_seats,
    0,
  );

  return (
    license.available_seats ===
      expectedAvailable &&
    license.overallocated_seats ===
      expectedOverallocated
  );
}

/* =========================================
   SECTION 08 - Product Color Resolution
   ========================================= */

function resolveLicenseColor(
  productCategory: string,
): string {
  if (
    productCategory === PAID_COPILOT_CATEGORY
  ) {
    return LICENSE_COLORS.paidCopilot;
  }

  return LICENSE_COLORS.teamsPremium;
}

/* =========================================
   SECTION 09 - License Chart Row Mapping

   assigned -> consumed seats
   procured -> enabled seats

   Requires inventoryMode=true.
   ========================================= */

function mapLicenseItem(
  license: LicenseUtilization,
): LicenseItem {
  return {
    id: `license-${license.tool_id}`,

    name: license.tool_name.trim(),

    assigned: license.consumed_seats,

    procured: license.purchased_seats,

    color: resolveLicenseColor(
      license.product_category,
    ),
  };
}

/* =========================================
   SECTION 10 - Stable License Ordering
   ========================================= */

function getCategoryOrder(
  category: string,
): number {
  return category === PAID_COPILOT_CATEGORY
    ? 0
    : 1;
}

function compareLicenses(
  left: LicenseUtilization,
  right: LicenseUtilization,
): number {
  const categoryDifference =
    getCategoryOrder(left.product_category) -
    getCategoryOrder(right.product_category);

  if (categoryDifference !== 0) {
    return categoryDifference;
  }

  const nameDifference =
    left.tool_name.localeCompare(
      right.tool_name,
      "en",
    );

  if (nameDifference !== 0) {
    return nameDifference;
  }

  return left.tool_id - right.tool_id;
}

/* =========================================
   SECTION 11 - License Inventory Chart
   ========================================= */

export function mapLicenseInventoryChart(
  dashboard: DashboardAnalyticsViewModel | null,
): LicenseInventoryChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailableInventory(
      "License inventory is currently unavailable.",
    );
  }

  const inventory =
    dashboard.licenseInventory.filter(
      isSupportedLicense,
    );

  const firstLicense = inventory[0];

  if (!firstLicense) {
    return unavailableInventory(
      "No supported license inventory records are available.",
    );
  }

  const snapshotDate =
    firstLicense.snapshot_date;

  const seenToolIds = new Set<number>();

  for (const license of inventory) {
    if (!isValidLicense(license)) {
      return unavailableInventory(
        "License inventory contains inconsistent records.",
      );
    }

    if (
      license.snapshot_date !== snapshotDate
    ) {
      return unavailableInventory(
        "A consistent license inventory snapshot is unavailable.",
      );
    }

    if (seenToolIds.has(license.tool_id)) {
      return unavailableInventory(
        "Duplicate license inventory records were detected.",
      );
    }

    seenToolIds.add(license.tool_id);
  }

  const items = [...inventory]
    .sort(compareLicenses)
    .map(mapLicenseItem);

  return {
    items,
    snapshotDate,
    unavailableReason: null,
  };
}

/* =========================================
   SECTION 12 - Department License Validation
   ========================================= */

function isValidDepartmentLicense(
  license: DepartmentLicenseUsage,
): boolean {
  if (
    !isValidIdentifier(license.department_id) ||
    !isValidIdentifier(license.tool_id) ||
    license.department.trim().length === 0 ||
    license.tool_name.trim().length === 0 ||
    !isSupportedCategory(license.product_category) ||
    !isValidSnapshotDate(license.snapshot_date)
  ) {
    return false;
  }

  if (
    !isValidCount(license.directory_users) ||
    !isValidCount(license.assigned_seats)
  ) {
    return false;
  }

  if (
    license.assigned_seats >
    license.directory_users
  ) {
    return false;
  }

  if (
    license.assignment_percent !== null &&
    (
      !Number.isFinite(license.assignment_percent) ||
      license.assignment_percent < 0 ||
      license.assignment_percent > 100
    )
  ) {
    return false;
  }

  if (
    license.directory_users === 0 &&
    license.assignment_percent !== null
  ) {
    return false;
  }

  return true;
}

/* =========================================
   SECTION 13 - Expected Product Identifiers

   Missing SKUs must not be interpreted
   as zero department assignments.
   ========================================= */

function getExpectedToolIds(
  inventory: readonly LicenseUtilization[],
  category: SupportedProductCategory,
): readonly number[] {
  return inventory
    .filter(
      (license) =>
        license.product_category === category,
    )
    .map(
      (license) => license.tool_id,
    )
    .sort(
      (left, right) => left - right,
    );
}

/* =========================================
   SECTION 14 - Category Seat Aggregation

   Totals represent license assignments,
   not distinct employees.
   ========================================= */

function aggregateDepartmentCategory(
  group: DepartmentInventoryGroup,
  expectedToolIds: readonly number[],
): number | null {
  if (expectedToolIds.length === 0) {
    return null;
  }

  let total = 0;

  for (const toolId of expectedToolIds) {
    const license =
      group.licenses.get(toolId);

    if (!license) {
      return null;
    }

    const nextTotal = safeAdd(
      total,
      license.assigned_seats,
    );

    if (nextTotal === null) {
      return null;
    }

    total = nextTotal;
  }

  return total;
}

/* =========================================
   SECTION 15 - Department Chart Row Mapping
   ========================================= */

function mapDepartmentLicenseItem(
  group: DepartmentInventoryGroup,
  paidCopilotToolIds: readonly number[],
  teamsPremiumToolIds: readonly number[],
): DepartmentLicenseInventoryItem {
  return {
    departmentId: group.departmentId,

    department: group.department,

    paidCopilotAssigned:
      aggregateDepartmentCategory(
        group,
        paidCopilotToolIds,
      ),

    teamsPremiumAssigned:
      aggregateDepartmentCategory(
        group,
        teamsPremiumToolIds,
      ),
  };
}

/* =========================================
   SECTION 16 - Stable Department Ordering
   ========================================= */

function compareDepartments(
  left: DepartmentLicenseInventoryItem,
  right: DepartmentLicenseInventoryItem,
): number {
  const nameDifference =
    left.department.localeCompare(
      right.department,
      "en",
    );

  if (nameDifference !== 0) {
    return nameDifference;
  }

  return (
    left.departmentId -
    right.departmentId
  );
}

/* =========================================
   SECTION 17 - Department License Chart
   ========================================= */

export function mapDepartmentLicenseChart(
  dashboard: DashboardAnalyticsViewModel | null,
): DepartmentLicenseChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailableDepartmentInventory(
      "Department license inventory is currently unavailable.",
    );
  }

  const departmentBreakdown =
    dashboard.departmentLicenses;

  if (departmentBreakdown === null) {
    return unavailableDepartmentInventory(
      "Department license inventory has not been retrieved.",
    );
  }

  const organizationInventory =
    mapLicenseInventoryChart(dashboard);

  if (
    organizationInventory.unavailableReason !== null ||
    organizationInventory.snapshotDate === null
  ) {
    return unavailableDepartmentInventory(
      "A consistent organization license inventory is required.",
    );
  }

  const snapshotDate =
    organizationInventory.snapshotDate;

  const supportedInventory =
    dashboard.licenseInventory.filter(
      isSupportedLicense,
    );

  const departmentRecords =
    departmentBreakdown.departments.filter(
      (license) =>
        isSupportedCategory(
          license.product_category,
        ),
    );

  if (departmentRecords.length === 0) {
    return unavailableDepartmentInventory(
      "No eligible department license records are available.",
    );
  }

  const inventoryByToolId =
    new Map<number, LicenseUtilization>();

  for (const license of supportedInventory) {
    inventoryByToolId.set(
      license.tool_id,
      license,
    );
  }

  const paidCopilotToolIds =
    getExpectedToolIds(
      supportedInventory,
      PAID_COPILOT_CATEGORY,
    );

  const teamsPremiumToolIds =
    getExpectedToolIds(
      supportedInventory,
      TEAMS_PREMIUM_CATEGORY,
    );

  const departments =
    new Map<number, DepartmentInventoryGroup>();

  const departmentNames =
    new Map<string, number>();

  for (const license of departmentRecords) {
    if (!isValidDepartmentLicense(license)) {
      return unavailableDepartmentInventory(
        "Department license inventory contains inconsistent records.",
      );
    }

    if (
      license.snapshot_date !== snapshotDate
    ) {
      return unavailableDepartmentInventory(
        "Department and organization license snapshots do not match.",
      );
    }

    const organizationLicense =
      inventoryByToolId.get(license.tool_id);

    if (
      !organizationLicense ||
      organizationLicense.product_category !==
        license.product_category ||
      organizationLicense.tool_name.trim() !==
        license.tool_name.trim()
    ) {
      return unavailableDepartmentInventory(
        "Department license records do not match organization inventory.",
      );
    }

    const departmentId =
      license.department_id;

    const departmentName =
      license.department.trim();

    const existingDepartmentId =
      departmentNames.get(departmentName);

    if (
      existingDepartmentId !== undefined &&
      existingDepartmentId !== departmentId
    ) {
      return unavailableDepartmentInventory(
        "Department license inventory contains ambiguous department names.",
      );
    }

    departmentNames.set(
      departmentName,
      departmentId,
    );

    let group =
      departments.get(departmentId);

    if (!group) {
      group = {
        departmentId,

        department: departmentName,

        directoryUsers: license.directory_users,

        licenses:
          new Map<number, DepartmentLicenseUsage>(),
      };

      departments.set(
        departmentId,
        group,
      );
    }

    if (
      group.department !== departmentName ||
      group.directoryUsers !== license.directory_users
    ) {
      return unavailableDepartmentInventory(
        "Department license records contain inconsistent department metadata.",
      );
    }

    if (group.licenses.has(license.tool_id)) {
      return unavailableDepartmentInventory(
        "Duplicate department license records were detected.",
      );
    }

    group.licenses.set(
      license.tool_id,
      license,
    );
  }

  const items = Array.from(
    departments.values(),
  )
    .map(
      (group) =>
        mapDepartmentLicenseItem(
          group,
          paidCopilotToolIds,
          teamsPremiumToolIds,
        ),
    )
    .sort(compareDepartments);

  const hasAvailableAssignments =
    items.some(
      (item) =>
        item.paidCopilotAssigned !== null ||
        item.teamsPremiumAssigned !== null,
    );

  if (!hasAvailableAssignments) {
    return unavailableDepartmentInventory(
      "Complete department license category totals are unavailable.",
    );
  }

  return {
    items,
    snapshotDate,
    unavailableReason: null,
  };
}

/* =========================================
   SECTION 18 - Copilot Period Validation

   Shared by engagement and prompt charts.
   ========================================= */

function isValidCopilotPeriod(
  reporting:
    DashboardAnalyticsViewModel["reporting"],
): boolean {
  const {
    periodCode,
    periodStart,
    periodEnd,
    reportRefreshDate,
  } = reporting;

  if (
    periodCode !== COPILOT_PERIOD_CODE ||
    periodStart === null ||
    periodEnd === null ||
    reportRefreshDate === null
  ) {
    return false;
  }

  if (
    !isValidSnapshotDate(periodStart) ||
    !isValidSnapshotDate(periodEnd) ||
    !isValidSnapshotDate(reportRefreshDate)
  ) {
    return false;
  }

  if (periodEnd !== reportRefreshDate) {
    return false;
  }

  const startTimestamp = Date.parse(
    `${periodStart}T00:00:00.000Z`,
  );

  const endTimestamp = Date.parse(
    `${periodEnd}T00:00:00.000Z`,
  );

  const millisecondsPerDay =
    24 * 60 * 60 * 1000;

  const inclusiveDays =
    (
      endTimestamp - startTimestamp
    ) / millisecondsPerDay + 1;

  return (
    inclusiveDays === COPILOT_PERIOD_DAYS
  );
}

/* =========================================
   SECTION 19 - Engagement Group Validation

   Positive small groups are not displayed.
   ========================================= */

function isEligibleEngagementGroup(
  count: number,
): boolean {
  return (
    isValidCount(count) &&
    (
      count === 0 ||
      count >= MINIMUM_ENGAGEMENT_GROUP_SIZE
    )
  );
}

/* =========================================
   SECTION 20 - Engagement Segments Chart

   Uses the same reported Copilot population
   for active and inactive user counts.
   ========================================= */

export function mapEngagementChart(
  dashboard: DashboardAnalyticsViewModel | null,
): EngagementChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailableEngagement(
      "Copilot engagement analytics are currently unavailable.",
    );
  }

  if (
    !isValidCopilotPeriod(dashboard.reporting)
  ) {
    return unavailableEngagement(
      "A consistent 90-day Copilot reporting period is unavailable.",
    );
  }

  const reportedUsers =
    dashboard.reportedUsers;

  const activeUsers =
    dashboard.kpis.activeAiUsers.value;

  if (
    reportedUsers === null ||
    activeUsers === null
  ) {
    return unavailableEngagement(
      "Required engagement metrics are unavailable or privacy-suppressed.",
    );
  }

  if (
    !isValidCount(reportedUsers) ||
    !isValidCount(activeUsers) ||
    activeUsers > reportedUsers
  ) {
    return unavailableEngagement(
      "Copilot engagement records contain inconsistent user counts.",
    );
  }

  if (
    reportedUsers < MINIMUM_ENGAGEMENT_GROUP_SIZE
  ) {
    return unavailableEngagement(
      "The reported population does not meet the engagement display threshold.",
    );
  }

  const inactiveUsers =
    reportedUsers - activeUsers;

  if (
    !isEligibleEngagementGroup(activeUsers) ||
    !isEligibleEngagementGroup(inactiveUsers)
  ) {
    return unavailableEngagement(
      "Engagement segments are unavailable under the configured display threshold.",
    );
  }

  return {
    report: {
      reportedUsers,
      activeUsers,
      inactiveUsers,
    },

    reportRefreshDate:
      dashboard.reporting.reportRefreshDate,

    unavailableReason: null,
  };
}

/* =========================================
   SECTION 21 - Copilot Chat Prompt Mix

   Uses released organization-level Work Chat
   and Web Chat prompt aggregates.

   Does not calculate missing values from
   total Copilot prompts.

   Does not represent unique users or total
   activity across all Copilot applications.
   ========================================= */

export function mapPromptMixChart(
  dashboard: DashboardAnalyticsViewModel | null,
): PromptMixChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailablePromptMix(
      "Copilot Chat prompt analytics are currently unavailable.",
    );
  }

  if (
    !isValidCopilotPeriod(dashboard.reporting)
  ) {
    return unavailablePromptMix(
      "A consistent 90-day Copilot reporting period is unavailable.",
    );
  }

  const workChatPrompts =
    dashboard.workChatPrompts;

  const webChatPrompts =
    dashboard.webChatPrompts;

  /*
   * Both metrics must have been released
   * by the backend.
   *
   * Missing or privacy-suppressed values
   * must never be reconstructed or
   * interpreted as zero.
   */

  if (
    workChatPrompts === null ||
    webChatPrompts === null
  ) {
    return unavailablePromptMix(
      "Required Chat prompt metrics are unavailable or privacy-suppressed.",
    );
  }

  if (
    !isValidCount(workChatPrompts) ||
    !isValidCount(webChatPrompts)
  ) {
    return unavailablePromptMix(
      "Copilot Chat prompt records contain invalid counts.",
    );
  }

  const combinedChatPrompts = safeAdd(
    workChatPrompts,
    webChatPrompts,
  );

  if (combinedChatPrompts === null) {
    return unavailablePromptMix(
      "The combined Chat prompt count exceeds supported numeric limits.",
    );
  }

  if (combinedChatPrompts === 0) {
    return unavailablePromptMix(
      "No Work Chat or Web Chat prompts were reported for this period.",
    );
  }

  return {
    report: {
      workChatPrompts,
      webChatPrompts,
    },

    reportRefreshDate:
      dashboard.reporting.reportRefreshDate,

    unavailableReason: null,
  };
}

/* =========================================
   SECTION 22 - Copilot Application Usage
   ========================================= */

export interface ApplicationUsageChartData {
  readonly items: {
    applicationId: string;
    applicationName: string;
    activeUsers: number;
  }[];

  readonly reportRefreshDate: string | null;

  readonly unavailableReason: string | null;
}

const APPLICATION_LABELS = [
  ["copilot_chat", "Copilot Chat"],
  ["copilot_chat_work", "Work Chat"],
  ["copilot_chat_web", "Web Chat"],
  ["microsoft_365_app", "Microsoft 365"],
  ["microsoft_teams_copilot", "Teams"],
  ["word_copilot", "Word"],
  ["excel_copilot", "Excel"],
  ["powerpoint_copilot", "PowerPoint"],
  ["outlook_copilot", "Outlook"],
  ["onenote_copilot", "OneNote"],
  ["loop_copilot", "Loop"],
  ["edge_copilot", "Edge"],
] as const;

function unavailableApplicationUsage(
  reason: string,
): ApplicationUsageChartData {
  return {
    items: [],
    reportRefreshDate: null,
    unavailableReason: reason,
  };
}

export function mapApplicationUsageChart(
  dashboard: DashboardAnalyticsViewModel | null,
): ApplicationUsageChartData {
  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailableApplicationUsage(
      "Copilot application analytics are unavailable.",
    );
  }

  if (!isValidCopilotPeriod(dashboard.reporting)) {
    return unavailableApplicationUsage(
      "A consistent 90-day reporting period is unavailable.",
    );
  }

  const reportedUsers = dashboard.reportedUsers;

  const activeUsers =
    dashboard.kpis.activeAiUsers.value;

  if (
    reportedUsers === null ||
    activeUsers === null ||
    !isValidCount(reportedUsers) ||
    !isValidCount(activeUsers) ||
    activeUsers > reportedUsers ||
    activeUsers < MINIMUM_ENGAGEMENT_GROUP_SIZE
  ) {
    return unavailableApplicationUsage(
      "A valid Copilot reporting population is unavailable.",
    );
  }

  const items: ApplicationUsageChartData["items"] = [];

  for (const [key, label] of APPLICATION_LABELS) {
    const count = dashboard.observedApplicationActiveUsers[key];

    if (count === null || count === undefined) {
      continue;
    }

    if (
      !isValidCount(count) ||
      count > activeUsers
    ) {
      return unavailableApplicationUsage(
        "Application activity contains inconsistent counts.",
      );
    }

    if (count < MINIMUM_ENGAGEMENT_GROUP_SIZE) {
      continue;
    }

    if (
      !isEligibleEngagementGroup(
        reportedUsers - count,
      ) ||
      !isEligibleEngagementGroup(
        activeUsers - count,
      )
    ) {
      continue;
    }

    items.push({
      applicationId: key,
      applicationName: label,
      activeUsers: count,
    });
  }

  if (items.length === 0) {
    return unavailableApplicationUsage(
      "Application activity is unavailable or privacy-suppressed.",
    );
  }

  return {
    items,
    reportRefreshDate:
      dashboard.reporting.reportRefreshDate,
    unavailableReason: null,
  };
}



/* =========================================
   SECTION 23 - Product License Comparison
   ========================================= */

export interface ProductLicenseComparisonItem {
  readonly productId: string;
  readonly productName: string;
  readonly enabledSeats: number;
  readonly consumedSeats: number;
  readonly availableSeats: number;
  readonly overallocatedSeats: number;
  readonly allocationPercent: number | null;
}

export interface ProductLicenseComparisonData {
  readonly items: readonly ProductLicenseComparisonItem[];
  readonly snapshotDate: string | null;
  readonly unavailableReason: string | null;
}

export function mapProductLicenseComparison(
  dashboard: DashboardAnalyticsViewModel | null,
): ProductLicenseComparisonData {
  const unavailable = (
    reason: string,
  ): ProductLicenseComparisonData => ({
    items: [],
    snapshotDate: null,
    unavailableReason: reason,
  });

  const validatedInventory =
    mapLicenseInventoryChart(dashboard);

  if (
    dashboard === null ||
    validatedInventory.unavailableReason !== null ||
    validatedInventory.snapshotDate === null
  ) {
    return unavailable(
      validatedInventory.unavailableReason ??
      "Product license inventory is unavailable.",
    );
  }

  const categories = [
    {
      id: PAID_COPILOT_CATEGORY,
      name: "Microsoft 365 Copilot",
    },
    {
      id: TEAMS_PREMIUM_CATEGORY,
      name: "Teams Premium",
    },
  ] as const;

  const items: ProductLicenseComparisonItem[] = [];

  for (const category of categories) {
    const licenses = dashboard.licenseInventory.filter(
      (license) =>
        license.product_category === category.id,
    );

    if (licenses.length === 0) {
      continue;
    }

    let enabledSeats = 0;
    let consumedSeats = 0;
    let availableSeats = 0;
    let overallocatedSeats = 0;

    for (const license of licenses) {
      const enabled = safeAdd(
        enabledSeats,
        license.purchased_seats,
      );

      const consumed = safeAdd(
        consumedSeats,
        license.consumed_seats,
      );

      const available = safeAdd(
        availableSeats,
        license.available_seats,
      );

      const overallocated = safeAdd(
        overallocatedSeats,
        license.overallocated_seats,
      );

      if (
        enabled === null ||
        consumed === null ||
        available === null ||
        overallocated === null
      ) {
        return unavailable(
          "Product license totals exceed supported numeric limits.",
        );
      }

      enabledSeats = enabled;
      consumedSeats = consumed;
      availableSeats = available;
      overallocatedSeats = overallocated;
    }

    const allocationPercent =
      enabledSeats > 0
        ? Number(
            (
              (consumedSeats / enabledSeats) * 100
            ).toFixed(2),
          )
        : null;

    items.push({
      productId: category.id,
      productName: category.name,
      enabledSeats,
      consumedSeats,
      availableSeats,
      overallocatedSeats,
      allocationPercent,
    });
  }

  if (items.length < 2) {
    return unavailable(
      "Both product categories are required for comparison.",
    );
  }

  return {
    items,
    snapshotDate: validatedInventory.snapshotDate,
    unavailableReason: null,
  };
}

/* =========================================
   SECTION 24 - Department Assignment Rate
   ========================================= */

export interface DepartmentAssignmentRateItem {
  readonly departmentId: number;
  readonly department: string;
  readonly toolId: number;
  readonly toolName: string;
  readonly assignmentPercent: number;
}

export interface DepartmentAssignmentRateData {
  readonly items: readonly DepartmentAssignmentRateItem[];
  readonly snapshotDate: string | null;
  readonly unavailableReason: string | null;
}

export function mapDepartmentAssignmentRate(
  dashboard: DashboardAnalyticsViewModel | null,
): DepartmentAssignmentRateData {
  const unavailable = (
    reason: string,
  ): DepartmentAssignmentRateData => ({
    items: [],
    snapshotDate: null,
    unavailableReason: reason,
  });

  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable ||
    dashboard.departmentLicenses === null
  ) {
    return unavailable(
      "Department assignment analytics are unavailable.",
    );
  }

  const validated = mapDepartmentLicenseChart(dashboard);

  if (
    validated.unavailableReason !== null ||
    validated.snapshotDate === null
  ) {
    return unavailable(
      validated.unavailableReason ??
      "A consistent department inventory is unavailable.",
    );
  }

  const items: DepartmentAssignmentRateItem[] = [];

  for (const record of dashboard.departmentLicenses.departments) {
    if (!isSupportedCategory(record.product_category)) {
      continue;
    }

    if (
      record.assignment_percent === null ||
      record.directory_users === 0
    ) {
      continue;
    }

    if (
      !isValidDepartmentLicense(record) ||
      record.snapshot_date !== validated.snapshotDate
    ) {
      return unavailable(
        "Department assignment records are inconsistent.",
      );
    }

    const rate = record.assignment_percent;

    const expectedRate =
      (record.assigned_seats / record.directory_users) * 100;

    if (Math.abs(rate - expectedRate) > 0.051) {
      return unavailable(
        "Department assignment percentages are inconsistent.",
      );
    }

    items.push({
      departmentId: record.department_id,
      department: record.department.trim(),
      toolId: record.tool_id,
      toolName: record.tool_name.trim(),
      assignmentPercent: rate,
    });
  }

  if (items.length === 0) {
    return unavailable(
      "No released department assignment percentages are available.",
    );
  }

  items.sort(
    (left, right) =>
      left.department.localeCompare(right.department, "en") ||
      left.departmentId - right.departmentId ||
      left.toolName.localeCompare(right.toolName, "en") ||
      left.toolId - right.toolId,
  );

  return {
    items,
    snapshotDate: validated.snapshotDate,
    unavailableReason: null,
  };
}

/* =========================================
   Copilot Engagement Overview
   ========================================= */

export interface CopilotEngagementOverviewData {
  readonly averagePromptsPerActiveUser: number | null;
  readonly averageActiveDaysPerUser: number | null;
  readonly averagePromptsPerActiveUserDay: number | null;
  readonly periodStart: string | null;
  readonly periodEnd: string | null;
  readonly reportRefreshDate: string | null;
  readonly unavailableReason: string | null;
}

function calculateEngagementAverage(
  numerator: number | null,
  denominator: number | null,
): number | null {
  if (
    numerator === null ||
    denominator === null ||
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    numerator < 0 ||
    denominator <= 0
  ) {
    return null;
  }

  const result = numerator / denominator;

  return Number.isFinite(result)
    ? Math.round(result * 100) / 100
    : null;
}

export function mapCopilotEngagementOverview(
  dashboard: DashboardAnalyticsViewModel | null,
): CopilotEngagementOverviewData {
  const unavailable = (
    reason: string,
  ): CopilotEngagementOverviewData => ({
    averagePromptsPerActiveUser: null,
    averageActiveDaysPerUser: null,
    averagePromptsPerActiveUserDay: null,
    periodStart: null,
    periodEnd: null,
    reportRefreshDate: null,
    unavailableReason: reason,
  });

  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable ||
    dashboard.reporting.periodCode !== "D90" ||
    dashboard.reporting.periodStart === null ||
    dashboard.reporting.periodEnd === null ||
    dashboard.reporting.reportRefreshDate === null
  ) {
    return unavailable(
      "A supported Copilot reporting period is unavailable.",
    );
  }

  const activeUsers =
    dashboard.kpis.activeAiUsers.value;

  const reportedUsers =
    dashboard.reportedUsers;

  const totalPrompts =
    dashboard.totalPrompts;

  const totalActiveDays =
    dashboard.totalActiveDays;

  if (
    activeUsers === null ||
    reportedUsers === null ||
    !Number.isSafeInteger(activeUsers) ||
    !Number.isSafeInteger(reportedUsers) ||
    activeUsers < 10 ||
    activeUsers > reportedUsers
  ) {
    return unavailable(
      "A valid released Copilot activity population is unavailable.",
    );
  }

  const validActiveDays =
    totalActiveDays !== null &&
    Number.isSafeInteger(totalActiveDays) &&
    totalActiveDays >= activeUsers &&
    totalActiveDays / activeUsers <= 90
      ? totalActiveDays
      : null;

  const averagePromptsPerActiveUser =
    calculateEngagementAverage(
      totalPrompts,
      activeUsers,
    );

  const averageActiveDaysPerUser =
    calculateEngagementAverage(
      validActiveDays,
      activeUsers,
    );

  const averagePromptsPerActiveUserDay =
    calculateEngagementAverage(
      totalPrompts,
      validActiveDays,
    );

  return {
    averagePromptsPerActiveUser,
    averageActiveDaysPerUser,
    averagePromptsPerActiveUserDay,

    periodStart:
      dashboard.reporting.periodStart,

    periodEnd:
      dashboard.reporting.periodEnd,

    reportRefreshDate:
      dashboard.reporting.reportRefreshDate,

    unavailableReason:
      averagePromptsPerActiveUser === null &&
      averageActiveDaysPerUser === null &&
      averagePromptsPerActiveUserDay === null
        ? "Verified engagement metrics are unavailable."
        : null,
  };
}

/* =========================================
   SECTION 26 - Copilot Adoption Rate Trend
   ========================================= */

export interface CopilotAdoptionTrendPoint {
  readonly date: string;
  readonly adoptionRate: number | null;
}

export interface CopilotAdoptionTrendData {
  readonly items: readonly CopilotAdoptionTrendPoint[];
  readonly periodStart: string | null;
  readonly periodEnd: string | null;
  readonly reportRefreshDate: string | null;
  readonly unavailableReason: string | null;
}

export function mapCopilotAdoptionTrend(
  dashboard: DashboardAnalyticsViewModel | null,
): CopilotAdoptionTrendData {
  const unavailable = (
    reason: string,
  ): CopilotAdoptionTrendData => ({
    items: [],
    periodStart: null,
    periodEnd: null,
    reportRefreshDate: null,
    unavailableReason: reason,
  });

  const historical =
    dashboard?.trends?.historical_copilot_trend;

  if (
    !historical ||
    !historical.data_available ||
    historical.period_code !== COPILOT_PERIOD_CODE
  ) {
    return unavailable(
      "Historical Copilot adoption data is unavailable.",
    );
  }

  const {
    period_start,
    period_end,
    report_refresh_date,
    observations,
  } = historical;

  if (
    period_start === null ||
    period_end === null ||
    report_refresh_date === null ||
    !isValidSnapshotDate(period_start) ||
    !isValidSnapshotDate(period_end) ||
    !isValidSnapshotDate(report_refresh_date) ||
    period_start > period_end ||
    period_end > report_refresh_date ||
    observations.length !== COPILOT_PERIOD_DAYS
  ) {
    return unavailable(
      "Historical adoption reporting dates are inconsistent.",
    );
  }

  const millisecondsPerDay = 86_400_000;

  const startTimestamp = Date.parse(
    `${period_start}T00:00:00.000Z`,
  );

  const endTimestamp = Date.parse(
    `${period_end}T00:00:00.000Z`,
  );

  if (
    endTimestamp - startTimestamp !==
    (COPILOT_PERIOD_DAYS - 1) * millisecondsPerDay
  ) {
    return unavailable(
      "A consistent 90-day historical window is unavailable.",
    );
  }

  const items: CopilotAdoptionTrendPoint[] = [];

  for (const [index, observation] of observations.entries()) {
    const expectedTimestamp =
      startTimestamp + index * millisecondsPerDay;

    if (
      !isValidSnapshotDate(observation.report_date) ||
      Date.parse(
        `${observation.report_date}T00:00:00.000Z`,
      ) !== expectedTimestamp
    ) {
      return unavailable(
        "Historical adoption observation dates are inconsistent.",
      );
    }

    const active = observation.active_users;
    const rate = observation.adoption_rate;

    if (
      active !== null &&
      (
        !isValidCount(active) ||
        active > 2_147_483_647
      )
    ) {
      return unavailable(
        "Historical active-user counts are inconsistent.",
      );
    }

    if (rate !== null) {
      if (
        active === null ||
        typeof rate !== "number" ||
        !Number.isFinite(rate) ||
        rate < 0 ||
        rate > 100 ||
        (active === 0 && rate !== 0)
      ) {
        return unavailable(
          "Historical adoption percentages are inconsistent.",
        );
      }
    }

    items.push({
      date: observation.report_date,
      adoptionRate: rate,
    });
  }

  if (!items.some((item) => item.adoptionRate !== null)) {
    return unavailable(
      "Historical adoption percentages are unavailable or privacy-suppressed.",
    );
  }

  return {
    items,
    periodStart: period_start,
    periodEnd: period_end,
    reportRefreshDate: report_refresh_date,
    unavailableReason: null,
  };
}


/* =========================================
   SECTION 27 - Detailed Department License
   Inventory Chart

   Uses administrator-authorized inventory
   returned by the detailed backend endpoint.

   Existing protected inventory mapping
   remains unchanged.

   No missing values are converted to zero.
   No employee-level records are exposed.
   ========================================= */

export function mapDepartmentLicenseDetailChart(
  dashboard: DashboardAnalyticsViewModel | null,

  detail: import("../../types/analytics")
    .DepartmentLicenseBreakdown | null,
): DepartmentLicenseChartData {

  if (
    dashboard === null ||
    !dashboard.reporting.dataAvailable
  ) {
    return unavailableDepartmentInventory(
      "Organization license inventory is unavailable.",
    );
  }

  if (detail === null) {
    return unavailableDepartmentInventory(
      "Authorized detailed department inventory is unavailable.",
    );
  }

  if (detail.departments.length === 0) {
    return unavailableDepartmentInventory(
      "No detailed department license records are available.",
    );
  }

  /*
   * Validate detailed records before
   * passing them to the shared mapper.
   */

  for (const record of detail.departments) {

    if (
      !isValidDepartmentLicense(record) ||
      record.directory_users <= 0
    ) {
      return unavailableDepartmentInventory(
        "Detailed department inventory contains inconsistent records.",
      );
    }

    if (record.assignment_percent !== null) {

      const expectedPercentage =
        (
          record.assigned_seats /
          record.directory_users
        ) * 100;

      if (
        Math.abs(
          record.assignment_percent -
          expectedPercentage,
        ) > 0.051
      ) {
        return unavailableDepartmentInventory(
          "Detailed department assignment percentages are inconsistent.",
        );
      }
    }
  }

  /*
   * Create a temporary view model for
   * chart mapping only.
   *
   * Do not mutate the existing dashboard
   * or its protected department inventory.
   */

  const detailDashboard: DashboardAnalyticsViewModel = {
    ...dashboard,

    departmentLicenses: detail,
  };

  /*
   * Reuse existing validation:
   *
   * - Organization inventory consistency.
   * - Matching snapshot dates.
   * - Supported product categories.
   * - Valid department identifiers.
   * - Consistent department populations.
   * - Duplicate SKU detection.
   * - Complete product category totals.
   * - Safe integer aggregation.
   */

  const mapped =
    mapDepartmentLicenseChart(
      detailDashboard,
    );

  if (
    mapped.unavailableReason !== null ||
    mapped.snapshotDate === null
  ) {
    return mapped;
  }

  /*
   * Display departments with at least
   * one confirmed positive assignment.
   *
   * Exclude departments containing only
   * zero or unavailable category totals.
   */

  const items = mapped.items.filter(
    (item) => {

      const hasPaidCopilot =
        item.paidCopilotAssigned !== null &&
        item.paidCopilotAssigned > 0;

      const hasTeamsPremium =
        item.teamsPremiumAssigned !== null &&
        item.teamsPremiumAssigned > 0;

      return (
        hasPaidCopilot ||
        hasTeamsPremium
      );
    },
  );

  if (items.length === 0) {
    return unavailableDepartmentInventory(
      "No departments with available positive license assignments were found.",
    );
  }

  /*
   * Sort by available license assignments.
   *
   * Missing values contribute nothing to
   * the ordering calculation but remain
   * null in the actual chart records.
   */

  const sortedItems = [...items].sort(
    (left, right) => {

      const leftTotal =
        (left.paidCopilotAssigned ?? 0) +
        (left.teamsPremiumAssigned ?? 0);

      const rightTotal =
        (right.paidCopilotAssigned ?? 0) +
        (right.teamsPremiumAssigned ?? 0);

      return (
        rightTotal - leftTotal ||
        left.department.localeCompare(
          right.department,
          "en",
        ) ||
        left.departmentId -
          right.departmentId
      );
    },
  );

  return {
    items: sortedItems,

    snapshotDate: mapped.snapshotDate,

    unavailableReason: null,
  };
}

/* =========================================
   SECTION 28 - Positive Protected Department
   License Inventory

   Improves the existing Reader chart
   without changing privacy restrictions.
   ========================================= */

export function mapPositiveDepartmentLicenseChart(
  dashboard: DashboardAnalyticsViewModel | null,
): DepartmentLicenseChartData {

  const mapped =
    mapDepartmentLicenseChart(dashboard);

  if (
    mapped.unavailableReason !== null ||
    mapped.snapshotDate === null
  ) {
    return mapped;
  }

  const items = mapped.items.filter(
    (item) =>
      (
        item.paidCopilotAssigned !== null &&
        item.paidCopilotAssigned > 0
      ) ||
      (
        item.teamsPremiumAssigned !== null &&
        item.teamsPremiumAssigned > 0
      ),
  );

  if (items.length === 0) {
    return unavailableDepartmentInventory(
      "No released positive department license assignments are available.",
    );
  }

  const sortedItems = [...items].sort(
    (left, right) => {

      const leftTotal =
        (left.paidCopilotAssigned ?? 0) +
        (left.teamsPremiumAssigned ?? 0);

      const rightTotal =
        (right.paidCopilotAssigned ?? 0) +
        (right.teamsPremiumAssigned ?? 0);

      return (
        rightTotal - leftTotal ||
        left.department.localeCompare(
          right.department,
          "en",
        ) ||
        left.departmentId -
          right.departmentId
      );
    },
  );

  return {
    items: sortedItems,

    snapshotDate: mapped.snapshotDate,

    unavailableReason: null,
  };
}



/* =========================================
   Data Integrity Notes

   - Only supported product categories.
   - No fabricated product records.
   - No mixed-date inventory snapshots.
   - No duplicate license identifiers.
   - No duplicate department/SKU records.
   - No negative or invalid seat counts.
   - No unsafe integer aggregation.
   - No mutation of backend responses.
   - No fabricated utilization percentages.
   - No assumed active license counts.
   - No conversion of missing data to zero.
   - No employee-level analytics.
   - No automatic mock data fallback.
   - Consistent D90 Copilot reporting.
   - Conservative engagement group checks.
   - No reconstruction of suppressed prompts.

   Enabled seats must not be interpreted
   as verified purchased or billable seats.

   Consumed seats must not be interpreted
   as active employee usage.

   Department category totals represent
   SKU assignments, not distinct employees.

   Inactive reported users must not be
   interpreted as unused licenses or
   inactive employees across the workforce.

   Combined Work and Web Chat prompt counts
   must not be interpreted as unique users
   or total Copilot application activity.

   Backend privacy controls remain the
   authoritative data release boundary.
   ========================================= */
