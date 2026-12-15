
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
   Restricted Preview Endpoint
   ========================================= */

const DEPARTMENT_ADOPTION_ENDPOINT =
  "/dashboard/department-adoption/detail";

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
   Restricted Adoption Preview Configuration

   This flag only enables frontend requests.

   It does not grant administrator access
   or override backend privacy approval.
   ========================================= */

export function isDepartmentAdoptionPreviewEnabled(): boolean {
  return (
    isPreviewEnabled() &&

    import.meta.env
      .VITE_LOCAL_PREVIEW_DEPARTMENT_ADOPTION_ENABLED === "true"
  );
}

/* =========================================
   Preview Endpoint Validation
   ========================================= */

function isPreviewEndpointAllowed(
  endpoint: string,
): boolean {

  if (
    endpoint === DEPARTMENT_ADOPTION_ENDPOINT
  ) {
    return isDepartmentAdoptionPreviewEnabled();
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
   - Restricted adoption disabled by default.
   - Separate restricted preview flag.
   - Session-specific cache scope.
   - Thirty-minute frontend session expiry.
   - Backend session expiry remains authoritative.
   - Tokens remain in memory.
   - No persistent browser storage.
   - No production administrator impersonation.
   - No additional Microsoft Graph credentials.
   - Backend privacy approval remains mandatory.

   Frontend preview configuration does not
   establish authorization to restricted
   organizational data.
   ========================================= */
