/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Utility Functions
   ========================================================= */

import type {
  RecommendationCategory,
  RecommendationPriority,
  RecommendationEvidenceValue,
} from "../../types/analytics";

import type {
  RecommendationRow,
} from "./recommendations.mapper";

/* =========================================================
   SECTION 01 - Filter Types
   ========================================================= */

export type PriorityFilter =
  | "all"
  | RecommendationPriority;

export type CategoryFilter =
  | "all"
  | RecommendationCategory;

export type RecommendationSort =
  | "priority"
  | "title"
  | "category";

export interface RecommendationFilterState {
  readonly search: string;
  readonly priority: PriorityFilter;
  readonly category: CategoryFilter;
  readonly sort: RecommendationSort;
}

/* =========================================================
   SECTION 02 - Default Filters
   ========================================================= */

export const DEFAULT_RECOMMENDATION_FILTERS:
  RecommendationFilterState = {

  search: "",
  priority: "all",
  category: "all",
  sort: "priority",
};

/* =========================================================
   SECTION 03 - Priority Configuration
   ========================================================= */

export const PRIORITY_CONFIG = {

  high: {

    label: "High Priority",

    shortLabel: "High",

    order: 1,

    badge:
      "bg-red-50 text-red-700 border-red-200",

    icon:
      "bg-red-50 text-red-600",

    dot:
      "bg-red-500",

    border:
      "border-red-200",

    accent:
      "bg-red-500",

    text:
      "text-red-700",

    selected:
      "border-red-300 bg-red-50/50",

  },

  medium: {

    label: "Medium Priority",

    shortLabel: "Medium",

    order: 2,

    badge:
      "bg-amber-50 text-amber-700 border-amber-200",

    icon:
      "bg-amber-50 text-amber-600",

    dot:
      "bg-amber-500",

    border:
      "border-amber-200",

    accent:
      "bg-amber-500",

    text:
      "text-amber-700",

    selected:
      "border-amber-300 bg-amber-50/50",

  },

  low: {

    label: "Low Priority",

    shortLabel: "Low",

    order: 3,

    badge:
      "bg-blue-50 text-blue-700 border-blue-200",

    icon:
      "bg-blue-50 text-blue-600",

    dot:
      "bg-blue-500",

    border:
      "border-blue-200",

    accent:
      "bg-blue-500",

    text:
      "text-blue-700",

    selected:
      "border-blue-300 bg-blue-50/50",

  },

} as const;

/* =========================================================
   SECTION 04 - Category Configuration
   ========================================================= */

export const CATEGORY_CONFIG = {

  license_optimization: {

    label: "License Optimization",

    badge:
      "bg-blue-50 text-blue-700 border-blue-200",

    icon:
      "bg-blue-50 text-blue-600",

    description:
      "License allocation and subscription capacity",

  },

  adoption: {

    label: "Adoption & Engagement",

    badge:
      "bg-violet-50 text-violet-700 border-violet-200",

    icon:
      "bg-violet-50 text-violet-600",

    description:
      "Copilot adoption and engagement opportunities",

  },

  data_quality: {

    label: "Data Quality",

    badge:
      "bg-cyan-50 text-cyan-700 border-cyan-200",

    icon:
      "bg-cyan-50 text-cyan-600",

    description:
      "Reporting coverage and data availability",

  },

} as const;

/* =========================================================
   SECTION 05 - Priority Helpers
   ========================================================= */

export function getPriorityConfig(
  priority: RecommendationPriority,
) {

  return PRIORITY_CONFIG[priority];
}

export function getPriorityLabel(
  priority: RecommendationPriority,
): string {

  return PRIORITY_CONFIG[priority].label;
}

export function getPriorityOrder(
  priority: RecommendationPriority,
): number {

  return PRIORITY_CONFIG[priority].order;
}

/* =========================================================
   SECTION 06 - Category Helpers
   ========================================================= */

export function getCategoryConfig(
  category: RecommendationCategory,
) {

  return CATEGORY_CONFIG[category];
}

export function getCategoryLabel(
  category: RecommendationCategory,
): string {

  return CATEGORY_CONFIG[category].label;
}

/* =========================================================
   SECTION 07 - Number Formatting
   ========================================================= */

const numberFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 0,
  },
);

export function formatNumber(
  value: number | null | undefined,
): string {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return numberFormatter.format(value);
}

/* =========================================================
   SECTION 08 - Percentage Formatting

   Values above 100 percent are preserved because
   license overallocation can exceed capacity.
   ========================================================= */

export function formatPercentage(
  value: number | null | undefined,
  decimals = 1,
): string {

  if (
    value == null ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  const precision =
    Number.isInteger(decimals)
      ? Math.min(10, Math.max(0, decimals))
      : 1;

  return `${value.toFixed(precision)}%`;
}

/* =========================================================
   SECTION 09 - Date Formatting
   ========================================================= */

const dateFormatter = new Intl.DateTimeFormat(
  "en-GB",
  {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  },
);

export function formatDate(
  value: string | null | undefined,
): string {

  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return dateFormatter.format(date);
}

export function formatDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): string {

  if (!startDate || !endDate) {
    return "Reporting period unavailable";
  }

  const start = formatDate(startDate);
  const end = formatDate(endDate);

  if (start === "—" || end === "—") {
    return "Reporting period unavailable";
  }

  return `${start} – ${end}`;
}

/* =========================================================
   SECTION 10 - Product Name Formatting
   ========================================================= */

export function formatProductName(
  value: string | null | undefined,
): string {

  if (!value?.trim()) {
    return "—";
  }

  return value
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* =========================================================
   SECTION 11 - Evidence Labels
   ========================================================= */

const EVIDENCE_LABELS: Readonly<
  Record<string, string>
> = {

  enabled_seats:
    "Enabled Seats",

  consumed_seats:
    "Assigned Seats",

  available_seats:
    "Available Seats",

  overallocated_seats:
    "Overallocated Seats",

  utilization_percent:
    "License Utilization",

  snapshot_date:
    "Inventory Snapshot",

  reported_users:
    "Reported Copilot Users",

  active_users:
    "Active Copilot Users",

  inactive_reported_users:
    "Users Without Recorded Activity",

  adoption_percent:
    "Copilot Adoption Rate",

  report_period:
    "Reporting Period",

  report_refresh_date:
    "Report Refreshed",

};

/* =========================================================
   SECTION 12 - Evidence Label Formatting
   ========================================================= */

export function formatEvidenceLabel(
  key: string,
): string {

  const knownLabel = EVIDENCE_LABELS[key];

  if (typeof knownLabel === "string") {
    return knownLabel;
  }

  return key
    .replace(/_/g, " ")
    .replace(
      /\b\w/g,
      character => character.toUpperCase(),
    );
}

/* =========================================================
   SECTION 13 - Evidence Value Formatting
   ========================================================= */

export function formatEvidenceValue(
  key: string,
  value: RecommendationEvidenceValue | undefined,
): string {

  if (value == null) {
    return "—";
  }

  if (
    key.endsWith("_percent") &&
    typeof value === "number"
  ) {
    return formatPercentage(value);
  }

  if (
    key.endsWith("_date") &&
    typeof value === "string"
  ) {
    return formatDate(value);
  }

  if (
    key === "report_period" &&
    typeof value === "string"
  ) {

    const match = /^D(\d+)$/.exec(value);

    return match
      ? `Last ${match[1]} days`
      : value;
  }

  if (typeof value === "number") {
    return Number.isInteger(value)
      ? formatNumber(value)
      : value.toLocaleString("en-US");
  }

  return value.trim() || "—";
}

/* =========================================================
   SECTION 14 - Affected Count Formatting
   ========================================================= */

export function formatAffectedCount(
  item: RecommendationRow,
): string {

  const count = item.affected_count;

  if (
    count == null ||
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    return "Unavailable";
  }

  const formatted = formatNumber(count);

  if (item.category === "license_optimization") {

    return `${formatted} ${
      count === 1 ? "seat" : "seats"
    }`;
  }

  if (item.category === "adoption") {

    return `${formatted} ${
      count === 1 ? "user" : "users"
    }`;
  }

  return formatted;
}

/* =========================================================
   SECTION 15 - Search Normalization
   ========================================================= */

export function normalizeSearch(
  value: string,
): string {

  return value
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/* =========================================================
   SECTION 16 - Recommendation Search
   ========================================================= */

export function matchesRecommendationSearch(
  item: RecommendationRow,
  search: string,
): boolean {

  const normalizedSearch = normalizeSearch(search);

  if (!normalizedSearch) {
    return true;
  }

  const searchableValues = [

    item.title,

    item.code,

    item.productLabel ?? "",

    item.rationale,

    item.recommended_action,

    getCategoryLabel(item.category),

    getPriorityLabel(item.priority),

  ];

  const searchableText = normalizeSearch(
    searchableValues.join(" "),
  );

  return normalizedSearch
    .split(" ")
    .every(
      term => searchableText.includes(term),
    );
}

/* =========================================================
   SECTION 17 - Recommendation Filtering
   ========================================================= */

export function filterRecommendations(
  items: readonly RecommendationRow[],
  filters: RecommendationFilterState,
): RecommendationRow[] {

  return items.filter(item => {

    const matchesPriority =
      filters.priority === "all" ||
      item.priority === filters.priority;

    const matchesCategory =
      filters.category === "all" ||
      item.category === filters.category;

    const matchesSearch =
      matchesRecommendationSearch(
        item,
        filters.search,
      );

    return (
      matchesPriority &&
      matchesCategory &&
      matchesSearch
    );
  });
}

/* =========================================================
   SECTION 18 - Recommendation Sorting

   Preserve the original API response and avoid
   combining seat counts with employee counts.
   ========================================================= */

export function sortRecommendations(
  items: readonly RecommendationRow[],
  sort: RecommendationSort = "priority",
): RecommendationRow[] {

  const sorted = [...items];

  sorted.sort((first, second) => {

    if (sort === "title") {

      return first.title.localeCompare(
        second.title,
      );
    }

    if (sort === "category") {

      const categoryDifference =
        getCategoryLabel(first.category)
          .localeCompare(
            getCategoryLabel(second.category),
          );

      if (categoryDifference !== 0) {
        return categoryDifference;
      }
    }

    const priorityDifference =
      getPriorityOrder(first.priority) -
      getPriorityOrder(second.priority);

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    return first.title.localeCompare(
      second.title,
    );
  });

  return sorted;
}

/* =========================================================
   SECTION 19 - Combined Filtering and Sorting
   ========================================================= */

export function getVisibleRecommendations(
  items: readonly RecommendationRow[],
  filters: RecommendationFilterState,
): RecommendationRow[] {

  const filtered = filterRecommendations(
    items,
    filters,
  );

  return sortRecommendations(
    filtered,
    filters.sort,
  );
}

/* =========================================================
   SECTION 20 - Active Filter Detection
   ========================================================= */

export function hasActiveFilters(
  filters: RecommendationFilterState,
): boolean {

  return (
    filters.search.trim().length > 0 ||
    filters.priority !== "all" ||
    filters.category !== "all"
  );
}

/* =========================================================
   SECTION 21 - Priority Summary
   ========================================================= */

export function getPrioritySummary(
  items: readonly RecommendationRow[],
) {

  return {

    total: items.length,

    high: items.filter(
      item => item.priority === "high",
    ).length,

    medium: items.filter(
      item => item.priority === "medium",
    ).length,

    low: items.filter(
      item => item.priority === "low",
    ).length,

  };
}

/* =========================================================
   SECTION 22 - Category Summary
   ========================================================= */

export function getCategorySummary(
  items: readonly RecommendationRow[],
) {

  return {

    licenseOptimization: items.filter(
      item =>
        item.category === "license_optimization",
    ).length,

    adoption: items.filter(
      item =>
        item.category === "adoption",
    ).length,

    dataQuality: items.filter(
      item =>
        item.category === "data_quality",
    ).length,

  };
}