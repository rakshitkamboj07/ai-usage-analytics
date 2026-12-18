import { dataSourcesReportSchema } from "../pages/data-sources/dataSources.schema";

import {
  seatOptimizationHistorySchema,
} from "../pages/seat-optimization/seatOptimizationHistory.schema";

import { isPreviewEnabled } from "../services/previewSession";

import { z } from "zod";

/* =========================================
   AI Usage Pulse - Runtime Analytics Schemas

   Validates backend JSON responses before
   they are consumed by the dashboard.

   Source contracts:
   - app/schemas/dashboard.py
   - app/schemas/usage.py
   - app/schemas/cost.py
   - app/schemas/recommendation.py
   ========================================= */

/* =========================================
   SECTION 01 - Shared Validators
   ========================================= */

const integerSchema = z
  .number()
  .int()
  .min(Number.MIN_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

const nonNegativeIntegerSchema =
  integerSchema.min(0);

const positiveIntegerSchema =
  integerSchema.min(1);

const nonNegativeNumberSchema = z
  .number()
  .finite()
  .nonnegative();

const percentageSchema = z
  .number()
  .finite()
  .min(0)
  .max(100);

const nullableIntegerSchema =
  nonNegativeIntegerSchema.nullable();

const nullablePositiveIntegerSchema =
  positiveIntegerSchema.nullable();

const nullableNumberSchema =
  nonNegativeNumberSchema.nullable();

const isoDateSchema = z.iso.date();

const nullableDateSchema =
  isoDateSchema.nullable();

/**
 * Pydantic serializes Decimal values as
 * strings by default.
 *
 * Accept finite, non-negative decimal
 * representations without converting
 * them to JavaScript floating-point values.
 */
const decimalStringSchema = z
  .string()
  .max(128)
  .regex(
    /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/,
    "Invalid non-negative decimal value.",
  );

const nullableDecimalSchema =
  decimalStringSchema.nullable();

const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/);

const billingPeriodSchema = z.enum([
  "monthly",
  "annual",
]);

const sourceLimitationsSchema = z.array(
  z.string(),
);

const applicationActiveUsersSchema = z.record(
  z.string(),
  nullableIntegerSchema,
);

/**
 * Microsoft Graph organization-level D90
 * application summary counts.
 *
 * Missing and privacy-suppressed values
 * remain null. Backend release controls
 * remain authoritative.
 */
const summaryApplicationCountSchema =
  nonNegativeIntegerSchema
    .max(2_147_483_647)
    .nullable();

export const summaryApplicationActiveUsersSchema =
  z.strictObject({
    copilot_chat:
      summaryApplicationCountSchema.optional(),

    copilot_chat_work:
      summaryApplicationCountSchema.optional(),

    edge_copilot:
      summaryApplicationCountSchema.optional(),
  });

/* =========================================
   SECTION 02 - Dashboard Overview
   ========================================= */

export const licenseUtilizationSchema =
  z.object({
    tool_id: integerSchema,
    tool_name: z.string(),
    product_category: z.string(),

    snapshot_date: isoDateSchema,

    purchased_seats: nonNegativeIntegerSchema,
    consumed_seats: nonNegativeIntegerSchema,

    available_seats: nonNegativeIntegerSchema,
    overallocated_seats:
      nonNegativeIntegerSchema,

    utilization_percent: nullableNumberSchema,
  });

export const dashboardOverviewSchema =
  z.object({
    period_start: nullableDateSchema,
    period_end: nullableDateSchema,
    period_code: z.string(),

    report_refresh_date: nullableDateSchema,

    headcount: nullableIntegerSchema,
    reported_users: nullableIntegerSchema,
    active_users: nullableIntegerSchema,

    total_prompts: nullableIntegerSchema,
    total_meetings: nullableIntegerSchema,

    prompts_chat_work: nullableIntegerSchema,
    prompts_chat_web: nullableIntegerSchema,

    total_active_days: nullableIntegerSchema,

    app_active_users:
      applicationActiveUsersSchema,

    observed_app_active_users:
      applicationActiveUsersSchema.default({}),

    summary_app_active_users:
      summaryApplicationActiveUsersSchema.default({}),

    license_utilization: z.array(
      licenseUtilizationSchema,
    ),

    data_available: z.boolean(),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 03 - Dashboard Trends
   ========================================= */

export const dailyPromptTrendSchema =
  z.object({
    usage_date: isoDateSchema,

    tool_id: integerSchema,
    tool_name: z.string(),

    prompts: nonNegativeIntegerSchema,
  });

export const copilotPeriodSummarySchema =
  z.object({
    report_refresh_date: isoDateSchema,

    period_code: z.string(),

    reported_users: nullableIntegerSchema,
    prompts: nullableIntegerSchema,
    active_users: nullableIntegerSchema,

    total_active_days: nullableIntegerSchema,
  });

/**
 * Historical organization-level observation.
 *
 * Preserve unavailable and privacy-suppressed
 * metrics as null.
 *
 * Organization-level prompt totals may be
 * released independently by the backend
 * under an approved privacy exception.
 *
 * Engagement intensity is calculated by
 * the backend, not the frontend.
 */
export const copilotHistoricalObservationSchema =
  z.object({
    report_date: isoDateSchema,

    active_users: nonNegativeIntegerSchema
      .max(2_147_483_647)
      .nullable(),

    adoption_rate: percentageSchema
      .nullable()
      .default(null),

    prompts_submitted:
      nullableIntegerSchema.default(null),

    engagement_intensity:
      nullableNumberSchema.default(null),

  }).superRefine((observation, context) => {

    const {
      active_users,
      adoption_rate,
      prompts_submitted,
      engagement_intensity,
    } = observation;

    const reject = (
      message: string,
      path: string[],
    ) => {
      context.addIssue({
        code: "custom",
        message,
        path,
      });
    };

    /*
     * Exact organization-level historical counts
     * are accepted when released by the backend.
     * Backend authorization remains authoritative.
     */

    /*
     * Suppressed active-user observations
     * must not expose derived adoption rates.
     */

    if (
      active_users === null &&
      adoption_rate !== null
    ) {
      reject(
        "Suppressed active-user observations must not expose adoption rates.",
        ["adoption_rate"],
      );
    }

    /*
     * Organization-level prompt totals may
     * be available independently of active
     * population counts.
     *
     * Release authorization remains entirely
     * the responsibility of the backend.
     */

    /*
     * Engagement intensity still requires
     * a positive active-user population.
     */

    if (
      (
        active_users === null ||
        active_users <= 0
      ) &&
      engagement_intensity !== null
    ) {
      reject(
        "Engagement intensity requires a positive active-user population.",
        ["engagement_intensity"],
      );
    }

    /*
     * Derived intensity cannot be available
     * when the source prompt count is missing.
     */

    if (
      prompts_submitted === null &&
      engagement_intensity !== null
    ) {
      reject(
        "Engagement intensity requires an available prompt count.",
        ["engagement_intensity"],
      );
    }

    /*
     * A confirmed zero prompt count must
     * not produce positive intensity.
     */

    if (
      prompts_submitted === 0 &&
      engagement_intensity !== null &&
      engagement_intensity !== 0
    ) {
      reject(
        "Zero prompts must produce zero engagement intensity.",
        ["engagement_intensity"],
      );
    }
  });

/**
 * Validate historical reporting windows
 * independently of the D90 aggregate summary.
 *
 * Active-user and prompt availability
 * are evaluated independently.
 *
 * Runtime validation does not authorize
 * historical data release.
 */
export const copilotHistoricalTrendSchema =
  z.object({
    period_code: z.literal("D90"),

    report_refresh_date: nullableDateSchema,

    period_start: nullableDateSchema,
    period_end: nullableDateSchema,

    data_available: z.boolean(),

    prompts_data_available:
      z.boolean().default(false),

    engagement_intensity_available:
      z.boolean().default(false),

    observations: z.array(
      copilotHistoricalObservationSchema,
    ).max(90),

    source_limitations:
      sourceLimitationsSchema,

  }).superRefine((snapshot, context) => {

    const {
      data_available,
      prompts_data_available,
      engagement_intensity_available,
      report_refresh_date,
      period_start,
      period_end,
      observations,
    } = snapshot;

    const reject = (
      message: string,
      path: (string | number)[],
    ) => {
      context.addIssue({
        code: "custom",
        message,
        path,
      });
    };

    /*
     * Unavailable historical data must not
     * contain observations, snapshot dates
     * or available metric indicators.
     */

    if (!data_available) {

      if (observations.length !== 0) {
        reject(
          "Unavailable historical data must not contain observations.",
          ["observations"],
        );
      }

      if (
        report_refresh_date !== null ||
        period_start !== null ||
        period_end !== null
      ) {
        reject(
          "Unavailable historical data must not contain snapshot dates.",
          ["data_available"],
        );
      }

      if (prompts_data_available) {
        reject(
          "Unavailable historical data cannot expose prompt availability.",
          ["prompts_data_available"],
        );
      }

      if (engagement_intensity_available) {
        reject(
          "Unavailable historical data cannot expose engagement intensity availability.",
          ["engagement_intensity_available"],
        );
      }

      return;
    }

    /*
     * Available snapshots require a complete
     * reporting window.
     */

    if (
      report_refresh_date === null ||
      period_start === null ||
      period_end === null
    ) {
      reject(
        "Historical reporting dates are required.",
        ["report_refresh_date"],
      );

      return;
    }

    if (
      period_start > period_end ||
      period_end > report_refresh_date
    ) {
      reject(
        "Invalid historical reporting window.",
        ["period_end"],
      );
    }

    if (observations.length !== 90) {
      reject(
        "Expected exactly 90 historical observations.",
        ["observations"],
      );

      return;
    }

    const dayMilliseconds = 86_400_000;

    const startTimestamp = Date.parse(
      `${period_start}T00:00:00Z`,
    );

    const endTimestamp = Date.parse(
      `${period_end}T00:00:00Z`,
    );

    if (
      !Number.isFinite(startTimestamp) ||
      !Number.isFinite(endTimestamp) ||
      endTimestamp - startTimestamp !==
        89 * dayMilliseconds
    ) {
      reject(
        "Historical reporting window must span 90 consecutive dates.",
        ["period_end"],
      );

      return;
    }

    let availableObservationCount = 0;

    let availablePromptCount = 0;

    let availableIntensityCount = 0;

    for (
      let index = 0;
      index < observations.length;
      index += 1
    ) {
      const observation = observations[index];

      if (!observation) {
        reject(
          "Missing historical observation.",
          ["observations", index],
        );

        continue;
      }

      const actualTimestamp = Date.parse(
        `${observation.report_date}T00:00:00Z`,
      );

      const expectedTimestamp =
        startTimestamp +
        index * dayMilliseconds;

      /*
       * Reject duplicate, unordered, missing
       * and out-of-window reporting dates.
       */

      if (
        actualTimestamp !== expectedTimestamp
      ) {
        reject(
          "Historical observation date is inconsistent with the reporting window.",
          [
            "observations",
            index,
            "report_date",
          ],
        );
      }

      if (observation.active_users !== null) {
        availableObservationCount += 1;
      }

      if (observation.prompts_submitted !== null) {
        availablePromptCount += 1;
      }

      if (
        observation.engagement_intensity !== null
      ) {
        availableIntensityCount += 1;
      }
    }

    /*
     * Historical snapshots may contain
     * approved prompt totals independently
     * of active-user observations.
     *
     * At least one supported historical
     * metric must be available.
     */

    if (
      availableObservationCount === 0 &&
      availablePromptCount === 0
    ) {
      reject(
        "No releasable historical observations are available.",
        ["data_available"],
      );
    }

    /*
     * Prompt availability must agree with
     * the actual released observations.
     */

    if (
      prompts_data_available !==
      (availablePromptCount > 0)
    ) {
      reject(
        "Historical prompt availability is inconsistent with the observations.",
        ["prompts_data_available"],
      );
    }

    /*
     * Engagement intensity availability
     * must agree with released observations.
     */

    if (
      engagement_intensity_available !==
      (availableIntensityCount > 0)
    ) {
      reject(
        "Historical engagement intensity availability is inconsistent with the observations.",
        ["engagement_intensity_available"],
      );
    }

    /*
     * Engagement intensity cannot be
     * available without source prompt data.
     */

    if (
      engagement_intensity_available &&
      !prompts_data_available
    ) {
      reject(
        "Engagement intensity requires historical prompt availability.",
        ["engagement_intensity_available"],
      );
    }
  });

export const dashboardTrendsSchema =
  z.object({
    period_start: nullableDateSchema,
    period_end: nullableDateSchema,

    daily_prompts: z.array(
      dailyPromptTrendSchema,
    ),

    copilot_d90:
      copilotPeriodSummarySchema.nullable(),

    historical_copilot_trend:
      copilotHistoricalTrendSchema,

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 04 - Department Usage
   ========================================= */

export const departmentUsageSchema =
  z.object({
    department: z.string(),

    headcount: nullableIntegerSchema,
    reported_users: nullableIntegerSchema,

    daily_active_users: nullableIntegerSchema,
    daily_prompts: nullableIntegerSchema,

    copilot_active_users:
      nullableIntegerSchema,

    copilot_prompts: nullableIntegerSchema,

    total_prompts: nullableIntegerSchema,

    total_active_days: nullableIntegerSchema,
  });

export const departmentBreakdownSchema =
  z.object({
    period_start: nullableDateSchema,
    period_end: nullableDateSchema,

    report_refresh_date: nullableDateSchema,

    departments: z.array(
      departmentUsageSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 05 - Department License Analytics

   Protected inventory:
   Analytics.Reader or Analytics.Admin.

   Detailed inventory:
   Analytics.Admin with backend privacy
   persistence and release approval.

   Separate runtime validation policies
   prevent accidental use of detailed
   records in protected inventory.
   ========================================= */

const MINIMUM_DEPARTMENT_GROUP_SIZE = 10;

/* =========================================
   Administrator Department Adoption

   Exact activity counts are accepted only
   through the restricted adoption endpoint.

   Minimum department population: 10.

   Backend authorization and privacy
   approval remain authoritative.
   ========================================= */

export const departmentAdoptionDetailUsageSchema =
  z.strictObject({
    department: z.string().trim().min(1),

    reported_users: nonNegativeIntegerSchema
      .min(MINIMUM_DEPARTMENT_GROUP_SIZE)
      .max(2_147_483_647),

    copilot_active_users: nonNegativeIntegerSchema
      .max(2_147_483_647),

    headcount: z.null(),

    daily_active_users: z.null(),

    daily_prompts: z.null(),

    copilot_prompts: z.null(),

    total_prompts: z.null(),

    total_active_days: z.null(),

  }).superRefine((record, context) => {

    if (
      record.copilot_active_users >
      record.reported_users
    ) {
      context.addIssue({
        code: "custom",

        message:
          "Active Copilot users cannot exceed reported users.",

        path: ["copilot_active_users"],
      });
    }
  });

/* =========================================
   Administrator Department Adoption Report

   Validate reporting dates, duplicate
   departments and unavailable responses.

   Exact active and inactive counts are
   accepted under the separate backend policy.

   No prompt or application metrics are
   permitted in this response.
   ========================================= */

export const departmentAdoptionDetailSchema =
  z.strictObject({
    period_start: nullableDateSchema,

    period_end: nullableDateSchema,

    report_refresh_date: nullableDateSchema,

    departments: z.array(
      departmentAdoptionDetailUsageSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,

  }).superRefine((report, context) => {

    const reject = (
      message: string,
      path: (string | number)[],
    ) => {
      context.addIssue({
        code: "custom",
        message,
        path,
      });
    };

    const {
      departments,
      period_start,
      period_end,
      report_refresh_date,
    } = report;

    /*
     * Unavailable restricted reports must
     * not expose reporting snapshot dates.
     */

    if (departments.length === 0) {

      if (
        period_start !== null ||
        period_end !== null ||
        report_refresh_date !== null
      ) {
        reject(
          "Unavailable department adoption must not expose snapshot dates.",
          ["report_refresh_date"],
        );
      }

      return;
    }

    /*
     * Available department adoption requires
     * a complete D90 reporting window.
     */

    if (
      period_start === null ||
      period_end === null ||
      report_refresh_date === null
    ) {
      reject(
        "Department adoption reporting dates are required.",
        ["report_refresh_date"],
      );

      return;
    }

    if (period_end !== report_refresh_date) {
      reject(
        "Department adoption period end must match the report refresh date.",
        ["period_end"],
      );
    }

    const startTimestamp = Date.parse(
      `${period_start}T00:00:00Z`,
    );

    const endTimestamp = Date.parse(
      `${period_end}T00:00:00Z`,
    );

    const dayMilliseconds = 86_400_000;

    if (
      !Number.isFinite(startTimestamp) ||
      !Number.isFinite(endTimestamp) ||
      endTimestamp - startTimestamp !==
        89 * dayMilliseconds
    ) {
      reject(
        "Department adoption must span 90 consecutive reporting dates.",
        ["period_end"],
      );
    }

    const today = new Date()
      .toISOString()
      .slice(0, 10);

    if (report_refresh_date > today) {
      reject(
        "Department adoption cannot contain a future snapshot.",
        ["report_refresh_date"],
      );
    }

    /*
     * Prevent duplicate department records.
     */

    const departmentNames = new Set<string>();

    let totalReportedUsers = 0;

    let totalActiveUsers = 0;

    for (
      let index = 0;
      index < departments.length;
      index += 1
    ) {

      const record = departments[index];

      if (!record) {
        continue;
      }

      const departmentKey =
        record.department.trim().toLowerCase();

      if (departmentNames.has(departmentKey)) {
        reject(
          "Duplicate department adoption record.",
          ["departments", index, "department"],
        );
      }

      departmentNames.add(departmentKey);

      totalReportedUsers += record.reported_users;

      totalActiveUsers += record.copilot_active_users;
    }

    if (
      !Number.isSafeInteger(totalReportedUsers) ||
      !Number.isSafeInteger(totalActiveUsers) ||
      totalReportedUsers > 2_147_483_647 ||
      totalActiveUsers > totalReportedUsers
    ) {
      reject(
        "Invalid aggregate department adoption population.",
        ["departments"],
      );
    }
  });


/* =========================================
   Shared Department License Structure
   ========================================= */

const departmentLicenseBaseSchema =
  z.object({
    department_id: positiveIntegerSchema,

    department: z.string().trim().min(1),

    tool_id: positiveIntegerSchema,

    tool_name: z.string().trim().min(1),

    product_category: z.string(),

    snapshot_date: isoDateSchema,

    directory_users: positiveIntegerSchema,

    assigned_seats: nonNegativeIntegerSchema,

    assignment_percent:
      percentageSchema.nullable(),
  });

/* =========================================
   Shared Assignment Consistency Validation
   ========================================= */

const departmentLicenseRecordSchema =
  departmentLicenseBaseSchema.superRefine(
    (record, context) => {

      if (
        record.assigned_seats >
        record.directory_users
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Assigned seats cannot exceed directory users.",

          path: ["assigned_seats"],
        });

        return;
      }

      if (record.assignment_percent !== null) {

        const expectedPercentage =
          (
            record.assigned_seats /
            record.directory_users
          ) * 100;

        const difference = Math.abs(
          record.assignment_percent -
          expectedPercentage,
        );

        if (difference > 0.051) {
          context.addIssue({
            code: "custom",

            message:
              "Assignment percentage is inconsistent with license counts.",

            path: ["assignment_percent"],
          });
        }
      }
    },
  );

/* =========================================
   Protected Department License Records

   Minimum population, small-count and
   complementary suppression checks.

   The backend remains authoritative
   for the configured privacy threshold
   and organization-level suppression.
   ========================================= */

export const departmentLicenseUsageSchema =
  departmentLicenseRecordSchema.superRefine(
    (record, context) => {

      const population =
        record.directory_users;

      const assigned =
        record.assigned_seats;

      const unassigned =
        population - assigned;

      if (
        population <
        MINIMUM_DEPARTMENT_GROUP_SIZE
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Department population requires privacy suppression.",

          path: ["directory_users"],
        });
      }

      if (
        assigned > 0 &&
        assigned <
          MINIMUM_DEPARTMENT_GROUP_SIZE
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Small assignment counts require privacy suppression.",

          path: ["assigned_seats"],
        });
      }

      if (
        unassigned > 0 &&
        unassigned <
          MINIMUM_DEPARTMENT_GROUP_SIZE
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Complementary license counts require privacy suppression.",

          path: ["assigned_seats"],
        });
      }
    },
  );

/* =========================================
   Administrator Department License Records

   Exact positive and zero assignment
   counts are accepted.

   Small populations are accepted only
   through this separate response contract.

   Backend authorization and privacy
   controls remain authoritative.
   ========================================= */

export const departmentLicenseDetailUsageSchema =
  departmentLicenseRecordSchema;

/* =========================================
   Protected Department License Breakdown
   ========================================= */

export const departmentLicenseBreakdownSchema =
  z.object({
    departments: z.array(
      departmentLicenseUsageSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   Administrator Department License Breakdown

   Reject duplicate department/tool records,
   inconsistent populations and mixed
   inventory snapshot dates.
   ========================================= */

export const departmentLicenseDetailSchema =
  z.object({
    departments: z.array(
      departmentLicenseDetailUsageSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,

  }).superRefine((report, context) => {

    const recordKeys = new Set<string>();

    const departmentPopulations =
      new Map<number, number>();

    const departmentNames =
      new Map<number, string>();

    const snapshotDates =
      new Set<string>();

    for (
      let index = 0;
      index < report.departments.length;
      index += 1
    ) {

      const record =
        report.departments[index];

      if (!record) {
        continue;
      }

      const recordKey =
        `${record.department_id}:${record.tool_id}`;

      if (recordKeys.has(recordKey)) {
        context.addIssue({
          code: "custom",

          message:
            "Duplicate department license record.",

          path: [
            "departments",
            index,
          ],
        });
      }

      recordKeys.add(recordKey);

      snapshotDates.add(
        record.snapshot_date,
      );

      const existingPopulation =
        departmentPopulations.get(
          record.department_id,
        );

      if (
        existingPopulation !== undefined &&
        existingPopulation !==
          record.directory_users
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Inconsistent department population.",

          path: [
            "departments",
            index,
            "directory_users",
          ],
        });
      }

      departmentPopulations.set(
        record.department_id,
        record.directory_users,
      );

      const existingName =
        departmentNames.get(
          record.department_id,
        );

      if (
        existingName !== undefined &&
        existingName !== record.department
      ) {
        context.addIssue({
          code: "custom",

          message:
            "Inconsistent department name.",

          path: [
            "departments",
            index,
            "department",
          ],
        });
      }

      departmentNames.set(
        record.department_id,
        record.department,
      );
    }

    if (snapshotDates.size > 1) {
      context.addIssue({
        code: "custom",

        message:
          "Detailed inventory must contain a single snapshot date.",

        path: ["departments"],
      });
    }
  });

/* =========================================
   SECTION 06 - Usage Analytics
   ========================================= */

export const usageSummarySchema =
  z.object({
    start_date: nullableDateSchema,
    end_date: nullableDateSchema,

    period_code: z.string(),

    report_refresh_date: nullableDateSchema,

    tool_id: nullablePositiveIntegerSchema,

    department_id:
      nullablePositiveIntegerSchema,

    scope: z.string(),

    reported_users: nullableIntegerSchema,
    active_users: nullableIntegerSchema,

    request_count: nullableIntegerSchema,

    prompts_chat_work: nullableIntegerSchema,
    prompts_chat_web: nullableIntegerSchema,

    total_active_days: nullableIntegerSchema,

    input_tokens: nullableIntegerSchema,
    output_tokens: nullableIntegerSchema,

    cost: nullableDecimalSchema,

    app_active_users:
      applicationActiveUsersSchema,

    data_available: z.boolean(),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 07 - License Cost Analytics
   ========================================= */

export const licenseCostSummarySchema =
  z.object({
    tool_id: positiveIntegerSchema,

    tool_name: z.string(),
    product_category: z.string(),

    snapshot_date: nullableDateSchema,

    currency: currencySchema.nullable(),

    billing_period:
      billingPeriodSchema.nullable(),

    unit_price: nullableDecimalSchema,

    billable_seats: nullableIntegerSchema,
    enabled_seats: nullableIntegerSchema,
    consumed_seats: nullableIntegerSchema,

    available_seats: nullableIntegerSchema,

    overallocated_seats:
      nullableIntegerSchema,

    active_users: nullableIntegerSchema,

    activity_period: z.string().nullable(),

    utilization_percent:
      nullableDecimalSchema,

    billing_period_cost:
      nullableDecimalSchema,

    monthly_equivalent_cost:
      nullableDecimalSchema,

    annual_projected_cost:
      nullableDecimalSchema,

    assigned_license_cost:
      nullableDecimalSchema,

    unassigned_license_cost:
      nullableDecimalSchema,

    cost_per_active_user:
      nullableDecimalSchema,

    potential_monthly_savings:
      nullableDecimalSchema,

    potential_annual_savings:
      nullableDecimalSchema,

    realized_savings:
      nullableDecimalSchema,

    pricing_effective_from:
      nullableDateSchema,

    pricing_effective_to:
      nullableDateSchema,

    renewal_date: nullableDateSchema,

    pricing_available: z.boolean(),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 08 - Currency Cost Summary
   ========================================= */

export const currencyCostSummarySchema =
  z.object({
    currency: currencySchema,

    monthly_equivalent_cost:
      nullableDecimalSchema,

    annual_projected_cost:
      nullableDecimalSchema,

    potential_monthly_savings:
      nullableDecimalSchema,

    potential_annual_savings:
      nullableDecimalSchema,

    priced_tools: nonNegativeIntegerSchema,
  });

/* =========================================
   SECTION 09 - Cost Overview
   ========================================= */

export const costOverviewSchema =
  z.object({
    as_of_date: isoDateSchema,

    total_tools: nonNegativeIntegerSchema,
    priced_tools: nonNegativeIntegerSchema,
    unpriced_tools: nonNegativeIntegerSchema,

    data_available: z.boolean(),
    pricing_available: z.boolean(),
    pricing_complete: z.boolean(),

    currency_totals: z.array(
      currencyCostSummarySchema,
    ),

    licenses: z.array(
      licenseCostSummarySchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 10 - Department Cost Analytics
   ========================================= */

export const departmentCostRecordSchema =
  z.object({
    department_id: positiveIntegerSchema,

    department: z.string(),

    tool_id: positiveIntegerSchema,
    tool_name: z.string(),
    product_category: z.string(),

    snapshot_date: isoDateSchema,

    currency: currencySchema.nullable(),

    billing_period:
      billingPeriodSchema.nullable(),

    directory_users: nonNegativeIntegerSchema,

    assigned_seats: nonNegativeIntegerSchema,

    assignment_percent:
      nullableDecimalSchema.refine(
        (value) => {
          if (value === null) {
            return true;
          }

          const numericValue = Number(value);

          return (
            Number.isFinite(numericValue) &&
            numericValue >= 0 &&
            numericValue <= 100
          );
        },
        {
          message:
            "Assignment percentage must be between 0 and 100.",
        },
      ),

    allocated_monthly_cost:
      nullableDecimalSchema,

    allocated_annual_cost:
      nullableDecimalSchema,

    pricing_available: z.boolean(),
  });

export const departmentCostBreakdownSchema =
  z.object({
    as_of_date: isoDateSchema,

    departments: z.array(
      departmentCostRecordSchema,
    ),

    data_available: z.boolean(),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 11 - Recommendation Analytics
   ========================================= */

export const recommendationCategorySchema =
  z.enum([
    "license_optimization",
    "adoption",
    "data_quality",
  ]);

export const recommendationPrioritySchema =
  z.enum([
    "high",
    "medium",
    "low",
  ]);

const recommendationEvidenceValueSchema =
  z.union([
    z.number().finite(),
    z.string(),
    z.null(),
  ]);

export const recommendationSchema =
  z.object({
    code: z.string(),
    title: z.string(),

    category:
      recommendationCategorySchema,

    priority:
      recommendationPrioritySchema,

    rationale: z.string(),

    recommended_action: z.string(),

    tool_id: nullablePositiveIntegerSchema,

    tool_name: z.string().nullable(),

    affected_count: nullableIntegerSchema,

    evidence: z.record(
      z.string(),
      recommendationEvidenceValueSchema,
    ),
  });

export const recommendationReportSchema =
  z.object({
    start_date: nullableDateSchema,
    end_date: nullableDateSchema,

    period_code: z.literal("D90"),

    report_refresh_date: nullableDateSchema,

    license_snapshot_date:
      nullableDateSchema,

    data_available: z.boolean(),

    recommendations: z.array(
      recommendationSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  });

/* =========================================
   SECTION 12 - Endpoint Schema Registry

   Central mapping between supported
   analytics endpoints and their runtime
   response validators.
   ========================================= */


/* =========================================
   Historical License Inventory Validation

   Organization-level Teams Premium snapshots.
   Missing observations remain unavailable.
   ========================================= */

export const licenseHistoryObservationSchema =
  z.strictObject({

    snapshot_date: isoDateSchema,

    enabled_seats:
      nonNegativeIntegerSchema.max(
        Number.MAX_SAFE_INTEGER,
      ),

    assigned_seats:
      nonNegativeIntegerSchema.max(
        Number.MAX_SAFE_INTEGER,
      ),

    available_seats:
      nonNegativeIntegerSchema.max(
        Number.MAX_SAFE_INTEGER,
      ),

    overallocated_seats:
      nonNegativeIntegerSchema.max(
        Number.MAX_SAFE_INTEGER,
      ),

    allocation_percent:
      z.number().finite().nonnegative().nullable(),

    product_count:
      positiveIntegerSchema.max(2_147_483_647),

  }).superRefine((record, context) => {

    const reject = (
      message: string,
      path: string[],
    ) => {
      context.addIssue({
        code: "custom",
        message,
        path,
      });
    };

    if (
      record.available_seats >
      record.enabled_seats
    ) {
      reject(
        "Available seats exceed enabled seats.",
        ["available_seats"],
      );
    }

    if (
      record.overallocated_seats >
      record.assigned_seats
    ) {
      reject(
        "Overallocated seats exceed assigned seats.",
        ["overallocated_seats"],
      );
    }

    if (
      record.assigned_seats -
        record.overallocated_seats !==
      record.enabled_seats -
        record.available_seats
    ) {
      reject(
        "License inventory counts do not reconcile.",
        ["assigned_seats"],
      );
    }

    if (record.enabled_seats === 0) {

      if (record.allocation_percent !== null) {
        reject(
          "Zero capacity requires a null allocation rate.",
          ["allocation_percent"],
        );
      }

      return;
    }

    const expectedPercentage =
      record.assigned_seats /
      record.enabled_seats * 100;

    if (
      record.allocation_percent === null ||
      Math.abs(
        record.allocation_percent -
        expectedPercentage
      ) > 0.005001
    ) {
      reject(
        "Allocation percentage is inconsistent.",
        ["allocation_percent"],
      );
    }
  });


export const licenseHistoryReportSchema =
  z.strictObject({

    product_category:
      z.literal("teams_premium"),

    requested_days:
      z.number().int().min(1).max(90),

    period_start: nullableDateSchema,

    period_end: nullableDateSchema,

    latest_snapshot_date: nullableDateSchema,

    data_available: z.boolean(),

    observations:
      z.array(
        licenseHistoryObservationSchema,
      ).max(90),

    source_limitations:
      sourceLimitationsSchema,

  }).superRefine((report, context) => {

    const reject = (
      message: string,
      path: (string | number)[],
    ) => {
      context.addIssue({
        code: "custom",
        message,
        path,
      });
    };

    const {
      data_available,
      observations,
      period_start,
      period_end,
      latest_snapshot_date,
      requested_days,
    } = report;

    if (!data_available) {

      if (observations.length !== 0) {
        reject(
          "Unavailable history cannot contain observations.",
          ["observations"],
        );
      }

      if (
        period_start !== null ||
        period_end !== null ||
        latest_snapshot_date !== null
      ) {
        reject(
          "Unavailable history cannot contain snapshot dates.",
          ["latest_snapshot_date"],
        );
      }

      return;
    }

    if (observations.length === 0) {
      reject(
        "Available history requires observations.",
        ["observations"],
      );

      return;
    }

    if (
      period_start === null ||
      period_end === null ||
      latest_snapshot_date === null
    ) {
      reject(
        "Historical reporting dates are required.",
        ["period_start"],
      );

      return;
    }

    const dates = observations.map(
      (record) => record.snapshot_date,
    );

    for (
      let index = 1;
      index < dates.length;
      index += 1
    ) {
      const previous = dates[index - 1];
      const current = dates[index];

      if (
        previous !== undefined &&
        current !== undefined &&
        current <= previous
      ) {
        reject(
          "Historical dates must be unique and ascending.",
          ["observations", index, "snapshot_date"],
        );
      }
    }

    if (dates[0] !== period_start) {
      reject(
        "First observation must match the period start.",
        ["period_start"],
      );
    }

    const lastDate = dates[dates.length - 1];

    if (lastDate !== period_end) {
      reject(
        "Last observation must match the period end.",
        ["period_end"],
      );
    }

    if (latest_snapshot_date !== lastDate) {
      reject(
        "Latest snapshot date is inconsistent.",
        ["latest_snapshot_date"],
      );
    }

    const startTimestamp = Date.parse(
      `${period_start}T00:00:00Z`,
    );

    const endTimestamp = Date.parse(
      `${period_end}T00:00:00Z`,
    );

    const reportingDays =
      (endTimestamp - startTimestamp) /
      86_400_000 + 1;

    if (
      !Number.isFinite(reportingDays) ||
      reportingDays < 1 ||
      reportingDays > requested_days
    ) {
      reject(
        "Historical observations exceed the reporting window.",
        ["period_end"],
      );
    }

    if (observations.length > reportingDays) {
      reject(
        "Historical observations exceed available reporting days.",
        ["observations"],
      );
    }

    const productCounts = new Set(
      observations.map(
        (record) => record.product_count,
      ),
    );

    if (productCounts.size !== 1) {
      reject(
        "Historical product coverage is inconsistent.",
        ["observations"],
      );
    }
  });


export const analyticsResponseSchemas =
  Object.freeze({
    "/dashboard/overview":
      dashboardOverviewSchema,


    "/dashboard/trends":
      dashboardTrendsSchema,

    "/dashboard/data-sources":
      dataSourcesReportSchema,

    "/dashboard/seat-optimization/history":
      seatOptimizationHistorySchema,

    "/dashboard/license-history":
      licenseHistoryReportSchema,

    "/dashboard/departments":
      departmentBreakdownSchema,

    "/dashboard/department-adoption/detail":
      departmentAdoptionDetailSchema,

    "/dashboard/department-licenses":
      isPreviewEnabled()
        ? departmentLicenseDetailSchema
        : departmentLicenseBreakdownSchema,

    "/dashboard/department-licenses/detail":
      departmentLicenseDetailSchema,

    "/usage/summary":
      usageSummarySchema,

    "/cost/overview":
      costOverviewSchema,

    "/cost/departments":
      departmentCostBreakdownSchema,

    "/recommendations":
      recommendationReportSchema,
  });

/* =========================================
   Privacy and Validation Notes

   - No automatic null-to-zero conversion.
   - No automatic string-to-number coercion.
   - Financial values remain decimal strings.
   - Missing required response fields fail
     validation.
   - Unknown object fields are stripped.
   - License utilization may exceed 100%.
   - Department assignment cannot exceed
     100%.
   - Assigned seats cannot exceed directory
     population for an individual SKU.
   - Protected department inventory requires
     a minimum population of 10.
   - Protected department inventory retains
     small-count and complementary checks.
   - Detailed department inventory uses a
     separate administrator response schema.
   - Detailed inventory rejects duplicate
     department/tool records.
   - Detailed inventory requires consistent
     department populations and names.
   - Detailed inventory requires a single
     snapshot date.
   - Detailed inventory must not be exposed
     to unauthorized users.
   - Small department counts may carry
     indirect identification risks.
   - Historical reporting windows are
     validated independently.
   - Historical observations must not be
     summed into monthly unique users.
   - Unavailable historical snapshots must
     not contain observations.
   - Approved organization-level historical
     prompt totals may be available without
     active-user counts.
   - Engagement intensity requires an
     eligible active-user population.
   - Employee-level leaderboard schemas
     remain intentionally excluded.

   Structural validation does not replace
   backend authentication, authorization,
   privacy enforcement or business-level
   consistency checks.
   ========================================= */
