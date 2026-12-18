import {
  Armchair,
  BriefcaseBusiness,
  Files,
  Sparkles,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";

import {
  reportExportRequestSchema,
} from "./reportExports.schema";

import type {
  ReportExportRequest,
  ReportFormat,
  ReportPeriod,
  ReportProduct,
  ReportTemplate,
} from "./reportExports.types";


/* ============================================================
   SECTION 01 - Product Labels
   ============================================================ */

export const PRODUCT_LABELS: Record<
  ReportProduct,
  string
> = {

  all: "All products",

  paid_copilot: "Microsoft 365 Copilot",

  teams_premium: "Teams Premium",

};


/* ============================================================
   SECTION 02 - Reporting Period Labels
   ============================================================ */

export const PERIOD_LABELS: Record<
  ReportPeriod,
  string
> = {

  D7: "Last 7 days",

  D30: "Last 30 days",

  D90: "Last 90 days",

};


/* ============================================================
   SECTION 03 - Export Format Labels
   ============================================================ */

export const FORMAT_LABELS: Record<
  ReportFormat,
  string
> = {

  pdf: "PDF",

  xlsx: "Excel",

  csv: "CSV",

};


/* ============================================================
   SECTION 04 - Template Configuration Interface
   ============================================================ */

interface TemplateConfig {

  title: string;

  description: string;

  icon: LucideIcon;

  iconClass: string;

  products: readonly [
    ReportProduct,
    ...ReportProduct[],
  ];

  periods: readonly ReportPeriod[];

  formats: readonly ReportFormat[];

}


/* ============================================================
   SECTION 05 - Shared Configuration Options
   ============================================================ */

const products = [
  "all",
  "paid_copilot",
  "teams_premium",
] as const;


const periods = [
  "D7",
  "D30",
  "D90",
] as const;


const formats = [
  "pdf",
  "xlsx",
  "csv",
] as const;


/* ============================================================
   SECTION 06 - Report Template Registry
   ============================================================ */

export const REPORT_TEMPLATES: Record<
  ReportTemplate,
  TemplateConfig
> = {

  /* ----------------------------------------------------------
     01 - Executive Summary
     ---------------------------------------------------------- */

  executive_summary: {

    title: "Executive Summary",

    description:
      "Review Copilot adoption, application activity " +
      "and license allocation.",

    icon: BriefcaseBusiness,

    iconClass:
      "bg-teal-50 text-teal-700",

    products: [
      "all",
    ],

    periods: [
      "D90",
    ],

    formats: [
      "pdf",
      "xlsx",
    ],

  },


  /* ----------------------------------------------------------
     02 - Copilot Adoption
     ---------------------------------------------------------- */

  copilot_adoption: {

    title: "Copilot Adoption",

    description:
      "Explore active users, prompts and usage " +
      "trends across Microsoft apps.",

    icon: Sparkles,

    iconClass:
      "bg-blue-50 text-blue-700",

    products: [
      "paid_copilot",
    ],

    periods: [
      "D90",
    ],

    formats,

  },


  /* ----------------------------------------------------------
     03 - Teams Premium
     ---------------------------------------------------------- */

  teams_premium: {

    title: "Teams Premium",

    description:
      "Track assigned seats, spare capacity " +
      "and overallocation over time.",

    icon: Video,

    iconClass:
      "bg-indigo-50 text-indigo-700",

    products: [
      "teams_premium",
    ],

    periods,

    formats,

  },


  /* ----------------------------------------------------------
     04 - Users and Departments
     ---------------------------------------------------------- */

  users_departments: {

    title: "Users & Departments",

    description:
      "Compare available adoption and license " +
      "data by department.",

    icon: Users,

    iconClass:
      "bg-cyan-50 text-cyan-700",

    products,

    periods: [
      "D90",
    ],

    formats,

  },


  /* ----------------------------------------------------------
     05 - Seat Optimization
     ---------------------------------------------------------- */

  seat_optimization: {

    title: "Seat Optimization",

    description:
      "Identify products with recurring spare " +
      "seats or capacity shortfalls.",

    icon: Armchair,

    iconClass:
      "bg-violet-50 text-violet-700",

    products,

    periods,

    formats,

  },


  /* ----------------------------------------------------------
     06 - Complete Report
     ---------------------------------------------------------- */

  complete_report: {

    title: "Complete Report",

    description:
      "Combine usage trends, department " +
      "summaries and license history.",

    icon: Files,

    iconClass:
      "bg-amber-50 text-amber-700",

    products: [
      "all",
    ],

    periods: [
      "D90",
    ],

    formats: [
      "pdf",
      "xlsx",
    ],

  },

};


/* ============================================================
   SECTION 07 - Report Cards
   ============================================================ */

export const REPORT_CARDS = (

  Object.keys(
    REPORT_TEMPLATES,
  ) as ReportTemplate[]

).map(
  id => ({

    id,

    ...REPORT_TEMPLATES[id],

  }),
);


/* ============================================================
   SECTION 08 - Default Report Configuration
   ============================================================ */

export function defaultReportRequest(
  template: ReportTemplate = "executive_summary",
): ReportExportRequest {

  return reportExportRequestSchema.parse({

    template,

    product:
      REPORT_TEMPLATES[template].products[0],

    period_code: "D90",

    format: "pdf",

    include_charts: true,

    include_recommendations: false,

    include_methodology: true,

  });

}


/* ============================================================
   SECTION 09 - Recommendation Availability
   ============================================================ */

export function canIncludeRecommendations(

  request: Pick<
    ReportExportRequest,
    "template" | "format" | "period_code"
  >,

  permitted = false,

): boolean {

  return (

    permitted === true &&

    request.format !== "csv" &&

    request.period_code === "D90" &&

    request.template !== "users_departments"

  );

}


/* ============================================================
   CONFIGURATION AND DATA INTEGRITY NOTES

   - Six supported report templates.
   - Product compatibility follows the backend.
   - Reporting periods follow available analytics.
   - Executive Summary supports PDF and Excel.
   - Complete Report supports PDF and Excel.
   - CSV exports contain tabular information only.
   - Recommendations require explicit authorization.
   - Recommendations are limited to supported D90 reports.
   - Department-specific recommendations are unavailable.
   - Teams Premium reporting represents license inventory.
   - No fabricated reporting metrics.
   - No employee-level report templates.
   - Backend validation remains authoritative.
   - No authentication credentials are stored here.

   ============================================================ */