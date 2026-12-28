/* =========================================================
   AI Usage Pulse
   License Utilization - Utility Functions
   ========================================================= */

import type {
  NullableNumber,
  LicenseHealthStatus,
  LicensePriority,
  LicenseInventoryRecord,
} from "./licenseUtilization.types";


/* =========================================================
   SECTION 01 - Configuration
   ========================================================= */

export const LICENSE_HEALTH_THRESHOLDS = {
  nearCapacity: 90,
  healthy: 70,
} as const;

export const LICENSE_COLORS = {
  copilot: "#2563EB",
  teamsPremium: "#7C3AED",
  teamsDepartment: "#0891B2",
  assigned: "#2563EB",
  available: "#CBD5E1",
  overallocated: "#DC2626",
  healthy: "#059669",
  warning: "#D97706",
  unavailable: "#94A3B8",
} as const;


/* =========================================================
   SECTION 02 - Numeric Validation
   ========================================================= */

export function validateCount(
  value: unknown,
): NullableNumber {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}


export function validatePercentage(
  value: unknown,
): NullableNumber {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}


/* =========================================================
   SECTION 03 - License Calculations
   ========================================================= */

export function calculateAvailableSeats(
  enabledSeats: NullableNumber,
  assignedSeats: NullableNumber,
): NullableNumber {
  const enabled = validateCount(enabledSeats);
  const assigned = validateCount(assignedSeats);

  if (enabled === null || assigned === null) {
    return null;
  }

  return Math.max(enabled - assigned, 0);
}


export function calculateOverallocatedSeats(
  enabledSeats: NullableNumber,
  assignedSeats: NullableNumber,
): NullableNumber {
  const enabled = validateCount(enabledSeats);
  const assigned = validateCount(assignedSeats);

  if (enabled === null || assigned === null) {
    return null;
  }

  return Math.max(assigned - enabled, 0);
}


export function calculateUtilization(
  enabledSeats: NullableNumber,
  assignedSeats: NullableNumber,
): NullableNumber {
  const enabled = validateCount(enabledSeats);
  const assigned = validateCount(assignedSeats);

  if (
    enabled === null ||
    assigned === null ||
    enabled === 0
  ) {
    return null;
  }

  const utilization = (assigned / enabled) * 100;

  return Math.round(utilization * 100) / 100;
}


export function calculateProgressWidth(
  percentage: NullableNumber,
): number {
  const validPercentage =
    validatePercentage(percentage);

  if (validPercentage === null) {
    return 0;
  }

  return Math.min(validPercentage, 100);
}


export function sumCounts(
  values: readonly NullableNumber[],
): NullableNumber {
  if (values.length === 0) {
    return null;
  }

  let total = 0;

  for (const value of values) {
    const count = validateCount(value);

    if (count === null) {
      return null;
    }

    total += count;

    if (!Number.isSafeInteger(total)) {
      return null;
    }
  }

  return total;
}


/* =========================================================
   SECTION 04 - License Health Classification
   ========================================================= */

export function getLicenseHealthStatus(
  enabledSeats: NullableNumber,
  assignedSeats: NullableNumber,
): LicenseHealthStatus {
  const enabled = validateCount(enabledSeats);
  const assigned = validateCount(assignedSeats);

  if (enabled === null || assigned === null) {
    return "unavailable";
  }

  if (assigned > enabled) {
    return "overallocated";
  }

  if (enabled === 0) {
    return "unavailable";
  }

  if (assigned === enabled) {
    return "fully_allocated";
  }

  const utilization = (assigned / enabled) * 100;

  if (
    utilization >=
    LICENSE_HEALTH_THRESHOLDS.nearCapacity
  ) {
    return "near_capacity";
  }

  if (
    utilization >=
    LICENSE_HEALTH_THRESHOLDS.healthy
  ) {
    return "healthy";
  }

  return "available";
}


/* =========================================================
   SECTION 05 - Health Status Labels
   ========================================================= */

export function getLicenseHealthLabel(
  status: LicenseHealthStatus,
): string {
  switch (status) {
    case "healthy":
      return "Healthy";

    case "available":
      return "Capacity Available";

    case "near_capacity":
      return "Near Capacity";

    case "fully_allocated":
      return "Fully Allocated";

    case "overallocated":
      return "Overallocated";

    case "unavailable":
      return "Data Unavailable";

    default:
      return "Data Unavailable";
  }
}


/* =========================================================
   SECTION 06 - Health Status Styling
   ========================================================= */

export function getLicenseHealthClasses(
  status: LicenseHealthStatus,
): string {
  switch (status) {
    case "healthy":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    case "available":
      return "bg-blue-50 text-blue-700 border-blue-200";

    case "near_capacity":
      return "bg-amber-50 text-amber-700 border-amber-200";

    case "fully_allocated":
      return "bg-orange-50 text-orange-700 border-orange-200";

    case "overallocated":
      return "bg-red-50 text-red-700 border-red-200";

    case "unavailable":
      return "bg-slate-100 text-slate-500 border-slate-200";

    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}


export function getLicenseHealthColor(
  status: LicenseHealthStatus,
): string {
  switch (status) {
    case "healthy":
      return "#059669";

    case "available":
      return "#2563EB";

    case "near_capacity":
      return "#D97706";

    case "fully_allocated":
      return "#EA580C";

    case "overallocated":
      return "#DC2626";

    case "unavailable":
      return "#94A3B8";

    default:
      return "#94A3B8";
  }
}


/* =========================================================
   SECTION 07 - Priority Classification
   ========================================================= */

export function getLicensePriority(
  status: LicenseHealthStatus,
): LicensePriority {
  switch (status) {
    case "overallocated":
      return "high";

    case "fully_allocated":
    case "near_capacity":
      return "medium";

    case "available":
      return "low";

    case "healthy":
    case "unavailable":
      return "info";

    default:
      return "info";
  }
}


export function getPriorityClasses(
  priority: LicensePriority,
): string {
  switch (priority) {
    case "high":
      return "bg-red-50 text-red-700";

    case "medium":
      return "bg-amber-50 text-amber-700";

    case "low":
      return "bg-blue-50 text-blue-700";

    case "info":
      return "bg-slate-100 text-slate-600";

    default:
      return "bg-slate-100 text-slate-600";
  }
}


/* =========================================================
   SECTION 08 - Product Name Formatting
   ========================================================= */

export function formatProductName(
  name: string,
): string {
  const normalized = name
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalized || "Unknown Product";
}


export function getProductShortName(
  name: string,
): string {
  const normalized =
    formatProductName(name).toLowerCase();

  if (
    normalized.includes("teams") &&
    normalized.includes("department")
  ) {
    return "Teams Premium (Dept.)";
  }

  if (
    normalized.includes("teams") &&
    normalized.includes("premium")
  ) {
    return "Teams Premium";
  }

  if (normalized.includes("copilot")) {
    return "M365 Copilot";
  }

  return formatProductName(name);
}


/* =========================================================
   SECTION 09 - Product Colors
   ========================================================= */

export function getProductColor(
  productName: string,
  productCategory: string,
): string {
  const name =
    formatProductName(productName).toLowerCase();

  const category =
    productCategory.toLowerCase().trim();

  if (
    name.includes("teams") &&
    name.includes("department")
  ) {
    return LICENSE_COLORS.teamsDepartment;
  }

  if (
    category === "paid_copilot" ||
    name.includes("copilot")
  ) {
    return LICENSE_COLORS.copilot;
  }

  if (
    category === "teams_premium" ||
    name.includes("teams premium")
  ) {
    return LICENSE_COLORS.teamsPremium;
  }

  return "#64748B";
}


/* =========================================================
   SECTION 10 - Number Formatting
   ========================================================= */

export function formatCount(
  value: NullableNumber | undefined,
): string {
  const count = validateCount(value);

  if (count === null) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-IN").format(count);
}


export function formatPercentage(
  value: NullableNumber | undefined,
  decimals = 1,
): string {
  const percentage = validatePercentage(value);

  if (percentage === null) {
    return "N/A";
  }

  const precision = Number.isFinite(decimals)
    ? Math.min(2, Math.max(0, Math.trunc(decimals)))
    : 1;

  return `${percentage.toFixed(precision)}%`;
}


/* =========================================================
   SECTION 11 - Date Validation and Formatting
   ========================================================= */

export function isValidSnapshotDate(
  value: unknown,
): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return parsed.toISOString().slice(0, 10) === value;
}


export function formatSnapshotDate(
  value: string | null | undefined,
): string {
  if (!isValidSnapshotDate(value)) {
    return "N/A";
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`,
  );

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}


export function formatShortDate(
  value: string | null | undefined,
): string {
  if (!isValidSnapshotDate(value)) {
    return "N/A";
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`,
  );

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(parsed);
}


/* =========================================================
   SECTION 12 - Inventory Record Validation
   ========================================================= */

export function isValidLicenseInventoryRecord(
  record: LicenseInventoryRecord,
): boolean {
  const productId = validateCount(record.tool_id);

  if (productId === null || productId === 0) {
    return false;
  }

  if (
    typeof record.tool_name !== "string" ||
    record.tool_name.trim().length === 0
  ) {
    return false;
  }

  if (
    typeof record.product_category !== "string" ||
    record.product_category.trim().length === 0
  ) {
    return false;
  }

  if (!isValidSnapshotDate(record.snapshot_date)) {
    return false;
  }

  const enabled = validateCount(
    record.purchased_seats,
  );

  const assigned = validateCount(
    record.consumed_seats,
  );

  if (enabled === null || assigned === null) {
    return false;
  }

  const available = calculateAvailableSeats(
    enabled,
    assigned,
  );

  const overallocated = calculateOverallocatedSeats(
    enabled,
    assigned,
  );

  if (
    validateCount(record.available_seats) !== available
  ) {
    return false;
  }

  if (
    validateCount(record.overallocated_seats) !==
    overallocated
  ) {
    return false;
  }

  const utilization = calculateUtilization(
    enabled,
    assigned,
  );

  if (utilization === null) {
    return record.utilization_percent === null;
  }

  const reportedUtilization = validatePercentage(
    record.utilization_percent,
  );

  if (reportedUtilization === null) {
    return false;
  }

  return (
    // Preserve existing two-decimal validation.
    Math.abs(
      reportedUtilization - utilization,
    ) <= 0.011 ||

    // The dashboard API returns percentages rounded
    // to one decimal place. Compare against the
    // original unrounded seat allocation ratio.
    (
      reportedUtilization ===
        Number(reportedUtilization.toFixed(1)) &&

      enabled > 0 &&

      Math.abs(
        reportedUtilization -
        (assigned / enabled) * 100,
      ) <= 0.050000001
    )
  );
}


/* =========================================================
   SECTION 13 - Latest Inventory Snapshot
   ========================================================= */

export function getLatestSnapshotDate(
  records: readonly LicenseInventoryRecord[],
): string | null {
  const validDates = records
    .map((record) => record.snapshot_date)
    .filter(isValidSnapshotDate)
    .sort();

  return validDates.length > 0
    ? validDates[validDates.length - 1] ?? null
    : null;
}


export function getLatestInventoryRecords(
  records: readonly LicenseInventoryRecord[],
): LicenseInventoryRecord[] {
  const latestDate = getLatestSnapshotDate(records);

  if (latestDate === null) {
    return [];
  }

  const latestRecords = records.filter(
    (record) => record.snapshot_date === latestDate,
  );

  const seenProducts = new Set<number>();

  for (const record of latestRecords) {
    if (
      !isValidLicenseInventoryRecord(record) ||
      seenProducts.has(record.tool_id)
    ) {
      return [];
    }

    seenProducts.add(record.tool_id);
  }

  return latestRecords.sort(
    (first, second) =>
      first.tool_name.localeCompare(second.tool_name),
  );
}