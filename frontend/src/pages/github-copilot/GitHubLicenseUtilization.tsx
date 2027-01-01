import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Database,
  Info,
  KeyRound,
  Lightbulb,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

import {
  useGitHubScope,
} from "../admin/AdminIntegration";

import {
  useGitHubLicenseUtilization,
} from "./useGitHubLicenseUtilization";

import GitHubLicenseOverview from
  "./components/GitHubLicenseOverview";

import GitHubLicenseActivity from
  "./components/GitHubLicenseActivity";

import GitHubLicenseInventory from
  "./components/GitHubLicenseInventory";

import GitHubCopilotFooter from
  "./components/GitHubCopilotFooter";

import type {
  GitHubLicenseDeveloper,
  GitHubLicenseInsight,
} from "../../schemas/githubCopilotLicenseUtilization.schema";


// ============================================================
// SECTION 01 - Shared Types
// ============================================================

interface DashboardHeaderProps {

  enterprise: string | null;

  reportStart: string | null;

  reportEnd: string | null;

  lastSyncAt: string | null;

  reportingDays: number;

  isRefreshing: boolean;

  onRefresh: () => Promise<void>;

}


interface ErrorStateProps {

  message: string;

  onRetry: () => Promise<void>;

  isRefreshing: boolean;

}


interface EmptyStateProps {

  onRefresh: () => Promise<void>;

  isRefreshing: boolean;

}


interface InsightsProps {

  insights: GitHubLicenseInsight[];

}


interface DeveloperProfileProps {

  developer: GitHubLicenseDeveloper;

  reportingDays: number;

  onClose: () => void;

}


interface ProfileFieldProps {

  label: string;

  value: string;

}


// ============================================================
// SECTION 02 - Shared Formatting Helpers
// ============================================================

const PANEL_CLASS_NAME = [

  "rounded-2xl",

  "border border-slate-200",

  "bg-white",

  "shadow-sm",

].join(" ");


const countFormatter = new Intl.NumberFormat(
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

  return countFormatter.format(value);

}


function formatDays(
  value: number | null,
): string {

  if (value === null) {
    return "Unavailable";
  }

  return `${formatCount(value)} ${
    value === 1 ? "day" : "days"
  }`;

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


function formatSyncTime(
  value: string | null,
): string {

  if (!value) {
    return "Unavailable";
  }

  const normalized =
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
      ? value
      : `${value}Z`;

  const parsed = new Date(normalized);

  if (!Number.isFinite(parsed.getTime())) {
    return "Unavailable";
  }

  const formatted = new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    },
  ).format(parsed);

  return `${formatted} IST`;

}


function formatLabel(
  value: string,
): string {

  return value
    .replace(/[_-]/g, " ")
    .replace(
      /\b\w/g,
      (character) => character.toUpperCase(),
    );

}


// ============================================================
// SECTION 03 - Dashboard Header
// ============================================================

function DashboardHeader({

  enterprise,

  reportStart,

  reportEnd,

  lastSyncAt,

  reportingDays,

  isRefreshing,

  onRefresh,

}: DashboardHeaderProps) {

  return (

    <header className="space-y-5">

      <div
        className={[
          "flex flex-col justify-between gap-4",
          "xl:flex-row xl:items-center",
        ].join(" ")}
      >

        {/* Dashboard identity */}

        <div className="flex min-w-0 items-start gap-3">

          <div
            className={[
              "flex h-12 w-12 shrink-0",
              "items-center justify-center",
              "rounded-xl bg-slate-900",
              "text-white shadow-sm",
            ].join(" ")}
          >

            <KeyRound
              size={24}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <h1
              className={[
                "text-2xl font-bold",
                "tracking-tight text-slate-900",
              ].join(" ")}
            >

              License Utilization

            </h1>

            <p className="mt-1 text-sm leading-5 text-slate-500">

              Monitor GitHub Copilot license assignments,
              developer engagement and inactive seats.

            </p>

          </div>

        </div>

        {/* Dashboard controls */}

        <div className="flex flex-wrap items-center gap-3">

          <div
            className={[
              "inline-flex h-10 items-center gap-2",
              "rounded-lg border border-slate-200",
              "bg-white px-4 shadow-sm",
              "text-sm font-medium text-slate-600",
            ].join(" ")}
          >

            <CalendarDays
              size={16}
              className="text-slate-500"
              aria-hidden="true"
            />

            Latest {reportingDays} days

          </div>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isRefreshing}
            className={[
              "inline-flex h-10 items-center gap-2",
              "rounded-lg border border-slate-200",
              "bg-white px-4 shadow-sm",
              "text-sm font-medium text-slate-700",
              "transition-colors",
              "hover:border-teal-300",
              "hover:bg-teal-50",
              "hover:text-teal-700",
              "disabled:cursor-not-allowed",
              "disabled:opacity-60",
              "focus-visible:outline-none",
              "focus-visible:ring-2",
              "focus-visible:ring-teal-500",
            ].join(" ")}
          >

            <RefreshCw
              size={16}
              className={
                isRefreshing
                  ? "animate-spin"
                  : ""
              }
              aria-hidden="true"
            />

            {isRefreshing
              ? "Refreshing..."
              : "Refresh Analytics"}

          </button>

        </div>

      </div>

      {/* Enterprise and synchronization information */}

      <div
        className={[
          "flex flex-col justify-between gap-3",
          "sm:flex-row sm:items-center",
        ].join(" ")}
      >

        <div
          className={[
            "flex flex-wrap items-center",
            "gap-x-4 gap-y-2",
            "text-xs text-slate-500",
          ].join(" ")}
        >

          <div className="flex items-center gap-2">

            <span
              className={[
                "h-2 w-2 rounded-full",
                enterprise
                  ? "bg-emerald-500"
                  : "bg-slate-300",
              ].join(" ")}
              aria-hidden="true"
            />

            <span className="font-medium text-slate-600">

              {enterprise ?? "GitHub Copilot"}

            </span>

          </div>

          {reportStart && reportEnd && (

            <div className="flex items-center gap-1.5">

              <CalendarDays
                size={14}
                aria-hidden="true"
              />

              {formatDate(reportStart)}
              {" – "}
              {formatDate(reportEnd)}

            </div>

          )}

        </div>

        {lastSyncAt && (

          <div
            className={[
              "flex items-center gap-1.5",
              "text-xs text-slate-500",
            ].join(" ")}
          >

            <Clock3
              size={14}
              aria-hidden="true"
            />

            Last sync: {formatSyncTime(lastSyncAt)}

          </div>

        )}

      </div>

    </header>

  );

}


// ============================================================
// SECTION 04 - Administrator Access Protection
// ============================================================

function AdministratorAccessRequired() {

  return (

    <section
      role="status"
      className={[
        PANEL_CLASS_NAME,
        "flex min-h-[360px] flex-col",
        "items-center justify-center",
        "px-6 py-12 text-center",
      ].join(" ")}
    >

      <div
        className={[
          "flex h-16 w-16 items-center",
          "justify-center rounded-2xl",
          "bg-blue-50 text-blue-600",
        ].join(" ")}
      >

        <LockKeyhole
          size={30}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <h2 className="mt-5 text-lg font-semibold text-slate-900">

        Administrator Access Required

      </h2>

      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">

        GitHub Copilot license utilization contains individual
        developer assignment and activity information.
        Verify your administrator session to continue.

      </p>

      <div
        className={[
          "mt-5 inline-flex items-center",
          "gap-2 rounded-full bg-slate-100",
          "px-4 py-2 text-xs font-medium",
          "text-slate-600",
        ].join(" ")}
      >

        <ShieldCheck
          size={15}
          aria-hidden="true"
        />

        Restricted administrator dashboard

      </div>

    </section>

  );

}


// ============================================================
// SECTION 05 - Dashboard Loading Skeleton
// ============================================================

function DashboardLoading() {

  return (

    <div
      role="status"
      aria-label="Loading GitHub Copilot license utilization"
      className="space-y-5"
    >

      <span className="sr-only">

        Loading license utilization analytics.

      </span>

      <div
        className={[
          "grid grid-cols-1 gap-4",
          "sm:grid-cols-2 xl:grid-cols-3",
        ].join(" ")}
      >

        {Array.from(
          { length: 6 },
          (_, index) => (

            <div
              key={index}
              className={[
                PANEL_CLASS_NAME,
                "p-5",
                "motion-safe:animate-pulse",
              ].join(" ")}
            >

              <div className="flex justify-between gap-3">

                <div className="flex-1">

                  <div className="h-3 w-32 rounded bg-slate-200" />

                  <div className="mt-4 h-8 w-20 rounded bg-slate-200" />

                </div>

                <div className="h-10 w-10 rounded-xl bg-slate-100" />

              </div>

              <div className="mt-4 h-3 w-4/5 rounded bg-slate-100" />

            </div>

          ),
        )}

      </div>

      <div
        className={[
          "grid grid-cols-1 gap-5",
          "xl:grid-cols-2",
        ].join(" ")}
      >

        {[0, 1].map((index) => (

          <div
            key={index}
            className={[
              PANEL_CLASS_NAME,
              "p-6 motion-safe:animate-pulse",
            ].join(" ")}
          >

            <div className="h-5 w-48 rounded bg-slate-200" />

            <div className="mt-3 h-3 w-3/4 rounded bg-slate-100" />

            <div className="mt-6 h-[300px] rounded-xl bg-slate-100" />

          </div>

        ))}

      </div>

      <div
        className={[
          PANEL_CLASS_NAME,
          "p-6 motion-safe:animate-pulse",
        ].join(" ")}
      >

        <div className="h-5 w-52 rounded bg-slate-200" />

        <div className="mt-6 space-y-4">

          {Array.from(
            { length: 5 },
            (_, index) => (

              <div
                key={index}
                className="h-12 rounded-lg bg-slate-100"
              />

            ),
          )}

        </div>

      </div>

    </div>

  );

}


// ============================================================
// SECTION 06 - Error State
// ============================================================

function DashboardError({

  message,

  onRetry,

  isRefreshing,

}: ErrorStateProps) {

  return (

    <section
      role="alert"
      className={[
        "flex min-h-[320px] flex-col",
        "items-center justify-center",
        "rounded-2xl border border-rose-200",
        "bg-rose-50/70 px-6 py-12 text-center",
      ].join(" ")}
    >

      <div
        className={[
          "flex h-14 w-14 items-center",
          "justify-center rounded-full",
          "bg-rose-100 text-rose-600",
        ].join(" ")}
      >

        <AlertCircle
          size={28}
          aria-hidden="true"
        />

      </div>

      <h2 className="mt-5 text-lg font-semibold text-rose-900">

        Unable to load license utilization

      </h2>

      <p className="mt-2 max-w-lg text-sm leading-6 text-rose-700">

        {message}

      </p>

      <button
        type="button"
        onClick={() => void onRetry()}
        disabled={isRefreshing}
        className={[
          "mt-6 inline-flex items-center gap-2",
          "rounded-lg border border-rose-200",
          "bg-white px-4 py-2.5",
          "text-sm font-medium text-rose-700",
          "shadow-sm transition-colors",
          "hover:bg-rose-50",
          "disabled:opacity-60",
        ].join(" ")}
      >

        <RefreshCw
          size={16}
          className={
            isRefreshing
              ? "animate-spin"
              : ""
          }
          aria-hidden="true"
        />

        {isRefreshing
          ? "Retrying..."
          : "Try again"}

      </button>

    </section>

  );

}


// ============================================================
// SECTION 07 - Empty Dashboard
// ============================================================

function DashboardEmpty({

  onRefresh,

  isRefreshing,

}: EmptyStateProps) {

  return (

    <section
      role="status"
      className={[
        PANEL_CLASS_NAME,
        "flex min-h-[340px] flex-col",
        "items-center justify-center",
        "px-6 py-12 text-center",
      ].join(" ")}
    >

      <div
        className={[
          "flex h-16 w-16 items-center",
          "justify-center rounded-2xl",
          "bg-slate-100 text-slate-400",
        ].join(" ")}
      >

        <Database
          size={30}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <h2 className="mt-5 text-lg font-semibold text-slate-900">

        No License Analytics Available

      </h2>

      <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">

        License utilization analytics will become available
        after GitHub Copilot enterprise and developer
        synchronization has completed.

      </p>

      <button
        type="button"
        disabled={isRefreshing}
        onClick={() => void onRefresh()}
        className={[
          "mt-6 inline-flex items-center gap-2",
          "rounded-lg bg-teal-600 px-4 py-2.5",
          "text-sm font-medium text-white",
          "transition-colors hover:bg-teal-700",
          "disabled:opacity-60",
        ].join(" ")}
      >

        <RefreshCw
          size={16}
          className={
            isRefreshing
              ? "animate-spin"
              : ""
          }
          aria-hidden="true"
        />

        Refresh Analytics

      </button>

    </section>

  );

}


// ============================================================
// SECTION 08 - Dynamic License Utilization Insights
// ============================================================

function LicenseInsights({

  insights,

}: InsightsProps) {

  if (insights.length === 0) {
    return null;
  }

  return (

    <section
      className={[
        PANEL_CLASS_NAME,
        "p-5 sm:p-6",
      ].join(" ")}
    >

      <div className="flex items-start justify-between gap-4">

        <div className="flex items-start gap-3">

          <div
            className={[
              "flex h-11 w-11 shrink-0",
              "items-center justify-center",
              "rounded-xl bg-violet-50",
              "text-violet-600",
            ].join(" ")}
          >

            <Lightbulb
              size={22}
              strokeWidth={1.9}
              aria-hidden="true"
            />

          </div>

          <div>

            <h2 className="text-lg font-semibold text-slate-900">

              License Utilization Insights

            </h2>

            <p className="mt-1 text-xs leading-5 text-slate-500">

              Key observations from the latest synchronized
              license inventory and developer activity.

            </p>

          </div>

        </div>

        <span
          className={[
            "shrink-0 rounded-full",
            "bg-violet-50 px-3 py-1.5",
            "text-xs font-semibold text-violet-700",
          ].join(" ")}
        >

          {insights.length} insights

        </span>

      </div>

      <div
        className={[
          "mt-6 grid grid-cols-1",
          "gap-4 lg:grid-cols-2",
        ].join(" ")}
      >

        {insights.map((insight) => {

          const styles = {

            info: {
              background: "bg-blue-50/50",
              border: "border-blue-100",
              iconBackground: "bg-blue-100",
              iconColor: "text-blue-600",
              icon: Info,
            },

            warning: {
              background: "bg-amber-50/50",
              border: "border-amber-100",
              iconBackground: "bg-amber-100",
              iconColor: "text-amber-600",
              icon: AlertCircle,
            },

            success: {
              background: "bg-emerald-50/50",
              border: "border-emerald-100",
              iconBackground: "bg-emerald-100",
              iconColor: "text-emerald-600",
              icon: CheckCircle2,
            },

            critical: {
              background: "bg-rose-50/50",
              border: "border-rose-100",
              iconBackground: "bg-rose-100",
              iconColor: "text-rose-600",
              icon: AlertCircle,
            },

          }[insight.severity];

          const Icon = styles.icon;

          return (

            <article
              key={insight.code}
              className={[
                "flex items-start gap-3",
                "rounded-xl border p-4",
                styles.background,
                styles.border,
              ].join(" ")}
            >

              <div
                className={[
                  "flex h-9 w-9 shrink-0",
                  "items-center justify-center",
                  "rounded-lg",
                  styles.iconBackground,
                  styles.iconColor,
                ].join(" ")}
              >

                <Icon
                  size={18}
                  aria-hidden="true"
                />

              </div>

              <div className="min-w-0">

                <h3 className="text-sm font-semibold text-slate-900">

                  {insight.title}

                </h3>

                <p className="mt-1.5 text-sm leading-6 text-slate-600">

                  {insight.description}

                </p>

              </div>

            </article>

          );

        })}

      </div>

    </section>

  );

}


// ============================================================
// SECTION 09 - Developer Profile Field
// ============================================================

function ProfileField({

  label,

  value,

}: ProfileFieldProps) {

  return (

    <div
      className={[
        "min-w-0 rounded-xl",
        "border border-slate-100",
        "bg-slate-50/80 px-4 py-3",
      ].join(" ")}
    >

      <p className="text-xs font-medium text-slate-500">

        {label}

      </p>

      <p
        className={[
          "mt-1.5 break-words",
          "text-sm font-semibold text-slate-900",
        ].join(" ")}
      >

        {value}

      </p>

    </div>

  );

}


// ============================================================
// SECTION 10 - Developer License Profile Dialog
// ============================================================

function DeveloperLicenseProfile({

  developer,

  reportingDays,

  onClose,

}: DeveloperProfileProps) {

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {

    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow = "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {

      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow =
        previousOverflow;

      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }

    };

  }, []);

  return (

    <dialog
      ref={dialogRef}
      aria-labelledby="github-license-profile-title"
      onCancel={(event) => {

        event.preventDefault();

        onClose();

      }}
      onClick={(event) => {

        if (event.target === event.currentTarget) {
          onClose();
        }

      }}
      className={[
        "fixed inset-0 m-auto",
        "max-h-[90vh] w-[calc(100%-2rem)]",
        "max-w-2xl overflow-hidden",
        "rounded-2xl border border-slate-200",
        "bg-white p-0 shadow-2xl",
        "backdrop:bg-slate-950/40",
        "backdrop:backdrop-blur-sm",
      ].join(" ")}
    >

      <div className="flex max-h-[90vh] flex-col">

        {/* Dialog header */}

        <div
          className={[
            "flex shrink-0 items-center justify-between",
            "gap-4 border-b border-slate-200",
            "px-5 py-5 sm:px-6",
          ].join(" ")}
        >

          <div className="flex min-w-0 items-center gap-3">

            <div
              className={[
                "flex h-12 w-12 shrink-0",
                "items-center justify-center",
                "rounded-xl bg-blue-50",
                "text-blue-600",
              ].join(" ")}
            >

              <UserRound
                size={24}
                aria-hidden="true"
              />

            </div>

            <div className="min-w-0">

              <p
                className={[
                  "text-[11px] font-semibold uppercase",
                  "tracking-wider text-blue-600",
                ].join(" ")}
              >

                Developer License Profile

              </p>

              <h2
                id="github-license-profile-title"
                className={[
                  "mt-1 truncate text-lg",
                  "font-semibold text-slate-900",
                ].join(" ")}
              >

                {developer.github_login}

              </h2>

            </div>

          </div>

          <button
            type="button"
            aria-label="Close developer license profile"
            onClick={onClose}
            className={[
              "flex h-9 w-9 shrink-0",
              "items-center justify-center",
              "rounded-lg border border-slate-200",
              "text-slate-500 transition-colors",
              "hover:bg-slate-100",
            ].join(" ")}
          >

            <X
              size={18}
              aria-hidden="true"
            />

          </button>

        </div>

        {/* Dialog content */}

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">

          {developer.pending_cancellation && (

            <div
              className={[
                "flex items-start gap-3",
                "rounded-xl border border-amber-200",
                "bg-amber-50 p-4",
              ].join(" ")}
            >

              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />

              <div>

                <h3 className="text-sm font-semibold text-amber-900">

                  License Cancellation Scheduled

                </h3>

                <p className="mt-1 text-xs leading-5 text-amber-800">

                  Scheduled cancellation date:{" "}

                  {formatDate(
                    developer.pending_cancellation_date,
                  )}

                </p>

              </div>

            </div>

          )}

          {/* Assignment information */}

          <section>

            <div className="mb-3 flex items-center gap-2">

              <KeyRound
                size={17}
                className="text-slate-500"
                aria-hidden="true"
              />

              <h3 className="text-sm font-semibold text-slate-900">

                License Assignment

              </h3>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              <ProfileField
                label="License Plan"
                value={formatLabel(
                  developer.license_plan,
                )}
              />

              <ProfileField
                label="Assigned Date"
                value={formatDate(
                  developer.license_created_at,
                )}
              />

              <ProfileField
                label="License Age"
                value={formatDays(
                  developer.license_age_days,
                )}
              />

              <ProfileField
                label="Cancellation Status"
                value={formatLabel(
                  developer.cancellation_status,
                )}
              />

            </div>

          </section>

          {/* Developer activity */}

          <section>

            <div className="mb-3 flex items-center gap-2">

              <Activity
                size={17}
                className="text-slate-500"
                aria-hidden="true"
              />

              <h3 className="text-sm font-semibold text-slate-900">

                Developer Activity

              </h3>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              <ProfileField
                label="Usage Status"
                value={formatLabel(
                  developer.activity_status,
                )}
              />

              <ProfileField
                label="Active Days"
                value={
                  developer.has_usage_records
                    ? `${developer.active_days} of ${reportingDays} days`
                    : "No usage records"
                }
              />

              <ProfileField
                label="Last Recorded Activity"
                value={
                  developer.license_last_activity_at
                    ? formatDate(
                        developer.license_last_activity_at,
                      )
                    : "Not recorded"
                }
              />

              <ProfileField
                label="Inactive Days"
                value={formatDays(
                  developer.inactive_days,
                )}
              />

              <ProfileField
                label="Last Activity Editor"
                value={
                  developer.last_activity_editor ??
                  "Unavailable"
                }
              />

              <ProfileField
                label="Inactivity Classification"
                value={formatLabel(
                  developer.inactivity_status,
                )}
              />

              <ProfileField
                label="First Observed Activity"
                value={formatDate(
                  developer.first_observed_activity,
                )}
              />

              <ProfileField
                label="Last Observed Activity"
                value={formatDate(
                  developer.last_observed_activity,
                )}
              />

            </div>

          </section>

          {/* Reporting coverage */}

          <section>

            <div className="mb-3 flex items-center gap-2">

              <Database
                size={17}
                className="text-slate-500"
                aria-hidden="true"
              />

              <h3 className="text-sm font-semibold text-slate-900">

                Reporting Coverage

              </h3>

            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

              <ProfileField
                label="Reported Days"
                value={formatCount(
                  developer.reported_days,
                )}
              />

              <ProfileField
                label="Known Activity Days"
                value={formatCount(
                  developer.known_activity_days,
                )}
              />

              <ProfileField
                label="Telemetry Days"
                value={formatCount(
                  developer.telemetry_days,
                )}
              />

            </div>

          </section>

          <div
            className={[
              "flex items-start gap-2",
              "rounded-xl bg-blue-50/70 p-4",
            ].join(" ")}
          >

            <Info
              size={16}
              className="mt-0.5 shrink-0 text-blue-600"
              aria-hidden="true"
            />

            <p className="text-xs leading-5 text-blue-800">

              Activity information reflects synchronized GitHub
              Copilot records. Missing usage records do not
              establish that a license has never been used.

            </p>

          </div>

        </div>

        {/* Dialog footer */}

        <div
          className={[
            "flex shrink-0 justify-end",
            "border-t border-slate-200",
            "bg-slate-50 px-6 py-4",
          ].join(" ")}
        >

          <button
            type="button"
            onClick={onClose}
            className={[
              "rounded-lg border border-slate-200",
              "bg-white px-5 py-2",
              "text-sm font-medium text-slate-700",
              "shadow-sm transition-colors",
              "hover:bg-slate-100",
            ].join(" ")}
          >

            Close

          </button>

        </div>

      </div>

    </dialog>

  );

}


// ============================================================
// SECTION 11 - Authorized Dashboard
// ============================================================

interface AuthorizedDashboardProps {

  cacheScope: string;

}


function AuthorizedLicenseDashboard({

  cacheScope,

}: AuthorizedDashboardProps) {

  const [

    selectedDeveloperId,

    setSelectedDeveloperId,

  ] = useState<number | null>(null);


  const {

    accessDenied,

    dataAvailable,

    kpis,

    dataQuality,

    enterprise,

    reportStart,

    reportEnd,

    referenceDate,

    lastSyncAt,

    reportingDays,

    observedDays,

    completeReportingPeriod,

    isLoading,

    isFetching,

    isRefreshing,

    isError,

    isEmpty,

    errorMessage,

    utilizationDistribution,

    usageFrequency,

    inactivityDistribution,

    licenseAgeDistribution,

    licenseAgeActivity,

    pendingCancellations,

    developers,

    insights,

    refresh,

  } = useGitHubLicenseUtilization({

    enabled: true,

    cacheScope,

    isAdmin: true,

    allowLocalPreview: true,

  });


  const periodDays = reportingDays ?? 28;


  const selectedDeveloper =

    selectedDeveloperId === null

      ? null

      : developers.find(
          (developer) =>
            developer.github_user_id === selectedDeveloperId,
        ) ?? null;


  // ----------------------------------------------------------
  // Administrator authorization
  // ----------------------------------------------------------

  if (accessDenied) {

    return <AdministratorAccessRequired />;

  }


  // ----------------------------------------------------------
  // Dashboard rendering
  // ----------------------------------------------------------

  return (

    <div
      className="min-w-0 space-y-6"
      aria-label="GitHub Copilot License Utilization"
    >

      {/* ====================================================
          Dashboard header
          ==================================================== */}

      <DashboardHeader
        enterprise={enterprise}
        reportStart={reportStart}
        reportEnd={reportEnd}
        lastSyncAt={lastSyncAt}
        reportingDays={periodDays}
        isRefreshing={isFetching}
        onRefresh={refresh}
      />


      {/* ====================================================
          Loading state
          ==================================================== */}

      {isLoading && (

        <DashboardLoading />

      )}


      {/* ====================================================
          Initial request failure
          ==================================================== */}

      {!isLoading && isError && !dataAvailable && (

        <DashboardError
          message={
            errorMessage ??
            "License utilization analytics are unavailable."
          }
          isRefreshing={isFetching}
          onRetry={refresh}
        />

      )}


      {/* ====================================================
          Empty synchronized snapshot
          ==================================================== */}

      {!isLoading && !isError && isEmpty && (

        <DashboardEmpty
          onRefresh={refresh}
          isRefreshing={isFetching}
        />

      )}


      {/* ====================================================
          Available dashboard
          ==================================================== */}

      {!isLoading &&
        dataAvailable &&
        kpis &&
        dataQuality && (

          <>

            {/* Refresh error with existing data */}

            {isError && (

              <div
                role="alert"
                className={[
                  "flex flex-col gap-3",
                  "rounded-xl border border-amber-200",
                  "bg-amber-50 px-5 py-4",
                  "sm:flex-row sm:items-center",
                  "sm:justify-between",
                ].join(" ")}
              >

                <div className="flex items-start gap-3">

                  <AlertCircle
                    size={19}
                    className="mt-0.5 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />

                  <div>

                    <p className="text-sm font-semibold text-amber-900">

                      Unable to refresh analytics

                    </p>

                    <p className="mt-1 text-xs leading-5 text-amber-800">

                      Showing the last successfully retrieved
                      license inventory.

                    </p>

                  </div>

                </div>

                <button
                  type="button"
                  disabled={isFetching}
                  onClick={() => void refresh()}
                  className={[
                    "inline-flex w-fit items-center",
                    "gap-2 rounded-lg border",
                    "border-amber-200 bg-white",
                    "px-3 py-2 text-xs font-medium",
                    "text-amber-800",
                  ].join(" ")}
                >

                  <RefreshCw
                    size={14}
                    className={
                      isFetching ? "animate-spin" : ""
                    }
                    aria-hidden="true"
                  />

                  Retry

                </button>

              </div>

            )}


            {/* Incomplete enterprise reporting period */}

            {!completeReportingPeriod && (

              <div
                role="status"
                className={[
                  "flex items-start gap-3",
                  "rounded-xl border border-amber-200",
                  "bg-amber-50/70 px-5 py-4",
                ].join(" ")}
              >

                <Info
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />

                <div>

                  <p className="text-sm font-semibold text-amber-900">

                    Partial Reporting Coverage

                  </p>

                  <p className="mt-1 text-xs leading-5 text-amber-800">

                    Enterprise metrics are available for{" "}
                    {observedDays ?? 0} of {periodDays} reporting
                    days. Interpret utilization using the
                    available coverage.

                  </p>

                </div>

              </div>

            )}


            {/* ==================================================
                01 - License overview and KPI cards
                ================================================== */}

            <GitHubLicenseOverview
              kpis={kpis}
              utilizationDistribution={
                utilizationDistribution
              }
              usageFrequency={usageFrequency}
              reportingDays={periodDays}
              isRefreshing={isRefreshing}
            />


            {/* ==================================================
                02 - License activity and assignment analysis
                ================================================== */}

            <GitHubLicenseActivity
              kpis={kpis}
              inactivityDistribution={
                inactivityDistribution
              }
              licenseAgeDistribution={
                licenseAgeDistribution
              }
              licenseAgeActivity={
                licenseAgeActivity
              }
              referenceDate={referenceDate}
              reportingDays={periodDays}
              isRefreshing={isRefreshing}
            />


            {/* ==================================================
                03 - Developer inventory and cancellations
                ================================================== */}

            <GitHubLicenseInventory
              developers={developers}
              pendingCancellations={
                pendingCancellations
              }
              referenceDate={referenceDate}
              reportingDays={periodDays}
              isRefreshing={isRefreshing}
              onViewDeveloper={(developer) => {

                setSelectedDeveloperId(
                  developer.github_user_id,
                );

              }}
            />


            {/* ==================================================
                04 - License utilization insights
                ================================================== */}

            <LicenseInsights
              insights={insights}
            />


            {/* ==================================================
                05 - Common GitHub Copilot footer
                ================================================== */}

            <GitHubCopilotFooter />


            {/* ==================================================
                Developer license profile
                ================================================== */}

            {selectedDeveloper && (

              <DeveloperLicenseProfile
                developer={selectedDeveloper}
                reportingDays={periodDays}
                onClose={() =>
                  setSelectedDeveloperId(null)
                }
              />

            )}

          </>

        )}

    </div>

  );

}


// ============================================================
// SECTION 12 - Main Dashboard Entry Point
// ============================================================

export function GitHubLicenseUtilization() {

  const scope = useGitHubScope();

  if (!scope) {

    return (

      <div className="min-w-0 space-y-6">

        <AdministratorAccessRequired />

      </div>

    );

  }

  return (

    <AuthorizedLicenseDashboard
      key={scope}
      cacheScope={scope}
    />

  );

}


// ============================================================
// SECTION 13 - Default Export
// ============================================================

export default GitHubLicenseUtilization;