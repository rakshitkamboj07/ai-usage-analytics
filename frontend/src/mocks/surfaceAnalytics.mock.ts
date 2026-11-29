
import type {
  SurfaceAnalyticsData,
} from "../types/surfaceAnalytics.types";

/* =========================================
   AI Usage Pulse - Surface Analytics Mock

   Illustrative development data only.
   Replace with actual FastAPI responses.
   ========================================= */

export const surfaceAnalyticsMockData:
  SurfaceAnalyticsData = {

  reportYear: 2025,

  isIllustrative: true,

  lastUpdated: null,

  reportingPeriod: {
    startDate: "2025-10-01",
    endDate: "2025-12-31",
    label: "Q4 2025 window",
  },

  /* =================================
     Top 15 Users by Prompts
     ================================= */

  topUsersByPrompts: [
    {
      userId: "EMP-001",
      displayName: "Employee 01",
      promptCount: 1800,
    },
    {
      userId: "EMP-002",
      displayName: "Employee 02",
      promptCount: 1400,
    },
    {
      userId: "EMP-003",
      displayName: "Employee 03",
      promptCount: 1100,
    },
    {
      userId: "EMP-004",
      displayName: "Employee 04",
      promptCount: 1090,
    },
    {
      userId: "EMP-005",
      displayName: "Employee 05",
      promptCount: 1040,
    },
    {
      userId: "EMP-006",
      displayName: "Employee 06",
      promptCount: 1000,
    },
    {
      userId: "EMP-007",
      displayName: "Employee 07",
      promptCount: 900,
    },
    {
      userId: "EMP-008",
      displayName: "Employee 08",
      promptCount: 835,
    },
    {
      userId: "EMP-009",
      displayName: "Employee 09",
      promptCount: 830,
    },
    {
      userId: "EMP-010",
      displayName: "Employee 10",
      promptCount: 810,
    },
    {
      userId: "EMP-011",
      displayName: "Employee 11",
      promptCount: 800,
    },
    {
      userId: "EMP-012",
      displayName: "Employee 12",
      promptCount: 740,
    },
    {
      userId: "EMP-013",
      displayName: "Employee 13",
      promptCount: 675,
    },
    {
      userId: "EMP-014",
      displayName: "Employee 14",
      promptCount: 670,
    },
    {
      userId: "EMP-015",
      displayName: "Employee 15",
      promptCount: 665,
    },
  ],

  /* =================================
     AI Surface Configuration
     ================================= */

  surfaces: [
    {
      surfaceId: "m365Copilot",
      surfaceName: "Microsoft 365 Copilot app",
      color: "#0E7490",
    },
    {
      surfaceId: "edge",
      surfaceName: "Edge",
      color: "#CA8A04",
    },
    {
      surfaceId: "copilotCloud",
      surfaceName: "Copilot.cloud.microsoft",
      color: "#B45335",
    },
    {
      surfaceId: "outlook",
      surfaceName: "Outlook",
      color: "#6479A5",
    },
    {
      surfaceId: "teams",
      surfaceName: "Teams",
      color: "#84A354",
    },
  ],

  /* =================================
     Monthly Surface Activity
     ================================= */

  monthlyActivity: [
    {
      period: "2025-01",
      activeUsersBySurface: {
        m365Copilot: 4,
        edge: 12,
        copilotCloud: 22,
        outlook: 3,
        teams: 1,
      },
    },
    {
      period: "2025-02",
      activeUsersBySurface: {
        m365Copilot: 6,
        edge: 2,
        copilotCloud: 27,
        outlook: 5,
        teams: 2,
      },
    },
    {
      period: "2025-03",
      activeUsersBySurface: {
        m365Copilot: 1,
        edge: 20,
        copilotCloud: 29,
        outlook: 3,
        teams: 2,
      },
    },
    {
      period: "2025-04",
      activeUsersBySurface: {
        m365Copilot: 5,
        edge: 16,
        copilotCloud: 27,
        outlook: 5,
        teams: 4,
      },
    },
    {
      period: "2025-05",
      activeUsersBySurface: {
        m365Copilot: 14,
        edge: 8,
        copilotCloud: 38,
        outlook: 7,
        teams: 3,
      },
    },
    {
      period: "2025-06",
      activeUsersBySurface: {
        m365Copilot: 12,
        edge: 4,
        copilotCloud: 21,
        outlook: 8,
        teams: 3,
      },
    },
    {
      period: "2025-07",
      activeUsersBySurface: {
        m365Copilot: 24,
        edge: 18,
        copilotCloud: 36,
        outlook: 15,
        teams: 12,
      },
    },
    {
      period: "2025-08",
      activeUsersBySurface: {
        m365Copilot: 43,
        edge: 36,
        copilotCloud: 78,
        outlook: 14,
        teams: 18,
      },
    },
    {
      period: "2025-09",
      activeUsersBySurface: {
        m365Copilot: 51,
        edge: 34,
        copilotCloud: 32,
        outlook: 25,
        teams: 21,
      },
    },
    {
      period: "2025-10",
      activeUsersBySurface: {
        m365Copilot: 39,
        edge: 28,
        copilotCloud: 25,
        outlook: 24,
        teams: 18,
      },
    },
    {
      period: "2025-11",
      activeUsersBySurface: {
        m365Copilot: 80,
        edge: 55,
        copilotCloud: 0,
        outlook: 52,
        teams: 12,
      },
    },
    {
      period: "2025-12",
      activeUsersBySurface: {
        m365Copilot: 470,
        edge: 170,
        copilotCloud: 0,
        outlook: 85,
        teams: 67,
      },
    },
  ],
};
