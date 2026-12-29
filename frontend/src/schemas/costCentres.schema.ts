import { z } from "zod";

import type {
  CostCentresOverview,
  DepartmentEmployees,
  DepartmentSummary,
  EmployeeUsage,
  ProductAssignment,
  ReportingPeriod,
} from "../pages/cost-centres/costCentres.types";



/* =========================================
   AI Usage Pulse
   Cost Centres API Response Validation

   Runtime validation for department
   inventory and employee activity.
   ========================================= */

/* =========================================
   01. Common Validation Schemas
   ========================================= */

const positiveIdSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);

const countSchema = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const nullableCountSchema =
  countSchema.nullable();

const nullableBooleanSchema =
  z.boolean().nullable();

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(255);

const costCentreCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .nullable();

const dateSchema = z.iso.date();

const nullableDateSchema =
  dateSchema.nullable();

const sourceLimitationsSchema = z.array(
  z.string().trim(),
);

/* =========================================
   02. Reporting Period Validation
   ========================================= */

export const costCentrePeriodSchema = z.enum([
  "D7",
  "D28",
  "D90",
]);

const reportingDays: Record<
  ReportingPeriod,
  number
> = {
  D7: 7,
  D28: 28,
  D90: 90,
};

/* =========================================
   03. Product Assignment Schema
   ========================================= */

export const productAssignmentSchema =
  z.strictObject({
    tool_id: positiveIdSchema,

    tool_name: nameSchema,

    product_category: nameSchema,

    assigned_seats: nullableCountSchema,
  }) satisfies z.ZodType<ProductAssignment>;

/* =========================================
   04. Department Summary Schema
   ========================================= */

export const departmentSummarySchema =
  z.strictObject({
    department_id: positiveIdSchema,

    department: nameSchema,

    cost_center: costCentreCodeSchema,

    directory_users: nullableCountSchema,

    products: z.array(
      productAssignmentSchema,
    ),

    active_copilot_users:
      nullableCountSchema,
  })
  .superRefine((department, context) => {
    const productIds = new Set<number>();

    department.products.forEach(
      (product, index) => {
        if (productIds.has(product.tool_id)) {
          context.addIssue({
            code: "custom",

            message:
              "Duplicate product assignment.",

            path: [
              "products",
              index,
              "tool_id",
            ],
          });
        }

        productIds.add(product.tool_id);

        if (
          department.directory_users !== null &&
          product.assigned_seats !== null &&
          product.assigned_seats >
            department.directory_users
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Product assignments exceed directory users.",

            path: [
              "products",
              index,
              "assigned_seats",
            ],
          });
        }
      },
    );
  }) satisfies z.ZodType<DepartmentSummary>;

/* =========================================
   05. Cost Centres Overview Schema

   GET /api/v1/cost-centres/overview
   ========================================= */

export const costCentresOverviewSchema =
  z.strictObject({
    snapshot_date: nullableDateSchema,

    period_code: costCentrePeriodSchema,

    report_refresh_date:
      nullableDateSchema,

    departments: z.array(
      departmentSummarySchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  })
  .superRefine((overview, context) => {
    const departmentIds =
      new Set<number>();

    overview.departments.forEach(
      (department, index) => {
        if (
          departmentIds.has(
            department.department_id,
          )
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Duplicate department identifier.",

            path: [
              "departments",
              index,
              "department_id",
            ],
          });
        }

        departmentIds.add(
          department.department_id,
        );

        if (
          overview.snapshot_date === null &&
          department.products.length > 0
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Product assignments require a snapshot date.",

            path: [
              "departments",
              index,
              "products",
            ],
          });
        }

        if (
          overview.report_refresh_date === null &&
          department.active_copilot_users !== null
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Activity counts require a report refresh date.",

            path: [
              "departments",
              index,
              "active_copilot_users",
            ],
          });
        }
      },
    );
  }) satisfies z.ZodType<CostCentresOverview>;

/* =========================================
   06. Employee Usage Schema

   Missing activity and license information
   remains null.
   ========================================= */

export const costCentreEmployeeUsageSchema =
  z.strictObject({

    employee_id: z
      .string()
      .min(1)
      .max(128)
      .regex(/^\S+$/)
      .nullable()
      .optional(),

    display_name: nameSchema.nullable(),

    copilot_paid: nullableBooleanSchema,

    teams_premium: nullableBooleanSchema,

    active_days: nullableCountSchema,

    prompts_all_apps: nullableCountSchema,

    last_activity_date:
      nullableDateSchema,
  }) satisfies z.ZodType<EmployeeUsage>;

/* =========================================
   07. Department Employee Directory Schema

   GET /api/v1/cost-centres/departments/
       {department_id}/employees
   ========================================= */

export const departmentEmployeesSchema =
  z.strictObject({
    department_id: positiveIdSchema,

    period_code: costCentrePeriodSchema,

    report_refresh_date:
      nullableDateSchema,

    employees: z.array(
      costCentreEmployeeUsageSchema,
    ),

    source_limitations:
      sourceLimitationsSchema,
  })
  .superRefine((report, context) => {
    const maximumDays =
      reportingDays[report.period_code];

    report.employees.forEach(
      (employee, index) => {
        if (
          employee.active_days !== null &&
          employee.active_days > maximumDays
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Active days exceed the selected reporting period.",

            path: [
              "employees",
              index,
              "active_days",
            ],
          });
        }

        const containsActivity =
          employee.active_days !== null ||
          employee.prompts_all_apps !== null ||
          employee.last_activity_date !== null;

        if (
          report.report_refresh_date === null &&
          containsActivity
        ) {
          context.addIssue({
            code: "custom",

            message:
              "Employee activity requires a report refresh date.",

            path: [
              "employees",
              index,
            ],
          });
        }
      },
    );
  }) satisfies z.ZodType<DepartmentEmployees>;

/* =========================================
   08. Overview Request Parameters
   ========================================= */

export const costCentresOverviewQuerySchema =
  z.strictObject({
    period: costCentrePeriodSchema,
  });

/* =========================================
   09. Employee Request Parameters
   ========================================= */

export const departmentEmployeesQuerySchema =
  z.strictObject({
    department_id: positiveIdSchema,

    period: costCentrePeriodSchema,
  });

/* =========================================
   10. Response Schema Registry
   ========================================= */

export const costCentreResponseSchemas =
  Object.freeze({
    overview: costCentresOverviewSchema,

    employees: departmentEmployeesSchema,
  });

/* =========================================
   11. Validated Request Types
   ========================================= */

export type CostCentresOverviewQuery =
  z.infer<
    typeof costCentresOverviewQuerySchema
  >;

export type DepartmentEmployeesQuery =
  z.infer<
    typeof departmentEmployeesQuerySchema
  >;

/* =========================================
   12. Global Employee Search Request
   ========================================= */

export const employeeSearchRequestSchema =
  z.object({
    query: z
      .string()
      .trim()
      .min(2)
      .max(100),
  }).strict();


/* =========================================
   13. Global Employee Search Result
   ========================================= */

export const employeeSearchResultSchema =
  z.object({

    employee_id: z
      .string()
      .min(1)
      .max(128)
      .regex(/^\S+$/),

    display_name: z
      .string()
      .trim()
      .min(1)
      .max(255),

    department_id: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER),

    department_name: z
      .string()
      .trim()
      .min(1)
      .max(255),

  }).strict();


/* =========================================
   14. Global Employee Search Response
   ========================================= */

export const employeeSearchResponseSchema =
  z.object({

    results: z
      .array(employeeSearchResultSchema)
      .max(20),

    total_results: z
      .number()
      .int()
      .min(0)
      .max(20),

  })
  .strict()
  .superRefine((response, context) => {

    // Validate response count.

    if (
      response.total_results !==
      response.results.length
    ) {

      context.addIssue({
        code: "custom",
        path: ["total_results"],
        message:
          "Employee search result count mismatch.",
      });

    }

    // Prevent duplicate employee identities.

    const employeeIds = new Set<string>();

    response.results.forEach(
      (employee, index) => {

        const employeeId =
          employee.employee_id.toLowerCase();

        if (employeeIds.has(employeeId)) {

          context.addIssue({
            code: "custom",
            path: [
              "results",
              index,
              "employee_id",
            ],
            message:
              "Duplicate employee search result.",
          });

          return;

        }

        employeeIds.add(employeeId);

      },
    );

  });


/* =========================================
   15. Employee Search Type Definitions
   ========================================= */

export type EmployeeSearchRequest =
  z.infer<
    typeof employeeSearchRequestSchema
  >;

export type EmployeeSearchResult =
  z.infer<
    typeof employeeSearchResultSchema
  >;

export type EmployeeSearchResponse =
  z.infer<
    typeof employeeSearchResponseSchema
  >;