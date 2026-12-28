import { isPreviewEnabled as isLocalReportSession } from "../../services/previewSession";
import {
  apiClient,
  ApiClientError,
  normalizeApiError,
} from "../../services/apiClient";

import type {
  ApiRequestOptions,
} from "../../types/api";

import {
  reportExportRequestSchema,
  reportPreviewResponseSchema,
  reportExportRecordSchema,
  reportExportHistorySchema,
} from "./reportExports.schema";

import type {
  ReportExportRequest,
  ReportPreviewResponse,
  ReportExportRecord,
  ReportExportHistory,
  ReportFormat,
} from "./reportExports.types";

/* ============================================================
   SECTION 01 - API Endpoint Configuration
   ============================================================ */

const BASE_PATH = "/report-exports";

const ENDPOINTS = Object.freeze({
  preview: `${BASE_PATH}/preview`,

  generate: `${BASE_PATH}/generate`,

  history: `${BASE_PATH}/history`,

  status: (exportId: string) =>
    `${BASE_PATH}/${exportId}`,

  download: (exportId: string) =>
    `${BASE_PATH}/${exportId}/download`,
});

/* ============================================================
   SECTION 02 - Public API Contracts
   ============================================================ */

export interface ReportExportHistoryFilters {
  readonly page?: number;

  readonly pageSize?: number;

  readonly search?: string;

  readonly status?:
    | ReportExportRecord["status"]
    | "all";

  readonly format?:
    | ReportFormat
    | "all";
}

export interface ReportExportApiOptions {
  readonly signal?: AbortSignal;
}

export interface ReportDownloadResult {
  readonly exportId: string;

  readonly format: ReportFormat;

  readonly filename: string;

  readonly contentType: string;

  readonly blob: Blob;

  readonly requestId: string | null;
}

/* ============================================================
   SECTION 03 - Validation Constants
   ============================================================ */

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY_UUID =
  "00000000-0000-0000-0000-000000000000";

const MAX_PAGE = 10_000;

const MAX_PAGE_SIZE = 100;

const MAX_SEARCH_LENGTH = 150;

const SUPPORTED_STATUSES = new Set([
  "processing",
  "completed",
  "failed",
  "expired",
]);

const SUPPORTED_FORMATS = new Set([
  "pdf",
  "xlsx",
  "csv",
]);

const CONTENT_TYPES: Readonly<
  Record<ReportFormat, string>
> = Object.freeze({
  pdf: "application/pdf",

  xlsx:
    "application/vnd.openxmlformats-officedocument"
    + ".spreadsheetml.sheet",

  csv: "text/csv",
});

/* ============================================================
   SECTION 04 - Safe API Errors
   ============================================================ */

function validationError(
  message: string,
): ApiClientError {

  return new ApiClientError({
    code: "VALIDATION_ERROR",

    message,

    status: null,

    requestId: null,

    retryable: false,

    retryAfterSeconds: null,
  });
}

function invalidResponseError(
  requestId: string | null = null,
  status: number | null = null,
): ApiClientError {

  return new ApiClientError({
    code: "INVALID_RESPONSE",

    message:
      "The report service returned an invalid response.",

    status,

    requestId,

    retryable: false,

    retryAfterSeconds: null,
  });
}

/* ============================================================
   SECTION 05 - Export Identifier Validation
   ============================================================ */

function validateExportId(
  exportId: string,
): string {

  if (
    typeof exportId !== "string" ||
    !UUID_PATTERN.test(exportId) ||
    exportId.toLowerCase() === EMPTY_UUID
  ) {

    throw validationError(
      "The report export identifier is invalid.",
    );
  }

  return exportId.toLowerCase();
}

/* ============================================================
   SECTION 06 - Report Configuration Validation
   ============================================================ */

function validateConfiguration(
  configuration: ReportExportRequest,
): ReportExportRequest {

  const result =
    reportExportRequestSchema.safeParse(
      configuration,
    );

  if (!result.success) {

    throw validationError(
      "The selected report configuration is invalid.",
    );
  }

  return result.data;
}

/* ============================================================
   SECTION 07 - Request Options
   ============================================================ */

function buildRequestOptions(
  options: ReportExportApiOptions,
): ApiRequestOptions {

  if (options.signal === undefined) {
    return {};
  }

  return {
    signal: options.signal,
  };
}

/* ============================================================
   SECTION 08 - History Filter Validation
   ============================================================ */

function buildHistoryParams(
  filters: ReportExportHistoryFilters,
): Record<string, string | number> {

  const page = filters.page ?? 1;

  const pageSize = filters.pageSize ?? 10;

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > MAX_PAGE
  ) {

    throw validationError(
      "The export history page is invalid.",
    );
  }

  if (
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_PAGE_SIZE
  ) {

    throw validationError(
      "The export history page size is invalid.",
    );
  }

  const params: Record<
    string,
    string | number
  > = {
    page,

    page_size: pageSize,
  };

  /* ----------------------------------------------------------
     Search Filter
     ---------------------------------------------------------- */

  if (filters.search !== undefined) {

    if (
      typeof filters.search !== "string" ||
      filters.search.length > MAX_SEARCH_LENGTH ||
      /[\p{C}\p{Zl}\p{Zp}]/u.test(filters.search)
    ) {

      throw validationError(
        "The report search value is invalid.",
      );
    }

    const search = filters.search.trim();

    if (search.length > 0) {

      params.search = search;
    }
  }

  /* ----------------------------------------------------------
     Status Filter
     ---------------------------------------------------------- */

  if (
    filters.status !== undefined &&
    filters.status !== "all"
  ) {

    if (
      !SUPPORTED_STATUSES.has(filters.status)
    ) {

      throw validationError(
        "The export status filter is invalid.",
      );
    }

    params.status = filters.status;
  }

  /* ----------------------------------------------------------
     Format Filter
     ---------------------------------------------------------- */

  if (
    filters.format !== undefined &&
    filters.format !== "all"
  ) {

    if (
      !SUPPORTED_FORMATS.has(filters.format)
    ) {

      throw validationError(
        "The export format filter is invalid.",
      );
    }

    params.format = filters.format;
  }

  return params;
}

/* ============================================================
   SECTION 09 - Configuration Consistency

   Ensure returned preview and generation metadata
   corresponds to the submitted report configuration.
   ============================================================ */

function configurationsMatch(
  expected: ReportExportRequest,
  received: ReportExportRequest,
): boolean {

  return (
    expected.template === received.template &&

    expected.product === received.product &&

    expected.period_code === received.period_code &&

    expected.format === received.format &&

    expected.include_charts ===
      received.include_charts &&

    expected.include_recommendations ===
      received.include_recommendations &&

    expected.include_methodology ===
      received.include_methodology
  );
}

/* ============================================================
   SECTION 10 - Report Preview API
   ============================================================ */

export async function previewReport(
  configuration: ReportExportRequest,

  options: ReportExportApiOptions = {},

): Promise<ReportPreviewResponse> {

  try {

    const validatedConfiguration =
      validateConfiguration(configuration);

    const response = await apiClient.post(
      ENDPOINTS.preview,

      validatedConfiguration,

      buildRequestOptions(options),
    );

    const result =
      reportPreviewResponseSchema.safeParse(
        response.data,
      );

    if (
      response.metadata.status !== 200 ||
      !result.success
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    if (
      !configurationsMatch(
        validatedConfiguration,
        result.data.configuration,
      )
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    return result.data;

  } catch (error: unknown) {

    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 11 - Report Generation API
   ============================================================ */

export async function generateReport(
  configuration: ReportExportRequest,

  options: ReportExportApiOptions = {},

): Promise<ReportExportRecord> {

  try {

    const validatedConfiguration =
      validateConfiguration(configuration);

    const response = await apiClient.post(
      isLocalReportSession() ? "/report-exports/generate" : ENDPOINTS.generate,

      validatedConfiguration,

      buildRequestOptions(options),
    );

    const result =
      reportExportRecordSchema.safeParse(
        response.data,
      );

    if (
      response.metadata.status !== 201 ||
      !result.success
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    if (
      !configurationsMatch(
        validatedConfiguration,
        result.data.configuration,
      )
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    // The returned record may represent a completed,
    // processing or failed export. The caller must
    // inspect its lifecycle status.

    return result.data;

  } catch (error: unknown) {

    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 12 - Export History API
   ============================================================ */

export async function getExportHistory(
  filters: ReportExportHistoryFilters = {},

  options: ReportExportApiOptions = {},

): Promise<ReportExportHistory> {

  try {

    const params =
      buildHistoryParams(filters);

    const response = await apiClient.get(
      isLocalReportSession() ? "/report-exports/history" : ENDPOINTS.history,

      {
        ...buildRequestOptions(options),

        params,
      },
    );

    const result =
      reportExportHistorySchema.safeParse(
        response.data,
      );

    if (
      response.metadata.status !== 200 ||
      !result.success
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    if (
      result.data.page !== params.page ||

      result.data.page_size !== params.page_size
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    return result.data;

  } catch (error: unknown) {

    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 13 - Individual Export Status API
   ============================================================ */

export async function getExportStatus(
  exportId: string,

  options: ReportExportApiOptions = {},

): Promise<ReportExportRecord> {

  try {

    const validatedId =
      validateExportId(exportId);

    const response = await apiClient.get(
      isLocalReportSession() ? `/report-exports/${validatedId}` : ENDPOINTS.status(validatedId),

      buildRequestOptions(options),
    );

    const result =
      reportExportRecordSchema.safeParse(
        response.data,
      );

    if (
      response.metadata.status !== 200 ||
      !result.success
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    if (
      result.data.export_id.toLowerCase() !==
      validatedId
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    return result.data;

  } catch (error: unknown) {

    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 14 - Download Eligibility Validation
   ============================================================ */

function validateDownloadRecord(
  record: ReportExportRecord,
): ReportExportRecord {

  const result =
    reportExportRecordSchema.safeParse(
      record,
    );

  if (!result.success) {

    throw validationError(
      "The report export record is invalid.",
    );
  }

  const validatedRecord = result.data;

  if (
    validatedRecord.status !== "completed" ||
    !validatedRecord.download_available ||
    !validatedRecord.expires_at
  ) {

    throw validationError(
      "This report is not available for download.",
    );
  }

  const expiresAt = Date.parse(
    validatedRecord.expires_at,
  );

  if (
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {

    throw validationError(
      "This report has expired. Generate a new report.",
    );
  }

  return validatedRecord;
}

/* ============================================================
   SECTION 15 - Safe Download Filename

   Generate a predictable filename using validated
   export metadata rather than trusting arbitrary
   Content-Disposition filenames.
   ============================================================ */

function buildDownloadFilename(
  exportId: string,

  format: ReportFormat,

): string {

  const safeId =
    validateExportId(exportId)
      .replace(/-/g, "");

  if (!SUPPORTED_FORMATS.has(format)) {

    throw validationError(
      "The report download format is invalid.",
    );
  }

  return `analytics-report-${safeId}.${format}`;
}

/* ============================================================
   SECTION 16 - Authenticated Report Download
   ============================================================ */

export async function downloadReport(
  record: ReportExportRecord,

  options: ReportExportApiOptions = {},

): Promise<ReportDownloadResult> {

  try {

    const validatedRecord =
      validateDownloadRecord(record);

    const exportId = validateExportId(
      validatedRecord.export_id,
    );

    const format =
      validatedRecord.configuration.format;

    const expectedContentType =
      CONTENT_TYPES[format];

    const response = await apiClient.download(
      isLocalReportSession() ? `/report-exports/${exportId}/download` : ENDPOINTS.download(exportId),

      buildRequestOptions(options),
    );

    if (
      response.metadata.status !== 200 ||

      response.contentType !== expectedContentType ||

      response.data.size === 0
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    if (
      validatedRecord.file_size_bytes !== null &&

      response.data.size !==
        validatedRecord.file_size_bytes
    ) {

      throw invalidResponseError(
        response.metadata.requestId,
        response.metadata.status,
      );
    }

    return {
      exportId,

      format,

      filename: buildDownloadFilename(
        exportId,
        format,
      ),

      contentType: response.contentType,

      blob: response.data,

      requestId: response.metadata.requestId,
    };

  } catch (error: unknown) {

    throw normalizeApiError(error);
  }
}

/* ============================================================
   SECTION 17 - Browser File Download

   Files remain in browser memory temporarily.
   No public file URLs or persistent browser storage.
   ============================================================ */

export function saveReportDownload(
  download: ReportDownloadResult,
): void {

  if (
    !(download.blob instanceof Blob) ||

    download.blob.size === 0 ||

    !SUPPORTED_FORMATS.has(download.format) ||

    download.contentType !==
      CONTENT_TYPES[download.format]
  ) {

    throw invalidResponseError(
      download.requestId,
    );
  }

  const filename = buildDownloadFilename(
    download.exportId,
    download.format,
  );

  const objectUrl =
    URL.createObjectURL(download.blob);

  const anchor =
    document.createElement("a");

  try {

    anchor.href = objectUrl;

    anchor.download = filename;

    anchor.rel = "noopener noreferrer";

    anchor.style.display = "none";

    document.body.appendChild(anchor);

    anchor.click();

  } finally {

    anchor.remove();

    // Allow the browser to initiate the download
    // before releasing the temporary object URL.

    window.setTimeout(() => {

      URL.revokeObjectURL(objectUrl);

    }, 1000);
  }
}

/* ============================================================
   SECTION 18 - Public Report Exports API
   ============================================================ */

export async function clearExportHistory(
  options: ReportExportApiOptions = {},
): Promise<number> {
  const response = await apiClient.post(
    `${ENDPOINTS.history}/clear`,
    {},
    buildRequestOptions(options),
  );
  const data = response.data;
  if (
    response.metadata.status !== 200 ||
    !data || typeof data !== "object" ||
    !("cleared_count" in data) ||
    typeof data.cleared_count !== "number" ||
    !Number.isSafeInteger(data.cleared_count) ||
    data.cleared_count < 0
  ) {
    throw invalidResponseError(
      response.metadata.requestId,
      response.metadata.status,
    );
  }
  return data.cleared_count;
}

export const reportExportsApi = Object.freeze({
  clearExportHistory,

  previewReport,

  generateReport,

  getExportHistory,

  getExportStatus,

  downloadReport,

  saveReportDownload,

});

/* ============================================================
   IMPLEMENTATION NOTES

   - Reuses the central authenticated API client.
   - Connects all five Report Exports endpoints.
   - Validates requests using existing Zod schemas.
   - Validates all JSON response contracts.
   - Validates export UUIDs.
   - Supports server-side history pagination.
   - Supports server-side search and status filtering.
   - Supports server-side export format filtering.
   - Verifies returned report configuration.
   - Verifies returned export identifiers.
   - Supports AbortSignal cancellation.
   - Validates download eligibility and expiration.
   - Validates expected binary content types.
   - Verifies downloaded file size.
   - Generates safe filenames.
   - Releases temporary browser object URLs.
   - No automatic report generation retries.
   - No hardcoded analytics data.
   - No direct authentication token management.
   - No public report download URLs.
   - Backend ownership and authorization remain authoritative.

   ============================================================ */