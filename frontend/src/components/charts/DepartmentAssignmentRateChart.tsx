
import { BarChart3 } from "lucide-react";

import type {
  DepartmentAssignmentRateData,
} from "../../features/dashboard/dashboard.charts.mapper";

/* =========================================
   Department License Assignment Rate

   Uses validated backend-released
   department and SKU assignment percentages.
   ========================================= */

interface DepartmentAssignmentRateChartProps {
  readonly report: DepartmentAssignmentRateData;
  readonly isLoading?: boolean;
}

const percentageFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 1,
  },
);

export default function DepartmentAssignmentRateChart({
  report,
  isLoading = false,
}: DepartmentAssignmentRateChartProps) {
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

  return (
    <section
      aria-label="Department License Assignment Rate"
      aria-busy={isLoading}
      className="
        flex h-full min-h-[340px] min-w-0
        flex-col rounded-xl border
        border-[#E2E8F0] bg-white
        p-5 shadow-sm
      "
    >
      {/* Chart Heading */}

      <div className="mb-5">
        <h3
          className="
            text-[15px] font-semibold
            tracking-tight text-[#0F172A]
          "
        >
          Department License Assignment Rate
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          License assignment across eligible
          department directory users
        </p>

        {hasData && (
          <p className="mt-2 text-[11px] text-slate-500">
            Snapshot: {report.snapshotDate}
          </p>
        )}
      </div>

      {/* Chart Content */}

      {hasData ? (
        <>
          <div
            className="
              max-h-[360px] min-h-0 flex-1
              space-y-5 overflow-y-auto
              pr-2 [scrollbar-width:thin]
            "
          >
            {report.items.map((item) => {
              const percentage =
                percentageFormatter.format(
                  item.assignmentPercent,
                );

              return (
                <div
                  key={`${item.departmentId}-${item.toolId}`}
                  className="min-w-0 space-y-2"
                >
                  <div
                    className="
                      flex items-start
                      justify-between gap-3
                    "
                  >
                    <div className="min-w-0">
                      <p
                        className="
                          break-words text-xs
                          font-semibold text-slate-700
                        "
                      >
                        {item.department}
                      </p>

                      <p
                        className="
                          mt-1 break-words
                          text-[11px] text-slate-500
                        "
                      >
                        {item.toolName.replace(/_/g, " ")}
                      </p>
                    </div>

                    <span
                      className="
                        shrink-0 text-sm
                        font-semibold tabular-nums
                        text-[#2563EB]
                      "
                    >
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

          {/* Percentage Scale */}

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

          {/* Data Scope */}

          <div
            className="
              mt-4 border-t border-slate-100
              pt-3 text-[11px] leading-relaxed
              text-slate-500
            "
          >
            Assignment rates are reported separately
            for each license SKU. They represent
            license assignment, not active usage.
          </div>
        </>
      ) : (
        <div
          role="status"
          className="
            flex flex-1 flex-col
            items-center justify-center
            gap-3 px-4 py-8 text-center
          "
        >
          <div
            className="
              flex h-11 w-11
              items-center justify-center
              rounded-full bg-slate-100
              text-slate-400
            "
          >
            <BarChart3
              size={22}
              aria-hidden="true"
            />
          </div>

          <p className="text-sm font-medium text-slate-600">
            {isLoading
              ? "Loading assignment rates..."
              : "Data unavailable"}
          </p>

          {!isLoading && (
            <p
              className="
                max-w-[320px] text-xs
                leading-relaxed text-slate-500
              "
            >
              {report.unavailableReason ??
                "Verified assignment rates are unavailable."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
