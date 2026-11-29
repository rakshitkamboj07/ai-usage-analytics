
import type {
  SurfaceAnalyticsData,
} from "./surfaceAnalytics.types";

/* =========================================
   Copilot Chat - Engagement Data
   ========================================= */

export interface CopilotEngagementItem {
  id: string;
  segment: string;
  users: number;
  prompts: number;
}

/* =========================================
   Copilot Chat - Surface Usage Data
   ========================================= */

export interface CopilotSurfaceUsageItem {
  id: string;
  surfaceName: string;
  annualActiveUsers: number;
  recentActiveUsers: number;
}

/* =========================================
   Copilot Chat - Reporting Period
   ========================================= */

export interface CopilotChatReportingPeriod {
  startDate: string;
  endDate: string;
  label: string;
}

/* =========================================
   Complete Copilot Chat Page Data
   ========================================= */

export interface CopilotChatData {
  reportYear: number;

  isIllustrative: boolean;

  lastUpdated: string | null;

  reportingPeriod: CopilotChatReportingPeriod;

  engagementPeriodLabel: string;

  annualPeriodLabel: string;

  recentPeriodLabel: string;

  engagementSegments: CopilotEngagementItem[];

  surfaceUsage: CopilotSurfaceUsageItem[];

  surfaceAnalytics: SurfaceAnalyticsData;
}
