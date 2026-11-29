
/* =========================================
   AI Usage Pulse - License Utilization
   ========================================= */

export interface LicenseItem {
  id: string;
  name: string;
  assigned: number;
  procured: number;
  color: string;
}

interface LicenseUtilizationProps {
  data: LicenseItem[];
}

/* =========================================
   License Utilization Component
   ========================================= */

export default function LicenseUtilization({
  data,
}: LicenseUtilizationProps) {
  return (
    <section
      className="
        flex h-full min-h-[320px] min-w-0
        flex-col rounded-xl
        border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* =================================
          Section Heading
          ================================= */}

      <div className="mb-4 shrink-0">
        <h2 className="text-[15px] font-bold text-slate-900">
          License Utilization
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          License activity, allocation and reach
        </p>
      </div>

      {/* =================================
          Dynamic License Progress Bars
          ================================= */}

      <div className="space-y-3">

        {/* Empty State */}

        {data.length === 0 && (
          <p
            className="
              py-6 text-center
              text-sm text-slate-500
            "
          >
            No license data available.
          </p>
        )}

        {/* Dynamic License Rows */}

        {data.map((license) => {
          const percentage =
            license.procured > 0
              ? (license.assigned / license.procured) * 100
              : 0;

          const progressWidth = Math.min(
            100,
            Math.max(0, percentage)
          );

          return (
            <div
              key={license.id}
              className="space-y-1.5"
            >

              {/* License Name and Value */}

              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-x-2 gap-y-1
                "
              >
                <span
                  className="
                    min-w-0 text-xs
                    font-medium text-slate-700
                  "
                >
                  {license.name}
                </span>

                <span
                  className="
                    shrink-0 text-xs
                    font-semibold text-slate-900
                    tabular-nums
                  "
                >
                  {license.assigned.toLocaleString("en-US")}
                  {" / "}
                  {license.procured.toLocaleString("en-US")}
                  {" "}
                  ({license.procured > 0
                    ? `${Math.round(percentage)}%`
                    : "N/A"})
                </span>
              </div>

              {/* Compact Progress Bar */}

              <div
                role="progressbar"
                aria-label={license.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  license.procured > 0
                    ? progressWidth
                    : undefined
                }
                aria-valuetext={
                  license.procured > 0
                    ? `${Math.round(percentage)}%`
                    : "Not available"
                }
                className="
                  h-2 w-full overflow-hidden
                  rounded-full bg-[#E8EDF2]
                "
              >
                <div
                  className="
                    h-full rounded-full
                    transition-all duration-700
                    ease-out
                  "
                  style={{
                    width: `${progressWidth}%`,
                    backgroundColor: license.color,
                  }}
                />
              </div>

              {/* License Allocation Warning */}

              {license.assigned > license.procured && (
                <p className="text-[10px] text-amber-700">
                  Assigned licenses exceed procured licenses.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
