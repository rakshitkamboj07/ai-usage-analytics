
import type {
  ExecutiveProduct,
  ExecutiveMetric,
  ExecutiveMetricUnit,
  ExecutiveEvidence,
  ExecutiveDataStatus,
  ExecutivePerformanceMovement,
  ExecutiveMovementDirection,
} from "./executive.types";

/* =========================================
   AI Usage Pulse - Executive Intelligence

   SECTION 01 - Numeric Validation
   ========================================= */

export function isValidExecutiveCount(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function isValidExecutiveNumber(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

export function isValidExecutivePercentage(
  value: unknown,
  allowOverallocation = false,
): value is number {
  return (
    isValidExecutiveNumber(value) &&
    value >= 0 &&
    (allowOverallocation || value <= 100)
  );
}

/* =========================================
   SECTION 02 - Date Validation
   ========================================= */

export function isValidExecutiveDate(
  value: unknown,
): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

/* =========================================
   SECTION 03 - Safe Calculations
   ========================================= */

export function roundExecutiveNumber(
  value: number,
): number | null {
  if (!Number.isFinite(value)) {
    return null;
  }

  const rounded =
    Math.round(value * 100) / 100;

  return Number.isFinite(rounded)
    ? rounded === 0
      ? 0
      : rounded
    : null;
}

export function calculateExecutiveRatio(
  numerator: number | null,
  denominator: number | null,
): number | null {
  if (
    !isValidExecutiveCount(numerator) ||
    !isValidExecutiveCount(denominator) ||
    denominator === 0
  ) {
    return null;
  }

  return roundExecutiveNumber(
    numerator / denominator,
  );
}

export function calculateExecutivePercentage(
  numerator: number | null,
  denominator: number | null,
  allowOverallocation = false,
): number | null {
  if (
    !isValidExecutiveCount(numerator) ||
    !isValidExecutiveCount(denominator) ||
    denominator === 0
  ) {
    return null;
  }

  if (
    !allowOverallocation &&
    numerator > denominator
  ) {
    return null;
  }

  return roundExecutiveNumber(
    (numerator / denominator) * 100,
  );
}

export function calculateExecutiveInactiveUsers(
  reportedUsers: number | null,
  activeUsers: number | null,
): number | null {
  if (
    !isValidExecutiveCount(reportedUsers) ||
    !isValidExecutiveCount(activeUsers) ||
    activeUsers > reportedUsers
  ) {
    return null;
  }

  return reportedUsers - activeUsers;
}

export function sumExecutiveCounts(
  values: readonly (number | null)[],
): number | null {
  if (values.length === 0) {
    return null;
  }

  let total = 0;

  for (const value of values) {
    if (!isValidExecutiveCount(value)) {
      return null;
    }

    total += value;

    if (!Number.isSafeInteger(total)) {
      return null;
    }
  }

  return total;
}

/* =========================================
   SECTION 04 - Metric Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  });

export function formatExecutiveValue(
  value: number | null,
  unit: ExecutiveMetricUnit,
): string {
  if (!isValidExecutiveNumber(value)) {
    return "Unavailable";
  }

  const formatted =
    numberFormatter.format(value);

  switch (unit) {
    case "percent":
      return `${formatted}%`;

    case "percentage_points":
      return `${value > 0 ? "+" : ""}${formatted} pp`;

    case "seats":
      return `${formatted} ${
        Math.abs(value) === 1
          ? "seat"
          : "seats"
      }`;

    case "days":
      return `${formatted} ${
        Math.abs(value) === 1
          ? "day"
          : "days"
      }`;

    default:
      return formatted;
  }
}

export function formatExecutiveDate(
  value: string | null,
): string {
  if (!isValidExecutiveDate(value)) {
    return "Unavailable";
  }

  return new Date(
    `${value}T00:00:00Z`,
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* =========================================
   SECTION 05 - Metric Factory
   ========================================= */

export interface ExecutiveMetricInput {
  readonly id: string;
  readonly label: string;
  readonly product: ExecutiveProduct;

  readonly value: number | null;
  readonly unit: ExecutiveMetricUnit;

  readonly description: string;
  readonly unavailableReason?: string;
}

export function createExecutiveMetric(
  input: ExecutiveMetricInput,
): ExecutiveMetric {

  const value =
    isValidExecutiveNumber(input.value)
      ? input.value
      : null;

  return {
    id: input.id,

    label: input.label,

    product: input.product,

    value,

    unit: input.unit,

    description: input.description,

    unavailableReason:
      value === null
        ? input.unavailableReason ??
          "Verified metric data is unavailable."
        : null,
  };
}

/* =========================================
   SECTION 06 - Supporting Evidence Factory
   ========================================= */

export function createExecutiveEvidence(
  id: string,
  label: string,
  value: number | string | null,
  unit: ExecutiveMetricUnit | null = null,
  description: string | null = null,
): ExecutiveEvidence {

  const validatedValue =
    typeof value === "number"
      ? isValidExecutiveNumber(value)
        ? value
        : null
      : typeof value === "string"
        ? value.trim() || null
        : null;

  return {
    id,

    label,

    value: validatedValue,

    unit,

    description,
  };
}

/* =========================================
   SECTION 07 - Data Availability
   ========================================= */

export function resolveExecutiveDataStatus(
  metrics: readonly ExecutiveMetric[],
): ExecutiveDataStatus {

  if (metrics.length === 0) {
    return "unavailable";
  }

  const availableCount =
    metrics.filter(
      (metric) => metric.value !== null,
    ).length;

  if (availableCount === 0) {
    return "unavailable";
  }

  if (availableCount === metrics.length) {
    return "available";
  }

  return "partial";
}

/* =========================================
   SECTION 08 - Historical Movement

   Comparability must be established by
   the product-specific mapper before
   calling this function.

   Valid dates alone do not establish
   compatible reporting populations.
   ========================================= */

export interface ExecutiveMovementInput {
  readonly id: string;
  readonly product: ExecutiveProduct;
  readonly label: string;

  readonly previousValue: number | null;
  readonly currentValue: number | null;

  readonly previousDate: string | null;
  readonly currentDate: string | null;

  readonly unit: ExecutiveMetricUnit;

  readonly comparable: boolean;

  readonly unavailableReason?: string;
}

export function createExecutiveMovement(
  input: ExecutiveMovementInput,
): ExecutivePerformanceMovement {

  const changeUnit: ExecutiveMetricUnit =
    input.unit === "percent"
      ? "percentage_points"
      : input.unit;

  const unavailable = (
    reason: string,
  ): ExecutivePerformanceMovement => ({
    id: input.id,

    product: input.product,

    label: input.label,

    previousValue: null,
    currentValue: null,

    change: null,

    unit: input.unit,
    changeUnit,

    direction: "unavailable",

    previousDate: null,
    currentDate: null,

    interpretation:
      "A verified historical comparison is unavailable.",

    unavailableReason: reason,
  });

  if (!input.comparable) {
    return unavailable(
      input.unavailableReason ??
        "Historical observations are not comparable.",
    );
  }

  if (
    !isValidExecutiveNumber(input.previousValue) ||
    !isValidExecutiveNumber(input.currentValue) ||
    !isValidExecutiveDate(input.previousDate) ||
    !isValidExecutiveDate(input.currentDate) ||
    input.previousDate >= input.currentDate
  ) {
    return unavailable(
      input.unavailableReason ??
        "Valid historical observations are required.",
    );
  }

  const change =
    roundExecutiveNumber(
      input.currentValue - input.previousValue,
    );

  if (change === null) {
    return unavailable(
      "Historical movement could not be calculated.",
    );
  }

  const direction: ExecutiveMovementDirection =
    change > 0
      ? "increased"
      : change < 0
        ? "decreased"
        : "stable";

  const previousLabel =
    formatExecutiveValue(
      input.previousValue,
      input.unit,
    );

  const currentLabel =
    formatExecutiveValue(
      input.currentValue,
      input.unit,
    );

  const interpretation =
    direction === "stable"
      ? `${input.label} remained at ${currentLabel} at the displayed precision.`
      : `${input.label} ${direction} from ${previousLabel} to ${currentLabel}.`;

  return {
    id: input.id,

    product: input.product,

    label: input.label,

    previousValue: input.previousValue,

    currentValue: input.currentValue,

    change,

    unit: input.unit,

    changeUnit,

    direction,

    previousDate: input.previousDate,

    currentDate: input.currentDate,

    interpretation,

    unavailableReason: null,
  };
}

/* =========================================
   SECTION 09 - Reporting Limitations
   ========================================= */

export function normalizeExecutiveLimitations(
  limitations: readonly string[],
): readonly string[] {

  return [
    ...new Set(
      limitations
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  ];
}

/* =========================================
   Data Integrity and Security Notes

   - Missing values remain unavailable.
   - Zero is a valid observed value.
   - Division by zero is prevented.
   - Invalid dates are rejected.
   - Counts must be safe integers.
   - Overallocation percentages may exceed
     100% when explicitly permitted.
   - Adoption percentages cannot exceed 100%.
   - Historical changes use percentage points
     for percentage-based metrics.
   - Historical comparability is required.
   - Movement does not automatically indicate
     positive or negative business outcomes.
   - No hardcoded business metric values.
   - No employee-level analytics.
   - Backend privacy and authorization
     remain authoritative.

   ========================================= */
