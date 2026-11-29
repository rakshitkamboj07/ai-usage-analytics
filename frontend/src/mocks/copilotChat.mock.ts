
import type {
  CopilotChatData,
} from "../types/copilotChat.types";

import {
  surfaceAnalyticsMockData,
} from "./surfaceAnalytics.mock";

/* =========================================
   AI Usage Pulse - Copilot Chat Mock Data

   Temporary development data.
   Replace with verified FastAPI responses.
   ========================================= */

export const copilotChatMockData: CopilotChatData = {
  reportYear: 2025,

  isIllustrative: true,

  lastUpdated: null,

  reportingPeriod: {
    startDate: "2025-01-01",
    endDate: "2025-12-31",
    label: "2025 Usage Report",
  },

  engagementPeriodLabel: "90-day window",

  annualPeriodLabel: "Active in 2025",

  recentPeriodLabel: "Still active in Q4",

  /* =================================
     Engagement Segments
     ================================= */

  engagementSegments: [
    {
      id: "power",
      segment: "Power",
      users: 149,
      prompts: 54500,
    },
    {
      id: "regular",
      segment: "Regular",
      users: 212,
      prompts: 24500,
    },
    {
      id: "occasional",
      segment: "Occasional",
      users: 207,
      prompts: 6500,
    },
    {
      id: "trial",
      segment: "Trial",
      users: 195,
      prompts: 1100,
    },
    {
      id: "inactive",
      segment: "Inactive",
      users: 141,
      prompts: 0,
    },
  ],

  /* =================================
     Where People Use Copilot
     ================================= */

  surfaceUsage: [
    {
      id: "m365-copilot",
      surfaceName: "Microsoft 365 Copilot app",
      annualActiveUsers: 755,
      recentActiveUsers: 595,
    },
    {
      id: "edge",
      surfaceName: "Edge",
      annualActiveUsers: 438,
      recentActiveUsers: 265,
    },
    {
      id: "copilot-cloud",
      surfaceName: "Copilot.cloud.microsoft",
      annualActiveUsers: 345,
      recentActiveUsers: 30,
    },
    {
      id: "outlook",
      surfaceName: "Outlook",
      annualActiveUsers: 225,
      recentActiveUsers: 160,
    },
    {
      id: "teams",
      surfaceName: "Teams",
      annualActiveUsers: 185,
      recentActiveUsers: 100,
    },
    {
      id: "excel",
      surfaceName: "Excel",
      annualActiveUsers: 50,
      recentActiveUsers: 48,
    },
    {
      id: "powerpoint",
      surfaceName: "PowerPoint",
      annualActiveUsers: 45,
      recentActiveUsers: 43,
    },
    {
      id: "word",
      surfaceName: "Word",
      annualActiveUsers: 42,
      recentActiveUsers: 40,
    },
    {
      id: "onenote",
      surfaceName: "OneNote",
      annualActiveUsers: 8,
      recentActiveUsers: 5,
    },
  ],

  /* =================================
     Reusable Surface Analytics

     Includes monthly surface activity
     and top 15 users by prompts.
     ================================= */

  surfaceAnalytics: surfaceAnalyticsMockData,
};
