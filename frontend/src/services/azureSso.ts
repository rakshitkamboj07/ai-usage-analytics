/* ============================================================
   AI Usage Pulse
   Azure App Service Authentication

   Development:
   Existing local administrator session.

   Production:
   Azure App Service Easy Auth.
   Existing backend administrator authorization.

   No frontend credentials.
   No manually generated administrator grants.
   No new backend endpoints.
   ============================================================ */

export type AzureSsoResult =
  | {
      status: "authorized"
      cacheScope: string
    }
  | {
      status: "unauthenticated"
    }
  | {
      status: "forbidden"
    }
  | {
      status: "unavailable"
    }

const ADMIN_OVERVIEW_PATH =
  "/api/v1/admin/overview"

const SSO_INVALIDATED_EVENT =
  "analytics:azure-session-invalidated"

let verifiedScope: string | null = null

let verificationVersion = 0

/* ============================================================
   Environment Detection
   ============================================================ */

export function isAzureSsoProduction(): boolean {
  return import.meta.env.PROD === true
}

export function getAzureApiBaseUrl(): string {

  if (
    !isAzureSsoProduction() ||
    window.location.protocol !== "https:"
  ) {
    throw new Error(
      "Azure authentication requires HTTPS."
    )
  }

  return new URL(
    "/api/v1",
    window.location.origin,
  ).toString()
}

/* ============================================================
   Verified Administrator State
   ============================================================ */

export function hasVerifiedAzureAdmin(
  scope?: string | null,
): boolean {

  if (
    !isAzureSsoProduction() ||
    verifiedScope === null
  ) {
    return false
  }

  if (scope === undefined) {
    return true
  }

  return scope === verifiedScope
}

/* ============================================================
   Existing Backend Administrator Verification
   ============================================================ */

export async function verifyAzureAdministrator(
  signal: AbortSignal,
): Promise<AzureSsoResult> {

  if (
    !isAzureSsoProduction() ||
    window.location.protocol !== "https:"
  ) {
    return {
      status: "unavailable",
    }
  }

  const version = ++verificationVersion

  verifiedScope = null

  try {

    const response = await fetch(
      ADMIN_OVERVIEW_PATH,
      {
        method: "GET",

        credentials: "same-origin",

        cache: "no-store",

        redirect: "manual",

        headers: {
          Accept: "application/json",
        },

        signal,
      },
    )

    if (
      signal.aborted ||
      version !== verificationVersion
    ) {
      return {
        status: "unavailable",
      }
    }

    if (
      response.type === "opaqueredirect" ||
      response.status === 401
    ) {
      return {
        status: "unauthenticated",
      }
    }

    if (response.status === 403) {
      return {
        status: "forbidden",
      }
    }

    if (
      response.status !== 200 ||
      !response.headers
        .get("content-type")
        ?.toLowerCase()
        .includes("application/json")
    ) {
      return {
        status: "unavailable",
      }
    }

    const payload: unknown =
      await response.json()

    if (
      signal.aborted ||
      version !== verificationVersion ||
      payload === null ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return {
        status: "unavailable",
      }
    }

    /*
     * The backend is responsible for validating
     * the tenant, identity and Analytics.Admin role.
     *
     * This identifier isolates React Query data.
     * It is never used as an authentication token.
     */

    const scope = crypto.randomUUID()

    verifiedScope = scope

    return {
      status: "authorized",
      cacheScope: scope,
    }

  } catch {

    return {
      status: "unavailable",
    }

  }
}

/* ============================================================
   Session Invalidation
   ============================================================ */

export function clearAzureAdministrator(): void {

  verificationVersion += 1

  verifiedScope = null

}

export function invalidateAzureAdministrator(): void {

  if (!isAzureSsoProduction()) {
    return
  }

  clearAzureAdministrator()

  window.dispatchEvent(
    new Event(SSO_INVALIDATED_EVENT),
  )

}

export function subscribeAzureInvalidation(
  listener: () => void,
): () => void {

  window.addEventListener(
    SSO_INVALIDATED_EVENT,
    listener,
  )

  return () => {

    window.removeEventListener(
      SSO_INVALIDATED_EVENT,
      listener,
    )

  }

}