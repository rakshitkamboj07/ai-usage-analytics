
/* =========================================
   AI Usage Pulse - License Analytics Types
   ========================================= */

export interface LicenseActivitySummary {
  assignedLicenses: number;
  activeLicenses: number;
  inactiveLicenses: number;
}

/* Monthly License Cost Data */

export interface LicenseCostItem {
  period: string;
  monthlyCost: number;
  potentialSavings: number | null;
}

/* Combined License Analytics Data */

export interface LicenseAnalyticsData {
  utilization: LicenseActivitySummary | null;

  costOptimization: LicenseCostItem[];

  currency: string;

  isIllustrative: boolean;

  lastUpdated: string | null;
}
