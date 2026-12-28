import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  defaultReportRequest,
  canIncludeRecommendations,
} from "./reportExports.config";

import {
  reportExportRequestSchema,
} from "./reportExports.schema";

import {
  reportExportsApi,
} from "./reportExportsApi";

import type {
  ReportExportHistoryFilters,
} from "./reportExportsApi";

import {
  normalizeApiError,
} from "../../services/apiClient";

import type {
  ReportTemplate,
  ReportExportRequest,
  ReportPreviewResponse,
  ReportExportRecord,
  ReportExportHistory,
} from "./reportExports.types";

/* ============================================================
   SECTION 01 - Hook Permissions
   ============================================================ */

interface UseReportExportsOptions {
  enabled?: boolean;

  previewEnabled?: boolean;

  canViewRecommendations?: boolean;
}

type Operation =
  | "preview"
  | "generate"
  | "clear-history"
  | "download";

const DEFAULT_HISTORY_FILTERS:
  ReportExportHistoryFilters = {
    page: 1,
    pageSize: 10,
    search: "",
    status: "all",
    format: "all",
  };

/* ============================================================
   SECTION 02 - Configuration Validation
   ============================================================ */

function validateConfiguration(
  configuration: ReportExportRequest,
  recommendationsAllowed: boolean,
): ReportExportRequest {

  const candidate = {
    ...configuration,

    include_recommendations:
      configuration.include_recommendations &&
      canIncludeRecommendations(
        configuration,
        recommendationsAllowed,
      ),
  };

  const result =
    reportExportRequestSchema.safeParse(
      candidate,
    );

  if (!result.success) {
    throw new Error(
      "Invalid report configuration.",
    );
  }

  return result.data;
}

/* ============================================================
   SECTION 03 - Main Report Exports Hook
   ============================================================ */

export function useReportExports({
  enabled = false,
  previewEnabled = false,
  canViewRecommendations = false,
}: UseReportExportsOptions = {}) {

  /* ----------------------------------------------------------
     SECTION 04 - Effective Permissions
     ---------------------------------------------------------- */

  const canPreview =
    enabled || previewEnabled;

  const canGenerate = enabled;

  const canAccessHistory = enabled;

  const canDownload = enabled;

  const recommendationsAllowed =
    enabled && canViewRecommendations;

  /* ----------------------------------------------------------
     SECTION 05 - Configuration State
     ---------------------------------------------------------- */

  const [configuration, setConfiguration] =
    useState<ReportExportRequest>(() =>
      validateConfiguration(
        defaultReportRequest(
          "executive_summary",
        ),
        recommendationsAllowed,
      ),
    );

  /* ----------------------------------------------------------
     SECTION 06 - Preview State
     ---------------------------------------------------------- */

  const [preview, setPreview] =
    useState<ReportPreviewResponse | null>(
      null,
    );

  const [isPreviewOpen, setIsPreviewOpen] =
    useState(false);

  const [previewError, setPreviewError] =
    useState<string | null>(null);

  /* ----------------------------------------------------------
     SECTION 07 - Export History State
     ---------------------------------------------------------- */

  const [history, setHistory] =
    useState<ReportExportHistory | null>(
      null,
    );

  const [historyFilters, setHistoryFilters] =
    useState<ReportExportHistoryFilters>(
      DEFAULT_HISTORY_FILTERS,
    );

  const [isHistoryLoading, setIsHistoryLoading] =
    useState(false);

  const [isHistoryRefreshing, setIsHistoryRefreshing] =
    useState(false);

  const [historyError, setHistoryError] =
    useState<string | null>(null);

  /* ----------------------------------------------------------
     SECTION 08 - Operation State
     ---------------------------------------------------------- */

  const [operation, setOperation] =
    useState<Operation | null>(null);

  const [operationError, setOperationError] =
    useState<string | null>(null);

  const [successMessage, setSuccessMessage] =
    useState<string | null>(null);

  const [latestExport, setLatestExport] =
    useState<ReportExportRecord | null>(
      null,
    );

  const [
    downloadingExportId,
    setDownloadingExportId,
  ] = useState<string | null>(null);

  /* ----------------------------------------------------------
     SECTION 09 - Request Lifecycle References
     ---------------------------------------------------------- */

  const mountedRef = useRef(false);

  const operationRef =
    useRef<Operation | null>(null);

  const operationControllerRef =
    useRef<AbortController | null>(null);

  const historyControllerRef =
    useRef<AbortController | null>(null);

  const configurationRef =
    useRef(configuration);

  const historyFiltersRef =
    useRef(historyFilters);

  const enabledRef =
    useRef(enabled);

  const previewEnabledRef =
    useRef(canPreview);

  const recommendationsRef =
    useRef(recommendationsAllowed);

  /* ----------------------------------------------------------
     SECTION 10 - Lifecycle Cleanup
     ---------------------------------------------------------- */

  useEffect(() => {

    mountedRef.current = true;

    return () => {

      mountedRef.current = false;

      operationControllerRef.current?.abort();

      historyControllerRef.current?.abort();

      operationControllerRef.current = null;

      historyControllerRef.current = null;

      operationRef.current = null;
    };

  }, []);

  /* ----------------------------------------------------------
     SECTION 11 - Clear Messages
     ---------------------------------------------------------- */

  const clearMessages = useCallback(() => {

    setOperationError(null);

    setSuccessMessage(null);

  }, []);

  /* ----------------------------------------------------------
     SECTION 12 - Preview Invalidation
     ---------------------------------------------------------- */

  const invalidatePreview = useCallback(() => {

    setPreview(null);

    setPreviewError(null);

    setIsPreviewOpen(false);

  }, []);

  /* ----------------------------------------------------------
     SECTION 13 - History Loading

     Full export access is required.
     Preview-only sessions cannot retrieve history.
     ---------------------------------------------------------- */

  const loadHistory = useCallback(
    async (
      filters: ReportExportHistoryFilters,
      refresh = false,
    ): Promise<void> => {

      if (
        !enabledRef.current ||
        !mountedRef.current
      ) {
        return;
      }

      historyControllerRef.current?.abort();

      const controller =
        new AbortController();

      historyControllerRef.current =
        controller;

      setHistoryError(null);

      setIsHistoryLoading(!refresh);

      setIsHistoryRefreshing(refresh);

      try {

        const result =
          await reportExportsApi.getExportHistory(
            filters,
            {
              signal: controller.signal,
            },
          );

        if (
          !mountedRef.current ||
          !enabledRef.current ||
          controller.signal.aborted ||
          historyControllerRef.current !==
            controller
        ) {
          return;
        }

        setHistory(result);

      } catch (error: unknown) {

        if (
          !mountedRef.current ||
          !enabledRef.current ||
          controller.signal.aborted ||
          historyControllerRef.current !==
            controller
        ) {
          return;
        }

        setHistoryError(
          normalizeApiError(error).message,
        );

        setHistory(null);

      } finally {

        if (
          mountedRef.current &&
          historyControllerRef.current ===
            controller
        ) {

          historyControllerRef.current =
            null;

          setIsHistoryLoading(false);

          setIsHistoryRefreshing(false);
        }
      }

    },
    [],
  );

  /* ----------------------------------------------------------
     SECTION 14 - Permission Changes
     ---------------------------------------------------------- */

  useEffect(() => {

    enabledRef.current = enabled;

    previewEnabledRef.current = canPreview;

    recommendationsRef.current =
      recommendationsAllowed;

    operationControllerRef.current?.abort();

    historyControllerRef.current?.abort();

    operationControllerRef.current = null;

    historyControllerRef.current = null;

    operationRef.current = null;

    setOperation(null);

    setDownloadingExportId(null);

    setIsHistoryLoading(false);

    setIsHistoryRefreshing(false);

    setHistory(null);

    setHistoryError(null);

    setLatestExport(null);

    clearMessages();

    invalidatePreview();

    const next = validateConfiguration(
      configurationRef.current,
      recommendationsAllowed,
    );

    configurationRef.current = next;

    setConfiguration(next);

    // Only full export access permits history.

    if (enabled) {

      void loadHistory(
        historyFiltersRef.current,
      );
    }

  }, [
    enabled,
    canPreview,
    recommendationsAllowed,
    clearMessages,
    invalidatePreview,
    loadHistory,
  ]);

  /* ----------------------------------------------------------
     SECTION 15 - Operation Authorization
     ---------------------------------------------------------- */

  const isOperationAllowed = useCallback(
    (
      requestedOperation: Operation,
    ): boolean => {

      if (requestedOperation === "preview") {

        return previewEnabledRef.current;
      }

      return enabledRef.current;

    },
    [],
  );

  /* ----------------------------------------------------------
     SECTION 16 - Operation Lock
     ---------------------------------------------------------- */

  const beginOperation = useCallback(
    (
      nextOperation: Operation,
    ): AbortController | null => {

      if (
        !mountedRef.current ||
        !isOperationAllowed(nextOperation) ||
        operationRef.current !== null
      ) {
        return null;
      }

      const controller =
        new AbortController();

      operationRef.current =
        nextOperation;

      operationControllerRef.current =
        controller;

      setOperation(nextOperation);

      clearMessages();

      return controller;

    },
    [
      clearMessages,
      isOperationAllowed,
    ],
  );

  const isCurrentOperation = useCallback(
    (
      controller: AbortController,
    ): boolean => {

      const currentOperation =
        operationRef.current;

      return (
        mountedRef.current &&

        currentOperation !== null &&

        isOperationAllowed(
          currentOperation,
        ) &&

        !controller.signal.aborted &&

        operationControllerRef.current ===
          controller
      );

    },
    [isOperationAllowed],
  );

  const finishOperation = useCallback(
    (
      controller: AbortController,
    ): void => {

      if (
        operationControllerRef.current !==
        controller
      ) {
        return;
      }

      operationControllerRef.current =
        null;

      operationRef.current = null;

      if (mountedRef.current) {

        setOperation(null);

        setDownloadingExportId(null);
      }

    },
    [],
  );

  /* ----------------------------------------------------------
     SECTION 17 - Configuration Updates

     Preview-only users can configure reports.
     ---------------------------------------------------------- */

  const updateConfiguration = useCallback(
    (
      nextConfiguration: ReportExportRequest,
    ): void => {

      if (
        !previewEnabledRef.current ||
        operationRef.current !== null
      ) {
        return;
      }

      try {

        const validated =
          validateConfiguration(
            nextConfiguration,
            recommendationsRef.current,
          );

        configurationRef.current =
          validated;

        setConfiguration(validated);

        invalidatePreview();

        clearMessages();

      } catch {

        setOperationError(
          "The selected report configuration is invalid.",
        );
      }

    },
    [
      invalidatePreview,
      clearMessages,
    ],
  );

  /* ----------------------------------------------------------
     SECTION 18 - Template Selection
     ---------------------------------------------------------- */

  const selectTemplate = useCallback(
    (
      template: ReportTemplate,
    ): void => {

      if (
        !previewEnabledRef.current ||
        operationRef.current !== null ||
        configurationRef.current.template ===
          template
      ) {
        return;
      }

      updateConfiguration(
        defaultReportRequest(template),
      );

    },
    [updateConfiguration],
  );

  /* ----------------------------------------------------------
     SECTION 19 - Real-Data Report Preview
     ---------------------------------------------------------- */

  const requestPreview = useCallback(
    async (): Promise<void> => {

      const controller =
        beginOperation("preview");

      if (!controller) {
        return;
      }

      setPreview(null);

      setPreviewError(null);

      setIsPreviewOpen(true);

      try {

        const validated =
          validateConfiguration(
            configurationRef.current,
            recommendationsRef.current,
          );

        const result =
          await reportExportsApi.previewReport(
            validated,
            {
              signal: controller.signal,
            },
          );

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        setPreview(result);

      } catch (error: unknown) {

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        setPreviewError(
          normalizeApiError(error).message,
        );

      } finally {

        finishOperation(controller);
      }

    },
    [
      beginOperation,
      isCurrentOperation,
      finishOperation,
    ],
  );

  /* ----------------------------------------------------------
     SECTION 20 - Close Preview
     ---------------------------------------------------------- */

  const closePreview = useCallback(() => {

    if (
      operationRef.current === "generate"
    ) {
      return;
    }

    if (
      operationRef.current === "preview"
    ) {

      const controller =
        operationControllerRef.current;

      controller?.abort();

      if (controller) {

        finishOperation(controller);
      }
    }

    invalidatePreview();

  }, [
    finishOperation,
    invalidatePreview,
  ]);

  /* ----------------------------------------------------------
     SECTION 21 - Refresh Export History
     ---------------------------------------------------------- */

  const clearHistory = useCallback(async (): Promise<boolean> => {
    const controller = beginOperation("clear-history");
    if (!controller) return false;

    try {
      const count = await reportExportsApi.clearExportHistory({
        signal: controller.signal,
      });
      if (!isCurrentOperation(controller)) return false;

      const next = { ...DEFAULT_HISTORY_FILTERS };
      historyFiltersRef.current = next;
      setHistoryFilters(next);
      setHistory(null);
      setLatestExport(null);
      setSuccessMessage(
        count === 0 ? "History was already empty." :
        count === 1 ? "Removed 1 report from Recent exports." :
        `Removed ${count} reports from Recent exports.`,
      );
      await loadHistory(next);
      return isCurrentOperation(controller);
    } catch {
      if (isCurrentOperation(controller)) {
        setOperationError(
          "Could not confirm that history was cleared. Check Recent exports before trying again.",
        );
        await loadHistory(historyFiltersRef.current, true);
      }
      return false;
    } finally {
      finishOperation(controller);
    }
  }, [beginOperation, finishOperation, isCurrentOperation, loadHistory]);

  const refreshHistory = useCallback(
    async (): Promise<void> => {

      if (!enabledRef.current) {
        return;
      }

      await loadHistory(
        historyFiltersRef.current,
        true,
      );

    },
    [loadHistory],
  );

  /* ----------------------------------------------------------
     SECTION 22 - History Filters
     ---------------------------------------------------------- */

  const updateHistoryFilters = useCallback(
    (
      changes: ReportExportHistoryFilters,
    ): void => {

      if (!enabledRef.current) {
        return;
      }

      const next = {
        ...historyFiltersRef.current,
        ...changes,
        page: 1,
      };

      historyFiltersRef.current = next;

      setHistoryFilters(next);

      void loadHistory(next);

    },
    [loadHistory],
  );

  /* ----------------------------------------------------------
     SECTION 23 - History Pagination
     ---------------------------------------------------------- */

  const changeHistoryPage = useCallback(
    (page: number): void => {

      if (
        !enabledRef.current ||
        !Number.isInteger(page) ||
        page < 1 ||
        page > 10_000
      ) {
        return;
      }

      const next = {
        ...historyFiltersRef.current,
        page,
      };

      historyFiltersRef.current = next;

      setHistoryFilters(next);

      void loadHistory(next);

    },
    [loadHistory],
  );

  /* ----------------------------------------------------------
     SECTION 24 - Report Generation

     Full export permission remains mandatory.
     ---------------------------------------------------------- */

  const executeGeneration = useCallback(
    async (
      requestedConfiguration:
        ReportExportRequest,
    ): Promise<void> => {

      if (!enabledRef.current) {
        return;
      }

      const controller =
        beginOperation("generate");

      if (!controller) {
        return;
      }

      setLatestExport(null);

      try {

        if (
          requestedConfiguration
            .include_recommendations &&
          !canIncludeRecommendations(
            requestedConfiguration,
            recommendationsRef.current,
          )
        ) {

          setOperationError(
            "You do not have permission to export recommendations.",
          );

          return;
        }

        const validated =
          validateConfiguration(
            requestedConfiguration,
            recommendationsRef.current,
          );

        const record =
          await reportExportsApi.generateReport(
            validated,
            {
              signal: controller.signal,
            },
          );

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        setLatestExport(record);

        invalidatePreview();

        if (
          record.status === "completed"
        ) {

          setSuccessMessage(
            "Report generated successfully. Your report is available in Recent exports.",
          );

        } else if (
          record.status === "processing"
        ) {

          setSuccessMessage(
            "Report generation has started. Refresh Recent exports to check its status.",
          );

        } else {

          setOperationError(
            "Report generation could not be completed. Review Recent exports.",
          );
        }

        const nextFilters = {
          ...historyFiltersRef.current,
          page: 1,
        };

        historyFiltersRef.current =
          nextFilters;

        setHistoryFilters(nextFilters);

        await loadHistory(
          nextFilters,
          true,
        );

      } catch (error: unknown) {

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        setOperationError(
          normalizeApiError(error).message +
          " Check Recent exports before attempting generation again.",
        );

        await loadHistory(
          historyFiltersRef.current,
          true,
        );

      } finally {

        finishOperation(controller);
      }

    },
    [
      beginOperation,
      isCurrentOperation,
      finishOperation,
      invalidatePreview,
      loadHistory,
    ],
  );

  /* ----------------------------------------------------------
     SECTION 25 - Generate Selected Report
     ---------------------------------------------------------- */

  const generateReport = useCallback(
    async (): Promise<void> => {

      if (!enabledRef.current) {
        return;
      }

      await executeGeneration(
        configurationRef.current,
      );

    },
    [executeGeneration],
  );

  /* ----------------------------------------------------------
     SECTION 26 - Regenerate Previous Export
     ---------------------------------------------------------- */

  const regenerateReport = useCallback(
    async (
      record: ReportExportRecord,
    ): Promise<void> => {

      if (!enabledRef.current) {
        return;
      }

      const expired =
        record.status === "expired" ||
        (
          record.status === "completed" &&
          record.expires_at !== null &&
          Date.parse(record.expires_at) <=
            Date.now()
        );

      if (
        record.status !== "failed" &&
        !expired
      ) {
        return;
      }

      await executeGeneration(
        record.configuration,
      );

    },
    [executeGeneration],
  );

  /* ----------------------------------------------------------
     SECTION 27 - Secure Report Download
     ---------------------------------------------------------- */

  const downloadReport = useCallback(
    async (
      record: ReportExportRecord,
    ): Promise<void> => {

      if (!enabledRef.current) {
        return;
      }

      const controller =
        beginOperation("download");

      if (!controller) {
        return;
      }

      setDownloadingExportId(
        record.export_id,
      );

      try {

        const latest =
          await reportExportsApi.getExportStatus(
            record.export_id,
            {
              signal: controller.signal,
            },
          );

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        if (
          latest.configuration
            .include_recommendations &&
          !recommendationsRef.current
        ) {

          setOperationError(
            "You do not have permission to download this report.",
          );

          return;
        }

        const download =
          await reportExportsApi.downloadReport(
            latest,
            {
              signal: controller.signal,
            },
          );

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        reportExportsApi.saveReportDownload(
          download,
        );

        setSuccessMessage(
          "Report download initiated.",
        );

      } catch (error: unknown) {

        if (
          !isCurrentOperation(controller)
        ) {
          return;
        }

        setOperationError(
          normalizeApiError(error).message,
        );

        await loadHistory(
          historyFiltersRef.current,
          true,
        );

      } finally {

        finishOperation(controller);
      }

    },
    [
      beginOperation,
      isCurrentOperation,
      finishOperation,
      loadHistory,
    ],
  );

  /* ==========================================================
     SECTION 28 - Public Hook Interface
     ========================================================== */

  return {

    // Configuration

    configuration,

    selectedTemplate:
      configuration.template,

    selectTemplate,

    updateConfiguration,

    canViewRecommendations:
      recommendationsAllowed,

    // Preview

    preview,

    isPreviewOpen,

    previewError,

    requestPreview,

    closePreview,

    // Generation

    generateReport,

    regenerateReport,

    latestExport,

    // Export history

    history,

    historyFilters,

    historyError,

    isHistoryLoading,

    isHistoryRefreshing,

    clearHistory,
    isClearingHistory: operation === "clear-history",
    refreshHistory,

    updateHistoryFilters,

    changeHistoryPage,

    // Download

    downloadReport,

    downloadingExportId,

    // Operation status

    isBusy: operation !== null,

    isPreviewing:
      operation === "preview",

    isGenerating:
      operation === "generate",

    isDownloading:
      operation === "download",

    // Messages

    operationError,

    successMessage,

    clearMessages,

    // Access permissions

    enabled,

    previewEnabled: canPreview,

    canPreview,

    canGenerate,

    canAccessHistory,

    canDownload,

    isPreviewOnly:
      canPreview && !enabled,
  };
}

export default useReportExports;

/* ============================================================
   IMPLEMENTATION NOTES

   - Separate preview and full export permissions.
   - Existing configuration helpers preserved.
   - Real-data preview API integration.
   - Preview-only template selection.
   - Preview-only configuration updates.
   - Recommendations disabled without full access.
   - History requires full export access.
   - Generation requires full export access.
   - Downloads require full export access.
   - Regeneration requires full export access.
   - Duplicate operation protection.
   - Request cancellation preserved.
   - Stale response protection preserved.
   - Permission revocation clears report state.
   - Server-side history filtering preserved.
   - No automatic POST retries.
   - No fabricated analytics data.
   - No administrator impersonation.
   - Backend authorization remains authoritative.
   - Microsoft Entra integration remains separate.

   ============================================================ */