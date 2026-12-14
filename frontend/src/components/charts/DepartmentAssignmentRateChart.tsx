
import { BarChart3 } from "lucide-react";

import type {
  DepartmentAssignmentRateData,
} from "../../features/dashboard/dashboard.charts.mapper";

/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface DepartmentAssignmentRateChartProps {
  readonly report: DepartmentAssignmentRateData;
  readonly isLoading?: boolean;
  readonly variant?: "default" | "teams_premium";
}

/* =========================================
   SECTION 02 - Formatting Helpers
   ========================================= */

const percentageFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 1,
  },
);

const numberFormatter =
  new Intl.NumberFormat("en-US");

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* =========================================
   SECTION 03 - Main Chart Component
   ========================================= */

export default function DepartmentAssignmentRateChart({
  report,
  isLoading = false,
  variant = "default",
}: DepartmentAssignmentRateChartProps) {

  const isTeamsPremium =
    variant === "teams_premium";

  const hasData =
    !isLoading &&
    report.unavailableReason === null &&
    report.snapshotDate !== null &&
    report.items.length > 0 &&
    report.items.every(
      (item) =>
        Number.isFinite(item.assignmentPercent) &&
        item.assignmentPercent >= 0 &&
        item.assignmentPercent <= 100,
    );

  /* Preserve existing data and sorting
     for other dashboards. */

  const items = isTeamsPremium
    ? [...report.items].sort(
        (left, right) =>
          right.assignmentPercent -
            left.assignmentPercent ||
          left.department.localeCompare(
            right.department,
            "en",
          ) ||
          left.departmentId - right.departmentId ||
          left.toolId - right.toolId,
      )
    : report.items;

  /* =======================================
     SECTION 04 - Chart Layout
     ======================================= */

  return (
    <section
      aria-label="Department License Assignment Rate"
      aria-busy={isLoading}
      className={
        isTeamsPremium
          ? `
            @container flex w-full min-w-0
            flex-col rounded-xl
            border border-[#D7E0ED]
            bg-white p-4
            shadow-[0_2px_5px_rgba(15,23,42,0.05)]
            transition-[border-color,box-shadow]
            duration-300
            hover:border-violet-200
            hover:shadow-[0_4px_16px_rgba(124,58,237,0.06)]
            motion-reduce:transition-none
          `
          : `
            flex h-full min-h-[340px] min-w-0
            flex-col rounded-xl border
            border-[#E2E8F0] bg-white
            p-5 shadow-sm
          `
      }
    >

      {/* Chart Heading */}

      <header className={
        isTeamsPremium ? "mb-3" : "mb-5"
      }>

        <h3 className={
          isTeamsPremium
            ? "text-[15px] font-bold text-slate-900"
            : `
              text-[15px] font-semibold
              tracking-tight text-[#0F172A]
            `
        }>
          Department License Assignment Rate
        </h3>

        <p className="
          mt-1 text-xs leading-relaxed
          text-slate-500
        ">
          License assignment across eligible
          department directory users
        </p>

        {hasData && (
          <p className="
            mt-2 text-[11px] text-slate-500
          ">
            Snapshot:{" "}
            {report.snapshotDate !== null
              ? isTeamsPremium
                ? formatDate(report.snapshotDate)
                : report.snapshotDate
              : "Unavailable"}
          </p>
        )}

      </header>

      {/* =================================
          SECTION 05 - Chart Content
          ================================= */}

      {hasData ? (

        <>

          {isTeamsPremium ? (

            /* =============================
               Teams Premium Compact Layout
               ============================= */

            <>

              <div className="
                mb-2 flex flex-wrap items-center
                justify-between gap-2
                text-[11px] text-slate-500
              ">

                <span>
                  {numberFormatter.format(items.length)}
                  {" "}
                  {items.length === 1
                    ? "assignment record"
                    : "assignment records"}
                </span>

                <span>
                  Sorted by assignment rate
                </span>

              </div>

              {/* Column Headings */}

              <div className="
                hidden items-center gap-4
                rounded-t-lg border
                border-slate-100 bg-slate-50
                px-3 py-2.5
                text-[11px] font-semibold
                text-slate-600
                @min-[600px]:grid
                @min-[600px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_64px]
              ">

                <span>Department / Product</span>

                <span>Assignment Rate</span>

                <span className="text-right">
                  Rate
                </span>

              </div>

              {/* Scrollable Assignment Records */}

              <div
                role="region"
                aria-label="Department assignment rates"
                tabIndex={0}
                className="
                  max-h-[350px] min-w-0
                  divide-y divide-slate-100
                  overflow-y-auto
                  rounded-b-lg border
                  border-slate-100
                  [scrollbar-width:thin]
                  focus-visible:outline-2
                  focus-visible:outline-blue-600
                "
                style={{
                  scrollbarGutter: "stable",
                  overscrollBehaviorY: "contain",
                }}
              >

                {items.map((item) => {

                  const percentage =
                    percentageFormatter.format(
                      item.assignmentPercent,
                    );

                  const productName =
                    item.toolName.replace(/_/g, " ");

                  return (

                    <div
                      key={`${item.departmentId}-${item.toolId}`}
                      className="
                        grid min-w-0
                        grid-cols-[minmax(0,1fr)_64px]
                        items-center gap-x-4 gap-y-2
                        px-3 py-2.5
                        transition-colors
                        hover:bg-slate-50
                        motion-reduce:transition-none
                        @min-[600px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_64px]
                      "
                    >

                      {/* Department and Product */}

                      <div className="min-w-0">

                        <p
                          title={item.department}
                          className="
                            break-words text-xs
                            font-semibold
                            leading-relaxed
                            text-slate-700
                          "
                        >
                          {item.department}
                        </p>

                        <p className="
                          mt-0.5 break-words
                          text-[11px] leading-relaxed
                          text-slate-500
                        ">
                          {productName}
                        </p>

                      </div>

                      {/* Assignment Progress Bar */}

                      <div
                        role="img"
                        aria-label={
                          `${item.department}, ` +
                          `${productName}: ` +
                          `${percentage}% assigned`
                        }
                        title={`${percentage}% assigned`}
                        className="
                          col-span-2 row-start-2
                          h-3 w-full overflow-hidden
                          rounded-full bg-slate-100
                          @min-[600px]:col-span-1
                          @min-[600px]:col-start-2
                          @min-[600px]:row-start-1
                        "
                      >

                        <div
                          className="
                            h-full rounded-full
                            bg-[#2563EB]
                            transition-[width]
                            duration-500 ease-out
                            motion-reduce:transition-none
                          "
                          style={{
                            width:
                              `${item.assignmentPercent}%`,
                          }}
                        />

                      </div>

                      {/* Exact Percentage */}

                      <span className="
                        col-start-2 row-start-1
                        text-right text-sm
                        font-semibold tabular-nums
                        text-blue-700
                        @min-[600px]:col-start-3
                      ">
                        {percentage}%
                      </span>

                    </div>

                  );

                })}

              </div>

              {/* Reporting Footer */}

              <footer className="
                mt-3 space-y-1
                border-t border-slate-100
                pt-3 text-[11px]
                leading-relaxed text-slate-500
              ">

                <p>
                  Scroll to view all{" "}
                  {numberFormatter.format(items.length)}
                  {" assignment records."}
                </p>

                <p>
                  Assignment rates are calculated
                  separately for each license SKU.
                  They represent license assignment,
                  not active employee usage.
                </p>

              </footer>

            </>

          ) : (

            /* =============================
               Existing Default Layout
               ============================= */

            <>

              <div className="
                max-h-[360px] min-h-0 flex-1
                space-y-5 overflow-y-auto
                pr-2 [scrollbar-width:thin]
              ">

                {items.map((item) => {

                  const percentage =
                    percentageFormatter.format(
                      item.assignmentPercent,
                    );

                  return (

                    <div
                      key={`${item.departmentId}-${item.toolId}`}
                      className="min-w-0 space-y-2"
                    >

                      <div className="
                        flex items-start
                        justify-between gap-3
                      ">

                        <div className="min-w-0">

                          <p className="
                            break-words text-xs
                            font-semibold
                            text-slate-700
                          ">
                            {item.department}
                          </p>

                          <p className="
                            mt-1 break-words
                            text-[11px]
                            text-slate-500
                          ">
                            {item.toolName.replace(/_/g, " ")}
                          </p>

                        </div>

                        <span className="
                          shrink-0 text-sm
                          font-semibold tabular-nums
                          text-[#2563EB]
                        ">
                          {percentage}%
                        </span>

                      </div>

                      <div
                        role="img"
                        aria-label={
                          `${item.department}, ` +
                          `${item.toolName}: ` +
                          `${percentage}% assigned`
                        }
                        className="
                          h-3 w-full overflow-hidden
                          rounded-full bg-slate-100
                        "
                      >

                        <div
                          className="
                            h-full rounded-full
                            bg-[#2563EB]
                          "
                          style={{
                            width:
                              `${item.assignmentPercent}%`,
                          }}
                        />

                      </div>

                    </div>

                  );

                })}

              </div>

              <div
                aria-hidden="true"
                className="
                  mt-4 flex justify-between
                  text-[10px] text-slate-400
                "
              >
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>

              <div className="
                mt-4 border-t border-slate-100
                pt-3 text-[11px] leading-relaxed
                text-slate-500
              ">
                Assignment rates are reported separately
                for each license SKU. They represent
                license assignment, not active usage.
              </div>

            </>

          )}

        </>

      ) : (

        /* =================================
           SECTION 06 - Unavailable State
           ================================= */

        <div
          role="status"
          className="
            flex min-h-[220px] flex-1
            flex-col items-center
            justify-center gap-3
            px-4 py-8 text-center
          "
        >

          <div className="
            flex h-11 w-11
            items-center justify-center
            rounded-full bg-slate-100
            text-slate-400
          ">

            <BarChart3
              size={22}
              aria-hidden="true"
            />

          </div>

          <p className="
            text-sm font-medium text-slate-600
          ">
            {isLoading
              ? "Loading assignment rates..."
              : "Data unavailable"}
          </p>

          {!isLoading && (

            <p className="
              max-w-[320px] text-xs
              leading-relaxed text-slate-500
            ">
              {report.unavailableReason ??
                "Verified assignment rates are unavailable."}
            </p>

          )}

        </div>

      )}

    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Uses validated backend assignment rates.
   - No fabricated or hardcoded metrics.
   - Missing data remains unavailable.
   - Assignment percentages remain unchanged.
   - Department and SKU names are preserved.
   - No arbitrary record display limit.
   - No employee-level activity information.
   - Teams Premium styling is isolated.
   - Existing backend privacy controls remain
     authoritative.

   ========================================= */
