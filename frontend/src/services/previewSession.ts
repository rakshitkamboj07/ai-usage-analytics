import { isAzureSsoProduction } from "./azureSso";
/* ============================================================
   AI Usage Pulse
   Local Preview Session Management

   Centralized preview configuration, endpoint permissions,
   session lifecycle and request authorization.
   ============================================================ */


/* ============================================================
   SECTION 01 - Preview API Configuration
   ============================================================ */

const PREVIEW_API_URL =
  "http://127.0.0.1:8001/api/v1";

const SESSION_DURATION_MS =
  30 * 60 * 1000;


/* ============================================================
   SECTION 02 - Standard Preview Endpoints
   ============================================================ */

const ALLOWED_ENDPOINTS = new Set<string>([

  "/copilot-studio/overview",
  "/dashboard/overview",

  "/dashboard/trends",

  "/dashboard/departments",

  "/dashboard/department-licenses",

  "/dashboard/license-history",

  "/dashboard/data-sources",

  "/dashboard/seat-optimization/history",

  "/recommendations",

]);


/* ============================================================
   SECTION 03 - Restricted Copilot Studio Members
   ============================================================ */

const STUDIO_MEMBERS = "/copilot-studio/members";

/* ============================================================
   Copilot Studio Administrator Analytics Endpoints
   ============================================================ */

const COPILOT_STUDIO_ANALYTICS_ENDPOINT =
  "/copilot-studio/analytics";

const COPILOT_STUDIO_SNAPSHOT_STATUS_ENDPOINT =
  "/copilot-studio/analytics/snapshot-status";

function isCopilotStudioAnalyticsAdminEndpoint(
  endpoint: string,
): boolean {

  return (
    endpoint === COPILOT_STUDIO_ANALYTICS_ENDPOINT ||
    endpoint === COPILOT_STUDIO_SNAPSHOT_STATUS_ENDPOINT
  );
}





/* ============================================================
   SECTION 04 - Cost Centres Endpoints
   ============================================================ */

const COST_CENTRES_OVERVIEW_ENDPOINT =
  "/cost-centres/overview";

const COST_CENTRE_EMPLOYEE_ENDPOINT =
  /^\/cost-centres\/departments\/([1-9]\d{0,15})\/employees$/;


/* ============================================================
   SECTION 05 - Report Export Endpoints
   ============================================================ */

const REPORT_PREVIEW_ENDPOINT =
  "/report-exports/preview";

const REPORT_GENERATE_ENDPOINT =
  "/report-exports/generate";

const REPORT_HISTORY_ENDPOINT =
  "/report-exports/history";

const REPORT_ITEM =
  /^\/report-exports\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(?:\/download)?$/;


/* ============================================================
   SECTION 06 - Preview Session Model
   ============================================================ */

interface PreviewSession {

  readonly token: string;

  readonly cacheScope: string;

  readonly expiresAt: number;

}


let session: PreviewSession | null = null;

let expirationTimer:
  ReturnType<typeof setTimeout> | null = null;


/* ============================================================
   SECTION 07 - Session Change Listeners

   Supports React useSyncExternalStore.

   Subscribers are notified whenever a preview session
   starts, ends or expires.
   ============================================================ */

const sessionListeners =
  new Set<() => void>();


function notifySessionListeners(): void {

  for (const listener of [...sessionListeners]) {

    listener();

  }
}


/* ============================================================
   SECTION 08 - Subscribe to Preview Session Changes
   ============================================================ */

export function subscribePreviewSession(
  listener: () => void,
): () => void {

  sessionListeners.add(listener);

  return () => {

    sessionListeners.delete(listener);

  };
}


/* ============================================================
   SECTION 09 - Local Preview Configuration

   Preview is restricted to development mode and
   explicitly supported local frontend origins.
   ============================================================ */

export function isPreviewEnabled(): boolean {

  if (isAzureSsoProduction()) {
    return false;
  }



  return (

    import.meta.env.DEV &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_ENABLED === "true" &&

    typeof window !== "undefined" &&

    (

      window.location.origin ===
        "http://localhost:5173" ||

      window.location.origin ===
        "http://127.0.0.1:5173"

    )

  );
}


/* ============================================================
   SECTION 10 - Department Adoption Preview
   ============================================================ */

export function isDepartmentAdoptionPreviewEnabled():
  boolean {

  return (

    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_DEPARTMENT_ADOPTION_ENABLED ===
        "true"

  );
}


/* ============================================================
   SECTION 11 - Cost Centres Overview Preview

   Backend authorization and privacy approval remain
   mandatory for all Cost Centres requests.
   ============================================================ */

export function isCostCentresPreviewEnabled():
  boolean {

  return (

    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_COST_CENTRES_ENABLED ===
        "true"

  );
}


/* ============================================================
   SECTION 12 - Cost Centre Employee Directory Preview

   Employee-level requests require a separate
   explicit frontend configuration.
   ============================================================ */

export function isCostCentreEmployeePreviewEnabled():
  boolean {

  return (

    isCostCentresPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES_ENABLED ===
        "true"

  );
}


/* ============================================================
   SECTION 13 - Report Preview Configuration
   ============================================================ */

export function isReportPreviewEnabled(): boolean {

  return (

    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_REPORT_EXPORTS_ENABLED ===
        "true"

  );
}


/* ============================================================
   SECTION 14 - Report Generation Configuration

   Controls frontend access to report generation,
   history, status and downloads.
   ============================================================ */

export function isReportGenerationEnabled():
  boolean {

  return (
    isReportPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_REPORT_GENERATION_ENABLED ===
        "true"

  );
}


/* ============================================================
   SECTION 15 - Cost Centre Employee Endpoint Validation

   Accepts positive, safe integer department identifiers.
   ============================================================ */

/* ============================================================
   GitHub Copilot - Protected Analytics Endpoints

   Administrator-only endpoints:

   - Enterprise overview
   - Developer dashboard
   - Individual developer profiles

   Query parameters are supplied separately by apiClient.
   ============================================================ */

const GITHUB_COPILOT_OVERVIEW_ENDPOINT =
  "/github-copilot/overview";

const GITHUB_COPILOT_USERS_ENDPOINT =
  "/github-copilot/users";

const GITHUB_COPILOT_SURFACES_ENDPOINT =
  "/github-copilot/surfaces";

const GITHUB_COPILOT_LICENSE_UTILIZATION_ENDPOINT =
  "/github-copilot/license-utilization";

const GITHUB_COPILOT_PROFILE_ENDPOINT =
  /^\/github-copilot\/users\/([1-9][0-9]{0,18})$/;

/* ============================================================
   Validate GitHub Developer Profile
   ============================================================ */

function isGitHubCopilotProfileEndpoint(
  endpoint: string,
): boolean {

  const match =
    GITHUB_COPILOT_PROFILE_ENDPOINT.exec(
      endpoint,
    );

  if (!match || match[0] !== endpoint) {

    return false;

  }

  const identifier = match[1];

  if (!identifier) {

    return false;

  }

  // PostgreSQL signed BIGINT maximum.
  // Compare as strings to avoid precision loss.

  const maximumId = "9223372036854775807";

  if (identifier.length < maximumId.length) {

    return true;

  }

  return (
    identifier.length === maximumId.length &&
    identifier <= maximumId
  );

}

/* ============================================================
   Validate Protected GitHub Copilot Endpoints
   ============================================================ */

function isGitHubCopilotAdminEndpoint(
  endpoint: string,
): boolean {

  return (

    endpoint === GITHUB_COPILOT_OVERVIEW_ENDPOINT ||

    endpoint === GITHUB_COPILOT_USERS_ENDPOINT ||

    (endpoint === GITHUB_COPILOT_SURFACES_ENDPOINT || endpoint === GITHUB_COPILOT_LICENSE_UTILIZATION_ENDPOINT) ||

    isGitHubCopilotProfileEndpoint(endpoint)

  );

}

/* ============================================================
   Cost Centre Employee Endpoint Validation
   ============================================================ */

function isCostCentreEmployeeEndpoint(
  endpoint: string,
): boolean {

  // Global employee search requires the same administrator
  // authorization as the department employee directory.

  if (
    endpoint ===
    "/cost-centres/departments/employees/search"
  ) {
    return true;
  }


  const match =
    COST_CENTRE_EMPLOYEE_ENDPOINT.exec(
      endpoint,
    );

  if (
    !match ||
    match[0] !== endpoint
  ) {

    return false;

  }

  const departmentId = Number(match[1]);

  return (

    Number.isSafeInteger(departmentId) &&

    departmentId > 0

  );
}


/* ============================================================
   SECTION 16 - Report Export Endpoint Validation
   ============================================================ */

function isReportExportEndpoint(
  endpoint: string,
): boolean {

  if (

    endpoint === REPORT_GENERATE_ENDPOINT ||

    endpoint === REPORT_HISTORY_ENDPOINT ||
    endpoint === "/report-exports/history/clear"

  ) {

    return true;

  }

  const match = REPORT_ITEM.exec(endpoint);

  return (

    match !== null &&

    match[0] === endpoint

  );
}


/* ============================================================
   SECTION 17 - Central Preview Endpoint Permissions
   ============================================================ */

/* ============================================================
   Administration Overview Preview

   Read-only operational monitoring for local development.

   The frontend flag permits the request.
   Backend preview authorization remains mandatory.

   No production administrator privileges are granted.
   ============================================================ */

const ADMIN_OVERVIEW_ENDPOINT =
  "/admin/overview";


export function isAdminOverviewPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&
    import.meta.env
      .VITE_LOCAL_PREVIEW_ADMIN_OVERVIEW_ENABLED ===
      "true"
  );
}


function isPreviewEndpointAllowed(
  endpoint: string,
): boolean {
  /* ----------------------------------------------------------
     Administration Overview

     Only the explicitly approved operational overview
     endpoint is available through local preview.
     ---------------------------------------------------------- */

  if (
    endpoint === STUDIO_MEMBERS ||
    (isGitHubCopilotAdminEndpoint(endpoint) ||
    isCopilotStudioAnalyticsAdminEndpoint(endpoint)) ||
    endpoint === ADMIN_OVERVIEW_ENDPOINT
  ) {
    return isAdminOverviewPreviewEnabled();
  }



  /* ----------------------------------------------------------
     Department Adoption
     ---------------------------------------------------------- */

  if (
    endpoint ===
    "/dashboard/department-adoption/detail"
  ) {

    return isDepartmentAdoptionPreviewEnabled();

  }


  /* ----------------------------------------------------------
     Cost Centres Overview
     ---------------------------------------------------------- */

  if (
    endpoint === COST_CENTRES_OVERVIEW_ENDPOINT
  ) {

    return isCostCentresPreviewEnabled();

  }


  /* ----------------------------------------------------------
     Cost Centres Employee Directory
     ---------------------------------------------------------- */

  if (
    isCostCentreEmployeeEndpoint(endpoint)
  ) {

    return isCostCentreEmployeePreviewEnabled();

  }


  /* ----------------------------------------------------------
     Report Preview
     ---------------------------------------------------------- */

  if (
    endpoint === REPORT_PREVIEW_ENDPOINT
  ) {

    return isReportPreviewEnabled();

  }


  /* ----------------------------------------------------------
     Report Generation, History, Status and Downloads
     ---------------------------------------------------------- */

  if (
    isReportExportEndpoint(endpoint)
  ) {
    return isReportGenerationEnabled();
  }


  /* ----------------------------------------------------------
     Standard Dashboard and Recommendations Endpoints
     ---------------------------------------------------------- */

  return ALLOWED_ENDPOINTS.has(endpoint);
}


/* ============================================================
   SECTION 18 - Clear Existing Expiration Timer
   ============================================================ */

function clearExpirationTimer(): void {

  if (expirationTimer !== null) {

    clearTimeout(expirationTimer);

    expirationTimer = null;

  }
}


/* ============================================================
   SECTION 19 - Start Preview Session

   Creates an isolated cache scope and schedules
   automatic session expiration.
   ============================================================ */

export function startPreviewSession(
  suppliedToken: string,
): string {

  if (!isPreviewEnabled()) {

    throw new Error(
      "Local preview is disabled.",
    );

  }

  const token = suppliedToken.trim();

  if (
    !/^[A-Za-z0-9_-]{64}$/.test(token)
  ) {

    throw new Error(
      "Invalid preview session token.",
    );

  }

  const cacheScope =
    "preview-" + crypto.randomUUID();

  clearExpirationTimer();

  revokePreviewAdmin();
  session = {

    token,
    cacheScope,

    expiresAt:
      Date.now() + SESSION_DURATION_MS,

  };


  /* ----------------------------------------------------------
     Schedule Automatic Session Expiration
     ---------------------------------------------------------- */

  expirationTimer = setTimeout(() => {

    if (
      session?.cacheScope === cacheScope
    ) {

      clearPreviewSession();

    }

  }, SESSION_DURATION_MS);


  /* ----------------------------------------------------------
     Notify Session Subscribers
     ---------------------------------------------------------- */

  notifySessionListeners();

  return cacheScope;
}


/* ============================================================
   SECTION 20 - Clear Preview Session

   Removes the in-memory token, cancels the expiration
   timer and notifies active session subscribers.
   ============================================================ */

export function clearPreviewSession(): void {
  adminAttempt++;

  clearExpirationTimer();

  const hadSession = session !== null;

  revokePreviewAdmin();
  session = null;

  if (hadSession) {

    notifySessionListeners();

  }
}


/* ============================================================
   SECTION 21 - Validate Active Preview Session

   Read-only validation supports React render checks
   and useSyncExternalStore snapshots.
   ============================================================ */

export function hasActivePreviewSession(
  cacheScope: string,
): boolean {

  if (!isPreviewEnabled()) {

    return false;

  }

  if (session === null) {

    return false;

  }

  if (
    Date.now() >= session.expiresAt
  ) {

    return false;

  }

  return (

    cacheScope === session.cacheScope

  );
}


/* ============================================================
   SECTION 22 - Preview Request Authorization

   Authorization is restricted to the configured
   local backend and explicitly permitted endpoints.
   ============================================================ */

export function getPreviewAuthorization(
  baseUrl: string,

  endpoint: string,

): string {

  /* ----------------------------------------------------------
     Validate Local Preview Environment and Endpoint
     ---------------------------------------------------------- */

  if (

    !isPreviewEnabled() ||
    baseUrl !== PREVIEW_API_URL ||
    !isPreviewEndpointAllowed(endpoint)

  ) {

    throw new Error(
      "Preview request is not permitted.",
    );

  }


  /* ----------------------------------------------------------
     Validate Current Session and Expiration
     ---------------------------------------------------------- */

  if (

    session === null ||
    Date.now() >= session.expiresAt

  ) {

    clearPreviewSession();

    throw new Error(
      "Preview session is missing or expired.",
    );

  }


  /* ----------------------------------------------------------
     Return In-Memory Authorization
     ---------------------------------------------------------- */

  if (

    endpoint === STUDIO_MEMBERS ||
    (isGitHubCopilotAdminEndpoint(endpoint) ||
    isCopilotStudioAnalyticsAdminEndpoint(endpoint)) ||
    endpoint === ADMIN_OVERVIEW_ENDPOINT ||

    endpoint.startsWith("/report-exports/") ||

    isCostCentreEmployeeEndpoint(endpoint)

  ) {

    if (
      !grant ||
      !hasAdminGrant(session.cacheScope)
    ) {

      throw new Error(
        "Administrator verification required.",
      );
    }

    return `Bearer ${grant.token}`;
  }

  return `Bearer ${session.token}`;

}


/* ============================================================
   IMPLEMENTATION NOTES

   - Development mode only.
   - Explicit localhost frontend origins.
   - Fixed loopback backend URL.
   - Explicit API endpoint allowlist.
   - Restricted department adoption access.
   - Separate Cost Centres overview configuration.
   - Separate employee directory configuration.
   - Positive safe integer department identifiers.
   - Restricted report preview configuration.
   - Restricted report generation configuration.
   - Report history and download endpoint validation.
   - Recommendations dashboard support.
   - Session-specific cache scope.
   - Thirty-minute session expiration.
   - Automatic expiration timer.
   - React session change subscriptions.
   - In-memory preview tokens.
   - No persistent token storage.
   - No production administrator impersonation.
   - Backend authorization remains authoritative.

   ============================================================ */

/* ============================================================
   Administrator Preview Session Management
   ============================================================ */

let grant: {
  token: string;
  scope: string;
  expires: number;
} | null = null;

let adminTimer:
  ReturnType<typeof setTimeout> | undefined;


/* ============================================================
   Validate Administrator Session
   ============================================================ */

export function hasAdminGrant(
  scope: string | null,
): boolean {

  return (

    scope !== null &&

    grant !== null &&

    grant.scope === scope &&

    Date.now() < grant.expires &&

    hasActivePreviewSession(scope)
  );
}


/* ============================================================
   Revoke Backend Administrator Token
   ============================================================ */

async function discardToken(
  token: string,
): Promise<boolean> {

  try {

    const result = await fetch(

      PREVIEW_API_URL + "/preview-admin/logout",

      {
        method: "POST",

        headers: {
          Authorization: "Bearer " + token,
        },

        redirect: "error",

        credentials: "omit",

        cache: "no-store",

        keepalive: true,
      },
    );

    return (
      result.ok ||
      result.status === 401 ||
      result.status === 403
    );

  } catch {

    return false;
  }
}


/* ============================================================
   Clear Administrator Access
   ============================================================ */

export function revokePreviewAdmin(): void {

  const previous = grant;

  grant = null;

  clearTimeout(adminTimer);

  if (previous) {

    void discardToken(previous.token).then(
      (ok) => {

        if (!ok) {

          console.warn(
            "Admin sign-out could not be confirmed. Restart the preview backend.",
          );
        }
      },
    );
  }
}


/* ============================================================
   Administrator Login
   ============================================================ */

/* ============================================================
   Direct Administrator Session Authentication

   Validate the backend-issued administrator session token
   before enabling administrator access.
   ============================================================ */

let adminAttempt = 0;


export async function startDirectAdminSession(

  suppliedToken: string,

  signal?: AbortSignal,

): Promise<string> {

  /* ----------------------------------------------------------
     Validate Local Environment
     ---------------------------------------------------------- */

  const token = suppliedToken.trim();

  if (

    !isPreviewEnabled() ||

    !isAdminOverviewPreviewEnabled()

  ) {

    throw new Error(
      "Administrator access is unavailable.",
    );

  }


  /* ----------------------------------------------------------
     Validate Session Token
     ---------------------------------------------------------- */

  if (!/^[A-Za-z0-9_-]{64}$/.test(token)) {

    throw new Error(
      "Invalid session token.",
    );

  }

  if (session || grant) {

    throw new Error(
      "End the current session first.",
    );

  }


  /* ----------------------------------------------------------
     Verify Administrator Token With Backend
     ---------------------------------------------------------- */

  const attempt = ++adminAttempt;

  const started = Date.now();

  const response = await fetch(

    PREVIEW_API_URL + "/preview-admin/session",

    {

      method: "POST",

      headers: {

        Authorization: "Bearer " + token,

      },

      credentials: "omit",

      redirect: "error",

      cache: "no-store",

      signal: signal ?? null,

    },

  );


  /* ----------------------------------------------------------
     Handle Authentication Errors
     ---------------------------------------------------------- */

  if (

    response.status === 401 ||

    response.status === 403

  ) {

    throw new Error(
      "Session token denied or expired.",
    );

  }

  if (response.status !== 200) {

    throw new Error(
      "Administrator verification unavailable.",
    );

  }


  /* ----------------------------------------------------------
     Validate Administrator Role and Expiration
     ---------------------------------------------------------- */

  const data = await response.json();

  const seconds = data?.expires_in;

  if (

    data?.role !== "admin" ||

    !Number.isInteger(seconds) ||

    seconds < 1 ||

    seconds > 1800

  ) {

    throw new Error(
      "Invalid administrator session response.",
    );

  }


  /* ----------------------------------------------------------
     Synchronize Backend and Frontend Expiration
     ---------------------------------------------------------- */

  const expires =

    started +

    Math.min(

      SESSION_DURATION_MS,

      seconds * 1000,

    );

  if (

    signal?.aborted ||

    attempt !== adminAttempt ||

    session ||

    grant ||

    !isPreviewEnabled() ||

    !isAdminOverviewPreviewEnabled() ||

    expires <= Date.now()

  ) {

    throw new Error(
      "Session cancelled or expired.",
    );

  }


  /* ----------------------------------------------------------
     Create Isolated Session Scope
     ---------------------------------------------------------- */

  const scope =

    "preview-" + crypto.randomUUID();

  clearExpirationTimer();


  /* ----------------------------------------------------------
     Initialize Verified Session
     ---------------------------------------------------------- */

  session = {

    token,

    cacheScope: scope,

    expiresAt: expires,

  };


  /* ----------------------------------------------------------
     Establish Administrator Grant
     ---------------------------------------------------------- */

  grant = {

    token,

    scope,

    expires,

  };


  /* ----------------------------------------------------------
     Automatic Session Expiration
     ---------------------------------------------------------- */

  expirationTimer = setTimeout(

    () => {

      if (session?.cacheScope === scope) {

        clearPreviewSession();

      }

    },

    Math.max(

      0,

      expires - Date.now(),

    ),

  );


  /* ----------------------------------------------------------
     Notify Session Subscribers
     ---------------------------------------------------------- */

  notifySessionListeners();

  return scope;

}


/* ============================================================
   Temporary Header Compatibility

   The previous browser password flow is disabled.
   ============================================================ */

export async function loginPreviewAdmin(

  _scope: string,

  _password: string,

  _signal: AbortSignal,

  _onExpiry: () => void,

): Promise<void> {

  throw new Error(

    "Use the session token on the login page.",

  );

}

