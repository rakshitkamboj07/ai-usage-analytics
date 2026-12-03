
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
  readonly data: readonly LicenseItem[];

  readonly snapshotDate?: string | null;

  readonly inventoryMode?: boolean;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

/* =========================================
   SECTION 01 - Number Formatting
   ========================================= */

const numberFormatter =
  new Intl.NumberFormat("en-US");

const percentageFormatter =
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
  });

/* =========================================
   SECTION 02 - License Validation
   ========================================= */

function isValidSeatCount(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function calculateUtilization(
  assigned: number,

  procured: number,
): number | null {
  if (
    !isValidSeatCount(assigned) ||
    !isValidSeatCount(procured) ||
    procured === 0
  ) {
    return null;
  }

  const percentage =
    (assigned / procured) * 100;

  return Number.isFinite(percentage)
    ? percentage
    : null;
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
   SECTION 04 - License Utilization Component
   ========================================= */

export default function LicenseUtilization({
  data,

  snapshotDate = null,

  inventoryMode = false,

  isLoading = false,

  unavailableReason =
    "No license data available.",
}: LicenseUtilizationProps) {
  const formattedSnapshotDate =
    formatSnapshotDate(snapshotDate);

  const validData = data.filter(
    (license) =>
      isValidSeatCount(license.assigned) &&
      isValidSeatCount(license.procured),
  );

  const hasInvalidData =
    validData.length !== data.length;

  return (
    <section
      aria-label="License Utilization"
      aria-busy={isLoading}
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
          {inventoryMode
            ? "Consumed versus enabled license seats"
            : "License activity, allocation and reach"}
        </p>

        {inventoryMode &&
          formattedSnapshotDate && (
            <p
              className="
                mt-1 text-[10px]
                text-slate-500
              "
            >
              Inventory as of{" "}
              {formattedSnapshotDate}
            </p>
          )}
      </div>

      {/* =================================
          Loading State
          ================================= */}

      {isLoading ? (
        <div
          role="status"
          className="
            flex flex-1 items-center
            justify-center px-4 py-6
            text-center text-sm
            text-slate-500
          "
        >
          Loading license inventory...
        </div>
      ) : (
        <div className="space-y-3">

          {/* =============================
              Empty State
              ============================= */}

          {validData.length === 0 && (
            <p
              role="status"
              className="
                py-6 text-center
                text-sm text-slate-500
              "
            >
              {hasInvalidData
                ? "Valid license inventory is unavailable."
                : unavailableReason}
            </p>
          )}

          {/* =============================
              Invalid Data Warning
              ============================= */}

          {hasInvalidData &&
            validData.length > 0 && (
              <p
                className="
                  text-[11px]
                  text-amber-700
                "
              >
                Some license records could
                not be displayed.
              </p>
            )}

          {/* =============================
              Dynamic License Rows
              ============================= */}

          {validData.map((license) => {
            const percentage =
              calculateUtilization(
                license.assigned,
                license.procured,
              );

            const percentageLabel =
              percentage === null
                ? "N/A"
                : `${percentageFormatter.format(
                    percentage,
                  )}%`;

            const progressWidth =
              percentage === null
                ? 0
                : Math.min(
                    100,
                    Math.max(0, percentage),
                  );

            const overallocatedSeats =
              Math.max(
                license.assigned -
                  license.procured,
                0,
              );

            const isOverallocated =
              overallocatedSeats > 0;

            const availableSeats =
              Math.max(
                license.procured -
                  license.assigned,
                0,
              );

            return (
              <div
                key={license.id}
                className="space-y-1.5"
              >
                {/* =========================
                    License Name and Value
                    ========================= */}

                <div
                  className="
                    flex flex-wrap items-center
                    justify-between
                    gap-x-2 gap-y-1
                  "
                >
                  <span
                    className="
                      min-w-0 break-words
                      text-xs font-medium
                      text-slate-700
                    "
                  >
                    {license.name}
                  </span>

                  <span
                    className="
                      shrink-0 text-xs
                      font-semibold
                      text-slate-900
                      tabular-nums
                    "
                  >
                    {numberFormatter.format(
                      license.assigned,
                    )}

                    {" / "}

                    {numberFormatter.format(
                      license.procured,
                    )}

                    {" "}

                    ({percentageLabel})
                  </span>
                </div>

                {/* =========================
                    Compact Progress Bar

                    Visual width is capped
                    at 100%, but the actual
                    percentage is preserved.
                    ========================= */}

                {percentage !== null ? (
                  <div
                    role="progressbar"
                    aria-label={
                      `${license.name} utilization`
                    }
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={
                      progressWidth
                    }
                    aria-valuetext={
                      percentageLabel
                    }
                    className="
                      h-2 w-full
                      overflow-hidden
                      rounded-full
                      bg-[#E8EDF2]
                    "
                  >
                    <div
                      className="
                        h-full rounded-full
                        transition-all
                        duration-700 ease-out
                        motion-reduce:transition-none
                      "
                      style={{
                        width:
                          `${progressWidth}%`,

                        backgroundColor:
                          license.color,
                      }}
                    />
                  </div>
                ) : (
                  <div
                    className="
                      h-2 w-full
                      rounded-full
                      bg-[#E8EDF2]
                    "
                    aria-hidden="true"
                  />
                )}

                {/* =========================
                    Available License Seats
                    ========================= */}

                {inventoryMode &&
                  !isOverallocated &&
                  license.procured > 0 && (
                    <p
                      className="
                        text-[10px]
                        text-slate-500
                      "
                    >
                      {numberFormatter.format(
                        availableSeats,
                      )}{" "}
                      available seats
                    </p>
                  )}

                {/* =========================
                    Zero Denominator State
                    ========================= */}

                {license.procured === 0 && (
                  <p
                    className="
                      text-[10px]
                      text-slate-500
                    "
                  >
                    {inventoryMode
                      ? "No enabled seats. Utilization cannot be calculated."
                      : "Utilization cannot be calculated."}
                  </p>
                )}

                {/* =========================
                    Overallocation Warning
                    ========================= */}

                {isOverallocated && (
                  <p
                    className="
                      text-[10px]
                      font-medium
                      text-amber-700
                    "
                  >
                    {inventoryMode
                      ? `${numberFormatter.format(
                          overallocatedSeats,
                        )} overallocated seats.`
                      : "Assigned licenses exceed procured licenses."}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* =================================
          Inventory Interpretation
          ================================= */}

      {inventoryMode &&
        !isLoading &&
        validData.length > 0 && (
          <div
            className="
              mt-auto pt-4
              text-[10px]
              leading-relaxed
              text-slate-500
            "
          >
            License allocation does not
            indicate actual employee usage.
          </div>
        )}
    </section>
  );
}

/* =========================================
   Data Integrity Notes

   - Zero enabled seats produce N/A.
   - Invalid counts are not displayed.
   - Genuine zero values are preserved.
   - Overallocation is not hidden.
   - Progress bar width is bounded.
   - Actual utilization is not capped.
   - Snapshot dates use UTC formatting.
   - No mock data fallback.
   - No employee-level information.
   - Existing LicenseItem contract retained.
   ========================================= */
