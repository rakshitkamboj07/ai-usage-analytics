import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Database,
  FileText,
  Info,
  Loader2,
  X,
} from "lucide-react";

import {
  PRODUCT_LABELS,
  PERIOD_LABELS,
  FORMAT_LABELS,
} from "../reportExports.config";

import type {
  ReportPreviewResponse,
  ReportDatasetMetadata,
} from "../reportExports.types";

/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface ReportPreviewProps {
  preview: ReportPreviewResponse | null;

  isLoading?: boolean;

  error?: string | null;

  onClose: () => void;

  onGenerate: () => void;

  canGenerate?: boolean;

  isGenerating?: boolean;

  disabled?: boolean;
}

/* ============================================================
   SECTION 02 - Date Formatting
   ============================================================ */

function formatDate(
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
    timeZone: "UTC",
  }).format(date);
}

/* ============================================================
   SECTION 03 - Timestamp Formatting
   ============================================================ */

function formatTimestamp(
  value: string,
): string {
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
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/* ============================================================
   SECTION 04 - Reporting Window
   ============================================================ */

function formatReportingWindow(
  dataset: ReportDatasetMetadata,
): string {

  if (
    !dataset.period_start ||
    !dataset.period_end
  ) {
    return "Unavailable";
  }

  return (
    `${formatDate(dataset.period_start)} – ` +
    `${formatDate(dataset.period_end)}`
  );
}

/* ============================================================
   SECTION 05 - Dataset Availability Badge
   ============================================================ */

function AvailabilityBadge({
  available,
}: {
  available: boolean;
}) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1",
        "rounded-full px-2 py-1",
        "text-xs font-medium",

        available
          ? "bg-emerald-50 text-emerald-700"
          : "bg-amber-50 text-amber-700",
      ].join(" ")}
    >
      {available ? (
        <CheckCircle2
          size={12}
          aria-hidden="true"
        />
      ) : (
        <AlertCircle
          size={12}
          aria-hidden="true"
        />
      )}

      {available
        ? "Available"
        : "Unavailable"}
    </span>
  );
}

/* ============================================================
   SECTION 06 - Report Preview Component
   ============================================================ */

export default function ReportPreview({
  preview,
  isLoading = false,
  error = null,
  onClose,
  onGenerate,
  canGenerate = false,
  isGenerating = false,
  disabled = false,
}: ReportPreviewProps) {

  const isBusy =
    isLoading ||
    isGenerating ||
    disabled;

  /* ----------------------------------------------------------
     SECTION 07 - Independent Generation Permission
     ---------------------------------------------------------- */

  const generationAllowed =
    canGenerate &&
    preview !== null &&
    preview.data_available &&
    !error &&
    !isBusy;

  const availableSections =
    preview?.sections.filter(
      (section) => section.data_available,
    ).length ?? 0;

  const availableDatasets =
    preview?.datasets.filter(
      (dataset) => dataset.data_available,
    ).length ?? 0;

  function handleGenerate(): void {

    if (!generationAllowed) {
      return;
    }

    onGenerate();
  }

  /* ==========================================================
     SECTION 08 - Preview Container
     ========================================================== */

  return (
    <section
      aria-labelledby="report-preview-heading"
      aria-busy={isLoading || isGenerating}
      className="min-w-0 rounded-xl border
                 border-slate-200 bg-white
                 p-4 shadow-sm"
    >

      {/* SECTION 09 - Preview Header */}

      <div
        className="mb-4 flex items-start
                   justify-between gap-3"
      >
        <div className="flex items-start gap-3">

          <div
            className="flex h-10 w-10 shrink-0
                       items-center justify-center
                       rounded-lg bg-teal-50
                       text-teal-700"
          >
            <FileText
              size={21}
              aria-hidden="true"
            />
          </div>

          <div>
            <h2
              id="report-preview-heading"
              className="text-base font-semibold
                         text-slate-900"
            >
              Report preview
            </h2>

            <p
              className="mt-1 text-xs
                         text-slate-500"
            >
              Review report sections and data
              availability before exporting.
            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isGenerating}
          aria-label="Close report preview"
          className="rounded-md p-1.5
                     text-slate-500
                     hover:bg-slate-100
                     hover:text-slate-700
                     focus-visible:outline-none
                     focus-visible:ring-2
                     focus-visible:ring-teal-600
                     disabled:opacity-50"
        >
          <X
            size={19}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* SECTION 10 - Loading State */}

      {isLoading && (
        <div
          role="status"
          className="flex min-h-[180px]
                     flex-col items-center
                     justify-center gap-3"
        >
          <Loader2
            size={28}
            className="animate-spin
                       text-teal-600"
            aria-hidden="true"
          />

          <p
            className="text-sm font-medium
                       text-slate-700"
          >
            Preparing report preview...
          </p>

          <p className="text-xs text-slate-500">
            Checking report sections and
            available datasets.
          </p>
        </div>
      )}

      {/* SECTION 11 - Error State */}

      {!isLoading && error && (
        <div
          role="alert"
          className="flex items-start gap-3
                     rounded-lg border
                     border-red-200 bg-red-50 p-4"
        >
          <AlertCircle
            size={20}
            className="shrink-0 text-red-600"
            aria-hidden="true"
          />

          <div>
            <p
              className="text-sm font-semibold
                         text-red-800"
            >
              Unable to load report preview
            </p>

            <p
              className="mt-1 text-sm
                         text-red-700"
            >
              {error}
            </p>
          </div>
        </div>
      )}

      {/* SECTION 12 - Empty State */}

      {!isLoading && !error && !preview && (
        <div
          className="flex min-h-[160px]
                     flex-col items-center
                     justify-center gap-2
                     rounded-lg border
                     border-dashed
                     border-slate-200"
        >
          <FileText
            size={28}
            className="text-slate-400"
            aria-hidden="true"
          />

          <p
            className="text-sm font-medium
                       text-slate-700"
          >
            No report preview available
          </p>

          <p className="text-xs text-slate-500">
            Configure a report and select Preview.
          </p>
        </div>
      )}

      {/* SECTION 13 - Validated Preview Content */}

      {!isLoading && !error && preview && (
        <div className="space-y-5">

          {/* SECTION 14 - Report Summary */}

          <div
            className="rounded-lg border
                       border-slate-200
                       bg-slate-50 p-4"
          >
            <div
              className="flex flex-wrap
                         items-start
                         justify-between gap-3"
            >
              <div>
                <h3
                  className="text-base
                             font-semibold
                             text-slate-900"
                >
                  {preview.report_title}
                </h3>

                <p
                  className="mt-1 text-xs
                             text-slate-500"
                >
                  Preview generated:{" "}
                  {formatTimestamp(
                    preview.generated_at,
                  )}{" "}
                  IST
                </p>
              </div>

              <AvailabilityBadge
                available={
                  preview.data_available
                }
              />
            </div>

            <dl
              className="mt-4 grid
                         grid-cols-1 gap-3
                         sm:grid-cols-3"
            >
              <div>
                <dt className="text-xs text-slate-500">
                  Product
                </dt>

                <dd
                  className="mt-1 text-sm
                             font-medium
                             text-slate-800"
                >
                  {
                    PRODUCT_LABELS[
                      preview.configuration.product
                    ]
                  }
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">
                  Reporting period
                </dt>

                <dd
                  className="mt-1 text-sm
                             font-medium
                             text-slate-800"
                >
                  {
                    PERIOD_LABELS[
                      preview.configuration.period_code
                    ]
                  }
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">
                  Export format
                </dt>

                <dd
                  className="mt-1 text-sm
                             font-medium
                             text-slate-800"
                >
                  {
                    FORMAT_LABELS[
                      preview.configuration.format
                    ]
                  }
                </dd>
              </div>
            </dl>
          </div>

          {/* SECTION 15 - Preview-Only Information */}

          {!canGenerate && (
            <div
              role="status"
              className="flex items-start gap-2
                         rounded-lg border
                         border-slate-200
                         bg-slate-50 p-3"
            >
              <Info
                size={18}
                className="shrink-0 text-teal-600"
                aria-hidden="true"
              />

              <div>
                <p
                  className="text-sm font-medium
                             text-slate-800"
                >
                  Report preview mode
                </p>

                <p
                  className="mt-1 text-xs
                             leading-relaxed
                             text-slate-600"
                >
                  This preview shows available
                  analytics datasets, reporting dates
                  and report sections. Detailed report
                  contents and file generation require
                  additional authorization.
                </p>
              </div>
            </div>
          )}

          {/* SECTION 16 - Data Unavailable Warning */}

          {!preview.data_available && (
            <div
              role="alert"
              className="flex items-start
                         gap-2 rounded-lg
                         border border-amber-200
                         bg-amber-50 p-3"
            >
              <AlertTriangle
                size={18}
                className="shrink-0 text-amber-600"
                aria-hidden="true"
              />

              <div>
                <p
                  className="text-sm font-medium
                             text-amber-800"
                >
                  Report data is unavailable
                </p>

                <p
                  className="mt-1 text-xs
                             leading-relaxed
                             text-amber-700"
                >
                  No reportable data is currently
                  available for this configuration.
                  Report generation is disabled.
                </p>
              </div>
            </div>
          )}

          {/* SECTION 17 - Report Options */}

          <div>
            <h3
              className="mb-2 text-sm
                         font-semibold
                         text-slate-900"
            >
              Report options
            </h3>

            <div
              className="grid grid-cols-1
                         gap-2 sm:grid-cols-3"
            >
              {[
                {
                  label: "Charts",
                  included:
                    preview.configuration.include_charts,
                },
                {
                  label: "Recommendations",
                  included:
                    preview.configuration.include_recommendations,
                },
                {
                  label: "Methodology",
                  included:
                    preview.configuration.include_methodology,
                },
              ].map((option) => (
                <div
                  key={option.label}
                  className="flex items-center
                             justify-between gap-2
                             rounded-md border
                             border-slate-200 p-2.5"
                >
                  <span className="text-xs text-slate-700">
                    {option.label}
                  </span>

                  <span
                    className={[
                      "text-xs font-medium",

                      option.included
                        ? "text-teal-700"
                        : "text-slate-400",
                    ].join(" ")}
                  >
                    {option.included
                      ? "Requested"
                      : "Excluded"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 18 - Report Sections */}

          <div>
            <div
              className="mb-3 flex
                         flex-wrap items-center
                         justify-between gap-2"
            >
              <h3
                className="text-sm font-semibold
                           text-slate-900"
              >
                Report sections
              </h3>

              <span className="text-xs text-slate-500">
                {availableSections} of{" "}
                {preview.sections.length} available
              </span>
            </div>

            {preview.sections.length === 0 ? (
              <p
                className="rounded-md bg-slate-50
                           p-3 text-xs text-slate-500"
              >
                No report sections were returned.
              </p>
            ) : (
              <div className="space-y-2">
                {preview.sections.map((section) => (
                  <div
                    key={section.section_id}
                    className="flex items-start
                               justify-between
                               gap-3 rounded-lg
                               border border-slate-200
                               p-3"
                  >
                    <div
                      className="flex min-w-0
                                 items-start gap-2"
                    >
                      {section.data_available ? (
                        <CheckCircle2
                          size={17}
                          className="mt-0.5 shrink-0
                                     text-teal-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          size={17}
                          className="mt-0.5 shrink-0
                                     text-amber-500"
                          aria-hidden="true"
                        />
                      )}

                      <div className="min-w-0">
                        <p
                          className="break-words
                                     text-sm font-medium
                                     text-slate-800"
                        >
                          {section.title}
                        </p>

                        <p
                          className="mt-1 break-words
                                     text-xs leading-relaxed
                                     text-slate-500"
                        >
                          {section.description}
                        </p>
                      </div>
                    </div>

                    <AvailabilityBadge
                      available={
                        section.data_available
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 19 - Dataset Availability */}

          <div>
            <div
              className="mb-3 flex flex-wrap
                         items-center justify-between
                         gap-2"
            >
              <div className="flex items-center gap-2">

                <Database
                  size={16}
                  className="text-teal-600"
                  aria-hidden="true"
                />

                <h3
                  className="text-sm font-semibold
                             text-slate-900"
                >
                  Dataset availability
                </h3>
              </div>

              <span className="text-xs text-slate-500">
                {availableDatasets} of{" "}
                {preview.datasets.length} available
              </span>
            </div>

            {preview.datasets.length === 0 ? (
              <p
                className="rounded-md bg-slate-50
                           p-3 text-xs text-slate-500"
              >
                No dataset metadata was returned.
              </p>
            ) : (
              <div className="space-y-3">

                {preview.datasets.map(
                  (dataset, index) => (
                    <div
                      key={
                        `${dataset.dataset_name}-${index}`
                      }
                      className="rounded-lg border
                                 border-slate-200 p-3"
                    >
                      <div
                        className="flex flex-wrap
                                   items-center
                                   justify-between gap-2"
                      >
                        <p
                          className="text-sm font-medium
                                     text-slate-800"
                        >
                          {dataset.dataset_name}
                        </p>

                        <AvailabilityBadge
                          available={
                            dataset.data_available
                          }
                        />
                      </div>

                      <dl
                        className="mt-3 grid grid-cols-1
                                   gap-3 sm:grid-cols-3"
                      >
                        <div>
                          <dt
                            className="flex items-center
                                       gap-1 text-xs
                                       text-slate-500"
                          >
                            <CalendarDays
                              size={13}
                              aria-hidden="true"
                            />

                            Latest data date
                          </dt>

                          <dd
                            className="mt-1 text-xs
                                       font-medium
                                       text-slate-800"
                          >
                            {formatDate(
                              dataset.latest_data_date,
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs text-slate-500">
                            Reporting window
                          </dt>

                          <dd
                            className="mt-1 text-xs
                                       font-medium
                                       text-slate-800"
                          >
                            {formatReportingWindow(
                              dataset,
                            )}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-xs text-slate-500">
                            Observed days
                          </dt>

                          <dd
                            className="mt-1 text-xs
                                       font-medium
                                       text-slate-800"
                          >
                            {dataset.observed_days ??
                              "Unavailable"}
                          </dd>
                        </div>
                      </dl>

                      {dataset.source_limitations.length > 0 && (
                        <div
                          className="mt-3 rounded-md
                                     bg-slate-50 p-2.5"
                        >
                          <p
                            className="mb-1 text-xs
                                       font-medium
                                       text-slate-700"
                          >
                            Dataset limitations
                          </p>

                          <ul
                            className="list-disc space-y-1
                                       pl-4 text-xs
                                       leading-relaxed
                                       text-slate-600"
                          >
                            {dataset.source_limitations.map(
                              (limitation, i) => (
                                <li
                                  key={`${i}-${limitation}`}
                                  className="break-words"
                                >
                                  {limitation}
                                </li>
                              ),
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>
            )}
          </div>

          {/* SECTION 20 - Report Source Limitations */}

          {preview.source_limitations.length > 0 && (
            <div
              className="rounded-lg border
                         border-blue-100
                         bg-blue-50 p-3"
            >
              <div className="mb-2 flex items-center gap-2">

                <Info
                  size={17}
                  className="shrink-0 text-blue-600"
                  aria-hidden="true"
                />

                <h3
                  className="text-sm font-semibold
                             text-blue-900"
                >
                  Source limitations
                </h3>
              </div>

              <ul
                className="list-disc space-y-1.5
                           pl-5 text-xs
                           leading-relaxed
                           text-blue-800"
              >
                {preview.source_limitations.map(
                  (limitation, index) => (
                    <li
                      key={`${index}-${limitation}`}
                      className="break-words"
                    >
                      {limitation}
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}

          {/* SECTION 21 - Preview Footer */}

          <div
            className="flex flex-wrap items-center
                       justify-end gap-2
                       border-t border-slate-200 pt-4"
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isGenerating}
              className="rounded-md border
                         border-slate-300
                         bg-white px-4 py-2
                         text-sm font-medium
                         text-slate-700
                         hover:bg-slate-50
                         focus-visible:outline-none
                         focus-visible:ring-2
                         focus-visible:ring-teal-600
                         disabled:opacity-50"
            >
              Close preview
            </button>

            <button
              type="button"
              disabled={!generationAllowed}
              title={
                !canGenerate
                  ? "Report generation requires authorization"
                  : !preview.data_available
                    ? "Report data is unavailable"
                    : "Generate report"
              }
              onClick={handleGenerate}
              className="inline-flex items-center
                         justify-center gap-2
                         rounded-md bg-teal-600
                         px-4 py-2 text-sm
                         font-medium text-white
                         hover:bg-teal-700
                         focus-visible:outline-none
                         focus-visible:ring-2
                         focus-visible:ring-teal-600
                         focus-visible:ring-offset-2
                         disabled:cursor-not-allowed
                         disabled:opacity-50"
            >
              {isGenerating ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <FileText
                  size={16}
                  aria-hidden="true"
                />
              )}

              {isGenerating
                ? "Generating..."
                : `Generate ${
                    FORMAT_LABELS[
                      preview.configuration.format
                    ]
                  }`}
            </button>
          </div>

        </div>
      )}
    </section>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Independent generation permission.
   - Generation disabled by default.
   - Backend-driven report preview.
   - Existing TypeScript contracts preserved.
   - Report configuration summary.
   - Report section availability.
   - Dataset-specific reporting windows.
   - Dataset-specific source limitations.
   - Report-level source limitations.
   - IST timestamp presentation.
   - Date-only values preserve reporting dates.
   - Missing values displayed as unavailable.
   - Zero observed days preserved.
   - Loading, error and empty states.
   - Preview-only information message.
   - Generation requires explicit authorization.
   - Generation disabled when data is unavailable.
   - No fabricated analytics metrics.
   - No direct API calls.
   - Backend authorization remains authoritative.
   - Existing dashboard design preserved.

   ============================================================ */