/* ============================================================
   AI Usage Pulse
   Enterprise AI Platform Navigation

   Centralized configuration for connected AI platforms,
   analytics sections and future integrations.

   Connected Platforms
   - Microsoft 365 Copilot
   - Microsoft Teams Premium

   Upcoming Platforms
   - ChatGPT Business
   - Claude
   - Google Gemini
   - v0
   - GitHub Copilot
   ============================================================ */

import {
  LayoutDashboard,
  Activity,
  UsersRound,
  PanelsTopLeft,
  ShieldCheck,
  Armchair,
  Wallet,
  Sparkles,
  Video,
  MessageSquare,
  WandSparkles,
  CodeXml,
  Bot,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  APP_ROUTES,
} from "./navigation";


/* ============================================================
   SECTION 01 - AI Platform Identifiers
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
   SECTION 02 - Platform Analytics Sections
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
   SECTION 03 - Platform Integration Types
   ============================================================ */

export type PlatformIntegrationStatus =
  | "connected"
  | "under-development";

export type PlatformPageStatus =
  | "available"
  | "under-development";

export type PlatformDataProduct =
  | "paid_copilot"
  | "teams_premium";

export type AIDataProduct =
  PlatformDataProduct;

export type DataProduct =
  PlatformDataProduct;

export type ExistingAnalyticsRoute =
  (typeof APP_ROUTES)[keyof typeof APP_ROUTES];


/* ============================================================
   SECTION 04 - Platform Navigation Item
   ============================================================ */

export interface PlatformNavigationItem {

  readonly id: string;

  readonly platformId: AIPlatformId;

  readonly sectionId: PlatformSectionId;

  readonly label: string;

  readonly path: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconColor: string;

  readonly iconBackground: string;

  readonly status: PlatformPageStatus;

  readonly dataProduct?: PlatformDataProduct;

  readonly existingRoute?: ExistingAnalyticsRoute;

}


/* ============================================================
   SECTION 05 - AI Platform Navigation
   ============================================================ */

export interface AIPlatformNavigation {

  readonly id: AIPlatformId;

  readonly label: string;

  readonly fullName: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconColor: string;

  readonly iconBackground: string;

  readonly integrationStatus:
    PlatformIntegrationStatus;

  readonly children:
    readonly PlatformNavigationItem[];

}


/* ============================================================
   SECTION 06 - Analytics Section Definitions
   ============================================================ */

export interface PlatformSectionDefinition {

  readonly label: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconColor: string;

  readonly iconBackground: string;

}


export const SECTION_DEFINITIONS:
  Record<
    PlatformSectionId,
    PlatformSectionDefinition
  > = {

    overview: {

      label: "Overview",

      description:
        "Review platform usage, adoption and operational insights.",

      icon: LayoutDashboard,

      iconColor: "#FFFFFF",

      iconBackground: "#2563EB",

    },


    "adoption-engagement": {

      label: "Adoption & Engagement",

      description:
        "Monitor active users, adoption trends and engagement.",

      icon: Activity,

      iconColor: "#FFFFFF",

      iconBackground: "#9333EA",

    },


    "users-departments": {

      label: "Users & Departments",

      description:
        "Explore approved user and department analytics.",

      icon: UsersRound,

      iconColor: "#FFFFFF",

      iconBackground: "#0284C7",

    },


    "application-surface-usage": {

      label: "App & Surface Usage",

      description:
        "Explore application usage and supported AI surfaces.",

      icon: PanelsTopLeft,

      iconColor: "#FFFFFF",

      iconBackground: "#0891B2",

    },


    "license-utilization": {

      label: "License Utilization",

      description:
        "Monitor available licenses, assignments and utilization.",

      icon: ShieldCheck,

      iconColor: "#FFFFFF",

      iconBackground: "#059669",

    },


    "seat-optimization": {

      label: "Seat Optimization",

      description:
        "Review seat availability and license optimization opportunities.",

      icon: Armchair,

      iconColor: "#FFFFFF",

      iconBackground: "#9333EA",

    },


    "cost-centers": {

      label: "Cost Centers",

      description:
        "Review departmental license allocation, inventory and authorized employee insights.",

      icon: Wallet,

      iconColor: "#FFFFFF",

      iconBackground: "#2563EB",

    },

  };


/* ============================================================
   SECTION 07 - Standard Platform Sections

   Shared navigation structure for future AI platforms.
   ============================================================ */

export const STANDARD_PLATFORM_SECTIONS:
  readonly PlatformSectionId[] = [

    "adoption-engagement",

    "users-departments",

    "license-utilization",

    "seat-optimization",

    "cost-centers",

  ];


/* ============================================================
   SECTION 08 - Platform Path Builder
   ============================================================ */

export function buildPlatformPath(
  platformId: AIPlatformId,

  sectionId: PlatformSectionId,

): string {

  return `/analytics/${platformId}/${sectionId}`;

}


/* ============================================================
   SECTION 09 - Available Analytics Page

   Connects a platform navigation item to an existing
   implemented dashboard route.
   ============================================================ */

function availablePage(

  platformId: AIPlatformId,

  sectionId: PlatformSectionId,

  dataProduct: PlatformDataProduct,

  existingRoute: ExistingAnalyticsRoute,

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
   SECTION 10 - Under Development Analytics Page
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

   Connected Analytics Platform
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

    /* --------------------------------------------------------
       Overview
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "overview",

      "paid_copilot",

      APP_ROUTES.COPILOT_PAID,

      "Review Microsoft 365 Copilot usage, activity and adoption metrics.",

    ),


    /* --------------------------------------------------------
       Adoption and Engagement
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "adoption-engagement",

      "paid_copilot",

      APP_ROUTES.ADOPTION_ENGAGEMENT,

      "Monitor Copilot adoption, active users and engagement.",

    ),


    /* --------------------------------------------------------
       Users and Departments
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "users-departments",

      "paid_copilot",

      APP_ROUTES.USERS_DEPARTMENTS,

      "Review approved Copilot adoption and department analytics.",

    ),


    /* --------------------------------------------------------
       Application and Surface Usage
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "application-surface-usage",

      "paid_copilot",

      APP_ROUTES.APP_SURFACE_USAGE,

      "Explore Copilot activity across Microsoft 365 applications.",

    ),


    /* --------------------------------------------------------
       License Utilization
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "license-utilization",

      "paid_copilot",

      APP_ROUTES.LICENSE_UTILIZATION,

      "Review Microsoft 365 Copilot license assignments and capacity.",

    ),


    /* --------------------------------------------------------
       Seat Optimization
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "seat-optimization",

      "paid_copilot",

      APP_ROUTES.SEAT_OPTIMIZATION,

      "Review Copilot seat availability and historical inventory.",

    ),


    /* --------------------------------------------------------
       Cost Centers - Enabled
       -------------------------------------------------------- */

    availablePage(

      "m365-copilot",

      "cost-centers",

      "paid_copilot",

      APP_ROUTES.COST_CENTRES,

      "Review Microsoft 365 Copilot license allocation, department insights and authorized employee usage.",

    ),

  ],

};


/* ============================================================
   SECTION 13 - Microsoft Teams Premium

   Connected Analytics Platform
   ============================================================ */

const MICROSOFT_TEAMS_PREMIUM:
  AIPlatformNavigation = {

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

      /* ------------------------------------------------------
         Overview
         ------------------------------------------------------ */

      availablePage(

        "teams-premium",

        "overview",

        "teams_premium",

        APP_ROUTES.TEAMS_PREMIUM,

        "Review Teams Premium enabled seats, assignments and capacity.",

      ),


      /* ------------------------------------------------------
         Adoption and Engagement
         ------------------------------------------------------ */

      developmentPage(

        "teams-premium",

        "adoption-engagement",

        "Teams Premium-specific activity and adoption analytics are under development.",

      ),


      /* ------------------------------------------------------
         Users and Departments
         ------------------------------------------------------ */

      availablePage(

        "teams-premium",

        "users-departments",

        "teams_premium",

        APP_ROUTES.USERS_DEPARTMENTS,

        "Review approved Teams Premium license assignments by department.",

      ),


      /* ------------------------------------------------------
         License Utilization
         ------------------------------------------------------ */

      availablePage(

        "teams-premium",

        "license-utilization",

        "teams_premium",

        APP_ROUTES.LICENSE_UTILIZATION,

        "Review Teams Premium license utilization and available seats.",

      ),


      /* ------------------------------------------------------
         Seat Optimization
         ------------------------------------------------------ */

      availablePage(

        "teams-premium",

        "seat-optimization",

        "teams_premium",

        APP_ROUTES.SEAT_OPTIMIZATION,

        "Review historical Teams Premium capacity and overallocation.",

      ),


      /* ------------------------------------------------------
         Cost Centers - Enabled
         ------------------------------------------------------ */

      availablePage(

        "teams-premium",

        "cost-centers",

        "teams_premium",

        APP_ROUTES.COST_CENTRES,

        "Review Teams Premium license allocation, department capacity and subscription assignments.",

      ),

    ],

  };


/* ============================================================
   SECTION 14 - ChatGPT Business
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
   SECTION 16 - Google Gemini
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
   Connected Analytics Platform
   ============================================================ */

const GITHUB_COPILOT: AIPlatformNavigation = {

  id: "github-copilot",

  label: "GitHub Copilot",

  fullName: "GitHub Copilot",

  description:
    "GitHub Copilot adoption, developer engagement, productivity, license utilization and cost analytics.",

  icon: Bot,

  iconColor: "#FFFFFF",

  iconBackground: "#475569",

  integrationStatus: "connected",

  children: [

    /* --------------------------------------------------------
       01 - Overview
       Live dashboard routing handled by Sidebar.tsx
       -------------------------------------------------------- */

    developmentPage(
      "github-copilot",
      "overview",
      "Review GitHub Copilot enterprise adoption, active developers, assigned licenses and coding productivity.",
    ),

    /* --------------------------------------------------------
       02 - Adoption and Engagement
       -------------------------------------------------------- */

    developmentPage(
      "github-copilot",
      "adoption-engagement",
      "Monitor daily and monthly active developers, engagement trends, feature adoption and coding activity.",
    ),

    /* --------------------------------------------------------
       03 - Users and Departments
       -------------------------------------------------------- */

    {
      ...developmentPage(
      "github-copilot",
      "users-departments",
      "Explore developer-level Copilot usage, employee activity and department-level adoption.",
    ),
      label: "Users & Activity",
    },

    /* --------------------------------------------------------
       04 - App and Surface Usage
       -------------------------------------------------------- */

    {
      ...developmentPage(
      "github-copilot",
      "application-surface-usage",
      "Analyze IDE usage, programming languages, AI models, Copilot Chat, Agent Mode and CLI adoption.",
    ),
      label: "App & Surface Usage",
    },

    /* --------------------------------------------------------
       05 - License Utilization
       -------------------------------------------------------- */

    {
      ...developmentPage(
        "github-copilot",
        "license-utilization",
        "Review assigned GitHub Copilot licenses, developer engagement, inactivity and upcoming cancellations.",
      ),
      label: "License Utilization",
    },

    /* --------------------------------------------------------
       06 - Seat Optimization
       -------------------------------------------------------- */

    developmentPage(
      "github-copilot",
      "seat-optimization",
      "Identify inactive licenses, underutilized seats and potential license optimization opportunities.",
    ),

    /* --------------------------------------------------------
       07 - Cost Centers
       -------------------------------------------------------- */

    developmentPage(
      "github-copilot",
      "cost-centers",
      "Analyze GitHub Copilot billing, AI credit consumption, token usage and available cost allocation.",
    ),

  ],

};

/* ============================================================
   SECTION 19 - Centralized Platform Registry

   The order determines the sidebar display order.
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
    resolvePlatformPage(pathname);

  if (!page) {

    return undefined;

  }

  return getAIPlatform(page.platformId);

}


/* ============================================================
   SECTION 28 - Existing Route Compatibility

   Shared analytics routes use product identifiers when
   available to resolve the selected platform.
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

  if (matches.length === 0) {

    return undefined;

  }

  if (matches.length === 1) {

    return matches[0];

  }

  const queryIndex =
    pathname.indexOf("?");

  if (queryIndex === -1) {

    return undefined;

  }

  const queryString =
    pathname
      .slice(queryIndex + 1)
      .split("#")[0] ?? "";

  const params =
    new URLSearchParams(queryString);

  const product =
    params.get("product");

  if (!product) {

    return undefined;

  }

  return matches.find(
    (item) => item.dataProduct === product,
  );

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

        (

          !page.dataProduct ||

          !page.existingRoute

        )

      ) {

        throw new Error(
          `Missing existing analytics mapping: ${page.id}`,
        );

      }


      if (

        page.status === "under-development" &&

        (

          page.dataProduct ||

          page.existingRoute

        )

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
   - M365 Copilot is connected.
   - Teams Premium is connected.
   - Cost Centers navigation is enabled for both.
   - v0 replaces Cursor AI.
   - Existing Microsoft analytics mappings are retained.
   - Future platforms retain under-development sections.
   - Shared routes support product-aware URL resolution.
   - Navigation configuration does not grant permissions.
   - Backend authorization remains authoritative.
   - No fabricated analytics are introduced.
   - No additional API requests are introduced.
   - Existing data privacy controls remain applicable.

   ============================================================ */

