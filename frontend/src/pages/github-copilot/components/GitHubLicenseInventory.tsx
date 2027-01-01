import {
  useMemo,
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  Filter,
  Info,
  RotateCcw,
  Search,
  UserRound,
  Users,
  X,
} from "lucide-react";

import type {
  GitHubLicenseDeveloper,
  GitHubLicensePendingCancellation,
} from "../../../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - Component Props
// ============================================================

export interface GitHubLicenseInventoryProps {

  developers: GitHubLicenseDeveloper[];

  pendingCancellations:
    GitHubLicensePendingCancellation[];

  referenceDate?: string | null;

  reportingDays?: number | null;

  isRefreshing?: boolean;

  onViewDeveloper: (
    developer: GitHubLicenseDeveloper,
  ) => void;

}


// ============================================================
// SECTION 02 - Internal Types
// ============================================================

type SortField =
  | "github_login"
  | "license_plan"
  | "license_created_at"
  | "license_age_days"
  | "license_last_activity_at"
  | "active_days"
  | "inactive_days"
  | "activity_status";


type SortDirection = "asc" | "desc";


type ActivityFilter =
  | "all"
  | "active"
  | "no_usage_records"
  | "other";


type InactivityFilter =
  | "all"
  | "recently_active"
  | "moderately_active"
  | "low_activity"
  | "inactive"
  | "prolonged_inactivity"
  | "unknown";


type CancellationFilter =
  | "all"
  | "scheduled"
  | "none"
  | "past_due";


interface SortState {

  field: SortField;

  direction: SortDirection;

}


interface SortableHeaderProps {

  label: string;

  field: SortField;

  sort: SortState;

  onSort: (field: SortField) => void;

  align?: "left" | "center";

}


interface CancellationPanelProps {

  cancellations:
    GitHubLicensePendingCancellation[];

  developers: GitHubLicenseDeveloper[];

  referenceDate: string | null;

  onViewDeveloper: (
    developer: GitHubLicenseDeveloper,
  ) => void;

}


interface DeveloperIdentityProps {

  developer: GitHubLicenseDeveloper;

  onViewDeveloper: (
    developer: GitHubLicenseDeveloper,
  ) => void;

}


interface ActivityBadgeProps {

  developer: GitHubLicenseDeveloper;

}


// ============================================================
// SECTION 03 - Constants
// ============================================================

const PAGE_SIZE_OPTIONS = [
  10,
  25,
  50,
] as const;


const DEFAULT_SORT: SortState = {

  field: "github_login",

  direction: "asc",

};


const SELECT_CLASS_NAME = [

  "h-10 min-w-0 rounded-lg",

  "border border-slate-200",

  "bg-white px-3",

  "text-sm text-slate-700",

  "outline-none transition-colors",

  "hover:border-slate-300",

  "focus:border-teal-500",

  "focus:ring-2 focus:ring-teal-100",

].join(" ");


const TABLE_CELL_CLASS_NAME = [

  "whitespace-nowrap px-4 py-4",

  "text-sm text-slate-600",

].join(" ");


const AVATAR_COLORS = [

  "bg-blue-50 text-blue-700",

  "bg-teal-50 text-teal-700",

  "bg-violet-50 text-violet-700",

  "bg-indigo-50 text-indigo-700",

  "bg-cyan-50 text-cyan-700",

  "bg-emerald-50 text-emerald-700",

];


// ============================================================
// SECTION 04 - Formatting Helpers
// ============================================================

const numberFormatter = new Intl.NumberFormat(
  "en-US",
);


function formatCount(
  value: number | null | undefined,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return numberFormatter.format(value);

}


function formatDate(
  value: string | null | undefined,
): string {

  if (!value) {
    return "—";
  }

  let normalized = value;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {

    normalized = `${value}T00:00:00Z`;

  } else if (
    !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  ) {

    normalized = `${value}Z`;

  }

  const parsed = new Date(normalized);

  if (!Number.isFinite(parsed.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(parsed);

}


function formatDays(
  days: number | null,
): string {

  if (days === null) {
    return "—";
  }

  if (days === 1) {
    return "1 day";
  }

  return `${formatCount(days)} days`;

}


function formatPlan(
  plan: string,
): string {

  if (!plan || plan === "unknown") {
    return "Unknown";
  }

  return plan
    .replace(/[_-]/g, " ")
    .replace(
      /\b\w/g,
      (character) => character.toUpperCase(),
    );

}


function getInitials(
  username: string,
): string {

  const parts = username
    .split(/[-_.\s]+/)
    .filter(Boolean);

  if (parts.length >= 2) {

    return (
      (parts[0]?.[0] ?? "") +
      (parts[1]?.[0] ?? "")
    ).toUpperCase();

  }

  return username.slice(0, 2).toUpperCase();

}


function getAvatarColor(
  username: string,
): string {

  let hash = 0;

  for (const character of username) {

    hash = (
      hash * 31 +
      character.charCodeAt(0)
    ) >>> 0;

  }

  return (
    AVATAR_COLORS[hash % AVATAR_COLORS.length] ??
    "bg-blue-50 text-blue-700"
  );

}


function getRemainingDaysLabel(
  days: number,
): string {

  if (days === 0) {
    return "On inventory date";
  }

  if (days === 1) {
    return "1 day remaining";
  }

  return `${formatCount(days)} days remaining`;

}


function getInactivityColor(
  days: number | null,
): string {

  if (days === null) {
    return "text-slate-400";
  }

  if (days <= 7) {
    return "text-emerald-600";
  }

  if (days <= 14) {
    return "text-blue-600";
  }

  if (days <= 30) {
    return "text-amber-600";
  }

  if (days <= 60) {
    return "text-orange-600";
  }

  return "text-rose-600";

}


// ============================================================
// SECTION 05 - Sorting Helpers
// ============================================================

function getSortValue(
  developer: GitHubLicenseDeveloper,
  field: SortField,
): string | number | null {

  const value = developer[field];

  if (
    field === "license_created_at" ||
    field === "license_last_activity_at"
  ) {

    if (typeof value !== "string") {
      return null;
    }

    const normalized =
      /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
        ? value
        : `${value}Z`;

    const timestamp = Date.parse(normalized);

    return Number.isFinite(timestamp)
      ? timestamp
      : null;

  }

  return value;

}


function compareDevelopers(
  first: GitHubLicenseDeveloper,
  second: GitHubLicenseDeveloper,
  sort: SortState,
): number {

  const firstValue = getSortValue(
    first,
    sort.field,
  );

  const secondValue = getSortValue(
    second,
    sort.field,
  );

  if (
    firstValue === null &&
    secondValue === null
  ) {

    return first.github_login.localeCompare(
      second.github_login,
    );

  }

  if (firstValue === null) {
    return 1;
  }

  if (secondValue === null) {
    return -1;
  }

  let comparison = 0;

  if (
    typeof firstValue === "number" &&
    typeof secondValue === "number"
  ) {

    comparison = firstValue - secondValue;

  } else {

    comparison = String(firstValue).localeCompare(
      String(secondValue),
      undefined,
      {
        numeric: true,
        sensitivity: "base",
      },
    );

  }

  if (comparison === 0) {

    return first.github_login.localeCompare(
      second.github_login,
    );

  }

  return sort.direction === "asc"
    ? comparison
    : -comparison;

}


// ============================================================
// SECTION 06 - Sortable Table Header
// ============================================================

function SortableHeader({

  label,

  field,

  sort,

  onSort,

  align = "left",

}: SortableHeaderProps) {

  const selected = sort.field === field;

  const Icon = selected
    ? sort.direction === "asc"
      ? ArrowUp
      : ArrowDown
    : ArrowUpDown;

  return (

    <th
      scope="col"
      aria-sort={
        selected
          ? sort.direction === "asc"
            ? "ascending"
            : "descending"
          : "none"
      }
      className={[
        "whitespace-nowrap px-4 py-3",
        align === "center"
          ? "text-center"
          : "text-left",
      ].join(" ")}
    >

      <button
        type="button"
        onClick={() => onSort(field)}
        className={[
          "inline-flex items-center gap-1.5",
          "rounded text-xs font-semibold",
          "transition-colors",
          "hover:text-teal-700",
          "focus-visible:outline-none",
          "focus-visible:ring-2",
          "focus-visible:ring-teal-500",
          selected
            ? "text-teal-700"
            : "text-slate-600",
        ].join(" ")}
      >

        {label}

        <Icon
          size={13}
          className={
            selected
              ? "text-teal-600"
              : "text-slate-400"
          }
          aria-hidden="true"
        />

      </button>

    </th>

  );

}


// ============================================================
// SECTION 07 - Developer Identity
// ============================================================

function DeveloperIdentity({

  developer,

  onViewDeveloper,

}: DeveloperIdentityProps) {

  return (

    <button
      type="button"
      onClick={() => onViewDeveloper(developer)}
      className={[
        "group flex items-center gap-3",
        "rounded-lg text-left",
        "focus-visible:outline-none",
        "focus-visible:ring-2",
        "focus-visible:ring-teal-500",
      ].join(" ")}
      aria-label={
        `View developer profile for ${developer.github_login}`
      }
    >

      <span
        className={[
          "flex h-9 w-9 shrink-0",
          "items-center justify-center",
          "rounded-full text-xs font-semibold",
          getAvatarColor(developer.github_login),
        ].join(" ")}
        aria-hidden="true"
      >

        {getInitials(developer.github_login)}

      </span>

      <span className="min-w-0">

        <span
          className={[
            "block max-w-[220px] truncate",
            "text-sm font-semibold text-slate-900",
            "transition-colors group-hover:text-teal-700",
          ].join(" ")}
          title={developer.github_login}
        >

          {developer.github_login}

        </span>

        {developer.pending_cancellation ? (

          <span
            className={[
              "mt-1 flex items-center gap-1",
              "text-[11px] font-medium text-rose-600",
            ].join(" ")}
          >

            <CalendarClock
              size={12}
              aria-hidden="true"
            />

            Cancellation scheduled

          </span>

        ) : (

          <span
            className={[
              "mt-1 block max-w-[200px] truncate",
              "text-xs text-slate-500",
            ].join(" ")}
            title={
              developer.last_activity_editor ??
              undefined
            }
          >

            {developer.last_activity_editor ??
              "Editor unavailable"}

          </span>

        )}

      </span>

    </button>

  );

}


// ============================================================
// SECTION 08 - Activity Status Badge
// ============================================================

function ActivityBadge({

  developer,

}: ActivityBadgeProps) {

  if (developer.is_active) {

    return (

      <span
        className={[
          "inline-flex items-center gap-1.5",
          "rounded-full border border-emerald-100",
          "bg-emerald-50 px-2.5 py-1",
          "text-xs font-medium text-emerald-700",
        ].join(" ")}
      >

        <span
          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
          aria-hidden="true"
        />

        Active

      </span>

    );

  }

  if (!developer.has_usage_records) {

    return (

      <span
        className={[
          "inline-flex items-center gap-1.5",
          "rounded-full border border-amber-100",
          "bg-amber-50 px-2.5 py-1",
          "text-xs font-medium text-amber-700",
        ].join(" ")}
        title="No usage records were available for this reporting period."
      >

        <span
          className="h-1.5 w-1.5 rounded-full bg-amber-500"
          aria-hidden="true"
        />

        No usage records

      </span>

    );

  }

  return (

    <span
      className={[
        "inline-flex items-center gap-1.5",
        "rounded-full border border-slate-200",
        "bg-slate-100 px-2.5 py-1",
        "text-xs font-medium text-slate-600",
      ].join(" ")}
    >

      <span
        className="h-1.5 w-1.5 rounded-full bg-slate-400"
        aria-hidden="true"
      />

      {developer.activity_status
        .replace(/_/g, " ")
        .replace(
          /^\w/,
          (character) => character.toUpperCase(),
        )}

    </span>

  );

}


// ============================================================
// SECTION 09 - License Plan Badge
// ============================================================

function LicensePlanBadge({
  plan,
}: {
  plan: string;
}) {

  const styles =
    plan.toLowerCase() === "enterprise"
      ? "border-violet-100 bg-violet-50 text-violet-700"
      : plan.toLowerCase() === "business"
        ? "border-blue-100 bg-blue-50 text-blue-700"
        : "border-slate-200 bg-slate-50 text-slate-600";

  return (

    <span
      className={[
        "inline-flex items-center rounded-md",
        "border px-2.5 py-1",
        "text-xs font-medium",
        styles,
      ].join(" ")}
    >

      {formatPlan(plan)}

    </span>

  );

}


// ============================================================
// SECTION 10 - Active Days Indicator
// ============================================================

interface ActiveDaysIndicatorProps {

  activeDays: number;

  reportingDays: number;

  hasUsageRecords: boolean;

}


function ActiveDaysIndicator({

  activeDays,

  reportingDays,

  hasUsageRecords,

}: ActiveDaysIndicatorProps) {

  if (!hasUsageRecords) {

    return (

      <span
        className="text-xs text-slate-400"
        title="No usage records available."
      >

        Unavailable

      </span>

    );

  }

  const percentage =
    reportingDays > 0
      ? Math.min(
          100,
          (activeDays / reportingDays) * 100,
        )
      : 0;

  return (

    <div className="mx-auto w-[88px]">

      <div
        className={[
          "flex items-center justify-center",
          "gap-1 text-xs tabular-nums",
        ].join(" ")}
      >

        <span className="font-semibold text-slate-900">

          {activeDays}

        </span>

        <span className="text-slate-400">

          / {reportingDays}

        </span>

      </div>

      <div
        className={[
          "mt-1.5 h-1.5 overflow-hidden",
          "rounded-full bg-slate-100",
        ].join(" ")}
        role="progressbar"
        aria-label="Observed active days"
        aria-valuemin={0}
        aria-valuemax={reportingDays}
        aria-valuenow={activeDays}
      >

        <div
          className={[
            "h-full rounded-full bg-teal-500",
            "transition-all duration-300",
          ].join(" ")}
          style={{
            width: `${percentage}%`,
          }}
        />

      </div>

    </div>

  );

}


// ============================================================
// SECTION 11 - Upcoming Cancellation Panel
// ============================================================

function CancellationPanel({

  cancellations,

  developers,

  referenceDate,

  onViewDeveloper,

}: CancellationPanelProps) {

  const [expanded, setExpanded] = useState(true);

  const developerMap = useMemo(

    () =>
      new Map(
        developers.map(
          (developer) => [
            developer.github_user_id,
            developer,
          ] as const,
        ),
      ),

    [developers],

  );

  if (cancellations.length === 0) {

    return (

      <section
        className={[
          "flex items-center gap-3",
          "rounded-xl border border-emerald-100",
          "bg-emerald-50/60 px-5 py-4",
        ].join(" ")}
      >

        <CalendarClock
          size={20}
          className="shrink-0 text-emerald-600"
          aria-hidden="true"
        />

        <div>

          <h3 className="text-sm font-semibold text-emerald-900">

            No Scheduled Cancellations

          </h3>

          <p className="mt-1 text-xs text-emerald-700">

            No assigned licenses have an upcoming cancellation
            in the current inventory.

          </p>

        </div>

      </section>

    );

  }

  return (

    <section
      className={[
        "overflow-hidden rounded-2xl",
        "border border-amber-200",
        "bg-white shadow-sm",
      ].join(" ")}
    >

      {/* Cancellation header */}

      <button
        type="button"
        onClick={() => setExpanded(
          (previous) => !previous,
        )}
        aria-expanded={expanded}
        className={[
          "flex w-full items-center justify-between",
          "gap-4 bg-amber-50/70",
          "px-5 py-5 text-left",
          "transition-colors hover:bg-amber-50",
          "focus-visible:outline-none",
          "focus-visible:ring-2",
          "focus-visible:ring-inset",
          "focus-visible:ring-amber-500",
        ].join(" ")}
      >

        <span className="flex min-w-0 items-center gap-3">

          <span
            className={[
              "flex h-11 w-11 shrink-0",
              "items-center justify-center",
              "rounded-xl bg-amber-100",
              "text-amber-600",
            ].join(" ")}
          >

            <CalendarClock
              size={22}
              aria-hidden="true"
            />

          </span>

          <span className="min-w-0">

            <span className="flex flex-wrap items-center gap-2">

              <span className="text-base font-semibold text-slate-900">

                Upcoming License Cancellations

              </span>

              <span
                className={[
                  "rounded-full bg-amber-100",
                  "px-2.5 py-1 text-xs",
                  "font-semibold text-amber-800",
                ].join(" ")}
              >

                {formatCount(cancellations.length)} scheduled

              </span>

            </span>

            <span className="mt-1 block text-xs leading-5 text-slate-600">

              Review licenses scheduled for cancellation
              as of {formatDate(referenceDate)}.

            </span>

          </span>

        </span>

        <ChevronDown
          size={20}
          className={[
            "shrink-0 text-slate-500",
            "transition-transform duration-200",
            expanded ? "rotate-180" : "",
          ].join(" ")}
          aria-hidden="true"
        />

      </button>

      {/* Cancellation table */}

      {expanded && (

        <div>

          <div className="overflow-x-auto">

            <table className="w-full min-w-[850px]">

              <thead className="border-b border-slate-100 bg-slate-50">

                <tr>

                  {[
                    "Developer",
                    "License Plan",
                    "Last Activity",
                    "Cancellation Date",
                    "Remaining Time",
                    "Action",
                  ].map((label) => (

                    <th
                      key={label}
                      scope="col"
                      className={[
                        "whitespace-nowrap px-5 py-3",
                        "text-left text-xs",
                        "font-semibold text-slate-600",
                      ].join(" ")}
                    >

                      {label}

                    </th>

                  ))}

                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {cancellations.map((item) => {

                  const developer = developerMap.get(
                    item.github_user_id,
                  );

                  return (

                    <tr
                      key={item.github_user_id}
                      className="transition-colors hover:bg-amber-50/30"
                    >

                      <td className="whitespace-nowrap px-5 py-4">

                        {developer ? (

                          <DeveloperIdentity
                            developer={developer}
                            onViewDeveloper={onViewDeveloper}
                          />

                        ) : (

                          <span className="text-sm font-medium text-slate-900">

                            {item.github_login}

                          </span>

                        )}

                      </td>

                      <td className="whitespace-nowrap px-5 py-4">

                        <LicensePlanBadge
                          plan={item.license_plan}
                        />

                      </td>

                      <td
                        className={[
                          "whitespace-nowrap px-5 py-4",
                          "text-sm text-slate-600",
                        ].join(" ")}
                      >

                        {formatDate(
                          item.license_last_activity_at,
                        )}

                      </td>

                      <td
                        className={[
                          "whitespace-nowrap px-5 py-4",
                          "text-sm font-semibold",
                          "text-slate-900",
                        ].join(" ")}
                      >

                        {formatDate(
                          item.pending_cancellation_date,
                        )}

                      </td>

                      <td className="whitespace-nowrap px-5 py-4">

                        <span
                          className={[
                            "inline-flex items-center gap-1.5",
                            "rounded-full px-2.5 py-1",
                            "text-xs font-medium",
                            item.days_until_cancellation <= 7
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700",
                          ].join(" ")}
                        >

                          <CircleAlert
                            size={13}
                            aria-hidden="true"
                          />

                          {getRemainingDaysLabel(
                            item.days_until_cancellation,
                          )}

                        </span>

                      </td>

                      <td className="whitespace-nowrap px-5 py-4">

                        {developer && (

                          <button
                            type="button"
                            onClick={() =>
                              onViewDeveloper(developer)
                            }
                            className={[
                              "inline-flex items-center gap-1.5",
                              "rounded-md px-2 py-1",
                              "text-xs font-semibold",
                              "text-teal-700",
                              "transition-colors",
                              "hover:bg-teal-50",
                            ].join(" ")}
                          >

                            View profile

                            <ExternalLink
                              size={14}
                              aria-hidden="true"
                            />

                          </button>

                        )}

                      </td>

                    </tr>

                  );

                })}

              </tbody>

            </table>

          </div>

          <div
            className={[
              "flex items-start gap-2",
              "border-t border-slate-100",
              "px-5 py-4",
            ].join(" ")}
          >

            <Info
              size={15}
              className="mt-0.5 shrink-0 text-slate-400"
              aria-hidden="true"
            />

            <p className="text-xs leading-5 text-slate-500">

              Remaining time is calculated from the synchronized
              inventory date. Scheduled cancellations are managed
              through GitHub.

            </p>

          </div>

        </div>

      )}

    </section>

  );

}


// ============================================================
// SECTION 12 - Main License Inventory Component
// ============================================================

export function GitHubLicenseInventory({

  developers,

  pendingCancellations,

  referenceDate = null,

  reportingDays = 28,

  isRefreshing = false,

  onViewDeveloper,

}: GitHubLicenseInventoryProps) {

  // ----------------------------------------------------------
  // Local state
  // ----------------------------------------------------------

  const [search, setSearch] = useState("");

  const [planFilter, setPlanFilter] =
    useState("all");

  const [activityFilter, setActivityFilter] =
    useState<ActivityFilter>("all");

  const [inactivityFilter, setInactivityFilter] =
    useState<InactivityFilter>("all");

  const [
    cancellationFilter,
    setCancellationFilter,
  ] = useState<CancellationFilter>("all");

  const [sort, setSort] =
    useState<SortState>(DEFAULT_SORT);

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(10);


  const periodDays = reportingDays ?? 28;


  // ----------------------------------------------------------
  // Available license plans
  // ----------------------------------------------------------

  const availablePlans = useMemo(

    () =>
      [
        ...new Set(
          developers.map(
            (developer) => developer.license_plan,
          ),
        ),
      ].sort(),

    [developers],

  );


  // ----------------------------------------------------------
  // Filter state
  // ----------------------------------------------------------

  const hasActiveFilters = (

    search.trim().length > 0 ||

    planFilter !== "all" ||

    activityFilter !== "all" ||

    inactivityFilter !== "all" ||

    cancellationFilter !== "all"

  );


  const activeFilterCount = [

    search.trim().length > 0,

    planFilter !== "all",

    activityFilter !== "all",

    inactivityFilter !== "all",

    cancellationFilter !== "all",

  ].filter(Boolean).length;


  // ----------------------------------------------------------
  // Developer filtering
  // ----------------------------------------------------------

  const filteredDevelopers = useMemo(() => {

    const normalizedSearch = search
      .trim()
      .toLowerCase();

    return developers.filter((developer) => {

      if (
        normalizedSearch &&
        !developer.github_login
          .toLowerCase()
          .includes(normalizedSearch)
      ) {

        return false;

      }

      if (
        planFilter !== "all" &&
        developer.license_plan !== planFilter
      ) {

        return false;

      }

      if (
        activityFilter === "active" &&
        !developer.is_active
      ) {

        return false;

      }

      if (
        activityFilter === "no_usage_records" &&
        developer.has_usage_records
      ) {

        return false;

      }

      if (
        activityFilter === "other" &&
        (
          developer.is_active ||
          !developer.has_usage_records
        )
      ) {

        return false;

      }

      if (
        inactivityFilter !== "all" &&
        developer.inactivity_status !== inactivityFilter
      ) {

        return false;

      }

      if (
        cancellationFilter !== "all" &&
        developer.cancellation_status !== cancellationFilter
      ) {

        return false;

      }

      return true;

    });

  }, [
    developers,
    search,
    planFilter,
    activityFilter,
    inactivityFilter,
    cancellationFilter,
  ]);


  // ----------------------------------------------------------
  // Developer sorting
  // ----------------------------------------------------------

  const sortedDevelopers = useMemo(

    () =>
      [...filteredDevelopers].sort(
        (first, second) =>
          compareDevelopers(
            first,
            second,
            sort,
          ),
      ),

    [
      filteredDevelopers,
      sort,
    ],

  );


  function handleSort(field: SortField): void {

    setSort((previous) => ({

      field,

      direction:
        previous.field === field &&
        previous.direction === "asc"
          ? "desc"
          : "asc",

    }));

    setPage(1);

  }


  // ----------------------------------------------------------
  // Pagination
  // ----------------------------------------------------------

  const totalResults = sortedDevelopers.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalResults / pageSize),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const startIndex =
    (currentPage - 1) * pageSize;

  const endIndex = Math.min(
    startIndex + pageSize,
    totalResults,
  );

  const paginatedDevelopers = useMemo(

    () =>
      sortedDevelopers.slice(
        startIndex,
        endIndex,
      ),

    [
      sortedDevelopers,
      startIndex,
      endIndex,
    ],

  );


  // ----------------------------------------------------------
  // Filter reset
  // ----------------------------------------------------------

  function resetFilters(): void {

    setSearch("");

    setPlanFilter("all");

    setActivityFilter("all");

    setInactivityFilter("all");

    setCancellationFilter("all");

    setSort(DEFAULT_SORT);

    setPage(1);

  }


  return (

    <section
      className="space-y-5"
      aria-label="GitHub Copilot developer license inventory"
      aria-busy={isRefreshing}
    >

      {/* ====================================================
          Upcoming cancellations
          ==================================================== */}

      <CancellationPanel
        cancellations={pendingCancellations}
        developers={developers}
        referenceDate={referenceDate}
        onViewDeveloper={onViewDeveloper}
      />


      {/* ====================================================
          Developer inventory
          ==================================================== */}

      <div
        className={[
          "min-w-0 overflow-hidden",
          "rounded-2xl border border-slate-200",
          "bg-white shadow-sm",
        ].join(" ")}
      >

        {/* Inventory heading */}

        <div className="px-5 pt-6 sm:px-6">

          <div
            className={[
              "flex flex-col justify-between gap-4",
              "sm:flex-row sm:items-center",
            ].join(" ")}
          >

            <div className="flex items-start gap-3">

              <div
                className={[
                  "flex h-11 w-11 shrink-0",
                  "items-center justify-center",
                  "rounded-xl bg-blue-50 text-blue-600",
                ].join(" ")}
              >

                <Users
                  size={22}
                  aria-hidden="true"
                />

              </div>

              <div>

                <div className="flex flex-wrap items-center gap-2">

                  <h3 className="text-lg font-semibold text-slate-900">

                    Developer License Inventory

                  </h3>

                  <span
                    className={[
                      "rounded-full bg-blue-50",
                      "px-2.5 py-1 text-xs",
                      "font-semibold text-blue-700",
                    ].join(" ")}
                  >

                    {formatCount(developers.length)} licenses

                  </span>

                </div>

                <p className="mt-1 text-xs leading-5 text-slate-500">

                  Review license assignments, active days,
                  last activity and cancellation status.

                </p>

              </div>

            </div>

            {hasActiveFilters && (

              <button
                type="button"
                onClick={resetFilters}
                className={[
                  "inline-flex w-fit shrink-0",
                  "items-center gap-2 rounded-lg",
                  "border border-slate-200",
                  "bg-white px-3 py-2",
                  "text-sm font-medium text-slate-600",
                  "transition-colors hover:bg-slate-50",
                ].join(" ")}
              >

                <RotateCcw
                  size={15}
                  aria-hidden="true"
                />

                Reset filters

                <span
                  className={[
                    "rounded-full bg-slate-100",
                    "px-1.5 py-0.5 text-xs",
                  ].join(" ")}
                >

                  {activeFilterCount}

                </span>

              </button>

            )}

          </div>


          {/* ==================================================
              Search and filter controls
              ================================================== */}

          <div
            className={[
              "mt-6 grid grid-cols-1 gap-3",
              "sm:grid-cols-2 lg:grid-cols-3",
              "2xl:grid-cols-6",
            ].join(" ")}
          >

            {/* Developer search */}

            <div
              className={[
                "relative sm:col-span-2",
                "lg:col-span-2 2xl:col-span-2",
              ].join(" ")}
            >

              <Search
                size={17}
                className={[
                  "pointer-events-none absolute left-3",
                  "top-1/2 -translate-y-1/2",
                  "text-slate-400",
                ].join(" ")}
                aria-hidden="true"
              />

              <input
                type="search"
                value={search}
                maxLength={100}
                autoComplete="off"
                aria-label="Search GitHub username"
                placeholder="Search GitHub username..."
                onChange={(event) => {

                  setSearch(event.target.value);

                  setPage(1);

                }}
                className={[
                  "h-10 w-full rounded-lg",
                  "border border-slate-200",
                  "bg-white pl-10 pr-10",
                  "text-sm text-slate-800",
                  "placeholder:text-slate-400",
                  "outline-none transition-colors",
                  "focus:border-teal-500",
                  "focus:ring-2 focus:ring-teal-100",
                  "[&::-webkit-search-cancel-button]:hidden",
                ].join(" ")}
              />

              {search && (

                <button
                  type="button"
                  aria-label="Clear username search"
                  onClick={() => {

                    setSearch("");

                    setPage(1);

                  }}
                  className={[
                    "absolute right-3 top-1/2",
                    "-translate-y-1/2 rounded",
                    "text-slate-400 hover:text-slate-700",
                  ].join(" ")}
                >

                  <X
                    size={16}
                    aria-hidden="true"
                  />

                </button>

              )}

            </div>


            {/* License plan filter */}

            <select
              aria-label="Filter by license plan"
              value={planFilter}
              onChange={(event) => {

                setPlanFilter(event.target.value);

                setPage(1);

              }}
              className={SELECT_CLASS_NAME}
            >

              <option value="all">

                All plans

              </option>

              {availablePlans.map((plan) => (

                <option
                  key={plan}
                  value={plan}
                >

                  {formatPlan(plan)}

                </option>

              ))}

            </select>


            {/* Activity filter */}

            <select
              aria-label="Filter by activity status"
              value={activityFilter}
              onChange={(event) => {

                setActivityFilter(
                  event.target.value as ActivityFilter,
                );

                setPage(1);

              }}
              className={SELECT_CLASS_NAME}
            >

              <option value="all">
                All activity
              </option>

              <option value="active">
                Active
              </option>

              <option value="no_usage_records">
                No usage records
              </option>

              <option value="other">
                Other activity
              </option>

            </select>


            {/* Inactivity filter */}

            <select
              aria-label="Filter by inactivity duration"
              value={inactivityFilter}
              onChange={(event) => {

                setInactivityFilter(
                  event.target.value as InactivityFilter,
                );

                setPage(1);

              }}
              className={SELECT_CLASS_NAME}
            >

              <option value="all">
                All inactivity
              </option>

              <option value="recently_active">
                0–7 days
              </option>

              <option value="moderately_active">
                8–14 days
              </option>

              <option value="low_activity">
                15–30 days
              </option>

              <option value="inactive">
                31–60 days
              </option>

              <option value="prolonged_inactivity">
                61+ days
              </option>

              <option value="unknown">
                Unknown
              </option>

            </select>


            {/* Cancellation filter */}

            <select
              aria-label="Filter by cancellation status"
              value={cancellationFilter}
              onChange={(event) => {

                setCancellationFilter(
                  event.target.value as CancellationFilter,
                );

                setPage(1);

              }}
              className={SELECT_CLASS_NAME}
            >

              <option value="all">
                All cancellations
              </option>

              <option value="scheduled">
                Scheduled
              </option>

              <option value="none">
                No cancellation
              </option>

              <option value="past_due">
                Past due
              </option>

            </select>

          </div>


          {/* Filter summary */}

          <div
            className={[
              "mt-4 flex flex-wrap items-center",
              "justify-between gap-2 pb-4",
            ].join(" ")}
          >

            <div
              className="flex items-center gap-2"
              aria-live="polite"
            >

              <Filter
                size={14}
                className="text-slate-400"
                aria-hidden="true"
              />

              <span className="text-xs text-slate-500">

                Showing{" "}

                <span className="font-semibold text-slate-700">

                  {formatCount(totalResults)}

                </span>

                {" "}of{" "}

                <span className="font-semibold text-slate-700">

                  {formatCount(developers.length)}

                </span>

                {" "}developers

              </span>

            </div>

            <span className="text-xs text-slate-500">

              Activity period: {periodDays} days

            </span>

          </div>

        </div>


        {/* ==================================================
            Developer license table
            ================================================== */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1200px]">

            <thead
              className={[
                "border-y border-slate-200",
                "bg-slate-50",
              ].join(" ")}
            >

              <tr>

                <SortableHeader
                  label="Developer"
                  field="github_login"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="License Plan"
                  field="license_plan"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="Assigned Date"
                  field="license_created_at"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="License Age"
                  field="license_age_days"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="Last Activity"
                  field="license_last_activity_at"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="Active Days"
                  field="active_days"
                  sort={sort}
                  onSort={handleSort}
                  align="center"
                />

                <SortableHeader
                  label="Inactive Days"
                  field="inactive_days"
                  sort={sort}
                  onSort={handleSort}
                />

                <SortableHeader
                  label="Usage Status"
                  field="activity_status"
                  sort={sort}
                  onSort={handleSort}
                />

                <th
                  scope="col"
                  className={[
                    "whitespace-nowrap px-4 py-3",
                    "text-center text-xs",
                    "font-semibold text-slate-600",
                  ].join(" ")}
                >

                  Action

                </th>

              </tr>

            </thead>


            <tbody className="divide-y divide-slate-100">

              {paginatedDevelopers.map((developer) => (

                <tr
                  key={developer.github_user_id}
                  className={[
                    "transition-colors",
                    "hover:bg-slate-50/80",
                  ].join(" ")}
                >

                  {/* Developer */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <DeveloperIdentity
                      developer={developer}
                      onViewDeveloper={onViewDeveloper}
                    />

                  </td>


                  {/* License plan */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <LicensePlanBadge
                      plan={developer.license_plan}
                    />

                  </td>


                  {/* Assigned date */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    {formatDate(
                      developer.license_created_at,
                    )}

                  </td>


                  {/* License age */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <span className="tabular-nums">

                      {formatDays(
                        developer.license_age_days,
                      )}

                    </span>

                  </td>


                  {/* Last activity */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    {developer.license_last_activity_at ? (

                      formatDate(
                        developer.license_last_activity_at,
                      )

                    ) : (

                      <span className="text-xs text-slate-400">

                        Not recorded

                      </span>

                    )}

                  </td>


                  {/* Active days */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <ActiveDaysIndicator
                      activeDays={developer.active_days}
                      reportingDays={periodDays}
                      hasUsageRecords={
                        developer.has_usage_records
                      }
                    />

                  </td>


                  {/* Inactive days */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <span
                      className={[
                        "font-medium tabular-nums",
                        getInactivityColor(
                          developer.inactive_days,
                        ),
                      ].join(" ")}
                    >

                      {formatDays(
                        developer.inactive_days,
                      )}

                    </span>

                  </td>


                  {/* Usage status */}

                  <td className={TABLE_CELL_CLASS_NAME}>

                    <ActivityBadge
                      developer={developer}
                    />

                  </td>


                  {/* Developer profile */}

                  <td
                    className={[
                      TABLE_CELL_CLASS_NAME,
                      "text-center",
                    ].join(" ")}
                  >

                    <button
                      type="button"
                      onClick={() =>
                        onViewDeveloper(developer)
                      }
                      title="View developer profile"
                      aria-label={
                        `Open profile for ${developer.github_login}`
                      }
                      className={[
                        "inline-flex h-9 w-9",
                        "items-center justify-center",
                        "rounded-lg border border-slate-200",
                        "bg-white text-slate-500",
                        "transition-colors",
                        "hover:border-teal-200",
                        "hover:bg-teal-50",
                        "hover:text-teal-700",
                        "focus-visible:outline-none",
                        "focus-visible:ring-2",
                        "focus-visible:ring-teal-500",
                      ].join(" ")}
                    >

                      <UserRound
                        size={17}
                        aria-hidden="true"
                      />

                    </button>

                  </td>

                </tr>

              ))}


              {/* Empty inventory or search results */}

              {paginatedDevelopers.length === 0 && (

                <tr>

                  <td
                    colSpan={9}
                    className="px-6 py-16"
                  >

                    <div
                      className={[
                        "flex flex-col items-center",
                        "justify-center text-center",
                      ].join(" ")}
                    >

                      <div
                        className={[
                          "flex h-14 w-14",
                          "items-center justify-center",
                          "rounded-2xl bg-slate-100",
                          "text-slate-400",
                        ].join(" ")}
                      >

                        {hasActiveFilters ? (

                          <Search
                            size={26}
                            aria-hidden="true"
                          />

                        ) : (

                          <Users
                            size={26}
                            aria-hidden="true"
                          />

                        )}

                      </div>

                      <h4 className="mt-4 text-sm font-semibold text-slate-900">

                        {hasActiveFilters
                          ? "No matching developers"
                          : "No assigned licenses available"}

                      </h4>

                      <p
                        className={[
                          "mt-2 max-w-sm",
                          "text-xs leading-5 text-slate-500",
                        ].join(" ")}
                      >

                        {hasActiveFilters
                          ? "Try a different GitHub username or adjust your selected filters."
                          : "Developer license information will appear after synchronization."}

                      </p>

                      {hasActiveFilters && (

                        <button
                          type="button"
                          onClick={resetFilters}
                          className={[
                            "mt-5 inline-flex items-center",
                            "gap-2 rounded-lg",
                            "border border-slate-200",
                            "bg-white px-4 py-2",
                            "text-sm font-medium",
                            "text-teal-700",
                            "hover:bg-teal-50",
                          ].join(" ")}
                        >

                          <RotateCcw
                            size={15}
                            aria-hidden="true"
                          />

                          Reset filters

                        </button>

                      )}

                    </div>

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>


        {/* ==================================================
            Pagination
            ================================================== */}

        <div
          className={[
            "flex flex-col justify-between gap-4",
            "border-t border-slate-200",
            "px-5 py-4 sm:px-6",
            "lg:flex-row lg:items-center",
          ].join(" ")}
        >

          <div className="flex flex-wrap items-center gap-4">

            <span className="text-xs text-slate-500">

              Showing{" "}

              {totalResults === 0
                ? "0"
                : `${startIndex + 1}–${endIndex}`}

              {" "}of {formatCount(totalResults)} developers

            </span>

            <div className="flex items-center gap-2">

              <label
                htmlFor="github-license-page-size"
                className="text-xs text-slate-500"
              >

                Rows per page

              </label>

              <select
                id="github-license-page-size"
                value={pageSize}
                onChange={(event) => {

                  setPageSize(
                    Number(event.target.value),
                  );

                  setPage(1);

                }}
                className={[
                  "rounded-md border border-slate-200",
                  "bg-white px-2 py-1.5",
                  "text-xs text-slate-700",
                  "outline-none focus:border-teal-500",
                ].join(" ")}
              >

                {PAGE_SIZE_OPTIONS.map((size) => (

                  <option
                    key={size}
                    value={size}
                  >

                    {size}

                  </option>

                ))}

              </select>

            </div>

          </div>

          <div
            className="flex items-center gap-3"
            aria-label="Developer inventory pagination"
          >

            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(
                  Math.max(1, currentPage - 1),
                )
              }
              className={[
                "flex h-8 w-8",
                "items-center justify-center",
                "rounded-lg border border-slate-200",
                "bg-white text-slate-600",
                "transition-colors hover:bg-slate-50",
                "disabled:cursor-not-allowed",
                "disabled:opacity-40",
              ].join(" ")}
            >

              <ChevronLeft
                size={16}
                aria-hidden="true"
              />

            </button>

            <span className="text-xs font-medium text-slate-600">

              Page {currentPage} of {totalPages}

            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPage(
                  Math.min(
                    totalPages,
                    currentPage + 1,
                  ),
                )
              }
              className={[
                "flex h-8 w-8",
                "items-center justify-center",
                "rounded-lg border border-slate-200",
                "bg-white text-slate-600",
                "transition-colors hover:bg-slate-50",
                "disabled:cursor-not-allowed",
                "disabled:opacity-40",
              ].join(" ")}
            >

              <ChevronRight
                size={16}
                aria-hidden="true"
              />

            </button>

          </div>

        </div>


        {/* ==================================================
            Inventory explanation
            ================================================== */}

        <div
          className={[
            "flex items-start gap-2",
            "border-t border-slate-100",
            "bg-slate-50/60 px-5 py-4 sm:px-6",
          ].join(" ")}
        >

          <Info
            size={15}
            className="mt-0.5 shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <p className="text-xs leading-5 text-slate-500">

            Developer identities use GitHub usernames.
            Active days reflect observed usage during the
            reporting period. Inactive days are calculated
            from the last recorded activity as of{" "}
            {formatDate(referenceDate)}.
            Missing usage records do not confirm inactivity.

          </p>

        </div>

      </div>

    </section>

  );

}


// ============================================================
// SECTION 13 - Default Export
// ============================================================

export default GitHubLicenseInventory;