/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Review Queue
   ========================================================= */

import {
  ArrowUpRight,
  Check,
  ChevronRight,
  ClipboardList,
  Database,
  Inbox,
  Layers3,
  Search,
  Users,
} from "lucide-react";

import copilotLogo from
  "../../../assets/products/microsoft-copilot.svg";

import teamsLogo from
  "../../../assets/products/microsoft-teams.svg";

import type {
  RecommendationRow,
} from "../recommendations.mapper";

import {
  formatAffectedCount,
  formatNumber,
  getCategoryConfig,
  getPriorityConfig,
} from "../recommendations.utils";

/* =========================================================
   SECTION 01 - Component Properties
   ========================================================= */

interface RecommendationQueueProps {

  readonly recommendations:
    readonly RecommendationRow[];

  readonly totalCount: number;

  readonly selectedKey: string | null;

  readonly loading?: boolean;

  readonly filtersActive?: boolean;

  readonly onSelect: (
    key: string,
  ) => void;

  readonly onResetFilters?: () => void;

}

/* =========================================================
   SECTION 02 - Product Icon Properties
   ========================================================= */

interface RecommendationProductIconProps {

  readonly item: RecommendationRow;

}

/* =========================================================
   SECTION 03 - Dynamic Product Icon
   ========================================================= */

function RecommendationProductIcon({
  item,
}: RecommendationProductIconProps) {

  const product = (
    item.productLabel ??
    item.tool_name ??
    ""
  ).toLowerCase();

  const isCopilot =
    product.includes("copilot") ||
    item.code === "improve_copilot_adoption" ||
    item.code === "copilot_report_unavailable";

  const isTeams =
    product.includes("teams");

  /* Microsoft Copilot */

  if (isCopilot) {

    return (

      <div
        className="
          flex h-10 w-10
          shrink-0
          items-center justify-center
          rounded-xl
          border border-blue-100
          bg-blue-50/70
        "
      >

        <img
          src={copilotLogo}
          alt=""
          aria-hidden="true"
          className="h-6 w-6 object-contain"
        />

      </div>

    );
  }

  /* Microsoft Teams */

  if (isTeams) {

    return (

      <div
        className="
          flex h-10 w-10
          shrink-0
          items-center justify-center
          rounded-xl
          border border-violet-100
          bg-violet-50/70
        "
      >

        <img
          src={teamsLogo}
          alt=""
          aria-hidden="true"
          className="h-6 w-6 object-contain"
        />

      </div>

    );
  }

  /* Generic recommendation icon */

  const category =
    getCategoryConfig(item.category);

  const Icon =
    item.category === "data_quality"
      ? Database
      : item.category === "adoption"
        ? Users
        : Layers3;

  return (

    <div
      className={[
        "flex h-10 w-10",
        "shrink-0",
        "items-center justify-center",
        "rounded-xl",
        category.icon,
      ].join(" ")}
    >

      <Icon
        size={19}
        strokeWidth={1.8}
        aria-hidden="true"
      />

    </div>

  );
}

/* =========================================================
   SECTION 04 - Priority Badge
   ========================================================= */

function PriorityBadge({
  item,
}: RecommendationProductIconProps) {

  const priority =
    getPriorityConfig(item.priority);

  return (

    <span
      className={[
        "inline-flex shrink-0",
        "items-center gap-1.5",
        "rounded-full border",
        "px-2 py-0.5",
        "text-[10px] font-semibold",
        "leading-4",
        priority.badge,
      ].join(" ")}
    >

      <span
        aria-hidden="true"
        className={[
          "h-1.5 w-1.5 rounded-full",
          priority.dot,
        ].join(" ")}
      />

      {priority.shortLabel}

    </span>

  );
}

/* =========================================================
   SECTION 05 - Category Badge
   ========================================================= */

function CategoryBadge({
  item,
}: RecommendationProductIconProps) {

  const category =
    getCategoryConfig(item.category);

  return (

    <span
      className={[
        "inline-flex items-center",
        "rounded-md border",
        "px-2 py-0.5",
        "text-[10px]",
        "font-medium",
        "leading-4",
        category.badge,
      ].join(" ")}
    >

      {category.label}

    </span>

  );
}

/* =========================================================
   SECTION 06 - Affected Count Indicator
   ========================================================= */

function AffectedCount({
  item,
}: RecommendationProductIconProps) {

  const Icon =
    item.category === "adoption"
      ? Users
      : item.category === "data_quality"
        ? Database
        : Layers3;

  const count = formatAffectedCount(item);

  return (

    <span
      className="
        inline-flex
        items-center gap-1.5
        text-[11px]
        font-medium
        text-slate-600
      "
    >

      <Icon
        size={13}
        strokeWidth={1.8}
        aria-hidden="true"
        className="shrink-0 text-slate-400"
      />

      <span className="tabular-nums">

        {count === "Unavailable"
          ? "Impact unavailable"
          : count}

      </span>

    </span>

  );
}

/* =========================================================
   SECTION 07 - Individual Queue Card Properties
   ========================================================= */

interface RecommendationQueueCardProps {

  readonly item: RecommendationRow;

  readonly selected: boolean;

  readonly onSelect: (
    key: string,
  ) => void;

}

/* =========================================================
   SECTION 08 - Individual Recommendation Card
   ========================================================= */

function RecommendationQueueCard({
  item,
  selected,
  onSelect,
}: RecommendationQueueCardProps) {

  const priority =
    getPriorityConfig(item.priority);

  const category =
    getCategoryConfig(item.category);

  return (

    <button
      type="button"
      aria-pressed={selected}
      aria-label={[
        item.title,
        priority.label,
        category.label,
        formatAffectedCount(item),
      ].join(", ")}
      onClick={() => onSelect(item.key)}
      className={[
        "group relative block",
        "w-full min-w-0",
        "overflow-hidden",
        "rounded-xl border",
        "p-3.5",
        "text-left",
        "transition-all duration-200",
        "motion-reduce:transition-none",

        "focus-visible:outline-none",
        "focus-visible:ring-2",
        "focus-visible:ring-blue-500",
        "focus-visible:ring-offset-2",

        selected
          ? [
              "border-blue-400",
              "bg-blue-50/50",
              "shadow-sm",
              "ring-1 ring-blue-100",
            ].join(" ")
          : [
              "border-slate-200",
              "bg-white",
              "hover:border-blue-300",
              "hover:bg-slate-50/80",
              "hover:shadow-sm",
            ].join(" "),

      ].join(" ")}
    >

      {/* ===============================================
          Selected Recommendation Accent
          =============================================== */}

      {selected && (

        <span
          aria-hidden="true"
          className="
            absolute inset-y-2 left-0
            w-[3px]
            rounded-r-full
            bg-blue-600
          "
        />

      )}

      <span className="flex items-start gap-3">

        {/* Product Icon */}

        <RecommendationProductIcon item={item} />

        {/* Main Content */}

        <span className="block min-w-0 flex-1">

          {/* Priority and Selection */}

          <span
            className="
              flex flex-wrap
              items-center
              justify-between
              gap-2
            "
          >

            <PriorityBadge item={item} />

            {selected ? (

              <span
                className="
                  inline-flex
                  items-center gap-1
                  text-[10px]
                  font-semibold
                  text-blue-700
                "
              >

                <Check
                  size={12}
                  strokeWidth={2.5}
                  aria-hidden="true"
                />

                Selected

              </span>

            ) : (

              <ArrowUpRight
                size={14}
                strokeWidth={1.8}
                aria-hidden="true"
                className="
                  text-slate-300
                  transition-colors
                  group-hover:text-blue-500
                "
              />

            )}

          </span>

          {/* Recommendation Title */}

          <span
            className={[
              "mt-2 block",
              "text-[13px]",
              "font-semibold",
              "leading-5",
              "break-words",

              selected
                ? "text-blue-900"
                : "text-slate-900",

            ].join(" ")}
          >

            {item.title}

          </span>

          {/* Recommendation Rationale */}

          <span
            className="
              mt-1
              line-clamp-2
              text-[11px]
              leading-[18px]
              text-slate-500
            "
          >

            {item.rationale}

          </span>

        </span>

      </span>

      {/* ===============================================
          Card Footer
          =============================================== */}

      <span
        className={[
          "mt-3 flex flex-wrap",
          "items-center justify-between",
          "gap-2 border-t pt-2.5",

          selected
            ? "border-blue-100"
            : "border-slate-100",

        ].join(" ")}
      >

        <CategoryBadge item={item} />

        <span className="flex items-center gap-2">

          <AffectedCount item={item} />

          <ChevronRight
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className={[
              "shrink-0",
              "transition-transform",
              "group-hover:translate-x-0.5",
              "motion-reduce:transform-none",

              selected
                ? "text-blue-600"
                : "text-slate-400",

            ].join(" ")}
          />

        </span>

      </span>

    </button>

  );
}

/* =========================================================
   SECTION 09 - Loading Skeleton
   ========================================================= */

function RecommendationQueueSkeleton() {

  return (

    <div
      role="status"
      aria-label="Loading recommendations"
      className="space-y-3"
    >

      {Array.from({ length: 3 }).map((_, index) => (

        <div
          key={index}
          aria-hidden="true"
          className="
            rounded-xl
            border border-slate-200
            bg-white
            p-3.5
          "
        >

          <div
            className="
              flex items-start gap-3
              motion-safe:animate-pulse
            "
          >

            <div
              className="
                h-10 w-10
                shrink-0
                rounded-xl
                bg-slate-100
              "
            />

            <div className="flex-1 space-y-2.5">

              <div
                className="
                  h-5 w-16
                  rounded-full
                  bg-slate-100
                "
              />

              <div
                className="
                  h-4 w-4/5
                  rounded
                  bg-slate-100
                "
              />

              <div
                className="
                  h-3 w-full
                  rounded
                  bg-slate-100
                "
              />

              <div
                className="
                  h-3 w-2/3
                  rounded
                  bg-slate-100
                "
              />

            </div>

          </div>

          <div
            className="
              mt-3
              flex justify-between
              border-t border-slate-100
              pt-3
              motion-safe:animate-pulse
            "
          >

            <div
              className="
                h-5 w-24
                rounded-md
                bg-slate-100
              "
            />

            <div
              className="
                h-5 w-16
                rounded-md
                bg-slate-100
              "
            />

          </div>

        </div>

      ))}

    </div>

  );
}

/* =========================================================
   SECTION 10 - Empty Queue Properties
   ========================================================= */

interface EmptyQueueProps {

  readonly filtersActive: boolean;

  readonly onResetFilters?:
    | (() => void)
    | undefined;

}

/* =========================================================
   SECTION 11 - Empty Queue
   ========================================================= */

function EmptyQueue({
  filtersActive,
  onResetFilters,
}: EmptyQueueProps) {

  const Icon = filtersActive
    ? Search
    : Inbox;

  return (

    <div
      className="
        flex min-h-[260px]
        flex-col
        items-center justify-center
        rounded-xl
        border border-dashed
        border-slate-200
        bg-slate-50/60
        px-5 py-8
        text-center
      "
    >

      <div
        className="
          mb-4
          flex h-12 w-12
          items-center justify-center
          rounded-xl
          bg-blue-50
          text-blue-600
        "
      >

        <Icon
          size={23}
          strokeWidth={1.7}
          aria-hidden="true"
        />

      </div>

      <h3
        className="
          text-sm
          font-semibold
          text-slate-800
        "
      >

        {filtersActive
          ? "No matching recommendations"
          : "No recommendations to review"}

      </h3>

      <p
        className="
          mt-2
          max-w-xs
          text-xs
          leading-5
          text-slate-500
        "
      >

        {filtersActive
          ? "Try another search term or adjust your filters."
          : "The current report contains no recommendations."}

      </p>

      {filtersActive && onResetFilters && (

        <button
          type="button"
          onClick={onResetFilters}
          className="
            mt-4
            rounded-lg
            border border-blue-200
            bg-white
            px-4 py-2
            text-xs
            font-medium
            text-blue-700
            transition-colors
            hover:bg-blue-50
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-blue-400
          "
        >

          Clear filters

        </button>

      )}

    </div>

  );
}

/* =========================================================
   SECTION 12 - Main Recommendation Queue
   ========================================================= */

export default function RecommendationQueue({
  recommendations,
  totalCount,
  selectedKey,
  loading = false,
  filtersActive = false,
  onSelect,
  onResetFilters,
}: RecommendationQueueProps) {

  const visibleCount =
    recommendations.length;

  return (

    <section
      aria-label="Recommendation review queue"
      aria-busy={loading}
      className="
        min-w-0
        rounded-xl
        border border-slate-200
        bg-white
        shadow-sm
      "
    >

      {/* =================================================
          Review Queue Header
          ================================================= */}

      <div
        className="
          flex items-center
          justify-between
          gap-3
          border-b border-slate-100
          px-4 py-4
        "
      >

        <div className="flex min-w-0 items-center gap-3">

          <div
            className="
              flex h-9 w-9
              shrink-0
              items-center justify-center
              rounded-lg
              bg-blue-50
              text-blue-600
            "
          >

            <ClipboardList
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h2
              className="
                text-sm
                font-semibold
                text-slate-900
              "
            >

              Review Queue

            </h2>

            <p
              className="
                mt-0.5
                text-[11px]
                leading-4
                text-slate-500
              "
            >

              Select a recommendation to inspect

            </p>

          </div>

        </div>

        {!loading && (

          <span
            aria-live="polite"
            className="
              inline-flex
              shrink-0
              items-center justify-center
              rounded-full
              border border-blue-100
              bg-blue-50
              px-2.5 py-1
              text-xs
              font-semibold
              tabular-nums
              text-blue-700
            "
          >

            {formatNumber(visibleCount)}

          </span>

        )}

      </div>

      {/* =================================================
          Recommendation List
          ================================================= */}

      <div className="p-3">

        {loading ? (

          <RecommendationQueueSkeleton />

        ) : visibleCount === 0 ? (

          <EmptyQueue
            filtersActive={filtersActive}
            onResetFilters={onResetFilters}
          />

        ) : (

          <ul
            className="
              space-y-3
              lg:max-h-[650px]
              lg:overflow-y-auto
              lg:px-1
              lg:py-1
              lg:[scrollbar-width:thin]
            "
          >

            {recommendations.map(item => (

              <li key={item.key}>

                <RecommendationQueueCard
                  item={item}
                  selected={selectedKey === item.key}
                  onSelect={onSelect}
                />

              </li>

            ))}

          </ul>

        )}

      </div>

      {/* =================================================
          Queue Footer
          ================================================= */}

      {!loading && totalCount > 0 && (

        <div
          className="
            flex flex-wrap
            items-center
            justify-between
            gap-2
            border-t border-slate-100
            px-4 py-3
          "
        >

          <p
            className="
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

          </p>

          {filtersActive && onResetFilters && (

            <button
              type="button"
              onClick={onResetFilters}
              className="
                rounded
                text-[11px]
                font-medium
                text-blue-600
                hover:text-blue-800
                hover:underline
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-blue-400
              "
            >

              Clear filters

            </button>

          )}

        </div>

      )}

    </section>

  );
}