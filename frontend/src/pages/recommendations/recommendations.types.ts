/* =========================================
   AI Usage Pulse - Recommendation Data Models
   ========================================= */

export type RecommendationPriority =
  | "high"
  | "medium"
  | "low";

export type RecommendationCategory =
  | "License Optimization"
  | "Seat Optimization"
  | "AI Adoption"
  | "Training & Enablement"
  | "User Engagement"
  | "Cost Optimization";

/* Individual Recommendation */

export interface Recommendation {
  id: string;

  rank: number;

  title: string;

  description: string;

  category: RecommendationCategory;

  priority: RecommendationPriority;
}

/* Complete Recommendations Page Data */

export interface RecommendationsData {
  reportingPeriod: string;

  isIllustrative: boolean;

  recommendations: Recommendation[];
}