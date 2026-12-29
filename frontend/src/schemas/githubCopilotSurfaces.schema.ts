
import { z } from "zod";

// ============================================================
// SECTION 01 - Shared Validation Types
// ============================================================

const countSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const numberSchema = z
  .number()
  .finite()
  .nonnegative();

const nullableCount = countSchema.nullable();

const nullableNumber = numberSchema.nullable();

const dayCountSchema = countSchema.max(28);

const textSchema = z
  .string()
  .trim()
  .min(1)
  .max(255);

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Invalid reporting date");

// ============================================================
// SECTION 02 - Token KPI Schema
// ============================================================

export const githubSurfaceKpisSchema = z.object({
  total_tokens: nullableCount,

  prompt_tokens: nullableCount,

  output_tokens: nullableCount,

  total_requests: nullableCount,

  total_sessions: nullableCount,

  avg_tokens_per_request: nullableNumber,

  developers_with_token_records: nullableCount,

  client_count: nullableCount,

  model_count: nullableCount,
}).strict();

// ============================================================
// SECTION 03 - Token Summary Schema
// ============================================================

export const githubTokenSummarySchema = z.object({
  source: z.enum(["client", "client_model"]),

  records: countSchema,

  unique_developers: countSchema,

  reporting_days: dayCountSchema,

  client_count: countSchema,

  model_count: nullableCount,

  request_count: nullableCount,

  session_count: nullableCount,

  prompt_tokens_sum: nullableCount,

  output_tokens_sum: nullableCount,

  total_tokens: nullableCount,

  avg_tokens_per_request: nullableNumber,

  token_reporting_records: countSchema,

  paired_reporting_records: countSchema,

  complete_token_coverage: z.boolean(),

  complete_average_coverage: z.boolean(),
}).strict().superRefine((value, ctx) => {
  if (
    value.paired_reporting_records >
      value.token_reporting_records ||
    value.token_reporting_records > value.records
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid token reporting coverage.",
    });
  }

  if (
    value.complete_token_coverage &&
    (
      value.prompt_tokens_sum === null ||
      value.output_tokens_sum === null ||
      value.total_tokens !==
        value.prompt_tokens_sum +
        value.output_tokens_sum
    )
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Token reconciliation failed.",
    });
  }

  if (
    value.source === "client_model" &&
    value.session_count !== null
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Model summary contains session totals.",
    });
  }
});

// ============================================================
// SECTION 04 - Daily Token Usage
// ============================================================

export const githubDailyTokenUsageSchema = z.object({
  day: dateSchema,

  observed: z.boolean(),

  request_count: nullableCount,

  session_count: nullableCount,

  prompt_tokens_sum: nullableCount,

  output_tokens_sum: nullableCount,

  total_tokens: nullableCount,

  avg_tokens_per_request: nullableNumber,

  developers_with_records: countSchema,

  client_count: countSchema,

  complete_token_coverage: z.boolean(),
}).strict().superRefine((value, ctx) => {
  if (!value.observed) {
    const metrics = [
      value.request_count,
      value.session_count,
      value.prompt_tokens_sum,
      value.output_tokens_sum,
      value.total_tokens,
      value.avg_tokens_per_request,
    ];

    if (
      metrics.some((metric) => metric !== null) ||
      value.developers_with_records !== 0 ||
      value.client_count !== 0 ||
      value.complete_token_coverage
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Unobserved day contains analytics.",
      });
    }
  }

  if (
    value.complete_token_coverage &&
    (
      value.prompt_tokens_sum === null ||
      value.output_tokens_sum === null ||
      value.total_tokens !==
        value.prompt_tokens_sum +
        value.output_tokens_sum
    )
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Daily token reconciliation failed.",
    });
  }
});

// ============================================================
// SECTION 05 - Token Distribution
// ============================================================

export const githubTokenDistributionSchema = z.object({
  name: z.enum([
    "Prompt Tokens",
    "Output Tokens",
  ]),

  tokens: countSchema,

  percentage: numberSchema.max(100),
}).strict();

// ============================================================
// SECTION 06 - Surface Dimensions
// ============================================================

export const githubSurfaceDimensionsSchema = z.object({
  ide: textSchema.optional(),

  feature: textSchema.optional(),

  language: textSchema.optional(),

  model: textSchema.optional(),

  client: textSchema.optional(),

  plugin: textSchema.optional(),

  skill: textSchema.optional(),

  mcp: textSchema.optional(),

  slash_cmd: textSchema.optional(),

  cli: textSchema.optional(),

  model_selection_mode:
    textSchema.nullable().optional(),

  is_custom_enterprise_model:
    z.boolean().nullable().optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  "Surface dimensions cannot be empty.",
);

// ============================================================
// SECTION 07 - Surface Metrics
// ============================================================

export const githubSurfaceMetricsSchema = z.object({
  user_initiated_interaction_count:
    nullableCount.optional(),

  code_generation_activity_count:
    nullableCount.optional(),

  code_acceptance_activity_count:
    nullableCount.optional(),

  loc_added_sum:
    nullableCount.optional(),

  loc_deleted_sum:
    nullableCount.optional(),

  loc_suggested_to_add_sum:
    nullableCount.optional(),

  loc_suggested_to_delete_sum:
    nullableCount.optional(),

  interaction_count:
    nullableCount.optional(),

  request_count:
    nullableCount.optional(),

  prompt_count:
    nullableCount.optional(),

  session_count:
    nullableCount.optional(),

  prompt_tokens_sum:
    nullableCount.optional(),

  output_tokens_sum:
    nullableCount.optional(),

  total_tokens:
    nullableCount.optional(),

  avg_tokens_per_request:
    nullableNumber.optional(),
}).strict();

const githubMetricObservationsSchema = z.object({
  user_initiated_interaction_count:
    countSchema.optional(),

  code_generation_activity_count:
    countSchema.optional(),

  code_acceptance_activity_count:
    countSchema.optional(),

  loc_added_sum:
    countSchema.optional(),

  loc_deleted_sum:
    countSchema.optional(),

  loc_suggested_to_add_sum:
    countSchema.optional(),

  loc_suggested_to_delete_sum:
    countSchema.optional(),

  interaction_count:
    countSchema.optional(),

  request_count:
    countSchema.optional(),

  prompt_count:
    countSchema.optional(),

  session_count:
    countSchema.optional(),

  prompt_tokens_sum:
    countSchema.optional(),

  output_tokens_sum:
    countSchema.optional(),

  total_tokens:
    countSchema.optional(),

  avg_tokens_per_request:
    countSchema.optional(),
}).strict();

// ============================================================
// SECTION 08 - Aggregated Surface Analytics
// ============================================================

export const githubSurfaceAnalyticsSchema = z.object({
  dimensions: githubSurfaceDimensionsSchema,

  developers_with_records: countSchema,

  developers_with_positive_activity: countSchema,

  reporting_days: dayCountSchema,

  records: countSchema.min(1),

  metrics: githubSurfaceMetricsSchema,

  metric_observations:
    githubMetricObservationsSchema,
}).strict().superRefine((value, ctx) => {
  if (
    value.developers_with_positive_activity >
      value.developers_with_records ||
    value.developers_with_records >
      value.records ||
    value.reporting_days > value.records
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid surface observation counts.",
    });
  }

  const metricKeys = Object.keys(value.metrics);

  const observationKeys = Object.keys(
    value.metric_observations,
  );

  if (
    metricKeys.length !== observationKeys.length ||
    metricKeys.some(
      (key) => !observationKeys.includes(key),
    )
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Surface metric fields do not reconcile.",
    });
  }

  for (const observations of Object.values(
    value.metric_observations,
  )) {
    if (
      observations !== undefined &&
      observations > value.records
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid metric observation count.",
      });
    }
  }
});

// ============================================================
// SECTION 09 - Reporting Data Quality
// ============================================================

export const githubSurfaceDataQualitySchema = z.object({
  reporting_days: z.literal(28),

  observed_days: dayCountSchema.nullable(),

  missing_days: dayCountSchema.nullable(),

  surface_records: countSchema,

  client_records: countSchema,

  model_records: countSchema,

  complete_token_coverage: z.boolean(),

  complete_model_token_coverage: z.boolean(),

  complete_average_coverage: z.boolean(),

  client_token_reporting_records: countSchema,

  model_token_reporting_records: countSchema,
}).strict().superRefine((value, ctx) => {
  if (
    value.observed_days !== null &&
    value.missing_days !== 28 - value.observed_days
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid reporting coverage.",
    });
  }

  if (
    value.observed_days === null &&
    value.missing_days !== null
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Unavailable reporting coverage.",
    });
  }

  if (
    value.client_token_reporting_records >
      value.client_records ||
    value.model_token_reporting_records >
      value.model_records
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid token observation coverage.",
    });
  }
});

// ============================================================
// SECTION 10 - Complete Dashboard Response
// ============================================================

export const githubCopilotSurfacesSchema = z.object({
  platform: z.literal("GitHub Copilot"),

  enterprise: textSchema,

  period_code: z.literal("D28"),

  data_available: z.boolean(),

  snapshot_id: countSchema.min(1).nullable(),

  report_start: dateSchema.nullable(),

  report_end: dateSchema.nullable(),

  kpis: githubSurfaceKpisSchema,

  token_summary: githubTokenSummarySchema,

  model_token_summary: githubTokenSummarySchema,

  daily_token_usage:
    z.array(githubDailyTokenUsageSchema).max(28),

  token_distribution:
    z.array(githubTokenDistributionSchema).max(2),

  clients:
    z.array(githubSurfaceAnalyticsSchema),

  model_token_usage:
    z.array(githubSurfaceAnalyticsSchema),

  client_model_usage:
    z.array(githubSurfaceAnalyticsSchema),

  model_selection_usage:
    z.array(githubSurfaceAnalyticsSchema),

  client_model_details:
    z.array(githubSurfaceAnalyticsSchema),

  ides:
    z.array(githubSurfaceAnalyticsSchema),

  features:
    z.array(githubSurfaceAnalyticsSchema),

  languages:
    z.array(githubSurfaceAnalyticsSchema),

  models:
    z.array(githubSurfaceAnalyticsSchema),

  language_features:
    z.array(githubSurfaceAnalyticsSchema),

  language_models:
    z.array(githubSurfaceAnalyticsSchema),

  model_features:
    z.array(githubSurfaceAnalyticsSchema),

  plugins:
    z.array(githubSurfaceAnalyticsSchema),

  skills:
    z.array(githubSurfaceAnalyticsSchema),

  mcp:
    z.array(githubSurfaceAnalyticsSchema),

  slash_commands:
    z.array(githubSurfaceAnalyticsSchema),

  cli:
    z.array(githubSurfaceAnalyticsSchema),

  data_quality: githubSurfaceDataQualitySchema,

  source_limitations: z.array(textSchema),
}).strict().superRefine((value, ctx) => {
  const client = value.token_summary;

  const model = value.model_token_summary;

  const quality = value.data_quality;

  // Keep client and model token sources separate.

  if (
    client.source !== "client" ||
    model.source !== "client_model"
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid token summary sources.",
    });
  }

  if (
    client.records !== quality.client_records ||
    model.records !== quality.model_records
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Token record counts do not reconcile.",
    });
  }

  // Empty dashboard protection.

  if (!value.data_available) {
    if (
      Object.values(value.kpis).some(
        (metric) => metric !== null,
      )
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Unavailable dashboard contains KPIs.",
      });
    }

    if (
      Object.entries(value).some(
        ([key, section]) =>
          key !== "source_limitations" &&
          Array.isArray(section) &&
          section.length > 0,
      ) ||
      quality.surface_records !== 0 ||
      quality.client_records !== 0 ||
      quality.model_records !== 0
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Unavailable dashboard contains analytics.",
      });
    }

    return;
  }

  // Reporting period validation.

  if (
    value.snapshot_id === null ||
    value.report_start === null ||
    value.report_end === null
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Reporting metadata is incomplete.",
    });

    return;
  }

  const start = Date.parse(
    `${value.report_start}T00:00:00Z`,
  );

  const end = Date.parse(
    `${value.report_end}T00:00:00Z`,
  );

  const dayMilliseconds = 86_400_000;

  if (
    end - start !== 27 * dayMilliseconds ||
    value.daily_token_usage.length !== 28
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Expected a complete 28-day reporting period.",
    });
  }

  value.daily_token_usage.forEach((row, index) => {
    const actualDate = Date.parse(
      `${row.day}T00:00:00Z`,
    );

    if (
      actualDate !== start + index * dayMilliseconds
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Daily reporting dates are not consecutive.",
        path: ["daily_token_usage", index, "day"],
      });
    }
  });

  // Token KPI reconciliation.

  if (
    value.kpis.total_tokens !== client.total_tokens ||
    value.kpis.prompt_tokens !== client.prompt_tokens_sum ||
    value.kpis.output_tokens !== client.output_tokens_sum ||
    value.kpis.total_requests !== client.request_count ||
    value.kpis.total_sessions !== client.session_count ||
    value.kpis.avg_tokens_per_request !==
      client.avg_tokens_per_request
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Token KPI reconciliation failed.",
    });
  }

  // Daily token reconciliation.

  const dailyTokens = value.daily_token_usage
    .map((row) => row.total_tokens)
    .filter(
      (tokens): tokens is number => tokens !== null,
    );

  const dailyTotal =
    dailyTokens.length > 0
      ? dailyTokens.reduce(
          (total, tokens) => total + tokens,
          0,
        )
      : null;

  if (dailyTotal !== client.total_tokens) {
    ctx.addIssue({
      code: "custom",
      message: "Daily token totals do not reconcile.",
    });
  }
});

// ============================================================
// SECTION 11 - Exported TypeScript Types
// ============================================================

export type GitHubSurfaceKPIs = z.infer<
  typeof githubSurfaceKpisSchema
>;

export type GitHubTokenSummary = z.infer<
  typeof githubTokenSummarySchema
>;

export type GitHubDailyTokenUsage = z.infer<
  typeof githubDailyTokenUsageSchema
>;

export type GitHubTokenDistribution = z.infer<
  typeof githubTokenDistributionSchema
>;

export type GitHubSurfaceDimensions = z.infer<
  typeof githubSurfaceDimensionsSchema
>;

export type GitHubSurfaceMetrics = z.infer<
  typeof githubSurfaceMetricsSchema
>;

export type GitHubSurfaceAnalytics = z.infer<
  typeof githubSurfaceAnalyticsSchema
>;

export type GitHubSurfaceDataQuality = z.infer<
  typeof githubSurfaceDataQualitySchema
>;

export type GitHubCopilotSurfacesResponse = z.infer<
  typeof githubCopilotSurfacesSchema
>;

// ============================================================
// SECTION 12 - Public Response Parser
// ============================================================

export function parseGitHubCopilotSurfacesResponse(
  payload: unknown,
): GitHubCopilotSurfacesResponse {
  return githubCopilotSurfacesSchema.parse(payload);
}
