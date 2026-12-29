import { z } from "zod";

/* ============================================================
   AI Usage Pulse - GitHub Copilot Users and Activity

   Frontend runtime response validation.

   Supports:

   - Developer dashboard
   - Activity distribution
   - Developer rankings
   - AI credit consumption
   - Coding productivity
   - Developer directory
   - Individual developer profiles
   - Daily activity history
   - Pagination and filtering
   - Engagement insights
   - Reporting quality

   GitHub usernames are used for developer display.
   ============================================================ */


/* ============================================================
   SECTION 01 - Shared Validation Types
   ============================================================ */

const countSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const positiveIdSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

const nullableCountSchema =
  countSchema.nullable();

const nonNegativeNumberSchema = z
  .number()
  .finite()
  .nonnegative();

const nullableNumberSchema =
  nonNegativeNumberSchema.nullable();

const percentageSchema = z
  .number()
  .finite()
  .min(0)
  .max(100);

const nullablePercentageSchema =
  percentageSchema.nullable();

const dayCountSchema = z
  .number()
  .int()
  .min(0)
  .max(28);

const rankSchema = z
  .number()
  .int()
  .min(1)
  .max(10);

const shortTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(255);

const descriptionSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000);

const pageNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(100000);

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(100);


/* ============================================================
   SECTION 02 - Date and Timestamp Validation
   ============================================================ */

const dateSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    "Invalid reporting date.",
  )
  .refine(

    (value) => {

      const parsed = new Date(
        `${value}T00:00:00Z`,
      );

      return (

        !Number.isNaN(parsed.getTime()) &&

        parsed.toISOString().slice(0, 10)
          === value

      );

    },

    "Invalid calendar date.",

  );

const timestampSchema = z
  .string()
  .datetime({
    offset: true,
  });

const nullableDateSchema =
  dateSchema.nullable();

const nullableTimestampSchema =
  timestampSchema.nullable();


/* ============================================================
   SECTION 03 - Developer Activity Status
   ============================================================ */

export const githubDeveloperActivityStatusSchema =
  z.enum([

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

  ]);

export type GitHubDeveloperActivityStatus =
  z.infer<
    typeof githubDeveloperActivityStatusSchema
  >;


/* ============================================================
   SECTION 04 - Directory Filter Types
   ============================================================ */

export const githubDeveloperActivityFilterSchema =
  z.enum([

    "all",

    "active",

    "no_observed_activity",

    "no_usage_records",

    "insufficient_telemetry",

  ]);

export const githubDeveloperLicenseFilterSchema =
  z.enum([

    "all",

    "assigned",

    "unassigned",

  ]);

export const githubDeveloperSortFieldSchema =
  z.enum([

    "github_login",

    "active_days",

    "ai_credits_used",

    "code_generation_activity_count",

    "code_acceptance_activity_count",

    "lines_added",

    "last_observed_activity",

    "license_last_activity_at",

  ]);

export const githubDeveloperSortDirectionSchema =
  z.enum([

    "asc",

    "desc",

  ]);

export type GitHubDeveloperActivityFilter =
  z.infer<
    typeof githubDeveloperActivityFilterSchema
  >;

export type GitHubDeveloperLicenseFilter =
  z.infer<
    typeof githubDeveloperLicenseFilterSchema
  >;

export type GitHubDeveloperSortField =
  z.infer<
    typeof githubDeveloperSortFieldSchema
  >;

export type GitHubDeveloperSortDirection =
  z.infer<
    typeof githubDeveloperSortDirectionSchema
  >;


/* ============================================================
   SECTION 05 - Dashboard Request Parameters
   ============================================================ */

export const githubCopilotUsersQuerySchema = z
  .object({

    search: z
      .string()
      .max(100)
      .refine(
        (value) =>
          !Array.from(value).some(
            (character) =>
              character.charCodeAt(0) < 32,
          ),
        "Invalid developer search.",
      )
      .transform(
        (value) => value.trim(),
      )
      .optional(),

    activity_status:
      githubDeveloperActivityFilterSchema.optional(),

    license_status:
      githubDeveloperLicenseFilterSchema.optional(),

    sort_by:
      githubDeveloperSortFieldSchema.optional(),

    sort_direction:
      githubDeveloperSortDirectionSchema.optional(),

    page:
      pageNumberSchema.optional(),

    page_size:
      pageSizeSchema.optional(),

  })
  .strict();

export type GitHubCopilotUsersQuery =
  z.infer<
    typeof githubCopilotUsersQuerySchema
  >;


/* ============================================================
   SECTION 06 - Shared Calculation Helpers
   ============================================================ */

function calculatePercentage(

  numerator: number,

  denominator: number,

): number | null {

  if (denominator <= 0) {

    return null;

  }

  return (
    numerator / denominator
  ) * 100;

}

function matchesPercentage(

  actual: number | null,

  numerator: number,

  denominator: number,

): boolean {

  const expected = calculatePercentage(

    numerator,

    denominator,

  );

  if (expected === null) {

    return actual === null;

  }

  if (actual === null) {

    return false;

  }

  // Allow backend rounding to two decimal places.

  return Math.abs(
    actual - expected,
  ) <= 0.005001;

}

function validReportingPeriod(

  start: string,

  end: string,

): boolean {

  const startTime = Date.parse(
    `${start}T00:00:00Z`,
  );

  const endTime = Date.parse(
    `${end}T00:00:00Z`,
  );

  return (

    Number.isFinite(startTime) &&

    Number.isFinite(endTime) &&

    endTime - startTime ===
      27 * 24 * 60 * 60 * 1000

  );

}

function reportingDay(

  start: string,

  offset: number,

): string {

  const date = new Date(
    `${start}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {

    return "";

  }

  date.setUTCDate(
    date.getUTCDate() + offset,
  );

  return date.toISOString().slice(0, 10);

}


/* ============================================================
   SECTION 07 - Developer KPI Schema
   ============================================================ */

export const githubDeveloperKpisSchema = z
  .object({

    total_developers:
      countSchema,

    assigned_licenses:
      countSchema,

    active_developers:
      countSchema,

    active_assigned_developers:
      countSchema,

    no_observed_activity:
      countSchema,

    no_usage_records:
      countSchema,

    insufficient_telemetry:
      countSchema,

    without_current_license:
      countSchema,

    observed_adoption_percentage:
      nullablePercentageSchema,

    total_ai_credits:
      nullableNumberSchema,

    developers_with_credit_data:
      countSchema,

    total_active_days:
      nullableCountSchema,

    average_active_days:
      nonNegativeNumberSchema
        .max(28)
        .nullable(),

    total_interactions:
      nullableCountSchema,

    code_generation_activities:
      nullableCountSchema,

    code_acceptance_activities:
      nullableCountSchema,

    lines_added:
      nullableCountSchema,

    lines_deleted:
      nullableCountSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (
      data.assigned_licenses >
      data.total_developers
    ) {

      context.addIssue({

        code: "custom",

        path: ["assigned_licenses"],

        message:
          "Assigned licenses exceed total developers.",

      });

    }

    if (
      data.active_developers >
      data.total_developers
    ) {

      context.addIssue({

        code: "custom",

        path: ["active_developers"],

        message:
          "Active developer count exceeds total.",

      });

    }

    if (

      data.active_assigned_developers >
        data.assigned_licenses ||

      data.active_assigned_developers >
        data.active_developers

    ) {

      context.addIssue({

        code: "custom",

        path: ["active_assigned_developers"],

        message:
          "Invalid active assigned developer count.",

      });

    }

    if (

      data.assigned_licenses +
        data.without_current_license !==
        data.total_developers

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Developer license reconciliation failed.",

      });

    }

    if (

      data.active_developers -
        data.active_assigned_developers >
        data.without_current_license

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid unassigned developer activity.",

      });

    }

    const classified =

      data.active_assigned_developers +

      data.no_observed_activity +

      data.no_usage_records +

      data.insufficient_telemetry;

    if (classified !== data.assigned_licenses) {

      context.addIssue({

        code: "custom",

        message:
          "Developer activity classifications do not reconcile.",

      });

    }

    if (

      !matchesPercentage(

        data.observed_adoption_percentage,

        data.active_assigned_developers,

        data.assigned_licenses,

      )

    ) {

      context.addIssue({

        code: "custom",

        path: ["observed_adoption_percentage"],

        message:
          "Invalid adoption percentage.",

      });

    }

    if (
      data.developers_with_credit_data >
      data.total_developers
    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid developer AI credit coverage.",

      });

    }

    if (

      (data.developers_with_credit_data === 0) !==

      (data.total_ai_credits === null)

    ) {

      context.addIssue({

        code: "custom",

        message:
          "AI credit availability mismatch.",

      });

    }

    if (

      data.total_active_days !== null &&

      (

        data.total_active_days >
          data.active_developers * 28 ||

        data.total_active_days <
          data.active_developers

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid total active days.",

      });

    }

    if (

      data.active_developers === 0 &&

      data.average_active_days !== null

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Average active days must be unavailable.",

      });

    }

    if (

      data.active_developers > 0 &&

      data.total_active_days !== null

    ) {

      const expectedAverage =

        data.total_active_days /
        data.active_developers;

      if (

        data.average_active_days === null ||

        Math.abs(

          data.average_active_days -
          expectedAverage

        ) > 0.005001

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Average active days mismatch.",

        });

      }

    }

  });

export type GitHubDeveloperKpis =
  z.infer<
    typeof githubDeveloperKpisSchema
  >;


/* ============================================================
   SECTION 08 - Activity Distribution Schema
   ============================================================ */

export const githubDeveloperActivityDistributionSchema =
  z.object({

    status:
      githubDeveloperActivityStatusSchema,

    label:
      shortTextSchema,

    developers:
      countSchema,

    percentage:
      nullablePercentageSchema,

  }).strict();

export type GitHubDeveloperActivityDistribution =
  z.infer<
    typeof githubDeveloperActivityDistributionSchema
  >;


/* ============================================================
   SECTION 09 - Developer Activity Ranking
   ============================================================ */

export const githubDeveloperRankingSchema = z
  .object({

    rank:
      rankSchema,

    github_user_id:
      positiveIdSchema,

    github_login:
      shortTextSchema,

    active_days:
      dayCountSchema,

    reported_days:
      dayCountSchema,

    known_activity_days:
      dayCountSchema,

    observed_day_activity_percentage:
      nullablePercentageSchema,

    ai_credits_used:
      nullableNumberSchema,

    license_assigned:
      z.boolean(),

    last_observed_activity:
      dateSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (

      data.active_days === 0 ||

      data.active_days >
        data.known_activity_days ||

      data.known_activity_days >
        data.reported_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid ranked developer activity.",

      });

    }

    if (

      !matchesPercentage(

        data.observed_day_activity_percentage,

        data.active_days,

        data.known_activity_days,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid ranked developer activity percentage.",

      });

    }

  });

export type GitHubDeveloperRanking =
  z.infer<
    typeof githubDeveloperRankingSchema
  >;


/* ============================================================
   SECTION 10 - Developer AI Credit Ranking
   ============================================================ */

export const githubDeveloperCreditRankingSchema = z
  .object({

    rank:
      rankSchema,

    github_user_id:
      positiveIdSchema,

    github_login:
      shortTextSchema,

    ai_credits_used:
      nonNegativeNumberSchema.positive(),

    credit_share_percentage:
      nullablePercentageSchema,

    credit_reporting_days:
      dayCountSchema,

    active_days:
      dayCountSchema,

    license_assigned:
      z.boolean(),

  })
  .strict()
  .refine(

    (data) =>
      data.credit_reporting_days > 0,

    "Credit reporting days are required.",

  );

export type GitHubDeveloperCreditRanking =
  z.infer<
    typeof githubDeveloperCreditRankingSchema
  >;


/* ============================================================
   SECTION 11 - Coding Productivity Ranking
   ============================================================ */

export const githubDeveloperProductivityRankingSchema =
  z.object({

    rank:
      rankSchema,

    github_user_id:
      positiveIdSchema,

    github_login:
      shortTextSchema,

    code_generation_activity_count:
      countSchema.positive(),

    code_acceptance_activity_count:
      nullableCountSchema,

    lines_added:
      nullableCountSchema,

    lines_deleted:
      nullableCountSchema,

    user_initiated_interaction_count:
      nullableCountSchema,

    active_days:
      dayCountSchema.min(1),

  }).strict();

export type GitHubDeveloperProductivityRanking =
  z.infer<
    typeof githubDeveloperProductivityRankingSchema
  >;


/* ============================================================
   SECTION 12 - Daily Developer Activity
   ============================================================ */

export const githubDeveloperDailyActivitySchema = z
  .object({

    day:
      dateSchema,

    observed:
      z.boolean(),

    reported_developers:
      nullableCountSchema,

    active_developers:
      nullableCountSchema,

    ai_credits_used:
      nullableNumberSchema,

    code_generation_activity_count:
      nullableCountSchema,

    code_acceptance_activity_count:
      nullableCountSchema,

    lines_added:
      nullableCountSchema,

    lines_deleted:
      nullableCountSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (!data.observed) {

      const metrics = [

        data.reported_developers,

        data.active_developers,

        data.ai_credits_used,

        data.code_generation_activity_count,

        data.code_acceptance_activity_count,

        data.lines_added,

        data.lines_deleted,

      ];

      if (

        metrics.some(
          (value) => value !== null,
        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Unobserved day contains developer metrics.",

        });

      }

      return;

    }

    if (

      data.reported_developers === null ||

      data.reported_developers <= 0 ||

      data.active_developers === null ||

      data.active_developers >
        data.reported_developers

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid daily developer activity.",

      });

    }

  });

export type GitHubDeveloperDailyActivity =
  z.infer<
    typeof githubDeveloperDailyActivitySchema
  >;


/* ============================================================
   SECTION 13 - Developer Directory Record
   ============================================================ */

export const githubDeveloperRecordSchema = z
  .object({

    /* GitHub identity */

    github_user_id:
      positiveIdSchema,

    github_login:
      shortTextSchema,

    /* License information */

    license_assigned:
      z.boolean(),

    license_plan:
      shortTextSchema.nullable(),

    license_created_at:
      nullableTimestampSchema,

    license_last_activity_at:
      nullableTimestampSchema,

    last_activity_editor:
      shortTextSchema.nullable(),

    pending_cancellation_date:
      nullableDateSchema,

    /* Developer engagement */

    activity_status:
      githubDeveloperActivityStatusSchema,

    active_days:
      dayCountSchema,

    reported_days:
      dayCountSchema,

    known_activity_days:
      dayCountSchema,

    telemetry_days:
      dayCountSchema,

    credit_reporting_days:
      dayCountSchema,

    first_observed_activity:
      nullableDateSchema,

    last_observed_activity:
      nullableDateSchema,

    observed_day_activity_percentage:
      nullablePercentageSchema,

    /* AI credit consumption */

    ai_credits_used:
      nullableNumberSchema,

    /* Productivity */

    user_initiated_interaction_count:
      nullableCountSchema,

    code_generation_activity_count:
      nullableCountSchema,

    code_acceptance_activity_count:
      nullableCountSchema,

    lines_added:
      nullableCountSchema,

    lines_deleted:
      nullableCountSchema,

    suggested_lines_to_add:
      nullableCountSchema,

    suggested_lines_to_delete:
      nullableCountSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (

      data.active_days >
        data.known_activity_days ||

      data.known_activity_days >
        data.reported_days ||

      data.telemetry_days >
        data.reported_days ||

      data.credit_reporting_days >
        data.reported_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Inconsistent developer reporting days.",

      });

    }

    if (

      (data.credit_reporting_days === 0) !==

      (data.ai_credits_used === null)

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Developer AI credit availability mismatch.",

      });

    }

    const expectedStatus: GitHubDeveloperActivityStatus =

      data.active_days > 0

        ? "active"

        : data.reported_days === 0

          ? "no_usage_records"

          : data.telemetry_days < data.reported_days ||

              data.known_activity_days <
                data.reported_days

            ? "insufficient_telemetry"

            : "no_observed_activity";

    if (data.activity_status !== expectedStatus) {

      context.addIssue({

        code: "custom",

        path: ["activity_status"],

        message:
          "Developer activity classification mismatch.",

      });

    }

    if (data.active_days > 0) {

      if (

        data.first_observed_activity === null ||

        data.last_observed_activity === null ||

        data.first_observed_activity >
          data.last_observed_activity

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Invalid developer activity dates.",

        });

      }

    } else if (

      data.first_observed_activity !== null ||

      data.last_observed_activity !== null

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Unexpected developer activity dates.",

      });

    }

    if (

      !matchesPercentage(

        data.observed_day_activity_percentage,

        data.active_days,

        data.known_activity_days,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Developer activity percentage mismatch.",

      });

    }

  });

export type GitHubDeveloperRecord =
  z.infer<
    typeof githubDeveloperRecordSchema
  >;


/* ============================================================
   SECTION 14 - Developer Pagination
   ============================================================ */

export const githubDeveloperPaginationSchema = z
  .object({

    page:
      pageNumberSchema,

    page_size:
      pageSizeSchema,

    total_records:
      countSchema,

    total_pages:
      countSchema,

    has_next:
      z.boolean(),

    has_previous:
      z.boolean(),

  })
  .strict()
  .superRefine((data, context) => {

    const totalPages = Math.ceil(

      data.total_records /
      data.page_size,

    );

    if (data.total_pages !== totalPages) {

      context.addIssue({

        code: "custom",

        message:
          "Developer pagination total mismatch.",

      });

    }

    if (

      data.has_next !==
        (data.page < data.total_pages)

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid next-page indicator.",

      });

    }

    const hasPrevious =

      data.page > 1 &&

      data.total_records > 0;

    if (data.has_previous !== hasPrevious) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid previous-page indicator.",

      });

    }

  });

export type GitHubDeveloperPagination =
  z.infer<
    typeof githubDeveloperPaginationSchema
  >;


/* ============================================================
   SECTION 15 - Engagement Insights
   ============================================================ */

export const githubDeveloperInsightSchema = z
  .object({

    id:
      shortTextSchema,

    category: z.enum([

      "adoption",

      "engagement",

      "consumption",

      "data_quality",

    ]),

    title:
      shortTextSchema,

    description:
      descriptionSchema,

  })
  .strict();

export type GitHubDeveloperInsight =
  z.infer<
    typeof githubDeveloperInsightSchema
  >;


/* ============================================================
   SECTION 16 - Dashboard Reporting Quality
   ============================================================ */

export const githubDeveloperDataQualitySchema = z
  .object({

    reporting_days:
      z.literal(28),

    observed_days:
      dayCountSchema,

    missing_days:
      dayCountSchema,

    complete_reporting_period:
      z.boolean(),

    reporting_coverage_percentage:
      percentageSchema,

    latest_observation_date:
      nullableDateSchema,

    last_synchronized_at:
      timestampSchema,

    inventory_retrieved_at:
      timestampSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (

      data.observed_days +
        data.missing_days !==
        data.reporting_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Reporting coverage mismatch.",

      });

    }

    if (

      data.complete_reporting_period !==

      (data.observed_days === data.reporting_days)

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid reporting completeness.",

      });

    }

    if (

      (data.observed_days === 0) !==

      (data.latest_observation_date === null)

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Latest observation date mismatch.",

      });

    }

    if (

      !matchesPercentage(

        data.reporting_coverage_percentage,

        data.observed_days,

        data.reporting_days,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid reporting coverage percentage.",

      });

    }

  });

export type GitHubDeveloperDataQuality =
  z.infer<
    typeof githubDeveloperDataQualitySchema
  >;


/* ============================================================
   SECTION 17 - Ranking Validation Helpers
   ============================================================ */

interface RankedDeveloper {

  rank: number;

  github_user_id: number;

}

function validRanking<T extends RankedDeveloper>(

  records: T[],

  getValue: (record: T) => number,

): boolean {

  const identifiers = new Set<number>();

  let previousValue = Number.POSITIVE_INFINITY;

  for (const [index, record] of records.entries()) {

    if (

      record.rank !== index + 1 ||

      identifiers.has(record.github_user_id)

    ) {

      return false;

    }

    identifiers.add(
      record.github_user_id,
    );

    const value = getValue(record);

    if (value > previousValue) {

      return false;

    }

    previousValue = value;

  }

  return true;

}


/* ============================================================
   SECTION 18 - Available Dashboard Response
   ============================================================ */

const availableDashboardSchema = z
  .object({

    platform:
      z.literal("GitHub Copilot"),

    enterprise:
      shortTextSchema,

    data_available:
      z.literal(true),

    period_code:
      z.literal("D28"),

    snapshot_id:
      positiveIdSchema,

    report_start:
      dateSchema,

    report_end:
      dateSchema,

    kpis:
      githubDeveloperKpisSchema,

    activity_distribution: z
      .array(
        githubDeveloperActivityDistributionSchema,
      )
      .length(4),

    developer_ranking: z
      .array(
        githubDeveloperRankingSchema,
      )
      .max(10),

    credit_ranking: z
      .array(
        githubDeveloperCreditRankingSchema,
      )
      .max(10),

    productivity_ranking: z
      .array(
        githubDeveloperProductivityRankingSchema,
      )
      .max(10),

    daily_activity: z
      .array(
        githubDeveloperDailyActivitySchema,
      )
      .length(28),

    developers: z
      .array(
        githubDeveloperRecordSchema,
      )
      .max(100),

    pagination:
      githubDeveloperPaginationSchema,

    insights: z
      .array(
        githubDeveloperInsightSchema,
      )
      .max(20),

    data_quality:
      githubDeveloperDataQualitySchema,

    source_limitations: z
      .array(descriptionSchema)
      .max(50),

  })
  .strict();


/* ============================================================
   SECTION 19 - Empty Dashboard Response
   ============================================================ */

const emptyDashboardSchema = z
  .object({

    platform:
      z.literal("GitHub Copilot"),

    enterprise:
      shortTextSchema,

    data_available:
      z.literal(false),

    period_code:
      z.literal("D28"),

    snapshot_id:
      positiveIdSchema.nullable(),

    report_start:
      nullableDateSchema,

    report_end:
      nullableDateSchema,

    kpis:
      z.null(),

    activity_distribution: z
      .array(
        githubDeveloperActivityDistributionSchema,
      )
      .length(0),

    developer_ranking: z
      .array(
        githubDeveloperRankingSchema,
      )
      .length(0),

    credit_ranking: z
      .array(
        githubDeveloperCreditRankingSchema,
      )
      .length(0),

    productivity_ranking: z
      .array(
        githubDeveloperProductivityRankingSchema,
      )
      .length(0),

    daily_activity: z
      .array(
        githubDeveloperDailyActivitySchema,
      )
      .length(0),

    developers: z
      .array(
        githubDeveloperRecordSchema,
      )
      .length(0),

    pagination:
      githubDeveloperPaginationSchema,

    insights: z
      .array(
        githubDeveloperInsightSchema,
      )
      .length(0),

    data_quality:
      z.null(),

    source_limitations: z
      .array(descriptionSchema)
      .max(50),

  })
  .strict();


/* ============================================================
   SECTION 20 - Complete Dashboard Response
   ============================================================ */

export const githubCopilotUsersDashboardSchema =
  z.discriminatedUnion(

    "data_available",

    [

      availableDashboardSchema,

      emptyDashboardSchema,

    ],

  ).superRefine((data, context) => {

    /* Empty dashboard */

    if (!data.data_available) {

      if (

        data.pagination.total_records !== 0 ||

        (data.report_start === null) !==
          (data.report_end === null)

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Invalid empty developer dashboard.",

        });

      }

      if (

        data.report_start !== null &&

        data.report_end !== null &&

        !validReportingPeriod(

          data.report_start,

          data.report_end,

        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Invalid empty dashboard reporting period.",

        });

      }

      return;

    }

    /* Reporting period */

    if (

      !validReportingPeriod(

        data.report_start,

        data.report_end,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Expected a 28-day developer reporting period.",

      });

    }

    if (data.kpis.total_developers === 0) {

      context.addIssue({

        code: "custom",

        message:
          "Available dashboard requires developer records.",

      });

    }

    /* Developer identity uniqueness */

    const developerIds = new Set(

      data.developers.map(
        (developer) => developer.github_user_id,
      ),

    );

    if (developerIds.size !== data.developers.length) {

      context.addIssue({

        code: "custom",

        path: ["developers"],

        message:
          "Duplicate GitHub developer records.",

      });

    }

    for (const developer of data.developers) {

      const dates = [

        developer.first_observed_activity,

        developer.last_observed_activity,

      ];

      if (

        dates.some(

          (value) =>
            value !== null &&
            (
              value < data.report_start ||
              value > data.report_end
            ),

        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Developer activity outside reporting period.",

        });

      }

    }

    /* Directory pagination */

    const pagination = data.pagination;

    const offset =

      (pagination.page - 1) *
      pagination.page_size;

    const expectedRecords = Math.max(

      0,

      Math.min(

        pagination.page_size,

        pagination.total_records - offset,

      ),

    );

    if (

      data.developers.length !== expectedRecords ||

      pagination.total_records >
        data.kpis.total_developers

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Developer directory pagination mismatch.",

      });

    }

    /* Ranking order */

    if (

      !validRanking(

        data.developer_ranking,

        (item) => item.active_days,

      ) ||

      !validRanking(

        data.credit_ranking,

        (item) => item.ai_credits_used,

      ) ||

      !validRanking(

        data.productivity_ranking,

        (item) =>
          item.code_generation_activity_count,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid developer ranking order.",

      });

    }

    if (

      data.developer_ranking.length !==

      Math.min(
        10,
        data.kpis.active_developers,
      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Developer ranking count mismatch.",

      });

    }

    for (const item of data.developer_ranking) {

      if (

        item.last_observed_activity <
          data.report_start ||

        item.last_observed_activity >
          data.report_end

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Ranking activity date outside reporting period.",

        });

      }

    }

    /* AI credit ranking */

    for (const item of data.credit_ranking) {

      const total = data.kpis.total_ai_credits;

      if (

        total === null ||

        total <= 0 ||

        item.ai_credits_used > total ||

        !matchesPercentage(

          item.credit_share_percentage,

          item.ai_credits_used,

          total,

        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Invalid developer AI credit share.",

        });

      }

    }

    /* Activity distribution */

    const expectedDistribution: Record<
      GitHubDeveloperActivityStatus,
      number
    > = {

      active:
        data.kpis.active_assigned_developers,

      no_observed_activity:
        data.kpis.no_observed_activity,

      no_usage_records:
        data.kpis.no_usage_records,

      insufficient_telemetry:
        data.kpis.insufficient_telemetry,

    };

    const statuses = new Set(

      data.activity_distribution.map(
        (item) => item.status,
      ),

    );

    if (statuses.size !== 4) {

      context.addIssue({

        code: "custom",

        message:
          "Duplicate activity distribution categories.",

      });

    }

    for (const item of data.activity_distribution) {

      if (

        item.developers !==
          expectedDistribution[item.status] ||

        !matchesPercentage(

          item.percentage,

          item.developers,

          data.kpis.assigned_licenses,

        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Developer activity distribution mismatch.",

        });

      }

    }

    /* Daily reporting history */

    const observedDays: string[] = [];

    let totalActiveDays = 0;

    data.daily_activity.forEach(
      (item, index) => {

        if (

          item.day !==
            reportingDay(
              data.report_start,
              index,
            )

        ) {

          context.addIssue({

            code: "custom",

            path: ["daily_activity", index],

            message:
              "Missing, duplicate or unordered reporting date.",

          });

        }

        if (item.observed) {

          observedDays.push(item.day);

        }

        if (

          item.reported_developers !== null &&

          item.reported_developers >
            data.kpis.total_developers

        ) {

          context.addIssue({

            code: "custom",

            message:
              "Daily developer count exceeds total developers.",

          });

        }

        totalActiveDays +=
          item.active_developers ?? 0;

      },
    );

    if (

      observedDays.length !==
        data.data_quality.observed_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Daily activity coverage mismatch.",

      });

    }

    const latestObservation =

      observedDays[observedDays.length - 1]
        ?? null;

    if (

      latestObservation !==
        data.data_quality.latest_observation_date

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Latest developer observation mismatch.",

      });

    }

    if (

      data.kpis.total_active_days !==
        totalActiveDays

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Total developer active days mismatch.",

      });

    }

    /* Engagement insights */

    const insightIds = new Set(

      data.insights.map(
        (item) => item.id,
      ),

    );

    if (insightIds.size !== data.insights.length) {

      context.addIssue({

        code: "custom",

        message:
          "Duplicate developer engagement insights.",

      });

    }

  });

export type GitHubCopilotUsersDashboardResponse =
  z.infer<
    typeof githubCopilotUsersDashboardSchema
  >;

export type GitHubCopilotUsersDashboardData =
  Extract<

    GitHubCopilotUsersDashboardResponse,

    { data_available: true }

  >;


/* ============================================================
   SECTION 21 - Individual Developer Daily Activity
   ============================================================ */

export const githubDeveloperProfileDailyActivitySchema =
  z.object({

    day:
      dateSchema,

    observed:
      z.boolean(),

    activity_observed:
      z.boolean().nullable(),

    client_telemetry_present:
      z.boolean().nullable(),

    ai_credits_used:
      nullableNumberSchema,

    user_initiated_interaction_count:
      nullableCountSchema,

    code_generation_activity_count:
      nullableCountSchema,

    code_acceptance_activity_count:
      nullableCountSchema,

    lines_added:
      nullableCountSchema,

    lines_deleted:
      nullableCountSchema,

    suggested_lines_to_add:
      nullableCountSchema,

    suggested_lines_to_delete:
      nullableCountSchema,

  })
  .strict()
  .superRefine((data, context) => {

    const metrics = [

      data.ai_credits_used,

      data.user_initiated_interaction_count,

      data.code_generation_activity_count,

      data.code_acceptance_activity_count,

      data.lines_added,

      data.lines_deleted,

      data.suggested_lines_to_add,

      data.suggested_lines_to_delete,

    ];

    if (!data.observed) {

      if (

        data.activity_observed !== null ||

        data.client_telemetry_present !== null ||

        metrics.some(
          (value) => value !== null,
        )

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Unobserved developer day contains metrics.",

        });

      }

      return;

    }

    const positiveActivity = metrics.some(

      (value) =>
        value !== null && value > 0,

    );

    if (

      data.activity_observed === null ||

      data.activity_observed !== positiveActivity

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Individual developer activity mismatch.",

      });

    }

  });

export type GitHubDeveloperProfileDailyActivity =
  z.infer<
    typeof githubDeveloperProfileDailyActivitySchema
  >;


/* ============================================================
   SECTION 22 - Individual Developer Data Quality
   ============================================================ */

export const githubDeveloperProfileDataQualitySchema =
  z.object({

    reporting_days:
      z.literal(28),

    reported_days:
      dayCountSchema,

    missing_record_days:
      dayCountSchema,

    telemetry_days:
      dayCountSchema,

    known_activity_days:
      dayCountSchema,

    credit_reporting_days:
      dayCountSchema,

    last_synchronized_at:
      timestampSchema,

  })
  .strict()
  .superRefine((data, context) => {

    if (

      data.reported_days +
        data.missing_record_days !== 28 ||

      data.telemetry_days >
        data.reported_days ||

      data.known_activity_days >
        data.reported_days ||

      data.credit_reporting_days >
        data.reported_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid developer profile reporting coverage.",

      });

    }

  });

export type GitHubDeveloperProfileDataQuality =
  z.infer<
    typeof githubDeveloperProfileDataQualitySchema
  >;


/* ============================================================
   SECTION 23 - Individual Developer Profile Response
   ============================================================ */

const productivityFields = [

  "user_initiated_interaction_count",

  "code_generation_activity_count",

  "code_acceptance_activity_count",

  "lines_added",

  "lines_deleted",

  "suggested_lines_to_add",

  "suggested_lines_to_delete",

] as const;

export const githubCopilotDeveloperProfileSchema =
  z.object({

    platform:
      z.literal("GitHub Copilot"),

    enterprise:
      shortTextSchema,

    period_code:
      z.literal("D28"),

    snapshot_id:
      positiveIdSchema,

    report_start:
      dateSchema,

    report_end:
      dateSchema,

    developer:
      githubDeveloperRecordSchema,

    daily_activity: z
      .array(
        githubDeveloperProfileDailyActivitySchema,
      )
      .length(28),

    data_quality:
      githubDeveloperProfileDataQualitySchema,

    source_limitations: z
      .array(descriptionSchema)
      .max(50),

  })
  .strict()
  .superRefine((data, context) => {

    /* Reporting period */

    if (

      !validReportingPeriod(

        data.report_start,

        data.report_end,

      )

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Invalid developer profile reporting period.",

      });

    }

    data.daily_activity.forEach(
      (item, index) => {

        if (

          item.day !==
            reportingDay(
              data.report_start,
              index,
            )

        ) {

          context.addIssue({

            code: "custom",

            path: ["daily_activity", index],

            message:
              "Invalid developer activity reporting date.",

          });

        }

      },
    );

    /* Observed activity */

    const observedRows = data.daily_activity.filter(

      (item) => item.observed,

    );

    const activeDates = data.daily_activity
      .filter(
        (item) =>
          item.activity_observed === true,
      )
      .map(
        (item) => item.day,
      );

    if (

      observedRows.length !==
        data.developer.reported_days ||

      activeDates.length !==
        data.developer.active_days

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Individual developer activity count mismatch.",

      });

    }

    const firstActivity = activeDates[0] ?? null;

    const lastActivity =

      activeDates[activeDates.length - 1]
        ?? null;

    if (

      data.developer.first_observed_activity !==
        firstActivity ||

      data.developer.last_observed_activity !==
        lastActivity

    ) {

      context.addIssue({

        code: "custom",

        message:
          "Individual developer activity date mismatch.",

      });

    }

    /* Productivity reconciliation */

    for (const field of productivityFields) {

      const values = observedRows

        .map((item) => item[field])

        .filter(

          (value): value is number =>
            value !== null,

        );

      const expected = values.length > 0

        ? values.reduce(

            (total, value) => total + value,

            0,

          )

        : null;

      if (data.developer[field] !== expected) {

        context.addIssue({

          code: "custom",

          path: ["developer", field],

          message:
            `Developer productivity mismatch: ${field}`,

        });

      }

    }

    /* AI credit reconciliation */

    const credits = observedRows

      .map(
        (item) => item.ai_credits_used,
      )

      .filter(

        (value): value is number =>
          value !== null,

      );

    const totalCredits = credits.reduce(

      (total, value) => total + value,

      0,

    );

    if (credits.length > 0) {

      if (

        data.developer.ai_credits_used === null ||

        Math.abs(

          totalCredits -
          data.developer.ai_credits_used

        ) > 0.00001

      ) {

        context.addIssue({

          code: "custom",

          message:
            "Individual AI credit reconciliation failed.",

        });

      }

    } else if (
      data.developer.ai_credits_used !== null
    ) {

      context.addIssue({

        code: "custom",

        message:
          "Unexpected individual AI credits.",

      });

    }

    /* Telemetry validation */

    const telemetryDays = observedRows.filter(

      (item) =>
        item.client_telemetry_present === true,

    ).length;

    const knownActivityDays = observedRows.filter(

      (item) =>

        item.ai_credits_used !== null ||

        productivityFields.some(

          (field) => item[field] !== null,

        ),

    ).length;

    const coverage = {

      reported_days:
        observedRows.length,

      telemetry_days:
        telemetryDays,

      known_activity_days:
        knownActivityDays,

      credit_reporting_days:
        credits.length,

    };

    const coverageFields = [

      "reported_days",

      "telemetry_days",

      "known_activity_days",

      "credit_reporting_days",

    ] as const;

    for (const field of coverageFields) {

      if (

        data.data_quality[field] !==
          coverage[field] ||

        data.developer[field] !==
          coverage[field]

      ) {

        context.addIssue({

          code: "custom",

          message:
            `Developer reporting coverage mismatch: ${field}`,

        });

      }

    }

  });

export type GitHubCopilotDeveloperProfileResponse =
  z.infer<
    typeof githubCopilotDeveloperProfileSchema
  >;


/* ============================================================
   SECTION 24 - Public Response Parsers
   ============================================================ */

export function parseGitHubCopilotUsersDashboard(

  response: unknown,

): GitHubCopilotUsersDashboardResponse {

  return githubCopilotUsersDashboardSchema.parse(
    response,
  );

}

export function parseGitHubCopilotDeveloperProfile(

  response: unknown,

): GitHubCopilotDeveloperProfileResponse {

  return githubCopilotDeveloperProfileSchema.parse(
    response,
  );

}

export function parseGitHubCopilotUsersQuery(

  parameters: unknown,

): GitHubCopilotUsersQuery {

  return githubCopilotUsersQuerySchema.parse(
    parameters,
  );

}


/* ============================================================
   SECTION 25 - Developer Identifier Validation
   ============================================================ */

export function parseGitHubDeveloperId(

  value: unknown,

): number {

  return positiveIdSchema.parse(value);

}