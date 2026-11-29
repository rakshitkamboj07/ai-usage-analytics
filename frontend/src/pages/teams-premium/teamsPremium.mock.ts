
import type {
  TeamsPremiumData,
} from "./teamsPremium.types";

/* =========================================
   AI Usage Pulse - Development Data

   Illustrative data only.
   Replace with authenticated FastAPI data
   during backend integration.
   ========================================= */

const meetingCounts = [
  82, 58, 55, 50, 49,
  48, 46, 44, 43, 35,
  33, 31, 31, 31, 30,
  29, 28, 24, 22, 21,
  19, 18, 16, 15, 15,
  14, 13, 13, 12, 12,
  11, 11, 10, 8, 8,
  7, 7, 6, 6, 5,
  5, 4, 4, 3, 2,
  2, 2, 2, 1, 1,
  1, 0, 0, 0, 0,
];

export const mockTeamsPremiumData: TeamsPremiumData = {

  procuredSeats: 66,

  assignedSeats: 55,

  reportingPeriod: "Q4 2025",

  isIllustrative: true,

  /* Premium Features Usage */

  premiumFeatures: [
    {
      id: "intelligent-recap",
      featureName: "Intelligent Recap",
      meetings: 1050,
    },
    {
      id: "meeting-template",
      featureName: "Meeting Template",
      meetings: 16,
    },
    {
      id: "managed-mode",
      featureName: "Managed Mode",
      meetings: 12,
    },
    {
      id: "meeting-theme",
      featureName: "Meeting Theme",
      meetings: 4,
    },
    {
      id: "sensitivity-label",
      featureName: "Sensitivity Label",
      meetings: 0,
    },
  ],

  /* Anonymized User Meeting Records */

  meetingsPerUser: meetingCounts.map(
    (meetings, index) => ({
      id: `teams-user-${index + 1}`,

      userName: `Employee ${String(
        index + 1
      ).padStart(2, "0")}`,

      meetings,
    })
  ),

};
