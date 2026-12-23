import type {
  AdminSyncStatus,
  AdminTriggerType,
} from "../../schemas/admin.schema";

// ============================================================
// AI Usage Pulse - Administration Dashboard Utilities
// ============================================================

export const ADMIN_COLORS = {
  primary: "#0f766e",
  secondary: "#14b8a6",
  success: "#10b981",
  failed: "#ef4444",
  interrupted: "#f59e0b",
  running: "#3b82f6",
  scheduled: "#2563eb",
  manual: "#8b5cf6",
  neutral: "#94a3b8",
  grid: "#e2e8f0",
  text: "#64748b",
} as const;

// ============================================================
// Numeric Formatting
// ============================================================

export function formatAdminNumber(
  value: number | null | undefined,
): string {
  if (value == null || !Number.isFinite(value)) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatAdminPercentage(
  value: number | null | undefined,
): string {
  if (value == null || !Number.isFinite(value)) {
    return "N/A";
  }

  return `${value.toFixed(2)}%`;
}

export function formatAdminDuration(
  seconds: number | null | undefined,
): string {
  if (
    seconds == null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return "N/A";
  }

  const hundredths = Math.round(seconds * 100);

  if (hundredths < 6000) {
    return `${(hundredths / 100).toFixed(2)}s`;
  }

  const totalSeconds = Math.floor(hundredths / 100);

  const hours = Math.floor(totalSeconds / 3600);

  const minutes = Math.floor(
    (totalSeconds % 3600) / 60,
  );

  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  }

  return `${minutes}m ${remainingSeconds}s`;
}

// ============================================================
// Date and Time Formatting
// ============================================================

export function formatAdminDateTime(
  value: string | number | null | undefined,
): string {
  if (value == null || value === "") {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatAdminDate(
  value: string | null | undefined,
): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatAdminChartTime(
  value: string | null | undefined,
): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

// ============================================================
// Dashboard Refresh Interval
// ============================================================

export function formatAdminRefreshInterval(
  milliseconds: number | null | undefined,
): string {
  if (
    milliseconds == null ||
    !Number.isFinite(milliseconds) ||
    milliseconds <= 0
  ) {
    return "Off";
  }

  if (milliseconds < 60_000) {
    return `${Math.round(milliseconds / 1000)} sec`;
  }

  const minutes = milliseconds / 60_000;

  return `${Number(minutes.toFixed(1))} min`;
}

// ============================================================
// Dataset Freshness
// ============================================================

export function getAdminDatasetAge(
  value: string | null | undefined,
  generatedAt: string,
): number | null {
  if (!value || !generatedAt) {
    return null;
  }

  const datasetDate = new Date(`${value}T00:00:00Z`);

  const referenceDate = new Date(generatedAt);

  if (
    Number.isNaN(datasetDate.getTime()) ||
    Number.isNaN(referenceDate.getTime())
  ) {
    return null;
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(referenceDate);

  const year = Number(
    parts.find((part) => part.type === "year")?.value,
  );

  const month = Number(
    parts.find((part) => part.type === "month")?.value,
  );

  const day = Number(
    parts.find((part) => part.type === "day")?.value,
  );

  const referenceDay = Date.UTC(
    year,
    month - 1,
    day,
  );

  return Math.round(
    (referenceDay - datasetDate.getTime()) /
      86_400_000,
  );
}

export function formatAdminDatasetAge(
  days: number | null,
): string {
  if (days == null) {
    return "Unavailable";
  }

  if (days < 0) {
    return "Future date";
  }

  if (days === 0) {
    return "Today";
  }

  if (days === 1) {
    return "Yesterday";
  }

  return `${days} days ago`;
}

// ============================================================
// Synchronization Status
// ============================================================

export function getAdminStatusLabel(
  status: AdminSyncStatus,
): string {
  switch (status) {
    case "succeeded":
      return "Successful";

    case "failed":
      return "Failed";

    case "interrupted":
      return "Interrupted";

    case "running":
      return "Running";

    default:
      return "Unknown";
  }
}

export function getAdminStatusClasses(
  status: AdminSyncStatus,
): string {
  switch (status) {
    case "succeeded":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";

    case "failed":
      return "border-red-200 bg-red-50 text-red-700";

    case "interrupted":
      return "border-amber-200 bg-amber-50 text-amber-700";

    case "running":
      return "border-blue-200 bg-blue-50 text-blue-700";

    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

// ============================================================
// Trigger Types
// ============================================================

export function getAdminTriggerLabel(
  trigger: AdminTriggerType,
): string {
  switch (trigger) {
    case "scheduled":
      return "Scheduled";

    case "manual":
      return "Manual";

    default:
      return "Unknown";
  }
}

// ============================================================
// Display Labels
// ============================================================

export function formatAdminLabel(
  value: string | null | undefined,
): string {
  if (!value) {
    return "N/A";
  }

  if (value === "microsoft_graph") {
    return "Microsoft Graph";
  }

  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}