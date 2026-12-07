
import type {
  DashboardAnalyticsViewModel,
} from "./dashboard.mapper";

/* =========================================
   SECTION 01 - Constants
   ========================================= */

const TEAMS_PREMIUM_CATEGORY = "teams_premium";

/* =========================================
   SECTION 02 - Product Inventory Contracts
   ========================================= */

export interface TeamsPremiumProductItem {
  readonly productId: number;
  readonly productName: string;
  readonly shortName: string;

  readonly enabledSeats: number;
  readonly consumedSeats: number;
  readonly availableSeats: number;
  readonly overallocatedSeats: number;

  readonly allocationPercent: number | null;
}

export interface TeamsPremiumProductData {
  readonly items: readonly TeamsPremiumProductItem[];

  readonly snapshotDate: string | null;

  readonly totalEnabledSeats: number | null;
  readonly totalConsumedSeats: number | null;
  readonly totalAvailableSeats: number | null;
  readonly totalOverallocatedSeats: number | null;

  readonly allocationPercent: number | null;

  readonly unavailableReason: string | null;
}

/* =========================================
   SECTION 03 - Validation Helpers
   ========================================= */

function isValidCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isValidId(value: unknown): value is number {
  return (
    isValidCount(value) &&
    value > 0
  );
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function safeAdd(
  left: number,
  right: number,
): number | null {

  const result = left + right;

  return isValidCount(result)
    ? result
    : null;
}

function calculateAllocation(
  assigned: number,
  enabled: number,
): number | null {

  if (
    !isValidCount(assigned) ||
    !isValidCount(enabled) ||
    enabled === 0
  ) {
    return null;
  }

  const percentage =
    (assigned / enabled) * 100;

  return Number.isFinite(percentage)
    ? percentage
    : null;
}

/* =========================================
   SECTION 04 - Product Display Names
   ========================================= */

function formatProductName(
  name: string,
): string {

  const normalized = name
    .trim()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");

  const key = normalized.toLowerCase();

  if (key === "microsoft teams premium") {
    return "Microsoft Teams Premium";
  }

  if (key === "teams premium (for departments)") {
    return "Teams Premium (for Departments)";
  }

  return normalized;
}

function formatShortName(
  name: string,
): string {

  if (name === "Microsoft Teams Premium") {
    return "Teams Premium";
  }

  if (name === "Teams Premium (for Departments)") {
    return "For Departments";
  }

  return name;
}

/* =========================================
   SECTION 05 - Unavailable Report
   ========================================= */

function unavailable(
  reason: string,
): TeamsPremiumProductData {

  return {
    items: [],

    snapshotDate: null,

    totalEnabledSeats: null,
    totalConsumedSeats: null,
    totalAvailableSeats: null,
    totalOverallocatedSeats: null,

    allocationPercent: null,

    unavailableReason: reason,
  };
}

/* =========================================
   SECTION 06 - Teams Premium Product Mapper
   ========================================= */

export function mapTeamsPremiumProducts(
  dashboard: DashboardAnalyticsViewModel | null,
): TeamsPremiumProductData {

  /* Validate Dashboard Availability */

  if (dashboard === null) {
    return unavailable(
      "Dashboard analytics are unavailable.",
    );
  }

  const inventory =
    dashboard.teamsPremiumInventory;

  if (inventory === null) {
    return unavailable(
      "Teams Premium license inventory is unavailable.",
    );
  }

  const snapshotDate =
    inventory.snapshotDate;

  if (!isValidDate(snapshotDate)) {
    return unavailable(
      "The license inventory snapshot date is invalid.",
    );
  }

  /* Select Teams Premium Products Only */

  const licenses =
    dashboard.licenseInventory.filter(
      (license) =>
        license.product_category ===
        TEAMS_PREMIUM_CATEGORY,
    );

  if (licenses.length === 0) {
    return unavailable(
      "No Teams Premium license products were reported.",
    );
  }

  /* =======================================
     Initialize Validated Inventory
     ======================================= */

  const items: TeamsPremiumProductItem[] = [];

  const seenToolIds = new Set<number>();

  const seenProductNames = new Set<string>();

  let totalEnabledSeats = 0;

  let totalConsumedSeats = 0;

  let totalAvailableSeats = 0;

  let totalOverallocatedSeats = 0;

  /* =======================================
     Validate Individual Product Records
     ======================================= */

  for (const license of licenses) {

    const {
      tool_id,
      tool_name,
      snapshot_date,
      purchased_seats,
      consumed_seats,
      available_seats,
      overallocated_seats,
    } = license;

    /* Validate Product Identity */

    if (
      !isValidId(tool_id) ||
      typeof tool_name !== "string" ||
      tool_name.trim().length === 0
    ) {
      return unavailable(
        "A Teams Premium product has an invalid identity.",
      );
    }

    /* Prevent Duplicate Products */

    if (seenToolIds.has(tool_id)) {
      return unavailable(
        "Duplicate Teams Premium inventory records were detected.",
      );
    }

    seenToolIds.add(tool_id);

    /* Enforce Consistent Inventory Snapshot */

    if (snapshot_date !== snapshotDate) {
      return unavailable(
        "Teams Premium products have inconsistent snapshot dates.",
      );
    }

    /* Validate Seat Counts */

    if (
      ![
        purchased_seats,
        consumed_seats,
        available_seats,
        overallocated_seats,
      ].every(isValidCount)
    ) {
      return unavailable(
        "A Teams Premium product contains invalid license counts.",
      );
    }

    /* =====================================
       Validate SKU-Level Capacity

       Available = max(enabled - assigned, 0)

       Overallocated =
         max(assigned - enabled, 0)
       ===================================== */

    const expectedAvailable = Math.max(
      purchased_seats - consumed_seats,
      0,
    );

    const expectedOverallocated = Math.max(
      consumed_seats - purchased_seats,
      0,
    );

    if (
      available_seats !== expectedAvailable ||
      overallocated_seats !== expectedOverallocated
    ) {
      return unavailable(
        "Teams Premium product capacity does not reconcile.",
      );
    }

    /* =====================================
       Prepare Product Display Names
       ===================================== */

    const productName =
      formatProductName(tool_name);

    const productNameKey =
      productName.toLowerCase();

    if (seenProductNames.has(productNameKey)) {
      return unavailable(
        "Duplicate Teams Premium product names were detected.",
      );
    }

    seenProductNames.add(productNameKey);

    /* =====================================
       Safely Aggregate License Totals
       ===================================== */

    const nextEnabled = safeAdd(
      totalEnabledSeats,
      purchased_seats,
    );

    const nextConsumed = safeAdd(
      totalConsumedSeats,
      consumed_seats,
    );

    const nextAvailable = safeAdd(
      totalAvailableSeats,
      available_seats,
    );

    const nextOverallocated = safeAdd(
      totalOverallocatedSeats,
      overallocated_seats,
    );

    if (
      nextEnabled === null ||
      nextConsumed === null ||
      nextAvailable === null ||
      nextOverallocated === null
    ) {
      return unavailable(
        "Teams Premium inventory exceeds supported numeric limits.",
      );
    }

    totalEnabledSeats = nextEnabled;

    totalConsumedSeats = nextConsumed;

    totalAvailableSeats = nextAvailable;

    totalOverallocatedSeats = nextOverallocated;

    /* =====================================
       Prepare Validated Product Item
       ===================================== */

    items.push({
      productId: tool_id,

      productName,

      shortName: formatShortName(productName),

      enabledSeats: purchased_seats,

      consumedSeats: consumed_seats,

      availableSeats: available_seats,

      overallocatedSeats: overallocated_seats,

      allocationPercent: calculateAllocation(
        consumed_seats,
        purchased_seats,
      ),
    });
  }

  /* =======================================
     SECTION 07 - Reconcile Category Totals

     All charts must agree with the existing
     Teams Premium KPI inventory.
     ======================================= */

  if (
    totalEnabledSeats !== inventory.enabledSeats ||

    totalConsumedSeats !== inventory.consumedSeats ||

    totalAvailableSeats !== inventory.availableSeats ||

    totalOverallocatedSeats !== inventory.overallocatedSeats
  ) {
    return unavailable(
      "Teams Premium product totals do not reconcile with the dashboard inventory.",
    );
  }

  /* =======================================
     SECTION 08 - Stable Product Ordering
     ======================================= */

  items.sort((left, right) => {

    const difference =
      right.enabledSeats - left.enabledSeats;

    if (difference !== 0) {
      return difference;
    }

    return left.productName.localeCompare(
      right.productName,
      "en",
    );
  });

  /* =======================================
     SECTION 09 - Final Product Report
     ======================================= */

  return {
    items,

    snapshotDate,

    totalEnabledSeats,

    totalConsumedSeats,

    totalAvailableSeats,

    totalOverallocatedSeats,

    allocationPercent: calculateAllocation(
      totalConsumedSeats,
      totalEnabledSeats,
    ),

    unavailableReason: null,
  };
}

/* =========================================
   Data Integrity Notes

   - Teams Premium products only.

   - Actual backend inventory records.

   - No hardcoded product counts.

   - No duplicate product records.

   - Consistent inventory snapshot dates.

   - SKU-level capacity validation.

   - Allocation percentages may exceed 100%.

   - Zero enabled seats return null percentages.

   - Totals reconcile with existing KPI cards.

   - No employee-level usage information.

   ========================================= */
