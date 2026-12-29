import {
  useSyncExternalStore as useGrantState,
} from "react";

import {
  hasAdminGrant as validGrant,
  subscribePreviewSession as subscribeGrant,
} from "../../services/previewSession";

import {
  usePreviewMode as useGitHubMode,
} from "../../services/previewMode";

import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useMemo,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  NavLink,
} from "react-router-dom";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  AlertCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import {
  adminApi,
} from "../../services/adminApi";

import {
  hasActivePreviewSession,
  isAdminOverviewPreviewEnabled,
  isReportGenerationEnabled,
  isPreviewEnabled,
} from "../../services/previewSession";


/* ============================================================
   AI Usage Pulse
   Administration Dashboard Integration

   Responsibilities
   - Administration navigation
   - Existing local preview access
   - Production administrator verification
   - Session-scoped administration access
   - Administration dashboard routing
   - Controlled loading and restricted states
   ============================================================ */


// ============================================================
// SECTION 01 - Route Configuration
// ============================================================

export const ADMIN_ROUTE = "/admin";


// ============================================================
// SECTION 02 - Administration Dashboard
// ============================================================

const AdminOverview = lazy(

  () => import("./AdminOverview"),

);


// ============================================================
// SECTION 03 - Administration Access Contract
// ============================================================

type AdminAccessStatus =

  | "checking"

  | "authorized"

  | "restricted"

  | "unavailable";


interface AdminAccessContextValue {

  readonly sessionAvailable: boolean;

  readonly status: AdminAccessStatus;

  readonly isPreview: boolean;

  readonly administratorAccess: boolean;

  readonly cacheScope: string | null;

  readonly retry: () => Promise<void>;

}


const AdminAccessContext =

  createContext<AdminAccessContextValue | null>(

    null,

  );


// ============================================================
// SECTION 04 - Administration Provider Properties
// ============================================================

interface AdminAccessProviderProps {

  readonly children: ReactNode;

  readonly cacheScope: string | null;

  readonly previewAccessEnabled: boolean;

}


// ============================================================
// SECTION 05 - Safe HTTP Status Handling
// ============================================================

function getAdminHttpStatus(

  error: unknown,

): number | null {

  if (

    typeof error !== "object" ||

    error === null ||

    !("status" in error)

  ) {

    return null;

  }

  const status = error.status;

  if (

    typeof status !== "number" ||

    !Number.isInteger(status)

  ) {

    return null;

  }

  return status;

}


// ============================================================
// SECTION 06 - Administration Access Provider
// ============================================================

export function AdminAccessProvider({

  children,

  cacheScope,

  previewAccessEnabled,

}: AdminAccessProviderProps) {

  const previewMode = isPreviewEnabled();


  // ----------------------------------------------------------
  // Existing authorized local preview session
  // ----------------------------------------------------------

  const previewAuthorized = (

    previewMode &&

    previewAccessEnabled &&

    cacheScope !== null &&

    cacheScope.trim().length > 0 &&

    isAdminOverviewPreviewEnabled() &&

    hasActivePreviewSession(cacheScope)

  );


  // ----------------------------------------------------------
  // Production authorization
  //
  // Production requires an authenticated session-specific
  // cache scope supplied by the application.
  // ----------------------------------------------------------

  const productionSessionAvailable = (

    !previewMode &&

    cacheScope !== null &&

    cacheScope.trim().length > 0 &&

    cacheScope !== "disabled"

  );


  const accessQuery = useQuery({

    queryKey: [

      "administration",

      "access",

      previewMode ? "preview" : "production",

      cacheScope ?? "disabled",

    ],

    queryFn: async ({ signal }) => {

      if (!productionSessionAvailable) {

        throw new Error(

          "Administrator authorization is unavailable.",

        );

      }

      const result = await adminApi.getAdminAccess({

        signal,

      });

      return result.data.is_admin === true;

    },

    enabled: productionSessionAvailable,

    staleTime: 60_000,

    gcTime: 0,

    retry: false,

    retryOnMount: false,

    refetchOnWindowFocus: true,

    refetchOnReconnect: true,

    refetchInterval: 300_000,

    refetchIntervalInBackground: false,

  });


  // ----------------------------------------------------------
  // Resolve authorization state
  // ----------------------------------------------------------

  const productionAuthorized = (

    productionSessionAvailable &&

    accessQuery.isSuccess &&

    !accessQuery.isError &&

    accessQuery.data === true

  );


  let status: AdminAccessStatus;


  if (previewMode) {

    status = previewAuthorized

      ? "authorized"

      : "restricted";

  } else if (!productionSessionAvailable) {

    status = "restricted";

  } else if (accessQuery.isPending) {

    status = "checking";

  } else if (accessQuery.isError) {

    const httpStatus = getAdminHttpStatus(

      accessQuery.error,

    );

    status = (

      httpStatus === 401 ||

      httpStatus === 403

    )

      ? "restricted"

      : "unavailable";

  } else {

    status = productionAuthorized

      ? "authorized"

      : "restricted";

  }


  const { refetch } = accessQuery;


  const contextValue = useMemo<AdminAccessContextValue>(

    () => ({

      status,

      isPreview: previewMode,

      administratorAccess: productionAuthorized,

      sessionAvailable: previewMode
        ? (
            cacheScope !== null &&
            cacheScope.trim().length > 0 &&
            hasActivePreviewSession(cacheScope)
          )
        : (
            productionSessionAvailable &&
            getAdminHttpStatus(accessQuery.error) !== 401
          ),


      cacheScope:

        status === "authorized"

          ? cacheScope

          : null,

      retry: async () => {

        if (!productionSessionAvailable) {

          return;

        }

        await refetch({

          cancelRefetch: false,

          throwOnError: false,

        });

      },

    }),

    [

      status,

      previewMode,
      previewAccessEnabled,
      accessQuery.error,

      productionAuthorized,

      productionSessionAvailable,

      cacheScope,

      refetch,

    ],

  );


  return (

    <AdminAccessContext.Provider

      value={contextValue}

    >

      {children}

    </AdminAccessContext.Provider>

  );

}


// ============================================================
// SECTION 07 - Administration Context
// ============================================================

function useAdministrationAccess():

  AdminAccessContextValue | null {

  return useContext(

    AdminAccessContext,

  );

}


// ============================================================
// SECTION 08 - Sidebar Properties
// ============================================================

interface AdminSidebarLinkProps {

  readonly collapsed: boolean;

}


// ============================================================
// SECTION 09 - Administration Sidebar Link
// ============================================================

export function AdminSidebarLink({

  collapsed,

}: AdminSidebarLinkProps) {

  const access = useAdministrationAccess();


  // ----------------------------------------------------------
  // Hide navigation unless access has been established.
  // ----------------------------------------------------------

  if (

    !access ||

    access.status !== "authorized" ||

    !access.cacheScope

  ) {

    return null;

  }


  if (

    access.isPreview &&

    !hasActivePreviewSession(access.cacheScope)

  ) {

    return null;

  }


  return (

    <div

      className="
        mt-3
        border-t
        border-slate-200
        px-2
        pt-3
      "

    >

      {!collapsed && (

        <p

          className="
            mb-2
            px-3
            text-[10px]
            font-semibold
            uppercase
            tracking-[0.14em]
            text-slate-400
          "

        >

          System

        </p>

      )}


      <NavLink

        to={ADMIN_ROUTE}

        end

        title="Administration"

        aria-label="Administration"

        className={({ isActive }) => `

          group

          flex

          min-h-11

          w-full

          items-center

          rounded-xl

          text-sm

          font-medium

          transition-colors

          duration-150

          focus-visible:outline-2

          focus-visible:outline-offset-2

          focus-visible:outline-teal-600

          ${

            collapsed

              ? "justify-center px-2 py-3"

              : "gap-3 px-3 py-3"

          }

          ${

            isActive

              ? "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100"

              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"

          }

        `}

      >

        {({ isActive }) => (

          <>

            <ShieldCheck

              size={20}

              strokeWidth={1.8}

              aria-hidden="true"

              className={

                isActive

                  ? "shrink-0 text-teal-700"

                  : "shrink-0 text-slate-500 group-hover:text-teal-700"

              }

            />


            {!collapsed && (

              <span

                className="
                  min-w-0
                  flex-1
                  truncate
                  text-left
                "

              >

                Administration

              </span>

            )}


            {!collapsed && isActive && (

              <span

                aria-hidden="true"

                className="
                  h-2
                  w-2
                  shrink-0
                  rounded-full
                  bg-teal-600
                "

              />

            )}

          </>

        )}

      </NavLink>

    </div>

  );

}


// ============================================================
// SECTION 10 - Loading State
// ============================================================

function AdministrationLoading() {

  return (

    <section

      role="status"

      aria-live="polite"

      className="
        flex
        min-h-96
        flex-col
        items-center
        justify-center
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-8
        text-center
        shadow-sm
      "

    >

      <div

        className="
          flex
          h-14
          w-14
          items-center
          justify-center
          rounded-2xl
          bg-teal-50
          text-teal-700
        "

      >

        <RefreshCw

          size={25}

          strokeWidth={1.8}

          aria-hidden="true"

          className="motion-safe:animate-spin"

        />

      </div>


      <h2

        className="
          mt-5
          text-lg
          font-semibold
          text-slate-900
        "

      >

        Loading Administration

      </h2>


      <p

        className="
          mt-2
          text-sm
          text-slate-500
        "

      >

        Preparing the administration dashboard.

      </p>

    </section>

  );

}


// ============================================================
// SECTION 11 - Restricted Access
// ============================================================

function AdministrationRestricted({

  preview,

}: {

  readonly preview: boolean;

}) {

  return (

    <section

      role="alert"

      className="
        flex
        min-h-96
        flex-col
        items-center
        justify-center
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-8
        text-center
        shadow-sm
      "

    >

      <div

        className="
          flex
          h-16
          w-16
          items-center
          justify-center
          rounded-2xl
          bg-amber-50
          text-amber-600
        "

      >

        <LockKeyhole

          size={30}

          strokeWidth={1.8}

          aria-hidden="true"

        />

      </div>


      <h2

        className="
          mt-5
          text-xl
          font-semibold
          text-slate-900
        "

      >

        Administration access required

      </h2>


      <p

        className="
          mt-3
          max-w-md
          text-sm
          leading-6
          text-slate-500
        "

      >

        {preview

          ? (

              "An active and approved administration " +

              "preview session is required."

            )

          : (

              "Sign in with an authorized administrator " +

              "account to access this dashboard."

            )}

      </p>

    </section>

  );

}


// ============================================================
// SECTION 12 - Authorization Service Unavailable
// ============================================================

function AdministrationUnavailable({

  onRetry,

}: {

  readonly onRetry: () => Promise<void>;

}) {

  return (

    <section

      role="alert"

      className="
        flex
        min-h-96
        flex-col
        items-center
        justify-center
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-8
        text-center
        shadow-sm
      "

    >

      <AlertCircle

        size={36}

        strokeWidth={1.8}

        aria-hidden="true"

        className="text-amber-500"

      />


      <h2

        className="
          mt-5
          text-xl
          font-semibold
          text-slate-900
        "

      >

        Administration temporarily unavailable

      </h2>


      <p

        className="
          mt-3
          max-w-md
          text-sm
          leading-6
          text-slate-500
        "

      >

        Administrator access could not be verified.
        Please try again.

      </p>


      <button

        type="button"

        onClick={() => void onRetry()}

        className="
          mt-5
          inline-flex
          items-center
          gap-2
          rounded-xl
          bg-teal-700
          px-5
          py-2.5
          text-sm
          font-medium
          text-white
          transition-colors
          hover:bg-teal-800
        "

      >

        <RefreshCw

          size={16}

          aria-hidden="true"

        />

        Try again

      </button>

    </section>

  );

}


// ============================================================
// SECTION 13 - Administration Dashboard Route
// ============================================================

export function AdminDashboardRoute() {

  const access = useAdministrationAccess();


  if (!access) {

    return (

      <AdministrationRestricted

        preview={isPreviewEnabled()}

      />

    );

  }


  if (access.status === "checking") {

    return <AdministrationLoading />;

  }


  if (access.status === "unavailable") {

    return (

      <AdministrationUnavailable

        onRetry={access.retry}

      />

    );

  }


  if (

    access.status !== "authorized" ||

    !access.cacheScope

  ) {

    return (

      <AdministrationRestricted

        preview={access.isPreview}

      />

    );

  }


  if (

    access.isPreview &&

    !hasActivePreviewSession(access.cacheScope)

  ) {

    return (

      <AdministrationRestricted

        preview={true}

      />

    );

  }


  return (

    <Suspense fallback={<AdministrationLoading />}>

      <AdminOverview

        key={access.cacheScope}

        enabled={true}

        cacheScope={access.cacheScope}

        administratorAccess={

          access.administratorAccess

        }

        autoRefresh={true}

      />

    </Suspense>

  );

}

/* ============================================================
   SECTION 14 - Account Access Role Badge

   Displays current administration access information
   inside the existing sidebar account section.

   Reuses the administration access context.
   ============================================================ */


interface AdminAccountRoleBadgeProps {

  readonly compact?: boolean;

}


interface AccountRolePresentation {

  readonly label: string;

  readonly description: string;

  readonly textClass: string;

  readonly indicatorClass: string;

}


// ============================================================
// SECTION 15 - Account Role Presentation
// ============================================================

function getAccountRolePresentation(

  access: AdminAccessContextValue | null,

): AccountRolePresentation {

  // ----------------------------------------------------------
  // Access context unavailable
  // ----------------------------------------------------------

  if (!access) {

    return {

      label: "Session unavailable",

      description:
        "Account access information is unavailable.",

      textClass:
        "text-slate-400",

      indicatorClass:
        "bg-slate-400",

    };

  }


  // ----------------------------------------------------------
  // Authorization verification in progress
  // ----------------------------------------------------------

  
  if (!access.sessionAvailable) {

    return {
      label: "Session unavailable",
      description: "An active session is required.",
      textClass: "text-slate-400",
      indicatorClass: "bg-slate-400",
    };

  }

  if (access.status === "checking") {

    return {

      label: "Checking access",

      description:
        "Verifying account permissions.",

      textClass:
        "text-sky-300",

      indicatorClass:
        "bg-sky-400 motion-safe:animate-pulse",

    };

  }


  // ----------------------------------------------------------
  // Authorization service unavailable
  // ----------------------------------------------------------

  if (access.status === "unavailable") {

    return {

      label: "Access unavailable",

      description:
        "Account permissions could not be verified.",

      textClass:
        "text-red-300",

      indicatorClass:
        "bg-red-400",

    };

  }


  // ----------------------------------------------------------
  // Approved administration preview configuration
  // ----------------------------------------------------------

  if (

    access.isPreview &&

    access.status === "authorized" &&

    access.cacheScope &&

    hasActivePreviewSession(

      access.cacheScope,

    )

  ) {

    return {

      label: "Admin Preview",

      description:
        "Local administration preview is enabled. Backend approval is required to retrieve monitoring data.",

      textClass:
        "text-amber-300",

      indicatorClass:
        "bg-amber-400",

    };

  }


  // ----------------------------------------------------------
  // Local user preview
  // ----------------------------------------------------------

  if (access.isPreview) {

    return {

      label: "User Preview",

      description:
        "Local analytics preview without verified administrator privileges.",

      textClass:
        "text-sky-300",

      indicatorClass:
        "bg-sky-400",

    };

  }


  // ----------------------------------------------------------
  // Verified production administrator
  // ----------------------------------------------------------

  if (

    access.status === "authorized" &&

    access.administratorAccess === true &&

    access.cacheScope

  ) {

    return {

      label: "Administrator",

      description:
        "Administrator access verified by the backend.",

      textClass:
        "text-emerald-300",

      indicatorClass:
        "bg-emerald-400",

    };

  }


  // ----------------------------------------------------------
  // Production administrator privileges unavailable
  // ----------------------------------------------------------

  return {

    label: "No admin access",

    description:
      "Administrator privileges have not been verified for this account.",

    textClass:
      "text-slate-300",

    indicatorClass:
      "bg-slate-400",

  };

}


// ============================================================
// SECTION 16 - Account Role Badge Component
// ============================================================

export function AdminAccountRoleBadge({

  compact = false,

}: AdminAccountRoleBadgeProps) {

  const access = useAdministrationAccess();

  const role = getAccountRolePresentation(

    access,

  );


  if (compact) {

    return (

      <span

        role="status"

        aria-label={role.label}

        title={role.description}

        className="

          inline-flex

          h-3

          w-3

          shrink-0

          items-center

          justify-center

          rounded-full

          bg-slate-900

        "

      >

        <span

          aria-hidden="true"

          className={`

            h-2

            w-2

            rounded-full

            ${role.indicatorClass}

          `}

        />

      </span>

    );

  }


  return (

    <span

      role="status"

      aria-live="polite"

      title={role.description}

      className={`

        inline-flex

        min-w-0

        items-center

        gap-1.5

        text-[11px]

        font-medium

        leading-4

        ${role.textClass}

      `}

    >

      <span

        aria-hidden="true"

        className={`

          h-1.5

          w-1.5

          shrink-0

          rounded-full

          ${role.indicatorClass}

        `}

      />

      <span className="truncate">

        {role.label}

      </span>

    </span>

  );

}
/* ============================================================
   IMPLEMENTATION NOTES

   - Existing administration APIs reused.
   - Existing administration dashboard reused.
   - Existing preview session controls retained.
   - Production authorization requires backend verification.
   - Preview does not establish a production administrator role.
   - No hardcoded administrator privileges.
   - No direct Microsoft Graph calls.
   - No database modifications.
   - No synchronization operations.
   - No access tokens stored in query keys.
   - No browser storage for administrator credentials.
   - Administration is independent of AI product navigation.
   ============================================================ */

/* ============================================================
   Admin Preview - Report Export Permission
   ============================================================ */

export function useAdminReportExportEnabled(): boolean {

  const access = useAdministrationAccess();

  return (

    access?.isPreview === true &&

    access.status === "authorized" &&

    access.sessionAvailable === true &&

    access.cacheScope !== null &&

    access.cacheScope.trim().length > 0 &&

    access.cacheScope !== "disabled" &&

    hasActivePreviewSession(access.cacheScope) &&

    isReportGenerationEnabled()

  );
}


export function useSearchAdminAccess() {
  const access = useAdministrationAccess();
  return access?.isPreview === true &&
    access.status === "authorized" && access.sessionAvailable &&
    !!access.cacheScope && hasActivePreviewSession(access.cacheScope);
}



/* ============================================================
   GitHub Copilot Analytics Access
   ============================================================ */

export const GH_ROUTE =
  "/github-copilot/overview";


function watchGitHubGrant(
  notify: () => void,
) {

  const stop = subscribeGrant(notify);

  const timer = window.setInterval(
    notify,
    1000,
  );

  return () => {

    stop();

    window.clearInterval(timer);

  };

}


export function useGitHubScope(): string | null {

  const access = useAdministrationAccess();

  const scope = access?.cacheScope ?? null;

  const mode = useGitHubMode(scope);

  const granted = useGrantState(

    watchGitHubGrant,

    () => validGrant(scope),

    () => false,

  );

  if (
    !scope ||
    !access?.sessionAvailable ||
    access.status !== "authorized"
  ) {
    return null;
  }

  if (access.isPreview) {

    return (
      mode === "admin" && granted
        ? scope
        : null
    );

  }

  return access.administratorAccess
    ? scope
    : null;

}

