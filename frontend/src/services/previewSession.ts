const PREVIEW_API_URL = "http://127.0.0.1:8001/api/v1";
const SESSION_DURATION_MS = 30 * 60 * 1000;

/* =========================================
   01. Standard Preview Endpoints
   ========================================= */

const ALLOWED_ENDPOINTS = new Set([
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

/* =========================================
   02. Restricted Endpoint Patterns
   ========================================= */

const EMPLOYEE_PATH =
  /^\/cost-centres\/departments\/([1-9]\d{0,15})\/employees$/;

const REPORT_ITEM =
  /^\/report-exports\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}(?:\/download)?$/;

/* =========================================
   03. Preview Session Configuration
   ========================================= */

interface PreviewSession {
  readonly token: string;
  readonly cacheScope: string;
  readonly expiresAt: number;
}

let session: PreviewSession | null = null;

let expirationTimer:
  ReturnType<typeof setTimeout> | null = null;

const sessionListeners = new Set<() => void>();

/* =========================================
   04. Session Listeners
   ========================================= */

function notifySessionListeners(): void {
  for (const listener of sessionListeners) {
    listener();
  }
}

export function subscribePreviewSession(
  listener: () => void,
): () => void {
  sessionListeners.add(listener);

  return () => {
    sessionListeners.delete(listener);
  };
}

/* =========================================
   05. Local Preview Configuration
   ========================================= */

export function isPreviewEnabled(): boolean {
  return (
    import.meta.env.DEV &&

    import.meta.env.VITE_LOCAL_PREVIEW_ENABLED ===
      "true" &&

    (
      window.location.origin ===
        "http://localhost:5173" ||

      window.location.origin ===
        "http://127.0.0.1:5173"
    )
  );
}

/* =========================================
   06. Department Adoption Preview
   ========================================= */

export function isDepartmentAdoptionPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_DEPARTMENT_ADOPTION_ENABLED ===
      "true"
  );
}

/* =========================================
   07. Cost Centres Preview
   ========================================= */

export function isCostCentresPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_COST_CENTRES_ENABLED ===
      "true"
  );
}

/* =========================================
   08. Employee Directory Preview
   ========================================= */

export function isCostCentreEmployeePreviewEnabled(): boolean {
  return (
    isCostCentresPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_COST_CENTRE_EMPLOYEES_ENABLED ===
      "true"
  );
}

/* =========================================
   09. Report Exports Preview
   ========================================= */

export function isReportPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_REPORT_EXPORTS_ENABLED ===
      "true"
  );
}

/* =========================================
   10. Report Generation
   ========================================= */

export function isReportGenerationEnabled(): boolean {
  return (
    isReportPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_REPORT_GENERATION_ENABLED ===
      "true"
  );
}

/* =========================================
   11. Preview Endpoint Validation
   ========================================= */

function isPreviewEndpointAllowed(
  endpoint: string,
): boolean {

  if (
    endpoint ===
    "/dashboard/department-adoption/detail"
  ) {
    return isDepartmentAdoptionPreviewEnabled();
  }

  if (endpoint === "/cost-centres/overview") {
    return isCostCentresPreviewEnabled();
  }

  const match = EMPLOYEE_PATH.exec(endpoint);

  if (match && match[0] === endpoint) {
    return (
      Number.isSafeInteger(Number(match[1])) &&
      isCostCentreEmployeePreviewEnabled()
    );
  }

  if (endpoint === "/report-exports/preview") {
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
   12. Start Preview Session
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
    "preview-" + crypto.randomUUID();

  if (expirationTimer !== null) {
    clearTimeout(expirationTimer);
  }

  session = {
    token,
    cacheScope,
    expiresAt: Date.now() + SESSION_DURATION_MS,
  };

  expirationTimer = setTimeout(() => {

    if (session?.cacheScope === cacheScope) {
      clearPreviewSession();
    }

  }, SESSION_DURATION_MS);

  notifySessionListeners();

  return cacheScope;
}

/* =========================================
   13. Clear Preview Session
   ========================================= */

export function clearPreviewSession(): void {

  if (expirationTimer !== null) {
    clearTimeout(expirationTimer);
    expirationTimer = null;
  }

  session = null;

  notifySessionListeners();
}

/* =========================================
   14. Validate Active Preview Session
   ========================================= */

export function hasActivePreviewSession(
  cacheScope: string,
): boolean {

  return (
    isPreviewEnabled() &&
    session !== null &&
    Date.now() < session.expiresAt &&
    session.cacheScope === cacheScope
  );
}

/* =========================================
   15. Preview Request Authorization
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

  return "Bearer " + session.token;
}

/* =========================================
   Security and Privacy

   - Development mode only.
   - Localhost origins only.
   - Fixed loopback backend URL.
   - Explicit endpoint allowlist.
   - Separate employee preview setting.
   - Separate adoption preview setting.
   - Separate report generation setting.
   - Session-specific cache scope.
   - Thirty-minute frontend session expiry.
   - Tokens remain in memory.
   - No persistent browser token storage.
   - Backend authorization remains mandatory.
   ========================================= */