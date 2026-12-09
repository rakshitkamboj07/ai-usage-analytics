
import type {
  DashboardAnalyticsViewModel,
} from "../dashboard/dashboard.mapper";

import {
  mapCopilotEngagementOverview,
  mapApplicationUsageChart,
  mapPromptMixChart,
} from "../dashboard/dashboard.charts.mapper";

import type {
  ExecutiveInsight,
  ExecutiveInsightId,
  ExecutiveMetric,
  ExecutiveMetricUnit,
  ExecutiveEvidence,
  ExecutiveDetailTable,
  ExecutiveInsightTone,
  ExecutiveDataStatus,
} from "./executive.types";

import {
  isValidExecutiveCount,
  isValidExecutiveDate,
  calculateExecutivePercentage,
  calculateExecutiveInactiveUsers,
  sumExecutiveCounts,
  createExecutiveMetric,
  createExecutiveEvidence,
  resolveExecutiveDataStatus,
  formatExecutiveValue,
  formatExecutiveDate,
  normalizeExecutiveLimitations,
} from "./executive.mapper";

/* =========================================
   AI Usage Pulse - Copilot Intelligence

   SECTION 01 - Configuration
   ========================================= */

const PRODUCT = "paid_copilot" as const;

const MINIMUM_GROUP_SIZE = 10;

/* =========================================
   SECTION 02 - Reporting Validation
   ========================================= */

function hasValidReportingPeriod(
  dashboard: DashboardAnalyticsViewModel | null,
): dashboard is DashboardAnalyticsViewModel {

  if (dashboard === null) {
    return false;
  }

  const reporting = dashboard.reporting;

  return (
    reporting.dataAvailable &&
    reporting.periodCode === "D90" &&
    isValidExecutiveDate(reporting.periodStart) &&
    isValidExecutiveDate(reporting.periodEnd) &&
    isValidExecutiveDate(reporting.reportRefreshDate) &&
    reporting.periodStart <= reporting.periodEnd &&
    reporting.periodEnd <= reporting.reportRefreshDate
  );
}

function isEligibleGroup(
  value: number,
): boolean {
  return (
    isValidExecutiveCount(value) &&
    (
      value === 0 ||
      value >= MINIMUM_GROUP_SIZE
    )
  );
}

/* =========================================
   SECTION 03 - Metric Helpers
   ========================================= */

function metric(
  id: string,
  label: string,
  value: number | null,
  unit: ExecutiveMetricUnit,
  description: string,
  unavailableReason?: string,
): ExecutiveMetric {

  return createExecutiveMetric({
    id,
    label,
    product: PRODUCT,
    value,
    unit,
    description,
    unavailableReason:
      unavailableReason ??
      "Verified Copilot data is unavailable.",
  });
}

function format(
  value: number | null,
  unit: ExecutiveMetricUnit = "count",
): string {
  return formatExecutiveValue(value, unit);
}

function reportingEvidence(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveEvidence[] {

  if (!hasValidReportingPeriod(dashboard)) {
    return [];
  }

  return [
    createExecutiveEvidence(
      "period-start",
      "Reporting period start",
      formatExecutiveDate(
        dashboard.reporting.periodStart,
      ),
    ),

    createExecutiveEvidence(
      "period-end",
      "Reporting period end",
      formatExecutiveDate(
        dashboard.reporting.periodEnd,
      ),
    ),

    createExecutiveEvidence(
      "refresh-date",
      "Report refresh date",
      formatExecutiveDate(
        dashboard.reporting.reportRefreshDate,
      ),
    ),
  ];
}

function sourceLimitations(
  dashboard: DashboardAnalyticsViewModel | null,
  additional: readonly string[],
): readonly string[] {

  return normalizeExecutiveLimitations([
    ...(dashboard?.reporting.sourceLimitations ?? []),
    ...additional,
  ]);
}

/* =========================================
   SECTION 04 - Unavailable Insight Factory
   ========================================= */

function unavailableInsight(
  id: ExecutiveInsightId,
  title: string,
  description: string,
  reason: string,
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  return {
    id,
    product: PRODUCT,

    title,

    headline: "Data unavailable",

    description,

    tone: "neutral",

    status: "unavailable",

    unavailableReason: reason,

    detail: {
      summary: reason,

      metrics: [],

      evidence: reportingEvidence(dashboard),

      tables: [],

      businessInterpretation:
        "A verified business finding cannot currently be established.",

      recommendedActions: [
        "Review reporting availability and applicable privacy controls.",
      ],

      methodology: [],

      limitations: sourceLimitations(
        dashboard,
        [reason],
      ),
    },
  };
}

/* =========================================
   SECTION 05 - Adoption Opportunity

   Uses released organization-level
   adoption counts.

   Department calculations are deliberately
   excluded until the derived inactive-user
   release policy is verified.
   ========================================= */

export function mapCopilotAdoptionOpportunity(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "adoption-opportunity";

  const title = "Adoption Opportunity";

  const description =
    "Identify opportunities to expand reported Copilot adoption.";

  if (!hasValidReportingPeriod(dashboard)) {
    return unavailableInsight(
      id,
      title,
      description,
      "A verified Copilot reporting period is unavailable.",
      dashboard,
    );
  }

  const reportedUsers =
    dashboard.reportedUsers;

  const activeUsers =
    dashboard.kpis.activeAiUsers.value;

  const releasedAdoption =
    dashboard.kpis.reportedCopilotAdoption.value;

  if (
    !isValidExecutiveCount(reportedUsers) ||
    !isValidExecutiveCount(activeUsers) ||
    reportedUsers < MINIMUM_GROUP_SIZE ||
    activeUsers > reportedUsers
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      "A valid released Copilot reporting population is unavailable.",
      dashboard,
    );
  }

  const calculatedAdoption =
    calculateExecutivePercentage(
      activeUsers,
      reportedUsers,
    );

  const calculatedInactive =
    calculateExecutiveInactiveUsers(
      reportedUsers,
      activeUsers,
    );

  /*
   * Do not expose complementary counts
   * when the underlying adoption metric
   * is unavailable or privacy-suppressed.
   */

  if (
    releasedAdoption === null ||
    !Number.isFinite(releasedAdoption) ||
    calculatedAdoption === null ||
    calculatedInactive === null ||
    Math.abs(
      releasedAdoption - calculatedAdoption,
    ) > 0.051 ||
    !isEligibleGroup(activeUsers) ||
    !isEligibleGroup(calculatedInactive)
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      "Adoption opportunity cannot be released from the available population.",
      dashboard,
    );
  }

  const inactiveUsers = calculatedInactive;

  const metrics: ExecutiveMetric[] = [
    metric(
      "copilot-reported-users",
      "Reported Users",
      reportedUsers,
      "count",
      "Users included in the Copilot reporting population.",
    ),

    metric(
      "copilot-active-users",
      "Active Users",
      activeUsers,
      "count",
      "Reported users with Copilot activity.",
    ),

    metric(
      "copilot-inactive-users",
      "Reported Inactive Users",
      inactiveUsers,
      "count",
      "Reported users without recorded activity.",
    ),

    metric(
      "copilot-reported-adoption",
      "Reported Adoption Rate",
      releasedAdoption,
      "percent",
      "Active users divided by reported users.",
    ),
  ];

  const hasOpportunity =
    inactiveUsers > 0;

  const summary =
    `${format(activeUsers)} of ` +
    `${format(reportedUsers)} reported users ` +
    `used Copilot during the reporting period.`;

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      hasOpportunity
        ? `${format(inactiveUsers)} reported inactive users`
        : "All reported users active",

    description,

    tone:
      hasOpportunity ? "info" : "success",

    status: "available",

    unavailableReason: null,

    detail: {
      summary,

      metrics,

      evidence: [
        ...reportingEvidence(dashboard),

        createExecutiveEvidence(
          "reported-adoption",
          "Reported adoption rate",
          releasedAdoption,
          "percent",
        ),
      ],

      tables: [],

      businessInterpretation:
        hasOpportunity
          ? "The reported inactive population represents a potential area for adoption follow-up. Inactivity alone does not establish a training or access issue."
          : "All users in the released reporting population recorded Copilot activity during the period.",

      recommendedActions:
        hasOpportunity
          ? [
              "Investigate barriers to adoption, including access, awareness and relevant use cases.",
              "Discuss enablement opportunities with appropriate department leads.",
            ]
          : [
              "Maintain adoption monitoring and evaluate engagement depth.",
            ],

      methodology: [
        "Reported inactive users = reported users minus active users.",
        "Reported adoption = active users divided by reported users, multiplied by 100.",
        "Calculations use the same released reporting population.",
      ],

      limitations: sourceLimitations(
        dashboard,
        [
          "Reported users do not necessarily represent the entire workforce.",
          "Inactivity does not establish the reason for non-use.",
          "Department-level derived inactive counts require separate release verification.",
        ],
      ),
    },
  };
}

/* =========================================
   SECTION 06 - Engagement Depth

   Reuses existing validated engagement
   calculations from the dashboard.
   ========================================= */

export function mapCopilotEngagementDepth(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "engagement-depth";

  const title = "Engagement Depth";

  const description =
    "Understand the frequency and intensity of reported Copilot engagement.";

  if (!hasValidReportingPeriod(dashboard)) {
    return unavailableInsight(
      id,
      title,
      description,
      "A verified Copilot reporting period is unavailable.",
      dashboard,
    );
  }

  const engagement =
    mapCopilotEngagementOverview(dashboard);

  const metrics: ExecutiveMetric[] = [
    metric(
      "prompts-per-active-user",
      "Prompts per Active User",
      engagement.averagePromptsPerActiveUser,
      "decimal",
      "Average prompts per active Copilot user.",
    ),

    metric(
      "active-days-per-user",
      "Active Days per User",
      engagement.averageActiveDaysPerUser,
      "days",
      "Average recorded active days per active user.",
    ),

    metric(
      "prompts-per-active-user-day",
      "Prompts per Active User-Day",
      engagement.averagePromptsPerActiveUserDay,
      "decimal",
      "Average prompts per recorded active user-day.",
    ),
  ];

  const status =
    resolveExecutiveDataStatus(metrics);

  if (status === "unavailable") {
    return unavailableInsight(
      id,
      title,
      description,
      engagement.unavailableReason ??
        "Verified engagement metrics are unavailable.",
      dashboard,
    );
  }

  const averagePrompts =
    engagement.averagePromptsPerActiveUser;

  const averageDays =
    engagement.averageActiveDaysPerUser;

  const dailyIntensity =
    engagement.averagePromptsPerActiveUserDay;

  const findings: string[] = [];

  if (averagePrompts !== null) {
    findings.push(
      `Active users averaged ${format(averagePrompts)} prompts during the reporting period.`,
    );
  }

  if (averageDays !== null) {
    findings.push(
      `Average recorded activity was ${format(averageDays)} days per active user.`,
    );
  }

  if (dailyIntensity !== null) {
    findings.push(
      `Engagement averaged ${format(dailyIntensity)} prompts per active user-day.`,
    );
  }

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      averagePrompts !== null
        ? `${format(averagePrompts)} prompts per active user`
        : averageDays !== null
          ? `${format(averageDays)} active days per user`
          : `${format(dailyIntensity)} prompts per active user-day`,

    description,

    tone: "info",

    status,

    unavailableReason:
      status === "partial"
        ? "Some engagement metrics are unavailable."
        : null,

    detail: {
      summary: findings.join(" "),

      metrics,

      evidence: reportingEvidence(dashboard),

      tables: [],

      businessInterpretation:
        "Engagement depth complements adoption by describing how frequently and intensively active users interact with Copilot.",

      recommendedActions: [
        "Review engagement alongside adoption breadth.",
        "Evaluate comparable reporting periods before drawing conclusions about improvement or decline.",
        "Use observed engagement patterns to inform relevant enablement initiatives.",
      ],

      methodology: [
        "Prompts per active user = total prompts divided by active users.",
        "Active days per user = total active user-days divided by active users.",
        "Prompts per active user-day = total prompts divided by total active user-days.",
        "Existing engagement validation and privacy checks are reused.",
      ],

      limitations: sourceLimitations(
        dashboard,
        [
          "Engagement averages do not describe every individual user's behaviour.",
          "Prompt counts do not establish productivity, business value or time savings.",
          "No arbitrary engagement performance threshold is applied.",
        ],
      ),
    },
  };
}

/* =========================================
   SECTION 07 - Application Preference

   Only uses application counts released
   by the existing validated chart mapper.
   ========================================= */

export function mapCopilotApplicationPreference(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "application-preference";

  const title = "Application Preference";

  const description =
    "Identify the highest reported activity among released Copilot applications and surfaces.";

  if (!hasValidReportingPeriod(dashboard)) {
    return unavailableInsight(
      id,
      title,
      description,
      "A verified Copilot reporting period is unavailable.",
      dashboard,
    );
  }

  const applications =
    mapApplicationUsageChart(dashboard);

  if (
    applications.unavailableReason !== null ||
    applications.items.length === 0
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      applications.unavailableReason ??
        "Released application activity is unavailable.",
      dashboard,
    );
  }

  /*
   * Copy before sorting.
   * Do not mutate shared dashboard data.
   */

  const items =
    [...applications.items].sort(
      (left, right) =>
        right.activeUsers - left.activeUsers ||
        left.applicationName.localeCompare(
          right.applicationName,
          "en",
        ),
    );

  const leading = items[0];

  if (leading === undefined) {
    return unavailableInsight(
      id,
      title,
      description,
      "No eligible application observations are available.",
      dashboard,
    );
  }

  const leaders =
    items.filter(
      (item) =>
        item.activeUsers === leading.activeUsers,
    );

  const tied =
    leaders.length > 1;

  const leadingNames =
    leaders
      .map((item) => item.applicationName)
      .join(", ");

  const table: ExecutiveDetailTable = {
    title: "Released Application Activity",

    columns: [
      {
        id: "application",
        label: "Application / Surface",
        alignment: "left",
      },

      {
        id: "activeUsers",
        label: "Active Users",
        alignment: "right",
      },
    ],

    rows: items.map((item) => ({
      id: item.applicationId,

      values: {
        application: item.applicationName,

        activeUsers: item.activeUsers,
      },
    })),

    unavailableReason: null,
  };

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      tied
        ? `${format(leaders.length)} equally leading surfaces`
        : leading.applicationName,

    description,

    tone: "info",

    status: "available",

    unavailableReason: null,

    detail: {
      summary:
        tied
          ? `${leadingNames} share the highest active-user count among released observations, at ${format(leading.activeUsers)} each.`
          : `${leading.applicationName} has the highest active-user count among released observations, with ${format(leading.activeUsers)} reported active users.`,

      metrics: [
        metric(
          "leading-application-users",
          "Highest Released Active-user Count",
          leading.activeUsers,
          "count",
          "Highest reported count among eligible application observations.",
        ),
      ],

      evidence: [
        ...reportingEvidence(dashboard),

        createExecutiveEvidence(
          "leading-applications",
          "Leading released applications",
          leadingNames,
        ),
      ],

      tables: [table],

      businessInterpretation:
        "Released application activity can help identify relevant areas for application-specific enablement. Higher activity does not establish employee preference or satisfaction.",

      recommendedActions: [
        "Review enablement opportunities for applications with observed activity.",
        "Discuss relevant application-specific Copilot use cases with business teams.",
      ],

      methodology: [
        "Applications and surfaces are ranked by released active-user counts.",
        "Equal leading counts are reported as ties.",
        "Existing minimum-population and complementary privacy checks are retained.",
      ],

      limitations: sourceLimitations(
        dashboard,
        [
          "Application active-user populations may overlap.",
          "Application counts must not be summed as unique employees.",
          "Missing or suppressed applications are excluded from ranking.",
          "The leading released observation may not be the leading application across all organizational activity.",
        ],
      ),
    },
  };
}

/* =========================================
   SECTION 08 - Usage Behaviour

   Uses validated Work Chat and Web Chat
   prompt counts from the same period.
   ========================================= */

export function mapCopilotUsageBehaviour(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "usage-behaviour";

  const title = "Usage Behaviour";

  const description =
    "Understand reported Work Chat and Web Chat interaction patterns.";

  if (!hasValidReportingPeriod(dashboard)) {
    return unavailableInsight(
      id,
      title,
      description,
      "A verified Copilot reporting period is unavailable.",
      dashboard,
    );
  }

  const promptMix =
    mapPromptMixChart(dashboard);

  if (
    promptMix.report === null ||
    promptMix.unavailableReason !== null
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      promptMix.unavailableReason ??
        "Verified Chat prompt distribution is unavailable.",
      dashboard,
    );
  }

  const workPrompts =
    promptMix.report.workChatPrompts;

  const webPrompts =
    promptMix.report.webChatPrompts;

  const combinedPrompts =
    sumExecutiveCounts([
      workPrompts,
      webPrompts,
    ]);

  const workShare =
    calculateExecutivePercentage(
      workPrompts,
      combinedPrompts,
    );

  const webShare =
    calculateExecutivePercentage(
      webPrompts,
      combinedPrompts,
    );

  if (
    combinedPrompts === null ||
    combinedPrompts === 0 ||
    workShare === null ||
    webShare === null
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      "A consistent Chat prompt distribution cannot be calculated.",
      dashboard,
    );
  }

  const dominantSurface =
    workPrompts > webPrompts
      ? "Work Chat"
      : webPrompts > workPrompts
        ? "Web Chat"
        : null;

  const dominantShare =
    workPrompts > webPrompts
      ? workShare
      : webShare;

  const metrics: ExecutiveMetric[] = [
    metric(
      "work-chat-prompts",
      "Work Chat Prompts",
      workPrompts,
      "count",
      "Reported Work Chat interactions.",
    ),

    metric(
      "web-chat-prompts",
      "Web Chat Prompts",
      webPrompts,
      "count",
      "Reported Web Chat interactions.",
    ),

    metric(
      "work-chat-share",
      "Work Chat Share",
      workShare,
      "percent",
      "Share of combined Work and Web Chat prompts.",
    ),

    metric(
      "web-chat-share",
      "Web Chat Share",
      webShare,
      "percent",
      "Share of combined Work and Web Chat prompts.",
    ),
  ];

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      dominantSurface !== null
        ? `${format(dominantShare, "percent")} ${dominantSurface}`
        : "Equal Chat distribution",

    description,

    tone: "info",

    status: "available",

    unavailableReason: null,

    detail: {
      summary:
        `Work Chat accounted for ` +
        `${format(workShare, "percent")} and ` +
        `Web Chat accounted for ` +
        `${format(webShare, "percent")} of ` +
        `combined reported Chat prompts.`,

      metrics,

      evidence: [
        ...reportingEvidence(dashboard),

        createExecutiveEvidence(
          "combined-chat-prompts",
          "Combined Chat Prompts",
          combinedPrompts,
          "count",
        ),
      ],

      tables: [],

      businessInterpretation:
        dominantSurface !== null
          ? `${dominantSurface} accounted for the larger share of released Chat prompt activity. This describes interaction patterns rather than business outcomes.`
          : "Work Chat and Web Chat recorded equal prompt counts during the reporting period.",

      recommendedActions: [
        "Review guidance and enablement for both Chat surfaces.",
        "Use observed interaction patterns to inform relevant employee use cases.",
      ],

      methodology: [
        "Combined Chat prompts = Work Chat prompts plus Web Chat prompts.",
        "Each surface share = surface prompts divided by combined Chat prompts, multiplied by 100.",
        "Both source counts must be released and valid.",
      ],

      limitations: sourceLimitations(
        dashboard,
        [
          "Chat prompt distribution does not represent all Copilot application activity.",
          "Prompt counts do not represent unique users.",
          "Chat surface does not establish interaction purpose, productivity or business value.",
          "Missing or suppressed prompt counts are not reconstructed.",
        ],
      ),
    },
  };
}

/* =========================================
   SECTION 09 - Public Intelligence Mapper
   ========================================= */

export function mapCopilotExecutiveInsights(
  dashboard: DashboardAnalyticsViewModel | null,
): readonly ExecutiveInsight[] {

  return [
    mapCopilotAdoptionOpportunity(dashboard),

    mapCopilotEngagementDepth(dashboard),

    mapCopilotApplicationPreference(dashboard),

    mapCopilotUsageBehaviour(dashboard),
  ];
}

/* =========================================
   SECTION 10 - Aggregate Availability
   ========================================= */

export function resolveCopilotIntelligenceStatus(
  insights: readonly ExecutiveInsight[],
): ExecutiveDataStatus {

  if (
    insights.length === 0 ||
    insights.every(
      (insight) =>
        insight.status === "unavailable",
    )
  ) {
    return "unavailable";
  }

  return insights.every(
    (insight) =>
      insight.status === "available",
  )
    ? "available"
    : "partial";
}

/* =========================================
   SECTION 11 - Briefing Tone
   ========================================= */

export function resolveCopilotIntelligenceTone(
  insights: readonly ExecutiveInsight[],
): ExecutiveInsightTone {

  if (
    insights.some(
      (insight) =>
        insight.tone === "warning",
    )
  ) {
    return "warning";
  }

  if (
    insights.some(
      (insight) =>
        insight.status !== "unavailable",
    )
  ) {
    return "info";
  }

  return "neutral";
}

/* =========================================
   Data Integrity and Security Notes

   - Existing validated mappers reused.
   - No hardcoded organizational metrics.
   - No employee-level information.
   - No direct Graph API requests.
   - No reconstruction of suppressed counts.
   - Complementary adoption checks retained.
   - Application activity counts may overlap.
   - No unsupported productivity claims.
   - No arbitrary performance benchmarks.
   - Department-derived adoption opportunities
     remain disabled pending release validation.
   - No additional authentication mechanism.
   - Backend authorization remains authoritative.

   ========================================= */
