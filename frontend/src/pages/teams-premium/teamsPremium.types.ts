
/* =========================================
   AI Usage Pulse - Teams Premium Data Models
   ========================================= */

export interface PremiumFeatureItem {
  id: string;
  featureName: string;
  meetings: number;
}

export interface UserMeetingItem {
  id: string;
  userName: string;
  meetings: number;
}

export interface TeamsPremiumData {
  procuredSeats: number;
  assignedSeats: number;
  reportingPeriod: string;
  isIllustrative: boolean;

  premiumFeatures: PremiumFeatureItem[];

  meetingsPerUser: UserMeetingItem[];
}
