
const PREVIEW_API_URL =
  "http://127.0.0.1:8001/api/v1";

const ALLOWED_ENDPOINTS = new Set([
  "/dashboard/overview",
  "/dashboard/trends",
  "/dashboard/departments",
  "/dashboard/department-licenses",
]);

const SESSION_DURATION_MS = 30 * 60 * 1000;

interface PreviewSession {
  readonly token: string;
  readonly cacheScope: string;
  readonly expiresAt: number;
}

let session: PreviewSession | null = null;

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

export function startPreviewSession(
  suppliedToken: string,
): string {
  if (!isPreviewEnabled()) {
    throw new Error("Local preview is disabled.");
  }

  const token = suppliedToken.trim();

  if (!/^[A-Za-z0-9_-]{64}$/.test(token)) {
    throw new Error("Invalid preview session token.");
  }

  const cacheScope = `preview-${crypto.randomUUID()}`;

  session = {
    token,
    cacheScope,
    expiresAt: Date.now() + SESSION_DURATION_MS,
  };

  return cacheScope;
}

export function clearPreviewSession(): void {
  session = null;
}

export function getPreviewAuthorization(
  baseUrl: string,
  endpoint: string,
): string {
  if (
    !isPreviewEnabled() ||
    baseUrl !== PREVIEW_API_URL ||
    !ALLOWED_ENDPOINTS.has(endpoint)
  ) {
    throw new Error("Preview request is not permitted.");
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
