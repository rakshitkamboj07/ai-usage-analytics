const PREVIEW_API_URL =
  "http://127.0.0.1:8001/api/v1";

/* =========================================
   Standard Preview Endpoints
   ========================================= */

const ALLOWED_ENDPOINTS = new Set([
  "/dashboard/overview",
  "/dashboard/trends",
  "/dashboard/departments",
  "/dashboard/department-licenses",
  "/dashboard/license-history",
  "/dashboard/data-sources",
  "/dashboard/seat-optimization/history",
]);

/* =========================================
   Restricted Preview Endpoints
   ========================================= */

const DEPARTMENT_ADOPTION_ENDPOINT =
  "/dashboard/department-adoption/detail";

const REPORT_PREVIEW_ENDPOINT =
  "/report-exports/preview";

const SESSION_DURATION_MS = 30 * 60 * 1000;

/* =========================================
   Preview Session
   ========================================= */

interface PreviewSession {
  readonly token: string;
  readonly cacheScope: string;
  readonly expiresAt: number;
}

let session: PreviewSession | null = null;

/* =========================================
   Local Preview Configuration
   ========================================= */

export function isPreviewEnabled(): boolean {
  return (
    import.meta.env.DEV &&

    import.meta.env.VITE_LOCAL_PREVIEW_ENABLED === "true" &&

    (
      window.location.origin === "http://localhost:5173" ||

      window.location.origin === "http://127.0.0.1:5173"
    )
  );
}

/* =========================================
   Restricted Adoption Preview
   ========================================= */

export function isDepartmentAdoptionPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_DEPARTMENT_ADOPTION_ENABLED === "true"
  );
}

/* =========================================
   Restricted Report Preview

   Frontend configuration only.
   Backend approval remains mandatory.
   ========================================= */

export function isReportPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_REPORT_EXPORTS_ENABLED === "true"
  );
}

/* =========================================
   Preview Endpoint Validation
   ========================================= */

export function isReportGenerationEnabled(): boolean {

  return (

    isReportPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_REPORT_GENERATION_ENABLED === "true"

  );

}


/* =========================================
   Report Export Endpoint Validation
   ========================================= */

const REPORT_ITEM =
  /^\/report-exports\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(?:\/download)?$/;


function isPreviewEndpointAllowed(
  endpoint: string,
): boolean {

  if (
    endpoint === DEPARTMENT_ADOPTION_ENDPOINT
  ) {
    return isDepartmentAdoptionPreviewEnabled();
  }

  if (
    endpoint === REPORT_PREVIEW_ENDPOINT
  ) {
    return isReportPreviewEnabled();
  }

  if (
    endpoint === "/report-exports/generate" ||

    endpoint === "/report-exports/history" ||

    REPORT_ITEM.test(endpoint)
  ) {

    return isReportGenerationEnabled();

  }

  return ALLOWED_ENDPOINTS.has(endpoint);
}

/* =========================================
   Start Preview Session
   ========================================= */

export function startPreviewSession(
  suppliedToken: string,
): string {

  if (!isPreviewEnabled()) {
    throw new Error(
      "Local preview is disabled.",
    );
  }

  const token = suppliedToken.trim();

  if (!/^[A-Za-z0-9_-]{64}$/.test(token)) {
    throw new Error(
      "Invalid preview session token.",
    );
  }

  const cacheScope =
    `preview-${crypto.randomUUID()}`;

  session = {
    token,

    cacheScope,

    expiresAt:
      Date.now() + SESSION_DURATION_MS,
  };

  return cacheScope;
}

/* =========================================
   Clear Preview Session
   ========================================= */

export function clearPreviewSession(): void {
  session = null;
}

/* =========================================
   Validate Active Preview Session
   ========================================= */

export function hasActivePreviewSession(
  cacheScope: string,
): boolean {

  if (!isPreviewEnabled()) {
    return false;
  }

  if (session === null) {
    return false;
  }

  if (Date.now() >= session.expiresAt) {

    clearPreviewSession();

    return false;
  }

  return (
    cacheScope === session.cacheScope
  );
}

/* =========================================
   Preview Request Authorization
   ========================================= */

export function getPreviewAuthorization(
  baseUrl: string,
  endpoint: string,
): string {

  if (
    !isPreviewEnabled() ||

    baseUrl !== PREVIEW_API_URL ||

    !isPreviewEndpointAllowed(endpoint)
  ) {
    throw new Error(
      "Preview request is not permitted.",
    );
  }

  if (
    session === null ||

    Date.now() >= session.expiresAt
  ) {

    clearPreviewSession();

    throw new Error(
      "Preview session is missing or expired.",
    );
  }

  return `Bearer ${session.token}`;
}

/* =========================================
   Security and Privacy Notes

   - Development mode only.
   - Localhost origins only.
   - Fixed loopback backend URL.
   - Explicit endpoint allowlist.
   - Restricted adoption approval preserved.
   - Restricted report preview flag.
   - Report preview endpoint explicitly allowed.
   - Report generation remains blocked.
   - Report history remains blocked.
   - Report downloads remain blocked.
   - Session-specific cache scope.
   - Thirty-minute session expiration.
   - Tokens remain in memory.
   - No production administrator impersonation.
   - No persistent browser storage.
   - Backend privacy approval remains mandatory.

   ========================================= */