import {
  initializePreferences,
  getPreferredLandingPage,
  subscribeToPreferenceChanges,
} from "../pages/settings/settings.preferences";

import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  FormEvent,
  ReactNode,
} from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import {
  useQueryClient,
} from "@tanstack/react-query";

import DashboardLayout from "../components/layout/DashboardLayout";

import {
  APP_ROUTES,
  DEFAULT_ROUTE,
  allNavigationItems,
} from "../config/navigation";

import {
  isPreviewEnabled,
  isDepartmentAdoptionPreviewEnabled,
  isReportPreviewEnabled,
  isReportGenerationEnabled,
  hasActivePreviewSession,
  startPreviewSession,
  clearPreviewSession,
} from "../services/previewSession";

/* =========================================
   Lazy Loaded Pages
   ========================================= */

const Dashboard = lazy(
  () => import("../features/dashboard/Dashboard"),
);

const CopilotPaid = lazy(
  () => import("../pages/copilot-paid/CopilotPaid"),
);

const CopilotStudio = lazy(
  () => import("../pages/copilot-studio/CopilotStudio"),
);

const TeamsPremium = lazy(
  () => import("../pages/teams-premium/TeamsPremium"),
);

const Recommendations = lazy(
  () => import("../pages/recommendations/Recommendations"),
);

const ExecutiveSummary = lazy(
  () => import("../pages/executive-summary/ExecutiveSummary"),
);

const UsersDepartments = lazy(
  () => import("../pages/users-departments/UsersDepartments"),
);

const AppSurfaceUsage = lazy(
  () => import("../pages/app-surface-usage/AppSurfaceUsage"),
);

const AdoptionEngagement = lazy(
  () => import("../pages/adoption-engagement/AdoptionEngagement"),
);

const LicenseUtilization = lazy(
  () => import("../pages/license-utilization/LicenseUtilization"),
);

const CostCentres = lazy(
  () => import("../pages/cost-centres/CostCentres"),
);

const SeatOptimization = lazy(
  () => import("../pages/seat-optimization/SeatOptimization"),
);

const DataSources = lazy(
  () => import("../pages/data-sources/DataSources"),
);

const ReportExports = lazy(
  () => import("../pages/report-exports/ReportExports"),
);

/* =========================================
   Implemented Application Routes
   ========================================= */

const SettingsPage = lazy(
  () => import("../pages/settings/Settings"),
);

const implementedRoutes = new Set<string>([
  APP_ROUTES.SETTINGS,
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.COPILOT_PAID,
  APP_ROUTES.COPILOT_STUDIO,
  APP_ROUTES.TEAMS_PREMIUM,
  APP_ROUTES.RECOMMENDATIONS,
  APP_ROUTES.EXECUTIVE_SUMMARY,
  APP_ROUTES.COST_CENTRES,
  APP_ROUTES.SEAT_OPTIMIZATION,
  APP_ROUTES.DATA_SOURCES,
  APP_ROUTES.USERS_DEPARTMENTS,
  APP_ROUTES.APP_SURFACE_USAGE,
  APP_ROUTES.ADOPTION_ENGAGEMENT,
  APP_ROUTES.LICENSE_UTILIZATION,
  APP_ROUTES.REPORT_EXPORTS,
]);

const SESSION_DURATION_MS = 30 * 60 * 1000;

/* =========================================
   Page Loading
   ========================================= */

function PageLoading() {
  return (
    <div
      className="
        flex min-h-[320px] items-center
        justify-center
      "
      role="status"
    >
      <div
        className="
          flex items-center gap-3
          text-sm text-slate-500
        "
      >
        <div
          className="
            h-6 w-6 animate-spin rounded-full
            border-2 border-slate-200
            border-t-teal-600
          "
          aria-hidden="true"
        />

        Loading analytics...
      </div>
    </div>
  );
}

function LazyPage({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <Suspense fallback={<PageLoading />}>
      {children}
    </Suspense>
  );
}

/* =========================================
   Unavailable Features
   ========================================= */

function ComingSoon({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <section
      className="
        rounded-xl border border-slate-200
        bg-white p-6 shadow-sm
      "
    >
      <h1
        className="
          text-xl font-semibold text-slate-900
        "
      >
        {title}
      </h1>

      <p
        className="
          mt-2 text-sm text-slate-500
        "
      >
        {description}
      </p>
    </section>
  );
}

function PreviewUnavailable() {
  return (
    <ComingSoon
      title="Analytics unavailable"
      description="
        This feature has not yet been connected
        to approved live analytics.
      "
    />
  );
}

/* =========================================
   Local Preview Session Screen
   ========================================= */

function PreviewSessionScreen({
  onConnect,
}: {
  readonly onConnect: (token: string) => void;
}) {
  const tokenInputRef =
    useRef<HTMLInputElement>(null);

  const [error, setError] =
    useState<string | null>(null);

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const input = tokenInputRef.current;

    if (!input) {
      return;
    }

    try {
      setError(null);

      onConnect(input.value);
    } catch {
      setError(
        "Invalid session token. Copy the current token from the local backend terminal.",
      );
    } finally {
      input.value = "";
    }
  }

  return (
    <main
      className="
        flex min-h-screen items-center
        justify-center bg-[#F1F5F9] p-6
      "
    >
      <section
        className="
          w-full max-w-md rounded-2xl
          border border-slate-200
          bg-white p-8 shadow-sm
        "
      >
        <div
          className="
            mb-5 inline-flex rounded-lg
            bg-teal-50 px-3 py-2
            text-xs font-semibold text-teal-700
          "
        >
          Local Development Preview
        </div>

        <h1
          className="
            text-2xl font-semibold
            text-slate-900
          "
        >
          AI Usage Pulse
        </h1>

        <p
          className="
            mt-3 text-sm leading-relaxed
            text-slate-500
          "
        >
          Connect to the approved local analytics
          backend using your preview session token.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="preview-token"
              className="
                mb-2 block text-sm
                font-medium text-slate-700
              "
            >
              Preview session token
            </label>

            <input
              id="preview-token"
              ref={tokenInputRef}
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              maxLength={128}
              placeholder="Paste your session token"
              className="
                w-full rounded-lg border
                border-slate-300 px-4 py-3
                text-sm outline-none
                focus:border-teal-600
                focus:ring-2 focus:ring-teal-100
              "
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-red-600"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="
              w-full rounded-lg bg-teal-700
              px-4 py-3 text-sm font-semibold
              text-white hover:bg-teal-800
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-teal-700
            "
          >
            Open Analytics Dashboard
          </button>
        </form>

        <p
          className="
            mt-5 text-xs leading-relaxed
            text-slate-500
          "
        >
          Development access only. The token is
          retained in browser memory and the
          frontend session expires after 30 minutes.
        </p>
      </section>
    </main>
  );
}

/* =========================================
   Application Routes
   ========================================= */

interface ApplicationRoutesProps {
  readonly previewMode: boolean;

  readonly cacheScope: string | null;

  readonly onEndSession?: () => void;
}

function ApplicationRoutes({
  previewMode,
  cacheScope,
  onEndSession,
}: ApplicationRoutesProps) {

  /* =======================================
     Validate Local Preview Access
     ======================================= */

  const previewAccessEnabled =
    previewMode &&

    cacheScope !== null &&

    hasActivePreviewSession(cacheScope);

  /* =======================================
     Restricted Adoption Preview
     ======================================= */

  const departmentAdoptionPreviewEnabled =
    previewAccessEnabled &&

    isDepartmentAdoptionPreviewEnabled();

  /* =======================================
     Restricted Real-Data Report Preview

     Frontend request permission only.

     Backend approval remains mandatory.

     Does not grant administrator access,
     report generation or download access.
     ======================================= */

  const reportPreviewEnabled =
    previewAccessEnabled &&

    isReportPreviewEnabled();

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <DashboardLayout
              {...(onEndSession
                ? { onEndSession }
                : {})}
            />
          }
        >
          <Route
            index
            element={
              <Navigate
                to={getPreferredLandingPage()}
                replace
              />
            }
          />

          {/* =================================
              Overview Dashboard
              ================================= */}

          <Route
            path={APP_ROUTES.DASHBOARD}
            element={
              <LazyPage>
                <Dashboard
                  access={{
                    enabled:
                      previewAccessEnabled,

                    cacheScope:
                      cacheScope ?? "disabled",

                    canViewCosts: false,

                    isAdmin: false,

                    allowDepartmentAdoptionPreview:
                      false,
                  }}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Paid Copilot Dashboard
              ================================= */}

          <Route
            path={APP_ROUTES.COPILOT_PAID}
            element={
              <LazyPage>
                <CopilotPaid
                  access={{
                    enabled:
                      previewAccessEnabled,

                    cacheScope:
                      cacheScope ?? "disabled",

                    canViewCosts: false,

                    isAdmin: false,

                    canViewDepartmentLicenseDetail:
                      false,

                    canViewDepartmentAdoptionDetail:
                      false,

                    allowDepartmentAdoptionPreview:
                      departmentAdoptionPreviewEnabled,
                  }}
                />
              </LazyPage>
            }
          />

          <Route
            path={APP_ROUTES.COPILOT_STUDIO}
            element={
              <LazyPage>
                <CopilotStudio
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Teams Premium
              ================================= */}

          <Route
            path={APP_ROUTES.TEAMS_PREMIUM}
            element={
              <LazyPage>
                <TeamsPremium
                  access={{
                    enabled:
                      previewAccessEnabled,

                    cacheScope:
                      cacheScope ?? "disabled",

                    canViewCosts: false,

                    isAdmin: false,

                    canViewDepartmentLicenseDetail:
                      false,

                    canViewDepartmentAdoptionDetail:
                      false,

                    allowDepartmentAdoptionPreview:
                      false,
                  }}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Executive Summary
              ================================= */}

          <Route
            path={APP_ROUTES.EXECUTIVE_SUMMARY}
            element={
              <LazyPage>
                <ExecutiveSummary
                  access={{
                    enabled:
                      previewAccessEnabled,

                    cacheScope:
                      cacheScope ?? "disabled",

                    canViewCosts: false,

                    isAdmin: false,

                    canViewDepartmentLicenseDetail:
                      false,

                    canViewDepartmentAdoptionDetail:
                      false,

                    allowDepartmentAdoptionPreview:
                      false,
                  }}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Recommendations
              ================================= */}

          <Route
            path={APP_ROUTES.RECOMMENDATIONS}
            element={
              previewMode && !previewAccessEnabled ? (
                <PreviewUnavailable />
              ) : (
                <LazyPage>
                  <Recommendations
                    enabled={previewAccessEnabled}
                    cacheScope={cacheScope ?? "disabled"}
                  />
                </LazyPage>
              )
            }
          />

          <Route
            path={APP_ROUTES.COST_CENTRES}
            element={
              <LazyPage>
                <CostCentres
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                  isAdmin={false}
                  allowLocalPreview={previewAccessEnabled}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Users and Departments
              ================================= */}

          <Route
            path={APP_ROUTES.USERS_DEPARTMENTS}
            element={
              <LazyPage>
                <UsersDepartments
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Application Surface Usage
              ================================= */}

          <Route
            path={APP_ROUTES.APP_SURFACE_USAGE}
            element={
              <LazyPage>
                <AppSurfaceUsage
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Adoption and Engagement
              ================================= */}

          <Route
            path={APP_ROUTES.ADOPTION_ENGAGEMENT}
            element={
              <LazyPage>
                <AdoptionEngagement
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                />
              </LazyPage>
            }
          />

          {/* =================================
              License Utilization
              ================================= */}

          <Route
            path={APP_ROUTES.LICENSE_UTILIZATION}
            element={
              <LazyPage>
                <LicenseUtilization
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Seat Optimization
              ================================= */}

          <Route
            path={APP_ROUTES.SEAT_OPTIMIZATION}
            element={
              <LazyPage>
                <SeatOptimization
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                  canViewCosts={false}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Data Sources
              ================================= */}

          <Route
            path={APP_ROUTES.DATA_SOURCES}
            element={
              <LazyPage>
                <DataSources
                  enabled={previewAccessEnabled}
                  cacheScope={cacheScope ?? "disabled"}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Report Exports

              Approved local sessions can request
              real-data report preview metadata.

              Full report operations remain
              disabled until authorized access
              is integrated.
              ================================= */}

          <Route
            path={APP_ROUTES.REPORT_EXPORTS}
            element={
              <LazyPage>
                <ReportExports
                  key={cacheScope ?? "disabled"}
                  enabled={reportPreviewEnabled && isReportGenerationEnabled()}
                  previewEnabled={reportPreviewEnabled}
                  canViewRecommendations={false}
                />
              </LazyPage>
            }
          />

          {/* =================================
              Remaining Unimplemented Routes
              ================================= */}

          <Route
            path={APP_ROUTES.SETTINGS}
            element={
              <LazyPage>
                <SettingsPage
                  preview={previewMode}
                  active={previewAccessEnabled}
                  reports={reportPreviewEnabled}
                  generation={
                    reportPreviewEnabled &&
                    isReportGenerationEnabled()
                  }
                  end={onEndSession}
                />
              </LazyPage>
            }
          />

          {allNavigationItems.filter(
              (item) =>
                !implementedRoutes.has(item.path),
            )
            .map((item) => (
              <Route
                key={item.path}
                path={item.path}
                element={
                  <ComingSoon
                    title={item.label}
                    description="
                      This feature is currently
                      under development.
                    "
                  />
                }
              />
            ))}

          {/* =================================
              Fallback Route
              ================================= */}

          <Route
            path="*"
            element={
              <Navigate
                to={DEFAULT_ROUTE}
                replace
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

/* =========================================
   Local Preview Application
   ========================================= */

function LocalPreviewApplication() {
  const queryClient = useQueryClient();

  const [cacheScope, setCacheScope] =
    useState<string | null>(null);

  function handleConnect(token: string) {
    const scope =
      startPreviewSession(token);

    void queryClient.cancelQueries();

    queryClient.clear();

    setCacheScope(scope);
  }

  function handleDisconnect() {
    clearPreviewSession();

    setCacheScope(null);

    void queryClient.cancelQueries();

    queryClient.clear();
  }

  /* =======================================
     Preview Session Expiration
     ======================================= */

  useEffect(() => {
    if (cacheScope === null) {
      return;
    }

    const activeScope = cacheScope;

    function endSession() {
      clearPreviewSession();

      setCacheScope(null);

      void queryClient.cancelQueries();

      queryClient.clear();
    }

    function verifySession() {
      if (
        !hasActivePreviewSession(
          activeScope,
        )
      ) {
        endSession();
      }
    }

    const timeoutId =
      window.setTimeout(
        endSession,
        SESSION_DURATION_MS,
      );

    const intervalId =
      window.setInterval(
        verifySession,
        1000,
      );

    window.addEventListener(
      "focus",
      verifySession,
    );

    document.addEventListener(
      "visibilitychange",
      verifySession,
    );

    verifySession();

    return () => {
      window.clearTimeout(timeoutId);

      window.clearInterval(intervalId);

      window.removeEventListener(
        "focus",
        verifySession,
      );

      document.removeEventListener(
        "visibilitychange",
        verifySession,
      );
    };
  }, [cacheScope, queryClient]);

  if (
    cacheScope === null ||

    !hasActivePreviewSession(cacheScope)
  ) {
    return (
      <PreviewSessionScreen
        onConnect={handleConnect}
      />
    );
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <ApplicationRoutes
        previewMode={true}
        cacheScope={cacheScope}
        onEndSession={handleDisconnect}
      />
    </div>
  );
}

/* =========================================
   Application Entry
   ========================================= */

export default function App() {

  useEffect(() => {

    initializePreferences();

    return subscribeToPreferenceChanges(
      () => {},
    );

  }, []);

  if (isPreviewEnabled()) {
    return <LocalPreviewApplication />;
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <ApplicationRoutes
        previewMode={false}
        cacheScope={null}
      />
    </div>
  );
}

/* =========================================
   Implementation Notes

   - Existing application routes preserved.
   - Existing dashboard layout preserved.
   - Existing local session security preserved.
   - Restricted adoption preview preserved.
   - Independent report preview permission.
   - Report preview disabled by default.
   - Session-specific report component reset.
   - No administrator impersonation.
   - Report generation remains restricted.
   - Report downloads remain restricted.
   - Recommendations remain restricted.
   - Backend approval remains mandatory.
   - Microsoft Entra login remains separate.

   ========================================= */
