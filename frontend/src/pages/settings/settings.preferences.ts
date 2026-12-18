import { z } from "zod";

import {
  APP_ROUTES as R,
  DEFAULT_ROUTE,
} from "../../config/navigation";


/* ============================================================
   INFOCEPTS AI USAGE PULSE
   Professional Settings - Preference Management

   - General dashboard preferences
   - Regional formatting
   - Appearance preferences
   - Report export preferences
   - Browser persistence
   - Cross-tab synchronization
   - Default restoration
   - Report compatibility rules
   ============================================================ */


/* ============================================================
   SECTION 01 - Storage Configuration
   ============================================================ */

const KEY =
  "infocepts.ai-usage-pulse.preferences.v1";

const STYLE_ID =
  "ai-usage-pulse-reduced-motion";


/* ============================================================
   SECTION 02 - Supported Landing Pages
   ============================================================ */

export type LandingPageOption = {

  value: string;

  label: string;

  description: string;
};


export const SETTINGS_LANDING_PAGES:
  LandingPageOption[] = [

    [
      R.DASHBOARD,
      "Dashboard",
      "View organization-wide usage.",
    ],

    [
      R.EXECUTIVE_SUMMARY,
      "Executive Summary",
      "Review key adoption metrics.",
    ],

    [
      R.COPILOT_PAID,
      "Microsoft 365 Copilot",
      "Explore Copilot activity.",
    ],

    [
      R.TEAMS_PREMIUM,
      "Teams Premium",
      "Review Teams license capacity.",
    ],

    [
      R.USERS_DEPARTMENTS,
      "Users & Departments",
      "Compare departments.",
    ],

    [
      R.APP_SURFACE_USAGE,
      "Application Surface Usage",
      "Explore activity by app.",
    ],

    [
      R.ADOPTION_ENGAGEMENT,
      "Adoption & Engagement",
      "Track engagement.",
    ],

    [
      R.LICENSE_UTILIZATION,
      "License Utilization",
      "Review license allocation.",
    ],

    [
      R.SEAT_OPTIMIZATION,
      "Seat Optimization",
      "Review historical capacity.",
    ],

    [
      R.DATA_SOURCES,
      "Data Sources",
      "Check dataset freshness.",
    ],

    [
      R.REPORT_EXPORTS,
      "Report Exports",
      "Create and download reports.",
    ],

  ].map(

    ([
      value = "",
      label = "",
      description = "",
    ]) => ({

      value,

      label,

      description,
    }),
  );


/* ============================================================
   SECTION 03 - Landing Page Validation
   ============================================================ */

export function getLandingPageDetails(
  value: string,
) {

  return SETTINGS_LANDING_PAGES.find(

    (page) => page.value === value,
  );
}


export function isValidLandingPage(
  value: unknown,
): value is string {

  return (

    typeof value === "string" &&

    value !== "/" &&

    !!getLandingPageDetails(value)
  );
}


const home =

  isValidLandingPage(DEFAULT_ROUTE)

    ? DEFAULT_ROUTE

    : R.DASHBOARD;


/* ============================================================
   SECTION 04 - Supported Report Templates
   ============================================================ */

export const templates = [

  "executive_summary",

  "copilot_adoption",

  "teams_premium",

  "users_departments",

  "seat_optimization",

  "complete_report",

] as const;


/* ============================================================
   SECTION 05 - Reporting Periods
   ============================================================ */

export const periods = [

  "D7",

  "D30",

  "D90",

] as const;


/* ============================================================
   SECTION 06 - Supported Report Formats
   ============================================================ */

export const formats = [

  "pdf",

  "xlsx",

  "csv",

] as const;


/* ============================================================
   SECTION 07 - Supported Time Zones
   ============================================================ */

export const zones = [

  "Asia/Kolkata",

  "UTC",

  "Europe/London",

  "America/New_York",

] as const;


/* ============================================================
   SECTION 08 - Preference Validation Schema

   Existing preference values are retained.

   Missing or invalid preference fields receive
   their respective default values.
   ============================================================ */

const schema = z.object({

  version: z.literal(1)
    .catch(1),


  /* ----------------------------------------------------------
     General Preferences
     ---------------------------------------------------------- */

  landingPage: z.string()
    .refine(isValidLandingPage)
    .catch(home),

  reduceMotion: z.boolean()
    .catch(false),

  dashboardPeriod: z.enum(periods)
    .catch("D90"),


  /* ----------------------------------------------------------
     Regional Preferences
     ---------------------------------------------------------- */

  dateFormat: z.enum([

    "short",

    "numeric",

    "iso",

    "long",

  ]).catch("short"),


  timeFormat: z.enum([

    "12h",

    "24h",

  ]).catch("12h"),


  timeZone: z.enum(zones)
    .catch("Asia/Kolkata"),


  numberLocale: z.enum([

    "en-IN",

    "en-US",

    "de-DE",

  ]).catch("en-IN"),


  /* ----------------------------------------------------------
     Appearance Preferences
     ---------------------------------------------------------- */

  theme: z.enum([

    "light",

    "dark",

    "system",

  ]).catch("light"),


  density: z.enum([

    "comfortable",

    "compact",

  ]).catch("comfortable"),


  sidebarCollapsed: z.boolean()
    .catch(false),


  /* ----------------------------------------------------------
     Report Preferences
     ---------------------------------------------------------- */

  reportTemplate: z.enum(templates)
    .catch("executive_summary"),

  reportPeriod: z.enum(periods)
    .catch("D90"),

  reportFormat: z.enum(formats)
    .catch("pdf"),

  includeCharts: z.boolean()
    .catch(true),

  includeMethodology: z.boolean()
    .catch(true),
});


/* ============================================================
   SECTION 09 - Preference Types
   ============================================================ */

export type DashboardPreferences =
  z.output<typeof schema>;


export type PreferenceOperationResult = {

  success: boolean;

  message: string;

  preferences: DashboardPreferences;
};


/* ============================================================
   SECTION 10 - Default Preferences
   ============================================================ */

export const DEFAULT_PREFERENCES =
  Object.freeze(
    schema.parse({}),
  );


export function getDefaultPreferences():
  DashboardPreferences {

  return {

    ...DEFAULT_PREFERENCES,
  };
}


/* ============================================================
   SECTION 11 - Validate Stored Preferences
   ============================================================ */

export function validatePreferences(
  value: unknown,
): DashboardPreferences {

  const result =
    schema.safeParse(value);

  return result.success

    ? result.data

    : getDefaultPreferences();
}


/* ============================================================
   SECTION 12 - Read Saved Preferences
   ============================================================ */

export function loadPreferences():
  DashboardPreferences {

  try {

    const raw =
      localStorage.getItem(KEY);

    if (

      raw &&

      raw.length <= 4096

    ) {

      return validatePreferences(
        JSON.parse(raw),
      );
    }

  } catch {

    return getDefaultPreferences();
  }

  return getDefaultPreferences();
}


/* ============================================================
   SECTION 13 - Check Saved Preferences
   ============================================================ */

export function hasSavedPreferences():
  boolean {

  try {

    return (
      localStorage.getItem(KEY) !== null
    );

  } catch {

    return false;
  }
}


/* ============================================================
   SECTION 14 - Detect Unsaved Changes
   ============================================================ */

export function preferencesAreEqual(

  a: DashboardPreferences,

  b: DashboardPreferences,

): boolean {

  return (

    Object.keys(
      DEFAULT_PREFERENCES,
    ) as (
      keyof DashboardPreferences
    )[]

  ).every(

    (key) => a[key] === b[key],
  );
}


/* ============================================================
   SECTION 15 - Preferred Landing Page
   ============================================================ */

export function getPreferredLandingPage():
  string {

  return loadPreferences()
    .landingPage;
}


/* ============================================================
   SECTION 16 - System Accessibility Preference
   ============================================================ */

export function prefersSystemReducedMotion():
  boolean {

  return (

    typeof window !== "undefined" &&

    !!window.matchMedia?.(

      "(prefers-reduced-motion: reduce)",

    ).matches
  );
}


/* ============================================================
   SECTION 17 - Apply Reduced Motion
   ============================================================ */

export function applyReducedMotion(
  enabled: boolean,
): void {

  if (
    typeof document === "undefined"
  ) {

    return;
  }

  const html =
    document.documentElement;

  const style =
    document.getElementById(
      STYLE_ID,
    );


  if (!enabled) {

    html.removeAttribute(
      "data-reduced-motion",
    );

    style?.remove();

    return;
  }


  html.setAttribute(

    "data-reduced-motion",

    "true",
  );


  if (style) {

    return;
  }


  const node =
    document.createElement("style");

  node.id = STYLE_ID;


  node.textContent = `

    html[data-reduced-motion],

    html[data-reduced-motion] *,

    html[data-reduced-motion] *::before,

    html[data-reduced-motion] *::after {

      animation-duration: 0.01ms !important;

      animation-iteration-count: 1 !important;

      transition-duration: 0.01ms !important;

      scroll-behavior: auto !important;
    }

  `;


  document.head.appendChild(node);
}


/* ============================================================
   SECTION 18 - Apply Application Preferences

   Appearance attributes are exposed for the
   application layout and stylesheet integration.
   ============================================================ */

function apply(
  preferences: DashboardPreferences,
): DashboardPreferences {

  applyReducedMotion(
    preferences.reduceMotion,
  );


  if (
    typeof document !== "undefined"
  ) {

    const data =
      document.documentElement.dataset;


    data.theme =
      preferences.theme;


    data.density =
      preferences.density;


    data.sidebarCollapsed =
      String(
        preferences.sidebarCollapsed,
      );
  }


  return preferences;
}


/* ============================================================
   SECTION 19 - Initialize Application Preferences
   ============================================================ */

export function initializePreferences():
  DashboardPreferences {

  return apply(
    loadPreferences(),
  );
}


/* ============================================================
   SECTION 20 - Preference Persistence
   ============================================================ */

function persist(

  input: DashboardPreferences | null,

): PreferenceOperationResult {

  const preferences =

    input

      ? validatePreferences(input)

      : getDefaultPreferences();


  try {

    if (input) {

      localStorage.setItem(

        KEY,

        JSON.stringify(preferences),
      );

    } else {

      localStorage.removeItem(KEY);
    }

  } catch {

    return {

      success: false,

      message:
        "Browser storage unavailable.",

      preferences:
        loadPreferences(),
    };
  }


  return {

    success: true,

    message:

      input

        ? "Preferences saved."

        : "Defaults restored.",

    preferences:

      apply(preferences),
  };
}


/* ============================================================
   SECTION 21 - Save Preferences
   ============================================================ */

export function savePreferences(

  preferences: DashboardPreferences,

): PreferenceOperationResult {

  return persist(preferences);
}


/* ============================================================
   SECTION 22 - Restore Default Preferences
   ============================================================ */

export function resetPreferences():
  PreferenceOperationResult {

  return persist(null);
}


/* ============================================================
   SECTION 23 - Cross-Tab Synchronization
   ============================================================ */

export function subscribeToPreferenceChanges(

  callback: (
    preferences: DashboardPreferences,
  ) => void,

): () => void {

  if (
    typeof window === "undefined"
  ) {

    return () => {};
  }


  function onStorage(
    event: StorageEvent,
  ): void {

    if (

      event.key === KEY ||

      event.key === null

    ) {

      callback(
        initializePreferences(),
      );
    }
  }


  window.addEventListener(

    "storage",

    onStorage,
  );


  return () => {

    window.removeEventListener(

      "storage",

      onStorage,
    );
  };
}


/* ============================================================
   SECTION 24 - Report Export Default Configuration

   Compatibility rules match the existing report
   export request configuration.

   - D7 and D30 available for supported templates.
   - Copilot aggregate reports retain D90.
   - CSV excludes charts and methodology.
   - Unsupported CSV templates fall back to PDF.
   - Recommendation access remains independently
     controlled by application authorization.
   ============================================================ */

export function reportDefaults(

  preferences = loadPreferences(),

  template = preferences.reportTemplate,

) {


  /* ----------------------------------------------------------
     Reporting Period Compatibility
     ---------------------------------------------------------- */

  const flexible =

    template === "teams_premium" ||

    template === "seat_optimization";


  /* ----------------------------------------------------------
     CSV Compatibility
     ---------------------------------------------------------- */

  const csvAllowed =

    template !== "executive_summary" &&

    template !== "complete_report";


  const format =

    preferences.reportFormat === "csv" &&
    !csvAllowed

      ? "pdf"

      : preferences.reportFormat;


  /* ----------------------------------------------------------
     Product Compatibility
     ---------------------------------------------------------- */

  const product =

    template === "copilot_adoption"

      ? "paid_copilot"

      : template === "teams_premium"

        ? "teams_premium"

        : "all";


  /* ----------------------------------------------------------
     Final Report Configuration
     ---------------------------------------------------------- */

  return {

    template,

    product,

    format,

    period_code:

      flexible

        ? preferences.reportPeriod

        : "D90",


    include_charts:

      format !== "csv" &&

      preferences.includeCharts,


    include_methodology:

      format !== "csv" &&

      preferences.includeMethodology,


    include_recommendations: false,

  } as const;
}


/* ============================================================
   SECURITY AND DATA INTEGRITY NOTES

   - Only application preferences are persisted.

   - Authentication tokens are excluded.

   - Employee identity information is excluded.

   - Dashboard analytics are excluded.

   - Exported files are excluded.

   - Landing pages are restricted to internal routes.

   - Invalid preference fields receive safe defaults.

   - Existing browser preferences remain compatible.

   - Browser preferences cannot grant permissions.

   - Organization policies remain server-managed.

   - Recommendation permissions are never inferred
     from locally saved preferences.

   - Report defaults remain subject to backend
     validation and authorization.

   - Browser preferences are scoped to the current
     browser profile and application origin.

   ============================================================ */