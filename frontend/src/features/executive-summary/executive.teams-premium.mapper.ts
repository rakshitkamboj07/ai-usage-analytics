
import type {
  DashboardAnalyticsViewModel,
} from "../dashboard/dashboard.mapper";

import {
  mapTeamsPremiumProducts,
} from "../dashboard/dashboard.teams-premium.mapper";

import {
  mapDepartmentLicenseChart,
} from "../dashboard/dashboard.charts.mapper";

import type {
  LicenseHistoryReport,
  LicenseHistoryObservation,
} from "../../types/analytics";

import type {
  ExecutiveInsight,
  ExecutiveInsightId,
  ExecutiveMetric,
  ExecutiveMetricUnit,
  ExecutiveEvidence,
  ExecutiveDetailTable,
  ExecutivePerformanceMovement,
  ExecutiveInsightTone,
  ExecutiveDataStatus,
} from "./executive.types";

import {
  isValidExecutiveCount,
  isValidExecutiveDate,
  isValidExecutivePercentage,
  calculateExecutivePercentage,
  sumExecutiveCounts,
  createExecutiveMetric,
  createExecutiveEvidence,
  createExecutiveMovement,
  formatExecutiveValue,
  formatExecutiveDate,
  normalizeExecutiveLimitations,
} from "./executive.mapper";

/* =========================================
   AI Usage Pulse - Teams Premium Intelligence

   SECTION 01 - Configuration
   ========================================= */

const PRODUCT = "teams_premium" as const;

const INSIGHT_LIMITATIONS = [
  "License assignments do not represent active employee usage.",
  "Available capacity is product-specific.",
  "License assignments do not establish financial savings or future demand.",
] as const;

/* =========================================
   SECTION 02 - Common Helpers
   ========================================= */

function format(
  value: number | null,
  unit: ExecutiveMetricUnit = "count",
): string {
  return formatExecutiveValue(value, unit);
}

function metric(
  id: string,
  label: string,
  value: number | null,
  unit: ExecutiveMetricUnit,
  description: string,
): ExecutiveMetric {
  return createExecutiveMetric({
    id,
    label,
    product: PRODUCT,
    value,
    unit,
    description,
    unavailableReason:
      "Verified Teams Premium data is unavailable.",
  });
}

function limitations(
  additional: readonly string[] = [],
): readonly string[] {
  return normalizeExecutiveLimitations([
    ...INSIGHT_LIMITATIONS,
    ...additional,
  ]);
}

function snapshotEvidence(
  snapshotDate: string | null,
): ExecutiveEvidence[] {
  return [
    createExecutiveEvidence(
      "snapshot-date",
      "Inventory snapshot",
      isValidExecutiveDate(snapshotDate)
        ? formatExecutiveDate(snapshotDate)
        : null,
    ),
  ];
}

/* =========================================
   SECTION 03 - Unavailable Insight
   ========================================= */

function unavailableInsight(
  id: ExecutiveInsightId,
  title: string,
  description: string,
  reason: string,
): ExecutiveInsight {
  return {
    id,
    product: PRODUCT,
    title,
    headline: "Data unavailable",
    description,
    tone: "neutral",
    status: "unavailable",
    unavailableReason: reason,

    detail: {
      summary: reason,
      metrics: [],
      evidence: [],
      tables: [],

      businessInterpretation:
        "A verified business finding cannot currently be established.",

      recommendedActions: [
        "Review inventory synchronization and reporting availability.",
      ],

      methodology: [],

      limitations: limitations([reason]),
    },
  };
}

/* =========================================
   SECTION 04 - Historical Validation
   ========================================= */

interface ValidatedHistory {
  readonly observations:
    readonly LicenseHistoryObservation[];

  readonly unavailableReason: string | null;
}

function isValidObservation(
  observation: LicenseHistoryObservation,
): boolean {
  const {
    snapshot_date,
    enabled_seats,
    assigned_seats,
    available_seats,
    overallocated_seats,
    allocation_percent,
    product_count,
  } = observation;

  if (
    !isValidExecutiveDate(snapshot_date) ||
    ![
      enabled_seats,
      assigned_seats,
      available_seats,
      overallocated_seats,
      product_count,
    ].every(isValidExecutiveCount) ||
    product_count === 0
  ) {
    return false;
  }

  if (
    available_seats > enabled_seats ||
    overallocated_seats > assigned_seats
  ) {
    return false;
  }

  if (
    assigned_seats - overallocated_seats !==
    enabled_seats - available_seats
  ) {
    return false;
  }

  if (enabled_seats === 0) {
    return allocation_percent === null;
  }

  if (
    !isValidExecutivePercentage(
      allocation_percent,
      true,
    )
  ) {
    return false;
  }

  const expectedRate =
    (assigned_seats / enabled_seats) * 100;

  return (
    Math.abs(
      allocation_percent - expectedRate,
    ) <= 0.051
  );
}

export function validateTeamsPremiumExecutiveHistory(
  history: LicenseHistoryReport | null,
): ValidatedHistory {

  const unavailable = (
    reason: string,
  ): ValidatedHistory => ({
    observations: [],
    unavailableReason: reason,
  });

  if (
    history === null ||
    history.product_category !== PRODUCT ||
    history.data_available !== true ||
    history.observations.length === 0
  ) {
    return unavailable(
      "Verified historical inventory is unavailable.",
    );
  }

  const {
    period_start,
    period_end,
    latest_snapshot_date,
    requested_days,
  } = history;

  if (
    !isValidExecutiveDate(period_start) ||
    !isValidExecutiveDate(period_end) ||
    !isValidExecutiveDate(latest_snapshot_date) ||
    !isValidExecutiveCount(requested_days) ||
    requested_days === 0 ||
    period_start > period_end
  ) {
    return unavailable(
      "Historical reporting metadata is inconsistent.",
    );
  }

  const observations =
    [...history.observations].sort(
      (left, right) =>
        left.snapshot_date.localeCompare(
          right.snapshot_date,
        ),
    );

  const dates = new Set<string>();

  for (const observation of observations) {

    if (
      !isValidObservation(observation) ||
      dates.has(observation.snapshot_date) ||
      observation.snapshot_date < period_start ||
      observation.snapshot_date > period_end
    ) {
      return unavailable(
        "Historical inventory contains inconsistent observations.",
      );
    }

    dates.add(observation.snapshot_date);
  }

  const latest =
    observations[observations.length - 1];

  if (
    latest === undefined ||
    latest.snapshot_date !== latest_snapshot_date ||
    observations.length > requested_days
  ) {
    return unavailable(
      "Historical snapshot coverage is inconsistent.",
    );
  }

  return {
    observations,
    unavailableReason: null,
  };
}

/* =========================================
   SECTION 05 - Capacity Imbalance
   ========================================= */

export function mapTeamsPremiumCapacityImbalance(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "capacity-imbalance";

  const title = "Capacity Imbalance";

  const description =
    "Identify spare capacity and product-specific license shortages.";

  const products =
    mapTeamsPremiumProducts(dashboard);

  if (
    products.unavailableReason !== null ||
    !isValidExecutiveDate(products.snapshotDate) ||
    products.items.length === 0 ||
    !isValidExecutiveCount(
      products.totalAvailableSeats,
    ) ||
    !isValidExecutiveCount(
      products.totalOverallocatedSeats,
    )
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      products.unavailableReason ??
        "Verified product inventory is unavailable.",
    );
  }

  const available =
    products.totalAvailableSeats;

  const overallocated =
    products.totalOverallocatedSeats;

  const affectedProducts =
    products.items.filter(
      (item) => item.overallocatedSeats > 0,
    );

  const hasImbalance =
    available > 0 && overallocated > 0;

  const table: ExecutiveDetailTable = {
    title: "Product-specific Capacity",

    columns: [
      {
        id: "product",
        label: "Product",
        alignment: "left",
      },
      {
        id: "enabled",
        label: "Enabled",
        alignment: "right",
      },
      {
        id: "assigned",
        label: "Assigned",
        alignment: "right",
      },
      {
        id: "available",
        label: "Available",
        alignment: "right",
      },
      {
        id: "excess",
        label: "Excess",
        alignment: "right",
      },
    ],

    rows: products.items.map((item) => ({
      id: String(item.productId),

      values: {
        product: item.productName,
        enabled: item.enabledSeats,
        assigned: item.consumedSeats,
        available: item.availableSeats,
        excess: item.overallocatedSeats,
      },
    })),

    unavailableReason: null,
  };

  const summary =
    `${format(available, "seats")} remain available ` +
    `across reported products. ` +
    `${format(overallocated, "seats")} exceed ` +
    `enabled product capacity.`;

  const productFindings =
    affectedProducts.map(
      (item) =>
        `${item.productName}: ` +
        `${format(item.overallocatedSeats, "seats")} ` +
        "above capacity.",
    );

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      `${format(available)} available · ` +
      `${format(overallocated)} excess`,

    description,

    tone:
      overallocated > 0
        ? "warning"
        : available > 0
          ? "success"
          : "info",

    status: "available",

    unavailableReason: null,

    detail: {
      summary: [
        summary,
        ...productFindings,
      ].join(" "),

      metrics: [
        metric(
          "premium-available",
          "Available Capacity",
          available,
          "seats",
          "Available seats across reported products.",
        ),

        metric(
          "premium-excess",
          "Overallocated Seats",
          overallocated,
          "seats",
          "Assignments above product-specific capacity.",
        ),

        metric(
          "affected-products",
          "Affected Products",
          affectedProducts.length,
          "count",
          "Products with assignments above enabled capacity.",
        ),
      ],

      evidence: snapshotEvidence(
        products.snapshotDate,
      ),

      tables: [table],

      businessInterpretation:
        hasImbalance
          ? "Spare capacity and shortages coexist across different license products. Aggregate availability does not eliminate product-specific shortages."
          : overallocated > 0
            ? "One or more reported products exceed enabled capacity."
            : "No overallocation is present in the reported inventory.",

      recommendedActions:
        overallocated > 0
          ? [
              "Review assignments for the affected license products.",
              "Verify product-specific licensing requirements before procurement.",
            ]
          : [
              "Review existing product capacity before additional procurement.",
              "Continue monitoring license assignments.",
            ],

      methodology: [
        "Available and overallocated seats are evaluated separately for each product.",
        "Product inventory is obtained from the existing validated Teams Premium mapper.",
      ],

      limitations: limitations([
        "Spare seats are not assumed to be transferable between products.",
      ]),
    },
  };
}

/* =========================================
   SECTION 06 - Persistent Allocation Risk
   ========================================= */

export function mapTeamsPremiumPersistentRisk(
  history: LicenseHistoryReport | null,
): ExecutiveInsight {

  const id = "persistent-allocation-risk";

  const title = "Persistent Allocation Risk";

  const description =
    "Identify recurring capacity exceptions across recorded inventory snapshots.";

  const validated =
    validateTeamsPremiumExecutiveHistory(history);

  const observations =
    validated.observations;

  if (
    validated.unavailableReason !== null ||
    observations.length === 0
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      validated.unavailableReason ??
        "Historical inventory is unavailable.",
    );
  }

  const first = observations[0];

  const latest =
    observations[observations.length - 1];

  if (
    first === undefined ||
    latest === undefined
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      "Historical observations are unavailable.",
    );
  }

  const affected =
    observations.filter(
      (item) => item.overallocated_seats > 0,
    );

  const frequency =
    calculateExecutivePercentage(
      affected.length,
      observations.length,
    );

  const recurring =
    affected.length >= 2;

  const latestAffected =
    latest.overallocated_seats > 0;

  const table: ExecutiveDetailTable = {
    title: "Recorded Allocation Exceptions",

    columns: [
      {
        id: "date",
        label: "Snapshot",
        alignment: "left",
      },
      {
        id: "excess",
        label: "Excess Seats",
        alignment: "right",
      },
      {
        id: "status",
        label: "Status",
        alignment: "left",
      },
    ],

    rows: observations.map((item) => ({
      id: item.snapshot_date,

      values: {
        date: formatExecutiveDate(
          item.snapshot_date,
        ),

        excess: item.overallocated_seats,

        status:
          item.overallocated_seats > 0
            ? "Overallocation"
            : "Within capacity",
      },
    })),

    unavailableReason: null,
  };

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      `${format(affected.length)} of ` +
      `${format(observations.length)} snapshots`,

    description,

    tone:
      latestAffected
        ? "warning"
        : affected.length > 0
          ? "info"
          : "success",

    status:
      observations.length >= 2
        ? "available"
        : "partial",

    unavailableReason:
      observations.length >= 2
        ? null
        : "Only one historical observation is available.",

    detail: {
      summary:
        `Overallocation was observed in ` +
        `${format(affected.length)} of ` +
        `${format(observations.length)} recorded snapshots. ` +
        (
          latestAffected
            ? "The latest recorded snapshot also contains overallocation."
            : "The latest recorded snapshot contains no overallocation."
        ),

      metrics: [
        metric(
          "affected-snapshots",
          "Affected Snapshots",
          affected.length,
          "count",
          "Recorded snapshots containing overallocation.",
        ),

        metric(
          "recorded-snapshots",
          "Recorded Snapshots",
          observations.length,
          "count",
          "Number of verified inventory observations.",
        ),

        metric(
          "exception-frequency",
          "Exception Frequency",
          frequency,
          "percent",
          "Share of recorded snapshots containing overallocation.",
        ),

        metric(
          "latest-excess",
          "Latest Overallocation",
          latest.overallocated_seats,
          "seats",
          "Excess seats in the latest recorded snapshot.",
        ),
      ],

      evidence: [
        createExecutiveEvidence(
          "first-snapshot",
          "First recorded snapshot",
          formatExecutiveDate(
            first.snapshot_date,
          ),
        ),

        ...snapshotEvidence(
          latest.snapshot_date,
        ),
      ],

      tables: [table],

      businessInterpretation:
        recurring
          ? "Overallocation occurred repeatedly during the observed reporting coverage. Product-level records are required to determine whether the same product was affected each time."
          : affected.length === 1
            ? "One recorded inventory exception is present. Further observations are required to establish recurrence."
            : "No overallocation was detected in the available historical observations.",

      recommendedActions:
        latestAffected
          ? [
              "Review the latest product-level capacity shortages.",
              "Investigate recurring exceptions using product-specific records.",
            ]
          : [
              "Continue monitoring historical inventory.",
              "Review earlier exceptions where relevant.",
            ],

      methodology: [
        "Affected snapshots contain an overallocated seat count greater than zero.",
        "Exception frequency uses recorded observations as its denominator.",
        "Historical observations are validated and sorted by snapshot date.",
      ],

      limitations: limitations([
        ...(history?.source_limitations ?? []),
        "Recorded snapshots do not necessarily cover every calendar day.",
        "Aggregate history does not identify the affected product on each date.",
        "Historical recurrence does not establish future allocation risk with certainty.",
      ]),
    },
  };
}

/* =========================================
   SECTION 07 - Department Concentration

   Uses standard protected department
   inventory only.

   Does not request administrator records
   or reconstruct suppressed departments.
   ========================================= */

export function mapTeamsPremiumDepartmentConcentration(
  dashboard: DashboardAnalyticsViewModel | null,
): ExecutiveInsight {

  const id = "department-concentration";

  const title = "Department Concentration";

  const description =
    "Identify where released Teams Premium license assignments are concentrated.";

  const report =
    mapDepartmentLicenseChart(dashboard);

  const products =
    mapTeamsPremiumProducts(dashboard);

  if (
    report.unavailableReason !== null ||
    products.unavailableReason !== null ||
    !isValidExecutiveDate(report.snapshotDate) ||
    report.snapshotDate !== products.snapshotDate
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      report.unavailableReason ??
        "A matching released department inventory is unavailable.",
    );
  }

  const items = report.items.flatMap((item) => {

    const assigned =
      item.teamsPremiumAssigned;

    if (
      !isValidExecutiveCount(assigned) ||
      assigned === 0
    ) {
      return [];
    }

    return [{
      departmentId: item.departmentId,
      department: item.department,
      assigned,
    }];
  }).sort(
    (left, right) =>
      right.assigned - left.assigned ||
      left.department.localeCompare(
        right.department,
        "en",
      ),
  );

  const leading = items[0];

  if (leading === undefined) {
    return unavailableInsight(
      id,
      title,
      description,
      "No released positive department assignments are available.",
    );
  }

  const leaders =
    items.filter(
      (item) =>
        item.assigned === leading.assigned,
    );

  const leaderNames =
    leaders.map(
      (item) => item.department,
    ).join(", ");

  const releasedAssignments =
    sumExecutiveCounts(
      items.map((item) => item.assigned),
    );

  if (
    releasedAssignments === null ||
    releasedAssignments === 0 ||
    !isValidExecutiveCount(
      products.totalConsumedSeats,
    ) ||
    releasedAssignments >
      products.totalConsumedSeats
  ) {
    return unavailableInsight(
      id,
      title,
      description,
      "Released department assignments are inconsistent.",
    );
  }

  const leadingShare =
    calculateExecutivePercentage(
      leading.assigned,
      releasedAssignments,
    );

  const table: ExecutiveDetailTable = {
    title: "Released Department Assignments",

    columns: [
      {
        id: "department",
        label: "Department",
        alignment: "left",
      },
      {
        id: "assigned",
        label: "Assigned Seats",
        alignment: "right",
      },
      {
        id: "share",
        label: "Released Share",
        alignment: "right",
      },
    ],

    rows: items.map((item) => ({
      id: String(item.departmentId),

      values: {
        department: item.department,

        assigned: item.assigned,

        share: format(
          calculateExecutivePercentage(
            item.assigned,
            releasedAssignments,
          ),
          "percent",
        ),
      },
    })),

    unavailableReason: null,
  };

  return {
    id,
    product: PRODUCT,
    title,

    headline:
      leaders.length > 1
        ? `${format(leaders.length)} leading departments`
        : leading.department,

    description,

    tone: "info",

    status: "available",

    unavailableReason: null,

    detail: {
      summary:
        `${leaderNames} ` +
        (
          leaders.length > 1
            ? "share the highest released assignment count"
            : "has the highest released assignment count"
        ) +
        ` at ${format(leading.assigned, "seats")}` +
        (
          leaders.length > 1
            ? " each."
            : "."
        ),

      metrics: [
        metric(
          "leading-department-seats",
          "Highest Released Assignment",
          leading.assigned,
          "seats",
          "Largest assignment count among released departments.",
        ),

        metric(
          "leading-department-share",
          "Share of Released Assignments",
          leadingShare,
          "percent",
          "Share represented by one leading department.",
        ),

        metric(
          "released-departments",
          "Departments Represented",
          items.length,
          "count",
          "Released departments with positive assignments.",
        ),
      ],

      evidence: [
        ...snapshotEvidence(
          report.snapshotDate,
        ),

        createExecutiveEvidence(
          "leading-departments",
          "Leading released departments",
          leaderNames,
        ),
      ],

      tables: [table],

      businessInterpretation:
        "The released assignment distribution helps identify departments with larger recorded license allocations. It does not establish employee activity or whether assignments are appropriate.",

      recommendedActions: [
        "Review license requirements with the relevant department leads.",
        "Evaluate product-specific assignments before making allocation changes.",
      ],

      methodology: [
        "Departments are ranked by released Teams Premium assignment counts.",
        "Share is calculated using released positive department assignments only.",
        "Equal leading counts are reported as ties.",
        "The department inventory date must match the product inventory date.",
      ],

      limitations: limitations([
        "Only standard authorized department records are used.",
        "Suppressed department values are not reconstructed.",
        "Released shares do not necessarily represent the complete organization.",
        "Assignment counts may include multiple license products and do not represent unique employees.",
      ]),
    },
  };
}

/* =========================================
   SECTION 08 - Historical Movement

   Describes changes in aggregate reported
   inventory, not same-SKU growth or demand.
   ========================================= */

export function mapTeamsPremiumExecutiveMovement(
  history: LicenseHistoryReport | null,
): readonly ExecutivePerformanceMovement[] {

  const validated =
    validateTeamsPremiumExecutiveHistory(history);

  const observations =
    validated.observations;

  const first = observations[0];

  const latest =
    observations[observations.length - 1];

  const comparable =
    validated.unavailableReason === null &&
    observations.length >= 2 &&
    first !== undefined &&
    latest !== undefined &&
    first.product_count === latest.product_count &&
    observations.every(
      (item) =>
        item.product_count === first.product_count,
    );

  const definitions = [
    {
      id: "premium-enabled-movement",
      label: "Enabled Licenses",
      previous: first?.enabled_seats ?? null,
      current: latest?.enabled_seats ?? null,
      unit: "seats",
    },

    {
      id: "premium-assigned-movement",
      label: "Assigned Licenses",
      previous: first?.assigned_seats ?? null,
      current: latest?.assigned_seats ?? null,
      unit: "seats",
    },

    {
      id: "premium-available-movement",
      label: "Available Capacity",
      previous: first?.available_seats ?? null,
      current: latest?.available_seats ?? null,
      unit: "seats",
    },

    {
      id: "premium-excess-movement",
      label: "Overallocated Seats",
      previous: first?.overallocated_seats ?? null,
      current: latest?.overallocated_seats ?? null,
      unit: "seats",
    },

    {
      id: "premium-rate-movement",
      label: "Allocation Rate",
      previous: first?.allocation_percent ?? null,
      current: latest?.allocation_percent ?? null,
      unit: "percent",
    },
  ] as const;

  return definitions.map((item) =>
    createExecutiveMovement({
      id: item.id,
      product: PRODUCT,
      label: item.label,

      previousValue: item.previous,
      currentValue: item.current,

      previousDate:
        first?.snapshot_date ?? null,

      currentDate:
        latest?.snapshot_date ?? null,

      unit: item.unit,

      comparable,

      unavailableReason:
        validated.unavailableReason ??
        "Comparable aggregate inventory observations are unavailable.",
    }),
  );
}

/* =========================================
   SECTION 09 - Capacity and Assignment
   Movement Insight
   ========================================= */

export function mapTeamsPremiumCapacityMovement(
  history: LicenseHistoryReport | null,
): ExecutiveInsight {

  const id = "capacity-assignment-movement";

  const title =
    "Capacity & Assignment Movement";

  const description =
    "Understand changes in reported license capacity and assignments.";

  const movements =
    mapTeamsPremiumExecutiveMovement(history);

  const availableMovements =
    movements.filter(
      (item) =>
        item.unavailableReason === null &&
        item.change !== null,
    );

  if (availableMovements.length === 0) {
    return unavailableInsight(
      id,
      title,
      description,
      "At least two compatible aggregate inventory snapshots are required.",
    );
  }

  const assigned =
    movements.find(
      (item) =>
        item.id === "premium-assigned-movement",
    );

  const assignedChange =
    assigned?.change ?? null;

  const headline =
    assignedChange === null
      ? "Inventory movement available"
      : assignedChange === 0
        ? "Assignments unchanged"
        : `${assignedChange > 0 ? "+" : ""}` +
          `${format(assignedChange, "seats")} assigned`;

  const firstMovement =
    availableMovements[0];

  const table: ExecutiveDetailTable = {
    title: "Historical Inventory Movement",

    columns: [
      {
        id: "metric",
        label: "Metric",
        alignment: "left",
      },
      {
        id: "previous",
        label: "Earlier",
        alignment: "right",
      },
      {
        id: "current",
        label: "Latest",
        alignment: "right",
      },
      {
        id: "change",
        label: "Movement",
        alignment: "right",
      },
    ],

    rows: movements.map((item) => ({
      id: item.id,

      values: {
        metric: item.label,

        previous: format(
          item.previousValue,
          item.unit,
        ),

        current: format(
          item.currentValue,
          item.unit,
        ),

        change:
          item.change === null
            ? "Unavailable"
            : (
                item.change > 0 &&
                item.changeUnit !==
                  "percentage_points"
                  ? "+"
                  : ""
              ) +
              format(
                item.change,
                item.changeUnit,
              ),
      },
    })),

    unavailableReason: null,
  };

  return {
    id,
    product: PRODUCT,
    title,
    headline,
    description,
    tone: "info",

    status:
      availableMovements.length ===
      movements.length
        ? "available"
        : "partial",

    unavailableReason:
      availableMovements.length ===
      movements.length
        ? null
        : "Some historical comparisons are unavailable.",

    detail: {
      summary:
        availableMovements.map(
          (item) => item.interpretation,
        ).join(" "),

      metrics: availableMovements.map(
        (item) =>
          metric(
            item.id,
            `${item.label} Change`,
            item.change,
            item.changeUnit,
            "Change between the first and latest recorded snapshots.",
          ),
      ),

      evidence: [
        createExecutiveEvidence(
          "movement-start",
          "Earlier snapshot",
          formatExecutiveDate(
            firstMovement?.previousDate ?? null,
          ),
        ),

        createExecutiveEvidence(
          "movement-end",
          "Latest snapshot",
          formatExecutiveDate(
            firstMovement?.currentDate ?? null,
          ),
        ),
      ],

      tables: [table],

      businessInterpretation:
        "Changes describe movement in reported aggregate license inventory. They help IT review capacity and assignment changes but do not establish actual employee demand.",

      recommendedActions: [
        "Review assignment movement alongside changes in enabled capacity.",
        "Investigate product-specific changes before making procurement decisions.",
        "Continue collecting inventory history for longer-term analysis.",
      ],

      methodology: [
        "Movement equals the latest observed value minus the earliest observed value.",
        "Allocation rate changes are expressed in percentage points.",
        "Comparisons require validated observations and consistent reported product counts.",
      ],

      limitations: limitations([
        ...(history?.source_limitations ?? []),
        "Equal product counts do not establish identical SKU composition.",
        "Comparisons describe aggregate inventory, not verified same-product growth.",
        "Missing dates are not interpolated.",
        "Historical movement is not a demand forecast.",
      ]),
    },
  };
}

/* =========================================
   SECTION 10 - Public Intelligence Mapper
   ========================================= */

export function mapTeamsPremiumExecutiveInsights(
  dashboard: DashboardAnalyticsViewModel | null,
  history: LicenseHistoryReport | null,
): readonly ExecutiveInsight[] {

  return [
    mapTeamsPremiumCapacityImbalance(
      dashboard,
    ),

    mapTeamsPremiumPersistentRisk(
      history,
    ),

    mapTeamsPremiumDepartmentConcentration(
      dashboard,
    ),

    mapTeamsPremiumCapacityMovement(
      history,
    ),
  ];
}

/* =========================================
   SECTION 11 - Aggregate Availability
   ========================================= */

export function resolveTeamsPremiumIntelligenceStatus(
  insights: readonly ExecutiveInsight[],
): ExecutiveDataStatus {

  if (
    insights.length === 0 ||
    insights.every(
      (item) =>
        item.status === "unavailable",
    )
  ) {
    return "unavailable";
  }

  return insights.every(
    (item) =>
      item.status === "available",
  )
    ? "available"
    : "partial";
}

/* =========================================
   SECTION 12 - Briefing Tone
   ========================================= */

export function resolveTeamsPremiumIntelligenceTone(
  insights: readonly ExecutiveInsight[],
): ExecutiveInsightTone {

  if (
    insights.some(
      (item) => item.tone === "warning",
    )
  ) {
    return "warning";
  }

  if (
    insights.some(
      (item) =>
        item.status !== "unavailable",
    )
  ) {
    return "info";
  }

  return "neutral";
}

/* =========================================
   Data Integrity and Security Notes

   - Uses existing validated product mapper.
   - Uses standard protected department data.
   - No administrator access escalation.
   - No reconstruction of suppressed records.
   - No hardcoded business metric values.
   - Historical observations are validated.
   - Duplicate snapshot dates are rejected.
   - Missing values remain unavailable.
   - Product capacity remains SKU-specific.
   - Historical exceptions are aggregate.
   - No unsupported demand or savings claims.
   - No additional API endpoints required.
   - Backend authorization remains authoritative.

   ========================================= */
