
import type {
  DepartmentAnalyticsData,
} from "../types/department.types";

/* =========================================
   Temporary Department Analytics Data

   Illustrative values based on the design
   reference. Replace with FastAPI data.
   ========================================= */

export const departmentMockData: DepartmentAnalyticsData = {
  isIllustrative: true,

  adoption: [
    {
      id: "engineering",
      department: "Engineering",
      adoptionRate: 90,
    },
    {
      id: "analytics",
      department: "Analytics",
      adoptionRate: 85,
    },
    {
      id: "sales",
      department: "Sales",
      adoptionRate: 72,
    },
    {
      id: "finance",
      department: "Finance",
      adoptionRate: 58,
    },
    {
      id: "hr",
      department: "HR",
      adoptionRate: 45,
    },
    {
      id: "operations",
      department: "Operations",
      adoptionRate: 40,
    },
  ],

  licenses: [
    {
      id: "engineering",
      department: "Engineering",
      assigned: 100,
      active: 90,
    },
    {
      id: "analytics",
      department: "Analytics",
      assigned: 80,
      active: 68,
    },
    {
      id: "sales",
      department: "Sales",
      assigned: 50,
      active: 36,
    },
    {
      id: "finance",
      department: "Finance",
      assigned: 30,
      active: 17,
    },
    {
      id: "hr",
      department: "HR",
      assigned: 20,
      active: 6,
    },
    {
      id: "operations",
      department: "Operations",
      assigned: 20,
      active: 8,
    },
  ],
};
