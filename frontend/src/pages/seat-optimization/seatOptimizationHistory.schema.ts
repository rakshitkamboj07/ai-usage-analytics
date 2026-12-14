
import { z } from "zod";

const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

const countSchema = z.number()
  .int()
  .min(0)
  .max(MAX_SAFE_INTEGER);

const daysSchema = z.number()
  .int()
  .min(1)
  .max(90);

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(value => {
    const timestamp = Date.parse(value);

    return (
      Number.isFinite(timestamp) &&
      new Date(timestamp)
        .toISOString()
        .slice(0, 10) === value
    );
  }, "Invalid snapshot date.");

function dayCount(start: string, end: string): number {
  return (
    (Date.parse(end) - Date.parse(start)) /
    86_400_000
  ) + 1;
}

function addIssue(
  ctx: z.RefinementCtx,
  message: string,
) {
  ctx.addIssue({
    code: "custom",
    message,
  });
}


// 01 - Inventory observation

export const seatHistoryObservationSchema = z.object({
  snapshot_date: dateSchema,

  enabled_seats: countSchema,

  assigned_seats: countSchema,

  available_seats: countSchema,

  overallocated_seats: countSchema,

  allocation_percent: z.number()
    .finite()
    .min(0)
    .nullable(),

  product_count: z.literal(1),

}).superRefine((row, ctx) => {

  const available = Math.max(
    row.enabled_seats - row.assigned_seats,
    0,
  );

  const overallocated = Math.max(
    row.assigned_seats - row.enabled_seats,
    0,
  );

  if (
    row.available_seats !== available ||
    row.overallocated_seats !== overallocated
  ) {
    addIssue(ctx, "Inventory counts do not reconcile.");
  }

  if (row.enabled_seats === 0) {

    if (row.allocation_percent !== null) {
      addIssue(ctx, "Invalid zero-capacity allocation.");
    }

  } else {

    const expected =
      row.assigned_seats / row.enabled_seats * 100;

    if (
      row.allocation_percent === null ||
      Math.abs(
        row.allocation_percent - expected,
      ) > Math.max(
        0.005001,
        Number.EPSILON * Math.abs(expected) * 4,
      )
    ) {
      addIssue(ctx, "Allocation percentage is inconsistent.");
    }
  }
});


// 02 - Product history

export const productLicenseHistorySchema = z.object({

  tool_id: countSchema.refine(value => value > 0),

  tool_name: z.string().trim().min(1).max(255),

  product_category: z.enum([
    "paid_copilot",
    "teams_premium",
  ]),

  requested_days: daysSchema,

  observed_days: countSchema.max(90),

  first_snapshot_date: dateSchema.nullable(),

  latest_snapshot_date: dateSchema.nullable(),

  data_available: z.boolean(),

  coverage_complete: z.boolean(),

  minimum_available_seats: countSchema.nullable(),

  maximum_available_seats: countSchema.nullable(),

  capacity_change: z.number()
    .int()
    .min(-MAX_SAFE_INTEGER)
    .max(MAX_SAFE_INTEGER)
    .nullable(),

  overallocation_days: countSchema.max(90),

  observations: z.array(
    seatHistoryObservationSchema,
  ).max(90),

}).superRefine((product, ctx) => {

  const rows = product.observations;

  if (
    product.observed_days !== rows.length ||
    rows.length > product.requested_days
  ) {
    addIssue(ctx, "Invalid historical observation count.");
  }

  if (product.data_available !== (rows.length > 0)) {
    addIssue(ctx, "Historical availability is inconsistent.");
  }

  if (
    product.coverage_complete !==
    (rows.length === product.requested_days)
  ) {
    addIssue(ctx, "Historical coverage is inconsistent.");
  }

  if (rows.length === 0) {

    if (
      product.first_snapshot_date !== null ||
      product.latest_snapshot_date !== null ||
      product.minimum_available_seats !== null ||
      product.maximum_available_seats !== null ||
      product.capacity_change !== null ||
      product.overallocation_days !== 0
    ) {
      addIssue(ctx, "Unavailable history contains metrics.");
    }

    return;
  }

  const first = rows[0]!;
  const last = rows[rows.length - 1]!;

  for (let index = 1; index < rows.length; index++) {

    if (
      rows[index]!.snapshot_date <=
      rows[index - 1]!.snapshot_date
    ) {
      addIssue(ctx, "Duplicate or unordered snapshot dates.");
      break;
    }
  }

  if (
    product.first_snapshot_date !== first.snapshot_date ||
    product.latest_snapshot_date !== last.snapshot_date
  ) {
    addIssue(ctx, "Historical reporting dates are inconsistent.");
  }

  if (
    dayCount(first.snapshot_date, last.snapshot_date) >
    product.requested_days
  ) {
    addIssue(ctx, "Snapshots exceed the reporting window.");
  }

  const availableCounts = rows.map(
    row => row.available_seats,
  );

  if (
    product.minimum_available_seats !==
    Math.min(...availableCounts)
  ) {
    addIssue(ctx, "Minimum spare capacity is inconsistent.");
  }

  if (
    product.maximum_available_seats !==
    Math.max(...availableCounts)
  ) {
    addIssue(ctx, "Maximum spare capacity is inconsistent.");
  }

  const expectedChange =
    rows.length >= 2
      ? last.available_seats - first.available_seats
      : null;

  if (product.capacity_change !== expectedChange) {
    addIssue(ctx, "Capacity movement is inconsistent.");
  }

  const exceptionDays = rows.filter(
    row => row.overallocated_seats > 0,
  ).length;

  if (product.overallocation_days !== exceptionDays) {
    addIssue(ctx, "Overallocation history is inconsistent.");
  }
});


// 03 - Complete historical API response

export const seatOptimizationHistorySchema = z.object({

  requested_days: daysSchema,

  window_start: dateSchema,

  window_end: dateSchema,

  data_available: z.boolean(),

  products: z.array(productLicenseHistorySchema),

  source_limitations: z.array(z.string()),

}).superRefine((report, ctx) => {

  if (
    dayCount(
      report.window_start,
      report.window_end,
    ) !== report.requested_days
  ) {
    addIssue(ctx, "Invalid historical reporting window.");
  }

  const toolIds = new Set<number>();

  for (const product of report.products) {

    if (toolIds.has(product.tool_id)) {
      addIssue(ctx, "Duplicate license product.");
    }

    toolIds.add(product.tool_id);

    if (
      product.requested_days !== report.requested_days
    ) {
      addIssue(ctx, "Product reporting period is inconsistent.");
    }

    for (const row of product.observations) {

      if (
        row.snapshot_date < report.window_start ||
        row.snapshot_date > report.window_end
      ) {
        addIssue(ctx, "Snapshot outside reporting window.");
      }
    }
  }

  const available = report.products.some(
    product => product.data_available,
  );

  if (report.data_available !== available) {
    addIssue(ctx, "Report availability is inconsistent.");
  }
});
