import {
  useRef,
  useState,
} from "react";

import type {
  KeyboardEvent,
} from "react";

import {
  AlertCircle,
  Bot,
  CalendarDays,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Layers3,
  Monitor,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  useGitHubCopilotSurfaces,
} from "./useGitHubCopilotSurfaces";

import GitHubTokenAnalytics from
  "./components/GitHubTokenAnalytics";

import GitHubClientAnalytics from
  "./components/GitHubClientAnalytics";

import GitHubModelAnalytics from
  "./components/GitHubModelAnalytics";

import GitHubLanguageAnalytics from
  "./components/GitHubLanguageAnalytics";

import GitHubFeatureAnalytics from
  "./components/GitHubFeatureAnalytics";

// ============================================================
// SECTION 01 - Dashboard Types
// ============================================================

type SurfaceDashboard = ReturnType<
  typeof useGitHubCopilotSurfaces
>;

type SurfaceTab =
  | "tokens"
  | "clients"
  | "models"
  | "languages"
  | "features";

interface TabConfiguration {
  id: SurfaceTab;
  label: string;
  icon: LucideIcon;
}

interface DashboardProps {
  dashboard: SurfaceDashboard;
}

// ============================================================
// SECTION 02 - Horizontal Tab Configuration
// ============================================================

const SURFACE_TABS: TabConfiguration[] = [
  {
    id: "tokens",
    label: "Token Analytics",
    icon: Cpu,
  },
  {
    id: "clients",
    label: "Clients",
    icon: Monitor,
  },
  {
    id: "models",
    label: "AI Models",
    icon: Bot,
  },
  {
    id: "languages",
    label: "Languages",
    icon: Code2,
  },
  {
    id: "features",
    label: "Features & IDEs",
    icon: Layers3,
  },
];

// ============================================================
// SECTION 03 - Date Formatting
// ============================================================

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
    timeZone: "UTC",
  }).format(date);
}

function formatDateTime(
  value: unknown,
): string {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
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
    second: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

// ============================================================
// SECTION 04 - Reporting Metadata
// ============================================================

function getLastSync(
  quality: unknown,
): string {
  if (
    typeof quality !== "object" ||
    quality === null
  ) {
    return "—";
  }

  const record = quality as Record<
    string,
    unknown
  >;

  return formatDateTime(
    record.last_synchronized_at ??
      record.last_synced_at ??
      record.synchronized_at,
  );
}

// ============================================================
// SECTION 05 - Administrator Access Protection
// ============================================================

function AdministratorAccessRequired() {
  return (
    <div
      className="
        flex min-h-[420px] items-center
        justify-center p-5
      "
    >
      <div
        className="
          flex w-full max-w-xl
          flex-col items-center
          rounded-2xl border
          border-slate-200 bg-white
          px-8 py-12 text-center
          shadow-sm
        "
      >
        <div
          className="
            flex h-16 w-16 items-center
            justify-center rounded-2xl
            bg-blue-50 text-blue-600
          "
        >
          <ShieldCheck size={32} />
        </div>

        <h1
          className="
            mt-5 text-xl font-semibold
            tracking-tight text-slate-900
          "
        >
          Administrator access required
        </h1>

        <p
          className="
            mt-3 max-w-md text-sm
            leading-6 text-slate-500
          "
        >
          Enable Admin Preview to access
          GitHub Copilot token consumption,
          AI model usage and development
          environment analytics.
        </p>
      </div>
    </div>
  );
}

// ============================================================
// SECTION 06 - Dashboard Header
// ============================================================

function SurfaceDashboardHeader({
  dashboard,
}: DashboardProps) {
  const lastSync = getLastSync(
    dashboard.dataQuality,
  );

  return (
    <header>
      {/* Page Heading */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >
        <div
          className="
            flex min-w-0 items-center gap-3
          "
        >
          <div
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-slate-900
              text-white shadow-sm
            "
          >
            <Layers3 size={24} />
          </div>

          <div className="min-w-0">
            <h1
              className="
                text-2xl font-bold
                tracking-tight text-slate-900
              "
            >
              App &amp; Surface Usage
            </h1>

            <p
              className="
                mt-1 text-xs leading-5
                text-slate-500
              "
            >
              Explore GitHub Copilot token
              consumption, AI models, programming
              languages and development environments.
            </p>
          </div>
        </div>

        {/* Reporting Period and Refresh */}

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
              text-slate-600 shadow-sm
            "
            title="Latest synchronized GitHub reporting period"
          >
            <CalendarDays size={15} />

            Latest 28 days
          </div>

          <button
            type="button"
            disabled={dashboard.isFetching}
            onClick={() =>
              void dashboard.refreshDashboard()
            }
            className="
              inline-flex h-10 items-center
              gap-2 rounded-lg border
              border-slate-200 bg-white
              px-4 text-xs font-medium
              text-slate-700 shadow-sm
              transition-colors
              hover:border-teal-300
              hover:bg-teal-50
              hover:text-teal-700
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

            {dashboard.isFetching
              ? "Refreshing..."
              : "Refresh Analytics"}
          </button>
        </div>
      </div>

      {/* Enterprise and Reporting Information */}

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
            {dashboard.enterprise && (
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
            )}

            {dashboard.reportStart &&
              dashboard.reportEnd && (
                <span>
                  {formatDate(
                    dashboard.reportStart,
                  )}

                  {" — "}

                  {formatDate(
                    dashboard.reportEnd,
                  )}
                </span>
              )}
          </div>

          {lastSync !== "—" && (
            <span
              className="
                inline-flex items-center gap-2
              "
            >
              <Database size={13} />

              Last sync: {lastSync} IST
            </span>
          )}
        </div>
      )}
    </header>
  );
}

// ============================================================
// SECTION 07 - Navigation Tab Counts
// ============================================================

function getTabCount(
  tab: SurfaceTab,
  dashboard: SurfaceDashboard,
): number | null {
  if (!dashboard.dataAvailable) {
    return null;
  }

  switch (tab) {
    case "clients":
      return dashboard.clients.length;

    case "models":
      return dashboard.modelTokenUsage.length;

    case "languages":
      return dashboard.languages.length;

    case "features":
      return dashboard.features.length;

    default:
      return null;
  }
}

// ============================================================
// SECTION 08 - Horizontal Navigation Tabs
// ============================================================

interface SurfaceNavigationProps {
  dashboard: SurfaceDashboard;
  activeTab: SurfaceTab;
  onChange: (tab: SurfaceTab) => void;
}

function SurfaceNavigation({
  dashboard,
  activeTab,
  onChange,
}: SurfaceNavigationProps) {
  const buttonRefs = useRef<
    Partial<Record<SurfaceTab, HTMLButtonElement>>
  >({});

  function selectTab(
    tab: SurfaceTab,
  ) {
    onChange(tab);

    const button = buttonRefs.current[tab];

    button?.focus({
      preventScroll: true,
    });

    button?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }

  function handleKeyboard(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex = index;

    switch (event.key) {
      case "ArrowRight":
        nextIndex =
          (index + 1) %
          SURFACE_TABS.length;
        break;

      case "ArrowLeft":
        nextIndex =
          (index - 1 + SURFACE_TABS.length) %
          SURFACE_TABS.length;
        break;

      case "Home":
        nextIndex = 0;
        break;

      case "End":
        nextIndex = SURFACE_TABS.length - 1;
        break;

      default:
        return;
    }

    event.preventDefault();

    const nextTab =
      SURFACE_TABS[nextIndex];

    if (nextTab) {
      selectTab(nextTab.id);
    }
  }

  return (
    <nav
      aria-label="GitHub Copilot surface analytics"
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        px-2 shadow-sm
      "
    >
      <div
        role="tablist"
        aria-label="Surface analytics sections"
        aria-orientation="horizontal"
        className="
          flex min-w-0 items-center
          gap-1 overflow-x-auto
          [scrollbar-width:thin]
        "
      >
        {SURFACE_TABS.map((tab, index) => {
          const Icon = tab.icon;

          const selected =
            activeTab === tab.id;

          const count = getTabCount(
            tab.id,
            dashboard,
          );

          return (
            <button
              key={tab.id}
              ref={(element) => {
                if (element) {
                  buttonRefs.current[tab.id] =
                    element;
                } else {
                  delete buttonRefs.current[
                    tab.id
                  ];
                }
              }}
              id={`github-surface-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={
                `github-surface-panel-${tab.id}`
              }
              tabIndex={selected ? 0 : -1}
              onClick={() =>
                selectTab(tab.id)
              }
              onKeyDown={(event) =>
                handleKeyboard(event, index)
              }
              className={`
                relative inline-flex h-[58px]
                shrink-0 items-center
                justify-center gap-2
                whitespace-nowrap px-4
                text-[13px] font-medium
                transition-colors duration-200
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-inset
                focus-visible:ring-teal-400
                lg:flex-1
                ${
                  selected
                    ? "text-teal-700"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }
              `}
            >
              <Icon
                size={17}
                strokeWidth={
                  selected ? 2.2 : 1.8
                }
                className={
                  selected
                    ? "text-teal-600"
                    : "text-slate-400"
                }
              />

              <span
                className={
                  selected
                    ? "font-semibold"
                    : "font-medium"
                }
              >
                {tab.label}
              </span>

              {count !== null && (
                <span
                  className={`
                    inline-flex min-w-5
                    items-center justify-center
                    rounded-full px-1.5 py-0.5
                    text-[10px] font-semibold
                    ${
                      selected
                        ? "bg-teal-100 text-teal-700"
                        : "bg-slate-100 text-slate-500"
                    }
                  `}
                >
                  {count}
                </span>
              )}

              {selected && (
                <span
                  aria-hidden="true"
                  className="
                    absolute inset-x-3
                    bottom-0 h-[3px]
                    rounded-t-full bg-teal-600
                  "
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// ============================================================
// SECTION 09 - Loading Skeleton
// ============================================================

function SurfaceDashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading GitHub Copilot surface analytics"
      className="space-y-5"
    >
      <span className="sr-only">
        Loading surface analytics...
      </span>

      {/* KPI Cards */}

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
                animate-pulse rounded-2xl
                border border-slate-200
                bg-white p-5 shadow-sm
              "
            >
              <div
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div
                  className="
                    h-3 w-28 rounded
                    bg-slate-200
                  "
                />

                <div
                  className="
                    h-9 w-9 rounded-xl
                    bg-slate-100
                  "
                />
              </div>

              <div
                className="
                  mt-4 h-8 w-24 rounded
                  bg-slate-200
                "
              />

              <div
                className="
                  mt-3 h-3 w-36 rounded
                  bg-slate-100
                "
              />
            </div>
          ),
        )}
      </div>

      {/* Secondary Metrics */}

      <div
        className="
          grid animate-pulse grid-cols-2
          gap-5 rounded-2xl border
          border-slate-200 bg-white
          p-5 lg:grid-cols-4
        "
      >
        {Array.from({ length: 4 }).map(
          (_, index) => (
            <div
              key={index}
              className="
                flex items-center gap-3
              "
            >
              <div
                className="
                  h-10 w-10 shrink-0
                  rounded-xl bg-slate-100
                "
              />

              <div className="space-y-2">
                <div
                  className="
                    h-5 w-16 rounded
                    bg-slate-200
                  "
                />

                <div
                  className="
                    h-3 w-24 rounded
                    bg-slate-100
                  "
                />
              </div>
            </div>
          ),
        )}
      </div>

      {/* Chart Containers */}

      <div
        className="
          grid grid-cols-1 gap-5
          xl:grid-cols-[1.6fr_1fr]
        "
      >
        {[1, 2].map((item) => (
          <div
            key={item}
            className="
              animate-pulse rounded-2xl
              border border-slate-200
              bg-white p-5 shadow-sm
            "
          >
            <div
              className="
                h-4 w-44 rounded bg-slate-200
              "
            />

            <div
              className="
                mt-3 h-3 w-56 rounded
                bg-slate-100
              "
            />

            <div
              className="
                mt-6 h-72 rounded-xl
                bg-slate-100
              "
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SECTION 10 - Error State
// ============================================================

function SurfaceDashboardError({
  dashboard,
}: DashboardProps) {
  return (
    <div
      role="alert"
      className="
        flex min-h-80 flex-col
        items-center justify-center
        rounded-2xl border border-rose-200
        bg-rose-50/70 p-8 text-center
      "
    >
      <div
        className="
          flex h-14 w-14 items-center
          justify-center rounded-full
          bg-rose-100 text-rose-600
        "
      >
        <AlertCircle size={28} />
      </div>

      <h2
        className="
          mt-4 text-base font-semibold
          text-rose-800
        "
      >
        Unable to load surface analytics
      </h2>

      <p
        className="
          mt-2 max-w-md text-sm
          leading-6 text-rose-700
        "
      >
        GitHub Copilot analytics could not be
        retrieved. Check your administrator
        session and backend connection.
      </p>

      <button
        type="button"
        disabled={dashboard.isFetching}
        onClick={() =>
          void dashboard.refreshDashboard()
        }
        className="
          mt-5 inline-flex items-center
          gap-2 rounded-lg border
          border-rose-200 bg-white
          px-4 py-2.5 text-xs
          font-medium text-rose-700
          shadow-sm transition-colors
          hover:bg-rose-100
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

        Try again
      </button>
    </div>
  );
}

// ============================================================
// SECTION 11 - Empty Dashboard
// ============================================================

function SurfaceDashboardEmpty({
  dashboard,
}: DashboardProps) {
  return (
    <div
      className="
        flex min-h-80 flex-col
        items-center justify-center
        rounded-2xl border border-dashed
        border-slate-300 bg-white
        p-8 text-center
      "
    >
      <div
        className="
          flex h-14 w-14 items-center
          justify-center rounded-2xl
          bg-slate-100 text-slate-500
        "
      >
        <Database size={28} />
      </div>

      <h2
        className="
          mt-4 text-base font-semibold
          text-slate-900
        "
      >
        No surface analytics available
      </h2>

      <p
        className="
          mt-2 max-w-md text-sm
          leading-6 text-slate-500
        "
      >
        GitHub Copilot surface metrics are
        unavailable for the current reporting
        period. Data will appear after a
        successful surface synchronization.
      </p>

      <button
        type="button"
        disabled={dashboard.isFetching}
        onClick={() =>
          void dashboard.refreshDashboard()
        }
        className="
          mt-5 inline-flex items-center
          gap-2 rounded-lg border
          border-slate-200 bg-white
          px-4 py-2.5 text-xs font-medium
          text-slate-700 shadow-sm
          hover:bg-slate-50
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
  );
}

// ============================================================
// SECTION 12 - Reporting Coverage
// ============================================================

function SurfaceReportingCoverage({
  dashboard,
}: DashboardProps) {
  const observedDays =
    dashboard.observedDays;

  const missingDays =
    dashboard.missingDays;

  const coverageAvailable =
    observedDays !== null &&
    missingDays !== null;

  const totalDays =
    coverageAvailable
      ? observedDays + missingDays
      : null;

  if (
    !coverageAvailable ||
    totalDays === null ||
    totalDays <= 0 ||
    missingDays === 0
  ) {
    return null;
  }

  return (
    <div
      className="
        flex items-start gap-3
        rounded-xl border border-blue-100
        bg-blue-50/70 px-4 py-3
      "
    >
      <AlertCircle
        size={17}
        className="
          mt-0.5 shrink-0 text-blue-600
        "
      />

      <div>
        <p
          className="
            text-xs font-semibold
            text-blue-800
          "
        >
          Reporting coverage
        </p>

        <p
          className="
            mt-1 text-xs leading-5
            text-blue-700
          "
        >
          Activity records are available for{" "}
          {observedDays} of {totalDays} days.
          Days without records may reflect
          inactivity or unavailable telemetry.
        </p>
      </div>
    </div>
  );
}

// ============================================================
// SECTION 13 - Dashboard Content
// ============================================================

interface SurfaceContentProps {
  dashboard: SurfaceDashboard;
  activeTab: SurfaceTab;
}

function SurfaceDashboardContent({
  dashboard,
  activeTab,
}: SurfaceContentProps) {
  return (
    <>
      {SURFACE_TABS.map((tab) => {
        const active = activeTab === tab.id;

        return (
          <div
            key={tab.id}
            id={`github-surface-panel-${tab.id}`}
            role="tabpanel"
            aria-labelledby={
              `github-surface-tab-${tab.id}`
            }
            hidden={!active}
            tabIndex={active ? 0 : -1}
            className="
              min-w-0 outline-none
              focus-visible:ring-2
              focus-visible:ring-teal-400
              focus-visible:ring-offset-2
            "
          >
            {active && (
              <>
                {tab.id === "tokens" && (
                  <GitHubTokenAnalytics
                    dashboard={dashboard}
                  />
                )}

                {tab.id === "clients" && (
                  <GitHubClientAnalytics
                    dashboard={dashboard}
                  />
                )}

                {tab.id === "models" && (
                  <GitHubModelAnalytics
                    dashboard={dashboard}
                  />
                )}

                {tab.id === "languages" && (
                  <GitHubLanguageAnalytics
                    dashboard={dashboard}
                  />
                )}

                {tab.id === "features" && (
                  <GitHubFeatureAnalytics
                    dashboard={dashboard}
                  />
                )}
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

// ============================================================
// SECTION 14 - Shared Surface Reporting Footer
// ============================================================

function SurfaceReportingFooter({
  dashboard,
}: DashboardProps) {
  const observedDays =
    dashboard.observedDays;

  const missingDays =
    dashboard.missingDays;

  const totalDays =
    observedDays !== null &&
    missingDays !== null
      ? observedDays + missingDays
      : null;

  const completeCoverage =
    observedDays !== null &&
    observedDays > 0 &&
    missingDays === 0;

  const coverageKnown =
    totalDays !== null &&
    totalDays > 0;

  return (
    <footer
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        px-5 py-4 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >
        {/* Data Source */}

        <div
          className="
            flex min-w-0 items-center gap-3
          "
        >
          <Database
            size={18}
            className="
              shrink-0 text-slate-400
            "
          />

          <div>
            <p
              className="
                text-xs font-semibold
                text-slate-700
              "
            >
              GitHub Copilot Usage Metrics
            </p>

            <p
              className="
                mt-1 text-[11px] leading-5
                text-slate-500
              "
            >
              {coverageKnown
                ? `${observedDays} of ${totalDays} reporting days contain observations`
                : "Reporting coverage unavailable"}
            </p>
          </div>
        </div>

        {/* Coverage Badge */}

        <span
          className={`
            inline-flex items-center
            gap-1.5 rounded-full px-3
            py-1.5 text-[11px]
            font-medium
            ${
              completeCoverage
                ? "bg-emerald-50 text-emerald-700"
                : coverageKnown
                  ? "bg-amber-50 text-amber-700"
                  : "bg-slate-100 text-slate-600"
            }
          `}
        >
          {completeCoverage ? (
            <CheckCircle2 size={13} />
          ) : (
            <AlertCircle size={13} />
          )}

          {completeCoverage
            ? "Complete reporting period"
            : coverageKnown
              ? "Partial reporting period"
              : "Coverage unavailable"}
        </span>
      </div>

      {/* Expandable Reporting Details */}

      <details
        className="
          mt-4 border-t border-slate-100
          pt-3
        "
      >
        <summary
          className="
            cursor-pointer text-xs
            font-medium text-slate-600
            transition-colors
            hover:text-teal-700
          "
        >
          Data sources and reporting details
        </summary>

        <div className="mt-4 space-y-4">
          <div
            className="
              grid grid-cols-1 gap-3
              sm:grid-cols-2 xl:grid-cols-4
            "
          >
            <div
              className="
                rounded-xl bg-slate-50 p-3
              "
            >
              <p
                className="
                  text-[11px] text-slate-500
                "
              >
                Reporting period
              </p>

              <p
                className="
                  mt-1 text-xs font-semibold
                  text-slate-800
                "
              >
                {formatDate(
                  dashboard.reportStart,
                )}

                {" — "}

                {formatDate(
                  dashboard.reportEnd,
                )}
              </p>
            </div>

            <div
              className="
                rounded-xl bg-slate-50 p-3
              "
            >
              <p
                className="
                  text-[11px] text-slate-500
                "
              >
                Client token coverage
              </p>

              <p
                className={`
                  mt-1 text-xs font-semibold
                  ${
                    dashboard.completeTokenCoverage
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }
                `}
              >
                {!dashboard.hasTokenData
                  ? "Unavailable"
                  : dashboard.completeTokenCoverage
                    ? "Complete"
                    : "Partial"}
              </p>
            </div>

            <div
              className="
                rounded-xl bg-slate-50 p-3
              "
            >
              <p
                className="
                  text-[11px] text-slate-500
                "
              >
                Model token coverage
              </p>

              <p
                className={`
                  mt-1 text-xs font-semibold
                  ${
                    dashboard.completeModelTokenCoverage
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }
                `}
              >
                {!dashboard.hasModelData
                  ? "Unavailable"
                  : dashboard.completeModelTokenCoverage
                    ? "Complete"
                    : "Partial"}
              </p>
            </div>

            <div
              className="
                rounded-xl bg-slate-50 p-3
              "
            >
              <p
                className="
                  text-[11px] text-slate-500
                "
              >
                Average token coverage
              </p>

              <p
                className={`
                  mt-1 text-xs font-semibold
                  ${
                    dashboard.completeAverageCoverage
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }
                `}
              >
                {dashboard.averageTokensPerRequest ===
                null
                  ? "Unavailable"
                  : dashboard.completeAverageCoverage
                    ? "Complete"
                    : "Partial"}
              </p>
            </div>
          </div>

          <div
            className="
              rounded-xl border
              border-slate-100 p-4
            "
          >
            <h3
              className="
                text-xs font-semibold
                text-slate-700
              "
            >
              Reporting methodology
            </h3>

            <ul
              className="
                mt-2 list-disc space-y-2
                pl-5 text-xs leading-5
                text-slate-500
              "
            >
              <li>
                Analytics are derived from
                synchronized GitHub Copilot
                usage reports.
              </li>

              <li>
                Client and model breakdowns
                represent overlapping views of
                token consumption.
              </li>

              <li>
                Developers may use multiple
                clients, languages, models
                and features.
              </li>

              <li>
                Token consumption does not
                directly represent monetary cost.
              </li>

              <li>
                Missing values indicate
                unavailable observations.
                Reported zero values are
                preserved.
              </li>

              {dashboard.sourceLimitations.map(
                (limitation, index) => (
                  <li key={index}>
                    {limitation}
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </details>
    </footer>
  );
}

// ============================================================
// SECTION 15 - Main App and Surface Usage Dashboard
// ============================================================

export default function GitHubCopilotSurfaces() {
  // ----------------------------------------------------------
  // Single Shared Dashboard Query
  // ----------------------------------------------------------

  const dashboard =
    useGitHubCopilotSurfaces();

  // ----------------------------------------------------------
  // Default Horizontal Tab
  // ----------------------------------------------------------

  const [activeTab, setActiveTab] =
    useState<SurfaceTab>("tokens");

  // ----------------------------------------------------------
  // Administrator Access Protection
  // ----------------------------------------------------------

  if (!dashboard.enabled) {
    return (
      <AdministratorAccessRequired />
    );
  }

  // ----------------------------------------------------------
  // Main Dashboard Layout
  // ----------------------------------------------------------

  return (
    <section
      className="
        min-w-0 space-y-5
        p-4 sm:p-6 lg:p-7
      "
    >
      {/* Dashboard Header */}

      <SurfaceDashboardHeader
        dashboard={dashboard}
      />

      {/* Horizontal Navigation */}

      <SurfaceNavigation
        dashboard={dashboard}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {/* Refresh Status */}

      {dashboard.isRefreshing &&
        dashboard.dataAvailable && (
          <div
            role="status"
            className="
              flex items-center gap-2
              rounded-xl border
              border-teal-100 bg-teal-50
              px-4 py-3 text-xs
              font-medium text-teal-700
            "
          >
            <RefreshCw
              size={15}
              className="animate-spin"
            />

            Updating GitHub Copilot analytics...
          </div>
        )}

      {/* Dashboard Loading */}

      {dashboard.isLoading && (
        <SurfaceDashboardLoading />
      )}

      {/* Dashboard Error */}

      {!dashboard.isLoading &&
        dashboard.isError && (
          <SurfaceDashboardError
            dashboard={dashboard}
          />
        )}

      {/* Dashboard Empty State */}

      {!dashboard.isLoading &&
        !dashboard.isError &&
        dashboard.noDataAvailable && (
          <SurfaceDashboardEmpty
            dashboard={dashboard}
          />
        )}

      {/* Live Dashboard Data */}

      {!dashboard.isLoading &&
        !dashboard.isError &&
        dashboard.dataAvailable && (
          <>
            {/* Reporting Coverage */}

            <SurfaceReportingCoverage
              dashboard={dashboard}
            />

            {/* Active Analytics Component */}

            <SurfaceDashboardContent
              dashboard={dashboard}
              activeTab={activeTab}
            />

            {/* Shared Reporting Footer */}

            <SurfaceReportingFooter
              dashboard={dashboard}
            />
          </>
        )}
    </section>
  );
}