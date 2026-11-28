
/* =========================================
   AI Usage Pulse - Department Data Models
   ========================================= */

export interface DepartmentAdoptionItem {
  id: string;
  department: string;
  adoptionRate: number;
}

export interface DepartmentLicenseItem {
  id: string;
  department: string;
  assigned: number;
  active: number;
}

export interface DepartmentAnalyticsData {
  adoption: DepartmentAdoptionItem[];
  licenses: DepartmentLicenseItem[];
  isIllustrative: boolean;
}
