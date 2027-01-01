import {
  isAzureSsoProduction,
  hasVerifiedAzureAdmin,
  verifyAzureAdministrator,
  clearAzureAdministrator,
  subscribeAzureInvalidation,
} from "../services/azureSso";
import { GH_ROUTE } from "../pages/admin/AdminIntegration";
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
  HeaderPreviewProvider,
} from "../components/layout/Header";

import {
  resetPreviewMode,
  usePreviewMode,
} from "../services/previewMode";

import {
  ADMIN_ROUTE,
  AdminDashboardRoute,
  AdminAccessProvider,
  useAdminReportExportEnabled,
} from "../pages/admin/AdminIntegration";

import {
  initializePreferences,
  getPreferredLandingPage,
  subscribeToPreferenceChanges,
} from "../pages/settings/settings.preferences";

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
  startDirectAdminSession,
  hasAdminGrant,
  clearPreviewSession,
} from "../services/previewSession";

/* ============================================================
   SECTION 01 - Lazy Loaded Pages
   ============================================================ */

const GitHubAdoptionEngagement = lazy(
  () =>
    import(
      "../pages/github-copilot/GitHubAdoptionEngagement"
    ),
);

const GitHubCopilotUsers = lazy(
  () => import(
    "../pages/github-copilot/GitHubCopilotUsers"
  ),
);

const GitHubCopilotSurfaces = lazy(
  () => import(
    "../pages/github-copilot/GitHubCopilotSurfaces"
  ),
);

const GitHubLicenseUtilization = lazy(
  () => import(
    "../pages/github-copilot/GitHubLicenseUtilization"
  ),
);

const GitHubOverview = lazy(
  () => import("../pages/github-copilot/GitHubOverview"),
);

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

const SettingsPage = lazy(
  () => import("../pages/settings/Settings"),
);

/* ============================================================
   SECTION 02 - Implemented Application Routes
   ============================================================ */

const implementedRoutes = new Set<string>([
  ADMIN_ROUTE,
  APP_ROUTES.SETTINGS,
  APP_ROUTES.DASHBOARD,
  APP_ROUTES.COPILOT_PAID,
  APP_ROUTES.COPILOT_STUDIO,
  APP_ROUTES.TEAMS_PREMIUM,
  APP_ROUTES.RECOMMENDATIONS,
  APP_ROUTES.COST_CENTRES,
  APP_ROUTES.EXECUTIVE_SUMMARY,
  APP_ROUTES.SEAT_OPTIMIZATION,
  APP_ROUTES.DATA_SOURCES,
  APP_ROUTES.USERS_DEPARTMENTS,
  APP_ROUTES.APP_SURFACE_USAGE,
  APP_ROUTES.ADOPTION_ENGAGEMENT,
  APP_ROUTES.LICENSE_UTILIZATION,
  APP_ROUTES.REPORT_EXPORTS,
]);

/* ============================================================
   SECTION 03 - Preview Session Duration
   ============================================================ */

const SESSION_DURATION_MS = 30 * 60 * 1000;

/* ============================================================
   SECTION 04 - Page Loading Component
   ============================================================ */

function PageLoading() {
  return (
    <div
      className="
        flex min-h-[320px]
        items-center justify-center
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

/* ============================================================
   SECTION 05 - Lazy Page Wrapper
   ============================================================ */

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

/* ============================================================
   SECTION 06 - Unimplemented Page
   ============================================================ */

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

/* ============================================================
   SECTION 07 - Preview Unavailable
   ============================================================ */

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

/* ============================================================
   SECTION 08 - Local Preview Authentication Screen
   ============================================================ */

function PreviewSessionScreen({
  onConnect,
}: {
  readonly onConnect: (token: string, signal: AbortSignal) => Promise<void>;
}) {
  const tokenInputRef =
    useRef<HTMLInputElement>(null);

  const [error, setError] =
    useState<string | null>(null);

  const pending =
    useRef<AbortController | null>(null);

  const [busy, setBusy] =
    useState(false);


  /* ----------------------------------------------------------
     Cancel Pending Authentication on Unmount
     ---------------------------------------------------------- */

  useEffect(() => {

    return () => {

      pending.current?.abort();

    };

  }, []);


  /* ----------------------------------------------------------
     Verify Administrator Session Token
     ---------------------------------------------------------- */

  async function handleSubmit(

    event: FormEvent<HTMLFormElement>,

  ) {

    event.preventDefault();

    const input = tokenInputRef.current;

    if (

      !input ||

      pending.current

    ) {

      return;

    }

    const controller =
      new AbortController();

    pending.current = controller;

    setBusy(true);

    setError(null);

    const token = input.value;

    input.value = "";

    try {

      await onConnect(

        token,

        controller.signal,

      );

    } catch (error) {

      if (!controller.signal.aborted) {

        setError(

          error instanceof TypeError

            ? "Cannot reach the local backend. Check that it is running."

            : "Session verification failed. Check your token and administrator access.",

        );

      }

    } finally {

      pending.current = null;

      if (!controller.signal.aborted) {

        setBusy(false);

      }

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
              readOnly={busy}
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
            disabled={busy}
            aria-busy={busy}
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

/* ============================================================
   SECTION 09 - Report Export Authorization Guard
   ============================================================ */

function ReportPreviewGuard({
  previewMode,
  children,
}: {
  readonly previewMode: boolean;
  readonly children: ReactNode;
}) {
  const canExport =
    useAdminReportExportEnabled();

  if (previewMode && !canExport) {
    return (
      <Navigate
        to={APP_ROUTES.DASHBOARD}
        replace
      />
    );
  }

  return <>{children}</>;
}

/* ============================================================
   SECTION 10 - Application Route Properties
   ============================================================ */

interface ApplicationRoutesProps {
  readonly previewMode: boolean;
  readonly cacheScope: string | null;
  readonly onEndSession?: () => void;
}

/* ============================================================
   SECTION 11 - Application Routes
   ============================================================ */

function ApplicationRoutes({
  previewMode,
  cacheScope,
  onEndSession,
}: ApplicationRoutesProps) {

  /* ----------------------------------------------------------
     Preview Session Validation
     ---------------------------------------------------------- */

  const previewAccessEnabled =
    (!previewMode &&
      hasVerifiedAzureAdmin(cacheScope)) ||
    (
      previewMode &&
    cacheScope !== null &&
    hasActivePreviewSession(cacheScope)
    );

  /* ----------------------------------------------------------
     Department Adoption Preview
     ---------------------------------------------------------- */

  const departmentAdoptionPreviewEnabled =
    previewAccessEnabled &&
    isDepartmentAdoptionPreviewEnabled();

  /* ----------------------------------------------------------
     Admin and User Preview Mode
     ---------------------------------------------------------- */

  const selectedMode =
    usePreviewMode(cacheScope);

  
  const adminPreview =
    previewAccessEnabled &&
    (
      selectedMode === "admin" ||
      (
        !previewMode &&
        hasVerifiedAzureAdmin(cacheScope)
      )
    );


  /* ----------------------------------------------------------
     Report Export Preview
     ---------------------------------------------------------- */

  const reportPreviewEnabled =
    adminPreview &&
    isReportPreviewEnabled();

  return (
    <BrowserRouter>

      <AdminAccessProvider
        cacheScope={cacheScope}
        previewAccessEnabled={adminPreview}
      >

        <HeaderPreviewProvider
          cacheScope={
            previewAccessEnabled
              ? cacheScope
              : null
          }
        >

          <Routes
            key={
              previewMode
                ? selectedMode
                : "production"
            }
          >

            <Route
              element={
                <DashboardLayout
                  {...(
                    onEndSession
                      ? { onEndSession }
                      : {}
                  )}
                />
              }
            >

              {/* ==========================================
                  01 - Administration Dashboard
                  ========================================== */}

              {/* GitHub Copilot - Adoption and Engagement */}

          <Route
            path="/github-copilot/adoption-engagement"
            element={
              <LazyPage>
                <GitHubAdoptionEngagement />
              </LazyPage>
            }
          />

          <Route
            path="/github-copilot/users-activity"
            element={
              <LazyPage>
                <GitHubCopilotUsers />
              </LazyPage>
            }
          />

          <Route
            path="/github-copilot/app-surface-usage"
            element={
              <LazyPage>
                <GitHubCopilotSurfaces />
              </LazyPage>
            }
          />

          {/* GitHub Copilot - License Utilization */}

          <Route
            path="/github-copilot/license-utilization"
            element={
              <LazyPage>
                <GitHubLicenseUtilization />
              </LazyPage>
            }
          />

          {/* GitHub Copilot - Overview */}

          <Route
            path={GH_ROUTE}
            element={
              <LazyPage>
                <GitHubOverview />
              </LazyPage>
            }
          />

          <Route
            path={ADMIN_ROUTE}
                element={
                  previewMode && !adminPreview ? (
                    <Navigate
                      to={APP_ROUTES.DASHBOARD}
                      replace
                    />
                  ) : (
                    <AdminDashboardRoute />
                  )
                }
              />

              {/* ==========================================
                  02 - Default Landing Page
                  ========================================== */}

              <Route
                index
                element={
                  <Navigate
                    to={getPreferredLandingPage()}
                    replace
                  />
                }
              />

              {/* ==========================================
                  03 - Main Dashboard
                  ========================================== */}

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

                        canViewCosts:
                          false,

                        isAdmin: !previewMode && hasVerifiedAzureAdmin(cacheScope),

                        allowDepartmentAdoptionPreview:
                          false,
                      }}
                    />
                  </LazyPage>
                }
              />

              {/* ==========================================
                  04 - Microsoft 365 Copilot
                  ========================================== */}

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

                        canViewCosts:
                          false,

                        isAdmin: !previewMode && hasVerifiedAzureAdmin(cacheScope),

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

              {/* ==========================================
                  05 - Microsoft Copilot Studio
                  ========================================== */}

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

              {/* ==========================================
                  06 - Teams Premium
                  ========================================== */}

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

                        canViewCosts:
                          false,

                        isAdmin: !previewMode && hasVerifiedAzureAdmin(cacheScope),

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

              {/* ==========================================
                  07 - Executive Summary
                  ========================================== */}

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

                        canViewCosts:
                          false,

                        isAdmin: !previewMode && hasVerifiedAzureAdmin(cacheScope),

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

              {/* ==========================================
                  08 - Recommendations
                  ========================================== */}

              <Route
                path={APP_ROUTES.RECOMMENDATIONS}
                element={
                  previewMode &&
                  !previewAccessEnabled ? (
                    <PreviewUnavailable />
                  ) : (
                    <LazyPage>
                      <Recommendations
                        key={cacheScope ?? "disabled"}
                        enabled={previewAccessEnabled}
                        cacheScope={cacheScope ?? "disabled"}
                      />
                    </LazyPage>
                  )
                }
              />

              {/* ==========================================
                  09 - Users and Departments
                  ========================================== */}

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

              {/* ==========================================
                  10 - Application Surface Usage
                  ========================================== */}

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

              {/* ==========================================
                  11 - Adoption and Engagement
                  ========================================== */}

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

              {/* ==========================================
                  12 - License Utilization
                  ========================================== */}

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

              {/* ==========================================
                  13 - Seat Optimization
                  ========================================== */}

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

              {/* ==========================================
                  14 - Data Sources
                  ========================================== */}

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

              {/* ==========================================
                  15 - Report Exports
                  ========================================== */}

              <Route
                path={APP_ROUTES.REPORT_EXPORTS}
                element={
                  <ReportPreviewGuard
                    previewMode={previewMode}
                  >
                    <LazyPage>
                      <ReportExports
                        key={cacheScope ?? "disabled"}
                        enabled={
                          reportPreviewEnabled &&
                          isReportGenerationEnabled()
                        }
                        previewEnabled={
                          reportPreviewEnabled
                        }
                        canViewRecommendations={false}
                      />
                    </LazyPage>
                  </ReportPreviewGuard>
                }
              />

              {/* ==========================================
                  16 - Cost Centres and Employee Directory
                  ========================================== */}

              <Route
                path={APP_ROUTES.COST_CENTRES}
                element={
                  previewMode &&
                  !previewAccessEnabled ? (
                    <PreviewUnavailable />
                  ) : (
                    <LazyPage>
                      <CostCentres
                        key={cacheScope ?? "disabled"}
                        enabled={previewAccessEnabled}
                        cacheScope={cacheScope ?? "disabled"}
                        isAdmin={!previewMode && hasVerifiedAzureAdmin(cacheScope)}
                        allowLocalPreview={
                          previewAccessEnabled
                        }
                      />
                    </LazyPage>
                  )
                }
              />

              {/* ==========================================
                  17 - Application Settings
                  ========================================== */}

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

              {/* ==========================================
                  18 - Remaining Unimplemented Routes
                  ========================================== */}

              {allNavigationItems
                .filter(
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

              {/* ==========================================
                  19 - Unknown Route Redirection
                  ========================================== */}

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

        </HeaderPreviewProvider>

      </AdminAccessProvider>

    </BrowserRouter>
  );
}

/* ============================================================
   SECTION 12 - Local Preview Application
   ============================================================ */

function LocalPreviewApplication() {

  const queryClient = useQueryClient();

  const [cacheScope, setCacheScope] =
    useState<string | null>(null);

  /* ----------------------------------------------------------
     Start Preview Session
     ---------------------------------------------------------- */

  async function handleConnect(

    token: string,

    signal: AbortSignal,

  ) {

    /* --------------------------------------------------------
       Verify Backend Administrator Session
       -------------------------------------------------------- */

    const scope = await startDirectAdminSession(

      token,

      signal,

    );

    try {

      /* ------------------------------------------------------
         Require Active Session and Administrator Grant
         ------------------------------------------------------ */

      if (

        signal.aborted ||

        !hasActivePreviewSession(scope) ||

        !hasAdminGrant(scope)

      ) {

        throw new Error(
          "Administrator verification failed.",
        );

      }


      /* ------------------------------------------------------
         Remove Previous Session Query Data
         ------------------------------------------------------ */

      queryClient.clear();


      /* ------------------------------------------------------
         Open the Main Dashboard
         ------------------------------------------------------ */

      window.history.replaceState(

        null,

        "",

        APP_ROUTES.DASHBOARD,

      );


      /* ------------------------------------------------------
         Activate Verified Administrator Session
         ------------------------------------------------------ */

      setCacheScope(scope);

    } catch (error) {

      clearPreviewSession();

      throw error;

    }

  }

  /* ----------------------------------------------------------
     End Preview Session
     ---------------------------------------------------------- */

  function handleDisconnect() {

    clearPreviewSession();

    resetPreviewMode();

    setCacheScope(null);

    void queryClient.cancelQueries();

    queryClient.clear();
  }

  /* ----------------------------------------------------------
     Automatic Session Expiration
     ---------------------------------------------------------- */

  useEffect(() => {

    if (cacheScope === null) {
      return;
    }

    const activeScope = cacheScope;

    function endSession() {

      clearPreviewSession();

      resetPreviewMode();

      setCacheScope(null);

      void queryClient.cancelQueries();

      queryClient.clear();
    }

    function verifySession() {

      if (
        !hasActivePreviewSession(activeScope) || !hasAdminGrant(activeScope)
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

  /* ----------------------------------------------------------
     Validate Active Session
     ---------------------------------------------------------- */

  if (
    cacheScope === null ||
    !hasActivePreviewSession(cacheScope) || !hasAdminGrant(cacheScope)
  ) {
    return (
      <PreviewSessionScreen
        onConnect={handleConnect}
      />
    );
  }

  /* ----------------------------------------------------------
     Render Authenticated Preview
     ---------------------------------------------------------- */

  return (
    <div
      className="
        flex h-dvh min-h-0
        flex-col overflow-hidden
      "
    >
      <ApplicationRoutes
        previewMode={true}
        cacheScope={cacheScope}
        onEndSession={handleDisconnect}
      />
    </div>
  );
}

/* ============================================================
   SECTION 13 - Main Application Entry Point
   ============================================================ */


/* ============================================================
   Azure App Service Production Application
   ============================================================ */

type AzureApplicationState =
  | { status: "checking" }
  | { status: "authorized"; cacheScope: string }
  | { status: "unauthenticated" }
  | { status: "forbidden" }
  | { status: "unavailable" };

function AzureProductionApplication() {

  const queryClient = useQueryClient();

  const [state, setState] =
    useState<AzureApplicationState>({
      status: "checking",
    });

  useEffect(() => {

    const controller = new AbortController();

    let mounted = true;

    const timeout = window.setTimeout(() => {

      controller.abort();

      if (mounted) {

        clearAzureAdministrator();

        setState({
          status: "unavailable",
        });

      }

    }, 30000);

    const unsubscribe =
      subscribeAzureInvalidation(() => {

        if (!mounted) {
          return;
        }

        controller.abort();

        window.clearTimeout(timeout);

        void queryClient.cancelQueries();

        queryClient.clear();

        setState({
          status: "unauthenticated",
        });

      });

    async function authenticate() {

      const result =
        await verifyAzureAdministrator(
          controller.signal,
        );

      if (
        !mounted ||
        controller.signal.aborted
      ) {
        return;
      }

      window.clearTimeout(timeout);

      setState(result);
    }

    void authenticate();

    function handlePageShow(
      event: PageTransitionEvent,
    ) {

      if (event.persisted) {
        window.location.reload();
      }

    }

    window.addEventListener(
      "pageshow",
      handlePageShow,
    );

    return () => {

      mounted = false;

      controller.abort();

      window.clearTimeout(timeout);

      unsubscribe();

      window.removeEventListener(
        "pageshow",
        handlePageShow,
      );

      clearAzureAdministrator();

      void queryClient.cancelQueries();

      queryClient.clear();
    };

  }, [queryClient]);

  if (state.status === "authorized") {

    return (
      <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
        <ApplicationRoutes
          previewMode={false}
          cacheScope={state.cacheScope}
        />
      </div>
    );

  }

  const checking =
    state.status === "checking";

  const forbidden =
    state.status === "forbidden";

  const unauthenticated =
    state.status === "unauthenticated";

  return (
    <main
      className="
        flex min-h-dvh items-center justify-center
        bg-slate-50 px-6
      "
    >
      <section
        role="status"
        aria-live="polite"
        className="
          w-full max-w-md rounded-2xl border
          border-slate-200 bg-white p-8
          text-center shadow-sm
        "
      >

        <div className="mb-5 text-xs font-semibold uppercase tracking-widest text-teal-700">
          AI Usage Pulse
        </div>

        {checking && (
          <div
            aria-hidden="true"
            className="
              mx-auto mb-5 h-8 w-8 animate-spin
              rounded-full border-2 border-slate-200
              border-t-teal-600
            "
          />
        )}

        <h1 className="text-xl font-semibold text-slate-900">
          {checking
            ? "Signing you in"
            : forbidden
              ? "Access denied"
              : unauthenticated
                ? "Session expired"
                : "Unable to verify access"}
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          {checking
            ? "Verifying your Microsoft organization account."
            : forbidden
              ? "Your account does not have access to this dashboard. Contact your administrator."
              : unauthenticated
                ? "Sign in again using your Microsoft organization account."
                : "The authentication service is temporarily unavailable. Please try again."}
        </p>

        {!checking && !forbidden && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="
              mt-6 rounded-lg bg-teal-700
              px-5 py-2.5 text-sm font-medium
              text-white hover:bg-teal-800
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-teal-600
            "
          >
            {unauthenticated
              ? "Sign in again"
              : "Try again"}
          </button>
        )}

      </section>
    </main>
  );
}


export default function App() {

  /* ----------------------------------------------------------
     Initialize Application Preferences
     ---------------------------------------------------------- */

  useEffect(() => {

    initializePreferences();

    return subscribeToPreferenceChanges(
      () => {},
    );

  }, []);

  /* ----------------------------------------------------------
     Local Development Preview
     ---------------------------------------------------------- */

  
  if (isAzureSsoProduction()) {
    return <AzureProductionApplication />;
  }

  if (isPreviewEnabled()) {
    return <LocalPreviewApplication />;
  }


  /* ----------------------------------------------------------
     Standard Application
     ---------------------------------------------------------- */

  return (
    <div
      className="
        flex h-dvh min-h-0
        flex-col overflow-hidden
      "
    >
      <ApplicationRoutes
        previewMode={false}
        cacheScope={null}
      />
    </div>
  );
}