import { useEffect, useRef, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  RefreshCw,
  Trash2,
  Search,
  XCircle,
} from "lucide-react";

import {
  FORMAT_LABELS,
  PRODUCT_LABELS,
  PERIOD_LABELS,
} from "../reportExports.config";

import type {
  ReportExportHistory,
  ReportExportRecord,
} from "../reportExports.types";

/* ============================================================
   SECTION 01 - Component Contracts
   ============================================================ */

type ExportStatus = ReportExportRecord["status"];

type StatusFilter = "all" | ExportStatus;

interface ExportHistoryProps {
  history: ReportExportHistory | null;

  isLoading?: boolean;

  isRefreshing?: boolean;

  error?: string | null;

  downloadingExportId?: string | null;

  disabled?: boolean;

  onDownload: (
    record: ReportExportRecord,
  ) => void;

  onRegenerate: (
    record: ReportExportRecord,
  ) => void;

  onPageChange: (
    page: number,
  ) => void;

  onRefresh: () => void;
  onClearHistory: () => Promise<boolean>;
  isClearingHistory: boolean;
}

/* ============================================================
   SECTION 02 - Status Configuration
   ============================================================ */

const STATUS_CONFIG = {
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    className:
      "bg-emerald-50 text-emerald-700",
  },

  processing: {
    label: "Processing",
    icon: Loader2,
    className:
      "bg-blue-50 text-blue-700",
  },

  failed: {
    label: "Failed",
    icon: XCircle,
    className:
      "bg-red-50 text-red-700",
  },

  expired: {
    label: "Expired",
    icon: Clock,
    className:
      "bg-slate-100 text-slate-600",
  },
} as const;

const STATUS_OPTIONS = [
  {
    value: "all",
    label: "All statuses",
  },
  {
    value: "completed",
    label: "Completed",
  },
  {
    value: "processing",
    label: "Processing",
  },
  {
    value: "failed",
    label: "Failed",
  },
  {
    value: "expired",
    label: "Expired",
  },
] as const;

/* ============================================================
   SECTION 03 - Safe Error Messages
   ============================================================ */

const ERROR_MESSAGES: Record<
  NonNullable<ReportExportRecord["error_code"]>,
  string
> = {
  data_unavailable:
    "Report data is unavailable.",

  data_validation_error:
    "Report data failed validation.",

  generation_error:
    "Report generation failed.",

  storage_error:
    "Report storage is unavailable.",

  export_timeout:
    "Report generation timed out.",

  unexpected_error:
    "An unexpected export error occurred.",
};

/* ============================================================
   SECTION 04 - Timestamp Formatting
   ============================================================ */

function formatTimestamp(
  value: string | null,
): string {

  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/* ============================================================
   SECTION 05 - File Size Formatting
   ============================================================ */

function formatFileSize(
  bytes: number | null,
): string {

  if (
    bytes === null ||
    !Number.isFinite(bytes) ||
    bytes <= 0
  ) {
    return "Unavailable";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return (
    `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  );
}

/* ============================================================
   SECTION 06 - Download Expiration
   ============================================================ */

function getEffectiveStatus(
  record: ReportExportRecord,
  now: number,
): ExportStatus {

  if (
    record.status === "completed" &&
    record.expires_at !== null
  ) {
    const expiresAt =
      Date.parse(record.expires_at);

    if (
      Number.isFinite(expiresAt) &&
      expiresAt <= now
    ) {
      return "expired";
    }
  }

  return record.status;
}

function canDownloadRecord(
  record: ReportExportRecord,
  now: number,
): boolean {

  if (
    record.status !== "completed" ||
    !record.download_available ||
    !record.expires_at
  ) {
    return false;
  }

  const expiresAt =
    Date.parse(record.expires_at);

  return (
    Number.isFinite(expiresAt) &&
    expiresAt > now
  );
}

/* ============================================================
   SECTION 07 - Status Badge
   ============================================================ */

function ExportStatusBadge({
  status,
}: {
  status: ExportStatus;
}) {

  const config =
    STATUS_CONFIG[status];

  const Icon =
    config.icon;

  return (
    <span
      className={[
        "inline-flex items-center gap-1",
        "whitespace-nowrap rounded-full",
        "px-2 py-1 text-xs font-medium",
        config.className,
      ].join(" ")}
    >
      <Icon
        size={12}
        aria-hidden="true"
        className={
          status === "processing"
            ? "animate-spin"
            : undefined
        }
      />

      {config.label}
    </span>
  );
}

/* ============================================================
   SECTION 08 - Report Format Icon
   ============================================================ */

function ReportFormatIcon({
  format,
}: {
  format:
    ReportExportRecord["configuration"]["format"];
}) {

  if (format === "pdf") {
    return (
      <FileText
        size={19}
        className="shrink-0 text-red-600"
        aria-hidden="true"
      />
    );
  }

  return (
    <FileSpreadsheet
      size={19}
      className="shrink-0 text-emerald-600"
      aria-hidden="true"
    />
  );
}

/* ============================================================
   SECTION 09 - Export History Component
   ============================================================ */

export default function ExportHistory({
  history,
  isLoading = false,
  isRefreshing = false,
  error = null,
  downloadingExportId = null,
  disabled = false,
  onDownload,
  onRegenerate,
  onPageChange,
  onRefresh,
  onClearHistory,
  isClearingHistory,
}: ExportHistoryProps) {
  const clearDialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  /* ----------------------------------------------------------
     SECTION 10 - Local Presentation State
     ---------------------------------------------------------- */

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [now, setNow] =
    useState(() => Date.now());

  // Update visible expiration states while
  // the user remains on the page.

  useEffect(() => {

    const timer = window.setInterval(
      () => {
        setNow(Date.now());
      },
      1000,
    );

    return () => {
      window.clearInterval(timer);
    };

  }, []);

  /* ----------------------------------------------------------
     SECTION 11 - Operation State
     ---------------------------------------------------------- */

  const isBusy =
    disabled ||
    isLoading ||
    isRefreshing ||
    downloadingExportId !== null;

  const records =
    history?.records ?? [];

  const normalizedSearch =
    search.trim().toLowerCase();

  const filtersActive =
    normalizedSearch.length > 0 ||
    statusFilter !== "all";

  /* ----------------------------------------------------------
     SECTION 12 - Current Page Filtering
     ---------------------------------------------------------- */

  const filteredRecords =
    records.filter((record) => {

      const effectiveStatus =
        getEffectiveStatus(record, now);

      const matchesStatus =
        statusFilter === "all" ||
        effectiveStatus === statusFilter;

      if (!matchesStatus) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const searchableText = [
        record.report_title,

        PRODUCT_LABELS[
          record.configuration.product
        ],

        PERIOD_LABELS[
          record.configuration.period_code
        ],

        FORMAT_LABELS[
          record.configuration.format
        ],

        STATUS_CONFIG[
          effectiveStatus
        ].label,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(
        normalizedSearch,
      );
    });

  /* ----------------------------------------------------------
     SECTION 13 - Pagination
     ---------------------------------------------------------- */

  const currentPage =
    history?.page ?? 1;

  const pageSize =
    history?.page_size ?? 10;

  const totalRecords =
    history?.total_records ?? 0;

  const totalPages =
    Math.max(
      1,
      Math.ceil(totalRecords / pageSize),
    );

  const firstRecord =
    records.length === 0
      ? 0
      : (currentPage - 1) * pageSize + 1;

  const lastRecord =
    records.length === 0
      ? 0
      : Math.min(
          totalRecords,
          (currentPage - 1) * pageSize +
            records.length,
        );

  /* ----------------------------------------------------------
     SECTION 14 - Download Handler
     ---------------------------------------------------------- */

  function handleDownload(
    record: ReportExportRecord,
  ): void {

    if (
      isBusy ||
      !canDownloadRecord(
        record,
        Date.now(),
      )
    ) {
      return;
    }

    onDownload(record);
  }

  /* ----------------------------------------------------------
     SECTION 15 - Regenerate Handler
     ---------------------------------------------------------- */

  function handleRegenerate(
    record: ReportExportRecord,
  ): void {

    if (isBusy) {
      return;
    }

    const status =
      getEffectiveStatus(
        record,
        Date.now(),
      );

    if (
      status !== "expired" &&
      status !== "failed"
    ) {
      return;
    }

    onRegenerate(record);
  }

  /* ----------------------------------------------------------
     SECTION 16 - Pagination Handler
     ---------------------------------------------------------- */

  function handlePageChange(
    page: number,
  ): void {

    if (
      isBusy ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > totalPages ||
      page === currentPage
    ) {
      return;
    }

    onPageChange(page);
  }

  /* ==========================================================
     SECTION 17 - History Container
     ========================================================== */

  return (
    <section
      aria-labelledby="export-history-heading"
      aria-busy={
        isLoading || isRefreshing
      }
      className="min-w-0 rounded-xl border
                 border-slate-200 bg-white
                 p-4 shadow-sm"
    >

      {/* ------------------------------------------------------
          SECTION 18 - History Header
          ------------------------------------------------------ */}

      <div
        className="mb-4 flex flex-wrap
                   items-center
                   justify-between gap-3"
      >
        <div>
          <h2
            id="export-history-heading"
            className="text-base
                       font-semibold
                       text-slate-900"
          >
            Recent exports
          </h2>

          <p
            className="mt-1 text-xs
                       text-slate-500"
          >
            View and download your
            generated reports.
          </p>
        </div>

        {/* Search and filter controls */}

        <div
          className="flex w-full
                     flex-wrap items-center
                     gap-2 sm:w-auto"
        >

          {/* Search */}

          <div
            className="relative min-w-0
                       flex-1 sm:flex-none"
          >
            <Search
              size={16}
              className="pointer-events-none
                         absolute left-3 top-1/2
                         -translate-y-1/2
                         text-slate-400"
              aria-hidden="true"
            />

            <input
              type="search"
              value={search}
              maxLength={150}
              disabled={disabled}
              aria-label="Search reports on this page"
              placeholder="Search reports..."
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className="w-full rounded-md
                         border border-slate-300
                         bg-white py-2 pl-9 pr-3
                         text-sm text-slate-700
                         outline-none
                         placeholder:text-slate-400
                         focus:border-teal-600
                         focus:ring-2
                         focus:ring-teal-600/20
                         disabled:opacity-50
                         sm:w-52"
            />
          </div>

          {/* Status filter */}

          <select
            aria-label="Filter reports by status"
            value={statusFilter}
            disabled={disabled}
            onChange={(event) => {

              const option =
                STATUS_OPTIONS.find(
                  (item) =>
                    item.value ===
                    event.target.value,
                );

              if (option) {
                setStatusFilter(
                  option.value,
                );
              }
            }}
            className="rounded-md border
                       border-slate-300
                       bg-white px-3 py-2
                       text-sm text-slate-700
                       outline-none
                       focus:border-teal-600
                       focus:ring-2
                       focus:ring-teal-600/20
                       disabled:opacity-50"
          >
            {STATUS_OPTIONS.map(
              (option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ),
            )}
          </select>

          {/* Refresh button */}

          <button
            type="button"
            aria-label="Refresh export history"
            title="Refresh export history"
            disabled={isBusy}
            onClick={onRefresh}
            className="flex h-9 w-9
                       items-center
                       justify-center
                       rounded-md border
                       border-slate-300
                       bg-white text-slate-600
                       hover:bg-slate-50
                       focus-visible:outline-none
                       focus-visible:ring-2
                       focus-visible:ring-teal-600
                       disabled:cursor-not-allowed
                       disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              aria-hidden="true"
              className={
                isRefreshing
                  ? "animate-spin"
                  : undefined
              }
            />
          </button>

          <button
            type="button"
            disabled={isBusy || isClearingHistory || totalRecords === 0}
            onClick={() => {
              clearDialog.current?.showModal();
              cancelButton.current?.focus();
            }}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border
                       border-red-200 bg-white px-3 text-xs font-semibold text-red-700
                       enabled:hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500
                       disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isClearingHistory ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 size={15} aria-hidden="true" />
            )}
            {isClearingHistory ? "Clearing…" : "Clear History"}
          </button>

          <dialog
            ref={clearDialog}
            aria-labelledby="clear-exports-title"
            aria-describedby="clear-exports-description"
            className="m-auto w-full max-w-sm rounded-xl bg-white p-6 shadow-xl backdrop:bg-slate-950/50"
          >
            <h3 id="clear-exports-title" className="text-lg font-semibold text-slate-900">
              Clear export history?
            </h3>
            <p id="clear-exports-description" className="mt-2 text-sm leading-6 text-slate-600">
              This removes your reports from Recent exports across all pages,
              including reports hidden by filters. Downloaded files stay on your device.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                ref={cancelButton}
                type="button"
                onClick={() => clearDialog.current?.close()}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy || isClearingHistory || totalRecords === 0}
                onClick={async () => {
                  clearDialog.current?.close();
                  if (await onClearHistory()) {
                    setSearch("");
                    setStatusFilter("all");
                  }
                }}
                className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                Clear History
              </button>
            </div>
          </dialog>
        </div>
      </div>

      {/* ------------------------------------------------------
          SECTION 19 - Filter Information
          ------------------------------------------------------ */}

      {filtersActive && !isLoading && (
        <div
          className="mb-3 flex flex-wrap
                     items-center
                     justify-between gap-2
                     rounded-md bg-slate-50
                     px-3 py-2"
        >
          <p className="text-xs text-slate-600">
            {filteredRecords.length} matching
            reports on this page.
          </p>

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setSearch("");
              setStatusFilter("all");
            }}
            className="text-xs font-medium
                       text-teal-700
                       hover:underline
                       disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* ------------------------------------------------------
          SECTION 20 - Loading State
          ------------------------------------------------------ */}

      {isLoading && (
        <div
          role="status"
          className="flex min-h-[180px]
                     flex-col items-center
                     justify-center gap-3"
        >
          <Loader2
            size={27}
            className="animate-spin
                       text-teal-600"
            aria-hidden="true"
          />

          <p className="text-sm text-slate-600">
            Loading export history...
          </p>
        </div>
      )}

      {/* ------------------------------------------------------
          SECTION 21 - Error State
          ------------------------------------------------------ */}

      {!isLoading && error && (
        <div
          role="alert"
          className="flex items-start gap-3
                     rounded-lg border
                     border-red-200
                     bg-red-50 p-4"
        >
          <AlertCircle
            size={20}
            className="shrink-0 text-red-600"
            aria-hidden="true"
          />

          <div className="flex-1">
            <p
              className="text-sm font-semibold
                         text-red-800"
            >
              Unable to load export history
            </p>

            <p
              className="mt-1 text-sm
                         text-red-700"
            >
              {error}
            </p>

            <button
              type="button"
              disabled={isBusy}
              onClick={onRefresh}
              className="mt-2 text-sm
                         font-medium
                         text-red-800
                         hover:underline
                         disabled:opacity-50"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------
          SECTION 22 - Unavailable History State
          ------------------------------------------------------ */}

      {!isLoading && !error && !history && (
        <div
          className="flex min-h-[160px]
                     flex-col items-center
                     justify-center gap-2
                     rounded-lg border
                     border-dashed
                     border-slate-200"
        >
          <History
            size={28}
            className="text-slate-400"
            aria-hidden="true"
          />

          <p className="text-sm text-slate-600">
            Export history is unavailable.
          </p>
        </div>
      )}

      {/* ======================================================
          SECTION 23 - Export History Table
          ====================================================== */}

      {!isLoading && !error && history && (
        <>

          <div
            className="overflow-x-auto
                       rounded-lg border
                       border-slate-200"
          >
            <table
              className="w-full
                         min-w-[780px]
                         text-left text-sm"
            >
              <caption className="sr-only">
                Recent report exports
              </caption>

              {/* Table header */}

              <thead
                className="border-b
                           border-slate-200
                           bg-slate-50"
              >
                <tr>
                  {[
                    "Report name",
                    "Format",
                    "Generated (IST)",
                    "Status",
                    "Action",
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="whitespace-nowrap
                                 px-4 py-3
                                 text-xs
                                 font-semibold
                                 text-slate-600"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody
                className="divide-y
                           divide-slate-100"
              >

                {/* Empty or filtered state */}

                {filteredRecords.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12
                                 text-center"
                    >
                      <div
                        className="flex flex-col
                                   items-center
                                   gap-2"
                      >
                        <History
                          size={28}
                          className="text-slate-400"
                          aria-hidden="true"
                        />

                        <p
                          className="text-sm
                                     font-medium
                                     text-slate-700"
                        >
                          {filtersActive
                            ? "No matching exports"
                            : totalRecords === 0
                              ? "No recent exports"
                              : "No exports on this page"}
                        </p>

                        <p
                          className="text-xs
                                     text-slate-500"
                        >
                          {filtersActive
                            ? "Try changing your search or status filter."
                            : totalRecords === 0
                              ? "Generated reports will appear here."
                              : "Refresh history or select another page."}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}

                {/* --------------------------------------------
                    SECTION 24 - Export Records
                    -------------------------------------------- */}

                {filteredRecords.map(
                  (record) => {

                    const status =
                      getEffectiveStatus(
                        record,
                        now,
                      );

                    const downloadable =
                      canDownloadRecord(
                        record,
                        now,
                      );

                    const isDownloading =
                      downloadingExportId ===
                      record.export_id;

                    const regeneratable =
                      status === "expired" ||
                      status === "failed";

                    return (
                      <tr
                        key={record.export_id}
                        className="transition-colors
                                   hover:bg-slate-50/70"
                      >

                        {/* Report name */}

                        <td className="px-4 py-3">
                          <div
                            className="flex
                                       items-start
                                       gap-2.5"
                          >
                            <div
                              className="flex h-9 w-9
                                         shrink-0
                                         items-center
                                         justify-center
                                         rounded-md
                                         bg-slate-50"
                            >
                              <ReportFormatIcon
                                format={
                                  record.configuration.format
                                }
                              />
                            </div>

                            <div className="min-w-0">
                              <p
                                className="break-words
                                           font-medium
                                           text-slate-800"
                              >
                                {record.report_title}
                              </p>

                              <p
                                className="mt-1
                                           text-xs
                                           text-slate-500"
                              >
                                {
                                  PRODUCT_LABELS[
                                    record.configuration.product
                                  ]
                                }

                                {" · "}

                                {
                                  PERIOD_LABELS[
                                    record.configuration.period_code
                                  ]
                                }
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Export format */}

                        <td className="px-4 py-3">
                          <span
                            className="rounded
                                       bg-slate-100
                                       px-2 py-1
                                       text-xs
                                       font-medium
                                       text-slate-700"
                          >
                            {
                              FORMAT_LABELS[
                                record.configuration.format
                              ]
                            }
                          </span>

                          {record.file_size_bytes !==
                            null && (
                            <p
                              className="mt-1.5
                                         whitespace-nowrap
                                         text-xs
                                         text-slate-500"
                            >
                              {formatFileSize(
                                record.file_size_bytes,
                              )}
                            </p>
                          )}
                        </td>

                        {/* Generated timestamp */}

                        <td
                          className="whitespace-nowrap
                                     px-4 py-3
                                     text-xs
                                     text-slate-600"
                        >
                          {record.completed_at ? (
                            <>
                              {formatTimestamp(
                                record.completed_at,
                              )}

                              {status === "failed" && (
                                <p
                                  className="mt-1
                                             text-slate-400"
                                >
                                  Attempt ended
                                </p>
                              )}
                            </>
                          ) : (
                            <>
                              {formatTimestamp(
                                record.created_at,
                              )}

                              <p
                                className="mt-1
                                           text-slate-400"
                              >
                                Requested
                              </p>
                            </>
                          )}
                        </td>

                        {/* Export status */}

                        <td className="px-4 py-3">

                          <ExportStatusBadge
                            status={status}
                          />

                          {status === "failed" &&
                            record.error_code && (
                              <p
                                className="mt-1.5
                                           max-w-[180px]
                                           text-xs
                                           text-red-600"
                              >
                                {
                                  ERROR_MESSAGES[
                                    record.error_code
                                  ]
                                }
                              </p>
                            )}

                          {status === "completed" &&
                            record.expires_at && (
                              <p
                                className="mt-1.5
                                           whitespace-nowrap
                                           text-xs
                                           text-slate-500"
                              >
                                Expires:{" "}

                                {formatTimestamp(
                                  record.expires_at,
                                )}
                              </p>
                            )}
                        </td>

                        {/* ------------------------------------
                            SECTION 25 - Export Actions
                            ------------------------------------ */}

                        <td
                          className="whitespace-nowrap
                                     px-4 py-3"
                        >

                          {downloadable && (
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={
                                `Download ${record.report_title}`
                              }
                              onClick={() =>
                                handleDownload(record)
                              }
                              className="inline-flex
                                         items-center
                                         gap-1.5
                                         rounded-md
                                         px-2 py-1.5
                                         text-xs
                                         font-medium
                                         text-teal-700
                                         hover:bg-teal-50
                                         focus-visible:outline-none
                                         focus-visible:ring-2
                                         focus-visible:ring-teal-600
                                         disabled:cursor-not-allowed
                                         disabled:opacity-50"
                            >
                              {isDownloading ? (
                                <Loader2
                                  size={15}
                                  className="animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Download
                                  size={15}
                                  aria-hidden="true"
                                />
                              )}

                              {isDownloading
                                ? "Downloading..."
                                : "Download"}
                            </button>
                          )}

                          {regeneratable && (
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={
                                `Regenerate ${record.report_title}`
                              }
                              onClick={() =>
                                handleRegenerate(record)
                              }
                              className="inline-flex
                                         items-center
                                         gap-1.5
                                         rounded-md
                                         px-2 py-1.5
                                         text-xs
                                         font-medium
                                         text-teal-700
                                         hover:bg-teal-50
                                         focus-visible:outline-none
                                         focus-visible:ring-2
                                         focus-visible:ring-teal-600
                                         disabled:cursor-not-allowed
                                         disabled:opacity-50"
                            >
                              <RefreshCw
                                size={14}
                                aria-hidden="true"
                              />

                              Regenerate
                            </button>
                          )}

                          {status === "processing" && (
                            <span
                              className="text-xs
                                         text-slate-400"
                            >
                              Pending
                            </span>
                          )}

                          {status === "completed" &&
                            !downloadable && (
                              <span
                                className="text-xs
                                           text-slate-400"
                              >
                                Unavailable
                              </span>
                            )}

                        </td>
                      </tr>
                    );
                  },
                )}

              </tbody>
            </table>
          </div>

          {/* --------------------------------------------------
              SECTION 26 - Pagination Footer
              -------------------------------------------------- */}

          <div
            className="mt-4 flex flex-wrap
                       items-center
                       justify-between gap-3"
          >
            <div>
              <p className="text-xs text-slate-500">
                Showing {firstRecord}–{lastRecord}
                {" "}of {totalRecords} exports
              </p>

              {filtersActive && (
                <p
                  className="mt-1 text-xs
                             text-slate-400"
                >
                  Filters apply to the
                  current page only.
                </p>
              )}
            </div>

            <nav
              aria-label="Export history pagination"
              className="flex items-center gap-2"
            >

              {/* Previous page */}

              <button
                type="button"
                aria-label="Previous page"
                disabled={
                  isBusy ||
                  currentPage <= 1
                }
                onClick={() =>
                  handlePageChange(
                    currentPage - 1,
                  )
                }
                className="flex h-8 w-8
                           items-center
                           justify-center
                           rounded-md border
                           border-slate-300
                           text-slate-600
                           hover:bg-slate-50
                           focus-visible:outline-none
                           focus-visible:ring-2
                           focus-visible:ring-teal-600
                           disabled:cursor-not-allowed
                           disabled:opacity-40"
              >
                <ChevronLeft
                  size={17}
                  aria-hidden="true"
                />
              </button>

              <span
                aria-live="polite"
                className="whitespace-nowrap
                           text-xs
                           font-medium
                           text-slate-600"
              >
                Page {currentPage} of {totalPages}
              </span>

              {/* Next page */}

              <button
                type="button"
                aria-label="Next page"
                disabled={
                  isBusy ||
                  currentPage >= totalPages
                }
                onClick={() =>
                  handlePageChange(
                    currentPage + 1,
                  )
                }
                className="flex h-8 w-8
                           items-center
                           justify-center
                           rounded-md border
                           border-slate-300
                           text-slate-600
                           hover:bg-slate-50
                           focus-visible:outline-none
                           focus-visible:ring-2
                           focus-visible:ring-teal-600
                           disabled:cursor-not-allowed
                           disabled:opacity-40"
              >
                <ChevronRight
                  size={17}
                  aria-hidden="true"
                />
              </button>

            </nav>
          </div>

        </>
      )}

    </section>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Backend-driven export history.
   - Existing readonly TypeScript contracts preserved.
   - No mutation of backend response records.
   - Current-page report search.
   - Current-page status filtering.
   - Backend-controlled pagination.
   - Completed, processing, failed and expired states.
   - Client-side expiration awareness.
   - Expiration rechecked immediately before download.
   - Download availability follows backend metadata.
   - Failed and expired report regeneration callbacks.
   - Safe export error-code presentation.
   - File size formatting.
   - IST timestamp presentation.
   - Loading, error and empty states.
   - Accessible action buttons.
   - Responsive horizontal table scrolling.
   - No hardcoded export records.
   - No direct API calls.
   - No public download URLs.
   - Backend ownership and authorization remain authoritative.

   ============================================================ */