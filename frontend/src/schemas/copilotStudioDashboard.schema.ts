import { z } from "zod";


/* ============================================================
   SECTION 01 - Common Validation Types
   ============================================================ */

const count = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const percentage = z
  .number()
  .finite()
  .min(0)
  .max(100);

const nonNegativeNumber = z
  .number()
  .finite()
  .nonnegative();

const nullableCount = count.nullable();

const nullablePercentage = percentage.nullable();

const nullableNumber = nonNegativeNumber.nullable();

const nonEmptyString = z
  .string()
  .min(1);

const timestamp = z
  .string()
  .datetime({
    offset: true,
  });

const nullableTimestamp = timestamp.nullable();

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {

    const parsed = new Date(
      `${value}T00:00:00.000Z`,
    );

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );

  }, "Invalid calendar date");


/* ============================================================
   SECTION 02 - Monetary Precision
   ============================================================ */

/*
 * Backend Decimal values are received as JSON strings.
 * Preserve their precision instead of automatically
 * converting currency values into floating-point numbers.
 */

const decimalString = z
  .string()
  .regex(
    /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/,
  )
  .refine((value) => {

    const parsed = Number(value);

    return (
      Number.isFinite(parsed) &&
      parsed >= 0
    );

  }, "Invalid decimal value");

const positiveDecimalString =
  decimalString.refine(

    (value) => Number(value) > 0,

    "Expected a positive decimal value",
  );

const nullableMoney =
  decimalString.nullable();

const metric = z.union([

  count,

  nonNegativeNumber,

  z.null(),
]);

const metricRecord = z.record(
  z.string(),
  metric,
);

const countRecord = z.record(
  z.string(),
  count,
);


/* ============================================================
   SECTION 03 - Environments and Reporting Modes
   ============================================================ */

export const copilotStudioEnvironmentSchema =
  z.enum([

    "K-HUB-ENV",

    "PREPROD-COPILOT",
  ]);

export const copilotStudioEnvironmentScopeSchema =
  z.enum([

    "ALL",

    "K-HUB-ENV",

    "PREPROD-COPILOT",
  ]);

export const copilotStudioConversationModeSchema =
  z.enum([

    "business",

    "test",

    "all",
  ]);


/* ============================================================
   SECTION 04 - Shared Distribution Schemas
   ============================================================ */

export const copilotStudioDistributionSchema =
  z.object({

    label: z.string(),

    count,

    percentage: nullablePercentage,

  }).strict();


export const copilotStudioComponentDistributionSchema =
  copilotStudioDistributionSchema.extend({

    component_type: z.number().int().nullable(),

  }).strict();


/* ============================================================
   SECTION 05 - Dashboard Overview
   ============================================================ */

export const copilotStudioDashboardOverviewSchema =
  z.object({

    total_agents: count,

    configured_active_agents: count,

    agents_with_activity: count,

    total_components: count,

    total_topics: count,

    total_conversations: count,

    total_sessions: count,

    active_employees: count,

    active_departments: count,

    reportable_departments: count,

    total_messages: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    total_selected_tokens: nullableCount,

    reported_tokens: nullableCount,

    estimated_tokens: nullableCount,

    token_coverage_percentage: nullablePercentage,

    modeled_cost_usd: nullableMoney,

    modeled_cost_inr: nullableMoney,

    official_billing: z.literal(false),

  }).strict().superRefine((value, ctx) => {

    if (
      value.configured_active_agents >
      value.total_agents
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["configured_active_agents"],

        message: "Active agent inventory mismatch",
      });
    }

    if (
      value.total_topics >
      value.total_components
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["total_topics"],

        message: "Invalid topic inventory",
      });
    }

    if (
      value.reportable_departments >
      value.active_departments
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["reportable_departments"],

        message: "Invalid department inventory",
      });
    }

    if (
      value.total_selected_tokens === null &&
      (
        value.modeled_cost_usd !== null ||
        value.modeled_cost_inr !== null
      )
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["modeled_cost_usd"],

        message: "Cost cannot exist without token data",
      });
    }
  });


/* ============================================================
   SECTION 06 - Agent Environment Summary
   ============================================================ */

export const copilotStudioAgentEnvironmentSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    total_agents: count,

    active_agents: count,

    inactive_agents: count,

    unknown_state_agents: count,

    agents_with_publication_date: count,

    agents_without_publication_date: count,

    recently_created_agents: count,

    recently_modified_agents: count,

    provisioning_issues: count,

    active_percentage: nullablePercentage,

    inventory_percentage: nullablePercentage,

    latest_created_at: nullableTimestamp,

    latest_modified_at: nullableTimestamp,

  }).strict();


export const copilotStudioAgentInventorySchema =
  z.object({

    kpis: metricRecord,

    state_distribution: z.array(
      copilotStudioDistributionSchema,
    ),

    provisioning_distribution: z.array(
      copilotStudioDistributionSchema,
    ),

    environment_summary: z.array(
      copilotStudioAgentEnvironmentSchema,
    ),

  }).strict();


/* ============================================================
   SECTION 07 - Complete Agent Record
   ============================================================ */

export const copilotStudioAgentRecordSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    agent_id: nonEmptyString,

    name: z.string(),

    schema_name: z.string().nullable(),

    state_code: z.number().int().nullable(),

    state: z.string(),

    status_code: z.number().int().nullable(),

    provisioning_status: z.string(),

    language_code: z.number().int().nullable(),

    authentication_mode: z.number().int().nullable(),

    is_managed: z.boolean().nullable(),

    created_at: nullableTimestamp,

    modified_at: nullableTimestamp,

    published_at: nullableTimestamp,

    total_components: count,

    total_topics: count,

    active_topics: count,

    knowledge_sources: count,

    total_conversations: count,

    total_sessions: count,

    unique_sender_ids: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    last_activity_at: nullableTimestamp,

    total_selected_tokens: nullableCount,

    modeled_cost_usd: nullableMoney,

    modeled_cost_inr: nullableMoney,

    official_billing: z.literal(false),

  }).strict();


/* ============================================================
   SECTION 08 - Agent Components and Topics
   ============================================================ */

export const copilotStudioTopicRecordSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    component_id: nonEmptyString,

    name: z.string(),

    schema_name: z.string().nullable(),

    component_type: z.number().int().nullable(),

    component_type_name: z.string(),

    agent_id: z.string().nullable(),

    agent_name: z.string().nullable(),

    parent_component_id: z.string().nullable(),

    state_code: z.number().int().nullable(),

    state: z.string(),

    status_code: z.number().int().nullable(),

    language_code: z.number().int().nullable(),

    created_at: nullableTimestamp,

    modified_at: nullableTimestamp,

  }).strict();


export const copilotStudioComponentAnalyticsSchema =
  z.object({

    kpis: metricRecord,

    distribution: z.array(
      copilotStudioComponentDistributionSchema,
    ),

    topics: z.array(
      copilotStudioTopicRecordSchema,
    ),

  }).strict();


/* ============================================================
   SECTION 09 - Conversation Daily Trend
   ============================================================ */

export const copilotStudioConversationDailyTrendSchema =
  z.object({

    activity_date: calendarDate,

    conversations: count,

    sessions: count,

    unique_sender_ids: count,

    active_agents: count,

    user_messages: count,

    agent_messages: count,

    engaged_sessions: count,

    resolved_sessions: count,

    abandoned_sessions: count,

    escalated_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    average_duration_seconds: nullableNumber,

  }).strict();


/* ============================================================
   SECTION 10 - Conversation Mode Distribution
   ============================================================ */

export const copilotStudioModeSummarySchema =
  z.object({

    business_conversations: count,

    test_conversations: count,

    unknown_conversations: count,

    conflicting_conversations: count,

    all_conversations: count,

    test_percentage: nullablePercentage,

  }).strict();


/* ============================================================
   SECTION 11 - Environment Conversation Analytics
   ============================================================ */

export const copilotStudioConversationEnvironmentSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    conversations: count,

    sessions: count,

    active_agents: count,

    unique_sender_ids: count,

    user_messages: count,

    agent_messages: count,

    engaged_sessions: count,

    resolved_sessions: count,

    abandoned_sessions: count,

    escalated_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    average_duration_seconds: nullableNumber,

    conversation_percentage: nullablePercentage,

  }).strict();


/* ============================================================
   SECTION 12 - Conversation Analytics
   ============================================================ */

export const copilotStudioConversationAnalyticsSchema =
  z.object({

    kpis: metricRecord,

    mode_summary:
      copilotStudioModeSummarySchema,

    daily_trend: z.array(
      copilotStudioConversationDailyTrendSchema,
    ),

    channel_distribution: z.array(
      copilotStudioDistributionSchema,
    ),

    outcome_distribution: z.array(
      copilotStudioDistributionSchema,
    ),

    engagement_distribution: z.array(
      copilotStudioDistributionSchema,
    ),

    environment_summary: z.array(
      copilotStudioConversationEnvironmentSchema,
    ),

  }).strict();


/* ============================================================
   SECTION 13 - Employee Agent Usage
   ============================================================ */

export const copilotStudioEmployeeAgentUsageSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    agent_id: nonEmptyString,

    agent_name: z.string(),

    conversations: count,

    sessions: count,

    user_messages: count,

    agent_messages: count,

    engaged_sessions: count,

    resolved_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    last_activity_at: nullableTimestamp,

  }).strict();


/* ============================================================
   SECTION 14 - Complete Administrator Employee Record

   Individual employee details are enabled.
   Department minimum-group-size rules are not
   applied to individual employee records.
   ============================================================ */

export const copilotStudioEmployeeRecordSchema =
  z.object({

    employee_id: nonEmptyString,

    employee_name: nonEmptyString,

    email: z.string().nullable(),

    department: z.string(),

    job_title: z.string().nullable(),

    environments: z.array(
      copilotStudioEnvironmentSchema,
    ),

    total_conversations: count,

    total_sessions: count,

    active_days: count,

    agents_used: count,

    user_messages: count,

    agent_messages: count,

    total_messages: count,

    engaged_sessions: count,

    unengaged_sessions: count,

    resolved_sessions: count,

    abandoned_sessions: count,

    escalated_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    abandonment_rate: nullablePercentage,

    average_session_duration_seconds: nullableNumber,

    average_turns_per_session: nullableNumber,

    average_messages_per_conversation: nullableNumber,

    topic_recognitions: count,

    topic_redirects: count,

    error_events: count,

    first_activity_at: timestamp,

    last_activity_at: timestamp,

    usage_frequency: z.string(),

    agent_usage: z.array(
      copilotStudioEmployeeAgentUsageSchema,
    ),

    total_selected_tokens: nullableCount,

    reported_tokens: nullableCount,

    estimated_tokens: nullableCount,

    modeled_cost_usd: nullableMoney,

    modeled_cost_inr: nullableMoney,

    token_coverage_percentage: nullablePercentage,

    measured_conversations: count,

    official_billing: z.literal(false),

  }).strict().superRefine((value, ctx) => {

    if (
      value.measured_conversations >
      value.total_conversations
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["measured_conversations"],

        message: "Employee token coverage mismatch",
      });
    }

    if (
      Date.parse(value.first_activity_at) >
      Date.parse(value.last_activity_at)
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["last_activity_at"],

        message: "Invalid employee activity period",
      });
    }
  });


/* ============================================================
   SECTION 15 - Employee Usage Frequency
   ============================================================ */

export const copilotStudioEmployeeFrequencySchema =
  z.object({

    label: z.string(),

    employees: count,

    percentage: nullablePercentage,

  }).strict();


/* ============================================================
   SECTION 16 - Employee Activity Trend
   ============================================================ */

export const copilotStudioEmployeeDailyTrendSchema =
  z.object({

    activity_date: calendarDate,

    active_employees: count,

    conversations: count,

    sessions: count,

    active_agents: count,

    user_messages: count,

    agent_messages: count,

    engaged_sessions: count,

    resolved_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

  }).strict();


/* ============================================================
   SECTION 17 - Employee Analytics
   ============================================================ */

export const copilotStudioEmployeeAnalyticsSchema =
  z.object({

    kpis: metricRecord,

    usage_frequency: z.array(
      copilotStudioEmployeeFrequencySchema,
    ),

    daily_trend: z.array(
      copilotStudioEmployeeDailyTrendSchema,
    ),

    employees: z.array(
      copilotStudioEmployeeRecordSchema,
    ),

  }).strict().superRefine((value, ctx) => {

    const identities = new Set<string>();

    for (const employee of value.employees) {

      const identity =
        employee.employee_id.toLowerCase();

      if (identities.has(identity)) {

        ctx.addIssue({

          code: "custom",

          path: ["employees"],

          message: "Duplicate employee identity",
        });

        break;
      }

      identities.add(identity);
    }
  });


/* ============================================================
   SECTION 18 - Department Records
   ============================================================ */

export const copilotStudioDepartmentRecordSchema =
  z.object({

    department: z.string(),

    active_employees: count,

    total_conversations: count,

    total_sessions: count,

    active_agents: count,

    active_days: count,

    user_messages: count,

    agent_messages: count,

    engaged_sessions: count,

    unengaged_sessions: count,

    resolved_sessions: count,

    abandoned_sessions: count,

    escalated_sessions: count,

    engagement_rate: nullablePercentage,

    resolution_rate: nullablePercentage,

    abandonment_rate: nullablePercentage,

    average_session_duration_seconds: nullableNumber,

    average_conversations_per_employee: nullableNumber,

    average_sessions_per_employee: nullableNumber,

    employee_share_percentage: nullablePercentage,

    conversation_share_percentage: nullablePercentage,

    last_activity_at: nullableTimestamp,

    total_selected_tokens: nullableCount,

    reported_tokens: nullableCount,

    estimated_tokens: nullableCount,

    modeled_cost_usd: nullableMoney,

    modeled_cost_inr: nullableMoney,

    token_coverage_percentage: nullablePercentage,

    official_billing: z.literal(false),

  }).strict();


/* ============================================================
   SECTION 19 - Department Daily Trend
   ============================================================ */

export const copilotStudioDepartmentDailyTrendSchema =
  z.object({

    activity_date: calendarDate,

    department: z.string(),

    active_employees: count,

    conversations: count,

    sessions: count,

    user_messages: count,

    agent_messages: count,

  }).strict();


/* ============================================================
   SECTION 20 - Department Analytics
   ============================================================ */

export const copilotStudioDepartmentAnalyticsSchema =
  z.object({

    departments: z.array(
      copilotStudioDepartmentRecordSchema,
    ),

    minimum_group_size: z
      .number()
      .int()
      .positive(),

    suppressed_departments: count,

    daily_trend: z.array(
      copilotStudioDepartmentDailyTrendSchema,
    ),

  }).strict().superRefine((value, ctx) => {

    for (const department of value.departments) {

      if (
        department.active_employees <
        value.minimum_group_size
      ) {

        ctx.addIssue({

          code: "custom",

          path: ["departments"],

          message: "Department group protection failed",
        });

        break;
      }
    }

    for (const row of value.daily_trend) {

      if (
        row.active_employees <
        value.minimum_group_size
      ) {

        ctx.addIssue({

          code: "custom",

          path: ["daily_trend"],

          message: "Department daily group protection failed",
        });

        break;
      }
    }
  });


/* ============================================================
   SECTION 21 - Daily Token Usage
   ============================================================ */

export const copilotStudioTokenDailyTrendSchema =
  z.object({

    activity_date: calendarDate,

    conversations: count,

    reported_conversations: count,

    estimated_conversations: count,

    unavailable_conversations: count,

    total_tokens: nullableCount,

    reported_tokens: nullableCount,

    estimated_tokens: nullableCount,

    coverage_percentage: nullablePercentage,

    average_tokens_per_conversation: nullableNumber,

  }).strict();


/* ============================================================
   SECTION 22 - Environment Token Usage
   ============================================================ */

export const copilotStudioEnvironmentTokenSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    conversations: count,

    reported_conversations: count,

    estimated_conversations: count,

    unavailable_conversations: count,

    total_tokens: nullableCount,

    reported_tokens: nullableCount,

    estimated_tokens: nullableCount,

    average_tokens_per_conversation: nullableNumber,

    token_share_percentage: nullablePercentage,

    coverage_percentage: nullablePercentage,

  }).strict();


/* ============================================================
   SECTION 23 - Agent Token Usage
   ============================================================ */

export const copilotStudioAgentTokenSchema =
  copilotStudioEnvironmentTokenSchema.extend({

    agent_id: nonEmptyString,

    agent_name: z.string(),

  }).strict();


/* ============================================================
   SECTION 24 - Token Analytics
   ============================================================ */

export const copilotStudioTokenAnalyticsSchema =
  z.object({

    kpis: metricRecord,

    tokenizer_encoding: nonEmptyString,

    daily_trend: z.array(
      copilotStudioTokenDailyTrendSchema,
    ),

    agent_usage: z.array(
      copilotStudioAgentTokenSchema,
    ),

    environment_usage: z.array(
      copilotStudioEnvironmentTokenSchema,
    ),

  }).strict();


/* ============================================================
   SECTION 25 - Cost Configuration
   ============================================================ */

export const copilotStudioCostConfigurationSchema =
  z.object({

    cost_per_token_usd:
      positiveDecimalString,

    usd_to_inr_rate:
      positiveDecimalString,

    exchange_rate_date:
      calendarDate,

    cost_model:
      z.string(),

    official_billing:
      z.literal(false),

  }).strict();


/* ============================================================
   SECTION 26 - Currency Cost
   ============================================================ */

export const copilotStudioCurrencyCostSchema =
  z.object({

    tokens: nullableCount,

    cost_usd: nullableMoney,

    cost_inr: nullableMoney,

  }).strict();


/* ============================================================
   SECTION 27 - Complete Cost Breakdown
   ============================================================ */

export const copilotStudioCostBreakdownSchema =
  z.object({

    total:
      copilotStudioCurrencyCostSchema,

    reported:
      copilotStudioCurrencyCostSchema,

    estimated:
      copilotStudioCurrencyCostSchema,

    conversations: count,

    reported_conversations: count,

    estimated_conversations: count,

    unavailable_conversations: count,

    coverage_percentage: nullablePercentage,

    average_cost_usd: nullableMoney,

    average_cost_inr: nullableMoney,

  }).strict().superRefine((value, ctx) => {

    const classified =

      value.reported_conversations +

      value.estimated_conversations +

      value.unavailable_conversations;

    if (classified !== value.conversations) {

      ctx.addIssue({

        code: "custom",

        path: ["conversations"],

        message: "Token classification mismatch",
      });
    }
  });


/* ============================================================
   SECTION 28 - Daily Cost
   ============================================================ */

export const copilotStudioDailyCostSchema =
  z.object({

    activity_date: calendarDate,

    breakdown:
      copilotStudioCostBreakdownSchema,

  }).strict();


/* ============================================================
   SECTION 29 - Environment and Agent Costs
   ============================================================ */

export const copilotStudioEnvironmentCostSchema =
  z.object({

    environment:
      copilotStudioEnvironmentSchema,

    breakdown:
      copilotStudioCostBreakdownSchema,

    cost_share_percentage:
      nullablePercentage,

  }).strict();


export const copilotStudioAgentCostSchema =
  copilotStudioEnvironmentCostSchema.extend({

    agent_id: nonEmptyString,

    agent_name: z.string(),

  }).strict();


/* ============================================================
   SECTION 30 - Cost Analytics
   ============================================================ */

export const copilotStudioCostAnalyticsSchema =
  z.object({

    configuration:
      copilotStudioCostConfigurationSchema,

    overview:
      copilotStudioCostBreakdownSchema,

    daily_trend: z.array(
      copilotStudioDailyCostSchema,
    ),

    agent_costs: z.array(
      copilotStudioAgentCostSchema,
    ),

    environment_costs: z.array(
      copilotStudioEnvironmentCostSchema,
    ),

    unmapped_agent_cost:
      copilotStudioCurrencyCostSchema,

    unattributed_sender_cost:
      copilotStudioCurrencyCostSchema,

    official_billing:
      z.literal(false),

    copilot_credits_available:
      z.literal(false),

  }).strict();


/* ============================================================
   SECTION 31 - Data Quality
   ============================================================ */

export const copilotStudioDataQualitySchema =
  z.object({

    agents: countRecord,

    components: countRecord,

    conversations: countRecord,

    employees: countRecord,

    tokens: countRecord,

  }).strict();


/* ============================================================
   SECTION 32 - Administrator Data Policy
   ============================================================ */

export const copilotStudioDataPolicySchema =
  z.object({

    employee_details_included:
      z.literal(true),

    department_details_included:
      z.literal(true),

    identifiable_details_persisted_by_service:
      z.literal(false),

    raw_transcripts_included:
      z.literal(false),

    official_billing_available:
      z.literal(false),

  }).strict();


/* ============================================================
   SECTION 33 - Complete Dashboard Response
   ============================================================ */

export const copilotStudioDashboardSchema =
  z.object({

    data_available:
      z.boolean(),

    source:
      z.literal("dataverse_live"),

    generated_at:
      timestamp,

    period_start:
      timestamp,

    period_end:
      timestamp,

    environment_scope:
      copilotStudioEnvironmentScopeSchema,

    environments: z.array(
      copilotStudioEnvironmentSchema,
    ),

    mode:
      copilotStudioConversationModeSchema,

    overview:
      copilotStudioDashboardOverviewSchema,

    agent_inventory:
      copilotStudioAgentInventorySchema,

    components:
      copilotStudioComponentAnalyticsSchema,

    conversation_analytics:
      copilotStudioConversationAnalyticsSchema,

    employee_analytics:
      copilotStudioEmployeeAnalyticsSchema,

    department_analytics:
      copilotStudioDepartmentAnalyticsSchema,

    token_analytics:
      copilotStudioTokenAnalyticsSchema,

    cost_analytics:
      copilotStudioCostAnalyticsSchema,

    agents: z.array(
      copilotStudioAgentRecordSchema,
    ),

    data_quality:
      copilotStudioDataQualitySchema,

    data_policy:
      copilotStudioDataPolicySchema,

    limitations:
      z.array(z.string()),

  }).strict().superRefine((value, ctx) => {

    const issue = (
      path: string[],
      message: string,
    ) => {

      ctx.addIssue({

        code: "custom",

        path,

        message,
      });
    };

    /* Reporting period */

    if (
      Date.parse(value.period_start) >=
      Date.parse(value.period_end)
    ) {

      issue(

        ["period_end"],

        "Invalid reporting period",
      );
    }

    /* Environment uniqueness */

    if (
      new Set(value.environments).size !==
      value.environments.length
    ) {

      issue(

        ["environments"],

        "Duplicate reporting environments",
      );
    }

    if (
      value.environment_scope !== "ALL" &&
      (
        value.environments.length !== 1 ||
        value.environments[0] !==
          value.environment_scope
      )
    ) {

      issue(

        ["environment_scope"],

        "Reporting environment mismatch",
      );
    }

    /* Agent inventory reconciliation */

    if (
      value.agents.length !==
      value.overview.total_agents
    ) {

      issue(

        ["agents"],

        "Agent inventory count mismatch",
      );
    }

    /* Employee inventory reconciliation */

    if (
      value.employee_analytics.employees.length !==
      value.overview.active_employees
    ) {

      issue(

        ["employee_analytics", "employees"],

        "Employee inventory count mismatch",
      );
    }

    /* Department reconciliation */

    if (
      value.department_analytics.departments.length !==
      value.overview.reportable_departments
    ) {

      issue(

        ["department_analytics", "departments"],

        "Department inventory count mismatch",
      );
    }

    /* Token reconciliation */

    if (
      value.cost_analytics.overview.total.tokens !==
      value.overview.total_selected_tokens
    ) {

      issue(

        ["cost_analytics", "overview", "total"],

        "Dashboard token count mismatch",
      );
    }

    /* USD cost reconciliation */

    if (
      value.cost_analytics.overview.total.cost_usd !==
      value.overview.modeled_cost_usd
    ) {

      issue(

        ["overview", "modeled_cost_usd"],

        "Dashboard USD cost mismatch",
      );
    }

    /* INR cost reconciliation */

    if (
      value.cost_analytics.overview.total.cost_inr !==
      value.overview.modeled_cost_inr
    ) {

      issue(

        ["overview", "modeled_cost_inr"],

        "Dashboard INR cost mismatch",
      );
    }
  });


/* ============================================================
   SECTION 34 - Snapshot Status Response
   ============================================================ */

export const copilotStudioSnapshotStatusSchema =
  z.object({

    data_available:
      z.boolean(),

    source:
      z.literal("postgresql"),

    sync_run_id:
      count.nullable().optional(),

    status:
      z.string().nullable().optional(),

    period_start:
      nullableTimestamp.optional(),

    period_end:
      nullableTimestamp.optional(),

    last_sync_at:
      nullableTimestamp.optional(),

    environment_scope:
      copilotStudioEnvironmentScopeSchema
        .nullable()
        .optional(),

    mode:
      copilotStudioConversationModeSchema
        .nullable()
        .optional(),

    official_billing:
      z.literal(false).default(false),

  }).strict();


/* ============================================================
   SECTION 35 - Exported TypeScript Types
   ============================================================ */

export type CopilotStudioEnvironment =
  z.infer<
    typeof copilotStudioEnvironmentSchema
  >;

export type CopilotStudioEnvironmentScope =
  z.infer<
    typeof copilotStudioEnvironmentScopeSchema
  >;

export type CopilotStudioConversationMode =
  z.infer<
    typeof copilotStudioConversationModeSchema
  >;

export type CopilotStudioDashboardOverview =
  z.infer<
    typeof copilotStudioDashboardOverviewSchema
  >;

export type CopilotStudioAgentRecord =
  z.infer<
    typeof copilotStudioAgentRecordSchema
  >;

export type CopilotStudioTopicRecord =
  z.infer<
    typeof copilotStudioTopicRecordSchema
  >;

export type CopilotStudioAgentInventory =
  z.infer<
    typeof copilotStudioAgentInventorySchema
  >;

export type CopilotStudioComponentAnalytics =
  z.infer<
    typeof copilotStudioComponentAnalyticsSchema
  >;

export type CopilotStudioConversationAnalytics =
  z.infer<
    typeof copilotStudioConversationAnalyticsSchema
  >;

export type CopilotStudioEmployeeRecord =
  z.infer<
    typeof copilotStudioEmployeeRecordSchema
  >;

export type CopilotStudioEmployeeAgentUsage =
  z.infer<
    typeof copilotStudioEmployeeAgentUsageSchema
  >;

export type CopilotStudioEmployeeAnalytics =
  z.infer<
    typeof copilotStudioEmployeeAnalyticsSchema
  >;

export type CopilotStudioDepartmentRecord =
  z.infer<
    typeof copilotStudioDepartmentRecordSchema
  >;

export type CopilotStudioDepartmentAnalytics =
  z.infer<
    typeof copilotStudioDepartmentAnalyticsSchema
  >;

export type CopilotStudioTokenAnalytics =
  z.infer<
    typeof copilotStudioTokenAnalyticsSchema
  >;

export type CopilotStudioCostAnalytics =
  z.infer<
    typeof copilotStudioCostAnalyticsSchema
  >;

export type CopilotStudioCostConfiguration =
  z.infer<
    typeof copilotStudioCostConfigurationSchema
  >;

export type CopilotStudioCurrencyCost =
  z.infer<
    typeof copilotStudioCurrencyCostSchema
  >;

export type CopilotStudioDataQuality =
  z.infer<
    typeof copilotStudioDataQualitySchema
  >;

export type CopilotStudioDashboardResponse =
  z.infer<
    typeof copilotStudioDashboardSchema
  >;

export type CopilotStudioSnapshotStatusResponse =
  z.infer<
    typeof copilotStudioSnapshotStatusSchema
  >;


/* ============================================================
   SECTION 36 - Safe Schema Validation Error
   ============================================================ */

export class CopilotStudioDashboardSchemaError
  extends Error {

  constructor() {

    super(
      "Copilot Studio returned an invalid analytics response.",
    );

    this.name =
      "CopilotStudioDashboardSchemaError";
  }
}


/* ============================================================
   SECTION 37 - Dashboard Response Parser
   ============================================================ */

export function parseCopilotStudioDashboardResponse(

  payload: unknown,

): CopilotStudioDashboardResponse {

  const result =
    copilotStudioDashboardSchema.safeParse(
      payload,
    );

  if (!result.success) {

    /*
     * Do not expose raw response data or employee
     * identities through validation error messages.
     */

    throw new CopilotStudioDashboardSchemaError();
  }

  return result.data;
}


/* ============================================================
   SECTION 38 - Snapshot Response Parser
   ============================================================ */

export function parseCopilotStudioSnapshotStatusResponse(

  payload: unknown,

): CopilotStudioSnapshotStatusResponse {

  const result =
    copilotStudioSnapshotStatusSchema.safeParse(
      payload,
    );

  if (!result.success) {

    throw new CopilotStudioDashboardSchemaError();
  }

  return result.data;
}


/* ============================================================
   SECTION 39 - Currency Conversion for Visualization
   ============================================================ */

/*
 * Use only for visualization and chart rendering.
 * The original backend decimal string remains unchanged.
 */

export function copilotStudioMoneyToNumber(

  value: string | null,

): number | null {

  if (value === null) {

    return null;
  }

  const validated =
    decimalString.safeParse(value);

  if (!validated.success) {

    return null;
  }

  return Number(validated.data);
}