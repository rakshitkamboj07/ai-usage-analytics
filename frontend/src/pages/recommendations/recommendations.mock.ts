import type {
  RecommendationsData,
} from "./recommendations.types";

/* =========================================
   AI Usage Pulse - Recommendations Mock Data

   Historical reference data for development.
   Replace with FastAPI response in production.
   ========================================= */

export const mockRecommendationsData: RecommendationsData = {

  reportingPeriod: "Q4 2025",

  isIllustrative: true,

  recommendations: [

    /* Recommendation 01 */

    {
      id: "reclaim-service-seats",

      rank: 1,

      title: "Reclaim the two Copilot for Service seats",

      description:
        "Neither seat recorded any activity in Q4 2025. Release them at renewal or reassign to a Service team with a defined use case.",

      category: "License Optimization",

      priority: "high",
    },

    /* Recommendation 02 */

    {
      id: "review-low-use-paid-seats",

      rank: 2,

      title: "Review 5 low-use paid Copilot seats",

      description:
        "Five paid Copilot users each logged fewer than 15 active days. Offer targeted coaching first, then reassign to heavy Copilot Chat users who would benefit from in-app Copilot.",

      category: "Seat Optimization",

      priority: "high",
    },

    /* Recommendation 03 */

    {
      id: "power-user-waitlist",

      rank: 3,

      title:
        "Use the free power users as a paid-seat waitlist",

      description:
        "149 Copilot Chat users were active 30+ days in the quarter and generated 63% of free prompts. They are the strongest candidates for paid seats.",

      category: "AI Adoption",

      priority: "medium",
    },

    /* Recommendation 04 */

    {
      id: "increase-office-app-adoption",

      rank: 4,

      title: "Lift Office-app use of Copilot Chat",

      description:
        "Only 42 users used Copilot in Word, 52 in Excel and 45 in PowerPoint. Short how-to sessions on these apps would widen value beyond chat.",

      category: "Training & Enablement",

      priority: "medium",
    },

    /* Recommendation 05 */

    {
      id: "convert-trial-inactive-users",

      rank: 5,

      title: "Convert 338 trial and inactive users",

      description:
        "142 users opened Copilot Chat but never prompted, and 196 tried it on only 1–2 days. A use-case newsletter or team champions can move them into regular use.",

      category: "User Engagement",

      priority: "medium",
    },

    /* Recommendation 06 */

    {
      id: "right-size-teams-premium",

      rank: 6,

      title: "Right-size Teams Premium",

      description:
        "11 seats are unassigned and 4 assigned users held no meetings. With Intelligent Recap driving nearly all use, check whether Copilot licences already cover these users' recap needs before renewing all 66.",

      category: "Cost Optimization",

      priority: "high",
    },

  ],

};