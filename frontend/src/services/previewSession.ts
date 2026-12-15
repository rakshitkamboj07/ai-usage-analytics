const PREVIEW_API_URL =
  "http://127.0.0.1:8001/api/v1";

/* =========================================
   01. Standard Preview Endpoints
   ========================================= */

const ALLOWED_ENDPOINTS = new Set([
  "/dashboard/overview",
  "/dashboard/trends",
  "/dashboard/departments",
  "/dashboard/department-licenses",
  "/dashboard/license-history",
  "/recommendations",
]);

/* =========================================
   02. Restricted Adoption Endpoint
   ========================================= */

const DEPARTMENT_ADOPTION_ENDPOINT =
  "/dashboard/department-adoption/detail";

/* =========================================
   03. Cost Centres Endpoints
   ========================================= */

const COST_CENTRES_OVERVIEW_ENDPOINT =
  "/cost-centres/overview";

const COST_CENTRE_EMPLOYEE_ENDPOINT =
  /^\/cost-centres\/departments\/([1-9]\d{0,15})\/employees$/;

/* =========================================
   04. Session Configuration
   ========================================= */

const SESSION_DURATION_MS =
  30 * 60 * 1000;

interface PreviewSession {
  readonly token: string;

  readonly cacheScope: string;

  readonly expiresAt: number;
}

let session: PreviewSession | null = null;

let expirationTimer:
  ReturnType<typeof setTimeout> | null = null;

const sessionListeners =
  new Set<() => void>();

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

    import.meta.env
      .VITE_LOCAL_PREVIEW_ENABLED ===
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
   07. Cost Centres Overview Preview

   Backend authorization remains mandatory.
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

   Employee-level requests require a
   separate explicit frontend setting.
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
   09. Employee Endpoint Validation

   Only positive, safe integer department
   identifiers are accepted.
   ========================================= */

function isCostCentreEmployeeEndpoint(
  endpoint: string,
): boolean {
  const match =
    COST_CENTRE_EMPLOYEE_ENDPOINT.exec(
      endpoint,
    );

  if (!match || match[0] !== endpoint) {
    return false;
  }

  const departmentId = Number(match[1]);

  return (
    Number.isSafeInteger(departmentId) &&
    departmentId > 0
  );
}

/* =========================================
   10. Preview Endpoint Validation
   ========================================= */

function isPreviewEndpointAllowed(
  endpoint: string,
): boolean {
  if (
    endpoint ===
    DEPARTMENT_ADOPTION_ENDPOINT
  ) {
    return isDepartmentAdoptionPreviewEnabled();
  }

  if (
    endpoint ===
    COST_CENTRES_OVERVIEW_ENDPOINT
  ) {
    return isCostCentresPreviewEnabled();
  }

  if (
    isCostCentreEmployeeEndpoint(endpoint)
  ) {
    return isCostCentreEmployeePreviewEnabled();
  }

  return ALLOWED_ENDPOINTS.has(endpoint);
}

/* =========================================
   11. Start Preview Session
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

  if (
    !/^[A-Za-z0-9_-]{64}$/.test(token)
  ) {
    throw new Error(
      "Invalid preview session token.",
    );
  }

  if (expirationTimer !== null) {
    clearTimeout(expirationTimer);

    expirationTimer = null;
  }

  const cacheScope =
    `preview-${crypto.randomUUID()}`;

  session = {
    token,

    cacheScope,

    expiresAt:
      Date.now() + SESSION_DURATION_MS,
  };

  expirationTimer = setTimeout(() => {
    if (
      session?.cacheScope === cacheScope
    ) {
      clearPreviewSession();
    }
  }, SESSION_DURATION_MS);

  notifySessionListeners();

  return cacheScope;
}

/* =========================================
   12. Clear Preview Session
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
   13. Validate Active Preview Session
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
    return false;
  }

  return session.cacheScope === cacheScope;
}

/* =========================================
   14. Preview Authorization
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
   Security and Privacy

   - Development mode only.
   - Localhost origins only.
   - Fixed loopback backend URL.
   - Explicit endpoint allowlist.
   - Separate employee preview setting.
   - Separate adoption preview setting.
   - Session-specific cache scope.
   - Thirty-minute frontend session expiry.
   - Backend session expiry is authoritative.
   - Tokens remain in memory.
   - No persistent browser token storage.
   - No production administrator impersonation.
   - Backend access checks remain mandatory.
   ========================================= */