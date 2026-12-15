import {
  CircleHelp,
} from "lucide-react";

import type {
  NullableNumber,
  ReportingPeriod,
  UsageFrequency,
} from "../costCentres.types";

import {
  calculateActivityPercentage,
  formatNumber,
  formatPercentage,
  getReportingDays,
  getUsageFrequency,
  getUsageFrequencyDisplay,
  getValidActiveDays,
} from "../costCentres.utils";

/* =========================================
   AI Usage Pulse
   Employee Usage Frequency Indicator
   ========================================= */

interface UsageFrequencyIndicatorProps {
  readonly activeDays: NullableNumber;

  readonly period: ReportingPeriod;

  readonly compact?: boolean;

  readonly showPercentage?: boolean;

  readonly showActiveDays?: boolean;
}

/* =========================================
   Frequency Segment Configuration
   ========================================= */

const FREQUENCY_SEGMENTS: Record<
  UsageFrequency,
  number
> = {
  very_high: 5,

  high: 4,

  moderate: 3,

  low: 1,

  inactive: 0,

  unavailable: 0,
};

const TOTAL_SEGMENTS = 5;

/* =========================================
   Activity Segments
   ========================================= */

interface ActivitySegmentsProps {
  readonly frequency: UsageFrequency;

  readonly compact: boolean;
}

function ActivitySegments({
  frequency,
  compact,
}: ActivitySegmentsProps) {
  const display =
    getUsageFrequencyDisplay(frequency);

  const filledSegments =
    FREQUENCY_SEGMENTS[frequency];

  return (
    <div
      aria-hidden="true"
      className={`
        flex
        items-center
        gap-1
        ${
          compact
            ? "w-[82px]"
            : "w-full"
        }
      `}
    >
      {Array.from(
        { length: TOTAL_SEGMENTS },
        (_, index) => {
          const filled =
            index < filledSegments;

          return (
            <span
              key={index}
              className={`
                flex-1
                rounded-full
                transition-colors
                duration-300
                motion-reduce:transition-none

                ${
                  compact
                    ? "h-1.5"
                    : "h-2"
                }

                ${
                  filled
                    ? display.indicatorClass
                    : frequency === "inactive"
                      ? "bg-rose-100"
                      : "bg-slate-200"
                }
              `}
            />
          );
        },
      )}
    </div>
  );
}

/* =========================================
   Unavailable Activity
   ========================================= */

function UnavailableActivity({
  compact,
}: {
  readonly compact: boolean;
}) {
  if (compact) {
    return (
      <span
        title="No matched Copilot activity report is available."
        className="
          inline-flex
          items-center
          gap-1.5
          whitespace-nowrap
          rounded-full
          bg-slate-100
          px-2.5
          py-1
          text-[11px]
          font-medium
          text-slate-500
        "
      >
        <CircleHelp
          size={13}
          aria-hidden="true"
        />

        Unavailable
      </span>
    );
  }

  return (
    <div
      className="
        rounded-xl
        border
        border-dashed
        border-slate-200
        bg-slate-50
        p-4
      "
    >
      <div className="flex items-start gap-3">
        <CircleHelp
          size={18}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <div>
          <p className="text-sm font-semibold text-slate-700">
            Activity unavailable
          </p>

          <p className="mt-1 text-xs leading-5 text-slate-500">
            A matching Copilot activity report
            is unavailable for this employee
            during the selected period.
          </p>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   Main Usage Frequency Indicator
   ========================================= */

export default function UsageFrequencyIndicator({
  activeDays,
  period,
  compact = false,
  showPercentage = true,
  showActiveDays = true,
}: UsageFrequencyIndicatorProps) {
  const validActiveDays =
    getValidActiveDays(
      activeDays,
      period,
    );

  const reportingDays =
    getReportingDays(period);

  const frequency =
    getUsageFrequency(
      validActiveDays,
      period,
    );

  const display =
    getUsageFrequencyDisplay(
      frequency,
    );

  const activityPercentage =
    calculateActivityPercentage(
      validActiveDays,
      period,
    );

  if (validActiveDays === null) {
    return (
      <UnavailableActivity
        compact={compact}
      />
    );
  }

  const activityDescription =
    `${display.label} Copilot usage. ` +
    `${validActiveDays} active days ` +
    `out of ${reportingDays} calendar days.`;

  /* =======================================
     Compact Employee Table Display
     ======================================= */

  if (compact) {
    return (
      <div
        title={activityDescription}
        className="
          flex
          min-w-[105px]
          flex-col
          items-start
          gap-2
        "
      >
        <span
          className={`
            inline-flex
            items-center
            gap-1.5
            whitespace-nowrap
            text-xs
            font-semibold
            ${display.textClass}
          `}
        >
          <span
            aria-hidden="true"
            className={`
              h-1.5
              w-1.5
              rounded-full
              ${display.indicatorClass}
            `}
          />

          {display.label}
        </span>

        <ActivitySegments
          frequency={frequency}
          compact
        />

        {showPercentage && (
          <span className="text-[10px] tabular-nums text-slate-500">
            {formatPercentage(
              activityPercentage,
            )}{" "}
            of days
          </span>
        )}

        {showActiveDays && (
          <span className="text-[10px] tabular-nums text-slate-500">
            {formatNumber(validActiveDays)}
            {" / "}
            {reportingDays} days
          </span>
        )}
      </div>
    );
  }

  /* =======================================
     Expanded Employee Details Display
     ======================================= */

  return (
    <section
      aria-label={activityDescription}
      className="
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-5
      "
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-slate-800">
          Copilot Usage Frequency
        </h4>

        <span
          className={`
            inline-flex
            items-center
            gap-1.5
            rounded-full
            px-3
            py-1
            text-xs
            font-semibold
            ${display.backgroundClass}
            ${display.textClass}
          `}
        >
          <span
            aria-hidden="true"
            className={`
              h-2
              w-2
              rounded-full
              ${display.indicatorClass}
            `}
          />

          {display.label}
        </span>
      </div>

      <div className="mt-5">
        <ActivitySegments
          frequency={frequency}
          compact={false}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400">
        <span>Low frequency</span>

        <span>High frequency</span>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        {showActiveDays && (
          <div>
            <p className="text-xs text-slate-500">
              Recorded active days
            </p>

            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums text-slate-900">
                {formatNumber(
                  validActiveDays,
                )}
              </span>

              <span className="text-sm text-slate-400">
                / {reportingDays}
              </span>
            </div>
          </div>
        )}

        {showPercentage && (
          <div className="text-right">
            <p className="text-xs text-slate-500">
              Active calendar days
            </p>

            <p
              className={`
                mt-1
                text-2xl
                font-bold
                tabular-nums
                ${display.textClass}
              `}
            >
              {formatPercentage(
                activityPercentage,
              )}
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-xs leading-5 text-slate-500">
          {display.description}.
        </p>

        <p className="mt-1 text-[11px] leading-5 text-slate-400">
          Based on recorded Microsoft 365
          Copilot activity during the selected
          reporting period.
        </p>
      </div>
    </section>
  );
}