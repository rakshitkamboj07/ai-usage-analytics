import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  ShieldCheck,
  X,
} from "lucide-react";

import ReportTemplates from "./components/ReportTemplates";
import ReportConfiguration from "./components/ReportConfiguration";
import ReportPreview from "./components/ReportPreview";
import ExportHistory from "./components/ExportHistory";

import useReportExports from "./useReportExports";

/* ============================================================
   SECTION 01 - Page Permissions
   ============================================================ */

interface ReportExportsProps {
  enabled?: boolean;

  previewEnabled?: boolean;

  canViewRecommendations?: boolean;
}

/* ============================================================
   SECTION 02 - Report Exports Page
   ============================================================ */

export default function ReportExports({
  enabled = false,
  previewEnabled = false,
  canViewRecommendations = false,
}: ReportExportsProps) {

  const reports = useReportExports({
    enabled,
    previewEnabled,
    canViewRecommendations,
  });

  /* ==========================================================
     SECTION 03 - Page Layout
     ========================================================== */

  return (
    <main
      className="min-w-0 space-y-5"
      aria-labelledby="report-exports-heading"
    >

      {/* SECTION 04 - Page Header */}

      <header className="space-y-3">

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2
                     text-xs text-slate-500"
        >
          <span>Administration</span>

          <span aria-hidden="true">/</span>

          <span className="font-medium text-slate-700">
            Report Exports
          </span>
        </nav>

        <div className="flex items-start gap-3">

          <div
            className="flex h-11 w-11 shrink-0
                       items-center justify-center
                       rounded-xl bg-teal-50
                       text-teal-700"
          >
            <FileDown
              size={24}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </div>

          <div>

            <h1
              id="report-exports-heading"
              className="text-2xl font-semibold
                         tracking-tight text-slate-900"
            >
              Report Exports
            </h1>

            <p
              className="mt-1 text-sm
                         leading-relaxed text-slate-500"
            >
              Choose a report template, configure
              your export, preview the contents
              and download your report.
            </p>

          </div>

        </div>

      </header>

      {/* SECTION 05 - Access Unavailable */}

      {!reports.canPreview && (
        <div
          role="status"
          className="flex items-start gap-3
                     rounded-lg border
                     border-slate-200
                     bg-slate-50 p-4"
        >

          <ShieldCheck
            size={20}
            className="shrink-0 text-slate-600"
            aria-hidden="true"
          />

          <div>

            <p className="text-sm font-semibold text-slate-800">
              Report exports unavailable
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Report operations require an authorized
              session and approved report configuration.
            </p>

          </div>

        </div>
      )}

      {/* SECTION 06 - Restricted Preview Mode */}

      {reports.isPreviewOnly && (
        <div
          role="status"
          className="flex items-start gap-3
                     rounded-lg border
                     border-teal-100
                     bg-teal-50 p-3"
        >

          <ShieldCheck
            size={20}
            className="shrink-0 text-teal-700"
            aria-hidden="true"
          />

          <div>

            <p className="text-sm font-semibold text-teal-800">
              Real-data report preview
            </p>

            <p className="mt-1 text-xs leading-relaxed text-teal-700">
              Review available analytics datasets
              and reporting dates from the existing
              backend. Report generation, recommendations
              and download operations require
              additional authorization.
            </p>

          </div>

        </div>
      )}

      {/* SECTION 07 - Operation Error */}

      {reports.operationError && (
        <div
          role="alert"
          className="flex items-start gap-3
                     rounded-lg border
                     border-red-200
                     bg-red-50 p-3"
        >

          <AlertCircle
            size={19}
            className="shrink-0 text-red-600"
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">

            <p className="text-sm font-medium text-red-800">
              Report operation unsuccessful
            </p>

            <p className="mt-1 break-words text-xs text-red-700">
              {reports.operationError}
            </p>

          </div>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={reports.clearMessages}
            className="rounded p-1 text-red-600
                       hover:bg-red-100
                       focus-visible:outline-none
                       focus-visible:ring-2
                       focus-visible:ring-red-600"
          >
            <X size={17} aria-hidden="true" />
          </button>

        </div>
      )}

      {/* SECTION 08 - Success Message */}

      {reports.successMessage && (
        <div
          role="status"
          className="flex items-start gap-3
                     rounded-lg border
                     border-emerald-200
                     bg-emerald-50 p-3"
        >

          <CheckCircle2
            size={19}
            className="shrink-0 text-emerald-600"
            aria-hidden="true"
          />

          <p
            className="min-w-0 flex-1
                       break-words text-sm
                       text-emerald-800"
          >
            {reports.successMessage}
          </p>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={reports.clearMessages}
            className="rounded p-1 text-emerald-700
                       hover:bg-emerald-100
                       focus-visible:outline-none
                       focus-visible:ring-2
                       focus-visible:ring-emerald-600"
          >
            <X size={17} aria-hidden="true" />
          </button>

        </div>
      )}

      {/* ======================================================
          SECTION 09 - Main Two-Panel Layout
          ====================================================== */}

      <div
        className="grid grid-cols-1
                   items-stretch gap-5
                   xl:grid-cols-[1.15fr_1fr]"
      >

        {/* Report Templates */}

        <ReportTemplates
          selectedTemplate={
            reports.selectedTemplate
          }
          onTemplateChange={
            reports.selectTemplate
          }
          disabled={
            !reports.canPreview ||
            reports.isBusy
          }
        />

        {/* Report Configuration */}

        <ReportConfiguration
          configuration={
            reports.configuration
          }
          onConfigurationChange={
            reports.updateConfiguration
          }
          onPreview={() => {
            void reports.requestPreview();
          }}
          onGenerate={() => {
            void reports.generateReport();
          }}
          canPreview={
            reports.canPreview
          }
          canGenerate={
            reports.canGenerate
          }
          canViewRecommendations={
            reports.canViewRecommendations
          }
          reportingSummary={null}
          isPreviewing={
            reports.isPreviewing
          }
          isGenerating={
            reports.isGenerating
          }
          disabled={
            !reports.canPreview ||
            reports.isDownloading
          }
        />

      </div>

      {/* ======================================================
          SECTION 10 - Real-Data Report Preview
          ====================================================== */}

      {reports.canPreview &&
        reports.isPreviewOpen && (

        <ReportPreview
          preview={
            reports.preview
          }
          isLoading={
            reports.isPreviewing
          }
          error={
            reports.previewError
          }
          onClose={
            reports.closePreview
          }
          onGenerate={() => {
            void reports.generateReport();
          }}
          canGenerate={
            reports.canGenerate
          }
          isGenerating={
            reports.isGenerating
          }
          disabled={
            !reports.canPreview ||
            reports.isDownloading
          }
        />

      )}

      {/* ======================================================
          SECTION 11 - Recent Exports

          History remains restricted during local preview.
          ====================================================== */}

      <ExportHistory
        history={
          reports.canAccessHistory
            ? reports.history
            : null
        }
        isLoading={
          reports.canAccessHistory &&
          reports.isHistoryLoading
        }
        isRefreshing={
          reports.canAccessHistory &&
          reports.isHistoryRefreshing
        }
        error={
          reports.canAccessHistory
            ? reports.historyError
            : null
        }
        downloadingExportId={
          reports.downloadingExportId
        }
        disabled={
          !reports.canAccessHistory ||
          reports.isBusy
        }
        onDownload={(record) => {

          if (reports.canDownload) {

            void reports.downloadReport(record);
          }
        }}
        onRegenerate={(record) => {

          if (reports.canGenerate) {

            void reports.regenerateReport(record);
          }
        }}
        onPageChange={
          reports.changeHistoryPage
        }
        onClearHistory={reports.clearHistory}
        isClearingHistory={reports.isClearingHistory}
        onRefresh={() => {

          if (reports.canAccessHistory) {

            void reports.refreshHistory();
          }
        }}
      />

    </main>
  );
}

/* ============================================================
   IMPLEMENTATION NOTES

   - Independent preview and full export permissions.
   - Real-data preview integration.
   - Preview-only template selection.
   - Preview-only report configuration.
   - Independent Preview and Generate buttons.
   - Recommendations remain permission-restricted.
   - Export history remains restricted.
   - Download and regeneration remain restricted.
   - Existing server-side filtering preserved.
   - Existing dashboard layout preserved.
   - Existing report components reused.
   - No fabricated analytics data.
   - No direct API calls from the page.
   - No administrator impersonation.
   - Backend authorization remains authoritative.
   - Microsoft Entra login remains separate.

   ============================================================ */