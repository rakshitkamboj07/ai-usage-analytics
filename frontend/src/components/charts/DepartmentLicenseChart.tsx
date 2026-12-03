
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import type {
  DepartmentLicenseItem,
} from "../../types/department.types";

/* =========================================
   AI Usage Pulse - Department License Chart

   Supports existing illustrative charts
   and validated backend license inventory.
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

  readonly data:
    readonly DepartmentLicenseInventoryItem[];

  readonly snapshotDate?: string | null;

  readonly isIllustrative?: false;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

type DepartmentLicenseChartProps =
  | LegacyDepartmentLicenseChartProps
  | InventoryDepartmentLicenseChartProps;

/* =========================================
   SECTION 02 - Number Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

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

/* =========================================
   SECTION 03 - Snapshot Date Formatting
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
   SECTION 04 - Inventory Row Validation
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
   SECTION 05 - Main Chart Component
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

  /*
   * Reject inconsistent inventory instead
   * of displaying misleading partial totals.
   */

  const validInventory =
    hasInvalidInventory ||
    hasDuplicateDepartments
      ? []
      : inventoryData.filter(
          (item) =>
            item.paidCopilotAssigned !== null ||
            item.teamsPremiumAssigned !== null,
        );

  interface DepartmentLicenseChartRow {
    readonly department: string;
    readonly assigned?: number;
    readonly active?: number;
    readonly paidCopilotAssigned?: number | null;
    readonly teamsPremiumAssigned?: number | null;
  }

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

  const hasMissingInventory =
    inventoryMode &&
    (
      validInventory.length !==
        inventoryData.length ||
      validInventory.some(
        (item) =>
          item.paidCopilotAssigned === null ||
          item.teamsPremiumAssigned === null,
      )
    );

  const emptyMessage =
    hasInvalidInventory ||
    hasDuplicateDepartments
      ? "Department license inventory contains inconsistent records."
      : unavailableReason;

  return (
    <section
      aria-label="Department-wise License Allocation"
      aria-busy={isLoading}
      className="
        flex h-full min-h-[340px]
        min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 shadow-sm
      "
    >
      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-2
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-bold
              text-slate-900
            "
          >
            Department-wise License Allocation
          </h2>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            {inventoryMode
              ? "Assigned license seats by department and product"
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
          Dynamic Grouped Bar Chart
          ================================= */}

      <div
        className="
          h-[244px] w-full min-w-0
        "
      >
        {isLoading ? (
          <div
            role="status"
            className="
              flex h-full items-center
              justify-center px-4
              text-center text-sm
              text-slate-500
            "
          >
            Loading department license inventory...
          </div>
        ) : chartData.length === 0 ? (
          <div
            role="status"
            className="
              flex h-full items-center
              justify-center px-4
              text-center text-sm
              text-slate-500
            "
          >
            {emptyMessage}
          </div>
        ) : (
          <ResponsiveContainer
            width="100%"
            height="100%"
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
                formatter={(value) => {
                  if (
                    typeof value !== "number" ||
                    !Number.isSafeInteger(value) ||
                    value < 0
                  ) {
                    return "Unavailable";
                  }

                  return numberFormatter.format(
                    value,
                  );
                }}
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

              {inventoryMode ? (
                <>
                  <Bar
                    dataKey="paidCopilotAssigned"
                    name="Paid Copilot"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    isAnimationActive={false}
                  />

                  <Bar
                    dataKey="teamsPremiumAssigned"
                    name="Teams Premium"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    isAnimationActive={false}
                  />
                </>
              ) : (
                <>
                  <Bar
                    dataKey="assigned"
                    name="Assigned"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    animationDuration={700}
                  />

                  <Bar
                    dataKey="active"
                    name="Active"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                    animationDuration={700}
                  />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* =================================
          Missing Inventory Explanation
          ================================= */}

      {inventoryMode &&
        !isLoading &&
        chartData.length > 0 &&
        hasMissingInventory && (
          <p
            className="
              mt-2 text-[10px]
              leading-relaxed
              text-amber-700
            "
          >
            Some department or product values
            are unavailable or withheld.
            Missing values do not represent
            zero assignments.
          </p>
        )}

      {/* =================================
          Inventory Interpretation
          ================================= */}

      {inventoryMode &&
        !isLoading &&
        chartData.length > 0 && (
          <p
            className="
              mt-auto pt-3
              text-[10px] leading-relaxed
              text-slate-500
            "
          >
            Assigned license seats do not
            represent active or unique employees.
            An employee may hold multiple licenses.
            Only available aggregate records
            are displayed.
          </p>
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
   - Invalid inventory records rejected.
   - Existing legacy chart contract retained.
   - Snapshot dates formatted using UTC.
   - Privacy-withheld values remain unavailable.

   Backend privacy controls remain the
   authoritative data release boundary.
   ========================================= */
