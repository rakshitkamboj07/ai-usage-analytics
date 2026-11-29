
import type {
  LicenseAnalyticsData,
} from "../types/licenseAnalytics.types";

/* =========================================
   AI Usage Pulse - License Analytics Mock

   Illustrative design data only.
   Replace with verified FastAPI responses.
   ========================================= */

export const licenseAnalyticsMockData:
  LicenseAnalyticsData = {

  isIllustrative: true,

  currency: "USD",

  lastUpdated: null,

  /* License Activity Summary */

  utilization: {
    assignedLicenses: 300,
    activeLicenses: 225,
    inactiveLicenses: 75,
  },

  /* Monthly License Cost Optimization */

  costOptimization: [
    {
      period: "2025-08",
      monthlyCost: 7200,
      potentialSavings: 2800,
    },
    {
      period: "2025-09",
      monthlyCost: 7800,
      potentialSavings: 2700,
    },
    {
      period: "2025-10",
      monthlyCost: 8400,
      potentialSavings: 2450,
    },
    {
      period: "2025-11",
      monthlyCost: 9000,
      potentialSavings: 2250,
    },
  ],
};
