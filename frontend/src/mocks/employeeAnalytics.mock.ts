
import type {
  EmployeeAnalyticsData,
} from "../types/employeeAnalytics.types";

/* =========================================
   AI Usage Pulse - Employee Analytics Mock

   Temporary illustrative data.
   Replace with actual FastAPI responses.
   ========================================= */

export const employeeAnalyticsMockData:
  EmployeeAnalyticsData = {

  isIllustrative: true,

  lastUpdated: null,

  /* =================================
     Copilot Application Usage
     ================================= */

  applicationUsage: [
    {
      applicationId: "teams",
      applicationName: "Teams",
      activeUsers: 185,
    },
    {
      applicationId: "word",
      applicationName: "Word",
      activeUsers: 152,
    },
    {
      applicationId: "outlook",
      applicationName: "Outlook",
      activeUsers: 138,
    },
    {
      applicationId: "excel",
      applicationName: "Excel",
      activeUsers: 112,
    },
    {
      applicationId: "powerpoint",
      applicationName: "PowerPoint",
      activeUsers: 86,
    },
    {
      applicationId: "copilot-chat",
      applicationName: "Copilot Chat",
      activeUsers: 190,
    },
  ],

  /* =================================
     Employee Engagement Distribution
     ================================= */

  engagementDistribution: [
    {
      level: "high",
      employeeCount: 110,
    },
    {
      level: "moderate",
      employeeCount: 70,
    },
    {
      level: "low",
      employeeCount: 45,
    },
    {
      level: "inactive",
      employeeCount: 75,
    },
  ],
};
