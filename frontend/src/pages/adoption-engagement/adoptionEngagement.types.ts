/* =========================================
   AI Usage Pulse
   Adoption & Engagement - Type Definitions
   ========================================= */

/* =========================================
   SECTION 01 - Common Types
   ========================================= */

export type NullableCount = number | null;

export type NullablePercentage = number | null;

export type AnalyticsSectionStatus =
  | "disabled"
  | "loading"
  | "success"
  | "error";

/* =========================================
   SECTION 02 - Page Access Configuration

   Preserve existing authorized preview
   session and cache scope.
   ========================================= */

export interface AdoptionEngagementProps {
  readonly enabled?: boolean;

  readonly cacheScope?: string;
}

/* =========================================
   SECTION 03 - Reporting Period
   ========================================= */

export interface AdoptionReportingPeriod {
  readonly periodCode: string | null;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;
}

/* =========================================
   SECTION 04 - KPI Summary

   All metrics are retrieved or calculated
   from authorized backend analytics.
   ========================================= */

export interface AdoptionEngagementSummary {
  readonly reportedUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly inactiveUsers: NullableCount;

  readonly adoptionRate: NullablePercentage;

  readonly totalPrompts: NullableCount;

  readonly promptsPerActiveUser: number | null;

  readonly totalActiveDays: NullableCount;

  readonly averageActiveDaysPerUser: number | null;

  readonly dataAvailable: boolean;
}

/* =========================================
   SECTION 05 - Historical Observation

   Missing observations remain null.
   Never replace unavailable data with zero.
   ========================================= */

export interface AdoptionTrendObservation {
  readonly reportDate: string;

  readonly enabledUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly adoptionRate: NullablePercentage;

  readonly promptsSubmitted: NullableCount;

  readonly promptsPerActiveUser: number | null;
}

/* =========================================
   SECTION 06 - Historical Data Coverage
   ========================================= */

export interface HistoricalDataCoverage {
  readonly expectedObservations: number;

  readonly totalObservations: number;

  readonly enabledUserObservations: number;

  readonly activeUserObservations: number;

  readonly adoptionObservations: number;

  readonly promptObservations: number;

  readonly engagementObservations: number;

  readonly activeUserCoverage: NullablePercentage;

  readonly adoptionCoverage: NullablePercentage;

  readonly promptCoverage: NullablePercentage;

  readonly engagementCoverage: NullablePercentage;
}

/* =========================================
   SECTION 07 - Historical Analytics
   ========================================= */

export interface AdoptionHistoricalAnalytics {
  readonly observations:
    readonly AdoptionTrendObservation[];

  readonly coverage: HistoricalDataCoverage;

  readonly reportingPeriod: AdoptionReportingPeriod;

  readonly hasActiveUserData: boolean;

  readonly hasAdoptionData: boolean;

  readonly hasPromptData: boolean;

  readonly hasEngagementData: boolean;

  readonly dataAvailable: boolean;
}

/* =========================================
   SECTION 08 - Engagement Categories

   Only verified active and inactive
   aggregate categories are supported.
   ========================================= */

export type EngagementCategory =
  | "active"
  | "inactive";

/* =========================================
   SECTION 09 - Engagement Distribution
   ========================================= */

export interface EngagementDistributionItem {
  readonly category: EngagementCategory;

  readonly name: string;

  readonly users: NullableCount;

  readonly percentage: NullablePercentage;

  readonly color: string;
}

/* =========================================
   SECTION 10 - Engagement Summary
   ========================================= */

export interface EngagementDistributionSummary {
  readonly reportedUsers: NullableCount;

  readonly activeUsers: NullableCount;

  readonly inactiveUsers: NullableCount;

  readonly activePercentage: NullablePercentage;

  readonly inactivePercentage: NullablePercentage;

  readonly items:
    readonly EngagementDistributionItem[];

  readonly dataAvailable: boolean;
}

/* =========================================
   SECTION 11 - Prompt Volume Observation
   ========================================= */

export interface PromptVolumeObservation {
  readonly reportDate: string;

  readonly promptsSubmitted: NullableCount;
}

/* =========================================
   SECTION 12 - Engagement Intensity
   ========================================= */

export interface EngagementIntensityObservation {
  readonly reportDate: string;

  readonly activeUsers: NullableCount;

  readonly promptsSubmitted: NullableCount;

  readonly promptsPerActiveUser: number | null;
}

/* =========================================
   SECTION 13 - Activity Heatmap

   Unavailable observations remain distinct
   from genuine zero-activity observations.
   ========================================= */

export type ActivityAvailability =
  | "available"
  | "unavailable";

export interface ActivityHeatmapObservation {
  readonly reportDate: string;

  readonly promptsSubmitted: NullableCount;

  readonly availability: ActivityAvailability;
}

/* =========================================
   SECTION 14 - Dynamic Management Insights
   ========================================= */

export type AdoptionInsightSeverity =
  | "positive"
  | "informational"
  | "opportunity"
  | "warning";

export type AdoptionInsightCategory =
  | "adoption"
  | "engagement"
  | "prompt-activity"
  | "data-coverage";

/* =========================================
   SECTION 15 - Insight Item
   ========================================= */

export interface AdoptionEngagementInsight {
  readonly id: string;

  readonly title: string;

  readonly description: string;

  readonly recommendation: string | null;

  readonly severity: AdoptionInsightSeverity;

  readonly category: AdoptionInsightCategory;
}

/* =========================================
   SECTION 16 - Complete Page View Model
   ========================================= */

export interface AdoptionEngagementViewModel {
  readonly summary: AdoptionEngagementSummary;

  readonly reportingPeriod: AdoptionReportingPeriod;

  readonly historicalAnalytics:
    AdoptionHistoricalAnalytics;

  readonly engagementDistribution:
    EngagementDistributionSummary;

  readonly promptVolume:
    readonly PromptVolumeObservation[];

  readonly engagementIntensity:
    readonly EngagementIntensityObservation[];

  readonly activityHeatmap:
    readonly ActivityHeatmapObservation[];

  readonly insights:
    readonly AdoptionEngagementInsight[];

  readonly sourceLimitations:
    readonly string[];
}

/* =========================================
   SECTION 17 - Independent API States

   Overview and historical requests may
   succeed or fail independently.
   ========================================= */

export interface AdoptionAnalyticsStatus {
  readonly overview: AnalyticsSectionStatus;

  readonly historical: AnalyticsSectionStatus;
}