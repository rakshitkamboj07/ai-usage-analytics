import { z } from "zod";

import type {
  DataSourcesReport,
} from "./dataSources.types";


/* =========================================
   SECTION 01 - Shared Validation Helpers
   ========================================= */

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

const DAY_MS = 24 * 60 * 60 * 1000;


const nonNegativeIntegerSchema = z
  .number()
  .int()
  .nonnegative()
  .max(MAX_SAFE_INTEGER);


const positiveIntegerSchema = z
  .number()
  .int()
  .positive()
  .max(MAX_SAFE_INTEGER);


const percentageSchema = z
  .number()
  .finite()
  .min(0)
  .max(100);


/* =========================================
   SECTION 02 - Calendar Date Validation
   ========================================= */

function isValidCalendarDate(
  value: string,
): boolean {

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (
    !Number.isFinite(parsed.getTime())
  ) {
    return false;
  }

  return (
    parsed.toISOString().slice(0, 10)
    === value
  );
}


const calendarDateSchema = z
  .string()
  .refine(
    isValidCalendarDate,
    "Invalid calendar date.",
  );


/* =========================================
   SECTION 03 - Timestamp Validation
   ========================================= */

const timestampSchema = z
  .string()
  .datetime({
    offset: true,
  })
  .refine(
    (value) =>
      Number.isFinite(Date.parse(value)),
    "Invalid synchronization timestamp.",
  );


/* =========================================
   SECTION 04 - Synchronization Enumerations
   ========================================= */

const syncPeriodSchema = z.enum([
  "D7",
  "D90",
  "D180",
]);


const syncTriggerSchema = z.enum([
  "manual",
  "scheduled",
]);


const syncExecutionModeSchema = z.enum([
  "live",
  "dry_run",
]);


const syncStatusSchema = z.enum([
  "running",
  "succeeded",
  "failed",
  "interrupted",
]);


const syncErrorCodeSchema = z.enum([
  "configuration_error",
  "credential_error",
  "graph_request_error",
  "data_validation_error",
  "database_error",
  "timeout",
  "interrupted",
  "unexpected_error",
]);


/* =========================================
   SECTION 05 - Synchronization Run
   ========================================= */

export const syncRunSchema = z
  .object({

    id: positiveIntegerSchema,

    period_code: syncPeriodSchema,

    trigger_type: syncTriggerSchema,

    execution_mode: syncExecutionModeSchema,

    status: syncStatusSchema,

    started_at: timestampSchema,

    completed_at: timestampSchema.nullable(),

    duration_seconds:
      nonNegativeIntegerSchema.nullable(),

    error_code:
      syncErrorCodeSchema.nullable(),

  })
  .strict()
  .superRefine((run, context) => {

    /* Running synchronization */

    if (run.status === "running") {

      if (
        run.completed_at !== null ||
        run.duration_seconds !== null
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Running synchronization contains completion data.",
        });
      }

    } else {

      /* Completed synchronization */

      if (
        run.completed_at === null ||
        run.duration_seconds === null
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Completed synchronization requires completion data.",
        });

      } else if (
        Date.parse(run.completed_at) <
        Date.parse(run.started_at)
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Synchronization completed before it started.",
        });
      }
    }

    /* Error status consistency */

    const unsuccessful =
      run.status === "failed" ||
      run.status === "interrupted";

    if (
      unsuccessful !==
      (run.error_code !== null)
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Synchronization status and error code are inconsistent.",
      });
    }

  });


/* =========================================
   SECTION 06 - Synchronization Health
   ========================================= */

export const syncHealthSchema = z
  .object({

    last_successful_live:
      syncRunSchema.nullable(),

    recent_runs: z
      .array(syncRunSchema)
      .max(30),

    finished_live_count:
      nonNegativeIntegerSchema.max(30),

    success_rate_percent:
      percentageSchema.nullable(),

  })
  .strict()
  .superRefine((health, context) => {

    const latest =
      health.last_successful_live;

    const runs =
      health.recent_runs;

    /* Latest successful live run */

    if (
      latest !== null &&
      (
        latest.execution_mode !== "live" ||
        latest.status !== "succeeded" ||
        latest.completed_at === null
      )
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Invalid latest successful live synchronization.",
      });
    }

    /* Duplicate synchronization IDs */

    const ids = new Set(
      runs.map((run) => run.id),
    );

    if (ids.size !== runs.length) {

      context.addIssue({
        code: "custom",
        message:
          "Duplicate synchronization records.",
      });
    }

    /* Newest synchronization first */

    for (
      let index = 1;
      index < runs.length;
      index += 1
    ) {

      const previous = runs[index - 1];

      const current = runs[index];

      if (!previous || !current) {
        continue;
      }

      if (
        Date.parse(previous.started_at) <
        Date.parse(current.started_at)
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Synchronization history is incorrectly ordered.",
        });

        break;
      }
    }

    /* Completed live synchronization count */

    const finishedLive = runs.filter(
      (run) =>
        run.execution_mode === "live" &&
        run.status !== "running",
    );

    if (
      finishedLive.length !==
      health.finished_live_count
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Completed live synchronization count is inconsistent.",
      });
    }

    /* Successful live synchronizations */

    const successfulLive = finishedLive.filter(
      (run) => run.status === "succeeded",
    );

    if (
      successfulLive.length > 0 &&
      latest === null
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Latest successful synchronization is missing.",
      });
    }

    if (
      latest !== null &&
      latest.completed_at !== null
    ) {

      const latestCompletion = Date.parse(
        latest.completed_at,
      );

      for (const run of successfulLive) {

        if (
          run.completed_at !== null &&
          Date.parse(run.completed_at) >
            latestCompletion
        ) {

          context.addIssue({
            code: "custom",
            message:
              "Latest successful synchronization is inconsistent.",
          });

          break;
        }
      }
    }

    /* Success rate validation */

    if (finishedLive.length === 0) {

      if (
        health.success_rate_percent !== null
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Success rate requires completed live synchronizations.",
        });
      }

      return;
    }

    const expectedRate =
      Math.round(
        (
          successfulLive.length /
          finishedLive.length
        ) * 10000,
      ) / 100;

    if (
      health.success_rate_percent === null ||
      Math.abs(
        health.success_rate_percent -
        expectedRate,
      ) > 0.000001
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Synchronization success rate does not reconcile.",
      });
    }

  });


/* =========================================
   SECTION 07 - Dataset Freshness
   ========================================= */

export const datasetDatesSchema = z
  .object({

    license_inventory:
      calendarDateSchema.nullable(),

    copilot_usage_d90:
      calendarDateSchema.nullable(),

    department_licenses:
      calendarDateSchema.nullable(),

    copilot_trends_refresh:
      calendarDateSchema.nullable(),

    copilot_trends_latest_observation:
      calendarDateSchema.nullable(),

  })
  .strict()
  .superRefine((datasets, context) => {

    const refresh =
      datasets.copilot_trends_refresh;

    const observation =
      datasets.copilot_trends_latest_observation;

    if (
      observation !== null &&
      (
        refresh === null ||
        observation > refresh
      )
    ) {

      context.addIssue({
        code: "custom",
        message:
          "Historical observation exceeds its reporting date.",
      });
    }

  });


/* =========================================
   SECTION 08 - Inventory Coverage
   ========================================= */

export const inventoryCoverageSchema = z
  .object({

    window_start: calendarDateSchema,

    window_end: calendarDateSchema,

    complete_dates: z
      .array(calendarDateSchema)
      .max(30),

  })
  .strict()
  .superRefine((coverage, context) => {

    const start = Date.parse(
      `${coverage.window_start}T00:00:00Z`,
    );

    const end = Date.parse(
      `${coverage.window_end}T00:00:00Z`,
    );

    const windowDays =
      (end - start) / DAY_MS + 1;

    /* Inclusive 30-day window */

    if (windowDays !== 30) {

      context.addIssue({
        code: "custom",
        message:
          "Inventory coverage requires 30 calendar days.",
      });
    }

    /* Unique snapshot dates */

    const dates = coverage.complete_dates;

    const uniqueDates = new Set(dates);

    if (uniqueDates.size !== dates.length) {

      context.addIssue({
        code: "custom",
        message:
          "Duplicate inventory snapshot dates.",
      });
    }

    /* Snapshot dates inside reporting window */

    for (const date of dates) {

      if (
        date < coverage.window_start ||
        date > coverage.window_end
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Inventory snapshot is outside the reporting window.",
        });

        break;
      }
    }

    /* Ascending snapshot date order */

    for (
      let index = 1;
      index < dates.length;
      index += 1
    ) {

      const previous = dates[index - 1];

      const current = dates[index];

      if (!previous || !current) {
        continue;
      }

      if (previous >= current) {

        context.addIssue({
          code: "custom",
          message:
            "Inventory snapshot dates are incorrectly ordered.",
        });

        break;
      }
    }

  });


/* =========================================
   SECTION 09 - Complete Data Sources Response
   ========================================= */

export const dataSourcesReportSchema = z
  .object({

    generated_at: timestampSchema,

    datasets: datasetDatesSchema,

    sync_health: syncHealthSchema,

    inventory_coverage:
      inventoryCoverageSchema.nullable(),

    source_limitations: z.array(
      z.string().min(1),
    ),

  })
  .strict()
  .superRefine((report, context) => {

    const generatedTime = Date.parse(
      report.generated_at,
    );

    if (!Number.isFinite(generatedTime)) {
      return;
    }

    const generatedDate = new Date(
      generatedTime,
    )
      .toISOString()
      .slice(0, 10);

    /* Prevent future dataset dates */

    for (
      const date of Object.values(
        report.datasets,
      )
    ) {

      if (
        date !== null &&
        date > generatedDate
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Dataset reporting date exceeds report generation date.",
        });

        break;
      }
    }

    const coverage =
      report.inventory_coverage;

    if (coverage !== null) {

      if (
        coverage.window_end !==
        generatedDate
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Inventory coverage window does not match the reporting date.",
        });
      }

      const dates = coverage.complete_dates;

      const latestInventory =
        report.datasets.license_inventory;

      if (dates.length > 0) {

        const latestCompleteDate =
          dates[dates.length - 1];

        if (
          latestCompleteDate !==
          latestInventory
        ) {

          context.addIssue({
            code: "custom",
            message:
              "Latest inventory date does not match verified coverage.",
          });
        }

      } else if (
        latestInventory !== null &&
        latestInventory >= coverage.window_start
      ) {

        context.addIssue({
          code: "custom",
          message:
            "Inventory coverage is missing a reported snapshot.",
        });
      }
    }

  }) satisfies z.ZodType<DataSourcesReport>;


/* =========================================
   SECTION 10 - Response Validation Helper
   ========================================= */

export function validateDataSourcesReport(
  value: unknown,
): DataSourcesReport | null {

  const validation =
    dataSourcesReportSchema.safeParse(value);

  return validation.success
    ? validation.data
    : null;
}


/* =========================================
   DATA INTEGRITY NOTES

   - Only recognized response fields are accepted.
   - Calendar dates must be valid.
   - Synchronization timestamps require time zones.
   - Dry runs are excluded from success rates.
   - Running jobs are excluded from success rates.
   - Success percentages are independently checked.
   - Missing dataset dates remain null.
   - Duplicate snapshots are rejected.
   - Inventory coverage uses 30 UTC calendar days.
   - Complete dates must be in ascending order.
   - Future dataset dates are rejected.
   - Invalid responses must not display mock data.
   ========================================= */