import {
  Download,
  FileText,
  FileSpreadsheet,
  Table2,
  Loader2,
} from "lucide-react";

import {
  REPORT_TEMPLATES,
  PRODUCT_LABELS,
  PERIOD_LABELS,
  FORMAT_LABELS,
  canIncludeRecommendations,
} from "../reportExports.config";

import {
  reportExportRequestSchema,
} from "../reportExports.schema";

import type {
  ReportExportRequest,
  ReportFormat,
  ReportPeriod,
  ReportProduct,
} from "../reportExports.types";

/* ============================================================
   SECTION 01 - Component Properties
   ============================================================ */

interface ReportConfigurationProps {
  configuration: ReportExportRequest;

  onConfigurationChange: (
    configuration: ReportExportRequest,
  ) => void;

  onPreview: () => void;

  onGenerate: () => void;

  canPreview?: boolean;

  canGenerate?: boolean;

  canViewRecommendations?: boolean;

  reportingSummary?: string | null;

  isPreviewing?: boolean;

  isGenerating?: boolean;

  disabled?: boolean;
}

/* ============================================================
   SECTION 02 - Configuration Update Contract
   ============================================================ */

interface ConfigurationChanges {
  product?: ReportProduct;
  period_code?: ReportPeriod;
  format?: ReportFormat;
  include_charts?: boolean;
  include_recommendations?: boolean;
  include_methodology?: boolean;
}

/* ============================================================
   SECTION 03 - Export Format Configuration
   ============================================================ */

const FORMAT_OPTIONS = [
  {
    id: "pdf",
    icon: FileText,
  },
  {
    id: "xlsx",
    icon: Table2,
  },
  {
    id: "csv",
    icon: FileSpreadsheet,
  },
] as const;

/* ============================================================
   SECTION 04 - Shared Control Styles
   ============================================================ */

const SELECT_CLASS = [
  "w-full rounded-md border border-slate-300",
  "bg-white px-3 py-2 text-sm text-slate-700",
  "outline-none transition-colors",
  "focus:border-teal-600",
  "focus:ring-2 focus:ring-teal-600/20",
  "disabled:cursor-not-allowed",
  "disabled:bg-slate-50",
  "disabled:text-slate-500",
].join(" ");

const CHECKBOX_CLASS = [
  "h-4 w-4 shrink-0 rounded",
  "accent-teal-600",
  "focus-visible:ring-2",
  "focus-visible:ring-teal-600",
  "disabled:cursor-not-allowed",
  "disabled:opacity-50",
].join(" ");

/* ============================================================
   SECTION 05 - Report Configuration Component
   ============================================================ */

export default function ReportConfiguration({
  configuration,
  onConfigurationChange,
  onPreview,
  onGenerate,
  canPreview = false,
  canGenerate = false,
  canViewRecommendations = false,
  reportingSummary = null,
  isPreviewing = false,
  isGenerating = false,
  disabled = false,
}: ReportConfigurationProps) {

  /* ----------------------------------------------------------
     SECTION 06 - Current Template Configuration
     ---------------------------------------------------------- */

  const template =
    REPORT_TEMPLATES[configuration.template];

  const isCsv =
    configuration.format === "csv";

  /* ----------------------------------------------------------
     SECTION 07 - Independent Operation Permissions
     ---------------------------------------------------------- */

  const canConfigure =
    canPreview || canGenerate;

  const isBusy =
    disabled ||
    isPreviewing ||
    isGenerating;

  const controlsDisabled =
    isBusy || !canConfigure;

  const recommendationsAllowed =
    canGenerate &&
    canIncludeRecommendations(
      configuration,
      canViewRecommendations,
    );

  const isConfigurationValid =
    reportExportRequestSchema.safeParse(
      configuration,
    ).success &&
    (
      !configuration.include_recommendations ||
      recommendationsAllowed
    );

  const previewDisabled =
    isBusy ||
    !canPreview ||
    !isConfigurationValid;

  const generateDisabled =
    isBusy ||
    !canGenerate ||
    !isConfigurationValid;

  /* ----------------------------------------------------------
     SECTION 08 - Safe Configuration Updates
     ---------------------------------------------------------- */

  function updateConfiguration(
    changes: ConfigurationChanges,
  ): void {

    if (controlsDisabled) {
      return;
    }

    const candidate = {
      ...configuration,
      ...changes,
    };

    const csvSelected =
      candidate.format === "csv";

    const allowRecommendations =
      canGenerate &&
      canIncludeRecommendations(
        {
          template: candidate.template,
          format: candidate.format,
          period_code: candidate.period_code,
        },
        canViewRecommendations,
      );

    const normalizedCandidate = {
      ...candidate,

      include_charts:
        csvSelected
          ? false
          : candidate.include_charts,

      include_recommendations:
        csvSelected || !allowRecommendations
          ? false
          : candidate.include_recommendations,

      include_methodology:
        csvSelected
          ? false
          : candidate.include_methodology,
    };

    const result =
      reportExportRequestSchema.safeParse(
        normalizedCandidate,
      );

    if (result.success) {

      onConfigurationChange(
        result.data,
      );
    }
  }

  /* ----------------------------------------------------------
     SECTION 09 - Product Selection
     ---------------------------------------------------------- */

  function handleProductChange(
    value: string,
  ): void {

    if (controlsDisabled) {
      return;
    }

    const product =
      template.products.find(
        (item) => item === value,
      );

    if (product === undefined) {
      return;
    }

    updateConfiguration({
      product,
    });
  }

  /* ----------------------------------------------------------
     SECTION 10 - Reporting Period Selection
     ---------------------------------------------------------- */

  function handlePeriodChange(
    value: string,
  ): void {

    if (controlsDisabled) {
      return;
    }

    const period =
      template.periods.find(
        (item) => item === value,
      );

    if (period === undefined) {
      return;
    }

    updateConfiguration({
      period_code: period,
    });
  }

  /* ----------------------------------------------------------
     SECTION 11 - Export Format Selection
     ---------------------------------------------------------- */

  function handleFormatChange(
    format: ReportFormat,
  ): void {

    if (
      controlsDisabled ||
      !template.formats.includes(format) ||
      configuration.format === format
    ) {
      return;
    }

    updateConfiguration({
      format,
    });
  }

  /* ----------------------------------------------------------
     SECTION 12 - Preview Handler
     ---------------------------------------------------------- */

  function handlePreview(): void {

    if (previewDisabled) {
      return;
    }

    onPreview();
  }

  /* ----------------------------------------------------------
     SECTION 13 - Generate Handler
     ---------------------------------------------------------- */

  function handleGenerate(): void {

    if (generateDisabled) {
      return;
    }

    onGenerate();
  }

  /* ==========================================================
     SECTION 14 - Configuration Panel
     ========================================================== */

  return (
    <section
      aria-labelledby="report-configuration-heading"
      aria-busy={isPreviewing || isGenerating}
      className="flex h-full min-w-0 flex-col
                 rounded-xl border border-slate-200
                 bg-white p-4 shadow-sm"
    >
      <h2
        id="report-configuration-heading"
        className="mb-4 text-base font-semibold
                   text-slate-900"
      >
        Configure export
      </h2>

      <div className="flex flex-1 flex-col gap-4">

        {/* SECTION 15 - Product Dropdown */}

        <div className="space-y-1.5">

          <label
            htmlFor="report-export-product"
            className="block text-sm font-medium
                       text-slate-800"
          >
            Product
          </label>

          <select
            id="report-export-product"
            value={configuration.product}
            disabled={
              controlsDisabled ||
              template.products.length === 1
            }
            onChange={(event) =>
              handleProductChange(
                event.target.value,
              )
            }
            className={SELECT_CLASS}
          >
            {template.products.map((product) => (
              <option
                key={product}
                value={product}
              >
                {PRODUCT_LABELS[product]}
              </option>
            ))}
          </select>

        </div>

        {/* SECTION 16 - Reporting Period */}

        <div className="space-y-1.5">

          <label
            htmlFor="report-export-period"
            className="block text-sm font-medium
                       text-slate-800"
          >
            Reporting period
          </label>

          <select
            id="report-export-period"
            value={configuration.period_code}
            disabled={
              controlsDisabled ||
              template.periods.length === 1
            }
            onChange={(event) =>
              handlePeriodChange(
                event.target.value,
              )
            }
            className={SELECT_CLASS}
          >
            {template.periods.map((period) => (
              <option
                key={period}
                value={period}
              >
                {PERIOD_LABELS[period]}
              </option>
            ))}
          </select>

          {reportingSummary && (
            <p
              className="text-xs leading-relaxed
                         text-slate-500"
            >
              {reportingSummary}
            </p>
          )}

        </div>

        {/* SECTION 17 - Export Format Selector */}

        <fieldset className="min-w-0">

          <legend
            className="mb-1.5 text-sm font-medium
                       text-slate-800"
          >
            Format
          </legend>

          <div
            className="grid grid-cols-3 overflow-hidden
                       rounded-md border border-slate-300"
          >
            {FORMAT_OPTIONS.map(
              ({ id, icon: Icon }, index) => {

                const supported =
                  template.formats.includes(id);

                const selected =
                  configuration.format === id;

                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    disabled={
                      controlsDisabled ||
                      !supported
                    }
                    title={
                      supported
                        ? FORMAT_LABELS[id]
                        : "Unavailable for this template"
                    }
                    onClick={() =>
                      handleFormatChange(id)
                    }
                    className={[
                      "flex min-w-0 items-center",
                      "justify-center gap-1.5",
                      "px-2 py-2 text-xs font-medium",
                      "transition-colors",
                      "focus-visible:outline-none",
                      "focus-visible:ring-2",
                      "focus-visible:ring-inset",
                      "focus-visible:ring-teal-600",

                      index > 0
                        ? "border-l border-slate-300"
                        : "",

                      selected
                        ? "bg-teal-600 text-white"
                        : supported
                          ? [
                              "bg-white text-slate-700",
                              "hover:bg-slate-50",
                            ].join(" ")
                          : [
                              "cursor-not-allowed",
                              "bg-slate-100",
                              "text-slate-400",
                            ].join(" "),

                      controlsDisabled
                        ? "cursor-not-allowed opacity-70"
                        : "",
                    ].join(" ")}
                  >
                    <Icon
                      size={15}
                      className="shrink-0"
                      aria-hidden="true"
                    />

                    <span>
                      {FORMAT_LABELS[id]}
                    </span>

                  </button>
                );
              },
            )}
          </div>

        </fieldset>

        {/* SECTION 18 - Report Inclusion Options */}

        <fieldset
          disabled={controlsDisabled}
          className="space-y-2"
        >
          <legend className="sr-only">
            Report inclusion options
          </legend>

          {/* Include charts */}

          <label
            className={[
              "flex items-center gap-2",
              "text-sm",
              isCsv
                ? "text-slate-400"
                : "text-slate-700",
            ].join(" ")}
          >
            <input
              type="checkbox"
              checked={
                !isCsv &&
                configuration.include_charts
              }
              disabled={
                isCsv ||
                controlsDisabled
              }
              onChange={(event) =>
                updateConfiguration({
                  include_charts:
                    event.target.checked,
                })
              }
              className={CHECKBOX_CLASS}
            />

            <span>Include charts</span>

          </label>

          {/* Include recommendations */}

          <label
            className={[
              "flex items-center gap-2",
              "text-sm",
              recommendationsAllowed
                ? "text-slate-700"
                : "text-slate-400",
            ].join(" ")}
          >
            <input
              type="checkbox"
              checked={
                recommendationsAllowed &&
                configuration.include_recommendations
              }
              disabled={
                controlsDisabled ||
                !recommendationsAllowed
              }
              onChange={(event) =>
                updateConfiguration({
                  include_recommendations:
                    event.target.checked,
                })
              }
              className={CHECKBOX_CLASS}
            />

            <span>
              Include recommendations
            </span>

          </label>

          {/* Include methodology */}

          <label
            className={[
              "flex items-center gap-2",
              "text-sm",
              isCsv
                ? "text-slate-400"
                : "text-slate-700",
            ].join(" ")}
          >
            <input
              type="checkbox"
              checked={
                !isCsv &&
                configuration.include_methodology
              }
              disabled={
                isCsv ||
                controlsDisabled
              }
              onChange={(event) =>
                updateConfiguration({
                  include_methodology:
                    event.target.checked,
                })
              }
              className={CHECKBOX_CLASS}
            />

            <span>Include methodology</span>

          </label>

        </fieldset>

        {/* SECTION 19 - Configuration Information */}

        {isCsv && (
          <p
            className="rounded-md bg-slate-50
                       px-3 py-2 text-xs
                       leading-relaxed text-slate-600"
          >
            CSV exports contain tabular data only.
            Charts, recommendations and methodology
            are unavailable.
          </p>
        )}

        {!isCsv && !recommendationsAllowed && (
          <p
            className="text-xs leading-relaxed
                       text-slate-500"
          >
            {!canGenerate || !canViewRecommendations
              ? "Recommendations require additional permissions."
              : "Recommendations are unavailable for this report configuration."}
          </p>
        )}

        {canPreview && !canGenerate && (
          <p
            role="status"
            className="rounded-md bg-slate-50
                       px-3 py-2 text-xs
                       leading-relaxed text-slate-600"
          >
            Preview mode: review available analytics
            datasets and reporting dates. Report file
            generation requires additional authorization.
          </p>
        )}

        {!isConfigurationValid && (
          <p
            role="alert"
            className="rounded-md border
                       border-amber-200 bg-amber-50
                       px-3 py-2 text-xs
                       text-amber-800"
          >
            The selected report configuration
            is unavailable. Please review
            your selections.
          </p>
        )}

        {/* SECTION 20 - Independent Report Actions */}

        <div
          className="mt-auto grid grid-cols-1
                     gap-2 pt-2 sm:grid-cols-2"
        >

          {/* Preview Button */}

          <button
            type="button"
            disabled={previewDisabled}
            title={
              canPreview
                ? "Preview available report data"
                : "Report preview is unavailable"
            }
            onClick={handlePreview}
            className="flex min-h-10 items-center
                       justify-center gap-2 rounded-md
                       border border-slate-400
                       bg-white px-3 py-2
                       text-sm font-medium
                       text-slate-700
                       transition-colors
                       hover:bg-slate-50
                       focus-visible:outline-none
                       focus-visible:ring-2
                       focus-visible:ring-teal-600
                       disabled:cursor-not-allowed
                       disabled:opacity-50"
          >
            {isPreviewing && (
              <Loader2
                size={16}
                className="animate-spin"
                aria-hidden="true"
              />
            )}

            {isPreviewing
              ? "Previewing..."
              : "Preview"}

          </button>

          {/* Generate Button */}

          <button
            type="button"
            disabled={generateDisabled}
            title={
              canGenerate
                ? "Generate report"
                : "Report generation requires authorization"
            }
            onClick={handleGenerate}
            className="flex min-h-10 items-center
                       justify-center gap-2 rounded-md
                       bg-teal-600 px-3 py-2
                       text-sm font-medium text-white
                       transition-colors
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
                className="shrink-0 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Download
                size={16}
                className="shrink-0"
                aria-hidden="true"
              />
            )}

            <span>
              {isGenerating
                ? "Generating..."
                : `Generate ${
                    FORMAT_LABELS[
                      configuration.format
                    ]
                  }`}
            </span>

          </button>

        </div>

      </div>

    </section>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Independent preview and generation permissions.
   - Both permissions disabled by default.
   - Preview-only configuration supported.
   - Preview and Generate buttons independently controlled.
   - Strict discriminated union contracts preserved.
   - Readonly request properties preserved.
   - No direct mutation of request objects.
   - Zod validation before parent state updates.
   - No unsafe type assertions.
   - No use of any.
   - Template-specific product selection.
   - Template-specific reporting periods.
   - Unsupported export formats disabled.
   - CSV inclusion restrictions enforced.
   - Recommendations require full export access.
   - Existing loading states preserved.
   - Existing dashboard layout preserved.
   - No fabricated reporting data.
   - Backend authorization remains authoritative.
   - Microsoft Entra login remains separate.

   ============================================================ */