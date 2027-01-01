
// COPILOT_STUDIO_LOADER_INTEGRATION


import {
  CopilotStudioUsersDepartments,
} from "./components/CopilotStudioUsersDepartments";

import {
  CopilotStudioDashboardLoader,
} from "./components/CopilotStudioDashboardLoader";

import { useLocation } from "react-router-dom";
import { resolveCopilotStudioSection } from "./copilotStudioNavigation";

import {
  useState,
} from "react";

import {
  AlertCircle,
  Bot,
  CalendarDays,
  Database,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import {
  useGitHubScope,
} from "../admin/AdminIntegration";

import {
  isPreviewEnabled,
} from "../../services/previewSession";

import {
  useCopilotStudioDashboard,
} from "./useCopilotStudioDashboard";

import type {
  CopilotStudioEnvironmentScope,
  CopilotStudioConversationMode,
} from "../../schemas/copilotStudioDashboard.schema";

import CopilotStudioOverview
  from "./components/CopilotStudioOverview";

import CopilotStudioAgentAnalytics
  from "./components/CopilotStudioAgentAnalytics";

import CopilotStudioAdoptionEngagement
  from "./components/CopilotStudioAdoptionEngagement";


/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface CopilotStudioProps {

  readonly enabled?: boolean;

  readonly cacheScope?: string | null;

  readonly isAdmin?: boolean;
}


/* ============================================================
   SECTION 02 - Dashboard Navigation
   ============================================================ */




/* ============================================================
   SECTION 03 - Formatting Helpers
   ============================================================ */

function formatDate(

  value: string | null,

): string {

  if (!value) {

    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {

    return "Unavailable";
  }

  return new Intl.DateTimeFormat(

    "en-IN",

    {

      day: "2-digit",

      month: "short",

      year: "numeric",

      timeZone: "UTC",
    },

  ).format(date);
}


function formatDateTime(

  value: string | null,

): string {

  if (!value) {

    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {

    return "Unavailable";
  }

  return new Intl.DateTimeFormat(

    "en-IN",

    {

      day: "2-digit",

      month: "short",

      year: "numeric",

      hour: "numeric",

      minute: "2-digit",

      timeZone: "Asia/Kolkata",
    },

  ).format(date) + " IST";
}


/* ============================================================
   SECTION 04 - Shared Control Styling
   ============================================================ */

const controlClass =

  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm outline-none transition-colors hover:border-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100";


/* ============================================================
   SECTION 05 - Dashboard Loading State
   ============================================================ */




/* ============================================================
   SECTION 06 - Dashboard Error State
   ============================================================ */

function DashboardError({

  message,

  onRetry,

}: {

  message: string;

  onRetry: () => void;

}) {

  return (

    <div

      role="alert"

      className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-8 text-center"

    >

      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">

        <AlertCircle size={24} />

      </div>

      <h2 className="mt-4 text-base font-semibold text-rose-800">

        Unable to load Copilot Studio analytics

      </h2>

      <p className="mt-2 max-w-lg text-sm leading-6 text-rose-700">

        {message}

      </p>

      <button

        type="button"

        onClick={onRetry}

        className="mt-5 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 shadow-sm hover:bg-rose-50"

      >

        <RefreshCw size={15} />

        Try again

      </button>

    </div>
  );
}


/* ============================================================
   SECTION 07 - Administrator Access State
   ============================================================ */

function AdministratorAccessRequired() {

  return (

    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

        <ShieldCheck size={24} />

      </div>

      <h2 className="mt-4 text-base font-semibold text-slate-900">

        Administrator access required

      </h2>

      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">

        A verified administrator session is required to
        retrieve Copilot Studio analytics.

      </p>

    </div>
  );
}


/* ============================================================
   SECTION 08 - Common Dashboard Footer
   ============================================================ */

function DashboardFooter({

  generatedAt,

  lastSyncAt,

  snapshotUnavailable,

}: {

  generatedAt: string | null;

  lastSyncAt: string | null;

  snapshotUnavailable: boolean;

}) {

  return (

    <footer className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm">

      <div className="flex items-start gap-3">

        <Database

          size={19}

          className="mt-1 shrink-0 text-slate-400"

        />

        <div>

          <p className="text-xs font-medium text-slate-800">

            Microsoft Dataverse

          </p>

          <p className="mt-1 text-[11px] text-slate-500">

            Live analytics retrieved:{" "}

            {formatDateTime(generatedAt)}

          </p>

          <p className="mt-1 text-[11px] text-slate-500">

            Latest stored snapshot:{" "}

            {snapshotUnavailable

              ? "Status unavailable"

              : formatDateTime(lastSyncAt)}

          </p>

        </div>

      </div>

      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">

        Read-only analytics

      </span>

    </footer>
  );
}


/* ============================================================
   SECTION 09 - Complete Copilot Studio Dashboard
   ============================================================ */

export default function CopilotStudio({

  enabled,

  cacheScope,

  isAdmin,

}: CopilotStudioProps) {


  /* ----------------------------------------------------------
     Preserve the existing authenticated application context
     ---------------------------------------------------------- */

  const administratorScope =
    useGitHubScope();

  const localPreview =
    isPreviewEnabled();

  const scope =

    administratorScope ??

    (

      localPreview || isAdmin === true

        ? cacheScope ?? null

        : null
    );

  const administratorAccess =

    administratorScope !== null &&
    administratorScope !== undefined

      ? Boolean(administratorScope)

      : localPreview || isAdmin === true;


  /* ----------------------------------------------------------
     Dashboard selection and reporting filters
     ---------------------------------------------------------- */

  const location = useLocation();

  const activeTab = resolveCopilotStudioSection(location.search);

  const isDevelopmentSection =
    activeTab === "seat-optimization" ||
    activeTab === "token-cost-centre";

  const [days, setDays] =
    useState(28);

  const [environment, setEnvironment] =
    useState<CopilotStudioEnvironmentScope>(
      "ALL",
    );

  const [mode, setMode] =
    useState<CopilotStudioConversationMode>(
      "business",
    );


  /* ----------------------------------------------------------
     Shared dashboard data retrieval

     All sections reuse one live analytics response.
     Changing tabs does not request Dataverse again.
     ---------------------------------------------------------- */

  const dashboard = useCopilotStudioDashboard(

    {

      days,

      environment,

      mode,
    },

    {

      enabled:

        administratorScope

          ? true

          : enabled !== false,

      cacheScope: scope,

      isAdmin: administratorAccess,

      allowLocalPreview: true,
    },
  );

  const data = dashboard.data;


  /* ==========================================================
     SECTION 10 - Dashboard Rendering
     ========================================================== */

  if (isDevelopmentSection) {
    return (
      <main className="min-w-0 space-y-5 pb-6">

        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {activeTab === "seat-optimization"
              ? "Seat Optimization"
              : "Token & Cost Centre"}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Microsoft Copilot Studio
          </p>
        </div>

        <section className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle size={32} />
          </div>

          <span className="mt-5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            Coming Soon
          </span>

          <h2 className="mt-4 text-xl font-semibold text-slate-900">
            Under Development
          </h2>

          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
            This section is currently under development.
          </p>

        </section>

      </main>
    );
  }

return (

    <main className="min-w-0 space-y-5 pb-6">


      {/* ======================================================
          Dashboard Header
          ====================================================== */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div className="flex min-w-0 items-start gap-3">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">

            <Bot size={25} strokeWidth={1.8} />

          </div>

          <div className="min-w-0">

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">

              Copilot Studio

            </h1>

            <p className="mt-1 text-sm leading-5 text-slate-500">

              Agent performance, employee engagement,
              conversation analytics and estimated costs.

            </p>

          </div>

        </div>


        {/* Reporting controls */}

        <div className="flex flex-wrap items-center gap-2">

          <div className="relative">

            <CalendarDays

              size={15}

              className="pointer-events-none absolute left-3 top-3 text-slate-500"

            />

            <select

              value={days}

              aria-label="Reporting period"

              onChange={(event) =>

                setDays(
                  Number(event.target.value),
                )
              }

              className={`${controlClass} pl-9`}

            >

              <option value={7}>

                Last 7 days

              </option>

              <option value={28}>

                Last 28 days

              </option>

              <option value={30}>

                Last 30 days

              </option>

              <option value={90}>

                Last 90 days

              </option>

            </select>

          </div>

          <button

            type="button"

            disabled={

              dashboard.isFetching ||

              !dashboard.accessAllowed
            }

            onClick={() => {

              void dashboard.refresh();
            }}

            className={`${controlClass} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50`}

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


      {/* ======================================================
          Environment and Conversation Filters
          ====================================================== */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex flex-wrap items-center gap-2">

          {data !== null && (

            <>

              <span className="h-2 w-2 rounded-full bg-emerald-500" />

              <span className="text-xs font-medium text-slate-600">

                Live Dataverse data

              </span>

              <span className="text-xs text-slate-500">

                {formatDate(data.period_start)}

                {" \u2013 "}

                {formatDate(data.period_end)}

                {" (UTC)"}

              </span>

            </>

          )}

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <select

            value={environment}

            aria-label="Dataverse environment"

            onChange={(event) =>

              setEnvironment(

                event.target.value as
                  CopilotStudioEnvironmentScope,
              )
            }

            className={controlClass}

          >

            <option value="ALL">

              All environments

            </option>

            <option value="K-HUB-ENV">

              K-HUB-ENV

            </option>

            <option value="PREPROD-COPILOT">

              PREPROD-COPILOT

            </option>

          </select>

          <select

            value={mode}

            aria-label="Conversation mode"

            onChange={(event) =>

              setMode(

                event.target.value as
                  CopilotStudioConversationMode,
              )
            }

            className={controlClass}

          >

            <option value="business">

              Business conversations

            </option>

            <option value="test">

              Test conversations

            </option>

            <option value="all">

              All conversations

            </option>

          </select>

        </div>

      </div>


      {/* ======================================================
          Horizontal Dashboard Navigation
          ====================================================== */}

      


      {/* ======================================================
          Administrator Access Protection
          ====================================================== */}

      {dashboard.accessAllowed &&
        dashboard.isRefreshing &&
        dashboard.data !== null &&
        dashboard.data !== undefined ? (
          <CopilotStudioDashboardLoader mode="refresh" />
        ) : null}

      {dashboard.accessAllowed &&
        dashboard.refreshError &&
        data?.data_available && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <AlertCircle
                size={18}
                className="shrink-0 text-amber-600"
              />

              <div>
                <p className="text-sm font-medium text-amber-800">
                  Unable to refresh analytics
                </p>

                <p className="mt-1 text-xs text-amber-700">
                  Showing previously retrieved analytics.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={dashboard.isFetching}
              onClick={() => {
                void dashboard.refresh();
              }}
              className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-amber-800 disabled:opacity-50"
            >
              Retry refresh
            </button>
          </div>
        )}

      {!dashboard.accessAllowed ? (

        <AdministratorAccessRequired />

      ) : dashboard.isLoading && (dashboard.data === null || dashboard.data === undefined) ? (

        <CopilotStudioDashboardLoader mode="initial" />

      ) : dashboard.isError ? (

        <DashboardError

          message={

            dashboard.error?.message ??

            "Copilot Studio analytics could not be retrieved."
          }

          onRetry={() => {

            void dashboard.refresh();
          }}

        />

      ) : data === null || !data.data_available ? (

        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">

          <Database

            size={32}

            className="mx-auto mb-3 text-slate-400"

          />

          <h2 className="text-base font-semibold text-slate-800">

            No analytics available

          </h2>

          <p className="mt-2 text-sm text-slate-500">

            Select another environment or reporting period.

          </p>

        </div>

      ) : (

        <>


          {/* Overview dashboard */}

          {activeTab === "overview" && (

            <CopilotStudioOverview

              data={data}

            />

          )}


          {/* Agent Analytics */}

          {activeTab === "agents" && (

            <CopilotStudioAgentAnalytics

              data={data}

            />

          )}


          {/* Adoption & Engagement */}

          {activeTab === "engagement" && (

            <CopilotStudioAdoptionEngagement

              data={data}

            />

          )}

          {/* Users & Departments */}

          {activeTab === "users" && (

            <CopilotStudioUsersDepartments

              data={data}

            />

          )}



          {/* Shared dashboard footer */}

          <DashboardFooter

            generatedAt={dashboard.generatedAt}

            lastSyncAt={dashboard.lastSyncAt}

            snapshotUnavailable={

              dashboard.snapshotError !== null
            }

          />

        </>

      )}

    </main>
  );
}
