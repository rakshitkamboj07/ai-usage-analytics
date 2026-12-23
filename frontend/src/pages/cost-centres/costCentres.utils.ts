import type {
  DepartmentFilters,
  DepartmentViewModel,
  EmployeeActivityStatus,
  EmployeeFilters,
  EmployeeViewModel,
  LicenseBadgeDisplay,
  LicenseStatus,
  NullableBoolean,
  NullableNumber,
  NullableString,
  PaginatedResult,
  ReportingPeriod,
  UsageFrequency,
  UsageFrequencyDisplay,
} from "./costCentres.types";

/* =========================================
   01. Reporting Period Configuration
   ========================================= */

export const REPORTING_PERIOD_DAYS: Record<
  ReportingPeriod,
  number
> = {
  D7: 7,
  D28: 28,
  D90: 90,
};

export function getReportingDays(
  period: ReportingPeriod,
): number {
  return REPORTING_PERIOD_DAYS[period];
}

export function getReportingPeriodLabel(
  period: ReportingPeriod,
): string {
  return `Last ${getReportingDays(period)} days`;
}

/* =========================================
   02. Numeric Validation
   ========================================= */

export function isValidNumber(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

export function isValidCount(
  value: unknown,
): value is number {
  return (
    isValidNumber(value) &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function safeCount(
  value: unknown,
): NullableNumber {
  return isValidCount(value)
    ? value
    : null;
}

export function roundNumber(
  value: number,
  decimals = 2,
): number {
  const precision = Math.pow(10, decimals);

  return (
    Math.round(
      (value + Number.EPSILON) * precision,
    ) / precision
  );
}

/* =========================================
   03. Percentage and Average Calculations
   ========================================= */

export function calculatePercentage(
  numerator: NullableNumber,
  denominator: NullableNumber,
): NullableNumber {
  if (
    !isValidNumber(numerator) ||
    !isValidNumber(denominator) ||
    numerator < 0 ||
    denominator <= 0
  ) {
    return null;
  }

  return roundNumber(
    (numerator / denominator) * 100,
  );
}

export function calculateAverage(
  values: readonly NullableNumber[],
): NullableNumber {
  const available = values.filter(
    isValidNumber,
  );

  if (available.length === 0) {
    return null;
  }

  const total = available.reduce(
    (sum, value) => sum + value,
    0,
  );

  return roundNumber(
    total / available.length,
  );
}

/* =========================================
   04. Safe Aggregation

   Missing values remain unavailable.
   ========================================= */

export function sumCompleteCounts(
  values: readonly NullableNumber[],
): NullableNumber {
  if (values.length === 0) {
    return null;
  }

  let total = 0;

  for (const value of values) {
    if (!isValidCount(value)) {
      return null;
    }

    total += value;
  }

  return total;
}

export function sumAvailableCounts(
  values: readonly NullableNumber[],
): NullableNumber {
  const available = values.filter(
    isValidCount,
  );

  if (available.length === 0) {
    return null;
  }

  return available.reduce(
    (sum, value) => sum + value,
    0,
  );
}

/* =========================================
   05. Number Formatting
   ========================================= */

const numberFormatter = new Intl.NumberFormat(
  "en-IN",
);

const compactFormatter = new Intl.NumberFormat(
  "en-IN",
  {
    notation: "compact",
    maximumFractionDigits: 1,
  },
);

export function formatNumber(
  value: NullableNumber,
): string {
  if (!isValidNumber(value)) {
    return "—";
  }

  return numberFormatter.format(value);
}

export function formatCompactNumber(
  value: NullableNumber,
): string {
  if (!isValidNumber(value)) {
    return "—";
  }

  return compactFormatter.format(value);
}

export function formatPercentage(
  value: NullableNumber,
  decimals = 1,
): string {
  if (!isValidNumber(value)) {
    return "—";
  }

  return `${value.toFixed(decimals)}%`;
}

/* =========================================
   06. Date Formatting
   ========================================= */

export function formatDate(
  value: NullableString,
): string {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatShortDate(
  value: NullableString,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

/* =========================================
   07. Employee Name Utilities
   ========================================= */

export function normalizeText(
  value: NullableString,
): string {
  return (value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function getEmployeeInitials(
  name: NullableString,
): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return "?";
  }

  if (parts.length === 1) {
    return (
      parts[0]?.slice(0, 2).toUpperCase() ??
      "?"
    );
  }

  const first = parts[0]?.charAt(0) ?? "";

  const last =
    parts[parts.length - 1]?.charAt(0) ??
    "";

  return `${first}${last}`.toUpperCase();
}

export function getEmployeeDisplayName(
  name: NullableString,
): string {
  return name?.trim() || "Name unavailable";
}

/* =========================================
   08. License Status
   ========================================= */

export function getLicenseStatus(
  value: NullableBoolean,
): LicenseStatus {
  if (value === true) {
    return "assigned";
  }

  if (value === false) {
    return "not_assigned";
  }

  return "unavailable";
}

export function hasAnyPremium(
  copilot: NullableBoolean,
  teams: NullableBoolean,
): NullableBoolean {
  if (copilot === true || teams === true) {
    return true;
  }

  if (copilot === false && teams === false) {
    return false;
  }

  return null;
}

export function hasBothPremiumProducts(
  copilot: NullableBoolean,
  teams: NullableBoolean,
): NullableBoolean {
  if (copilot === true && teams === true) {
    return true;
  }

  if (copilot === false || teams === false) {
    return false;
  }

  return null;
}

/* =========================================
   09. License Badge Appearance
   ========================================= */

export function getLicenseBadgeDisplay(
  status: LicenseStatus,
): LicenseBadgeDisplay {
  switch (status) {
    case "assigned":
      return {
        label: "Assigned",
        status,
        textClass: "text-emerald-700",
        backgroundClass: "bg-emerald-50",
        borderClass: "border-emerald-200",
      };

    case "not_assigned":
      return {
        label: "Not assigned",
        status,
        textClass: "text-slate-600",
        backgroundClass: "bg-slate-50",
        borderClass: "border-slate-200",
      };

    case "unavailable":
      return {
        label: "Unavailable",
        status,
        textClass: "text-amber-700",
        backgroundClass: "bg-amber-50",
        borderClass: "border-amber-200",
      };
  }
}

/* =========================================
   10. Employee Activity Validation
   ========================================= */

export function getValidActiveDays(
  activeDays: NullableNumber,
  period: ReportingPeriod,
): NullableNumber {
  if (!isValidCount(activeDays)) {
    return null;
  }

  const reportingDays =
    getReportingDays(period);

  if (activeDays > reportingDays) {
    return null;
  }

  return activeDays;
}

export function getActivityStatus(
  activeDays: NullableNumber,
  period: ReportingPeriod,
): EmployeeActivityStatus {
  const validDays = getValidActiveDays(
    activeDays,
    period,
  );

  if (validDays === null) {
    return "unavailable";
  }

  return validDays > 0
    ? "active"
    : "inactive";
}

/* =========================================
   11. Activity Percentage

   Percentage of calendar days with
   recorded Copilot activity.
   ========================================= */

export function calculateActivityPercentage(
  activeDays: NullableNumber,
  period: ReportingPeriod,
): NullableNumber {
  const validDays = getValidActiveDays(
    activeDays,
    period,
  );

  if (validDays === null) {
    return null;
  }

  return calculatePercentage(
    validDays,
    getReportingDays(period),
  );
}

/* =========================================
   12. Usage Frequency Classification

   Dashboard-defined frequency thresholds.
   ========================================= */

export const USAGE_FREQUENCY_THRESHOLDS = {
  veryHigh: 60,
  high: 35,
  moderate: 15,
} as const;

export function getUsageFrequency(
  activeDays: NullableNumber,
  period: ReportingPeriod,
): UsageFrequency {
  const percentage =
    calculateActivityPercentage(
      activeDays,
      period,
    );

  if (percentage === null) {
    return "unavailable";
  }

  if (percentage === 0) {
    return "inactive";
  }

  if (
    percentage >=
    USAGE_FREQUENCY_THRESHOLDS.veryHigh
  ) {
    return "very_high";
  }

  if (
    percentage >=
    USAGE_FREQUENCY_THRESHOLDS.high
  ) {
    return "high";
  }

  if (
    percentage >=
    USAGE_FREQUENCY_THRESHOLDS.moderate
  ) {
    return "moderate";
  }

  return "low";
}

/* =========================================
   13. Usage Frequency Appearance
   ========================================= */

export const USAGE_FREQUENCY_DISPLAY: Record<
  UsageFrequency,
  UsageFrequencyDisplay
> = {
  very_high: {
    label: "Very High",
    description:
      "Active on at least 60% of reporting days",
    textClass: "text-emerald-800",
    backgroundClass: "bg-emerald-100",
    indicatorClass: "bg-emerald-600",
  },

  high: {
    label: "High",
    description:
      "Active on 35% to under 60% of reporting days",
    textClass: "text-green-700",
    backgroundClass: "bg-green-50",
    indicatorClass: "bg-green-500",
  },

  moderate: {
    label: "Moderate",
    description:
      "Active on 15% to under 35% of reporting days",
    textClass: "text-blue-700",
    backgroundClass: "bg-blue-50",
    indicatorClass: "bg-blue-500",
  },

  low: {
    label: "Low",
    description:
      "Recorded activity on fewer than 15% of reporting days",
    textClass: "text-orange-700",
    backgroundClass: "bg-orange-50",
    indicatorClass: "bg-orange-500",
  },

  inactive: {
    label: "Inactive",
    description:
      "Zero active days recorded in the report",
    textClass: "text-rose-700",
    backgroundClass: "bg-rose-50",
    indicatorClass: "bg-rose-500",
  },

  unavailable: {
    label: "Unavailable",
    description:
      "Activity information is unavailable",
    textClass: "text-slate-600",
    backgroundClass: "bg-slate-100",
    indicatorClass: "bg-slate-300",
  },
};

export function getUsageFrequencyDisplay(
  frequency: UsageFrequency,
): UsageFrequencyDisplay {
  return USAGE_FREQUENCY_DISPLAY[frequency];
}

/* =========================================
   14. Employee Prompt Calculations
   ========================================= */

export function calculatePromptsPerActiveDay(
  prompts: NullableNumber,
  activeDays: NullableNumber,
): NullableNumber {
  if (
    !isValidCount(prompts) ||
    !isValidCount(activeDays) ||
    activeDays === 0
  ) {
    return null;
  }

  return roundNumber(
    prompts / activeDays,
  );
}

/* =========================================
   15. Department Default Filters
   ========================================= */

export const DEFAULT_DEPARTMENT_FILTERS:
  DepartmentFilters = {
    search: "",
    productFilter: "copilot_paid",
    sortBy: "name_asc",
    viewMode: "grid",
  };

/* =========================================
   16. Employee Default Filters
   ========================================= */

export const DEFAULT_EMPLOYEE_FILTERS:
  EmployeeFilters = {
    search: "",
    licenseFilter: "all",
    activityFilter: "all",
    frequencyFilter: "all",
    sortBy: "name_asc",
  };

/* =========================================
   17. Sorting Utilities
   ========================================= */

const nameCollator = new Intl.Collator(
  "en",
  {
    sensitivity: "base",
    numeric: true,
  },
);

function compareNullableNumbersDescending(
  first: NullableNumber,
  second: NullableNumber,
): number {
  if (first === null && second === null) {
    return 0;
  }

  if (first === null) {
    return 1;
  }

  if (second === null) {
    return -1;
  }

  return second - first;
}

function compareEmployeeNames(
  first: NullableString,
  second: NullableString,
  descending = false,
): number {
  const a = first?.trim() ?? "";
  const b = second?.trim() ?? "";

  if (!a && !b) {
    return 0;
  }

  if (!a) {
    return 1;
  }

  if (!b) {
    return -1;
  }

  return descending
    ? nameCollator.compare(b, a)
    : nameCollator.compare(a, b);
}

function getDateTimestamp(
  value: NullableString,
): NullableNumber {
  if (!value) {
    return null;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

/* =========================================
   18. Department Filtering and Sorting
   ========================================= */

export function filterDepartments(
  departments: readonly DepartmentViewModel[],
  filters: DepartmentFilters,
): DepartmentViewModel[] {
  const search = normalizeText(
    filters.search,
  );

  const filtered = departments.filter(
    (department) => {
      const matchesSearch =
        !search ||
        normalizeText(
          department.name,
        ).includes(search) ||
        normalizeText(
          department.costCentre,
        ).includes(search);

      if (!matchesSearch) {
        return false;
      }

      switch (filters.productFilter) {
        case "all":
          return true;

        case "copilot_paid":
          return department.hasCopilot === true;

        case "teams_premium":
          return (
            department.hasTeamsPremium === true
          );

        case "both":
          return (
            department.hasBothProducts === true
          );

        case "any_premium":
          return (
            department.hasAnyPremium === true
          );

        case "no_premium":
          return (
            department.hasAnyPremium === false
          );
      }
    },
  );

  return filtered.sort((a, b) => {
    switch (filters.sortBy) {
      case "name_asc":
        return nameCollator.compare(
          a.name,
          b.name,
        );

      case "name_desc":
        return nameCollator.compare(
          b.name,
          a.name,
        );

      case "copilot_desc":
        return compareNullableNumbersDescending(
          a.copilotAssigned,
          b.copilotAssigned,
        );

      case "teams_desc":
        return compareNullableNumbersDescending(
          a.teamsPremiumAssigned,
          b.teamsPremiumAssigned,
        );

      case "assignments_desc":
        return compareNullableNumbersDescending(
          a.totalAssignments,
          b.totalAssignments,
        );
    }
  });
}

/* =========================================
   19. Employee Filtering and Sorting
   ========================================= */

export function filterEmployees(
  employees: readonly EmployeeViewModel[],
  filters: EmployeeFilters,
): EmployeeViewModel[] {
  const search = normalizeText(
    filters.search,
  );

  const filtered = employees.filter(
    (employee) => {
      const matchesSearch =
        !search ||
        normalizeText(
          employee.displayName,
        ).includes(search);

      if (!matchesSearch) {
        return false;
      }

      if (
        filters.activityFilter !== "all" &&
        employee.activityStatus !==
          filters.activityFilter
      ) {
        return false;
      }

      if (
        filters.frequencyFilter !== "all" &&
        employee.usageFrequency !==
          filters.frequencyFilter
      ) {
        return false;
      }

      switch (filters.licenseFilter) {
        case "all":
          return true;

        case "copilot_paid":
          return (
            employee.copilotPaid === "assigned"
          );

        case "teams_premium":
          return (
            employee.teamsPremium === "assigned"
          );

        case "both":
          return (
            employee.hasBothProducts === true
          );

        case "any_premium":
          return (
            employee.hasAnyPremium === true
          );

        case "no_premium":
          return (
            employee.hasAnyPremium === false
          );

        case "unavailable":
          return (
            employee.copilotPaid ===
              "unavailable" ||
            employee.teamsPremium ===
              "unavailable"
          );
      }
    },
  );

  return filtered.sort((a, b) => {
    switch (filters.sortBy) {
      case "name_asc":
        return compareEmployeeNames(
          a.displayName,
          b.displayName,
        );

      case "name_desc":
        return compareEmployeeNames(
          a.displayName,
          b.displayName,
          true,
        );

      case "active_days_desc":
        return compareNullableNumbersDescending(
          a.activeDays,
          b.activeDays,
        );

      case "prompts_desc":
        return compareNullableNumbersDescending(
          a.totalPrompts,
          b.totalPrompts,
        );

      case "last_activity_desc":
        return compareNullableNumbersDescending(
          getDateTimestamp(a.lastActivityDate),
          getDateTimestamp(b.lastActivityDate),
        );
    }
  });
}

/* =========================================
   20. Pagination
   ========================================= */

export const DEPARTMENT_PAGE_SIZE = 12;

export const EMPLOYEE_PAGE_SIZE = 15;

export function paginate<T>(
  records: readonly T[],
  requestedPage: number,
  requestedPageSize: number,
): PaginatedResult<T> {
  const pageSize =
    Number.isSafeInteger(requestedPageSize) &&
    requestedPageSize > 0
      ? requestedPageSize
      : 10;

  const totalRecords = records.length;

  const totalPages = Math.ceil(
    totalRecords / pageSize,
  );

  const validPage =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0
      ? requestedPage
      : 1;

  const currentPage = Math.min(
    validPage,
    Math.max(1, totalPages),
  );

  const start =
    (currentPage - 1) * pageSize;

  const end = Math.min(
    start + pageSize,
    totalRecords,
  );

  return {
    items: records.slice(start, end),

    pagination: {
      currentPage,
      pageSize,
      totalRecords,
      totalPages,

      startIndex:
        totalRecords === 0
          ? 0
          : start + 1,

      endIndex: end,

      hasNextPage:
        currentPage < totalPages,

      hasPreviousPage:
        currentPage > 1,
    },
  };
}

/* =========================================
   21. Employee Avatar Colors
   ========================================= */

const AVATAR_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-violet-100 text-violet-700",
  "bg-emerald-100 text-emerald-700",
  "bg-cyan-100 text-cyan-700",
  "bg-amber-100 text-amber-700",
  "bg-indigo-100 text-indigo-700",
  "bg-pink-100 text-pink-700",
  "bg-teal-100 text-teal-700",
] as const;

export function getAvatarColor(
  name: NullableString,
): string {
  const text = normalizeText(name);

  if (!text) {
    return "bg-slate-100 text-slate-600";
  }

  let hash = 0;

  for (let index = 0; index < text.length; index++) {
    hash = (
      hash * 31 +
      text.charCodeAt(index)
    ) >>> 0;
  }

  return (
    AVATAR_COLORS[
      hash % AVATAR_COLORS.length
    ] ?? "bg-slate-100 text-slate-600"
  );
}

/* =========================================
   22. Activity Progress Bar
   ========================================= */

export function getActivityProgressWidth(
  percentage: NullableNumber,
): string | null {
  if (!isValidNumber(percentage)) {
    return null;
  }

  const clamped = Math.min(
    100,
    Math.max(0, percentage),
  );

  return `${clamped}%`;
}

/* =========================================
   23. Activity Coverage Calculation
   ========================================= */

export function calculateActivityCoverage(
  employees: readonly EmployeeViewModel[],
): NullableNumber {
  const available = employees.filter(
    (employee) =>
      employee.activityStatus !== "unavailable",
  ).length;

  return calculatePercentage(
    available,
    employees.length,
  );
}

export function calculateReportedActivityRate(
  employees: readonly EmployeeViewModel[],
): NullableNumber {
  const available = employees.filter(
    (employee) =>
      employee.activityStatus !== "unavailable",
  );

  const active = available.filter(
    (employee) =>
      employee.activityStatus === "active",
  );

  return calculatePercentage(
    active.length,
    available.length,
  );
}