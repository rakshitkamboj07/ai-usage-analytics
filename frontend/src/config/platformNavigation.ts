import {
  Activity,
  Bot,
  Boxes,
  CodeXml,
  Coins,
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  MonitorCog,
  Sparkles,
  Users,
  Video,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

import { APP_ROUTES } from "./navigation";

/* ============================================================
   SECTION 01 - Supported AI Platforms
   ============================================================ */

export type AIPlatformId =
  | "m365-copilot"
  | "teams-premium"
  | "chatgpt"
  | "claude"
  | "gemini"
  | "v0"
  | "github-copilot";

/* ============================================================
   SECTION 02 - Supported Analytics Sections
   ============================================================ */

export type PlatformSectionId =
  | "overview"
  | "adoption-engagement"
  | "users-departments"
  | "application-surface-usage"
  | "license-utilization"
  | "seat-optimization"
  | "cost-centers";

/* ============================================================
   SECTION 03 - Integration Status
   ============================================================ */

export type PlatformIntegrationStatus =
  | "connected"
  | "under-development";

export type PlatformPageStatus =
  | "available"
  | "under-development";

/* ============================================================
   SECTION 04 - Existing Data Products
   ============================================================ */

export type PlatformDataProduct =
  | "paid_copilot"
  | "teams_premium";

/* ============================================================
   SECTION 05 - Navigation Interfaces
   ============================================================ */

export interface PlatformNavigationItem {
  id: string;

  sectionId: PlatformSectionId;

  platformId: AIPlatformId;

  label: string;

  path: string;

  description: string;

  icon: LucideIcon;

  iconColor: string;

  iconBackground: string;

  status: PlatformPageStatus;

  dataProduct?: PlatformDataProduct;

  existingRoute?: string;
}

export interface AIPlatformNavigation {
  id: AIPlatformId;

  label: string;

  fullName: string;

  description: string;

  icon: LucideIcon;

  iconColor: string;

  iconBackground: string;

  integrationStatus: PlatformIntegrationStatus;

  children: readonly PlatformNavigationItem[];
}

/* ============================================================
   SECTION 06 - Shared Analytics Section Definitions
   ============================================================ */

interface PlatformSectionDefinition {
  label: string;

  description: string;

  icon: LucideIcon;

  iconColor: string;

  iconBackground: string;
}

const SECTION_DEFINITIONS: Record<
  PlatformSectionId,
  PlatformSectionDefinition
> = {
  overview: {
    label: "Overview",

    description:
      "Review available product metrics, usage and license information.",

    icon: LayoutDashboard,

    iconColor: "#FFFFFF",

    iconBackground: "#2563EB",
  },

  "adoption-engagement": {
    label: "Adoption & Engagement",

    description:
      "Monitor adoption, active users and engagement across your organization.",

    icon: Activity,

    iconColor: "#FFFFFF",

    iconBackground: "#9333EA",
  },

  "users-departments": {
    label: "Users & Departments",

    description:
      "Explore approved user and department-level analytics.",

    icon: Users,

    iconColor: "#FFFFFF",

    iconBackground: "#0284C7",
  },

  "application-surface-usage": {
    label: "Application Surface Usage",

    description:
      "Review AI activity across supported applications and surfaces.",

    icon: LayoutGrid,

    iconColor: "#FFFFFF",

    iconBackground: "#7C3AED",
  },

  "license-utilization": {
    label: "Seat & License Utilization",

    description:
      "Monitor license allocation, assigned seats and available capacity.",

    icon: Boxes,

    iconColor: "#FFFFFF",

    iconBackground: "#059669",
  },

  "seat-optimization": {
    label: "Seat Optimization",

    description:
      "Review license availability, capacity changes and optimization opportunities.",

    icon: MonitorCog,

    iconColor: "#FFFFFF",

    iconBackground: "#0D9488",
  },

  "cost-centers": {
    label: "Cost Centers",

    description:
      "Review product expenditure and department-level cost allocation.",

    icon: Coins,

    iconColor: "#FFFFFF",

    iconBackground: "#2563EB",
  },
};

/* ============================================================
   SECTION 07 - Standard Platform Analytics Sections
   ============================================================ */

export const STANDARD_PLATFORM_SECTIONS:
  readonly PlatformSectionId[] = [
    "adoption-engagement",
    "users-departments",
    "license-utilization",
    "cost-centers",
  ];

/* ============================================================
   SECTION 08 - Platform Route Builder
   ============================================================ */

export function buildPlatformPath(
  platformId: AIPlatformId,
  sectionId: PlatformSectionId,
): string {
  return `/analytics/${platformId}/${sectionId}`;
}

/* ============================================================
   SECTION 09 - Available Analytics Page Builder
   ============================================================ */

function availablePage(
  platformId: AIPlatformId,
  sectionId: PlatformSectionId,
  dataProduct: PlatformDataProduct,
  existingRoute: string,
  description?: string,
): PlatformNavigationItem {
  const definition =
    SECTION_DEFINITIONS[sectionId];

  return {
    id: `${platformId}-${sectionId}`,

    platformId,

    sectionId,

    label: definition.label,

    path: buildPlatformPath(
      platformId,
      sectionId,
    ),

    description:
      description ?? definition.description,

    icon: definition.icon,

    iconColor: definition.iconColor,

    iconBackground:
      definition.iconBackground,

    status: "available",

    dataProduct,

    existingRoute,
  };
}

/* ============================================================
   SECTION 10 - Under Development Page Builder
   ============================================================ */

function developmentPage(
  platformId: AIPlatformId,
  sectionId: PlatformSectionId,
  description?: string,
): PlatformNavigationItem {
  const definition =
    SECTION_DEFINITIONS[sectionId];

  return {
    id: `${platformId}-${sectionId}`,

    platformId,

    sectionId,

    label: definition.label,

    path: buildPlatformPath(
      platformId,
      sectionId,
    ),

    description:
      description ?? definition.description,

    icon: definition.icon,

    iconColor: definition.iconColor,

    iconBackground:
      definition.iconBackground,

    status: "under-development",
  };
}

/* ============================================================
   SECTION 11 - Standard Under Development Platform
   ============================================================ */

interface DevelopmentPlatformOptions {
  id: AIPlatformId;

  label: string;

  fullName: string;

  description: string;

  icon: LucideIcon;

  iconBackground: string;
}

function developmentPlatform({
  id,
  label,
  fullName,
  description,
  icon,
  iconBackground,
}: DevelopmentPlatformOptions): AIPlatformNavigation {
  return {
    id,

    label,

    fullName,

    description,

    icon,

    iconColor: "#FFFFFF",

    iconBackground,

    integrationStatus: "under-development",

    children:
      STANDARD_PLATFORM_SECTIONS.map(
        (sectionId) =>
          developmentPage(
            id,
            sectionId,
          ),
      ),
  };
}

/* ============================================================
   SECTION 12 - Microsoft 365 Copilot
   ============================================================ */

const MICROSOFT_COPILOT: AIPlatformNavigation = {
  id: "m365-copilot",

  label: "M365 Copilot",

  fullName: "Microsoft 365 Copilot",

  description:
    "Microsoft 365 Copilot adoption, engagement and license analytics.",

  icon: Sparkles,

  iconColor: "#FFFFFF",

  iconBackground: "#2563EB",

  integrationStatus: "connected",

  children: [
    availablePage(
      "m365-copilot",
      "overview",
      "paid_copilot",
      APP_ROUTES.COPILOT_PAID,
      "Review Microsoft 365 Copilot usage, activity and adoption metrics.",
    ),

    availablePage(
      "m365-copilot",
      "adoption-engagement",
      "paid_copilot",
      APP_ROUTES.ADOPTION_ENGAGEMENT,
      "Monitor Copilot adoption, active users and engagement.",
    ),

    availablePage(
      "m365-copilot",
      "users-departments",
      "paid_copilot",
      APP_ROUTES.USERS_DEPARTMENTS,
      "Review approved Copilot adoption and department analytics.",
    ),

    availablePage(
      "m365-copilot",
      "application-surface-usage",
      "paid_copilot",
      APP_ROUTES.APP_SURFACE_USAGE,
      "Explore Copilot activity across Microsoft 365 applications.",
    ),

    availablePage(
      "m365-copilot",
      "license-utilization",
      "paid_copilot",
      APP_ROUTES.LICENSE_UTILIZATION,
      "Review Microsoft 365 Copilot license assignments and capacity.",
    ),

    availablePage(
      "m365-copilot",
      "seat-optimization",
      "paid_copilot",
      APP_ROUTES.SEAT_OPTIMIZATION,
      "Review Copilot seat availability and historical inventory.",
    ),

    developmentPage(
      "m365-copilot",
      "cost-centers",
      "Review Microsoft 365 Copilot expenditure and cost allocation.",
    ),
  ],
};

/* ============================================================
   SECTION 13 - Microsoft Teams Premium
   ============================================================ */

const MICROSOFT_TEAMS_PREMIUM: AIPlatformNavigation = {
  id: "teams-premium",

  label: "Teams Premium",

  fullName: "Microsoft Teams Premium",

  description:
    "Microsoft Teams Premium license inventory and allocation analytics.",

  icon: Video,

  iconColor: "#FFFFFF",

  iconBackground: "#6366F1",

  integrationStatus: "connected",

  children: [
    availablePage(
      "teams-premium",
      "overview",
      "teams_premium",
      APP_ROUTES.TEAMS_PREMIUM,
      "Review Teams Premium enabled seats, assignments and capacity.",
    ),

    developmentPage(
      "teams-premium",
      "adoption-engagement",
      "Teams Premium-specific activity and adoption analytics are under development.",
    ),

    availablePage(
      "teams-premium",
      "users-departments",
      "teams_premium",
      APP_ROUTES.USERS_DEPARTMENTS,
      "Review approved Teams Premium license assignments by department.",
    ),

    availablePage(
      "teams-premium",
      "license-utilization",
      "teams_premium",
      APP_ROUTES.LICENSE_UTILIZATION,
      "Review Teams Premium license utilization and available seats.",
    ),

    availablePage(
      "teams-premium",
      "seat-optimization",
      "teams_premium",
      APP_ROUTES.SEAT_OPTIMIZATION,
      "Review historical Teams Premium capacity and overallocation.",
    ),

    developmentPage(
      "teams-premium",
      "cost-centers",
      "Review Teams Premium expenditure and department-level cost allocation.",
    ),
  ],
};

/* ============================================================
   SECTION 14 - ChatGPT
   ============================================================ */

const CHATGPT = developmentPlatform({
  id: "chatgpt",

  label: "ChatGPT",

  fullName: "ChatGPT Business",

  description:
    "Organizational ChatGPT adoption, engagement, licenses and costs.",

  icon: MessageSquare,

  iconBackground: "#059669",
});

/* ============================================================
   SECTION 15 - Claude
   ============================================================ */

const CLAUDE = developmentPlatform({
  id: "claude",

  label: "Claude",

  fullName: "Claude",

  description:
    "Organizational Claude adoption, engagement, licenses and costs.",

  icon: WandSparkles,

  iconBackground: "#EA580C",
});

/* ============================================================
   SECTION 16 - Gemini
   ============================================================ */

const GEMINI = developmentPlatform({
  id: "gemini",

  label: "Gemini",

  fullName: "Google Gemini",

  description:
    "Organizational Gemini adoption, engagement, licenses and costs.",

  icon: Sparkles,

  iconBackground: "#7C3AED",
});

/* ============================================================
   SECTION 17 - v0
   ============================================================ */

const V0 = developmentPlatform({
  id: "v0",

  label: "v0",

  fullName: "v0 by Vercel",

  description:
    "Organizational v0 adoption, engagement, licenses and costs.",

  icon: CodeXml,

  iconBackground: "#334155",
});

/* ============================================================
   SECTION 18 - GitHub Copilot
   ============================================================ */

const GITHUB_COPILOT = developmentPlatform({
  id: "github-copilot",

  label: "GitHub Copilot",

  fullName: "GitHub Copilot",

  description:
    "GitHub Copilot adoption, developer engagement, licenses and costs.",

  icon: Bot,

  iconBackground: "#475569",
});

/* ============================================================
   SECTION 19 - Centralized Platform Registry

   The order defined here determines the sidebar order.
   ============================================================ */

export const AI_PLATFORMS:
  readonly AIPlatformNavigation[] = [
    MICROSOFT_COPILOT,

    MICROSOFT_TEAMS_PREMIUM,

    CHATGPT,

    CLAUDE,

    GEMINI,

    V0,

    GITHUB_COPILOT,
  ];

/* ============================================================
   SECTION 20 - Flattened Platform Routes
   ============================================================ */

export const ALL_PLATFORM_PAGES:
  readonly PlatformNavigationItem[] =
    AI_PLATFORMS.flatMap(
      (platform) => platform.children,
    );

/* ============================================================
   SECTION 21 - Available Platform Routes
   ============================================================ */

export const AVAILABLE_PLATFORM_PAGES =
  ALL_PLATFORM_PAGES.filter(
    (item) => item.status === "available",
  );

/* ============================================================
   SECTION 22 - Under Development Routes
   ============================================================ */

export const DEVELOPMENT_PLATFORM_PAGES =
  ALL_PLATFORM_PAGES.filter(
    (item) =>
      item.status === "under-development",
  );

/* ============================================================
   SECTION 23 - Platform Lookup
   ============================================================ */

export function getAIPlatform(
  platformId: string,
): AIPlatformNavigation | undefined {
  return AI_PLATFORMS.find(
    (platform) => platform.id === platformId,
  );
}

/* ============================================================
   SECTION 24 - Platform Page Lookup
   ============================================================ */

export function getPlatformPage(
  platformId: string,
  sectionId: string,
): PlatformNavigationItem | undefined {
  return ALL_PLATFORM_PAGES.find(
    (item) =>
      item.platformId === platformId &&
      item.sectionId === sectionId,
  );
}

/* ============================================================
   SECTION 25 - Path Normalization
   ============================================================ */

function normalizePath(
  pathname: string,
): string {
  const path =
    pathname.split(/[?#]/)[0] ?? "";

  return (
    path
      .replace(/\/+$/, "")
      .toLowerCase() || "/"
  );
}

/* ============================================================
   SECTION 26 - Find Page From URL
   ============================================================ */

export function getPlatformPageByPath(
  pathname: string,
): PlatformNavigationItem | undefined {
  const normalized =
    normalizePath(pathname);

  return ALL_PLATFORM_PAGES.find(
    (item) =>
      normalizePath(item.path) === normalized,
  );
}

/* ============================================================
   SECTION 27 - Find Active Platform
   ============================================================ */

export function getActivePlatform(
  pathname: string,
): AIPlatformNavigation | undefined {
  const page =
    getPlatformPageByPath(pathname);

  if (!page) {
    return undefined;
  }

  return getAIPlatform(page.platformId);
}

/* ============================================================
   SECTION 28 - Existing Route Compatibility

   Existing shared analytics routes may belong to more
   than one platform. Resolve them only when unambiguous.
   ============================================================ */

export function getExistingPlatformPage(
  pathname: string,
): PlatformNavigationItem | undefined {
  const normalized =
    normalizePath(pathname);

  const matches =
    AVAILABLE_PLATFORM_PAGES.filter(
      (item) =>
        item.existingRoute !== undefined &&
        normalizePath(item.existingRoute) ===
          normalized,
    );

  if (matches.length !== 1) {
    return undefined;
  }

  return matches[0];
}

/* ============================================================
   SECTION 29 - Navigation Resolution
   ============================================================ */

export function resolvePlatformPage(
  pathname: string,
): PlatformNavigationItem | undefined {
  return (
    getPlatformPageByPath(pathname) ??
    getExistingPlatformPage(pathname)
  );
}

/* ============================================================
   SECTION 30 - Page Availability
   ============================================================ */

export function isPlatformPageAvailable(
  platformId: string,
  sectionId: string,
): boolean {
  return (
    getPlatformPage(
      platformId,
      sectionId,
    )?.status === "available"
  );
}

/* ============================================================
   SECTION 31 - Breadcrumb Information
   ============================================================ */

export interface PlatformBreadcrumb {
  group: string;

  platform: string;

  section: string;

  path: string;
}

export function getPlatformBreadcrumb(
  pathname: string,
): PlatformBreadcrumb | undefined {
  const page =
    resolvePlatformPage(pathname);

  if (!page) {
    return undefined;
  }

  const platform =
    getAIPlatform(page.platformId);

  if (!platform) {
    return undefined;
  }

  return {
    group: "Analytics",

    platform: platform.label,

    section: page.label,

    path: page.path,
  };
}

/* ============================================================
   SECTION 32 - Navigation Statistics
   ============================================================ */

export const PLATFORM_NAVIGATION_SUMMARY =
  Object.freeze({
    totalPlatforms:
      AI_PLATFORMS.length,

    connectedPlatforms:
      AI_PLATFORMS.filter(
        (platform) =>
          platform.integrationStatus ===
          "connected",
      ).length,

    developmentPlatforms:
      AI_PLATFORMS.filter(
        (platform) =>
          platform.integrationStatus ===
          "under-development",
      ).length,

    totalPages:
      ALL_PLATFORM_PAGES.length,

    availablePages:
      AVAILABLE_PLATFORM_PAGES.length,

    developmentPages:
      DEVELOPMENT_PLATFORM_PAGES.length,
  });

/* ============================================================
   SECTION 33 - Development Validation
   ============================================================ */

function validatePlatformNavigation(): void {
  const platformIds =
    new Set<string>();

  const pageIds =
    new Set<string>();

  const pagePaths =
    new Set<string>();

  for (const platform of AI_PLATFORMS) {
    if (platformIds.has(platform.id)) {
      throw new Error(
        `Duplicate AI platform ID: ${platform.id}`,
      );
    }

    platformIds.add(platform.id);

    if (platform.children.length === 0) {
      throw new Error(
        `Platform has no analytics sections: ${platform.id}`,
      );
    }

    for (const page of platform.children) {
      if (page.platformId !== platform.id) {
        throw new Error(
          `Platform mismatch for page: ${page.id}`,
        );
      }

      if (pageIds.has(page.id)) {
        throw new Error(
          `Duplicate platform page ID: ${page.id}`,
        );
      }

      if (pagePaths.has(page.path)) {
        throw new Error(
          `Duplicate platform route: ${page.path}`,
        );
      }

      if (
        page.status === "available" &&
        (!page.dataProduct ||
          !page.existingRoute)
      ) {
        throw new Error(
          `Missing existing analytics mapping: ${page.id}`,
        );
      }

      if (
        page.status === "under-development" &&
        (page.dataProduct ||
          page.existingRoute)
      ) {
        throw new Error(
          `Unexpected analytics mapping: ${page.id}`,
        );
      }

      if (
        platform.integrationStatus ===
          "under-development" &&
        page.status === "available"
      ) {
        throw new Error(
          `Unconnected platform has an available page: ${page.id}`,
        );
      }

      pageIds.add(page.id);

      pagePaths.add(page.path);
    }
  }
}

if (import.meta.env.DEV) {
  validatePlatformNavigation();
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Seven AI platforms are configured.
   - Each platform has independent analytics routes.
   - v0 replaces Cursor AI.
   - Existing Microsoft analytics mappings are retained.
   - Future integrations use under-development sections.
   - No fabricated analytics are introduced.
   - No new analytics API requests are made here.
   - Shared pages require product-specific filtering.
   - Navigation availability does not grant access.
   - Backend permissions remain authoritative.
   - Existing privacy controls remain applicable.
   ============================================================ */