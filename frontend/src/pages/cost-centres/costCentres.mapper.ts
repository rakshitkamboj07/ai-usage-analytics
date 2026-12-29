import type {
  CostCentreKpis,
  CostCentresDashboardData,
  CostCentresOverview,
  DepartmentEmployees,
  DepartmentSummary,
  DepartmentViewModel,
  EmployeeDirectoryData,
  EmployeeSummary,
  EmployeeUsage,
  EmployeeViewModel,
  NullableBoolean,
  NullableNumber,
  NullableString,
  ProductAssignment,
  ProductCategory,
  ReportingPeriod,
} from "./costCentres.types";

import {
  calculateActivityCoverage,
  calculateActivityPercentage,
  calculateAverage,
  calculatePromptsPerActiveDay,
  calculateReportedActivityRate,
  getActivityStatus,
  getEmployeeInitials,
  getLicenseStatus,
  getUsageFrequency,
  getValidActiveDays,
  hasAnyPremium,
  hasBothPremiumProducts,
  safeCount,
  sumAvailableCounts,
  sumCompleteCounts,
} from "./costCentres.utils";

/* =========================================
   AI Usage Pulse
   Cost Centres Dashboard Mapper

   Converts backend API responses into
   dashboard-ready view models.
   ========================================= */

/* =========================================
   01. Text Normalization
   ========================================= */

function cleanText(
  value: NullableString,
): NullableString {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value
    .trim()
    .replace(/\s+/g, " ");

  return cleaned.length > 0
    ? cleaned
    : null;
}

/* =========================================
   02. Boolean Normalization
   ========================================= */

function cleanBoolean(
  value: NullableBoolean,
): NullableBoolean {
  if (value === true) {
    return true;
  }

  if (value === false) {
    return false;
  }

  return null;
}

/* =========================================
   03. Source Limitations
   ========================================= */

export function mapSourceLimitations(
  limitations: readonly string[],
): string[] {
  const cleaned = limitations
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  return Array.from(new Set(cleaned));
}

/* =========================================
   04. Product Assignment Mapping
   ========================================= */

export function mapProductAssignment(
  product: ProductAssignment,
): ProductAssignment {
  return {
    tool_id: product.tool_id,

    tool_name: product.tool_name.trim(),

    product_category:
      product.product_category
        .trim()
        .toLowerCase(),

    assigned_seats: safeCount(
      product.assigned_seats,
    ),
  };
}

/* =========================================
   05. Product Category Filtering

   Multiple products may belong to the
   same license category.
   ========================================= */

export function getCategoryProducts(
  products: readonly ProductAssignment[],
  category: ProductCategory,
): ProductAssignment[] {
  return products.filter(
    (product) =>
      product.product_category === category,
  );
}

/* =========================================
   06. Product Assignment Calculation

   Missing category records and incomplete
   counts remain unavailable.
   ========================================= */

export function getCategoryAssignments(
  products: readonly ProductAssignment[],
  category: ProductCategory,
): NullableNumber {
  const categoryProducts =
    getCategoryProducts(
      products,
      category,
    );

  if (categoryProducts.length === 0) {
    return null;
  }

  return sumCompleteCounts(
    categoryProducts.map(
      (product) =>
        product.assigned_seats,
    ),
  );
}

/* =========================================
   07. Department Product Availability

   A known positive assignment confirms
   product presence even when another
   product count is unavailable.
   ========================================= */

export function getCategoryPresence(
  products: readonly ProductAssignment[],
  category: ProductCategory,
): NullableBoolean {
  const categoryProducts =
    getCategoryProducts(
      products,
      category,
    );

  if (categoryProducts.length === 0) {
    return null;
  }

  const hasAssignment =
    categoryProducts.some(
      (product) =>
        product.assigned_seats !== null &&
        product.assigned_seats > 0,
    );

  if (hasAssignment) {
    return true;
  }

  const hasUnknownAssignment =
    categoryProducts.some(
      (product) =>
        product.assigned_seats === null,
    );

  if (hasUnknownAssignment) {
    return null;
  }

  return false;
}

/* =========================================
   08. Department View Model
   ========================================= */

export function mapDepartment(
  department: DepartmentSummary,
): DepartmentViewModel {
  const products = department.products.map(
    mapProductAssignment,
  );

  const copilotAssigned =
    getCategoryAssignments(
      products,
      "paid_copilot",
    );

  const teamsPremiumAssigned =
    getCategoryAssignments(
      products,
      "teams_premium",
    );

  const hasCopilot =
    getCategoryPresence(
      products,
      "paid_copilot",
    );

  const hasTeamsPremium =
    getCategoryPresence(
      products,
      "teams_premium",
    );

  const totalAssignments =
    sumCompleteCounts([
      copilotAssigned,
      teamsPremiumAssigned,
    ]);

  return {
    id: department.department_id,

    name:
      cleanText(department.department) ??
      "Department unavailable",

    costCentre: cleanText(
      department.cost_center,
    ),

    employeeCount: safeCount(
      department.directory_users,
    ),

    copilotAssigned,

    teamsPremiumAssigned,

    totalAssignments,

    activeCopilotUsers: safeCount(
      department.active_copilot_users,
    ),

    hasCopilot,

    hasTeamsPremium,

    hasBothProducts:
      hasBothPremiumProducts(
        hasCopilot,
        hasTeamsPremium,
      ),

    hasAnyPremium: hasAnyPremium(
      hasCopilot,
      hasTeamsPremium,
    ),

    products,
  };
}

/* =========================================
   09. Department Collection Mapping
   ========================================= */

export function mapDepartments(
  departments: readonly DepartmentSummary[],
): DepartmentViewModel[] {
  return departments.map(
    mapDepartment,
  );
}

/* =========================================
   10. Cost Centre KPI Calculation

   Assignment totals represent product
   assignments. One employee can hold
   multiple premium products.
   ========================================= */

export function mapCostCentreKpis(
  departments: readonly DepartmentViewModel[],
  snapshotDate: NullableString,
  reportingPeriod: ReportingPeriod,
): CostCentreKpis {
  const totalDepartments =
    departments.length;

  const copilotDepartments =
    departments.filter(
      (department) =>
        department.hasCopilot === true,
    ).length;

  const teamsPremiumDepartments =
    departments.filter(
      (department) =>
        department.hasTeamsPremium === true,
    ).length;

  const bothProductDepartments =
    departments.filter(
      (department) =>
        department.hasBothProducts === true,
    ).length;

  const anyPremiumDepartments =
    departments.filter(
      (department) =>
        department.hasAnyPremium === true,
    ).length;

  const noPremiumDepartments =
    departments.filter(
      (department) =>
        department.hasAnyPremium === false,
    ).length;

  const copilotAssignments =
    sumCompleteCounts(
      departments.map(
        (department) =>
          department.copilotAssigned,
      ),
    );

  const teamsPremiumAssignments =
    sumCompleteCounts(
      departments.map(
        (department) =>
          department.teamsPremiumAssigned,
      ),
    );

  const totalAssignments =
    sumCompleteCounts([
      copilotAssignments,
      teamsPremiumAssignments,
    ]);

  return {
    totalDepartments,

    copilotDepartments,

    teamsPremiumDepartments,

    bothProductDepartments,

    anyPremiumDepartments,

    noPremiumDepartments,

    copilotAssignments,

    teamsPremiumAssignments,

    totalAssignments,

    snapshotDate,

    reportingPeriod,
  };
}

/* =========================================
   11. Complete Cost Centres Dashboard
   ========================================= */

export function mapCostCentresOverview(
  response: CostCentresOverview,
): CostCentresDashboardData {
  const departments = mapDepartments(
    response.departments,
  );

  const kpis = mapCostCentreKpis(
    departments,
    response.snapshot_date,
    response.period_code,
  );

  return {
    kpis,

    departments,

    snapshotDate:
      response.snapshot_date,

    reportingPeriod:
      response.period_code,

    sourceLimitations:
      mapSourceLimitations(
        response.source_limitations,
      ),
  };
}

/* =========================================
   12. Employee View Model

   License assignment and recorded
   activity are independent metrics.
   ========================================= */

export function mapEmployee(
  employee: EmployeeUsage,
  period: ReportingPeriod,
): EmployeeViewModel {
  const displayName = cleanText(
    employee.display_name,
  );

  const copilotPaid = cleanBoolean(
    employee.copilot_paid,
  );

  const teamsPremium = cleanBoolean(
    employee.teams_premium,
  );

  const activeDays = getValidActiveDays(
    employee.active_days,
    period,
  );

  const totalPrompts = safeCount(
    employee.prompts_all_apps,
  );

  const activityStatus =
    getActivityStatus(
      activeDays,
      period,
    );

  const usageFrequency =
    getUsageFrequency(
      activeDays,
      period,
    );

  const activityPercentage =
    calculateActivityPercentage(
      activeDays,
      period,
    );

  const averagePromptsPerActiveDay =
    calculatePromptsPerActiveDay(
      totalPrompts,
      activeDays,
    );

  return {

    employeeId: employee.employee_id ?? null,

    displayName,

    initials:
      getEmployeeInitials(displayName),

    copilotPaid:
      getLicenseStatus(copilotPaid),

    teamsPremium:
      getLicenseStatus(teamsPremium),

    hasAnyPremium:
      hasAnyPremium(
        copilotPaid,
        teamsPremium,
      ),

    hasBothProducts:
      hasBothPremiumProducts(
        copilotPaid,
        teamsPremium,
      ),

    activeDays,

    totalPrompts,

    lastActivityDate: cleanText(
      employee.last_activity_date,
    ),

    activityStatus,

    usageFrequency,

    activityPercentage,

    averagePromptsPerActiveDay,

    reportingPeriod: period,

    activityAvailable:
      activeDays !== null,
  };
}

/* =========================================
   13. Employee Collection Mapping

   Employees with identical display names
   are preserved as separate records.
   ========================================= */

export function mapEmployees(
  employees: readonly EmployeeUsage[],
  period: ReportingPeriod,
): EmployeeViewModel[] {
  return employees.map(
    (employee) =>
      mapEmployee(
        employee,
        period,
      ),
  );
}

/* =========================================
   14. Employee Summary Calculation
   ========================================= */

export function mapEmployeeSummary(
  employees: readonly EmployeeViewModel[],
  reportRefreshDate: NullableString,
): EmployeeSummary {
  const totalEmployees =
    employees.length;

  const copilotPaidEmployees =
    employees.filter(
      (employee) =>
        employee.copilotPaid === "assigned",
    ).length;

  const teamsPremiumEmployees =
    employees.filter(
      (employee) =>
        employee.teamsPremium === "assigned",
    ).length;

  const employeesWithBothProducts =
    employees.filter(
      (employee) =>
        employee.hasBothProducts === true,
    ).length;

  const employeesWithAnyPremium =
    employees.filter(
      (employee) =>
        employee.hasAnyPremium === true,
    ).length;

  const employeesWithoutPremium =
    employees.filter(
      (employee) =>
        employee.hasAnyPremium === false,
    ).length;

  const employeesWithUnknownLicenses =
    employees.filter(
      (employee) =>
        employee.copilotPaid ===
          "unavailable" ||
        employee.teamsPremium ===
          "unavailable",
    ).length;

  const activeEmployees =
    employees.filter(
      (employee) =>
        employee.activityStatus === "active",
    ).length;

  const inactiveEmployees =
    employees.filter(
      (employee) =>
        employee.activityStatus === "inactive",
    ).length;

  const unavailableEmployees =
    employees.filter(
      (employee) =>
        employee.activityStatus ===
        "unavailable",
    ).length;

  const activityCoveragePercentage =
    calculateActivityCoverage(
      employees,
    );

  const activityRateAmongReported =
    calculateReportedActivityRate(
      employees,
    );

  const reportedPrompts =
    sumAvailableCounts(
      employees.map(
        (employee) =>
          employee.totalPrompts,
      ),
    );

  const averageActiveDays =
    calculateAverage(
      employees.map(
        (employee) =>
          employee.activeDays,
      ),
    );

  return {
    totalEmployees,

    copilotPaidEmployees,

    teamsPremiumEmployees,

    employeesWithBothProducts,

    employeesWithAnyPremium,

    employeesWithoutPremium,

    employeesWithUnknownLicenses,

    activeEmployees,

    inactiveEmployees,

    unavailableEmployees,

    activityCoveragePercentage,

    activityRateAmongReported,

    reportedPrompts,

    averageActiveDays,

    reportRefreshDate,
  };
}

/* =========================================
   15. Complete Employee Directory
   ========================================= */

export function mapDepartmentEmployees(
  response: DepartmentEmployees,
): EmployeeDirectoryData {
  const employees = mapEmployees(
    response.employees,
    response.period_code,
  );

  const summary = mapEmployeeSummary(
    employees,
    response.report_refresh_date,
  );

  return {
    departmentId:
      response.department_id,

    reportingPeriod:
      response.period_code,

    reportRefreshDate:
      response.report_refresh_date,

    employees,

    summary,

    sourceLimitations:
      mapSourceLimitations(
        response.source_limitations,
      ),
  };
}

/* =========================================
   16. Usage Frequency Distribution
   ========================================= */

export function getUsageFrequencyDistribution(
  employees: readonly EmployeeViewModel[],
) {
  return {
    veryHigh: employees.filter(
      (employee) =>
        employee.usageFrequency ===
        "very_high",
    ).length,

    high: employees.filter(
      (employee) =>
        employee.usageFrequency === "high",
    ).length,

    moderate: employees.filter(
      (employee) =>
        employee.usageFrequency ===
        "moderate",
    ).length,

    low: employees.filter(
      (employee) =>
        employee.usageFrequency === "low",
    ).length,

    inactive: employees.filter(
      (employee) =>
        employee.usageFrequency ===
        "inactive",
    ).length,

    unavailable: employees.filter(
      (employee) =>
        employee.usageFrequency ===
        "unavailable",
    ).length,
  };
}

/* =========================================
   17. Premium License Distribution
   ========================================= */

export function getPremiumLicenseDistribution(
  employees: readonly EmployeeViewModel[],
) {
  return {
    copilotOnly: employees.filter(
      (employee) =>
        employee.copilotPaid ===
          "assigned" &&
        employee.teamsPremium ===
          "not_assigned",
    ).length,

    teamsOnly: employees.filter(
      (employee) =>
        employee.teamsPremium ===
          "assigned" &&
        employee.copilotPaid ===
          "not_assigned",
    ).length,

    bothProducts: employees.filter(
      (employee) =>
        employee.hasBothProducts === true,
    ).length,

    noPremium: employees.filter(
      (employee) =>
        employee.hasAnyPremium === false,
    ).length,

    incompleteLicenseData:
      employees.filter(
        (employee) =>
          employee.copilotPaid ===
            "unavailable" ||
          employee.teamsPremium ===
            "unavailable",
      ).length,
  };
}

/* =========================================
   18. Department Lookup
   ========================================= */

export function findDepartmentById(
  departments: readonly DepartmentViewModel[],
  departmentId: number,
): DepartmentViewModel | null {
  return (
    departments.find(
      (department) =>
        department.id === departmentId,
    ) ?? null
  );
}