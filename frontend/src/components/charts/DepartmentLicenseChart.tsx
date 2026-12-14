
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList,
  ResponsiveContainer,
} from "recharts";

import type {
  DepartmentLicenseItem,
} from "../../types/department.types";

/* =========================================
   AI Usage Pulse - Department License Chart

   Supports existing illustrative charts
   and validated backend license inventory.

   Inventory mode provides:
   - Horizontal grouped bars.
   - Scrollable department list.
   - Positive assignment filtering.
   - Dynamic chart height.
   - Missing value preservation.
   - Protected and administrator inventory.
   ========================================= */

/* =========================================
   SECTION 01 - Chart Data Contracts
   ========================================= */

export interface DepartmentLicenseInventoryItem {
  readonly departmentId: number;

  readonly department: string;

  readonly paidCopilotAssigned: number | null;

  readonly teamsPremiumAssigned: number | null;
}

interface LegacyDepartmentLicenseChartProps {
  readonly inventoryMode?: false;

  readonly data: DepartmentLicenseItem[];

  readonly isIllustrative?: boolean;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

interface InventoryDepartmentLicenseChartProps {
  readonly inventoryMode: true;

  readonly productMode?:
    | "combined"
    | "paid_copilot"
    | "teams_premium";

  readonly data:
    readonly DepartmentLicenseInventoryItem[];

  readonly snapshotDate?: string | null;

  readonly detailedInventory?: boolean;

  readonly isIllustrative?: false;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

type DepartmentLicenseChartProps =
  | LegacyDepartmentLicenseChartProps
  | InventoryDepartmentLicenseChartProps;

interface DepartmentLicenseChartRow {
  readonly department: string;

  readonly assigned?: number;

  readonly active?: number;

  readonly paidCopilotAssigned?: number | null;

  readonly teamsPremiumAssigned?: number | null;
}

/* =========================================
   SECTION 02 - Chart Configuration
   ========================================= */

const CHART_ROW_HEIGHT = 48;

const MINIMUM_CHART_HEIGHT = 200;

const MAXIMUM_VIEWPORT_HEIGHT = 320;

const PAID_COPILOT_COLOR = "#2563EB";

const TEAMS_PREMIUM_COLOR = "#0D9488";

const numberFormatter =
  new Intl.NumberFormat("en-US");

/* =========================================
   SECTION 03 - Number Validation
   ========================================= */

function isValidCount(
  value: number | null,
): boolean {
  return (
    value === null ||
    (
      Number.isSafeInteger(value) &&
      value >= 0
    )
  );
}

function hasPositiveAssignments(
  item: DepartmentLicenseInventoryItem,
): boolean {
  return (
    (
      item.paidCopilotAssigned !== null &&
      item.paidCopilotAssigned > 0
    ) ||
    (
      item.teamsPremiumAssigned !== null &&
      item.teamsPremiumAssigned > 0
    )
  );
}

function formatTooltipValue(
  value: unknown,
): string {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return "Unavailable";
  }

  return numberFormatter.format(value);
}

/* =========================================
   SECTION 04 - Snapshot Date Formatting
   ========================================= */

function formatSnapshotDate(
  value: string | null | undefined,
): string | null {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(date);
}

/* =========================================
   SECTION 05 - Inventory Row Validation
   ========================================= */

function isValidInventoryItem(
  item: DepartmentLicenseInventoryItem,
): boolean {
  return (
    Number.isSafeInteger(
      item.departmentId,
    ) &&
    item.departmentId > 0 &&
    item.department.trim().length > 0 &&
    isValidCount(
      item.paidCopilotAssigned,
    ) &&
    isValidCount(
      item.teamsPremiumAssigned,
    )
  );
}

/* =========================================
   SECTION 06 - Department Ordering

   Missing counts remain null.

   Zero substitution is used only for
   ordering, not for displayed metrics.
   ========================================= */

function compareInventoryItems(
  left: DepartmentLicenseInventoryItem,
  right: DepartmentLicenseInventoryItem,
): number {
  const leftTotal =
    (left.paidCopilotAssigned ?? 0) +
    (left.teamsPremiumAssigned ?? 0);

  const rightTotal =
    (right.paidCopilotAssigned ?? 0) +
    (right.teamsPremiumAssigned ?? 0);

  return (
    rightTotal - leftTotal ||
    left.department.localeCompare(
      right.department,
      "en",
    ) ||
    left.departmentId -
      right.departmentId
  );
}

/* =========================================
   SECTION 07 - Department Label Formatting
   ========================================= */

interface DepartmentLabelProps {
  readonly x?: number;
  readonly y?: number;
  readonly payload?: {
    readonly value?: string;
  };
}

function DepartmentLabel({
  x = 0,
  y = 0,
  payload,
}: DepartmentLabelProps) {
  const label = String(payload?.value ?? "").trim();

  return (
    <foreignObject
      x={x - 212}
      y={y - 22}
      width={208}
      height={44}
    >
      <div
        title={label}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          height: "100%",
          width: "100%",
          paddingRight: "4px",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: 500,
            lineHeight: "14px",
            color: "#1E293B",
            textAlign: "right",
            overflowWrap: "anywhere",
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {label}
        </span>
      </div>
    </foreignObject>
  );
}

/* =========================================
   SECTION 08 - Main Chart Component
   ========================================= */

export default function DepartmentLicenseChart(
  props: DepartmentLicenseChartProps,
) {
  const {
    isIllustrative = false,

    isLoading = false,

    unavailableReason =
      "No department license data available.",
  } = props;

  const inventoryMode =
    props.inventoryMode === true;

  const productMode =
    props.inventoryMode === true
      ? props.productMode ?? "combined"
      : "combined";

  const isTeamsPremiumMode =
    productMode === "teams_premium";

  const showPaidCopilot =
    productMode !== "teams_premium";

  const showTeamsPremium =
    productMode !== "paid_copilot";

  const chartTitle =
    productMode === "paid_copilot"
      ? "Department-wise Copilot License Allocation"
      : productMode === "teams_premium"
        ? "Department-wise Teams Premium License Allocation"
        : "Department-wise License Allocation";

  const detailedInventory =
    props.inventoryMode === true &&
    props.detailedInventory === true;

  const snapshotDate =
    props.inventoryMode === true
      ? formatSnapshotDate(
          props.snapshotDate,
        )
      : null;

  const inventoryData =
    props.inventoryMode === true
      ? props.data
      : [];

  /* =======================================
     Validate Inventory Records
     ======================================= */

  const hasInvalidInventory =
    inventoryData.some(
      (item) =>
        !isValidInventoryItem(item),
    );

  const hasDuplicateDepartments =
    new Set(
      inventoryData.map(
        (item) => item.departmentId,
      ),
    ).size !== inventoryData.length;

  const hasDuplicateDepartmentNames =
    new Set(
      inventoryData.map(
        (item) => item.department.trim(),
      ),
    ).size !== inventoryData.length;

  const hasInvalidRecords =
    hasInvalidInventory ||
    hasDuplicateDepartments ||
    hasDuplicateDepartmentNames;

  /* =======================================
     Filter Positive License Assignments

     Departments with only zero or missing
     assignments are excluded.

     Null values remain unavailable.
     ======================================= */

  const validInventory =
    hasInvalidRecords
      ? []
      : inventoryData
          .filter((item) => {
            if (productMode === "combined") {
              return hasPositiveAssignments(item);
            }

            const assigned =
              productMode === "paid_copilot"
                ? item.paidCopilotAssigned
                : item.teamsPremiumAssigned;

            return assigned !== null && assigned > 0;
          })
          .sort((left, right) => {
            if (productMode === "combined") {
              return compareInventoryItems(left, right);
            }

            const leftCount =
              productMode === "paid_copilot"
                ? left.paidCopilotAssigned
                : left.teamsPremiumAssigned;

            const rightCount =
              productMode === "paid_copilot"
                ? right.paidCopilotAssigned
                : right.teamsPremiumAssigned;

            return (
              (rightCount ?? 0) - (leftCount ?? 0) ||
              left.department.localeCompare(
                right.department,
                "en",
              ) ||
              left.departmentId - right.departmentId
            );
          });

  /* =======================================
     Prepare Chart Rows
     ======================================= */

  const chartData: DepartmentLicenseChartRow[] =
    props.inventoryMode === true
      ? validInventory.map((item) => ({
          department: item.department,

          paidCopilotAssigned:
            item.paidCopilotAssigned,

          teamsPremiumAssigned:
            item.teamsPremiumAssigned,
        }))
      : props.data.map((item) => ({
          department: item.department,

          assigned: item.assigned,

          active: item.active,
        }));

  /* =======================================
     Missing Inventory Detection
     ======================================= */

  const hasMissingInventory =
    inventoryMode &&
    inventoryData.some(
      (item) =>
        (showPaidCopilot &&
          item.paidCopilotAssigned === null) ||
        (showTeamsPremium &&
          item.teamsPremiumAssigned === null),
    );

  const excludedDepartmentCount =
    inventoryMode && !hasInvalidRecords
      ? inventoryData.length -
        validInventory.length
      : 0;

  /* =======================================
     Dynamic Chart Dimensions

     All departments remain accessible.

     The viewport stays compact while
     the internal chart grows vertically.
     ======================================= */

  const chartHeight =
    inventoryMode
      ? Math.max(
          MINIMUM_CHART_HEIGHT,

          chartData.length *
            (isTeamsPremiumMode ? 44 : CHART_ROW_HEIGHT) + 45,
        )
      : 244;

  const viewportHeight =
    inventoryMode
      ? Math.min(
          chartHeight,
          isTeamsPremiumMode ? 350 : MAXIMUM_VIEWPORT_HEIGHT,
        )
      : 244;

  const isScrollable =
    inventoryMode &&
    chartHeight > viewportHeight;

  const emptyMessage =
    hasInvalidRecords
      ? "Department license inventory contains inconsistent records."
      : unavailableReason;

  /* =======================================
     Render Chart
     ======================================= */

  return (
    <section
      aria-label={chartTitle}
      aria-busy={isLoading}
      className="
        relative flex min-h-[340px]
        w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-blue-200
        hover:shadow-[0_4px_24px_rgba(37,99,235,0.10)]
        motion-reduce:transition-none
      "
    >
      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-2 flex shrink-0 flex-wrap
          items-start justify-between gap-2
        "
      >
        <div className="min-w-0">
          <h2
            className="
              text-base font-bold
              text-slate-900
            "
          >
            {chartTitle}
          </h2>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            {inventoryMode
              ? productMode === "paid_copilot"
                ? "Assigned Paid Copilot licenses by department"
                : productMode === "teams_premium"
                  ? "Assigned Teams Premium licenses by department"
                  : "Assigned license seats by department and product"
              : "Assigned vs. active licenses by department"}
          </p>

          {inventoryMode &&
            snapshotDate && (
              <p
                className="
                  mt-1 text-[10px]
                  text-slate-500
                "
              >
                Inventory as of{" "}
                {snapshotDate}
              </p>
            )}

          {inventoryMode &&
            detailedInventory && (
              <p
                className="
                  mt-1 text-[10px]
                  font-medium text-slate-600
                "
              >
                Detailed administrator inventory
              </p>
            )}
        </div>

        {!inventoryMode &&
          isIllustrative && (
            <span
              className="
                rounded-md border
                border-amber-200
                bg-amber-50 px-2 py-1
                text-[10px] font-medium
                text-amber-700
              "
            >
              Illustrative
            </span>
          )}
      </div>

      {/* =================================
          Department Count and Legend

          Legend remains visible while
          scrolling through departments.
          ================================= */}

      {inventoryMode &&
        !isLoading &&
        chartData.length > 0 && (
          <div
            className="
              mb-2 flex shrink-0 flex-wrap
              items-center justify-between
              gap-x-3 gap-y-2
            "
          >
            <span
              className="
                text-[11px] font-medium
                text-slate-600
              "
            >
              {numberFormatter.format(
                chartData.length,
              )}{" "}
              {chartData.length === 1
                ? "department"
                : "departments"}
            </span>

            <div
              className="
                flex flex-wrap items-center
                gap-x-3 gap-y-1
              "
            >
              {showPaidCopilot && (
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]"
                  />
                  <span className="text-[10px] text-slate-600">
                    Paid Copilot
                  </span>
                </div>
              )}

              {showTeamsPremium && (
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-sm bg-[#0D9488]"
                  />
                  <span className="text-[10px] text-slate-600">
                    Teams Premium
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

      {/* =================================
          Loading State
          ================================= */}

      {isLoading ? (
        <div
          role="status"
          className="
            flex min-h-[220px]
            items-center justify-center
            px-4 text-center text-sm
            text-slate-500
          "
        >
          Loading department license inventory...
        </div>
      ) : chartData.length === 0 ? (

        /* =================================
            Empty State
            ================================= */

        <div
          role="status"
          className="
            flex min-h-[220px]
            items-center justify-center
            px-4 text-center text-sm
            text-slate-500
          "
        >
          {emptyMessage}
        </div>

      ) : inventoryMode ? (

        /* =================================
            Scrollable Horizontal Inventory
            ================================= */

        <div
          role="region"
          aria-label="Department license assignment chart"
          tabIndex={isScrollable ? 0 : undefined}
          className="
            relative w-full min-w-0
            shrink-0 overflow-y-auto
            overflow-x-hidden
            rounded-md pr-1
            focus-visible:outline
            focus-visible:outline-2
            focus-visible:outline-blue-500
          "
          style={{
            height: viewportHeight,

            scrollbarWidth: "thin",
            scrollbarGutter: "stable",
            overscrollBehaviorY: "contain",
          }}
        >
          <div
            className="w-full min-w-0"
            style={{
              height: chartHeight,
            }}
          >
            <ResponsiveContainer
              width="100%"
              height={chartHeight}
              minWidth={0}
            >
              <BarChart
                layout="vertical"
                data={chartData}
                barGap={3}
                barCategoryGap="25%"
                margin={{
                  top: 5,
                  right: isTeamsPremiumMode ? 55 : 15,
                  left: 0,
                  bottom: 8,
                }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  domain={[0, "auto"]}
                  tick={{
                    fontSize: 10,
                    fill: "#64748B",
                  }}
                  axisLine={{
                    stroke: "#CBD5E1",
                  }}
                  tickLine={false}
                  tickMargin={6}
                  height={28}
                />

                <YAxis
                  type="category"
                  dataKey="department"
                  width={220}
                  interval={0}
                  tick={<DepartmentLabel />}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                />

                <Tooltip
                  filterNull={false}
                  cursor={{
                    fill: "#F1F5F9",
                  }}
                  contentStyle={{
                    borderRadius: "8px",

                    border:
                      "1px solid #D7E0ED",

                    fontSize: "12px",

                    maxWidth: "260px",

                    whiteSpace: "normal",
                  }}
                  formatter={
                    formatTooltipValue
                  }
                  labelStyle={{
                    fontWeight: 600,

                    color: "#0F172A",
                  }}
                  isAnimationActive={false}
                />

                {showPaidCopilot && (
                  <Bar
                    dataKey="paidCopilotAssigned"
                    name="Paid Copilot"
                    fill={PAID_COPILOT_COLOR}
                    radius={[0, 4, 4, 0]}
                    maxBarSize={
                      productMode === "combined" ? 12 : 18
                    }
                    isAnimationActive={false}
                  />
                )}

                {showTeamsPremium && (
                  <Bar
                    dataKey="teamsPremiumAssigned"
                    name="Teams Premium"
                    fill={TEAMS_PREMIUM_COLOR}
                    radius={[0, 4, 4, 0]}
                    maxBarSize={
                      productMode === "combined"
                        ? 12
                        : isTeamsPremiumMode
                          ? 20
                          : 18
                    }
                    isAnimationActive={false}
                  >
                    {isTeamsPremiumMode && (
                      <LabelList
                        dataKey="teamsPremiumAssigned"
                        position="right"
                        offset={8}
                        fontSize={12}
                        fontWeight={600}
                        fill="#0F766E"
                        formatter={(value) =>
                          formatTooltipValue(value)
                        }
                      />
                    )}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      ) : (

        /* =================================
            Existing Legacy Vertical Chart
            ================================= */

        <div
          className="
            h-[244px] w-full
            min-w-0 shrink-0
          "
        >
          <ResponsiveContainer
            width="100%"
            height={244}
            minWidth={0}
          >
            <BarChart
              data={chartData}
              barGap={4}
              barCategoryGap="20%"
              margin={{
                top: 5,
                right: 8,
                left: 0,
                bottom: 5,
              }}
            >
              <CartesianGrid
                vertical={false}
                stroke="#E2E8F0"
              />

              <XAxis
                dataKey="department"
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={5}
              />

              <YAxis
                allowDecimals={false}
                domain={[0, "auto"]}
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                axisLine={false}
                tickLine={false}
                width={35}
              />

              <Tooltip
                filterNull={false}
                cursor={{
                  fill: "#F1F5F9",
                }}
                contentStyle={{
                  borderRadius: "8px",

                  border:
                    "1px solid #D7E0ED",

                  fontSize: "12px",
                }}
                formatter={
                  formatTooltipValue
                }
              />

              <Legend
                verticalAlign="top"
                align="right"
                iconType="square"
                iconSize={9}
                wrapperStyle={{
                  fontSize: "11px",

                  paddingBottom: "12px",
                }}
              />

              <Bar
                dataKey="assigned"
                name="Assigned"
                fill={PAID_COPILOT_COLOR}
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                animationDuration={700}
              />

              <Bar
                dataKey="active"
                name="Active"
                fill={TEAMS_PREMIUM_COLOR}
                radius={[4, 4, 0, 0]}
                maxBarSize={30}
                animationDuration={700}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* =================================
          Inventory Information
          ================================= */}

      {inventoryMode &&
        !isLoading &&
        chartData.length > 0 && (
          <div
            className="
              mt-3 shrink-0 space-y-1
              border-t border-slate-100
              pt-3
            "
          >
            {isScrollable && (
              <p
                className="
                  text-[10px]
                  font-medium text-slate-500
                "
              >
                Scroll to view all{" "}
                {numberFormatter.format(
                  chartData.length,
                )}{" "}
                departments.
              </p>
            )}

            {excludedDepartmentCount > 0 && (
              <p
                className="
                  text-[10px]
                  leading-relaxed
                  text-slate-500
                "
              >
                {numberFormatter.format(
                  excludedDepartmentCount,
                )}{" "}
                departments without available
                positive category totals are
                excluded.
              </p>
            )}

            {hasMissingInventory && (
              <p
                className="
                  text-[10px]
                  leading-relaxed
                  text-amber-700
                "
              >
                Some department or product
                values are unavailable or
                withheld. Missing values do
                not represent zero assignments.
              </p>
            )}

            <p
              className="
                text-[10px] leading-relaxed
                text-slate-500
              "
            >
              Assigned license seats do not
              represent active or unique
              employees. An employee may hold
              multiple licenses.
            </p>

            {detailedInventory && (
              <p
                className="
                  text-[10px] leading-relaxed
                  text-slate-500
                "
              >
                Restricted administrator
                inventory. Small department
                counts may carry indirect
                identification risks.
              </p>
            )}
          </div>
        )}
    </section>
  );
}

/* =========================================
   Security and Data Integrity Notes

   - No automatic mock data fallback.
   - No employee-level information.
   - No assumed active license counts.
   - No conversion of null into zero.
   - No negative license assignments.
   - Duplicate department IDs rejected.
   - Duplicate department names rejected.
   - Invalid inventory records rejected.
   - Existing legacy chart contract retained.
   - Snapshot dates formatted using UTC.
   - Privacy-withheld values remain unavailable.
   - Departments with positive available
     assignments are displayed.
   - No arbitrary department display limit.
   - Scrollable chart supports larger
     department inventories.
   - Detailed inventory indicator does not
     grant administrator access.

   Backend privacy controls remain the
   authoritative data release boundary.
   ========================================= */
