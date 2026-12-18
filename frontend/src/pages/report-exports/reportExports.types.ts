/* ============================================================
   SECTION 01 - Supported Products and Reporting Periods
   ============================================================ */

export type ReportProduct =
  | "all"
  | "paid_copilot"
  | "teams_premium";


export type ReportPeriod =
  | "D7"
  | "D30"
  | "D90";


export type ReportFormat =
  | "pdf"
  | "xlsx"
  | "csv";


/* ============================================================
   SECTION 02 - Export Lifecycle
   ============================================================ */

export type ReportExportStatus =
  | "processing"
  | "completed"
  | "failed"
  | "expired";


export type ReportExportErrorCode =
  | "data_unavailable"
  | "data_validation_error"
  | "generation_error"
  | "storage_error"
  | "export_timeout"
  | "unexpected_error";


/* ============================================================
   SECTION 03 - Report Selection Contracts
   ============================================================ */

type Selection<
  T extends string,
  P extends ReportProduct,
  D extends ReportPeriod,
> = {
  readonly template: T;

  readonly product: P;

  readonly period_code: D;
};


/* ============================================================
   SECTION 04 - Summary Report Templates
   ============================================================ */

type SummarySelection = Selection<
  "executive_summary" | "complete_report",
  "all",
  "D90"
>;


/* ============================================================
   SECTION 05 - Tabular Report Templates
   ============================================================ */

type TabularSelection =

  | Selection<
      "copilot_adoption",
      "paid_copilot",
      "D90"
    >

  | Selection<
      "teams_premium",
      "teams_premium",
      ReportPeriod
    >

  | Selection<
      "users_departments",
      ReportProduct,
      "D90"
    >

  | Selection<
      "seat_optimization",
      ReportProduct,
      ReportPeriod
    >;


export type ReportTemplate = (
  SummarySelection | TabularSelection
)["template"];


/* ============================================================
   SECTION 06 - PDF and Excel Configuration
   ============================================================ */

type DocumentOptions = {

  readonly format: "pdf" | "xlsx";

  readonly include_charts: boolean;

  readonly include_recommendations: boolean;

  readonly include_methodology: boolean;

};


/* ============================================================
   SECTION 07 - CSV Configuration
   ============================================================ */

type CsvOptions = {

  readonly format: "csv";

  readonly include_charts: false;

  readonly include_recommendations: false;

  readonly include_methodology: false;

};


/* ============================================================
   SECTION 08 - Report Export Request
   ============================================================ */

export type ReportExportRequest =

  | (
      (SummarySelection | TabularSelection)
      & DocumentOptions
    )

  | (
      TabularSelection
      & CsvOptions
    );


/* ============================================================
   SECTION 09 - Dataset Metadata
   ============================================================ */

export interface ReportDatasetMetadata {

  readonly dataset_name: string;

  readonly data_available: boolean;

  readonly latest_data_date: string | null;

  readonly period_start: string | null;

  readonly period_end: string | null;

  readonly observed_days: number | null;

  readonly source_limitations: readonly string[];

}


/* ============================================================
   SECTION 10 - Report Preview Section
   ============================================================ */

export interface ReportPreviewSection {

  readonly section_id: string;

  readonly title: string;

  readonly description: string;

  readonly data_available: boolean;

}


/* ============================================================
   SECTION 11 - Report Preview Response
   ============================================================ */

export interface ReportPreviewResponse {

  readonly generated_at: string;

  readonly configuration: ReportExportRequest;

  readonly report_title: string;

  readonly data_available: boolean;

  readonly datasets: readonly ReportDatasetMetadata[];

  readonly sections: readonly ReportPreviewSection[];

  readonly source_limitations: readonly string[];

}


/* ============================================================
   SECTION 12 - Report Export History Record
   ============================================================ */

export interface ReportExportRecord {

  readonly export_id: string;

  readonly report_title: string;

  readonly configuration: ReportExportRequest;

  readonly status: ReportExportStatus;

  readonly created_at: string;

  readonly completed_at: string | null;

  readonly expires_at: string | null;

  readonly file_size_bytes: number | null;

  readonly download_available: boolean;

  readonly error_code: ReportExportErrorCode | null;

}


/* ============================================================
   SECTION 13 - Paginated Export History
   ============================================================ */

export interface ReportExportHistory {

  readonly generated_at: string;

  readonly page: number;

  readonly page_size: number;

  readonly total_records: number;

  readonly records: readonly ReportExportRecord[];

}


/* ============================================================
   SECTION 14 - Export History Filters
   ============================================================ */

export interface ReportHistoryFilters {

  readonly page?: number;

  readonly page_size?: number;

  readonly search?: string;

  readonly status?: ReportExportStatus;

  readonly export_format?: ReportFormat;

}


/* ============================================================
   SECTION 15 - Report Exports Page Properties
   ============================================================ */

export interface ReportExportsProps {

  readonly enabled: boolean;

  readonly cacheScope: string;

  readonly canExportRecommendations?: boolean;

}


/* ============================================================
   DATA INTEGRITY AND SECURITY NOTES

   - All six report templates are supported.
   - Reporting periods follow backend capabilities.
   - Product selections follow backend compatibility rules.
   - CSV exports contain tabular information only.
   - Missing reporting dates remain null.
   - Missing file sizes remain null.
   - Missing observations are never fabricated.
   - Export ownership is determined by the backend.
   - No authentication tokens are included in report requests.
   - No encryption keys are exposed to the frontend.
   - No internal storage paths are exposed.
   - Download availability is determined by the backend.
   - Recommendation access requires backend authorization.
   - Runtime response validation is handled separately.
   - Authenticated sessions must use isolated query scopes.

   ============================================================ */