
/* =========================================
   AI Usage Pulse - Surface Analytics Types
   ========================================= */

/* Individual User Prompt Activity */

export interface UserPromptActivityItem {
  userId: string;
  displayName: string;
  promptCount: number;
}

/* Surface Display Configuration */

export interface SurfaceDefinition {
  surfaceId: string;
  surfaceName: string;
  color: string;
}

/* Monthly Surface Activity */

export interface SurfaceActivityPoint {
  period: string;
  activeUsersBySurface: Record<string, number | null>;
}

/* Reporting Period */

export interface AnalyticsReportingPeriod {
  startDate: string;
  endDate: string;
  label: string;
}

/* Combined Surface Analytics Data */

export interface SurfaceAnalyticsData {
  reportYear: number;

  topUsersByPrompts: UserPromptActivityItem[];

  surfaces: SurfaceDefinition[];

  monthlyActivity: SurfaceActivityPoint[];

  reportingPeriod: AnalyticsReportingPeriod;

  isIllustrative: boolean;

  lastUpdated: string | null;
}
