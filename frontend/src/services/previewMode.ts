import {
  isAzureSsoProduction,
  hasVerifiedAzureAdmin,
} from "./azureSso";
import {
  useSyncExternalStore,
} from "react";

import {
  hasActivePreviewSession,
  hasAdminGrant,
  isPreviewEnabled,
  subscribePreviewSession,
} from "./previewSession";


/* ============================================================
   SECTION 01 - Preview Mode Types

   Administrator access is derived from the verified
   backend session grant.

   No independent administrator selection is stored.
   ============================================================ */

export type PreviewMode =

  | "user"

  | "admin";


type Scope =

  | string

  | null

  | undefined;


/* ============================================================
   SECTION 02 - Verify Administrator Access

   A valid administrator session requires an active
   local session and a matching administrator grant.
   ============================================================ */

export function canUseAdminPreview(

  scope: Scope = null,

): boolean {

  if (isAzureSsoProduction()) {
    return hasVerifiedAzureAdmin(scope);
  }



  return (

    typeof scope === "string" &&

    scope.length > 0 &&

    isPreviewEnabled() &&

    hasActivePreviewSession(scope) &&

    hasAdminGrant(scope)

  );

}


/* ============================================================
   SECTION 03 - Resolve Current Access Mode

   The administrator mode is automatically recognized
   after backend session verification.

   The user value is retained as a restricted fallback
   for compatibility with existing application components.
   ============================================================ */

export function getPreviewMode(

  scope: Scope = null,

): PreviewMode {

  return canUseAdminPreview(scope)

    ? "admin"

    : "user";

}


/* ============================================================
   SECTION 04 - Subscribe to Session Changes

   Reuse the existing session subscription mechanism
   for authentication, expiration and session termination.
   ============================================================ */

export function subscribePreviewMode(

  listener: () => void,

): () => void {

  return subscribePreviewSession(
    listener,
  );

}


/* ============================================================
   SECTION 05 - React Authentication Mode Hook

   Automatically refresh dependent components whenever
   the verified session changes.
   ============================================================ */

export function usePreviewMode(

  scope: Scope = null,

): PreviewMode {

  return useSyncExternalStore(

    subscribePreviewMode,

    () => getPreviewMode(scope),

    (): PreviewMode => "user",

  );

}


/* ============================================================
   SECTION 06 - Legacy Mode Setter Compatibility

   Retained for existing Header.tsx imports.

   Manual selection cannot create an administrator grant
   or change authentication privileges.
   ============================================================ */

export function setPreviewMode(

  mode: PreviewMode,

  scope: Scope = null,

): boolean {

  return (

    mode === "admin" &&

    canUseAdminPreview(scope)

  );

}


/* ============================================================
   SECTION 07 - Legacy Reset Compatibility

   Authentication state belongs to previewSession.ts.

   Existing application components may continue calling
   this function during session initialization and cleanup.

   Actual session termination is handled by
   clearPreviewSession().
   ============================================================ */

export function resetPreviewMode(): void {

  // No independent preview mode state remains.

}


/* ============================================================
   Implementation Notes

   - Backend-verified administrator access.
   - Automatic administrator mode resolution.
   - No manual administrator elevation.
   - No independent preview selection.
   - No persistent credential storage.
   - Existing session expiration preserved.
   - Existing cache scope validation preserved.
   - Existing application imports supported.
   - Backend authorization remains authoritative.
   ============================================================ */
