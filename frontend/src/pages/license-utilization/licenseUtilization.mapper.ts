/* =========================================================
   AI Usage Pulse
   License Utilization - Data Mapper
   ========================================================= */

import type {
  DashboardOverview,
  DepartmentLicenseBreakdown,
  LicenseHistoryReport,
} from "../../types/analytics";

import type {
  LicenseOverviewMetrics,
  ProductLicense,
  LicenseCapacityData,
  LicenseHealthItem,
  LicenseHistoryData,
  LicenseComparisonItem,
  LicenseAllocationItem,
  DepartmentLicenseMatrixData,
  DepartmentLicenseMatrixRow,
  LicenseInventoryTableRow,
  LicenseAction,
  LicenseUtilizationViewModel,
} from "./licenseUtilization.types";

import {
  LICENSE_COLORS,
  validateCount,
  calculateUtilization,
  sumCounts,
  getLicenseHealthStatus,
  getLicensePriority,
  formatProductName,
  getProductShortName,
  getProductColor,
  formatCount,
  formatPercentage,
  getLatestInventoryRecords,
  isValidSnapshotDate,
} from "./licenseUtilization.utils";


/* =========================================================
   SECTION 01 - Mapper Input
   ========================================================= */

export interface LicenseUtilizationMapperInput {
  readonly overview?: DashboardOverview | null;

  readonly history?: LicenseHistoryReport | null;

  readonly departmentLicenses?:
    DepartmentLicenseBreakdown | null;
}


/* =========================================================
   SECTION 02 - Product License Intelligence
   ========================================================= */

export function mapProductLicenses(
  overview: DashboardOverview | null | undefined,
): ProductLicense[] {

  if (!overview) {
    return [];
  }

  const records = overview.license_utilization;

  if (!records || records.length === 0) {
    return [];
  }

  const latestRecords =
    getLatestInventoryRecords(records);

  // Do not silently omit products from a mixed-date
  // inventory and present the result as a complete total.

  const expectedProducts = new Set(
    records.map((record) => record.tool_id),
  );

  if (latestRecords.length !== expectedProducts.size) {
    return [];
  }

  return latestRecords.map((record) => {

    const productName = formatProductName(
      record.tool_name,
    );

    return {
      productId: record.tool_id,

      productName,

      shortName: getProductShortName(productName),

      productCategory: record.product_category,

      enabledSeats: record.purchased_seats,

      assignedSeats: record.consumed_seats,

      availableSeats: record.available_seats,

      overallocatedSeats: record.overallocated_seats,

      utilizationPercent:
        record.utilization_percent,

      healthStatus: getLicenseHealthStatus(
        record.purchased_seats,
        record.consumed_seats,
      ),

      snapshotDate: record.snapshot_date,

      color: getProductColor(
        productName,
        record.product_category,
      ),
    };
  });
}


/* =========================================================
   SECTION 03 - License Overview KPI Metrics
   ========================================================= */

export function mapLicenseOverview(
  products: readonly ProductLicense[],
): LicenseOverviewMetrics {

  const enabled = sumCounts(
    products.map((product) => product.enabledSeats),
  );

  const assigned = sumCounts(
    products.map((product) => product.assignedSeats),
  );

  const available = sumCounts(
    products.map((product) => product.availableSeats),
  );

  const overallocated = sumCounts(
    products.map(
      (product) => product.overallocatedSeats,
    ),
  );

  const snapshotDates = new Set(
    products.map((product) => product.snapshotDate),
  );

  const valid =
    products.length > 0 &&
    snapshotDates.size === 1 &&
    enabled !== null &&
    assigned !== null &&
    available !== null &&
    overallocated !== null &&
    assigned - overallocated === enabled - available;

  if (!valid) {
    return {
      totalEnabledSeats: null,
      totalAssignedSeats: null,
      totalAvailableSeats: null,
      totalOverallocatedSeats: null,
      utilizationPercent: null,
      totalLicensedProducts: null,
      snapshotDate: null,
      dataAvailable: false,
    };
  }

  return {
    totalEnabledSeats: enabled,

    totalAssignedSeats: assigned,

    totalAvailableSeats: available,

    totalOverallocatedSeats: overallocated,

    utilizationPercent: calculateUtilization(
      enabled,
      assigned,
    ),

    totalLicensedProducts: products.length,

    snapshotDate:
      products[0]?.snapshotDate ?? null,

    dataAvailable: true,
  };
}


/* =========================================================
   SECTION 04 - License Capacity Map
   ========================================================= */

export function mapLicenseCapacity(
  products: readonly ProductLicense[],
): LicenseCapacityData[] {

  return products.map((product) => ({
    productId: product.productId,

    productName: product.productName,

    totalCapacity: product.enabledSeats,

    assignedSeats: product.assignedSeats,

    availableSeats: product.availableSeats,

    overallocatedSeats: product.overallocatedSeats,

    utilizationPercent:
      product.utilizationPercent,

    snapshotDate: product.snapshotDate,
  }));
}


/* =========================================================
   SECTION 05 - License Health Monitor
   ========================================================= */

export function mapLicenseHealth(
  products: readonly ProductLicense[],
): LicenseHealthItem[] {

  return products.map((product) => {

    let description: string;

    switch (product.healthStatus) {

      case "overallocated":
        description =
          `${formatCount(product.assignedSeats)} seats assigned ` +
          `against ${formatCount(product.enabledSeats)} enabled seats. ` +
          `${formatCount(product.overallocatedSeats)} seats exceed capacity.`;
        break;

      case "fully_allocated":
        description =
          "All enabled license seats are assigned. " +
          "No additional capacity is currently available.";
        break;

      case "near_capacity":
        description =
          `Allocation has reached ` +
          `${formatPercentage(product.utilizationPercent)}. ` +
          `${formatCount(product.availableSeats)} seats remain available.`;
        break;

      case "healthy":
        description =
          `${formatCount(product.availableSeats)} seats remain available ` +
          "within the current enabled capacity.";
        break;

      case "available":
        description =
          `${formatCount(product.availableSeats)} seats are available ` +
          "for potential future allocation.";
        break;

      default:
        description =
          "A meaningful allocation health status " +
          "cannot be determined from the available inventory.";
    }

    return {
      id: `license-health-${product.productId}`,

      title: product.productName,

      description,

      status: product.healthStatus,

      priority: getLicensePriority(
        product.healthStatus,
      ),

      productId: product.productId,

      productName: product.productName,
    };
  });
}


/* =========================================================
   SECTION 06 - Historical License Trend

   Existing API supports Teams Premium only.
   Missing dates are never fabricated.
   ========================================================= */

export function mapLicenseHistory(
  history: LicenseHistoryReport | null | undefined,
): LicenseHistoryData {

  const scopeNote =
    "Historical inventory covers Teams Premium only.";

  if (
    !history ||
    !history.data_available ||
    history.product_category !== "teams_premium" ||
    history.observations.length === 0
  ) {
    return {
      periodStart: null,

      periodEnd: null,

      dataAvailable: false,

      observations: [],

      sourceLimitations: [
        scopeNote,
        ...(history?.source_limitations ?? []),
      ],
    };
  }

  return {
    periodStart: history.period_start,

    periodEnd: history.period_end,

    dataAvailable: true,

    observations: history.observations.map(
      (record) => ({
        snapshotDate: record.snapshot_date,

        enabledSeats: record.enabled_seats,

        assignedSeats: record.assigned_seats,

        availableSeats: record.available_seats,

        overallocatedSeats:
          record.overallocated_seats,

        utilizationPercent:
          record.allocation_percent,
      }),
    ),

    sourceLimitations: [
      scopeNote,
      ...history.source_limitations,
    ],
  };
}


/* =========================================================
   SECTION 07 - Product License Comparison
   ========================================================= */

export function mapLicenseComparison(
  products: readonly ProductLicense[],
): LicenseComparisonItem[] {

  return products.map((product) => ({
    productId: product.productId,

    productName: product.productName,

    shortName: product.shortName,

    enabledSeats: product.enabledSeats,

    assignedSeats: product.assignedSeats,

    availableSeats: product.availableSeats,

    overallocatedSeats: product.overallocatedSeats,

    utilizationPercent:
      product.utilizationPercent,

    color: product.color,
  }));
}


/* =========================================================
   SECTION 08 - License Allocation Overview

   Assigned capacity excludes overallocated seats.

   Overallocated seats are represented separately.
   ========================================================= */

export function mapLicenseAllocation(
  overview: LicenseOverviewMetrics,
): LicenseAllocationItem[] {

  const assigned = overview.totalAssignedSeats;
  const available = overview.totalAvailableSeats;
  const overallocated = overview.totalOverallocatedSeats;

  if (
    !overview.dataAvailable ||
    assigned === null ||
    available === null ||
    overallocated === null ||
    overallocated > assigned
  ) {
    return [];
  }

  return [
    {
      id: "assigned",

      name: "Assigned Within Capacity",

      value: assigned - overallocated,

      color: LICENSE_COLORS.assigned,
    },

    {
      id: "available",

      name: "Available Seats",

      value: available,

      color: LICENSE_COLORS.available,
    },

    {
      id: "overallocated",

      name: "Overallocated Seats",

      value: overallocated,

      color: LICENSE_COLORS.overallocated,
    },
  ];
}


/* =========================================================
   SECTION 09 - Department License Matrix

   Only backend-released records are used.

   Missing department/product combinations remain null.
   No suppressed counts are reconstructed.
   ========================================================= */

export function mapDepartmentLicenseMatrix(
  report: DepartmentLicenseBreakdown | null | undefined,

  products: readonly ProductLicense[],
): DepartmentLicenseMatrixData {

  const columns = products.map((product) => ({
    productId: product.productId,

    productName: product.productName,

    shortName: product.shortName,

    color: product.color,
  }));

  const limitations = [
    ...(report?.source_limitations ?? []),

    "Missing department license values may be unavailable or privacy-suppressed.",

    "License assignments are not unique employee counts.",
  ];

  const unavailable = (
    reason?: string,
  ): DepartmentLicenseMatrixData => ({
    columns,

    rows: [],

    dataAvailable: false,

    snapshotDate: null,

    sourceLimitations: reason
      ? [...limitations, reason]
      : limitations,
  });

  if (
    !report ||
    report.departments.length === 0 ||
    columns.length === 0
  ) {
    return unavailable();
  }

  const productIds = new Set(
    products.map((product) => product.productId),
  );

  const records = report.departments.filter(
    (record) => productIds.has(record.tool_id),
  );

  if (records.length === 0) {
    return unavailable();
  }

  const snapshotDates = new Set(
    records.map((record) => record.snapshot_date),
  );

  if (snapshotDates.size !== 1) {
    return unavailable(
      "Department records contain mixed snapshot dates.",
    );
  }

  const snapshotDate =
    records[0]?.snapshot_date ?? null;

  if (!isValidSnapshotDate(snapshotDate)) {
    return unavailable(
      "Department snapshot date is invalid.",
    );
  }

  if (
    products.some(
      (product) => product.snapshotDate !== snapshotDate,
    )
  ) {
    return unavailable(
      "Department and organization inventory dates do not match.",
    );
  }

  interface MutableDepartmentRow {
    departmentId: number;

    departmentName: string;

    directoryUsers: number;

    productAssignments:
      Record<number, number | null>;
  }

  const departments =
    new Map<number, MutableDepartmentRow>();

  const seenRecords = new Set<string>();

  for (const record of records) {

    const departmentId =
      validateCount(record.department_id);

    const directoryUsers =
      validateCount(record.directory_users);

    const assignedSeats =
      validateCount(record.assigned_seats);

    if (
      departmentId === null ||
      departmentId === 0 ||
      directoryUsers === null ||
      assignedSeats === null ||
      assignedSeats > directoryUsers ||
      !record.department.trim()
    ) {
      return unavailable(
        "Invalid department inventory record.",
      );
    }

    const recordKey =
      `${departmentId}:${record.tool_id}`;

    if (seenRecords.has(recordKey)) {
      return unavailable(
        "Duplicate department license record.",
      );
    }

    seenRecords.add(recordKey);

    let department = departments.get(departmentId);

    if (!department) {

      const assignments:
        Record<number, number | null> = {};

      for (const column of columns) {
        assignments[column.productId] = null;
      }

      department = {
        departmentId,

        departmentName: record.department,

        directoryUsers,

        productAssignments: assignments,
      };

      departments.set(
        departmentId,
        department,
      );
    }

    if (
      department.directoryUsers !== directoryUsers ||
      department.departmentName !== record.department
    ) {
      return unavailable(
        "Inconsistent department inventory population.",
      );
    }

    department.productAssignments[record.tool_id] =
      assignedSeats;
  }

  const rows: DepartmentLicenseMatrixRow[] =
    Array.from(departments.values()).map(
      (department) => ({

        departmentId: department.departmentId,

        departmentName: department.departmentName,

        directoryUsers: department.directoryUsers,

        productAssignments:
          department.productAssignments,

        totalAssignedSeats: sumCounts(
          columns.map(
            (column) =>
              department.productAssignments[
                column.productId
              ] ?? null,
          ),
        ),

        snapshotDate,
      }),
    );

  rows.sort(
    (first, second) =>
      first.departmentName.localeCompare(
        second.departmentName,
      ),
  );

  return {
    columns,

    rows,

    dataAvailable: rows.length > 0,

    snapshotDate,

    sourceLimitations: limitations,
  };
}


/* =========================================================
   SECTION 10 - Detailed License Inventory
   ========================================================= */

export function mapLicenseInventory(
  products: readonly ProductLicense[],
): LicenseInventoryTableRow[] {

  return products.map((product) => ({
    productId: product.productId,

    productName: product.productName,

    productCategory: product.productCategory,

    enabledSeats: product.enabledSeats,

    assignedSeats: product.assignedSeats,

    availableSeats: product.availableSeats,

    overallocatedSeats: product.overallocatedSeats,

    utilizationPercent:
      product.utilizationPercent,

    healthStatus: product.healthStatus,

    snapshotDate: product.snapshotDate,
  }));
}


/* =========================================================
   SECTION 11 - License Intelligence & Action Center

   Deterministic inventory-based recommendations.

   No employee-level inactivity assumptions.
   No fabricated financial savings.
   ========================================================= */

export function mapLicenseActions(
  products: readonly ProductLicense[],
): LicenseAction[] {

  const actions: LicenseAction[] = [];

  if (products.length === 0) {

    return [
      {
        id: "inventory-unavailable",

        category: "data_availability",

        title: "License Inventory Unavailable",

        description:
          "No validated current license inventory is available.",

        recommendation:
          "Verify the authorized inventory API response and snapshot availability.",

        priority: "info",

        productId: null,

        productName: null,

        affectedSeats: null,
      },
    ];
  }

  for (const product of products) {

    if (product.overallocatedSeats > 0) {

      actions.push({
        id: `overallocation-${product.productId}`,

        category: "overallocation",

        title: "Review License Overallocation",

        description:
          `${product.productName} has ` +
          `${formatCount(product.overallocatedSeats)} ` +
          "assignments above enabled capacity.",

        recommendation:
          "Verify subscription capacity and existing assignments with the license administrator.",

        priority: "high",

        productId: product.productId,

        productName: product.productName,

        affectedSeats: product.overallocatedSeats,
      });

      continue;
    }

    if (
      product.healthStatus === "fully_allocated" ||
      product.healthStatus === "near_capacity"
    ) {

      actions.push({
        id: `capacity-${product.productId}`,

        category: "capacity_planning",

        title: "Review Future Capacity Requirements",

        description:
          `${product.productName} is allocated at ` +
          `${formatPercentage(product.utilizationPercent)}.`,

        recommendation:
          "Review upcoming license demand before making additional assignments.",

        priority: "medium",

        productId: product.productId,

        productName: product.productName,

        affectedSeats: product.availableSeats,
      });

      continue;
    }

    if (product.availableSeats > 0) {

      actions.push({
        id: `allocation-${product.productId}`,

        category: "allocation_opportunity",

        title: "Available License Capacity",

        description:
          `${formatCount(product.availableSeats)} ` +
          `${product.productName} seats are currently available.`,

        recommendation:
          "Review approved business requirements before allocating available seats.",

        priority: "low",

        productId: product.productId,

        productName: product.productName,

        affectedSeats: product.availableSeats,
      });

      continue;
    }

    if (product.healthStatus === "unavailable") {

      actions.push({
        id: `review-${product.productId}`,

        category: "inventory_review",

        title: "Review Subscription Inventory",

        description:
          `${product.productName} has no enabled capacity ` +
          "from which to calculate an allocation percentage.",

        recommendation:
          "Confirm the current subscription inventory with the license administrator.",

        priority: "info",

        productId: product.productId,

        productName: product.productName,

        affectedSeats: null,
      });
    }
  }

  const priorityOrder = {
    high: 0,
    medium: 1,
    low: 2,
    info: 3,
  } as const;

  return actions.sort(
    (first, second) =>
      priorityOrder[first.priority] -
      priorityOrder[second.priority],
  );
}


/* =========================================================
   SECTION 12 - Complete License Utilization View Model
   ========================================================= */

export function mapLicenseUtilization(
  input: LicenseUtilizationMapperInput,
): LicenseUtilizationViewModel {

  const products = mapProductLicenses(
    input.overview,
  );

  const overview = mapLicenseOverview(
    products,
  );

  const history = mapLicenseHistory(
    input.history,
  );

  const departmentMatrix =
    mapDepartmentLicenseMatrix(
      input.departmentLicenses,
      products,
    );

  const sourceLimitations = Array.from(
    new Set([
      ...(input.overview?.source_limitations ?? []),

      ...history.sourceLimitations,

      ...departmentMatrix.sourceLimitations,

      "License utilization represents seat allocation, not actual employee activity.",

      "Available and overallocated seats are calculated independently for each product.",

      "Recommendations are based on inventory and do not establish employee inactivity.",

      ...(
        !overview.dataAvailable
          ? [
              "A consistent current license inventory snapshot is unavailable.",
            ]
          : []
      ),
    ]),
  );

  return {
    overview,

    products,

    capacityMap:
      mapLicenseCapacity(products),

    healthItems:
      mapLicenseHealth(products),

    history,

    comparison:
      mapLicenseComparison(products),

    allocation:
      mapLicenseAllocation(overview),

    departmentMatrix,

    inventory:
      mapLicenseInventory(products),

    actions:
      mapLicenseActions(products),

    sourceLimitations,

    dataAvailable:
      overview.dataAvailable,
  };
}