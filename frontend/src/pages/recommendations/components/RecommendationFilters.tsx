/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Search and Filters
   ========================================================= */

import {
  ArrowUpDown,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  DEFAULT_RECOMMENDATION_FILTERS,
  formatNumber,
  getCategoryLabel,
  getPriorityLabel,
  hasActiveFilters,
} from "../recommendations.utils";

import type {
  CategoryFilter,
  PriorityFilter,
  RecommendationFilterState,
  RecommendationSort,
} from "../recommendations.utils";

/* =========================================================
   SECTION 01 - Component Properties
   ========================================================= */

interface RecommendationFiltersProps {

  readonly filters: RecommendationFilterState;

  readonly totalCount: number;

  readonly visibleCount: number;

  readonly disabled?: boolean;

  readonly onSearchChange: (
    value: string,
  ) => void;

  readonly onPriorityChange: (
    value: PriorityFilter,
  ) => void;

  readonly onCategoryChange: (
    value: CategoryFilter,
  ) => void;

  readonly onSortChange: (
    value: RecommendationSort,
  ) => void;

  readonly onReset: () => void;

}

/* =========================================================
   SECTION 02 - Dropdown Option Type
   ========================================================= */

interface FilterOption<T extends string> {

  readonly value: T;

  readonly label: string;

}

/* =========================================================
   SECTION 03 - Priority Options
   ========================================================= */

const PRIORITY_OPTIONS:
  readonly FilterOption<PriorityFilter>[] = [

  {
    value: "all",
    label: "All Priorities",
  },

  {
    value: "high",
    label: "High Priority",
  },

  {
    value: "medium",
    label: "Medium Priority",
  },

  {
    value: "low",
    label: "Low Priority",
  },

];

/* =========================================================
   SECTION 04 - Category Options
   ========================================================= */

const CATEGORY_OPTIONS:
  readonly FilterOption<CategoryFilter>[] = [

  {
    value: "all",
    label: "All Categories",
  },

  {
    value: "license_optimization",
    label: "License Optimization",
  },

  {
    value: "adoption",
    label: "Adoption & Engagement",
  },

  {
    value: "data_quality",
    label: "Data Quality",
  },

];

/* =========================================================
   SECTION 05 - Sorting Options
   ========================================================= */

const SORT_OPTIONS:
  readonly FilterOption<RecommendationSort>[] = [

  {
    value: "priority",
    label: "Priority First",
  },

  {
    value: "title",
    label: "Title A–Z",
  },

  {
    value: "category",
    label: "Category",
  },

];

/* =========================================================
   SECTION 06 - Reusable Dropdown Properties
   ========================================================= */

interface FilterDropdownProps<T extends string> {

  readonly label: string;

  readonly value: T;

  readonly options: readonly FilterOption<T>[];

  readonly icon: LucideIcon;

  readonly active?: boolean;

  readonly disabled?: boolean;

  readonly onChange: (value: T) => void;

}

/* =========================================================
   SECTION 07 - Reusable Filter Dropdown
   ========================================================= */

function FilterDropdown<T extends string>({
  label,
  value,
  options,
  icon: Icon,
  active = false,
  disabled = false,
  onChange,
}: FilterDropdownProps<T>) {

  return (

    <div className="relative w-full min-w-0">

      {/* Leading Icon */}

      <Icon
        size={15}
        strokeWidth={1.8}
        aria-hidden="true"
        className={[
          "pointer-events-none",
          "absolute left-3 top-1/2",
          "-translate-y-1/2",

          active
            ? "text-blue-600"
            : "text-slate-400",

        ].join(" ")}
      />

      {/* Dropdown */}

      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={event => {

          const selected = options.find(
            option =>
              option.value === event.target.value,
          );

          if (selected) {
            onChange(selected.value);
          }

        }}
        className={[
          "h-10 w-full min-w-0",
          "appearance-none",
          "rounded-lg border",
          "pl-9 pr-8",
          "text-xs font-medium",
          "transition-colors",
          "cursor-pointer",

          "focus:outline-none",
          "focus:ring-2",
          "focus:ring-blue-100",
          "focus:border-blue-400",

          "disabled:cursor-not-allowed",
          "disabled:opacity-60",

          active
            ? "border-blue-300 bg-blue-50 text-blue-700"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",

        ].join(" ")}
      >

        {options.map(option => (

          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>

        ))}

      </select>

      {/* Dropdown Arrow */}

      <ChevronDown
        size={14}
        aria-hidden="true"
        className="
          pointer-events-none
          absolute right-3 top-1/2
          -translate-y-1/2
          text-slate-400
        "
      />

    </div>

  );
}

/* =========================================================
   SECTION 08 - Active Filter Badge Properties
   ========================================================= */

interface ActiveFilterBadgeProps {

  readonly label: string;

  readonly disabled: boolean;

  readonly onRemove: () => void;

}

/* =========================================================
   SECTION 09 - Active Filter Badge
   ========================================================= */

function ActiveFilterBadge({
  label,
  disabled,
  onRemove,
}: ActiveFilterBadgeProps) {

  return (

    <button
      type="button"
      disabled={disabled}
      onClick={onRemove}
      aria-label={`Remove filter ${label}`}
      className="
        inline-flex max-w-full
        items-center gap-1.5
        rounded-full
        border border-blue-200
        bg-blue-50
        px-2.5 py-1
        text-[11px]
        font-medium
        text-blue-700
        transition-colors
        hover:bg-blue-100
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-blue-400
        disabled:cursor-not-allowed
        disabled:opacity-60
      "
    >

      <span className="max-w-48 truncate">
        {label}
      </span>

      <X
        size={12}
        strokeWidth={2}
        aria-hidden="true"
        className="shrink-0"
      />

    </button>

  );
}

/* =========================================================
   SECTION 10 - Main Filter Component
   ========================================================= */

export default function RecommendationFilters({
  filters,
  totalCount,
  visibleCount,
  disabled = false,
  onSearchChange,
  onPriorityChange,
  onCategoryChange,
  onSortChange,
  onReset,
}: RecommendationFiltersProps) {

  /* Filter state */

  const filtering = hasActiveFilters(filters);

  const sortingChanged =
    filters.sort !==
    DEFAULT_RECOMMENDATION_FILTERS.sort;

  const canReset =
    filtering ||
    sortingChanged ||
    filters.search.length > 0;

  const hasSearch =
    filters.search.trim().length > 0;

  const activeFilterCount = [

    hasSearch,

    filters.priority !== "all",

    filters.category !== "all",

  ].filter(Boolean).length;

  return (

    <section
      aria-label="Recommendation search and filters"
      className="
        w-full
        rounded-xl
        border border-slate-200
        bg-white
        p-3.5
        shadow-sm
      "
    >

      {/* ===================================================
          Search and Filter Toolbar
          =================================================== */}

      <div
        className="
          grid grid-cols-1
          items-center
          gap-3

          sm:grid-cols-2

          xl:grid-cols-[minmax(180px,1fr)_160px_205px_150px_auto]
        "
      >

        {/* ===============================================
            Search Input
            =============================================== */}

        <div
          className="
            relative
            min-w-0
            sm:col-span-2
            xl:col-span-1
          "
        >

          <Search
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="
              pointer-events-none
              absolute left-3 top-1/2
              -translate-y-1/2
              text-slate-400
            "
          />

          <input
            type="search"
            aria-label="Search recommendations"
            placeholder="Search recommendations..."
            value={filters.search}
            disabled={disabled}
            autoComplete="off"
            maxLength={200}
            onChange={event =>
              onSearchChange(event.target.value)
            }
            onKeyDown={event => {

              if (
                event.key === "Escape" &&
                filters.search
              ) {

                event.preventDefault();

                onSearchChange("");

              }

            }}
            className="
              h-10 w-full
              rounded-lg
              border border-slate-200
              bg-slate-50/60
              pl-9 pr-9
              text-xs
              font-medium
              text-slate-800

              placeholder:text-slate-400

              transition-colors

              hover:border-slate-300

              focus:border-blue-400
              focus:bg-white
              focus:outline-none
              focus:ring-2
              focus:ring-blue-100

              disabled:cursor-not-allowed
              disabled:opacity-60

              [&::-webkit-search-cancel-button]:hidden
            "
          />

          {filters.search.length > 0 && (

            <button
              type="button"
              aria-label="Clear search"
              disabled={disabled}
              onClick={() => onSearchChange("")}
              className="
                absolute right-2 top-1/2
                flex h-6 w-6
                -translate-y-1/2
                items-center justify-center
                rounded-md
                text-slate-400
                transition-colors
                hover:bg-slate-100
                hover:text-slate-700
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-blue-400
              "
            >

              <X
                size={14}
                aria-hidden="true"
              />

            </button>

          )}

        </div>

        {/* ===============================================
            Priority Dropdown
            =============================================== */}

        <FilterDropdown<PriorityFilter>
          label="Filter by priority"
          value={filters.priority}
          options={PRIORITY_OPTIONS}
          icon={Filter}
          active={filters.priority !== "all"}
          disabled={disabled}
          onChange={onPriorityChange}
        />

        {/* ===============================================
            Category Dropdown
            =============================================== */}

        <FilterDropdown<CategoryFilter>
          label="Filter by category"
          value={filters.category}
          options={CATEGORY_OPTIONS}
          icon={SlidersHorizontal}
          active={filters.category !== "all"}
          disabled={disabled}
          onChange={onCategoryChange}
        />

        {/* ===============================================
            Sorting Dropdown
            =============================================== */}

        <FilterDropdown<RecommendationSort>
          label="Sort recommendations"
          value={filters.sort}
          options={SORT_OPTIONS}
          icon={ArrowUpDown}
          active={sortingChanged}
          disabled={disabled}
          onChange={onSortChange}
        />

        {/* ===============================================
            Reset Filters
            =============================================== */}

        <button
          type="button"
          disabled={disabled || !canReset}
          onClick={onReset}
          title="Reset search, filters and sorting"
          className="
            inline-flex h-10
            items-center justify-center
            gap-2
            whitespace-nowrap
            rounded-lg
            border border-slate-200
            bg-white
            px-3.5
            text-xs
            font-medium
            text-slate-600

            transition-colors

            hover:border-blue-200
            hover:bg-blue-50
            hover:text-blue-700

            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-blue-400

            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >

          <RotateCcw
            size={14}
            strokeWidth={1.8}
            aria-hidden="true"
          />

          Reset

        </button>

      </div>

      {/* ===================================================
          Active Filter Indicators
          =================================================== */}

      {(filtering || sortingChanged) && (

        <div
          className="
            mt-3
            flex flex-wrap
            items-center
            justify-between
            gap-3
            border-t border-slate-100
            pt-3
          "
        >

          <div
            className="
              flex min-w-0
              flex-wrap
              items-center
              gap-2
            "
          >

            {activeFilterCount > 0 && (

              <span
                className="
                  text-[11px]
                  font-medium
                  text-slate-500
                "
              >

                Active filters ({activeFilterCount})

              </span>

            )}

            {/* Search Badge */}

            {hasSearch && (

              <ActiveFilterBadge
                label={`Search "${filters.search.trim()}"`}
                disabled={disabled}
                onRemove={() =>
                  onSearchChange("")
                }
              />

            )}

            {/* Priority Badge */}

            {filters.priority !== "all" && (

              <ActiveFilterBadge
                label={getPriorityLabel(
                  filters.priority,
                )}
                disabled={disabled}
                onRemove={() =>
                  onPriorityChange("all")
                }
              />

            )}

            {/* Category Badge */}

            {filters.category !== "all" && (

              <ActiveFilterBadge
                label={getCategoryLabel(
                  filters.category,
                )}
                disabled={disabled}
                onRemove={() =>
                  onCategoryChange("all")
                }
              />

            )}

            {/* Sorting Badge */}

            {sortingChanged && (

              <ActiveFilterBadge
                label={
                  filters.sort === "title"
                    ? "Title A–Z"
                    : "Category sorting"
                }
                disabled={disabled}
                onRemove={() =>
                  onSortChange("priority")
                }
              />

            )}

          </div>

          {/* Dynamic Result Count */}

          <div
            aria-live="polite"
            className="
              shrink-0
              text-[11px]
              text-slate-500
            "
          >

            Showing{" "}

            <span className="font-semibold text-slate-800">
              {formatNumber(visibleCount)}
            </span>

            {" "}of{" "}

            <span className="font-semibold text-slate-800">
              {formatNumber(totalCount)}
            </span>

            {" "}recommendations

          </div>

        </div>

      )}

    </section>

  );
}