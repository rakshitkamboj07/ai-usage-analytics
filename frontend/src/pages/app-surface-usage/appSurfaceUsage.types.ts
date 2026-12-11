/* =========================================
   AI Usage Pulse
   App & Surface Usage - Type Definitions
   ========================================= */

import type {
  ApplicationUsageItem,
} from "../../types/employeeAnalytics.types";

/* =========================================
   SECTION 01 - Common Types
   ========================================= */

export type NullableCount = number | null;

export type AnalyticsSectionStatus =
  | "disabled"
  | "loading"
  | "success"
  | "error";

/* =========================================
   SECTION 02 - Supported Application IDs
   ========================================= */

export type CopilotApplicationId =
  | "copilot_chat"
  | "copilot_chat_work"
  | "copilot_chat_web"
  | "microsoft_365_app"
  | "microsoft_teams_copilot"
  | "word_copilot"
  | "excel_copilot"
  | "powerpoint_copilot"
  | "outlook_copilot"
  | "onenote_copilot"
  | "loop_copilot"
  | "edge_copilot";

/* =========================================
   SECTION 03 - Application Metadata
   ========================================= */

export interface ApplicationDefinition {
  readonly applicationId: CopilotApplicationId;

  readonly applicationName: string;

  readonly shortName: string;

  readonly color: string;

  readonly category:
    | "application"
    | "chat-surface";
}

/* =========================================
   SECTION 04 - Application Availability
   ========================================= */

export type ApplicationDataStatus =
  | "available"
  | "unavailable";

/* =========================================
   SECTION 05 - Application Breakdown

   Missing values remain null.
   They must not be converted to zero.
   ========================================= */

export interface ApplicationBreakdownItem {
  readonly applicationId: CopilotApplicationId;

  readonly applicationName: string;

  readonly shortName: string;

  readonly observedActiveUsers: NullableCount;

  /**
   * Separately approved Microsoft Graph summary count.
   * Must not replace privacy-suppressed observed activity.
   */
  readonly summaryActiveUsers?: NullableCount;

  readonly color: string;

  readonly category:
    | "application"
    | "chat-surface";

  readonly status: ApplicationDataStatus;
}

/* =========================================
   SECTION 06 - Top Observed Application
   ========================================= */

export interface TopObservedApplication {
  readonly applicationId: CopilotApplicationId;

  readonly applicationName: string;

  readonly shortName: string;

  readonly activeUsers: number;
}

/* =========================================
   SECTION 07 - Dashboard KPI Summary
   ========================================= */

export interface AppSurfaceUsageSummary {
  readonly reportedUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly totalPrompts: NullableCount;

  readonly totalActiveDays: NullableCount;

  readonly applicationsWithData: NullableCount;

  readonly totalSupportedApplications: number;

  readonly topObservedApplication:
    TopObservedApplication | null;

  readonly dataAvailable: boolean;
}

/* =========================================
   SECTION 08 - Copilot Chat Surface IDs
   ========================================= */

export type CopilotChatSurfaceId =
  | "work"
  | "web";

/* =========================================
   SECTION 09 - Chat Prompt Mix Item
   ========================================= */

export interface CopilotChatPromptMixItem {
  readonly surfaceId: CopilotChatSurfaceId;

  readonly name: string;

  readonly prompts: NullableCount;

  readonly percentage: number | null;

  readonly color: string;
}

/* =========================================
   SECTION 10 - Chat Prompt Summary

   Percentages are calculated only when
   both Work and Web counts are available.
   ========================================= */

export interface CopilotChatPromptSummary {
  readonly workPrompts: NullableCount;

  readonly webPrompts: NullableCount;

  readonly totalChatPrompts: NullableCount;

  readonly workPercentage: number | null;

  readonly webPercentage: number | null;

  readonly hasCompleteData: boolean;

  readonly hasPartialData: boolean;

  readonly items:
    readonly CopilotChatPromptMixItem[];
}

/* =========================================
   SECTION 11 - Reporting Information
   ========================================= */

export interface AppSurfaceReportingPeriod {
  readonly periodCode: string | null;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;
}

/* =========================================
   SECTION 12 - Application Analytics

   chartData uses the existing interface
   required by CopilotApplicationUsageChart.
   ========================================= */

export interface ApplicationAnalyticsSummary {
  readonly chartData: ApplicationUsageItem[];

  readonly breakdown:
    readonly ApplicationBreakdownItem[];

  readonly availableApplications: NullableCount;

  readonly unavailableApplications: NullableCount;

  readonly totalApplications: number;

  readonly topApplication:
    TopObservedApplication | null;
}

/* =========================================
   SECTION 13 - Complete Page View Model
   ========================================= */

export interface AppSurfaceUsageViewModel {
  readonly summary: AppSurfaceUsageSummary;

  readonly applicationAnalytics:
    ApplicationAnalyticsSummary;

  readonly chatPromptAnalytics:
    CopilotChatPromptSummary;

  readonly reportingPeriod:
    AppSurfaceReportingPeriod;

  readonly sourceLimitations:
    readonly string[];
}

/* =========================================
   SECTION 14 - Chat Prompt Chart Props
   ========================================= */

export interface CopilotChatPromptMixChartProps {
  readonly data: CopilotChatPromptSummary;

  readonly status: AnalyticsSectionStatus;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;
}

/* =========================================
   SECTION 15 - Application Table Props
   ========================================= */

export interface ApplicationUsageTableProps {
  readonly data:
    readonly ApplicationBreakdownItem[];

  readonly status: AnalyticsSectionStatus;
}

/* =========================================
   SECTION 16 - Main Page Props

   Access is controlled by the existing
   application session and cache scope.
   ========================================= */

export interface AppSurfaceUsageProps {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
}