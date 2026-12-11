/* =========================================
   AI Usage Pulse
   App & Surface Usage - Data Mapper
   ========================================= */

import type {
  DashboardOverview,
} from "../../types/analytics";

import type {
  ApplicationUsageItem,
} from "../../types/employeeAnalytics.types";

import type {
  NullableCount,
  ApplicationDefinition,
  ApplicationBreakdownItem,
  ApplicationAnalyticsSummary,
  TopObservedApplication,
  CopilotChatPromptMixItem,
  CopilotChatPromptSummary,
  AppSurfaceUsageSummary,
  AppSurfaceReportingPeriod,
  AppSurfaceUsageViewModel,
} from "./appSurfaceUsage.types";

/* =========================================
   SECTION 01 - Application Configuration

   Static metadata only.
   All usage values come from the backend.
   ========================================= */

export const APPLICATION_DEFINITIONS:
  readonly ApplicationDefinition[] = [
    {
      applicationId: "copilot_chat",
      applicationName: "Copilot Chat",
      shortName: "Copilot Chat",
      color: "#2563EB",
      category: "chat-surface",
    },
    {
      applicationId: "copilot_chat_work",
      applicationName: "Copilot Chat Work",
      shortName: "Chat Work",
      color: "#2563EB",
      category: "chat-surface",
    },
    {
      applicationId: "copilot_chat_web",
      applicationName: "Copilot Chat Web",
      shortName: "Chat Web",
      color: "#0D9488",
      category: "chat-surface",
    },
    {
      applicationId: "microsoft_365_app",
      applicationName: "Microsoft 365 App",
      shortName: "M365 App",
      color: "#5965B5",
      category: "application",
    },
    {
      applicationId: "microsoft_teams_copilot",
      applicationName: "Microsoft Teams",
      shortName: "Teams",
      color: "#6264A7",
      category: "application",
    },
    {
      applicationId: "word_copilot",
      applicationName: "Microsoft Word",
      shortName: "Word",
      color: "#185ABD",
      category: "application",
    },
    {
      applicationId: "excel_copilot",
      applicationName: "Microsoft Excel",
      shortName: "Excel",
      color: "#107C41",
      category: "application",
    },
    {
      applicationId: "powerpoint_copilot",
      applicationName: "Microsoft PowerPoint",
      shortName: "PowerPoint",
      color: "#D24726",
      category: "application",
    },
    {
      applicationId: "outlook_copilot",
      applicationName: "Microsoft Outlook",
      shortName: "Outlook",
      color: "#0078D4",
      category: "application",
    },
    {
      applicationId: "onenote_copilot",
      applicationName: "Microsoft OneNote",
      shortName: "OneNote",
      color: "#7719AA",
      category: "application",
    },
    {
      applicationId: "loop_copilot",
      applicationName: "Microsoft Loop",
      shortName: "Loop",
      color: "#7C3AED",
      category: "application",
    },
    {
      applicationId: "edge_copilot",
      applicationName: "Microsoft Edge",
      shortName: "Edge",
      color: "#0891B2",
      category: "application",
    },
  ];

/* =========================================
   SECTION 02 - Count Validation

   Preserve unavailable values as null.
   Never convert missing values into zero.
   ========================================= */

function validateCount(
  value: unknown,
): NullableCount {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}

/* =========================================
   SECTION 03 - Percentage Calculation
   ========================================= */

function calculatePercentage(
  value: NullableCount,
  total: NullableCount,
): number | null {
  if (
    value === null ||
    total === null ||
    total <= 0 ||
    value > total
  ) {
    return null;
  }

  return Math.round((value / total) * 1000) / 10;
}

/* =========================================
   SECTION 04 - Application Breakdown

   Use observed_app_active_users only.

   Do not replace suppressed observed values
   with unrelated application metrics.
   ========================================= */

export function mapApplicationBreakdown(
  overview: DashboardOverview | null,
): ApplicationBreakdownItem[] {
  const dataAvailable =
    overview?.data_available === true;

  const observedApplicationUsers =
    dataAvailable
      ? overview?.observed_app_active_users ?? {}
      : {};

  const summaryApplicationUsers =
    dataAvailable && overview?.period_code === "D90"
      ? overview.summary_app_active_users ?? {}
      : {};

  const breakdown = APPLICATION_DEFINITIONS.map(
    (application): ApplicationBreakdownItem => {
      const observedActiveUsers = validateCount(
        observedApplicationUsers[
          application.applicationId
        ],
      );

      const applicationId = application.applicationId;

      const summaryActiveUsers =
        applicationId === "copilot_chat" ||
        applicationId === "copilot_chat_work" ||
        applicationId === "edge_copilot"
          ? validateCount(
              summaryApplicationUsers[applicationId],
            )
          : null;

      return {
        applicationId:
          application.applicationId,

        applicationName:
          application.applicationName,

        shortName:
          application.shortName,

        color:
          application.color,

        category:
          application.category,

        observedActiveUsers,

        summaryActiveUsers,

        status:
          observedActiveUsers !== null
            ? "available"
            : "unavailable",
      };
    },
  );

  /* Sort available applications first,
     highest observed user count first. */

  return breakdown.sort((first, second) => {
    if (
      first.observedActiveUsers === null &&
      second.observedActiveUsers === null
    ) {
      return first.applicationName.localeCompare(
        second.applicationName,
      );
    }

    if (first.observedActiveUsers === null) {
      return 1;
    }

    if (second.observedActiveUsers === null) {
      return -1;
    }

    return (
      second.observedActiveUsers -
        first.observedActiveUsers ||
      first.applicationName.localeCompare(
        second.applicationName,
      )
    );
  });
}

/* =========================================
   SECTION 05 - Application Chart Data

   Convert available values into the existing
   ApplicationUsageItem interface.

   Missing values are excluded from the graph
   but retained in the breakdown table.
   ========================================= */

export function mapApplicationChartData(
  breakdown:
    readonly ApplicationBreakdownItem[],
): ApplicationUsageItem[] {
  return breakdown.flatMap(
    (application): ApplicationUsageItem[] => {
      if (
        application.observedActiveUsers === null
      ) {
        return [];
      }

      return [
        {
          applicationId:
            application.applicationId,

          applicationName:
            application.applicationName,

          activeUsers:
            application.observedActiveUsers,
        },
      ];
    },
  );
}

/* =========================================
   SECTION 06 - Top Observed Application

   Determine the highest available count.

   Chat surfaces are excluded from the
   top application KPI.
   ========================================= */

export function getTopObservedApplication(
  breakdown:
    readonly ApplicationBreakdownItem[],
): TopObservedApplication | null {
  const availableApplications = breakdown
    .filter(
      (application) =>
        application.category === "application" &&
        application.observedActiveUsers !== null,
    )
    .sort(
      (first, second) =>
        (second.observedActiveUsers ?? 0) -
          (first.observedActiveUsers ?? 0) ||
        first.applicationName.localeCompare(
          second.applicationName,
        ),
    );

  const topApplication =
    availableApplications[0];

  if (
    !topApplication ||
    topApplication.observedActiveUsers === null
  ) {
    return null;
  }

  return {
    applicationId:
      topApplication.applicationId,

    applicationName:
      topApplication.applicationName,

    shortName:
      topApplication.shortName,

    activeUsers:
      topApplication.observedActiveUsers,
  };
}

/* =========================================
   SECTION 07 - Application Analytics Summary
   ========================================= */

export function mapApplicationAnalytics(
  overview: DashboardOverview | null,
): ApplicationAnalyticsSummary {
  const dataAvailable =
    overview?.data_available === true;

  const breakdown =
    mapApplicationBreakdown(overview);

  const chartData =
    mapApplicationChartData(breakdown);

  const availableApplications =
    breakdown.filter(
      (application) =>
        application.observedActiveUsers !== null,
    ).length;

  const unavailableApplications =
    breakdown.filter(
      (application) =>
        application.observedActiveUsers === null,
    ).length;

  return {
    chartData,

    breakdown,

    availableApplications:
      dataAvailable
        ? availableApplications
        : null,

    unavailableApplications:
      dataAvailable
        ? unavailableApplications
        : null,

    totalApplications:
      APPLICATION_DEFINITIONS.length,

    topApplication:
      getTopObservedApplication(breakdown),
  };
}

/* =========================================
   SECTION 08 - Copilot Chat Prompt Mix

   Work and Web prompt counts are different
   metrics from application active users.

   Calculate percentages only when both
   prompt counts are available.
   ========================================= */

export function mapCopilotChatPromptAnalytics(
  overview: DashboardOverview | null,
): CopilotChatPromptSummary {
  const dataAvailable =
    overview?.data_available === true;

  const workPrompts = dataAvailable
    ? validateCount(
        overview?.prompts_chat_work,
      )
    : null;

  const webPrompts = dataAvailable
    ? validateCount(
        overview?.prompts_chat_web,
      )
    : null;

  const hasCompleteData =
    workPrompts !== null &&
    webPrompts !== null;

  const hasPartialData =
    (workPrompts !== null &&
      webPrompts === null) ||
    (workPrompts === null &&
      webPrompts !== null);

  const totalChatPrompts =
    workPrompts !== null &&
    webPrompts !== null
      ? validateCount(workPrompts + webPrompts)
      : null;

  const workPercentage =
    calculatePercentage(
      workPrompts,
      totalChatPrompts,
    );

  const webPercentage =
    calculatePercentage(
      webPrompts,
      totalChatPrompts,
    );

  const items:
    readonly CopilotChatPromptMixItem[] = [
      {
        surfaceId: "work",
        name: "Copilot Chat Work",
        prompts: workPrompts,
        percentage: workPercentage,
        color: "#2563EB",
      },
      {
        surfaceId: "web",
        name: "Copilot Chat Web",
        prompts: webPrompts,
        percentage: webPercentage,
        color: "#0D9488",
      },
    ];

  return {
    workPrompts,

    webPrompts,

    totalChatPrompts,

    workPercentage,

    webPercentage,

    hasCompleteData,

    hasPartialData,

    items,
  };
}

/* =========================================
   SECTION 09 - KPI Summary
   ========================================= */

export function mapAppSurfaceUsageSummary(
  overview: DashboardOverview | null,
  applicationAnalytics:
    ApplicationAnalyticsSummary,
): AppSurfaceUsageSummary {
  const dataAvailable =
    overview?.data_available === true;

  const reportedUsers = dataAvailable
    ? validateCount(
        overview?.reported_users,
      )
    : null;

  const rawActiveUsers = dataAvailable
    ? validateCount(
        overview?.active_users,
      )
    : null;

  /* Prevent inconsistent organization-level
     active user counts from being displayed. */

  const activeUsers =
    reportedUsers !== null &&
    rawActiveUsers !== null &&
    rawActiveUsers > reportedUsers
      ? null
      : rawActiveUsers;

  return {
    reportedUsers,

    activeUsers,

    totalPrompts: dataAvailable
      ? validateCount(
          overview?.total_prompts,
        )
      : null,

    totalActiveDays: dataAvailable
      ? validateCount(
          overview?.total_active_days,
        )
      : null,

    applicationsWithData:
      applicationAnalytics.availableApplications,

    totalSupportedApplications:
      applicationAnalytics.totalApplications,

    topObservedApplication:
      applicationAnalytics.topApplication,

    dataAvailable,
  };
}

/* =========================================
   SECTION 10 - Reporting Period
   ========================================= */

export function mapReportingPeriod(
  overview: DashboardOverview | null,
): AppSurfaceReportingPeriod {
  if (overview?.data_available !== true) {
    return {
      periodCode: null,
      periodStart: null,
      periodEnd: null,
      reportRefreshDate: null,
    };
  }

  return {
    periodCode:
      overview.period_code ?? null,

    periodStart:
      overview.period_start ?? null,

    periodEnd:
      overview.period_end ?? null,

    reportRefreshDate:
      overview.report_refresh_date ?? null,
  };
}

/* =========================================
   SECTION 11 - Complete Page Data Mapper

   Main function used by AppSurfaceUsage.tsx
   ========================================= */

export function mapAppSurfaceUsage(
  overview: DashboardOverview | null,
): AppSurfaceUsageViewModel {
  const applicationAnalytics =
    mapApplicationAnalytics(overview);

  const chatPromptAnalytics =
    mapCopilotChatPromptAnalytics(overview);

  const summary =
    mapAppSurfaceUsageSummary(
      overview,
      applicationAnalytics,
    );

  const reportingPeriod =
    mapReportingPeriod(overview);

  return {
    summary,

    applicationAnalytics,

    chatPromptAnalytics,

    reportingPeriod,

    sourceLimitations:
      overview?.source_limitations ?? [],
  };
}

/* =========================================
   SECTION 12 - Number Formatting
   ========================================= */

export function formatCount(
  value: NullableCount,
): string {
  if (value === null) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-US").format(
    value,
  );
}

/* =========================================
   SECTION 13 - Percentage Formatting
   ========================================= */

export function formatPercentage(
  value: number | null,
): string {
  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return "N/A";
  }

  return `${value.toFixed(1)}%`;
}

/* =========================================
   SECTION 14 - Date Formatting
   ========================================= */

export function formatDate(
  value: string | null,
): string {
  if (!value) {
    return "N/A";
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}