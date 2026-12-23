import { z } from "zod";

/* ============================================================
   AI Usage Pulse
   Administration Overview Response Schemas

   Responsibilities
   - Validate backend administration responses
   - Validate synchronization statistics
   - Validate operational performance
   - Validate dataset freshness
   - Validate recent execution history
   - Preserve unavailable metrics as null
   - Generate TypeScript response types
   ============================================================ */


/* ============================================================
   SECTION 01 - Shared Validation Schemas
   ============================================================ */

const nonNegativeIntegerSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const positiveIntegerSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

const durationSchema = z
  .number()
  .finite()
  .nonnegative();

const percentageSchema = z
  .number()
  .finite()
  .min(0)
  .max(100);

const timestampSchema = z
  .string()
  .datetime({
    offset: true,
  });

const dateSchema = z
  .string()
  .date();


/* ============================================================
   SECTION 02 - Synchronization Status
   ============================================================ */

export const adminSyncStatusSchema = z.enum([
  "running",
  "succeeded",
  "failed",
  "interrupted",
]);


/* ============================================================
   SECTION 03 - Synchronization Trigger Type
   ============================================================ */

export const adminTriggerTypeSchema = z.enum([
  "manual",
  "scheduled",
]);


/* ============================================================
   SECTION 04 - Execution Mode
   ============================================================ */

export const adminExecutionModeSchema = z.enum([
  "live",
  "dry_run",
]);


/* ============================================================
   SECTION 05 - Approved Synchronization Error Categories

   Raw backend exception messages are not accepted.
   ============================================================ */

export const adminSyncErrorCodeSchema = z.enum([
  "configuration_error",
  "credential_error",
  "graph_request_error",
  "data_validation_error",
  "database_error",
  "timeout",
  "interrupted",
  "unexpected_error",
]);


/* ============================================================
   SECTION 06 - Administrator Access Response

   GET /api/v1/admin/access

   Used only for authenticated production administrator
   authorization verification.
   ============================================================ */

export const adminAccessSchema = z
  .object({
    is_admin: z.literal(true),
  })
  .strict();


/* ============================================================
   SECTION 07 - Percentage Validation Helper

   Backend percentages are rounded to two decimal places.
   A small tolerance permits decimal rounding differences.
   ============================================================ */

function matchesPercentage(
  actual: number | null,
  numerator: number,
  denominator: number,
): boolean {
  if (denominator === 0) {
    return actual === null;
  }

  if (actual === null) {
    return false;
  }

  const expected =
    (numerator / denominator) * 100;

  return (
    Math.abs(actual - expected) <= 0.005001
  );
}


/* ============================================================
   SECTION 08 - Synchronization Statistics
   ============================================================ */

export const adminSyncStatisticsSchema = z
  .object({
    total_runs: nonNegativeIntegerSchema,

    successful_runs: nonNegativeIntegerSchema,

    failed_runs: nonNegativeIntegerSchema,

    interrupted_runs: nonNegativeIntegerSchema,

    running_runs: nonNegativeIntegerSchema,

    scheduled_runs: nonNegativeIntegerSchema,

    manual_runs: nonNegativeIntegerSchema,

    completed_runs: nonNegativeIntegerSchema,

    success_rate_percent:
      percentageSchema.nullable(),

    failure_rate_percent:
      percentageSchema.nullable(),

    interruption_rate_percent:
      percentageSchema.nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const completed =
      value.successful_runs +
      value.failed_runs +
      value.interrupted_runs;

    const total =
      completed + value.running_runs;

    const triggerTotal =
      value.scheduled_runs +
      value.manual_runs;

    if (
      !Number.isSafeInteger(completed) ||
      completed !== value.completed_runs
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["completed_runs"],
        message:
          "Completed synchronization count is inconsistent.",
      });
    }

    if (
      !Number.isSafeInteger(total) ||
      total !== value.total_runs
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["total_runs"],
        message:
          "Total synchronization count is inconsistent.",
      });
    }

    if (
      !Number.isSafeInteger(triggerTotal) ||
      triggerTotal !== value.total_runs
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduled_runs"],
        message:
          "Synchronization trigger counts are inconsistent.",
      });
    }

    if (
      !matchesPercentage(
        value.success_rate_percent,
        value.successful_runs,
        completed,
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["success_rate_percent"],
        message:
          "Synchronization success rate is inconsistent.",
      });
    }

    if (
      !matchesPercentage(
        value.failure_rate_percent,
        value.failed_runs,
        completed,
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["failure_rate_percent"],
        message:
          "Synchronization failure rate is inconsistent.",
      });
    }

    if (
      !matchesPercentage(
        value.interruption_rate_percent,
        value.interrupted_runs,
        completed,
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["interruption_rate_percent"],
        message:
          "Synchronization interruption rate is inconsistent.",
      });
    }
  });


/* ============================================================
   SECTION 09 - Synchronization Performance
   ============================================================ */

export const adminSyncPerformanceSchema = z
  .object({
    last_successful_sync:
      timestampSchema.nullable(),

    last_failed_sync:
      timestampSchema.nullable(),

    last_interrupted_sync:
      timestampSchema.nullable(),

    last_started_sync:
      timestampSchema.nullable(),

    average_success_duration_seconds:
      durationSchema.nullable(),

    maximum_success_duration_seconds:
      durationSchema.nullable(),

    minimum_success_duration_seconds:
      durationSchema.nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const average =
      value.average_success_duration_seconds;

    const maximum =
      value.maximum_success_duration_seconds;

    const minimum =
      value.minimum_success_duration_seconds;

    if (
      minimum !== null &&
      maximum !== null &&
      minimum > maximum
    ) {
      ctx.addIssue({
        code: "custom",
        path: [
          "minimum_success_duration_seconds",
        ],
        message:
          "Minimum duration exceeds maximum duration.",
      });
    }

    if (
      average !== null &&
      maximum !== null &&
      average > maximum
    ) {
      ctx.addIssue({
        code: "custom",
        path: [
          "average_success_duration_seconds",
        ],
        message:
          "Average duration exceeds maximum duration.",
      });
    }

    if (
      average !== null &&
      minimum !== null &&
      average < minimum
    ) {
      ctx.addIssue({
        code: "custom",
        path: [
          "average_success_duration_seconds",
        ],
        message:
          "Average duration is below minimum duration.",
      });
    }
  });


/* ============================================================
   SECTION 10 - Automation Schedule
   ============================================================ */

export const adminAutomationScheduleSchema = z
  .object({
    schedule_available: z.boolean(),

    next_scheduled_sync:
      timestampSchema.nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      !value.schedule_available &&
      value.next_scheduled_sync !== null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["next_scheduled_sync"],
        message:
          "A next execution time requires available schedule information.",
      });
    }
  });


/* ============================================================
   SECTION 11 - Processed Record Statistics

   Existing backend retention restrictions are preserved.
   Missing counters remain null.
   ============================================================ */

export const adminProcessedRecordsSchema = z
  .object({
    report_refresh_date:
      dateSchema.nullable(),

    directory_users:
      nonNegativeIntegerSchema.nullable(),

    subscribed_skus:
      nonNegativeIntegerSchema.nullable(),

    copilot_usage_rows:
      nonNegativeIntegerSchema.nullable(),

    teams_activity_rows:
      nonNegativeIntegerSchema.nullable(),

    organization_aggregates:
      nonNegativeIntegerSchema.nullable(),

    department_aggregates:
      nonNegativeIntegerSchema.nullable(),

    department_license_aggregates:
      nonNegativeIntegerSchema.nullable(),

    unmatched_report_rows:
      nonNegativeIntegerSchema.nullable(),

    counters_available: z.boolean(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const counters = [
      value.directory_users,
      value.subscribed_skus,
      value.copilot_usage_rows,
      value.teams_activity_rows,
      value.organization_aggregates,
      value.department_aggregates,
      value.department_license_aggregates,
      value.unmatched_report_rows,
    ];

    const available = counters.some(
      (counter) => counter !== null,
    );

    if (
      available !== value.counters_available
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["counters_available"],
        message:
          "Processing counter availability is inconsistent.",
      });
    }
  });


/* ============================================================
   SECTION 12 - Dataset Freshness
   ============================================================ */

export const adminDatasetFreshnessSchema = z
  .object({
    license_inventory:
      dateSchema.nullable(),

    department_licenses:
      dateSchema.nullable(),

    copilot_usage_d90:
      dateSchema.nullable(),

    copilot_trends_refresh:
      dateSchema.nullable(),

    copilot_trends_latest_observation:
      dateSchema.nullable(),

    available_dataset_count:
      nonNegativeIntegerSchema.max(4),
  })
  .strict()
  .superRefine((value, ctx) => {
    const datasets = [
      value.license_inventory,
      value.department_licenses,
      value.copilot_usage_d90,
      value.copilot_trends_refresh,
    ];

    const available = datasets.filter(
      (dataset) => dataset !== null,
    ).length;

    if (
      available !==
      value.available_dataset_count
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["available_dataset_count"],
        message:
          "Available dataset count is inconsistent.",
      });
    }
  });


/* ============================================================
   SECTION 13 - Individual Synchronization Execution
   ============================================================ */

export const adminSyncRunSchema = z
  .object({
    id: positiveIntegerSchema,

    source: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[a-zA-Z0-9_-]+$/),

    period_code: z
      .string()
      .regex(/^D[0-9]{1,3}$/),

    status: adminSyncStatusSchema,

    trigger_type: adminTriggerTypeSchema,

    execution_mode: adminExecutionModeSchema,

    started_at: timestampSchema,

    completed_at:
      timestampSchema.nullable(),

    duration_seconds:
      nonNegativeIntegerSchema.nullable(),

    report_refresh_date:
      dateSchema.nullable(),

    error_code:
      adminSyncErrorCodeSchema.nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.status === "running") {
      if (
        value.completed_at !== null ||
        value.duration_seconds !== null ||
        value.error_code !== null
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["status"],
          message:
            "Running executions cannot contain final execution information.",
        });
      }
    } else {
      if (
        value.completed_at === null ||
        value.duration_seconds === null
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["completed_at"],
          message:
            "Finished executions require completion time and duration.",
        });
      }
    }

    if (value.completed_at !== null) {
      const start = Date.parse(
        value.started_at,
      );

      const end = Date.parse(
        value.completed_at,
      );

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["completed_at"],
          message:
            "Invalid synchronization completion time.",
        });
      }
    }

    if (
      value.status === "succeeded" &&
      value.error_code !== null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["error_code"],
        message:
          "Successful executions cannot contain an error code.",
      });
    }

    if (
      value.status === "interrupted" &&
      value.error_code !== "interrupted"
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["error_code"],
        message:
          "Interrupted execution requires the interrupted error code.",
      });
    }

    if (
      value.status === "failed" &&
      (
        value.error_code === null ||
        value.error_code === "interrupted"
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["error_code"],
        message:
          "Failed execution requires a valid failure category.",
      });
    }
  });


/* ============================================================
   SECTION 14 - Database Health
   ============================================================ */

export const adminDatabaseHealthSchema = z
  .object({
    status: z.enum([
      "connected",
      "unavailable",
      "unknown",
    ]),

    checked_at: timestampSchema,
  })
  .strict();


/* ============================================================
   SECTION 15 - Complete Administration Overview

   GET /api/v1/admin/overview
   ============================================================ */

export const adminOverviewSchema = z
  .object({
    generated_at: timestampSchema,

    database: adminDatabaseHealthSchema,

    live_sync: adminSyncStatisticsSchema,

    last_24_hours: adminSyncStatisticsSchema,

    performance: adminSyncPerformanceSchema,

    automation: adminAutomationScheduleSchema,

    processed_records:
      adminProcessedRecordsSchema,

    datasets: adminDatasetFreshnessSchema,

    recent_runs: z
      .array(adminSyncRunSchema)
      .max(30),
  })
  .strict()
  .superRefine((value, ctx) => {
    const historical = value.live_sync;

    const recent = value.last_24_hours;

    const countFields = [
      "total_runs",
      "successful_runs",
      "failed_runs",
      "interrupted_runs",
      "running_runs",
      "scheduled_runs",
      "manual_runs",
      "completed_runs",
    ] as const;

    for (const field of countFields) {
      if (
        recent[field] > historical[field]
      ) {
        ctx.addIssue({
          code: "custom",
          path: [
            "last_24_hours",
            field,
          ],
          message:
            "Recent synchronization count exceeds historical count.",
        });
      }
    }

    const identifiers = new Set<number>();

    value.recent_runs.forEach(
      (run, index) => {
        if (identifiers.has(run.id)) {
          ctx.addIssue({
            code: "custom",
            path: [
              "recent_runs",
              index,
              "id",
            ],
            message:
              "Duplicate synchronization identifier.",
          });
        }

        identifiers.add(run.id);

        if (
          run.execution_mode !== "live"
        ) {
          ctx.addIssue({
            code: "custom",
            path: [
              "recent_runs",
              index,
              "execution_mode",
            ],
            message:
              "Administration monitoring requires live executions.",
          });
        }
      },
    );
  });


/* ============================================================
   SECTION 16 - Exported TypeScript Types
   ============================================================ */

export type AdminAccess = z.infer<
  typeof adminAccessSchema
>;

export type AdminSyncStatus = z.infer<
  typeof adminSyncStatusSchema
>;

export type AdminTriggerType = z.infer<
  typeof adminTriggerTypeSchema
>;

export type AdminExecutionMode = z.infer<
  typeof adminExecutionModeSchema
>;

export type AdminSyncErrorCode = z.infer<
  typeof adminSyncErrorCodeSchema
>;

export type AdminSyncStatistics = z.infer<
  typeof adminSyncStatisticsSchema
>;

export type AdminSyncPerformance = z.infer<
  typeof adminSyncPerformanceSchema
>;

export type AdminAutomationSchedule = z.infer<
  typeof adminAutomationScheduleSchema
>;

export type AdminProcessedRecords = z.infer<
  typeof adminProcessedRecordsSchema
>;

export type AdminDatasetFreshness = z.infer<
  typeof adminDatasetFreshnessSchema
>;

export type AdminSyncRun = z.infer<
  typeof adminSyncRunSchema
>;

export type AdminDatabaseHealth = z.infer<
  typeof adminDatabaseHealthSchema
>;

export type AdminOverview = z.infer<
  typeof adminOverviewSchema
>;


/* ============================================================
   SECURITY AND IMPLEMENTATION NOTES
   ============================================================

   - Backend authorization remains authoritative.
   - Schema validation does not grant administrator access.
   - No Microsoft Graph requests.
   - No database connections.
   - No access token storage.
   - No persistent browser storage.
   - No hardcoded production metrics.
   - Unavailable values remain null.
   - Valid zero values remain available.
   - Unknown response properties are rejected.
   - Duplicate execution identifiers are rejected.
   - Dry runs are excluded from operational monitoring.
   - Percentage consistency is validated.
   - Synchronization status consistency is validated.
   - Only supported error categories are accepted.
   - Recent execution history is limited to 30 records.

   ============================================================ */