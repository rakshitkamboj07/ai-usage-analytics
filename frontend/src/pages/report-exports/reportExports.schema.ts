import { z } from "zod";

import type {
  ReportDatasetMetadata,
  ReportExportHistory,
  ReportExportRecord,
  ReportExportRequest,
  ReportPreviewResponse,
  ReportPreviewSection,
} from "./reportExports.types";


/* ============================================================
   SECTION 01 - Shared Validation Schemas
   ============================================================ */

const product = z.enum([
  "all",
  "paid_copilot",
  "teams_premium",
]);


const period = z.enum([
  "D7",
  "D30",
  "D90",
]);


const day = z.iso.date();


const timestamp = z.iso
  .datetime({
    offset: true,
  })
  .refine(
    value => Number.isFinite(Date.parse(value)),
  );


const title = z
  .string()
  .trim()
  .min(1)
  .max(150);


const notes = z
  .array(z.string())
  .max(50);


/* ============================================================
   SECTION 02 - PDF and Excel Configuration
   ============================================================ */

const documentOptions = {

  format: z
    .enum(["pdf", "xlsx"])
    .default("pdf"),

  include_charts: z
    .boolean()
    .default(true),

  include_recommendations: z
    .boolean()
    .default(true),

  include_methodology: z
    .boolean()
    .default(true),

};


/* ============================================================
   SECTION 03 - CSV Configuration
   ============================================================ */

const csvOptions = {

  format: z.literal("csv"),

  include_charts: z.literal(false),

  include_recommendations: z.literal(false),

  include_methodology: z.literal(false),

};


/* ============================================================
   SECTION 04 - Executive Summary and Complete Report
   ============================================================ */

const summary = {

  template: z.enum([
    "executive_summary",
    "complete_report",
  ]),

  product: z.literal("all"),

  period_code: z
    .literal("D90")
    .default("D90"),

};


/* ============================================================
   SECTION 05 - Copilot Adoption
   ============================================================ */

const copilot = {

  template: z.literal(
    "copilot_adoption",
  ),

  product: z.literal(
    "paid_copilot",
  ),

  period_code: z
    .literal("D90")
    .default("D90"),

};


/* ============================================================
   SECTION 06 - Teams Premium
   ============================================================ */

const teams = {

  template: z.literal(
    "teams_premium",
  ),

  product: z.literal(
    "teams_premium",
  ),

  period_code: period.default("D90"),

};


/* ============================================================
   SECTION 07 - Users and Departments
   ============================================================ */

const departments = {

  template: z.literal(
    "users_departments",
  ),

  product,

  period_code: z
    .literal("D90")
    .default("D90"),

};


/* ============================================================
   SECTION 08 - Seat Optimization
   ============================================================ */

const seats = {

  template: z.literal(
    "seat_optimization",
  ),

  product,

  period_code: period.default("D90"),

};


/* ============================================================
   SECTION 09 - Report Export Request Validation
   ============================================================ */

export const reportExportRequestSchema:
  z.ZodType<ReportExportRequest> = z.union([

    // PDF and Excel reports

    z.strictObject({
      ...summary,
      ...documentOptions,
    }),

    z.strictObject({
      ...copilot,
      ...documentOptions,
    }),

    z.strictObject({
      ...teams,
      ...documentOptions,
    }),

    z.strictObject({
      ...departments,
      ...documentOptions,
    }),

    z.strictObject({
      ...seats,
      ...documentOptions,
    }),

    // CSV reports

    z.strictObject({
      ...copilot,
      ...csvOptions,
    }),

    z.strictObject({
      ...teams,
      ...csvOptions,
    }),

    z.strictObject({
      ...departments,
      ...csvOptions,
    }),

    z.strictObject({
      ...seats,
      ...csvOptions,
    }),

  ]);


/* ============================================================
   SECTION 10 - Dataset Metadata Validation
   ============================================================ */

export const reportDatasetMetadataSchema:
  z.ZodType<ReportDatasetMetadata> = z
    .strictObject({

      dataset_name: z
        .string()
        .trim()
        .min(1)
        .max(120),

      data_available: z.boolean(),

      latest_data_date: day.nullable(),

      period_start: day.nullable(),

      period_end: day.nullable(),

      observed_days: z
        .int()
        .min(0)
        .max(90)
        .nullable(),

      source_limitations: notes,

    })

    .refine(
      data => {

        const {
          period_start: start,
          period_end: end,
          observed_days,
        } = data;

        // Reporting boundaries must appear together.

        if (
          start === null ||
          end === null
        ) {

          return start === end;

        }

        // Calculate the inclusive reporting window.

        const days =
          (
            Date.parse(end) -
            Date.parse(start)
          ) / 86400000 + 1;

        return (
          days > 0 &&
          (
            observed_days === null ||
            observed_days <= days
          )
        );

      },

      "Invalid reporting window or observed day count.",

    );


/* ============================================================
   SECTION 11 - Report Preview Section Validation
   ============================================================ */

export const reportPreviewSectionSchema:
  z.ZodType<ReportPreviewSection> = z
    .strictObject({

      section_id: z
        .string()
        .max(80)
        .regex(/^[a-z][a-z0-9_]*$/),

      title,

      description: z
        .string()
        .trim()
        .min(1)
        .max(1000),

      data_available: z.boolean(),

    });


/* ============================================================
   SECTION 12 - Report Preview Response
   ============================================================ */

export const reportPreviewResponseSchema:
  z.ZodType<ReportPreviewResponse> = z
    .strictObject({

      generated_at: timestamp,

      configuration:
        reportExportRequestSchema,

      report_title: title,

      data_available: z.boolean(),

      datasets: z
        .array(reportDatasetMetadataSchema)
        .max(50),

      sections: z
        .array(reportPreviewSectionSchema)
        .max(50),

      source_limitations: z
        .array(z.string())
        .max(100),

    })

    .refine(
      data => {

        const ids = data.sections.map(
          item => item.section_id,
        );

        const uniqueSections =
          new Set(ids).size === ids.length;

        const availableSections =
          data.sections.some(
            item => item.data_available,
          );

        const availableDatasets =
          data.datasets.some(
            item => item.data_available,
          );

        return (
          uniqueSections &&
          availableSections === data.data_available &&
          (
            !data.data_available ||
            availableDatasets
          )
        );

      },

      "Duplicate sections or inconsistent preview availability.",

    );


/* ============================================================
   SECTION 13 - Precise Timestamp Comparison

   Preserve Python microsecond precision when two
   timestamps occur within the same millisecond.
   ============================================================ */

function instant(
  value: string,
): bigint {

  if (!Number.isFinite(Date.parse(value))) {

    return 0n;

  }

  const fraction =
    value.match(/\.(\d+)/)?.[1] ?? "";

  return (
    BigInt(Date.parse(value)) * 1000n +
    BigInt(
      fraction
        .padEnd(6, "0")
        .slice(3, 6),
    )
  );

}


/* ============================================================
   SECTION 14 - Export History Record Validation
   ============================================================ */

export const reportExportRecordSchema:
  z.ZodType<ReportExportRecord> = z
    .strictObject({

      export_id: z.guid().toLowerCase(),

      report_title: title,

      configuration:
        reportExportRequestSchema,

      status: z.enum([
        "processing",
        "completed",
        "failed",
        "expired",
      ]),

      created_at: timestamp,

      completed_at: timestamp.nullable(),

      expires_at: timestamp.nullable(),

      file_size_bytes: z
        .int()
        .positive()
        .nullable(),

      download_available: z.boolean(),

      error_code: z
        .enum([
          "data_unavailable",
          "data_validation_error",
          "generation_error",
          "storage_error",
          "export_timeout",
          "unexpected_error",
        ])
        .nullable(),

    })

    .refine(
      record => {

        const {
          status,
          completed_at,
          expires_at,
          file_size_bytes,
          error_code,
        } = record;

        // Only completed reports may be downloaded.

        if (
          record.download_available &&
          status !== "completed"
        ) {

          return false;

        }

        // Only failed reports may contain error codes.

        if (
          (status === "failed") !==
          (error_code !== null)
        ) {

          return false;

        }

        // Processing reports must have no completion metadata.

        if (status === "processing") {

          return (
            completed_at === null &&
            expires_at === null &&
            file_size_bytes === null
          );

        }

        // Completion timestamps must be valid.

        if (
          !completed_at ||
          instant(completed_at) <
            instant(record.created_at)
        ) {

          return false;

        }

        // Expiration must follow completion.

        if (
          expires_at &&
          instant(expires_at) <=
            instant(completed_at)
        ) {

          return false;

        }

        // Failed reports cannot contain file metadata.

        if (status === "failed") {

          return (
            expires_at === null &&
            file_size_bytes === null
          );

        }

        // Expired reports require an expiration timestamp.

        if (status === "expired") {

          return expires_at !== null;

        }

        // Completed reports require a valid file size.
        // Downloadable reports require an expiration timestamp.

        return (
          file_size_bytes !== null &&
          (
            !record.download_available ||
            expires_at !== null
          )
        );

      },

      {
        message:
          "Inconsistent export lifecycle.",

        abort: true,
      },

    );


/* ============================================================
   SECTION 15 - Paginated Export History Validation
   ============================================================ */

export const reportExportHistorySchema:
  z.ZodType<ReportExportHistory> = z
    .strictObject({

      generated_at: timestamp,

      page: z
        .int()
        .positive(),

      page_size: z
        .int()
        .min(1)
        .max(50),

      total_records: z
        .int()
        .nonnegative(),

      records: z
        .array(reportExportRecordSchema)
        .max(50),

    })

    .refine(
      history => {

        // Calculate pagination boundaries.

        const offset =
          (history.page - 1) *
          history.page_size;

        const remaining = Math.max(
          history.total_records - offset,
          0,
        );

        // Prevent duplicate export records.

        const ids = history.records.map(
          item => item.export_id,
        );

        const validRecordCount =
          ids.length <= Math.min(
            remaining,
            history.page_size,
          );

        const uniqueRecords =
          new Set(ids).size === ids.length;

        // Expired downloads must never be available
        // at the time history is generated.

        const validDownloads =
          history.records.every(
            record =>

              !record.download_available ||

              (
                record.expires_at !== null &&
                instant(record.expires_at) >
                  instant(history.generated_at)
              ),
          );

        return (
          validRecordCount &&
          uniqueRecords &&
          validDownloads
        );

      },

      "Invalid history page, duplicate exports or expired download.",

    );


/* ============================================================
   SECURITY AND DATA INTEGRITY NOTES

   - All report request combinations are validated.
   - Unexpected response fields are rejected.
   - Unsupported product combinations are rejected.
   - CSV exports cannot contain charts.
   - CSV exports cannot contain recommendations.
   - CSV exports cannot contain methodology.
   - Missing values remain null.
   - Historical observations are never fabricated.
   - Dataset reporting dates remain independent.
   - Invalid export lifecycle transitions are rejected.
   - Duplicate report sections are rejected.
   - Duplicate export identifiers are rejected.
   - Downloadable reports require expiration metadata.
   - Pagination boundaries are validated.
   - Backend authorization remains authoritative.
   - Protected analytics must remain session-scoped.
   - Download permissions must be rechecked by the backend.

   ============================================================ */