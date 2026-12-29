import {
  useEffect,
  useRef,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Coins,
  Database,
  Lightbulb,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  useGitHubCopilotUsers,
} from "./useGitHubCopilotUsers";

import type {
  GitHubCopilotUsersHook,
} from "./useGitHubCopilotUsers";

import type {
  GitHubDeveloperActivityFilter,
  GitHubDeveloperLicenseFilter,
  GitHubDeveloperSortField,
  GitHubDeveloperActivityStatus,
} from "../../schemas/githubCopilotUsers.schema";

// ============================================================
// SECTION 01 - Formatting Utilities
// ============================================================

function formatNumber(
  value: number | null | undefined,
  digits = 0,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
  }).format(value);
}

function formatPercentage(
  value: number | null | undefined,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${formatNumber(value, 2)}%`;
}

function formatDate(
  value: string | null | undefined,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatDateTime(
  value: string | null | undefined,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatShortDate(
  value: string,
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function formatLogin(
  login: string,
): string {
  return `@${login.replace(/^@/, "")}`;
}

function clampPercentage(
  value: number | null | undefined,
): number {
  return Math.min(
    100,
    Math.max(0, value ?? 0),
  );
}

// ============================================================
// SECTION 02 - Activity Status Configuration
// ============================================================

const ACTIVITY_STATUS = {
  active: {
    label: "Active",
    badge:
      "bg-emerald-50 text-emerald-700",
    color: "#059669",
  },

  no_observed_activity: {
    label: "No observed activity",
    badge:
      "bg-amber-50 text-amber-700",
    color: "#f59e0b",
  },

  no_usage_records: {
    label: "No usage records",
    badge:
      "bg-slate-100 text-slate-600",
    color: "#94a3b8",
  },

  insufficient_telemetry: {
    label: "Insufficient telemetry",
    badge:
      "bg-violet-50 text-violet-700",
    color: "#8b5cf6",
  },
} satisfies Record<
  GitHubDeveloperActivityStatus,
  {
    label: string;
    badge: string;
    color: string;
  }
>;

// ============================================================
// SECTION 03 - Shared Card
// ============================================================

interface SectionCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}

function SectionCard({
  title,
  description,
  children,
  action,
}: SectionCardProps) {
  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          mb-5 flex flex-wrap
          items-start justify-between gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            {title}
          </h2>

          {description && (
            <p
              className="
                mt-1 text-xs leading-5
                text-slate-500
              "
            >
              {description}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

// ============================================================
// SECTION 04 - KPI Card
// ============================================================

interface KpiCardProps {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
  accent: string;
  iconColor: string;
}

function KpiCard({
  title,
  value,
  description,
  icon,
  accent,
  iconColor,
}: KpiCardProps) {
  return (
    <div
      className={`
        rounded-2xl border border-slate-200
        border-l-4 bg-white p-5 shadow-sm
        ${accent}
      `}
    >
      <div
        className="
          flex items-center
          justify-between gap-3
        "
      >
        <span
          className="
            text-xs font-medium text-slate-600
          "
        >
          {title}
        </span>

        <div
          className={`
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-xl ${iconColor}
          `}
        >
          {icon}
        </div>
      </div>

      <div
        className="
          mt-2 break-words text-3xl
          font-bold tracking-tight
          text-slate-900
        "
      >
        {value}
      </div>

      <p
        className="
          mt-2 text-xs leading-5
          text-slate-500
        "
      >
        {description}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 05 - Activity Badge
// ============================================================

function ActivityBadge({
  status,
}: {
  status: GitHubDeveloperActivityStatus;
}) {
  const config = ACTIVITY_STATUS[status];

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        px-2.5 py-1 text-[11px]
        font-medium ${config.badge}
      `}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor: config.color,
        }}
      />

      {config.label}
    </span>
  );
}

// ============================================================
// SECTION 06 - Developer Avatar
// ============================================================

function DeveloperAvatar({
  login,
}: {
  login: string;
}) {
  return (
    <div
      className="
        flex h-9 w-9 shrink-0
        items-center justify-center
        rounded-full bg-slate-900
        text-xs font-semibold text-white
      "
      aria-hidden="true"
    >
      {login
        .replace(/^@/, "")
        .slice(0, 2)
        .toUpperCase()}
    </div>
  );
}

// ============================================================
// SECTION 07 - Empty State
// ============================================================

function EmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div
      className="
        flex min-h-40 flex-col
        items-center justify-center
        gap-3 rounded-xl border
        border-dashed border-slate-200
        bg-slate-50 p-6 text-center
      "
    >
      <Database
        size={24}
        className="text-slate-400"
      />

      <p className="text-sm text-slate-500">
        {message}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 08 - Loading State
// ============================================================

function DashboardLoading() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-label="Loading developer analytics"
    >
      <div
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2 xl:grid-cols-4
        "
      >
        {Array.from({ length: 4 }).map(
          (_, index) => (
            <div
              key={index}
              className="
                h-36 animate-pulse
                rounded-2xl border
                border-slate-200 bg-white
              "
            />
          ),
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="
              h-96 animate-pulse
              rounded-2xl border
              border-slate-200 bg-white
            "
          />
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SECTION 09 - Developer Ranking
// ============================================================

function DeveloperRanking({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const ranking = dashboard.developerRanking;

  const reportingDays =
    dashboard.dataQuality?.reporting_days ?? 28;

  return (
    <SectionCard
      title="Most Active Developers"
      description="Developers ranked by observed active days."
    >
      {ranking.length === 0 ? (
        <EmptyState
          message="Developer activity rankings are unavailable."
        />
      ) : (
        <div className="space-y-4">
          {ranking.map((developer) => (
            <button
              key={developer.github_user_id}
              type="button"
              onClick={() =>
                dashboard.openDeveloperProfile(
                  developer.github_user_id,
                )
              }
              className="
                group flex w-full items-center
                gap-3 rounded-xl p-2 text-left
                transition-colors hover:bg-slate-50
              "
            >
              <span
                className="
                  w-5 shrink-0 text-center
                  text-xs font-semibold
                  text-slate-400
                "
              >
                {developer.rank}
              </span>

              <DeveloperAvatar
                login={developer.github_login}
              />

              <div className="min-w-0 flex-1">
                <div
                  className="
                    mb-2 flex items-center
                    justify-between gap-3
                  "
                >
                  <span
                    className="
                      truncate text-xs
                      font-medium text-slate-800
                      group-hover:text-teal-700
                    "
                  >
                    {formatLogin(
                      developer.github_login,
                    )}
                  </span>

                  <span
                    className="
                      shrink-0 text-xs
                      font-semibold text-slate-700
                    "
                  >
                    {formatNumber(
                      developer.active_days,
                    )}{" "}
                    days
                  </span>
                </div>

                <div
                  className="
                    h-2 overflow-hidden
                    rounded-full bg-slate-100
                  "
                >
                  <div
                    className="
                      h-full rounded-full
                      bg-gradient-to-r
                      from-teal-500 to-teal-600
                    "
                    style={{
                      width: `${clampPercentage(
                        ((developer.active_days ?? 0) /
                          reportingDays) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <ChevronRight
                size={15}
                className="text-slate-400"
              />
            </button>
          ))}

          <div
            className="
              border-t border-slate-100
              pt-3 text-xs text-slate-500
            "
          >
            Activity is measured across the
            {" "}
            {reportingDays}-day reporting period.
          </div>
        </div>
      )}
    </SectionCard>
  );
}

// ============================================================
// SECTION 10 - AI Credit Ranking
// ============================================================

function CreditRanking({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const ranking = dashboard.creditRanking;

  return (
    <SectionCard
      title="AI Credit Consumption"
      description="Developer share of reported GitHub Copilot AI credits."
    >
      {ranking.length === 0 ? (
        <EmptyState
          message="Developer credit consumption is unavailable."
        />
      ) : (
        <div className="space-y-4">
          {ranking.map((developer) => (
            <button
              key={developer.github_user_id}
              type="button"
              onClick={() =>
                dashboard.openDeveloperProfile(
                  developer.github_user_id,
                )
              }
              className="
                group flex w-full items-center
                gap-3 rounded-xl p-2 text-left
                transition-colors hover:bg-slate-50
              "
            >
              <span
                className="
                  w-5 shrink-0 text-center
                  text-xs font-semibold
                  text-slate-400
                "
              >
                {developer.rank}
              </span>

              <DeveloperAvatar
                login={developer.github_login}
              />

              <div className="min-w-0 flex-1">
                <div
                  className="
                    mb-2 flex items-center
                    justify-between gap-2
                  "
                >
                  <span
                    className="
                      truncate text-xs
                      font-medium text-slate-800
                      group-hover:text-violet-700
                    "
                  >
                    {formatLogin(
                      developer.github_login,
                    )}
                  </span>

                  <span
                    className="
                      shrink-0 text-xs
                      font-semibold text-slate-700
                    "
                  >
                    {formatNumber(
                      developer.ai_credits_used,
                      4,
                    )}

                    <span
                      className="
                        ml-2 font-normal
                        text-slate-500
                      "
                    >
                      {formatPercentage(
                        developer.credit_share_percentage,
                      )}
                    </span>
                  </span>
                </div>

                <div
                  className="
                    h-2 overflow-hidden
                    rounded-full bg-slate-100
                  "
                >
                  <div
                    className="
                      h-full rounded-full
                      bg-gradient-to-r
                      from-violet-400 to-violet-600
                    "
                    style={{
                      width: `${clampPercentage(
                        developer.credit_share_percentage,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <ChevronRight
                size={15}
                className="text-slate-400"
              />
            </button>
          ))}

          <div
            className="
              border-t border-slate-100
              pt-3 text-xs leading-5
              text-slate-500
            "
          >
            AI credits represent reported consumption.
            Monetary cost requires separate billing data.
          </div>
        </div>
      )}
    </SectionCard>
  );
}

// ============================================================
// SECTION 11 - Activity Classification
// ============================================================

function ActivityDistribution({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const distribution =
    dashboard.activityDistribution;

  return (
    <SectionCard
      title="Developer Activity Classification"
      description="Activity status of currently assigned GitHub Copilot licenses."
    >
      {distribution.length === 0 ? (
        <EmptyState
          message="Activity classification is unavailable."
        />
      ) : (
        <>
          <div
            className="
              mb-6 rounded-xl
              bg-slate-50 p-4
            "
          >
            <div
              className="
                mb-3 flex items-center
                justify-between gap-3
              "
            >
              <span
                className="
                  text-xs font-medium
                  text-slate-600
                "
              >
                Assigned developers
              </span>

              <span
                className="
                  text-xl font-bold
                  text-slate-900
                "
              >
                {formatNumber(
                  dashboard.kpis?.assigned_licenses,
                )}
              </span>
            </div>

            <div
              className="
                flex h-4 overflow-hidden
                rounded-full bg-slate-200
              "
            >
              {distribution.map((item) => (
                <div
                  key={item.status}
                  title={`${item.label}: ${item.developers}`}
                  style={{
                    width: `${clampPercentage(
                      item.percentage,
                    )}%`,

                    backgroundColor:
                      ACTIVITY_STATUS[item.status]
                        .color,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {distribution.map((item) => {
              const config =
                ACTIVITY_STATUS[item.status];

              return (
                <div
                  key={item.status}
                  className="
                    flex items-center
                    justify-between gap-3
                    rounded-xl border
                    border-slate-100 p-3
                  "
                >
                  <div
                    className="
                      flex items-center gap-3
                    "
                  >
                    <span
                      className="
                        h-3 w-3 shrink-0
                        rounded-full
                      "
                      style={{
                        backgroundColor:
                          config.color,
                      }}
                    />

                    <span
                      className="
                        text-xs font-medium
                        text-slate-700
                      "
                    >
                      {config.label}
                    </span>
                  </div>

                  <div
                    className="
                      flex items-center gap-4
                    "
                  >
                    <span
                      className="
                        text-sm font-semibold
                        text-slate-900
                      "
                    >
                      {formatNumber(
                        item.developers,
                      )}
                    </span>

                    <span
                      className="
                        w-16 text-right
                        text-xs text-slate-500
                      "
                    >
                      {formatPercentage(
                        item.percentage,
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <p
            className="
              mt-4 text-xs leading-5
              text-slate-500
            "
          >
            Missing usage records and insufficient
            telemetry are classified separately from
            confirmed zero activity.
          </p>
        </>
      )}
    </SectionCard>
  );
}

// ============================================================
// SECTION 12 - Developer Code Productivity
// ============================================================

function DeveloperProductivity({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const chartData =
    dashboard.productivityRanking.map(
      (developer) => ({
        login: formatLogin(
          developer.github_login,
        ),

        generation:
          developer.code_generation_activity_count,

        acceptance:
          developer.code_acceptance_activity_count,
      }),
    );

  const hasProductivityData = chartData.some(
    (item) =>
      item.generation != null ||
      item.acceptance != null,
  );

  return (
    <SectionCard
      title="Code Generation vs Acceptance"
      description="Reported coding activity counts by GitHub developer."
    >
      {!hasProductivityData ? (
        <EmptyState
          message="Developer coding activity is unavailable."
        />
      ) : (
        <>
          <div
            className="w-full"
            style={{
              height: Math.max(
                320,
                chartData.length * 46,
              ),
            }}
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                layout="vertical"
                data={chartData}
                margin={{
                  top: 5,
                  right: 15,
                  bottom: 5,
                  left: 0,
                }}
                barGap={3}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#64748b",
                  }}
                />

                <YAxis
                  type="category"
                  dataKey="login"
                  width={115}
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                  tickFormatter={(value) => {
                    const login = String(value);

                    return login.length > 16
                      ? `${login.slice(0, 14)}…`
                      : login;
                  }}
                />

                <Tooltip
                  cursor={{
                    fill: "#f8fafc",
                  }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                />

                <Legend
                  wrapperStyle={{
                    fontSize: 12,
                  }}
                />

                <Bar
                  dataKey="generation"
                  name="Generation"
                  fill="#3b82f6"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="acceptance"
                  name="Acceptance"
                  fill="#0d9488"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p
            className="
              mt-3 text-xs leading-5
              text-slate-500
            "
          >
            These counts describe Copilot interactions.
            They do not measure individual developer
            performance.
          </p>
        </>
      )}
    </SectionCard>
  );
}

// ============================================================
// SECTION 13 - Directory Sort Header
// ============================================================

interface SortHeaderProps {
  label: string;

  field: GitHubDeveloperSortField;

  dashboard: GitHubCopilotUsersHook;
}

function SortHeader({
  label,
  field,
  dashboard,
}: SortHeaderProps) {
  const selected =
    dashboard.filters.sortBy === field;

  const ascending =
    dashboard.filters.sortDirection === "asc";

  return (
    <th
      scope="col"
      aria-sort={
        selected
          ? ascending
            ? "ascending"
            : "descending"
          : "none"
      }
      className="
        whitespace-nowrap px-4 py-3
        text-left text-xs font-semibold
        text-slate-600
      "
    >
      <button
        type="button"
        onClick={() =>
          dashboard.toggleSorting(field)
        }
        className={`
          inline-flex items-center gap-1.5
          hover:text-teal-700
          ${selected ? "text-teal-700" : ""}
        `}
      >
        {label}

        {selected ? (
          ascending ? (
            <ArrowUp size={13} />
          ) : (
            <ArrowDown size={13} />
          )
        ) : (
          <ArrowUpDown
            size={13}
            className="text-slate-400"
          />
        )}
      </button>
    </th>
  );
}

// ============================================================
// SECTION 14 - Developer Directory
// ============================================================

function DeveloperDirectory({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const {
    developers,
    filters,
    pagination,
  } = dashboard;

  const directoryLoading =
    dashboard.isFetching ||
    dashboard.isSearchPending;

  const inputClass = `
    h-10 rounded-lg border
    border-slate-200 bg-white
    px-3 text-xs text-slate-700
    outline-none transition
    focus:border-teal-500
    focus:ring-2 focus:ring-teal-100
  `;

  return (
    <SectionCard
      title="Developer Directory"
      description="Search GitHub usernames and explore individual Copilot activity."
      action={
        <span
          className="
            rounded-full bg-blue-50
            px-3 py-1.5 text-xs
            font-medium text-blue-700
          "
        >
          {formatNumber(
            dashboard.totalRecords,
          )}{" "}
          developers
        </span>
      }
    >
      {/* Search and Filters */}

      <div
        className="
          mb-5 flex flex-wrap
          items-center gap-3
        "
      >
        <div
          className="
            relative min-w-52 flex-1
          "
        >
          <Search
            size={16}
            className="
              absolute left-3 top-1/2
              -translate-y-1/2 text-slate-400
            "
          />

          <input
            type="search"
            aria-label="Search GitHub usernames"
            placeholder="Search GitHub username..."
            maxLength={100}
            autoComplete="off"
            value={dashboard.searchInput}
            onChange={(event) =>
              dashboard.updateSearch(
                event.target.value,
              )
            }
            className={`
              ${inputClass}
              w-full pl-10 pr-10
            `}
          />

          {dashboard.searchInput && (
            <button
              type="button"
              aria-label="Clear username search"
              onClick={dashboard.clearSearch}
              className="
                absolute right-3 top-1/2
                -translate-y-1/2
                text-slate-400
                hover:text-slate-700
              "
            >
              <X size={15} />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by activity"
          className={inputClass}
          value={filters.activityStatus}
          onChange={(event) =>
            dashboard.setActivityStatus(
              event.target
                .value as GitHubDeveloperActivityFilter,
            )
          }
        >
          <option value="all">
            All activity
          </option>

          <option value="active">
            Active
          </option>

          <option value="no_observed_activity">
            No observed activity
          </option>

          <option value="no_usage_records">
            No usage records
          </option>

          <option value="insufficient_telemetry">
            Insufficient telemetry
          </option>
        </select>

        <select
          aria-label="Filter by license"
          className={inputClass}
          value={filters.licenseStatus}
          onChange={(event) =>
            dashboard.setLicenseStatus(
              event.target
                .value as GitHubDeveloperLicenseFilter,
            )
          }
        >
          <option value="all">
            All licenses
          </option>

          <option value="assigned">
            Assigned
          </option>

          <option value="unassigned">
            Unassigned
          </option>
        </select>

        {dashboard.hasActiveFilters && (
          <button
            type="button"
            onClick={dashboard.resetFilters}
            className="
              inline-flex h-10 items-center
              gap-2 rounded-lg border
              border-slate-200 px-3
              text-xs font-medium
              text-slate-600 hover:bg-slate-50
            "
          >
            <X size={14} />

            Reset filters
          </button>
        )}
      </div>

      {/* Directory Table */}

      <div
        className="
          overflow-x-auto rounded-xl
          border border-slate-200
        "
        aria-busy={directoryLoading}
      >
        <table
          className="
            w-full min-w-[1050px]
            border-collapse text-left
          "
        >
          <thead className="bg-slate-50">
            <tr>
              <SortHeader
                label="Developer"
                field="github_login"
                dashboard={dashboard}
              />

              <th
                scope="col"
                className="
                  px-4 py-3 text-xs
                  font-semibold text-slate-600
                "
              >
                License
              </th>

              <th
                scope="col"
                className="
                  whitespace-nowrap px-4 py-3
                  text-xs font-semibold
                  text-slate-600
                "
              >
                Activity status
              </th>

              <SortHeader
                label="Active days"
                field="active_days"
                dashboard={dashboard}
              />

              <SortHeader
                label="AI credits"
                field="ai_credits_used"
                dashboard={dashboard}
              />

              <SortHeader
                label="Generated"
                field="code_generation_activity_count"
                dashboard={dashboard}
              />

              <SortHeader
                label="Accepted"
                field="code_acceptance_activity_count"
                dashboard={dashboard}
              />

              <SortHeader
                label="Last activity"
                field="last_observed_activity"
                dashboard={dashboard}
              />

              <th
                scope="col"
                className="
                  px-4 py-3 text-xs
                  font-semibold text-slate-600
                "
              >
                Action
              </th>
            </tr>
          </thead>

          <tbody
            className="
              divide-y divide-slate-100
            "
          >
            {directoryLoading ? (
              <tr>
                <td
                  colSpan={9}
                  className="
                    px-4 py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  <div
                    className="
                      flex items-center
                      justify-center gap-2
                    "
                  >
                    <RefreshCw
                      size={16}
                      className="animate-spin"
                    />

                    Loading developers...
                  </div>
                </td>
              </tr>
            ) : dashboard.isError ? (
              <tr>
                <td
                  colSpan={9}
                  className="
                    px-4 py-10 text-center
                    text-sm text-rose-600
                  "
                >
                  Unable to load developer records.

                  <button
                    type="button"
                    onClick={() =>
                      void dashboard.refreshDashboard()
                    }
                    className="
                      ml-3 font-medium underline
                    "
                  >
                    Try again
                  </button>
                </td>
              </tr>
            ) : developers.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="
                    px-4 py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  No developers match the current
                  search or filters.
                </td>
              </tr>
            ) : (
              developers.map((developer) => (
                <tr
                  key={developer.github_user_id}
                  className="
                    transition-colors
                    hover:bg-slate-50
                  "
                >
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() =>
                        dashboard.openDeveloperProfile(
                          developer.github_user_id,
                        )
                      }
                      className="
                        flex items-center
                        gap-3 text-left
                      "
                    >
                      <DeveloperAvatar
                        login={
                          developer.github_login
                        }
                      />

                      <span
                        className="
                          whitespace-nowrap
                          text-xs font-semibold
                          text-slate-800
                          hover:text-teal-700
                          hover:underline
                        "
                      >
                        {formatLogin(
                          developer.github_login,
                        )}
                      </span>
                    </button>
                  </td>

                  <td className="px-4 py-4">
                    <span
                      className={`
                        whitespace-nowrap
                        rounded-full px-2.5 py-1
                        text-[11px] font-medium
                        ${
                          developer.license_assigned
                            ? "bg-blue-50 text-blue-700"
                            : "bg-slate-100 text-slate-600"
                        }
                      `}
                    >
                      {developer.license_assigned
                        ? "Assigned"
                        : "Unassigned"}
                    </span>
                  </td>

                  <td className="px-4 py-4">
                    <ActivityBadge
                      status={
                        developer.activity_status
                      }
                    />
                  </td>

                  <td
                    className="
                      px-4 py-4 text-xs
                      font-semibold text-slate-800
                    "
                  >
                    {formatNumber(
                      developer.active_days,
                    )}
                  </td>

                  <td
                    className="
                      px-4 py-4 text-xs
                      font-semibold text-violet-700
                    "
                  >
                    {formatNumber(
                      developer.ai_credits_used,
                      4,
                    )}
                  </td>

                  <td
                    className="
                      px-4 py-4 text-xs
                      text-slate-700
                    "
                  >
                    {formatNumber(
                      developer.code_generation_activity_count,
                    )}
                  </td>

                  <td
                    className="
                      px-4 py-4 text-xs
                      text-slate-700
                    "
                  >
                    {formatNumber(
                      developer.code_acceptance_activity_count,
                    )}
                  </td>

                  <td
                    className="
                      whitespace-nowrap px-4 py-4
                      text-xs text-slate-600
                    "
                  >
                    {formatDate(
                      developer.last_observed_activity,
                    )}
                  </td>

                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() =>
                        dashboard.openDeveloperProfile(
                          developer.github_user_id,
                        )
                      }
                      className="
                        inline-flex items-center
                        gap-1 whitespace-nowrap
                        text-xs font-medium
                        text-teal-700
                        hover:text-teal-900
                      "
                    >
                      View profile

                      <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}

      <div
        className="
          mt-4 flex flex-wrap items-center
          justify-between gap-4
        "
      >
        <div
          className="
            flex flex-wrap items-center gap-3
          "
        >
          <span
            className="
              text-xs text-slate-500
            "
          >
            Showing {dashboard.firstRecord}
            –
            {dashboard.lastRecord} of{" "}
            {formatNumber(dashboard.totalRecords)}
            {" "}developers
          </span>

          <select
            aria-label="Developers per page"
            value={filters.pageSize}
            onChange={(event) =>
              dashboard.setPageSize(
                Number(event.target.value),
              )
            }
            className="
              rounded-lg border border-slate-200
              bg-white px-2 py-1.5
              text-xs text-slate-600
            "
          >
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </div>

        <div
          className="
            flex items-center gap-3
          "
        >
          <button
            type="button"
            aria-label="Previous page"
            disabled={
              !pagination?.has_previous ||
              directoryLoading
            }
            onClick={dashboard.previousPage}
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-600 hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronLeft size={15} />
          </button>

          <span
            className="
              text-xs font-medium text-slate-600
            "
          >
            Page {pagination?.page ?? 1} of{" "}
            {Math.max(1, dashboard.totalPages)}
          </span>

          <button
            type="button"
            aria-label="Next page"
            disabled={
              !pagination?.has_next ||
              directoryLoading
            }
            onClick={dashboard.nextPage}
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-600 hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </SectionCard>
  );
}

// ============================================================
// SECTION 15 - Profile Metric Card
// ============================================================

function ProfileMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div
      className="
        min-w-0 rounded-xl border
        border-slate-200 bg-white p-4
      "
    >
      <p
        className="
          text-xs font-medium text-slate-500
        "
      >
        {label}
      </p>

      <p
        className="
          mt-2 break-words text-xl
          font-bold text-slate-900
        "
      >
        {value}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 16 - Developer Profile
// ============================================================

function DeveloperProfile({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const developer =
    dashboard.selectedDeveloper;

  const profile = dashboard.profile;

  const {
    isProfileOpen,
    closeDeveloperProfile,
  } = dashboard;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog || !isProfileOpen) {
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;

      if (dialog.open) {
        dialog.close();
      }
    };
  }, [isProfileOpen]);

  if (!isProfileOpen) {
    return null;
  }

  const dailyData =
    dashboard.developerDailyActivity.map(
      (item) => ({
        day: formatShortDate(item.day),

        generation:
          item.code_generation_activity_count,

        acceptance:
          item.code_acceptance_activity_count,
      }),
    );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="github-developer-title"
      onCancel={(event) => {
        event.preventDefault();
        closeDeveloperProfile();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeDeveloperProfile();
        }
      }}
      className="
        m-auto max-h-[90vh] w-[94vw]
        max-w-4xl overflow-y-auto
        rounded-2xl bg-slate-50 p-0
        text-slate-900 shadow-2xl
        backdrop:bg-slate-950/40
        backdrop:backdrop-blur-sm
      "
    >
      <div>
        {/* Profile Header */}

        <div
          className="
            sticky top-0 z-10 flex
            items-center justify-between
            gap-3 border-b border-slate-200
            bg-white px-5 py-4
          "
        >
          <div
            className="
              flex min-w-0 items-center gap-3
            "
          >
            {developer ? (
              <DeveloperAvatar
                login={developer.github_login}
              />
            ) : (
              <Users
                size={22}
                className="text-slate-500"
              />
            )}

            <div className="min-w-0">
              <p
                className="
                  text-[10px] font-semibold
                  uppercase tracking-wider
                  text-teal-700
                "
              >
                GitHub Developer Profile
              </p>

              <h2
                id="github-developer-title"
                className="
                  mt-1 truncate text-lg
                  font-bold text-slate-900
                "
              >
                {developer
                  ? formatLogin(
                      developer.github_login,
                    )
                  : "Developer details"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Refresh developer profile"
              disabled={
                dashboard.isProfileFetching
              }
              onClick={() =>
                void dashboard.refreshDeveloperProfile()
              }
              className="
                rounded-lg border border-slate-200
                p-2.5 text-slate-600
                hover:bg-slate-50
                disabled:opacity-50
              "
            >
              <RefreshCw
                size={16}
                className={
                  dashboard.isProfileFetching
                    ? "animate-spin"
                    : ""
                }
              />
            </button>

            <button
              type="button"
              aria-label="Close developer profile"
              onClick={closeDeveloperProfile}
              className="
                rounded-lg border border-slate-200
                p-2.5 text-slate-600
                hover:bg-slate-50
              "
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Profile Content */}

        <div className="space-y-5 p-5">
          {dashboard.isProfileLoading ? (
            <div
              className="
                flex min-h-64 items-center
                justify-center gap-3
                text-sm text-slate-500
              "
            >
              <RefreshCw
                size={20}
                className="animate-spin"
              />

              Loading developer profile...
            </div>
          ) : dashboard.isProfileError ? (
            <div
              role="alert"
              className="
                rounded-xl border border-rose-200
                bg-rose-50 p-8 text-center
              "
            >
              <AlertCircle
                size={28}
                className="mx-auto text-rose-600"
              />

              <p
                className="
                  mt-3 text-sm text-rose-700
                "
              >
                {dashboard.profileErrorMessage}
              </p>

              <button
                type="button"
                onClick={() =>
                  void dashboard.refreshDeveloperProfile()
                }
                className="
                  mt-4 rounded-lg border
                  border-rose-200 bg-white
                  px-4 py-2 text-xs
                  font-medium text-rose-700
                "
              >
                Try again
              </button>
            </div>
          ) : developer && profile ? (
            <>
              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-3
                "
              >
                <div
                  className="
                    flex flex-wrap
                    items-center gap-2
                  "
                >
                  <ActivityBadge
                    status={
                      developer.activity_status
                    }
                  />

                  <span
                    className="
                      rounded-full bg-blue-50
                      px-3 py-1 text-xs
                      font-medium text-blue-700
                    "
                  >
                    {developer.license_assigned
                      ? "License assigned"
                      : "No current license"}
                  </span>
                </div>

                <span
                  className="
                    text-xs text-slate-500
                  "
                >
                  {formatDate(profile.report_start)}
                  {" — "}
                  {formatDate(profile.report_end)}
                </span>
              </div>

              {/* Profile KPIs */}

              <div
                className="
                  grid grid-cols-2 gap-3
                  md:grid-cols-4
                "
              >
                <ProfileMetric
                  label="Active days"
                  value={formatNumber(
                    developer.active_days,
                  )}
                />

                <ProfileMetric
                  label="AI credits"
                  value={formatNumber(
                    developer.ai_credits_used,
                    4,
                  )}
                />

                <ProfileMetric
                  label="Interactions"
                  value={formatNumber(
                    developer.user_initiated_interaction_count,
                  )}
                />

                <ProfileMetric
                  label="Observed activity rate"
                  value={formatPercentage(
                    developer.observed_day_activity_percentage,
                  )}
                />
              </div>

              {/* License Information */}

              <SectionCard
                title="License & Activity Details"
              >
                <dl
                  className="
                    grid grid-cols-1 gap-5
                    sm:grid-cols-2
                    lg:grid-cols-3
                  "
                >
                  {[
                    {
                      label: "License plan",
                      value:
                        developer.license_plan ??
                        "—",
                    },
                    {
                      label: "License assigned",
                      value: formatDate(
                        developer.license_created_at,
                      ),
                    },
                    {
                      label: "Last license activity",
                      value: formatDateTime(
                        developer.license_last_activity_at,
                      ),
                    },
                    {
                      label: "Last activity editor",
                      value:
                        developer.last_activity_editor ??
                        "—",
                    },
                    {
                      label: "First observed activity",
                      value: formatDate(
                        developer.first_observed_activity,
                      ),
                    },
                    {
                      label: "Last observed activity",
                      value: formatDate(
                        developer.last_observed_activity,
                      ),
                    },
                    {
                      label: "Reported days",
                      value: formatNumber(
                        developer.reported_days,
                      ),
                    },
                    {
                      label: "Telemetry days",
                      value: formatNumber(
                        developer.telemetry_days,
                      ),
                    },
                    {
                      label: "Credit reporting days",
                      value: formatNumber(
                        developer.credit_reporting_days,
                      ),
                    },
                    {
                      label: "Pending cancellation",
                      value: formatDate(
                        developer.pending_cancellation_date,
                      ),
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt
                        className="
                          text-xs text-slate-500
                        "
                      >
                        {item.label}
                      </dt>

                      <dd
                        className="
                          mt-1 break-words
                          text-sm font-medium
                          text-slate-800
                        "
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>

              {/* Coding Activity */}

              <SectionCard
                title="Coding Activity"
                description="Reported code generation, acceptance and line changes."
              >
                <div
                  className="
                    grid grid-cols-2 gap-3
                    md:grid-cols-3
                  "
                >
                  <ProfileMetric
                    label="Code generations"
                    value={formatNumber(
                      developer.code_generation_activity_count,
                    )}
                  />

                  <ProfileMetric
                    label="Code acceptances"
                    value={formatNumber(
                      developer.code_acceptance_activity_count,
                    )}
                  />

                  <ProfileMetric
                    label="Lines added"
                    value={formatNumber(
                      developer.lines_added,
                    )}
                  />

                  <ProfileMetric
                    label="Lines deleted"
                    value={formatNumber(
                      developer.lines_deleted,
                    )}
                  />

                  <ProfileMetric
                    label="Suggested additions"
                    value={formatNumber(
                      developer.suggested_lines_to_add,
                    )}
                  />

                  <ProfileMetric
                    label="Suggested deletions"
                    value={formatNumber(
                      developer.suggested_lines_to_delete,
                    )}
                  />
                </div>
              </SectionCard>

              {/* Daily Activity Chart */}

              <SectionCard
                title="Daily Coding Activity"
                description="Daily GitHub Copilot generation and acceptance activity."
              >
                {dailyData.some(
                  (item) =>
                    item.generation != null ||
                    item.acceptance != null,
                ) ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <BarChart data={dailyData}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e2e8f0"
                        />

                        <XAxis
                          dataKey="day"
                          axisLine={false}
                          tickLine={false}
                          minTickGap={25}
                          tick={{
                            fontSize: 11,
                            fill: "#64748b",
                          }}
                        />

                        <YAxis
                          allowDecimals={false}
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fontSize: 11,
                            fill: "#64748b",
                          }}
                        />

                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />

                        <Legend
                          wrapperStyle={{
                            fontSize: 12,
                          }}
                        />

                        <Bar
                          dataKey="generation"
                          name="Generation"
                          fill="#3b82f6"
                          radius={[3, 3, 0, 0]}
                          isAnimationActive={false}
                        />

                        <Bar
                          dataKey="acceptance"
                          name="Acceptance"
                          fill="#0d9488"
                          radius={[3, 3, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState
                    message="Daily coding activity is unavailable."
                  />
                )}
              </SectionCard>

              {/* Developer Activity Calendar */}

              <SectionCard
                title="Activity Calendar"
                description="Observed developer activity across the reporting period."
              >
                <div
                  className="
                    grid grid-cols-7 gap-2
                  "
                >
                  {dashboard.developerDailyActivity.map(
                    (item) => {
                      const active =
                        item.activity_observed ===
                        true;

                      const inactive =
                        item.activity_observed ===
                        false;

                      const label = active
                        ? "Active"
                        : inactive
                          ? "No activity"
                          : "Unavailable";

                      return (
                        <div
                          key={item.day}
                          title={`${formatDate(
                            item.day,
                          )} — ${label}`}
                          aria-label={`${formatDate(
                            item.day,
                          )} — ${label}`}
                          className={`
                            flex h-12 items-center
                            justify-center rounded-lg
                            text-[11px] font-medium
                            ${
                              active
                                ? "bg-teal-600 text-white"
                                : inactive
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-400"
                            }
                          `}
                        >
                          {item.day.slice(-2)}
                        </div>
                      );
                    },
                  )}
                </div>

                <div
                  className="
                    mt-4 flex flex-wrap
                    items-center gap-4
                    text-xs text-slate-500
                  "
                >
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-teal-600" />
                    Active
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-amber-100" />
                    No activity
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-slate-200" />
                    Unavailable
                  </span>
                </div>
              </SectionCard>

              {/* Profile Data Quality */}

              <div
                className="
                  rounded-xl border
                  border-slate-200 bg-white
                  p-4 text-xs leading-5
                  text-slate-500
                "
              >
                <p className="font-medium text-slate-700">
                  GitHub Copilot Developer Metrics
                </p>

                <p className="mt-1">
                  {formatNumber(
                    profile.data_quality.reported_days,
                  )}{" "}
                  of{" "}
                  {formatNumber(
                    profile.data_quality.reporting_days,
                  )}{" "}
                  days have developer records.
                </p>

                {profile.source_limitations.map(
                  (limitation, index) => (
                    <p
                      key={index}
                      className="mt-1"
                    >
                      {limitation}
                    </p>
                  ),
                )}
              </div>
            </>
          ) : (
            <EmptyState
              message="Developer profile is unavailable."
            />
          )}
        </div>
      </div>
    </dialog>
  );
}

// ============================================================
// SECTION 17 - Developer Engagement Insights
// ============================================================

function DeveloperInsights({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  if (dashboard.insights.length === 0) {
    return null;
  }

  const categoryStyles = {
    adoption: "bg-blue-50 text-blue-700",

    engagement: "bg-teal-50 text-teal-700",

    consumption:
      "bg-violet-50 text-violet-700",

    data_quality:
      "bg-amber-50 text-amber-700",
  };

  return (
    <SectionCard
      title="Developer Engagement Insights"
      description="Observations derived from the latest GitHub Copilot reporting data."
    >
      <div
        className="
          grid grid-cols-1 gap-4
          md:grid-cols-2
        "
      >
        {dashboard.insights.map((insight) => (
          <div
            key={insight.id}
            className="
              flex items-start gap-3
              rounded-xl border
              border-slate-200 p-4
            "
          >
            <div
              className={`
                flex h-9 w-9 shrink-0
                items-center justify-center
                rounded-xl
                ${categoryStyles[insight.category]}
              `}
            >
              <Lightbulb size={18} />
            </div>

            <div>
              <h3
                className="
                  text-sm font-semibold
                  text-slate-800
                "
              >
                {insight.title}
              </h3>

              <p
                className="
                  mt-1.5 text-xs leading-5
                  text-slate-500
                "
              >
                {insight.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

// ============================================================
// SECTION 18 - Developer Reporting Footer
// ============================================================

function DeveloperReportingFooter({
  dashboard,
}: {
  dashboard: GitHubCopilotUsersHook;
}) {
  const quality = dashboard.dataQuality;

  if (!quality) {
    return null;
  }

  return (
    <footer
      className="
        rounded-2xl border border-slate-200
        bg-white px-5 py-4 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >
        <div className="flex items-center gap-3">
          <Database
            size={18}
            className="shrink-0 text-slate-400"
          />

          <div>
            <p
              className="
                text-xs font-semibold
                text-slate-700
              "
            >
              GitHub Copilot Developer Metrics
            </p>

            <p
              className="
                mt-1 text-xs text-slate-500
              "
            >
              {quality.observed_days} of{" "}
              {quality.reporting_days} reporting
              days contain observations.
            </p>
          </div>
        </div>

        <span
          className={`
            inline-flex items-center gap-1.5
            rounded-full px-3 py-1.5
            text-xs font-medium
            ${
              quality.complete_reporting_period
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }
          `}
        >
          {quality.complete_reporting_period ? (
            <CheckCircle2 size={14} />
          ) : (
            <AlertCircle size={14} />
          )}

          {quality.complete_reporting_period
            ? "Complete reporting period"
            : "Partial reporting period"}
        </span>
      </div>

      {dashboard.sourceLimitations.length > 0 && (
        <details
          className="
            mt-4 border-t border-slate-100
            pt-3 text-xs text-slate-500
          "
        >
          <summary
            className="
              cursor-pointer font-medium
              text-slate-600
            "
          >
            Data sources and limitations
          </summary>

          <ul
            className="
              mt-3 list-disc space-y-2
              pl-5 leading-5
            "
          >
            {dashboard.sourceLimitations.map(
              (limitation, index) => (
                <li key={index}>
                  {limitation}
                </li>
              ),
            )}
          </ul>
        </details>
      )}
    </footer>
  );
}

// ============================================================
// SECTION 19 - Main Dashboard
// ============================================================

export default function GitHubCopilotUsers() {
  const dashboard = useGitHubCopilotUsers();

  const {
    kpis,
    dataQuality,
  } = dashboard;

  // ----------------------------------------------------------
  // Administrator Access Protection
  // ----------------------------------------------------------

  if (!dashboard.enabled) {
    return (
      <div className="p-6">
        <div
          className="
            flex min-h-80 flex-col
            items-center justify-center
            rounded-2xl border
            border-slate-200 bg-white
            p-8 text-center shadow-sm
          "
        >
          <div
            className="
              flex h-14 w-14 items-center
              justify-center rounded-2xl
              bg-blue-50 text-blue-600
            "
          >
            <ShieldCheck size={28} />
          </div>

          <h1
            className="
              mt-4 text-lg font-semibold
              text-slate-900
            "
          >
            Administrator access required
          </h1>

          <p
            className="
              mt-2 max-w-md text-sm
              leading-6 text-slate-500
            "
          >
            Enable Admin Preview to access
            GitHub Copilot developer activity
            and individual profiles.
          </p>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------------
  // Dashboard Layout
  // ----------------------------------------------------------

  return (
    <div
      className="
        min-w-0 space-y-5
        p-4 sm:p-6 lg:p-7
      "
    >
      {/* Dashboard Header */}

      <header>
        <div
          className="
            flex flex-wrap items-center
            justify-between gap-4
          "
        >
          <div
            className="
              flex items-center gap-3
            "
          >
            <div
              className="
                flex h-12 w-12 shrink-0
                items-center justify-center
                rounded-xl bg-slate-900
                text-white
              "
            >
              <Bot size={24} />
            </div>

            <div>
              <h1
                className="
                  text-2xl font-bold
                  tracking-tight text-slate-900
                "
              >
                Users &amp; Activity
              </h1>

              <p
                className="
                  mt-1 text-xs leading-5
                  text-slate-500
                "
              >
                GitHub Copilot developer adoption,
                activity and AI credit consumption.
              </p>
            </div>
          </div>

          <div
            className="
              flex flex-wrap items-center gap-3
            "
          >
            <div
              className="
                inline-flex h-10 items-center
                gap-2 rounded-lg border
                border-slate-200 bg-white
                px-4 text-xs font-medium
                text-slate-600
              "
            >
              <CalendarDays size={15} />

              Latest 28 days
            </div>

            <button
              type="button"
              disabled={
                dashboard.isFetching ||
                dashboard.isProfileFetching
              }
              onClick={() =>
                void dashboard.refreshAll()
              }
              className="
                inline-flex h-10 items-center
                gap-2 rounded-lg border
                border-slate-200 bg-white
                px-4 text-xs font-medium
                text-slate-700 shadow-sm
                transition hover:bg-slate-50
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              <RefreshCw
                size={15}
                className={
                  dashboard.isFetching
                    ? "animate-spin"
                    : ""
                }
              />

              Refresh Analytics
            </button>
          </div>
        </div>

        {/* Reporting Metadata */}

        {dashboard.dataAvailable && (
          <div
            className="
              mt-4 flex flex-wrap
              items-center justify-between
              gap-3 text-xs text-slate-500
            "
          >
            <div
              className="
                flex flex-wrap items-center gap-3
              "
            >
              <span
                className="
                  inline-flex items-center gap-2
                "
              >
                <span
                  className="
                    h-2 w-2 rounded-full
                    bg-emerald-500
                  "
                />

                {dashboard.enterprise}
              </span>

              <span>
                {formatDate(
                  dashboard.reportStart,
                )}
                {" — "}
                {formatDate(
                  dashboard.reportEnd,
                )}
              </span>
            </div>

            <span>
              Last sync{" "}
              {formatDateTime(
                dataQuality?.last_synchronized_at,
              )}{" "}
              IST
            </span>
          </div>
        )}
      </header>

      {/* Initial Loading */}

      {dashboard.isLoading &&
        !dashboard.hasActiveFilters &&
        dashboard.filters.page === 1 &&
        !dashboard.dataAvailable && (
          <DashboardLoading />
        )}

      {/* Dashboard Error */}

      {dashboard.isError && (
        <div
          role="alert"
          className="
            rounded-2xl border border-rose-200
            bg-rose-50 p-8 text-center
          "
        >
          <AlertCircle
            size={30}
            className="mx-auto text-rose-600"
          />

          <h2
            className="
              mt-3 text-sm font-semibold
              text-rose-800
            "
          >
            Unable to load developer analytics
          </h2>

          <p
            className="
              mt-2 text-xs text-rose-700
            "
          >
            Check your administrator session
            and backend connection.
          </p>

          <button
            type="button"
            onClick={() =>
              void dashboard.refreshDashboard()
            }
            className="
              mt-4 inline-flex items-center
              gap-2 rounded-lg border
              border-rose-200 bg-white
              px-4 py-2 text-xs font-medium
              text-rose-700
            "
          >
            <RefreshCw size={14} />

            Try again
          </button>
        </div>
      )}

      {/* No Synchronized Data */}

      {dashboard.noDataAvailable && (
        <EmptyState
          message="GitHub Copilot developer data has not been synchronized for this reporting period."
        />
      )}

      {/* KPI Cards */}

      {dashboard.dataAvailable && kpis && (
        <>
          <div
            className="
              grid grid-cols-1 gap-4
              sm:grid-cols-2 xl:grid-cols-4
            "
          >
            <KpiCard
              title="Assigned Licenses"
              value={formatNumber(
                kpis.assigned_licenses,
              )}
              description="Current GitHub Copilot seats"
              icon={<Users size={19} />}
              accent="border-l-blue-500"
              iconColor="bg-blue-50 text-blue-600"
            />

            <KpiCard
              title="Active Developers"
              value={formatNumber(
                kpis.active_assigned_developers,
              )}
              description="Assigned developers with observed activity"
              icon={<UserCheck size={19} />}
              accent="border-l-teal-500"
              iconColor="bg-teal-50 text-teal-600"
            />

            <KpiCard
              title="Observed Adoption"
              value={formatPercentage(
                kpis.observed_adoption_percentage,
              )}
              description="Active assigned developers / assigned seats"
              icon={<TrendingUp size={19} />}
              accent="border-l-violet-500"
              iconColor="bg-violet-50 text-violet-600"
            />

            <KpiCard
              title="AI Credits Used"
              value={formatNumber(
                kpis.total_ai_credits,
                4,
              )}
              description={`${formatNumber(
                kpis.developers_with_credit_data,
              )} developers with credit data`}
              icon={<Coins size={19} />}
              accent="border-l-amber-500"
              iconColor="bg-amber-50 text-amber-600"
            />
          </div>

          {/* Secondary Metrics */}

          <div
            className="
              grid grid-cols-2 gap-4
              rounded-2xl border
              border-slate-200 bg-white
              p-5 shadow-sm lg:grid-cols-4
            "
          >
            {[
              {
                label: "Average active days",
                value: formatNumber(
                  kpis.average_active_days,
                  2,
                ),
                icon: <Activity size={17} />,
                color:
                  "bg-teal-50 text-teal-600",
              },
              {
                label: "User interactions",
                value: formatNumber(
                  kpis.total_interactions,
                ),
                icon: <Bot size={17} />,
                color:
                  "bg-blue-50 text-blue-600",
              },
              {
                label: "Code generations",
                value: formatNumber(
                  kpis.code_generation_activities,
                ),
                icon: <Code2 size={17} />,
                color:
                  "bg-violet-50 text-violet-600",
              },
              {
                label: "Code acceptances",
                value: formatNumber(
                  kpis.code_acceptance_activities,
                ),
                icon: <CheckCircle2 size={17} />,
                color:
                  "bg-emerald-50 text-emerald-600",
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className="
                  flex min-w-0 items-center gap-3
                "
              >
                <div
                  className={`
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-xl ${metric.color}
                  `}
                >
                  {metric.icon}
                </div>

                <div className="min-w-0">
                  <p
                    className="
                      break-words text-lg
                      font-bold text-slate-900
                    "
                  >
                    {metric.value}
                  </p>

                  <p
                    className="
                      text-xs leading-5
                      text-slate-500
                    "
                  >
                    {metric.label}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Developer Rankings */}

          <div
            className="
              grid grid-cols-1 gap-5
              xl:grid-cols-2
            "
          >
            <DeveloperRanking
              dashboard={dashboard}
            />

            <CreditRanking
              dashboard={dashboard}
            />
          </div>

          {/* Activity and Productivity */}

          <div
            className="
              grid grid-cols-1 gap-5
              xl:grid-cols-[0.85fr_1.15fr]
            "
          >
            <ActivityDistribution
              dashboard={dashboard}
            />

            <DeveloperProductivity
              dashboard={dashboard}
            />
          </div>
        </>
      )}

      {/* Developer Directory */}

      {!dashboard.noDataAvailable && (
        <DeveloperDirectory
          dashboard={dashboard}
        />
      )}

      {/* Engagement Insights */}

      {dashboard.dataAvailable && (
        <DeveloperInsights
          dashboard={dashboard}
        />
      )}

      {/* Reporting Footer */}

      {dashboard.dataAvailable && (
        <DeveloperReportingFooter
          dashboard={dashboard}
        />
      )}

      {/* Individual Developer Profile */}

      <DeveloperProfile
        dashboard={dashboard}
      />
    </div>
  );
}