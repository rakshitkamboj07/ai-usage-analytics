/* =========================================
   AI Usage Pulse - Paid Copilot Data Models
   ========================================= */

export interface PaidAppAdoptionItem {
  id: string;
  appName: string;
  activeUsers: number;
}

export interface CostCentrePromptItem {
  id: string;
  costCentre: string;
  seatsHeld: number;
  totalPrompts: number;
}

export interface SeatUsageItem {
  id: string;
  userName: string;
  licenseName: string;
  costCentre: string;
  prompts: number;
  activeDays: number;
  appsUsed: number;
  lastActive: string | null;
}

export type SeatValueRating =
  | "High"
  | "Medium"
  | "Low";

export interface CopilotPaidData {
  licensedUsers: number;
  reportingPeriod: string;
  isIllustrative: boolean;

  appAdoption: PaidAppAdoptionItem[];

  costCentrePrompts: CostCentrePromptItem[];

  seatUsage: SeatUsageItem[];
}