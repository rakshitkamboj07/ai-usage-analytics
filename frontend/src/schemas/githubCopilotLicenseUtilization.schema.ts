import { z } from "zod";

// ============================================================
// SECTION 01 - Shared Validation Types
// ============================================================

const REPORTING_PERIOD_DAYS = 28;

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

const dayCountSchema = countSchema.max(
  REPORTING_PERIOD_DAYS,
);

const percentageSchema = z
  .number()
  .finite()
  .min(0)
  .max(100);

const nonNegativeNumberSchema = z
  .number()
  .finite()
  .nonnegative();

const nullablePercentage =
  percentageSchema.nullable();

const nullableCount =
  countSchema.nullable();

const nullableNumber =
  nonNegativeNumberSchema.nullable();

const textSchema = z
  .string()
  .min(1)
  .max(1000)
  .refine(
    (value) => value.trim() === value,
    "Invalid text whitespace.",
  );

const shortTextSchema = z
  .string()
  .min(1)
  .max(255)
  .refine(
    (value) => value.trim() === value,
    "Invalid text whitespace.",
  );


// ============================================================
// SECTION 02 - Date and Timestamp Validation
// ============================================================

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {

    const parsed = new Date(
      `${value}T00:00:00Z`,
    );

    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );

  }, "Invalid reporting date.");


const timestampSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})?$/,
  )
  .refine((value) => {

    if (!dateSchema.safeParse(value.slice(0, 10)).success) {
      return false;
    }

    return Number.isFinite(
      Date.parse(normalizeTimestamp(value)),
    );

  }, "Invalid timestamp.");


function normalizeTimestamp(
  value: string,
): string {

  const normalized = value.replace(
    /(\.\d{3})\d+/,
    "$1",
  );

  return /(?:Z|[+-]\d{2}:\d{2})$/.test(normalized)
    ? normalized
    : `${normalized}Z`;

}


function timestampDate(
  value: string,
): string {

  return new Date(
    normalizeTimestamp(value),
  ).toISOString().slice(0, 10);

}


function daysBetween(
  start: string,
  end: string,
): number {

  const startTime = Date.parse(
    `${start}T00:00:00Z`,
  );

  const endTime = Date.parse(
    `${end}T00:00:00Z`,
  );

  return Math.round(
    (endTime - startTime) / 86_400_000,
  );

}


function elapsedDays(
  referenceDate: string,
  timestamp: string | null,
): number | null {

  if (timestamp === null) {
    return null;
  }

  const days = daysBetween(
    timestampDate(timestamp),
    referenceDate,
  );

  return days >= 0 ? days : null;

}


// ============================================================
// SECTION 03 - Calculation Helpers
// ============================================================

function roundedRatio(
  numerator: number,
  denominator: number,
  multiplier = 1,
): number | null {

  if (denominator <= 0) {
    return null;
  }

  const scaled =
    BigInt(numerator) *
    BigInt(multiplier) *
    BigInt(100);

  const divisor = BigInt(denominator);

  const rounded =
    (scaled * BigInt(2) + divisor) /
    (divisor * BigInt(2));

  return Number(rounded) / 100;

}


function percentage(
  numerator: number,
  denominator: number,
): number | null {

  return roundedRatio(
    numerator,
    denominator,
    100,
  );

}


function average(
  values: number[],
): number | null {

  if (values.length === 0) {
    return null;
  }

  const total = values.reduce(
    (sum, value) => sum + value,
    0,
  );

  return roundedRatio(
    total,
    values.length,
  );

}


function addIssue(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  message: string,
): void {

  ctx.addIssue({
    code: "custom",
    path,
    message,
  });

}


// ============================================================
// SECTION 04 - Distribution Categories
// ============================================================

export const GITHUB_LICENSE_USAGE_BUCKETS = [
  "0 days",
  "1-5 days",
  "6-10 days",
  "11-15 days",
  "16-20 days",
  "21-28 days",
] as const;


export const GITHUB_LICENSE_INACTIVITY_BUCKETS = [
  "0-7 days",
  "8-14 days",
  "15-30 days",
  "31-60 days",
  "61+ days",
  "No recorded activity",
  "Unknown",
] as const;


export const GITHUB_LICENSE_AGE_BUCKETS = [
  "0-30 days",
  "31-60 days",
  "61-90 days",
  "91-180 days",
  "181-365 days",
  "366+ days",
  "Unknown",
] as const;


export const GITHUB_LICENSE_UTILIZATION_BUCKETS = [
  "Active",
  "No usage records",
  "Other non-active status",
] as const;


const usageFrequencyBucketSchema = z.enum(
  GITHUB_LICENSE_USAGE_BUCKETS,
);

const inactivityBucketSchema = z.enum(
  GITHUB_LICENSE_INACTIVITY_BUCKETS,
);

const licenseAgeBucketSchema = z.enum(
  GITHUB_LICENSE_AGE_BUCKETS,
);


const inactivityStatusSchema = z.enum([
  "recently_active",
  "moderately_active",
  "low_activity",
  "inactive",
  "prolonged_inactivity",
  "unknown",
]);


const cancellationStatusSchema = z.enum([
  "none",
  "scheduled",
  "past_due",
]);


const insightSeveritySchema = z.enum([
  "info",
  "warning",
  "success",
  "critical",
]);


// ============================================================
// SECTION 05 - Classification Helpers
// ============================================================

function getUsageBucket(
  days: number,
): string {

  if (days === 0) return "0 days";

  if (days <= 5) return "1-5 days";

  if (days <= 10) return "6-10 days";

  if (days <= 15) return "11-15 days";

  if (days <= 20) return "16-20 days";

  return "21-28 days";

}


function getLicenseAgeBucket(
  days: number | null,
): string {

  if (days === null) return "Unknown";

  if (days <= 30) return "0-30 days";

  if (days <= 60) return "31-60 days";

  if (days <= 90) return "61-90 days";

  if (days <= 180) return "91-180 days";

  if (days <= 365) return "181-365 days";

  return "366+ days";

}


function getInactivityBucket(
  days: number | null,
  hasTimestamp: boolean,
): string {

  if (days === null) {

    return hasTimestamp
      ? "Unknown"
      : "No recorded activity";

  }

  if (days <= 7) return "0-7 days";

  if (days <= 14) return "8-14 days";

  if (days <= 30) return "15-30 days";

  if (days <= 60) return "31-60 days";

  return "61+ days";

}


function getInactivityStatus(
  days: number | null,
): string {

  if (days === null) return "unknown";

  if (days <= 7) return "recently_active";

  if (days <= 14) return "moderately_active";

  if (days <= 30) return "low_activity";

  if (days <= 60) return "inactive";

  return "prolonged_inactivity";

}


// ============================================================
// SECTION 06 - License Utilization KPIs
// ============================================================

export const githubLicenseUtilizationKPIsSchema = z
  .object({

    assigned_licenses: countSchema,

    active_licenses: countSchema,

    licenses_without_observed_activity:
      countSchema,

    no_usage_records: countSchema,

    no_last_activity_recorded: countSchema,

    pending_cancellations: countSchema,

    inactive_over_30_days: countSchema,

    inactive_over_60_days: countSchema,

    utilization_percentage:
      nullablePercentage,

    no_usage_percentage:
      nullablePercentage,

    pending_cancellation_percentage:
      nullablePercentage,

    average_active_days_per_active_license:
      nonNegativeNumberSchema.max(28).nullable(),

    maximum_active_days:
      dayCountSchema.nullable(),

    average_license_age_days:
      nullableNumber,

  })
  .strict()
  .superRefine((value, ctx) => {

    const assigned = value.assigned_licenses;

    const counts = [
      value.active_licenses,
      value.licenses_without_observed_activity,
      value.no_usage_records,
      value.no_last_activity_recorded,
      value.pending_cancellations,
      value.inactive_over_30_days,
      value.inactive_over_60_days,
    ];

    if (counts.some((count) => count > assigned)) {

      addIssue(
        ctx,
        ["assigned_licenses"],
        "License counts exceed assigned inventory.",
      );

    }

    if (
      value.active_licenses +
        value.licenses_without_observed_activity !==
      assigned
    ) {

      addIssue(
        ctx,
        ["active_licenses"],
        "License totals do not reconcile.",
      );

    }

    if (
      value.no_usage_records >
      value.licenses_without_observed_activity
    ) {

      addIssue(
        ctx,
        ["no_usage_records"],
        "Missing usage count exceeds non-active licenses.",
      );

    }

    if (
      value.inactive_over_60_days >
      value.inactive_over_30_days
    ) {

      addIssue(
        ctx,
        ["inactive_over_60_days"],
        "Inactivity totals are inconsistent.",
      );

    }

    if (
      value.utilization_percentage !==
      percentage(value.active_licenses, assigned)
    ) {

      addIssue(
        ctx,
        ["utilization_percentage"],
        "Invalid utilization percentage.",
      );

    }

    if (
      value.no_usage_percentage !==
      percentage(value.no_usage_records, assigned)
    ) {

      addIssue(
        ctx,
        ["no_usage_percentage"],
        "Invalid no-usage percentage.",
      );

    }

    if (
      value.pending_cancellation_percentage !==
      percentage(value.pending_cancellations, assigned)
    ) {

      addIssue(
        ctx,
        ["pending_cancellation_percentage"],
        "Invalid cancellation percentage.",
      );

    }

    const averageDays =
      value.average_active_days_per_active_license;

    if (
      (value.active_licenses === 0 &&
        averageDays !== null) ||
      (value.active_licenses > 0 &&
        (averageDays === null || averageDays < 1))
    ) {

      addIssue(
        ctx,
        ["average_active_days_per_active_license"],
        "Invalid average active days.",
      );

    }

    if (
      assigned === 0 &&
      (
        value.maximum_active_days !== null ||
        value.average_license_age_days !== null
      )
    ) {

      addIssue(
        ctx,
        ["maximum_active_days"],
        "Empty license inventory contains activity metrics.",
      );

    }

  });


// ============================================================
// SECTION 07 - Generic Distribution Schema
// ============================================================

export const githubLicenseDistributionSchema = z
  .object({

    label: shortTextSchema,

    count: countSchema,

    percentage: nullablePercentage,

  })
  .strict();


// ============================================================
// SECTION 08 - License Plan Distribution
// ============================================================

export const githubLicensePlanDistributionSchema = z
  .object({

    license_plan: shortTextSchema,

    assigned_licenses: positiveIdSchema,

    active_licenses: countSchema,

    no_usage_records: countSchema,

    pending_cancellations: countSchema,

    utilization_percentage:
      nullablePercentage,

    inventory_percentage:
      nullablePercentage,

  })
  .strict()
  .superRefine((value, ctx) => {

    if (
      value.active_licenses +
        value.no_usage_records >
      value.assigned_licenses
    ) {

      addIssue(
        ctx,
        ["active_licenses"],
        "Plan activity exceeds assignments.",
      );

    }

    if (
      value.pending_cancellations >
      value.assigned_licenses
    ) {

      addIssue(
        ctx,
        ["pending_cancellations"],
        "Plan cancellations exceed assignments.",
      );

    }

    if (
      value.utilization_percentage !==
      percentage(
        value.active_licenses,
        value.assigned_licenses,
      )
    ) {

      addIssue(
        ctx,
        ["utilization_percentage"],
        "Plan utilization is inconsistent.",
      );

    }

  });


// ============================================================
// SECTION 09 - License Age vs Activity
// ============================================================

export const githubLicenseAgeActivitySchema = z
  .object({

    label: licenseAgeBucketSchema,

    assigned_licenses: countSchema,

    active_licenses: countSchema,

    no_usage_records: countSchema,

    utilization_percentage:
      nullablePercentage,

    average_active_days:
      nonNegativeNumberSchema.max(28).nullable(),

  })
  .strict()
  .superRefine((value, ctx) => {

    if (
      value.active_licenses +
        value.no_usage_records >
      value.assigned_licenses
    ) {

      addIssue(
        ctx,
        ["assigned_licenses"],
        "License age group totals are inconsistent.",
      );

    }

    if (
      value.utilization_percentage !==
      percentage(
        value.active_licenses,
        value.assigned_licenses,
      )
    ) {

      addIssue(
        ctx,
        ["utilization_percentage"],
        "Age group utilization is invalid.",
      );

    }

    if (
      value.assigned_licenses === 0 &&
      value.average_active_days !== null
    ) {

      addIssue(
        ctx,
        ["average_active_days"],
        "Empty age group contains activity averages.",
      );

    }

  });


// ============================================================
// SECTION 10 - Developer License Inventory
// ============================================================

export const githubLicenseDeveloperSchema = z
  .object({

    github_user_id: positiveIdSchema,

    github_login: shortTextSchema,

    license_assigned: z.literal(true),

    license_plan: shortTextSchema,

    license_created_at:
      timestampSchema.nullable(),

    license_age_days: nullableCount,

    license_age_bucket:
      licenseAgeBucketSchema,

    license_last_activity_at:
      timestampSchema.nullable(),

    last_activity_editor:
      shortTextSchema.nullable(),

    inactive_days: nullableCount,

    inactivity_bucket:
      inactivityBucketSchema,

    inactivity_status:
      inactivityStatusSchema,

    activity_status:
      shortTextSchema,

    is_active: z.boolean(),

    has_usage_records: z.boolean(),

    active_days: dayCountSchema,

    reported_days: dayCountSchema,

    known_activity_days: dayCountSchema,

    telemetry_days: dayCountSchema,

    usage_frequency_bucket:
      usageFrequencyBucketSchema,

    first_observed_activity:
      dateSchema.nullable(),

    last_observed_activity:
      dateSchema.nullable(),

    pending_cancellation:
      z.boolean(),

    pending_cancellation_date:
      dateSchema.nullable(),

    days_until_cancellation: z
      .number()
      .int()
      .min(Number.MIN_SAFE_INTEGER)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable(),

    cancellation_status:
      cancellationStatusSchema,

  })
  .strict()
  .superRefine((value, ctx) => {

    if (
      value.active_days >
        value.known_activity_days ||
      value.known_activity_days >
        value.reported_days
    ) {

      addIssue(
        ctx,
        ["active_days"],
        "Developer activity days are inconsistent.",
      );

    }

    if (
      value.is_active !== (value.active_days > 0) ||
      value.is_active !==
        (value.activity_status === "active")
    ) {

      addIssue(
        ctx,
        ["is_active"],
        "Developer activity status is inconsistent.",
      );

    }

    if (
      value.has_usage_records !==
        (value.reported_days > 0) ||
      (value.activity_status === "no_usage_records") !==
        (value.reported_days === 0)
    ) {

      addIssue(
        ctx,
        ["has_usage_records"],
        "Developer usage availability is inconsistent.",
      );

    }

    if (
      value.usage_frequency_bucket !==
      getUsageBucket(value.active_days)
    ) {

      addIssue(
        ctx,
        ["usage_frequency_bucket"],
        "Incorrect usage frequency classification.",
      );

    }

    if (
      value.license_age_bucket !==
      getLicenseAgeBucket(value.license_age_days)
    ) {

      addIssue(
        ctx,
        ["license_age_bucket"],
        "Incorrect license age classification.",
      );

    }

    if (
      value.inactivity_bucket !==
      getInactivityBucket(
        value.inactive_days,
        value.license_last_activity_at !== null,
      )
    ) {

      addIssue(
        ctx,
        ["inactivity_bucket"],
        "Incorrect inactivity classification.",
      );

    }

    if (
      value.inactivity_status !==
      getInactivityStatus(value.inactive_days)
    ) {

      addIssue(
        ctx,
        ["inactivity_status"],
        "Incorrect inactivity status.",
      );

    }

    if (
      value.license_created_at === null &&
      value.license_age_days !== null
    ) {

      addIssue(
        ctx,
        ["license_age_days"],
        "License age requires an assignment date.",
      );

    }

    if (
      value.license_last_activity_at === null &&
      value.inactive_days !== null
    ) {

      addIssue(
        ctx,
        ["inactive_days"],
        "Inactive days require a last activity date.",
      );

    }

    if (value.active_days === 0) {

      if (
        value.first_observed_activity !== null ||
        value.last_observed_activity !== null
      ) {

        addIssue(
          ctx,
          ["first_observed_activity"],
          "Developer without activity contains activity dates.",
        );

      }

    } else {

      if (
        value.first_observed_activity === null ||
        value.last_observed_activity === null
      ) {

        addIssue(
          ctx,
          ["first_observed_activity"],
          "Active developer requires activity dates.",
        );

      } else if (
        value.first_observed_activity >
        value.last_observed_activity
      ) {

        addIssue(
          ctx,
          ["last_observed_activity"],
          "Observed activity dates are reversed.",
        );

      }

    }

    if (value.pending_cancellation_date === null) {

      if (
        value.pending_cancellation ||
        value.days_until_cancellation !== null ||
        value.cancellation_status !== "none"
      ) {

        addIssue(
          ctx,
          ["pending_cancellation"],
          "Cancellation information requires a date.",
        );

      }

    } else {

      if (value.days_until_cancellation === null) {

        addIssue(
          ctx,
          ["days_until_cancellation"],
          "Cancellation countdown is unavailable.",
        );

      } else {

        const scheduled =
          value.days_until_cancellation >= 0;

        const expectedStatus = scheduled
          ? "scheduled"
          : "past_due";

        if (
          value.pending_cancellation !== scheduled ||
          value.cancellation_status !== expectedStatus
        ) {

          addIssue(
            ctx,
            ["cancellation_status"],
            "Cancellation status is inconsistent.",
          );

        }

      }

    }

  });


// ============================================================
// SECTION 11 - Upcoming License Cancellations
// ============================================================

export const githubLicensePendingCancellationSchema = z
  .object({

    github_user_id: positiveIdSchema,

    github_login: shortTextSchema,

    license_plan: shortTextSchema,

    license_created_at:
      timestampSchema.nullable(),

    license_last_activity_at:
      timestampSchema.nullable(),

    active_days: dayCountSchema,

    activity_status: shortTextSchema,

    pending_cancellation_date:
      dateSchema,

    days_until_cancellation:
      countSchema,

  })
  .strict()
  .superRefine((value, ctx) => {

    if (
      (value.activity_status === "active") !==
      (value.active_days > 0)
    ) {

      addIssue(
        ctx,
        ["activity_status"],
        "Cancellation activity status is inconsistent.",
      );

    }

  });


// ============================================================
// SECTION 12 - License Insights
// ============================================================

export const githubLicenseInsightSchema = z
  .object({

    code: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z][a-z0-9_]*$/),

    severity: insightSeveritySchema,

    title: shortTextSchema,

    description: textSchema,

  })
  .strict();


// ============================================================
// SECTION 13 - Data Quality
// ============================================================

export const githubLicenseDataQualitySchema = z
  .object({

    reporting_days:
      z.literal(REPORTING_PERIOD_DAYS),

    observed_days:
      dayCountSchema,

    complete_enterprise_reporting_period:
      z.boolean(),

    inventory_reconciled:
      z.literal(true),

    developers_with_usage_records:
      countSchema,

    developers_without_usage_records:
      countSchema,

    missing_last_activity:
      countSchema,

    missing_assignment_date:
      countSchema,

    invalid_activity_dates:
      countSchema,

    invalid_assignment_dates:
      countSchema,

    past_due_cancellations:
      countSchema,

    limitations: z.array(textSchema),

  })
  .strict()
  .superRefine((value, ctx) => {

    if (
      value.complete_enterprise_reporting_period !==
      (value.observed_days === value.reporting_days)
    ) {

      addIssue(
        ctx,
        ["complete_enterprise_reporting_period"],
        "Reporting coverage flag is inconsistent.",
      );

    }

    if (
      new Set(value.limitations).size !==
      value.limitations.length
    ) {

      addIssue(
        ctx,
        ["limitations"],
        "Duplicate data quality limitations.",
      );

    }

  });


// ============================================================
// SECTION 14 - Distribution Validation Helper
// ============================================================

function validateDistribution(
  items: z.infer<typeof githubLicenseDistributionSchema>[],
  labels: readonly string[],
  expectedCounts: Map<string, number>,
  total: number,
  field: string,
  ctx: z.RefinementCtx,
): void {

  if (
    items.length !== labels.length ||
    items.some(
      (item, index) => item.label !== labels[index],
    )
  ) {

    addIssue(
      ctx,
      [field],
      "Distribution categories are inconsistent.",
    );

  }

  const count = items.reduce(
    (sum, item) => sum + item.count,
    0,
  );

  if (count !== total) {

    addIssue(
      ctx,
      [field],
      "Distribution totals do not reconcile.",
    );

  }

  items.forEach((item, index) => {

    const expected =
      expectedCounts.get(item.label) ?? 0;

    if (item.count !== expected) {

      addIssue(
        ctx,
        [field, index, "count"],
        "Distribution count differs from inventory.",
      );

    }

    if (
      item.percentage !==
      percentage(item.count, total)
    ) {

      addIssue(
        ctx,
        [field, index, "percentage"],
        "Distribution percentage is incorrect.",
      );

    }

  });

}


function countCategories(
  values: string[],
): Map<string, number> {

  const counts = new Map<string, number>();

  for (const value of values) {

    counts.set(
      value,
      (counts.get(value) ?? 0) + 1,
    );

  }

  return counts;

}


// ============================================================
// SECTION 15 - Main License Utilization Response
// ============================================================

export const githubCopilotLicenseUtilizationSchema = z
  .object({

    data_available: z.boolean(),

    enterprise: shortTextSchema,

    snapshot_id: positiveIdSchema.nullable(),

    report_start: dateSchema.nullable(),

    report_end: dateSchema.nullable(),

    inventory_retrieved_at:
      timestampSchema.nullable(),

    reference_date:
      dateSchema.nullable(),

    last_sync_at:
      timestampSchema.nullable(),

    kpis:
      githubLicenseUtilizationKPIsSchema.nullable(),

    utilization_distribution: z.array(
      githubLicenseDistributionSchema,
    ),

    usage_frequency: z.array(
      githubLicenseDistributionSchema,
    ),

    inactivity_distribution: z.array(
      githubLicenseDistributionSchema,
    ),

    license_age_distribution: z.array(
      githubLicenseDistributionSchema,
    ),

    license_age_activity: z.array(
      githubLicenseAgeActivitySchema,
    ),

    plan_distribution: z.array(
      githubLicensePlanDistributionSchema,
    ),

    pending_cancellations: z.array(
      githubLicensePendingCancellationSchema,
    ),

    developers: z.array(
      githubLicenseDeveloperSchema,
    ),

    insights: z.array(
      githubLicenseInsightSchema,
    ),

    data_quality:
      githubLicenseDataQualitySchema.nullable(),

  })
  .strict()
  .superRefine((value, ctx) => {

    // --------------------------------------------------------
    // Empty dashboard validation
    // --------------------------------------------------------

    if (!value.data_available) {

      const metadata = [
        value.snapshot_id,
        value.report_start,
        value.report_end,
        value.inventory_retrieved_at,
        value.reference_date,
        value.last_sync_at,
        value.kpis,
        value.data_quality,
      ];

      const collections = [
        value.utilization_distribution,
        value.usage_frequency,
        value.inactivity_distribution,
        value.license_age_distribution,
        value.license_age_activity,
        value.plan_distribution,
        value.pending_cancellations,
        value.developers,
        value.insights,
      ];

      if (
        metadata.some((item) => item !== null) ||
        collections.some((items) => items.length > 0)
      ) {

        addIssue(
          ctx,
          ["data_available"],
          "Unavailable dashboard contains analytics.",
        );

      }

      return;

    }

    // --------------------------------------------------------
    // Reporting metadata
    // --------------------------------------------------------

    if (
      value.snapshot_id === null ||
      value.report_start === null ||
      value.report_end === null ||
      value.inventory_retrieved_at === null ||
      value.reference_date === null ||
      value.last_sync_at === null ||
      value.kpis === null ||
      value.data_quality === null
    ) {

      addIssue(
        ctx,
        ["data_available"],
        "Available dashboard requires complete metadata.",
      );

      return;

    }

    const reportStart = value.report_start;

    const reportEnd = value.report_end;

    const referenceDate = value.reference_date;

    const kpis = value.kpis;

    const quality = value.data_quality;

    const developers = value.developers;

    const total = developers.length;

    // Avoid date calculations on malformed timestamps.

    if (
      !timestampSchema.safeParse(
        value.inventory_retrieved_at,
      ).success ||
      !dateSchema.safeParse(referenceDate).success ||
      !dateSchema.safeParse(reportStart).success ||
      !dateSchema.safeParse(reportEnd).success
    ) {
      return;
    }

    if (
      daysBetween(reportStart, reportEnd) + 1 !==
      REPORTING_PERIOD_DAYS
    ) {

      addIssue(
        ctx,
        ["report_end"],
        "Expected a 28-day reporting period.",
      );

    }

    if (
      timestampDate(value.inventory_retrieved_at) !==
      referenceDate
    ) {

      addIssue(
        ctx,
        ["reference_date"],
        "Inventory reference date is inconsistent.",
      );

    }

    // --------------------------------------------------------
    // Developer identity and date validation
    // --------------------------------------------------------

    const developerIds = new Set<number>();

    const developerLogins = new Set<string>();

    developers.forEach((developer, index) => {

      const login =
        developer.github_login.toLowerCase();

      if (
        developerIds.has(developer.github_user_id) ||
        developerLogins.has(login)
      ) {

        addIssue(
          ctx,
          ["developers", index],
          "Duplicate GitHub developer.",
        );

      }

      developerIds.add(developer.github_user_id);

      developerLogins.add(login);

      if (
        developer.license_created_at === null ||
        timestampSchema.safeParse(
          developer.license_created_at,
        ).success
      ) {

        if (
          developer.license_age_days !==
          elapsedDays(
            referenceDate,
            developer.license_created_at,
          )
        ) {

          addIssue(
            ctx,
            ["developers", index, "license_age_days"],
            "License age is incorrect.",
          );

        }

      }

      if (
        developer.license_last_activity_at === null ||
        timestampSchema.safeParse(
          developer.license_last_activity_at,
        ).success
      ) {

        if (
          developer.inactive_days !==
          elapsedDays(
            referenceDate,
            developer.license_last_activity_at,
          )
        ) {

          addIssue(
            ctx,
            ["developers", index, "inactive_days"],
            "Inactivity duration is incorrect.",
          );

        }

      }

      const activityDates = [
        developer.first_observed_activity,
        developer.last_observed_activity,
      ];

      for (const observedDate of activityDates) {

        if (
          observedDate !== null &&
          (
            observedDate < reportStart ||
            observedDate > reportEnd
          )
        ) {

          addIssue(
            ctx,
            ["developers", index],
            "Activity is outside the reporting period.",
          );

        }

      }

      if (
        developer.pending_cancellation_date !== null &&
        developer.days_until_cancellation !==
          daysBetween(
            referenceDate,
            developer.pending_cancellation_date,
          )
      ) {

        addIssue(
          ctx,
          ["developers", index, "days_until_cancellation"],
          "Cancellation countdown is incorrect.",
        );

      }

    });

    // --------------------------------------------------------
    // KPI reconciliation
    // --------------------------------------------------------

    const activeDevelopers = developers.filter(
      (row) => row.is_active,
    );

    const noUsageDevelopers = developers.filter(
      (row) => !row.has_usage_records,
    );

    const pendingDevelopers = developers.filter(
      (row) => row.pending_cancellation,
    );

    const missingLastActivity = developers.filter(
      (row) => row.license_last_activity_at === null,
    ).length;

    const inactiveOver30 = developers.filter(
      (row) =>
        row.inactive_days !== null &&
        row.inactive_days > 30,
    ).length;

    const inactiveOver60 = developers.filter(
      (row) =>
        row.inactive_days !== null &&
        row.inactive_days > 60,
    ).length;

    if (
      kpis.assigned_licenses !== total ||
      kpis.active_licenses !== activeDevelopers.length ||
      kpis.no_usage_records !== noUsageDevelopers.length ||
      kpis.pending_cancellations !== pendingDevelopers.length ||
      kpis.no_last_activity_recorded !== missingLastActivity ||
      kpis.inactive_over_30_days !== inactiveOver30 ||
      kpis.inactive_over_60_days !== inactiveOver60
    ) {

      addIssue(
        ctx,
        ["kpis"],
        "License KPIs do not reconcile with developer inventory.",
      );

    }

    const activeDays = activeDevelopers.map(
      (row) => row.active_days,
    );

    const licenseAges = developers
      .map((row) => row.license_age_days)
      .filter(
        (days): days is number => days !== null,
      );

    const maximumActiveDays =
      developers.length > 0
        ? developers.reduce(
            (maximum, row) =>
              Math.max(maximum, row.active_days),
            0,
          )
        : null;

    if (
      kpis.maximum_active_days !== maximumActiveDays ||
      kpis.average_active_days_per_active_license !==
        average(activeDays) ||
      kpis.average_license_age_days !==
        average(licenseAges)
    ) {

      addIssue(
        ctx,
        ["kpis"],
        "License averages do not reconcile.",
      );

    }

    // --------------------------------------------------------
    // Distribution reconciliation
    // --------------------------------------------------------

    validateDistribution(
      value.utilization_distribution,
      GITHUB_LICENSE_UTILIZATION_BUCKETS,
      countCategories(
        developers.map((row) => {

          if (row.is_active) {
            return "Active";
          }

          if (!row.has_usage_records) {
            return "No usage records";
          }

          return "Other non-active status";

        }),
      ),
      total,
      "utilization_distribution",
      ctx,
    );

    validateDistribution(
      value.usage_frequency,
      GITHUB_LICENSE_USAGE_BUCKETS,
      countCategories(
        developers.map(
          (row) => row.usage_frequency_bucket,
        ),
      ),
      total,
      "usage_frequency",
      ctx,
    );

    validateDistribution(
      value.inactivity_distribution,
      GITHUB_LICENSE_INACTIVITY_BUCKETS,
      countCategories(
        developers.map(
          (row) => row.inactivity_bucket,
        ),
      ),
      total,
      "inactivity_distribution",
      ctx,
    );

    validateDistribution(
      value.license_age_distribution,
      GITHUB_LICENSE_AGE_BUCKETS,
      countCategories(
        developers.map(
          (row) => row.license_age_bucket,
        ),
      ),
      total,
      "license_age_distribution",
      ctx,
    );

    // --------------------------------------------------------
    // License plan reconciliation
    // --------------------------------------------------------

    const expectedPlans = [
      ...new Set(
        developers.map((row) => row.license_plan),
      ),
    ].sort();

    const actualPlans = value.plan_distribution.map(
      (row) => row.license_plan,
    );

    if (
      expectedPlans.length !== actualPlans.length ||
      expectedPlans.some(
        (plan, index) => plan !== actualPlans[index],
      )
    ) {

      addIssue(
        ctx,
        ["plan_distribution"],
        "License plan categories are inconsistent.",
      );

    }

    value.plan_distribution.forEach((plan, index) => {

      const records = developers.filter(
        (row) => row.license_plan === plan.license_plan,
      );

      if (
        plan.assigned_licenses !== records.length ||
        plan.active_licenses !==
          records.filter((row) => row.is_active).length ||
        plan.no_usage_records !==
          records.filter((row) => !row.has_usage_records).length ||
        plan.pending_cancellations !==
          records.filter((row) => row.pending_cancellation).length ||
        plan.inventory_percentage !==
          percentage(records.length, total)
      ) {

        addIssue(
          ctx,
          ["plan_distribution", index],
          "License plan inventory does not reconcile.",
        );

      }

    });

    // --------------------------------------------------------
    // License age activity reconciliation
    // --------------------------------------------------------

    if (
      value.license_age_activity.length !==
      GITHUB_LICENSE_AGE_BUCKETS.length
    ) {

      addIssue(
        ctx,
        ["license_age_activity"],
        "License age activity categories are incomplete.",
      );

    }

    value.license_age_activity.forEach((group, index) => {

      const records = developers.filter(
        (row) => row.license_age_bucket === group.label,
      );

      const observedDays = records
        .filter((row) => row.known_activity_days > 0)
        .map((row) => row.active_days);

      if (
        group.label !== GITHUB_LICENSE_AGE_BUCKETS[index] ||
        group.assigned_licenses !== records.length ||
        group.active_licenses !==
          records.filter((row) => row.is_active).length ||
        group.no_usage_records !==
          records.filter((row) => !row.has_usage_records).length ||
        group.average_active_days !== average(observedDays)
      ) {

        addIssue(
          ctx,
          ["license_age_activity", index],
          "License age activity does not reconcile.",
        );

      }

    });

    // --------------------------------------------------------
    // Cancellation inventory reconciliation
    // --------------------------------------------------------

    const pendingMap = new Map(
      pendingDevelopers.map(
        (row) => [row.github_user_id, row] as const,
      ),
    );

    const cancellationIds = new Set<number>();

    if (
      value.pending_cancellations.length !==
      pendingMap.size
    ) {

      addIssue(
        ctx,
        ["pending_cancellations"],
        "Cancellation count differs from inventory.",
      );

    }

    value.pending_cancellations.forEach((row, index) => {

      const developer = pendingMap.get(
        row.github_user_id,
      );

      if (
        !developer ||
        cancellationIds.has(row.github_user_id)
      ) {

        addIssue(
          ctx,
          ["pending_cancellations", index],
          "Unexpected or duplicate cancellation.",
        );

        return;

      }

      cancellationIds.add(row.github_user_id);

      if (
        row.github_login !== developer.github_login ||
        row.license_plan !== developer.license_plan ||
        row.license_created_at !==
          developer.license_created_at ||
        row.license_last_activity_at !==
          developer.license_last_activity_at ||
        row.active_days !== developer.active_days ||
        row.activity_status !== developer.activity_status ||
        row.pending_cancellation_date !==
          developer.pending_cancellation_date ||
        row.days_until_cancellation !==
          developer.days_until_cancellation
      ) {

        addIssue(
          ctx,
          ["pending_cancellations", index],
          "Cancellation details differ from inventory.",
        );

      }

      const previous =
        value.pending_cancellations[index - 1];

      if (
        previous &&
        (
          previous.pending_cancellation_date >
            row.pending_cancellation_date ||
          (
            previous.pending_cancellation_date ===
              row.pending_cancellation_date &&
            previous.github_login.toLowerCase() >
              row.github_login.toLowerCase()
          )
        )
      ) {

        addIssue(
          ctx,
          ["pending_cancellations", index],
          "Cancellation ordering is inconsistent.",
        );

      }

    });

    // --------------------------------------------------------
    // Data quality reconciliation
    // --------------------------------------------------------

    const missingAssignmentDates = developers.filter(
      (row) => row.license_created_at === null,
    ).length;

    const invalidActivityDates = developers.filter(
      (row) =>
        row.license_last_activity_at !== null &&
        row.inactive_days === null,
    ).length;

    const invalidAssignmentDates = developers.filter(
      (row) =>
        row.license_created_at !== null &&
        row.license_age_days === null,
    ).length;

    const pastDueCancellations = developers.filter(
      (row) => row.cancellation_status === "past_due",
    ).length;

    if (
      quality.developers_with_usage_records !==
        total - noUsageDevelopers.length ||
      quality.developers_without_usage_records !==
        noUsageDevelopers.length ||
      quality.missing_last_activity !==
        missingLastActivity ||
      quality.missing_assignment_date !==
        missingAssignmentDates ||
      quality.invalid_activity_dates !==
        invalidActivityDates ||
      quality.invalid_assignment_dates !==
        invalidAssignmentDates ||
      quality.past_due_cancellations !==
        pastDueCancellations
    ) {

      addIssue(
        ctx,
        ["data_quality"],
        "Data quality metrics do not reconcile.",
      );

    }

    // --------------------------------------------------------
    // Insight uniqueness
    // --------------------------------------------------------

    const insightCodes = value.insights.map(
      (insight) => insight.code,
    );

    if (
      new Set(insightCodes).size !==
      insightCodes.length
    ) {

      addIssue(
        ctx,
        ["insights"],
        "Duplicate license utilization insights.",
      );

    }

  });


// ============================================================
// SECTION 16 - Exported TypeScript Types
// ============================================================

export type GitHubLicenseUtilizationKPIs = z.infer<
  typeof githubLicenseUtilizationKPIsSchema
>;


export type GitHubLicenseDistributionItem = z.infer<
  typeof githubLicenseDistributionSchema
>;


export type GitHubLicensePlanDistribution = z.infer<
  typeof githubLicensePlanDistributionSchema
>;


export type GitHubLicenseAgeActivity = z.infer<
  typeof githubLicenseAgeActivitySchema
>;


export type GitHubLicenseDeveloper = z.infer<
  typeof githubLicenseDeveloperSchema
>;


export type GitHubLicensePendingCancellation = z.infer<
  typeof githubLicensePendingCancellationSchema
>;


export type GitHubLicenseInsight = z.infer<
  typeof githubLicenseInsightSchema
>;


export type GitHubLicenseDataQuality = z.infer<
  typeof githubLicenseDataQualitySchema
>;


export type GitHubLicenseUsageFrequencyBucket = z.infer<
  typeof usageFrequencyBucketSchema
>;


export type GitHubLicenseInactivityBucket = z.infer<
  typeof inactivityBucketSchema
>;


export type GitHubLicenseAgeBucket = z.infer<
  typeof licenseAgeBucketSchema
>;


export type GitHubLicenseInactivityStatus = z.infer<
  typeof inactivityStatusSchema
>;


export type GitHubLicenseCancellationStatus = z.infer<
  typeof cancellationStatusSchema
>;


export type GitHubLicenseInsightSeverity = z.infer<
  typeof insightSeveritySchema
>;


export type GitHubCopilotLicenseUtilizationResponse = z.infer<
  typeof githubCopilotLicenseUtilizationSchema
>;


// ============================================================
// SECTION 17 - Public Response Parser
// ============================================================

export function parseGitHubCopilotLicenseUtilizationResponse(
  payload: unknown,
): GitHubCopilotLicenseUtilizationResponse {

  return githubCopilotLicenseUtilizationSchema.parse(
    payload,
  );

}