
/* =========================================
   AI Usage Pulse - Employee Analytics Types
   ========================================= */

/* Application Usage Data */

export interface ApplicationUsageItem {
  applicationId: string;
  applicationName: string;
  activeUsers: number;
}

/* Employee Engagement Categories */

export type EngagementLevel =
  | "high"
  | "moderate"
  | "low"
  | "inactive";

/* Employee Engagement Data */

export interface EmployeeEngagementItem {
  level: EngagementLevel;
  employeeCount: number;
}

/* Individual AI User Data */

export interface AIUserUsageItem {
  userId: string;
  displayName: string;
  interactions: number;
}

/* Combined Employee Analytics */

export interface EmployeeAnalyticsData {
  applicationUsage: ApplicationUsageItem[];

  engagementDistribution: EmployeeEngagementItem[];

  topUsers?: AIUserUsageItem[];

  isIllustrative: boolean;

  lastUpdated: string | null;
}
