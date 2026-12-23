
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Bot,
  ChartColumn,
  Users,
  Activity,
  UsersRound,
  PanelsTopLeft,
  ShieldCheck,
  Wallet,
  Armchair,
  Lightbulb,
  Database,
  FileDown,
  Settings,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

/* =========================================
   AI Usage Pulse
   Centralized Application Routes
   ========================================= */

export const APP_ROUTES = {
  DASHBOARD: "/dashboard",
  EXECUTIVE_SUMMARY: "/executive-summary",

  // Analytics Routes

  COPILOT_PAID: "/analytics/copilot-paid",
  COPILOT_STUDIO: "/analytics/copilot-studio",
  TEAMS_PREMIUM: "/analytics/teams-premium",
  ADOPTION_ENGAGEMENT: "/analytics/adoption-engagement",
  USERS_DEPARTMENTS: "/analytics/users-departments",
  APP_SURFACE_USAGE: "/analytics/app-surface-usage",

  // Governance Routes

  LICENSE_UTILIZATION: "/governance/license-utilization",
  COST_CENTRES: "/governance/cost-centres",
  SEAT_OPTIMIZATION: "/governance/seat-optimization",
  RECOMMENDATIONS: "/governance/recommendations",

  // Administration Routes

  DATA_SOURCES: "/admin/data-sources",
  REPORT_EXPORTS: "/admin/report-exports",
  SETTINGS: "/admin/settings",
} as const;

/* =========================================
   Navigation Item Interface
   ========================================= */

export interface NavigationItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  iconColor: string;
  iconBackground: string;
  description: string;
}

/* =========================================
   Navigation Section Interface
   ========================================= */

export interface NavigationSection {
  id: string;
  title: string;
  items: NavigationItem[];
}

/* =========================================
   Sidebar Navigation Configuration
   ========================================= */

export const navigationSections: NavigationSection[] = [

  // ======================================
  // OVERVIEW
  // ======================================

  {
    id: "overview",
    title: "OVERVIEW",

    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        path: APP_ROUTES.DASHBOARD,
        icon: LayoutDashboard,
        iconColor: "#FFFFFF",
        iconBackground: "#2563EB",
        description: "AI usage command center",
      },

      {
        id: "executive-summary",
        label: "Executive Summary",
        path: APP_ROUTES.EXECUTIVE_SUMMARY,
        icon: ChartNoAxesCombined,
        iconColor: "#FFFFFF",
        iconBackground: "#0284C7",
        description: "Executive-level AI adoption insights",
      },
    ],
  },

  // ======================================
  // ANALYTICS
  // ======================================

  {
    id: "analytics",
    title: "ANALYTICS",

    items: [
      {
        id: "copilot-paid",
        label: "M365 Copilot (Paid)",
        path: APP_ROUTES.COPILOT_PAID,
        icon: ChartColumn,
        iconColor: "#FFFFFF",
        iconBackground: "#0284C7",
        description: "Microsoft 365 Copilot usage analytics",
      },

      {
        id: "copilot-studio",
        label: "Copilot Studio",
        path: APP_ROUTES.COPILOT_STUDIO,
        icon: Bot,
        iconColor: "#FFFFFF",
        iconBackground: "#0D9488",
        description: "Studio licensing and department coverage",
      },

      {
        id: "teams-premium",
        label: "Teams Premium",
        path: APP_ROUTES.TEAMS_PREMIUM,
        icon: Users,
        iconColor: "#FFFFFF",
        iconBackground: "#7C3AED",
        description: "Teams Premium license and allocation analytics",
      },

      {
        id: "adoption-engagement",
        label: "Adoption & Engagement",
        path: APP_ROUTES.ADOPTION_ENGAGEMENT,
        icon: Activity,
        iconColor: "#FFFFFF",
        iconBackground: "#9333EA",
        description: "AI adoption and user engagement trends",
      },

      {
        id: "users-departments",
        label: "Users & Departments",
        path: APP_ROUTES.USERS_DEPARTMENTS,
        icon: UsersRound,
        iconColor: "#FFFFFF",
        iconBackground: "#0284C7",
        description: "User and department-level AI insights",
      },

      {
        id: "app-surface-usage",
        label: "App & Surface Usage",
        path: APP_ROUTES.APP_SURFACE_USAGE,
        icon: PanelsTopLeft,
        iconColor: "#FFFFFF",
        iconBackground: "#0891B2",
        description: "Application and AI platform usage",
      },
    ],
  },

  // ======================================
  // GOVERNANCE
  // ======================================

  {
    id: "governance",
    title: "GOVERNANCE",

    items: [
      {
        id: "license-utilization",
        label: "License Utilization",
        path: APP_ROUTES.LICENSE_UTILIZATION,
        icon: ShieldCheck,
        iconColor: "#FFFFFF",
        iconBackground: "#059669",
        description: "Monitor assigned and utilized licenses",
      },

      {
        id: "cost-centres",
        label: "Cost Centres",
        path: APP_ROUTES.COST_CENTRES,
        icon: Wallet,
        iconColor: "#FFFFFF",
        iconBackground: "#2563EB",
        description: "AI spending and cost allocation",
      },

      {
        id: "seat-optimization",
        label: "Seat Optimization",
        path: APP_ROUTES.SEAT_OPTIMIZATION,
        icon: Armchair,
        iconColor: "#FFFFFF",
        iconBackground: "#9333EA",
        description: "Identify license optimization opportunities",
      },

      {
        id: "recommendations",
        label: "Recommendations",
        path: APP_ROUTES.RECOMMENDATIONS,
        icon: Lightbulb,
        iconColor: "#FFFFFF",
        iconBackground: "#EA580C",
        description: "Actionable AI adoption recommendations",
      },
    ],
  },

  // ======================================
  // ADMINISTRATION
  // ======================================

  {
    id: "administration",
    title: "ADMINISTRATION",

    items: [
      {
        id: "data-sources",
        label: "Data Sources",
        path: APP_ROUTES.DATA_SOURCES,
        icon: Database,
        iconColor: "#FFFFFF",
        iconBackground: "#475569",
        description: "Manage connected AI data sources",
      },

      {
        id: "report-exports",
        label: "Report Exports",
        path: APP_ROUTES.REPORT_EXPORTS,
        icon: FileDown,
        iconColor: "#FFFFFF",
        iconBackground: "#64748B",
        description: "Generate and export analytics reports",
      },

      {
        id: "settings",
        label: "Settings",
        path: APP_ROUTES.SETTINGS,
        icon: Settings,
        iconColor: "#FFFFFF",
        iconBackground: "#475569",
        description: "Application settings and preferences",
      },
    ],
  },
];

/* =========================================
   Navigation Utility Functions
   ========================================= */

/* Get all navigation items */

export const allNavigationItems: NavigationItem[] =
  navigationSections.flatMap(
    (section) => section.items
  );

/* Normalize navigation paths */

const normalizePath = (path: string): string => {
  const cleanPath = path.split(/[?#]/)[0] ?? "";

  return cleanPath.replace(/\/+$/, "") || "/";
};

/* Find navigation item by route */

export const getNavigationItemByPath = (
  path: string
): NavigationItem | undefined => {
  const normalizedPath = normalizePath(path);

  return allNavigationItems.find(
    (item) =>
      normalizePath(item.path) === normalizedPath
  );
};

/* Find navigation item by ID */

export const getNavigationItemById = (
  id: string
): NavigationItem | undefined => {
  return allNavigationItems.find(
    (item) => item.id === id
  );
};

/* =========================================
   Default Dashboard Route
   ========================================= */

export const DEFAULT_ROUTE = APP_ROUTES.DASHBOARD;

/* =========================================
   Application Branding
   ========================================= */

export const APP_CONFIG = {
  name: "AI Usage Pulse",
  shortName: "AUP",
  company: "Infocepts",
  tagline: "Enterprise AI Adoption & Analytics",
  dashboardTitle: "AI Usage Command Center",
  defaultRoute: DEFAULT_ROUTE,
} as const;
