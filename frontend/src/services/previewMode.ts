import { hasAdminGrant, revokePreviewAdmin } from "./previewSession";
import { useSyncExternalStore } from "react";

import {
  isPreviewEnabled,
  isAdminOverviewPreviewEnabled,
  hasActivePreviewSession,
} from "./previewSession";

/* ============================================================
   AI Usage Pulse
   Local Preview Mode Controller
   ============================================================ */

export type PreviewMode = "admin" | "user";

type PreviewModeListener = () => void;

const listeners = new Set<PreviewModeListener>();

let selectedMode: PreviewMode = "user";

let selectedScope: string | null = null;

/* ============================================================
   Preview availability
   ============================================================ */

export function canUseAdminPreview(
  cacheScope: string | null,
): boolean {
  return (
    import.meta.env.DEV &&
    isPreviewEnabled() &&
    isAdminOverviewPreviewEnabled() &&
    cacheScope !== null &&
    cacheScope.trim().length > 0 &&
    cacheScope !== "disabled" &&
    hasActivePreviewSession(cacheScope)
  );
}

/* ============================================================
   Current preview mode
   ============================================================ */

export function getPreviewMode(
  cacheScope: string | null,
): PreviewMode {
  if (
    !canUseAdminPreview(cacheScope) ||
    selectedScope !== cacheScope
  ) {
    return "user";
  }

  return hasAdminGrant(cacheScope) ? selectedMode : "user";
}

/* ============================================================
   Notify subscribed components
   ============================================================ */

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/* ============================================================
   Change preview mode
   ============================================================ */

export function setPreviewMode(
  mode: PreviewMode,
  cacheScope: string | null,
): boolean {
  if (
    !import.meta.env.DEV ||
    !isPreviewEnabled() ||
    cacheScope === null ||
    !hasActivePreviewSession(cacheScope)
  ) {
    return false;
  }

  if (
    mode === "admin" &&
    !canUseAdminPreview(cacheScope)
  ) {
    return false;
  }

  if (mode !== "admin" && mode !== "user") {
    return false;
  }

  if (
    selectedMode === mode &&
    selectedScope === cacheScope
  ) {
    return true;
  }

  if (
    mode === "admin" &&
    !hasAdminGrant(cacheScope)
  ) {
    return false;
  }

  if (mode === "user") {
    revokePreviewAdmin();
  }

  selectedMode = mode;
  selectedScope = cacheScope;

  notifyListeners();

  return true;
}

/* ============================================================
   Reset preview mode
   ============================================================ */

export function resetPreviewMode(): void {

  revokePreviewAdmin();
  selectedMode = "user";
  selectedScope = null;

  notifyListeners();
}

/* ============================================================
   React subscription
   ============================================================ */

function subscribePreviewMode(
  listener: PreviewModeListener,
): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/* ============================================================
   React hook
   ============================================================ */

export function usePreviewMode(
  cacheScope: string | null,
): PreviewMode {
  return useSyncExternalStore(
    subscribePreviewMode,
    () => getPreviewMode(cacheScope),
    (): PreviewMode => "user",
  );
}