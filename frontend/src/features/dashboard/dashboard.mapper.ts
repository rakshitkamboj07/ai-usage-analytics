
import type {
  DashboardOverview,
  DashboardTrends,
  DepartmentBreakdown,
  DepartmentLicenseBreakdown,
  CostOverview,
  RecommendationReport,
  LicenseUtilization,
} from "../../types/analytics";

/* =========================================
   AI Usage Pulse - Dashboard Data Mapper

   Converts validated backend responses
   into dashboard-ready analytics.

   No mock data, network requests or React
   dependencies are used in this module.
   ========================================= */

/* =========================================
   SECTION 01 - Dashboard Input Contracts
   ========================================= */

export interface DashboardMapperInput {
  readonly overview: DashboardOverview;

  readonly trends?: DashboardTrends | null;

  readonly departments?: DepartmentBreakdown | null;

  readonly departmentLicenses?:
    DepartmentLicenseBreakdown | null;

  readonly costs?: CostOverview | null;

  readonly recommendations?:
    RecommendationReport | null;
}

/* =========================================
   SECTION 02 - Dashboard Metric Contracts
   ========================================= */

export interface DashboardMetric<T> {
  readonly value: T | null;

  readonly unavailableReason: string | null;
}

export interface DashboardLicenseTotals {
  readonly enabledSeats: number;

  readonly consumedSeats: number;

  readonly availableSeats: number;

  readonly overallocatedSeats: number;

  readonly utilizationPercent: number | null;

  readonly snapshotDate: string;
}

export interface DashboardCurrencyAmount {
  readonly amount: string;

  readonly currency: string;
}

export interface DashboardSeatAllocation {
  readonly assigned: number;

  readonly enabled: number;

  readonly snapshotDate: string;
}

/* =========================================
   SECTION 03 - KPI View Model
   ========================================= */

export interface DashboardKpiMetrics {
  readonly reportedCopilotUsers:
    DashboardMetric<number>;

  readonly reportedCopilotAdoption:
    DashboardMetric<number>;

  readonly availableCopilotSeats:
    DashboardMetric<number>;

  readonly totalCopilotPrompts:
    DashboardMetric<number>;

  readonly totalEmployees:
    DashboardMetric<number>;

  readonly copilotLicenses:
    DashboardMetric<number>;

  readonly activeAiUsers:
    DashboardMetric<number>;

  readonly aiAdoptionRate:
    DashboardMetric<number>;

  readonly inactiveLicenses:
    DashboardMetric<number>;

  readonly potentialMonthlySavings:
    DashboardMetric<DashboardCurrencyAmount>;

  readonly teamsPremiumSeats:
    DashboardMetric<DashboardSeatAllocation>;

  readonly teamsPremiumUtilization:
    DashboardMetric<number>;
}

/* =========================================
   SECTION 04 - Reporting Metadata
   ========================================= */

export interface DashboardReportingMetadata {
  readonly periodCode: string;

  readonly periodStart: string | null;

  readonly periodEnd: string | null;

  readonly reportRefreshDate: string | null;

  readonly dataAvailable: boolean;

  readonly sourceLimitations: readonly string[];
}

/* =========================================
   SECTION 05 - Aggregate Analytics Model
   ========================================= */

export interface DashboardAnalyticsViewModel {
  readonly reporting:
    DashboardReportingMetadata;

  readonly kpis: DashboardKpiMetrics;

  readonly reportedUsers: number | null;

  readonly totalPrompts: number | null;

  readonly totalMeetings: number | null;

  readonly workChatPrompts: number | null;

  readonly webChatPrompts: number | null;

  readonly totalActiveDays: number | null;

  readonly applicationActiveUsers:
    Readonly<Record<string, number | null>>;

  readonly observedApplicationActiveUsers:
    Readonly<Record<string, number | null>>;

  readonly licenseInventory:
    readonly LicenseUtilization[];

  readonly paidCopilotInventory:
    DashboardLicenseTotals | null;

  readonly teamsPremiumInventory:
    DashboardLicenseTotals | null;

  readonly trends: DashboardTrends | null;

  readonly departments:
    DepartmentBreakdown | null;

  readonly departmentLicenses:
    DepartmentLicenseBreakdown | null;

  readonly costs: CostOverview | null;

  readonly recommendations:
    RecommendationReport | null;
}

/* =========================================
   SECTION 06 - Supported Product Categories
   ========================================= */

const PAID_COPILOT_CATEGORY = "paid_copilot";

const TEAMS_PREMIUM_CATEGORY = "teams_premium";

const SUPPORTED_REPORTING_PERIOD = "D90";

/* =========================================
   SECTION 07 - Metric Helpers
   ========================================= */

function availableMetric<T>(
  value: T,
): DashboardMetric<T> {
  return {
    value,
    unavailableReason: null,
  };
}

function unavailableMetric<T>(
  reason: string,
): DashboardMetric<T> {
  return {
    value: null,
    unavailableReason: reason,
  };
}

function nullableMetric<T>(
  value: T | null,
  reason: string,
): DashboardMetric<T> {
  if (value === null) {
    return unavailableMetric<T>(reason);
  }

  return availableMetric(value);
}

/* =========================================
   SECTION 08 - Safe Numeric Calculations
   ========================================= */

function isValidCount(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function safeAdd(
  left: number,
  right: number,
): number | null {
  if (
    !isValidCount(left) ||
    !isValidCount(right)
  ) {
    return null;
  }

  const result = left + right;

  return isValidCount(result)
    ? result
    : null;
}

function calculatePercentage(
  numerator: number,
  denominator: number,
): number | null {
  if (
    !isValidCount(numerator) ||
    !isValidCount(denominator) ||
    denominator === 0
  ) {
    return null;
  }

  const percentage =
    (numerator / denominator) * 100;

  if (!Number.isFinite(percentage)) {
    return null;
  }

  return percentage;
}

/* =========================================
   SECTION 09 - License Inventory Aggregation

   Aggregate only records belonging to the
   requested product category.

   Do not combine different snapshot dates
   or duplicate tool identifiers.

   purchased_seats currently represents
   enabled seats from Microsoft Graph.
   ========================================= */

function aggregateLicenseInventory(
  inventory: readonly LicenseUtilization[],
  productCategory: string,
): DashboardLicenseTotals | null {
  const matchingLicenses = inventory.filter(
    (license) =>
      license.product_category === productCategory,
  );

  const firstLicense = matchingLicenses[0];

  if (!firstLicense) {
    return null;
  }

  const snapshotDate =
    firstLicense.snapshot_date;

  const seenToolIds = new Set<number>();

  let enabledSeats = 0;

  let consumedSeats = 0;

  let availableSeats = 0;

  let overallocatedSeats = 0;

  for (const license of matchingLicenses) {
    if (
      license.snapshot_date !== snapshotDate ||
      seenToolIds.has(license.tool_id)
    ) {
      return null;
    }

    seenToolIds.add(license.tool_id);

    const purchased =
      license.purchased_seats;

    const consumed =
      license.consumed_seats;

    if (
      !isValidCount(purchased) ||
      !isValidCount(consumed)
    ) {
      return null;
    }

    const expectedAvailable = Math.max(
      purchased - consumed,
      0,
    );

    const expectedOverallocated = Math.max(
      consumed - purchased,
      0,
    );

    if (
      license.available_seats !==
        expectedAvailable ||
      license.overallocated_seats !==
        expectedOverallocated
    ) {
      return null;
    }

    const nextEnabledSeats = safeAdd(
      enabledSeats,
      purchased,
    );

    const nextConsumedSeats = safeAdd(
      consumedSeats,
      consumed,
    );

    const nextAvailableSeats = safeAdd(
      availableSeats,
      license.available_seats,
    );

    const nextOverallocatedSeats = safeAdd(
      overallocatedSeats,
      license.overallocated_seats,
    );

    if (
      nextEnabledSeats === null ||
      nextConsumedSeats === null ||
      nextAvailableSeats === null ||
      nextOverallocatedSeats === null
    ) {
      return null;
    }

    enabledSeats = nextEnabledSeats;

    consumedSeats = nextConsumedSeats;

    availableSeats = nextAvailableSeats;

    overallocatedSeats =
      nextOverallocatedSeats;
  }

  return {
    enabledSeats,

    consumedSeats,

    availableSeats,

    overallocatedSeats,

    utilizationPercent:
      calculatePercentage(
        consumedSeats,
        enabledSeats,
      ),

    snapshotDate,
  };
}

/* =========================================
   SECTION 10 - Total Employees

   Directory objects and reported Copilot
   users must not be treated as verified
   organizational headcount.
   ========================================= */

function mapTotalEmployees(
  overview: DashboardOverview,
): DashboardMetric<number> {
  return nullableMetric(
    overview.headcount,

    "Verified organizational workforce data is unavailable.",
  );
}

/* =========================================
   SECTION 11 - Paid Copilot Licenses
   ========================================= */

function mapCopilotLicenses(
  inventory: DashboardLicenseTotals | null,
): DashboardMetric<number> {
  if (inventory === null) {
    return unavailableMetric(
      "A consistent paid Copilot license inventory is unavailable.",
    );
  }

  return availableMetric(
    inventory.enabledSeats,
  );
}

/* =========================================
   SECTION 12 - Active AI Users

   Current source coverage is limited to
   the supported Copilot usage report.

   This is not a count of all employees
   using every AI product.
   ========================================= */

function mapActiveAiUsers(
  overview: DashboardOverview,
): DashboardMetric<number> {
  if (
    overview.period_code !==
      SUPPORTED_REPORTING_PERIOD ||
    overview.report_refresh_date === null
  ) {
    return unavailableMetric(
      "A supported Copilot reporting period is unavailable.",
    );
  }

  const activeUsers = overview.active_users;

  const reportedUsers =
    overview.reported_users;

  if (
    activeUsers !== null &&
    reportedUsers !== null &&
    activeUsers > reportedUsers
  ) {
    return unavailableMetric(
      "The reported active-user count is inconsistent.",
    );
  }

  return nullableMetric(
    activeUsers,

    "Copilot active-user data is unavailable or privacy-suppressed.",
  );
}

/* =========================================
   SECTION 13 - AI Adoption Rate

   The current backend does not establish
   that its Copilot reporting population
   represents the complete workforce.

   Do not calculate organization-wide
   adoption from an unverified denominator.
   ========================================= */

function mapAiAdoptionRate():
  DashboardMetric<number> {
  return unavailableMetric(
    "Organization-wide AI adoption requires a verified and aligned workforce population.",
  );
}

/* =========================================
   SECTION 14 - Inactive Licenses

   Available seats are not inactive users.

   Consumed seats are not necessarily
   actively used licenses.
   ========================================= */

function mapInactiveLicenses():
  DashboardMetric<number> {
  return unavailableMetric(
    "Verified license inactivity data is not currently available.",
  );
}

/* =========================================
   SECTION 15 - Potential Monthly Savings

   Do not infer savings from available seats.

   Require complete verified pricing and
   one currency before displaying a single
   dashboard savings amount.

   Decimal strings remain unchanged.
   ========================================= */

function mapPotentialMonthlySavings(
  costs: CostOverview | null,
): DashboardMetric<DashboardCurrencyAmount> {
  if (costs === null) {
    return unavailableMetric(
      "Authorized cost analytics are unavailable.",
    );
  }

  if (
    !costs.data_available ||
    !costs.pricing_available ||
    !costs.pricing_complete ||
    costs.total_tools === 0 ||
    costs.unpriced_tools !== 0 ||
    costs.priced_tools !== costs.total_tools
  ) {
    return unavailableMetric(
      "Complete verified license pricing is unavailable.",
    );
  }

  if (costs.currency_totals.length !== 1) {
    return unavailableMetric(
      "A single-currency savings total is unavailable.",
    );
  }

  const currencyTotal =
    costs.currency_totals[0];

  if (
    !currencyTotal ||
    currencyTotal.priced_tools !==
      costs.total_tools ||
    currencyTotal.potential_monthly_savings ===
      null
  ) {
    return unavailableMetric(
      "Verified potential monthly savings are unavailable.",
    );
  }

  return availableMetric({
    amount:
      currencyTotal.potential_monthly_savings,

    currency: currencyTotal.currency,
  });
}

/* =========================================
   SECTION 16 - Teams Premium Seats
   ========================================= */

function mapTeamsPremiumSeats(
  inventory: DashboardLicenseTotals | null,
): DashboardMetric<DashboardSeatAllocation> {
  if (inventory === null) {
    return unavailableMetric(
      "A consistent Teams Premium license inventory is unavailable.",
    );
  }

  return availableMetric({
    assigned: inventory.consumedSeats,

    enabled: inventory.enabledSeats,

    snapshotDate: inventory.snapshotDate,
  });
}

/* =========================================
   SECTION 17 - Teams Premium Utilization

   Represents consumed versus enabled
   license seats, not employee activity.

   Values above 100% are permitted when
   license inventory is overallocated.
   ========================================= */

function mapTeamsPremiumUtilization(
  inventory: DashboardLicenseTotals | null,
): DashboardMetric<number> {
  if (inventory === null) {
    return unavailableMetric(
      "Teams Premium license inventory is unavailable.",
    );
  }

  return nullableMetric(
    inventory.utilizationPercent,

    "Teams Premium utilization cannot be calculated without enabled seats.",
  );
}

/* =========================================
   SECTION 18 - Copilot Reporting Adoption

   This is a separate metric representing
   active users within the Copilot report.

   It must not be labelled as company-wide
   AI adoption.
   ========================================= */

export function calculateCopilotReportAdoption(
  overview: DashboardOverview,
): DashboardMetric<number> {
  if (
    !overview.data_available ||
    overview.period_code !==
      SUPPORTED_REPORTING_PERIOD ||
    overview.report_refresh_date === null
  ) {
    return unavailableMetric(
      "A supported Copilot reporting period is unavailable.",
    );
  }

  const activeUsers = overview.active_users;

  const reportedUsers =
    overview.reported_users;

  if (
    activeUsers === null ||
    reportedUsers === null ||
    reportedUsers === 0 ||
    activeUsers > reportedUsers
  ) {
    return unavailableMetric(
      "An aligned Copilot reporting population is unavailable.",
    );
  }

  return nullableMetric(
    calculatePercentage(
      activeUsers,
      reportedUsers,
    ),

    "Copilot reporting adoption cannot be calculated.",
  );
}

/* =========================================
   SECTION 19 - Source Limitations

   Preserve backend limitations and remove
   exact duplicate messages.
   ========================================= */

function collectSourceLimitations(
  input: DashboardMapperInput,
): readonly string[] {
  const limitations = new Set<string>();

  const sources = [
    input.overview.source_limitations,

    input.trends?.source_limitations,

    input.departments?.source_limitations,

    input.departmentLicenses
      ?.source_limitations,

    input.costs?.source_limitations,

    input.recommendations
      ?.source_limitations,
  ];

  for (const source of sources) {
    if (!source) {
      continue;
    }

    for (const limitation of source) {
      const normalized = limitation.trim();

      if (normalized.length > 0) {
        limitations.add(normalized);
      }
    }
  }

  return Array.from(limitations);
}

/* =========================================
   SECTION 20 - Dashboard KPI Mapping
   ========================================= */

function mapCopilotReportCount(
  overview: DashboardOverview,
  value: number | null,
  unavailableReason: string,
): DashboardMetric<number> {
  if (
    !overview.data_available ||
    overview.period_code !== SUPPORTED_REPORTING_PERIOD ||
    overview.report_refresh_date === null ||
    value === null ||
    !isValidCount(value)
  ) {
    return unavailableMetric(unavailableReason);
  }

  return availableMetric(value);
}

function mapDashboardKpis(
  overview: DashboardOverview,

  paidCopilotInventory:
    DashboardLicenseTotals | null,

  teamsPremiumInventory:
    DashboardLicenseTotals | null,

  costs: CostOverview | null,
): DashboardKpiMetrics {
  return {
    reportedCopilotUsers:
      mapCopilotReportCount(
        overview,
        overview.reported_users,
        "Reported Copilot users are unavailable.",
      ),

    reportedCopilotAdoption:
      calculateCopilotReportAdoption(overview),

    availableCopilotSeats:
      nullableMetric(
        paidCopilotInventory?.availableSeats ?? null,
        "Copilot seat inventory is unavailable.",
      ),

    totalCopilotPrompts:
      mapCopilotReportCount(
        overview,
        overview.total_prompts,
        "Reported Copilot prompts are unavailable.",
      ),

    totalEmployees:
      mapTotalEmployees(overview),

    copilotLicenses:
      mapCopilotLicenses(
        paidCopilotInventory,
      ),

    activeAiUsers:
      mapActiveAiUsers(overview),

    aiAdoptionRate:
      mapAiAdoptionRate(),

    inactiveLicenses:
      mapInactiveLicenses(),

    potentialMonthlySavings:
      mapPotentialMonthlySavings(costs),

    teamsPremiumSeats:
      mapTeamsPremiumSeats(
        teamsPremiumInventory,
      ),

    teamsPremiumUtilization:
      mapTeamsPremiumUtilization(
        teamsPremiumInventory,
      ),
  };
}

/* =========================================
   SECTION 21 - Main Dashboard Mapper
   ========================================= */

export function mapDashboardAnalytics(
  input: DashboardMapperInput,
): DashboardAnalyticsViewModel {
  const { overview } = input;

  const costs = input.costs ?? null;

  const licenseInventory =
    overview.data_available
      ? overview.license_utilization
      : [];

  const paidCopilotInventory =
    aggregateLicenseInventory(
      licenseInventory,

      PAID_COPILOT_CATEGORY,
    );

  const teamsPremiumInventory =
    aggregateLicenseInventory(
      licenseInventory,

      TEAMS_PREMIUM_CATEGORY,
    );

  const kpis = mapDashboardKpis(
    overview,

    paidCopilotInventory,

    teamsPremiumInventory,

    costs,
  );

  const unavailableOverviewMetric =
    "Dashboard overview data is unavailable.";

  const resolvedKpis: DashboardKpiMetrics =
    overview.data_available
      ? kpis
      : {
          ...kpis,

          totalEmployees:
            unavailableMetric(
              unavailableOverviewMetric,
            ),

          activeAiUsers:
            unavailableMetric(
              unavailableOverviewMetric,
            ),
        };

  return {
    reporting: {
      periodCode: overview.period_code,

      periodStart: overview.period_start,

      periodEnd: overview.period_end,

      reportRefreshDate:
        overview.report_refresh_date,

      dataAvailable:
        overview.data_available,

      sourceLimitations:
        collectSourceLimitations(input),
    },

    kpis: resolvedKpis,

    reportedUsers:
      overview.data_available
        ? overview.reported_users
        : null,

    totalPrompts:
      overview.data_available
        ? overview.total_prompts
        : null,

    totalMeetings:
      overview.data_available
        ? overview.total_meetings
        : null,

    workChatPrompts:
      overview.data_available
        ? overview.prompts_chat_work
        : null,

    webChatPrompts:
      overview.data_available
        ? overview.prompts_chat_web
        : null,

    totalActiveDays:
      overview.data_available
        ? overview.total_active_days
        : null,

    applicationActiveUsers:
      overview.data_available
        ? overview.app_active_users
        : {},

    observedApplicationActiveUsers:
      overview.data_available
        ? overview.observed_app_active_users
        : {},

    licenseInventory,

    paidCopilotInventory,

    teamsPremiumInventory,

    trends: input.trends ?? null,

    departments:
      input.departments ?? null,

    departmentLicenses:
      input.departmentLicenses ?? null,

    costs,

    recommendations:
      input.recommendations ?? null,
  };
}

/* =========================================
   Security and Data Integrity Notes

   - No fabricated analytics.
   - No automatic mock data fallback.
   - Null values remain unavailable.
   - Genuine zero values are preserved.
   - No employee-level analytics.
   - No assumptions about workforce size.
   - No fabricated historical trends.
   - No inferred license inactivity.
   - No estimated financial savings.
   - No cross-currency aggregation.
   - No mixed-date license aggregation.

   Each analytics response retains its own
   reporting metadata.

   UI components must respect unavailable
   metrics and source limitations.

   Authentication and privacy enforcement
   remain the responsibility of the backend.
   ========================================= */
