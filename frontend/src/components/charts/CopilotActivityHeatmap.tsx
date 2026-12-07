
import {
  useId,
  useRef,
  useState,
} from "react";

import type {
  KeyboardEvent,
} from "react";

import type {
  PromptVolumeChartData,
} from "../../features/dashboard/dashboard.trend.mapper";

/* =========================================
   Component Properties
   ========================================= */

interface CopilotActivityHeatmapProps {
  readonly data: PromptVolumeChartData;
  readonly isLoading?: boolean;
}

interface HeatmapDay {
  readonly date: string;
  readonly prompts: number | null;
}

interface HeatmapMonth {
  readonly key: string;
  readonly label: string;
  readonly days: HeatmapDay[];
}

interface HeatmapSnapshot {
  readonly observations: readonly HeatmapDay[];
  readonly months: readonly HeatmapMonth[];
  readonly availableCount: number;
  readonly unavailableCount: number;
  readonly maximum: number;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly reportRefreshDate: string;
}

/* =========================================
   Configuration
   ========================================= */

const DAY_MS = 86_400_000;
const REPORTING_DAYS = 90;

const DAY_LABELS = [
  "Mon", "Tue", "Wed", "Thu",
  "Fri", "Sat", "Sun",
];

const COLORS = [
  "#DCFCE7",
  "#86EFAC",
  "#4ADE80",
  "#15803D",
  "#166534",
];

const ZERO_COLOR = "#F0FDF4";
const UNAVAILABLE_COLOR = "#CBD5E1";

const numberFormatter =
  new Intl.NumberFormat("en-GB");

const dateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const fullDateFormatter =
  new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const monthFormatter =
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/* =========================================
   Date and Count Validation
   ========================================= */

function parseDate(value: string): number {
  return Date.parse(`${value}T00:00:00Z`);
}

function isValidDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const timestamp = parseDate(value);

  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp)
      .toISOString()
      .slice(0, 10) === value
  );
}

function isValidCount(
  value: unknown,
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function formatDate(
  value: string,
  includeWeekday = false,
): string {
  if (!isValidDate(value)) {
    return "Unavailable";
  }

  return includeWeekday
    ? fullDateFormatter.format(parseDate(value))
    : dateFormatter.format(parseDate(value));
}

/* =========================================
   Activity Color Mapping
   ========================================= */

function getColor(
  prompts: number | null,
  maximum: number,
): string {
  if (prompts === null) {
    return UNAVAILABLE_COLOR;
  }

  if (prompts === 0) {
    return ZERO_COLOR;
  }

  if (maximum <= 0) {
    return COLORS[0];
  }

  const index = Math.min(
    COLORS.length - 1,
    Math.max(
      0,
      Math.ceil(
        (prompts / maximum) * COLORS.length,
      ) - 1,
    ),
  );

  return COLORS[index];
}

function getTextColor(
  background: string,
): string {
  if (
    background === "#15803D" ||
    background === "#166534"
  ) {
    return "#FFFFFF";
  }

  if (background === UNAVAILABLE_COLOR) {
    return "#334155";
  }

  return "#14532D";
}

function getActivityLabel(
  prompts: number | null,
  maximum: number,
): string {
  if (prompts === null) {
    return "Unavailable";
  }

  if (prompts === 0) {
    return "Zero reported prompts";
  }

  const ratio =
    maximum > 0 ? prompts / maximum : 0;

  if (ratio <= 0.2) return "Very low";
  if (ratio <= 0.4) return "Low";
  if (ratio <= 0.6) return "Moderate";
  if (ratio <= 0.8) return "High";

  return "Very high";
}

/* =========================================
   Dynamic Month Grouping
   ========================================= */

function groupByMonth(
  observations: readonly HeatmapDay[],
): HeatmapMonth[] {
  const months = new Map<
    string,
    HeatmapMonth
  >();

  for (const observation of observations) {
    const key = observation.date.slice(0, 7);

    let month = months.get(key);

    if (!month) {
      month = {
        key,
        label: monthFormatter.format(
          parseDate(observation.date),
        ),
        days: [],
      };

      months.set(key, month);
    }

    month.days.push(observation);
  }

  return [...months.values()];
}

/* =========================================
   Validate Complete Reporting Snapshot

   Reject inconsistent reporting records.
   Preserve confirmed zero and null values.
   Never reconstruct unavailable counts.
   ========================================= */

function prepareSnapshot(
  data: PromptVolumeChartData,
): HeatmapSnapshot | null {
  if (data.unavailableReason !== null) {
    return null;
  }

  if (
    !isValidDate(data.periodStart) ||
    !isValidDate(data.periodEnd) ||
    !isValidDate(data.reportRefreshDate)
  ) {
    return null;
  }

  const start = parseDate(data.periodStart);
  const end = parseDate(data.periodEnd);

  const refresh = parseDate(
    data.reportRefreshDate,
  );

  if (
    end < start ||
    end > refresh ||
    (end - start) / DAY_MS + 1 !== REPORTING_DAYS
  ) {
    return null;
  }

  if (data.items.length !== REPORTING_DAYS) {
    return null;
  }

  const observations: HeatmapDay[] = [];
  const uniqueDates = new Set<string>();

  for (const item of data.items) {
    if (!isValidDate(item.date)) {
      return null;
    }

    const timestamp = parseDate(item.date);

    if (
      timestamp < start ||
      timestamp > end ||
      uniqueDates.has(item.date)
    ) {
      return null;
    }

    if (
      item.prompts !== null &&
      !isValidCount(item.prompts)
    ) {
      return null;
    }

    uniqueDates.add(item.date);

    observations.push({
      date: item.date,
      prompts: item.prompts,
    });
  }

  observations.sort(
    (a, b) => a.date.localeCompare(b.date),
  );

  for (
    let index = 0;
    index < observations.length;
    index += 1
  ) {
    const expected =
      start + index * DAY_MS;

    if (
      parseDate(observations[index].date) !==
      expected
    ) {
      return null;
    }
  }

  const available = observations.filter(
    (item) => item.prompts !== null,
  );

  const unavailableCount =
    observations.length - available.length;

  if (
    available.length !==
      data.availableObservations ||
    unavailableCount !==
      data.unavailableObservations
  ) {
    return null;
  }

  if (available.length === 0) {
    return null;
  }

  const maximum = available.reduce(
    (highest, item) =>
      Math.max(highest, item.prompts ?? 0),
    0,
  );

  return {
    observations,

    months: groupByMonth(observations),

    availableCount: available.length,

    unavailableCount,

    maximum,

    periodStart: data.periodStart,

    periodEnd: data.periodEnd,

    reportRefreshDate:
      data.reportRefreshDate,
  };
}

/* =========================================
   Monthly Calendar Properties
   ========================================= */

interface MonthCalendarProps {
  readonly month: HeatmapMonth;
  readonly maximum: number;
  readonly selectedDate: string;
  readonly detailsId: string;

  readonly onSelect: (
    date: string,
  ) => void;

  readonly onPreview: (
    date: string | null,
  ) => void;

  readonly onNavigate: (
    event: KeyboardEvent<HTMLButtonElement>,
    date: string,
  ) => void;

  readonly registerCell: (
    date: string,
    element: HTMLButtonElement | null,
  ) => void;
}

/* =========================================
   Accessible Monthly Calendar
   ========================================= */

function MonthCalendar({
  month,
  maximum,
  selectedDate,
  detailsId,
  onSelect,
  onPreview,
  onNavigate,
  registerCell,
}: MonthCalendarProps) {
  const headingId = useId();

  const firstDay = new Date(
    `${month.key}-01T00:00:00Z`,
  );

  const startOffset =
    (firstDay.getUTCDay() + 6) % 7;

  const lastDay = new Date(firstDay);

  lastDay.setUTCMonth(
    lastDay.getUTCMonth() + 1,
    0,
  );

  const daysInMonth =
    lastDay.getUTCDate();

  const observationMap = new Map(
    month.days.map((day) => [
      day.date,
      day,
    ]),
  );

  /*
   * Six calendar rows provide consistent
   * card heights across different months.
   */

  const cells = Array.from(
    { length: 42 },
    (_, index) => {
      const dayNumber =
        index - startOffset + 1;

      if (
        dayNumber < 1 ||
        dayNumber > daysInMonth
      ) {
        return null;
      }

      const date =
        `${month.key}-${String(
          dayNumber,
        ).padStart(2, "0")}`;

      return observationMap.get(date) ?? null;
    },
  );

  return (
    <section
      aria-labelledby={headingId}
      className="
        min-w-0 rounded-xl
        border border-slate-200
        bg-slate-50/40 p-2.5
      "
    >
      <h3
        id={headingId}
        className="
          mb-2 text-center
          text-sm font-semibold
          text-slate-800
        "
      >
        {month.label}
      </h3>

      <div className="grid grid-cols-7 gap-1">

        {DAY_LABELS.map((label) => (
          <div
            key={label}
            className="
              pb-1 text-center
              text-[10px] font-medium
              text-slate-600
            "
          >
            {label}
          </div>
        ))}

        {cells.map((day, index) => {
          if (!day) {
            return (
              <div
                key={`empty-${index}`}
                className="h-[30px]"
                aria-hidden="true"
              />
            );
          }

          const background = getColor(
            day.prompts,
            maximum,
          );

          const selected =
            day.date === selectedDate;

          const description =
            `${formatDate(day.date, true)}: ${
              day.prompts === null
                ? "Unavailable"
                : `${numberFormatter.format(
                    day.prompts,
                  )} reported prompts`
            }`;

          return (
            <button
              key={day.date}
              ref={(element) => {
                registerCell(
                  day.date,
                  element,
                );
              }}
              type="button"
              tabIndex={selected ? 0 : -1}
              aria-label={description}
              aria-pressed={selected}
              aria-describedby={detailsId}
              title={description}
              onClick={() => {
                onSelect(day.date);
              }}
              onFocus={() => {
                onSelect(day.date);
              }}
              onMouseEnter={() => {
                onPreview(day.date);
              }}
              onMouseLeave={() => {
                onPreview(null);
              }}
              onKeyDown={(event) => {
                onNavigate(
                  event,
                  day.date,
                );
              }}
              className={`
                relative flex h-[30px]
                min-w-0 cursor-pointer
                items-center justify-center
                rounded-md
                text-[11px] font-semibold
                tabular-nums outline-none
                transition-[transform,box-shadow]
                duration-150
                hover:z-10 hover:scale-105 hover:shadow-md
                focus-visible:z-10
                focus-visible:ring-2
                focus-visible:ring-slate-800
                focus-visible:ring-offset-2
                motion-reduce:transition-none
                motion-reduce:hover:scale-100
                ${
                  selected
                    ? "ring-2 ring-slate-700 ring-offset-1"
                    : ""
                }
              `}
              style={{
                backgroundColor: background,

                color:
                  getTextColor(background),

                border:
                  day.prompts === 0
                    ? "1px solid #86EFAC"
                    : undefined,
              }}
            >
              {Number(day.date.slice(8, 10))}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* =========================================
   Interactive Calendar Content
   ========================================= */

function HeatmapContent({
  snapshot,
}: {
  readonly snapshot: HeatmapSnapshot;
}) {
  const detailsId = useId();
  const instructionsId = useId();

  const [selectedDate, setSelectedDate] =
    useState(snapshot.periodEnd);

  const [previewDate, setPreviewDate] =
    useState<string | null>(null);

  const cellRefs = useRef(
    new Map<string, HTMLButtonElement>(),
  );

  const observationMap = new Map(
    snapshot.observations.map((day) => [
      day.date,
      day,
    ]),
  );

  const effectiveSelectedDate =
    observationMap.has(selectedDate)
      ? selectedDate
      : snapshot.periodEnd;

  const displayedDate =
    previewDate !== null &&
    observationMap.has(previewDate)
      ? previewDate
      : effectiveSelectedDate;

  const displayedDay =
    observationMap.get(displayedDate);

  function registerCell(
    date: string,
    element: HTMLButtonElement | null,
  ) {
    if (element) {
      cellRefs.current.set(date, element);
    } else {
      cellRefs.current.delete(date);
    }
  }

  function selectDate(date: string) {
    if (!observationMap.has(date)) {
      return;
    }

    setSelectedDate(date);
    setPreviewDate(null);
  }

  function navigateDate(
    event: KeyboardEvent<HTMLButtonElement>,
    date: string,
  ) {
    let target = parseDate(date);

    switch (event.key) {
      case "ArrowLeft":
        target -= DAY_MS;
        break;

      case "ArrowRight":
        target += DAY_MS;
        break;

      case "ArrowUp":
        target -= 7 * DAY_MS;
        break;

      case "ArrowDown":
        target += 7 * DAY_MS;
        break;

      case "Home":
        target = parseDate(
          snapshot.periodStart,
        );
        break;

      case "End":
        target = parseDate(
          snapshot.periodEnd,
        );
        break;

      default:
        return;
    }

    event.preventDefault();

    const minimum = parseDate(
      snapshot.periodStart,
    );

    const maximum = parseDate(
      snapshot.periodEnd,
    );

    target = Math.min(
      maximum,
      Math.max(minimum, target),
    );

    const targetDate = new Date(target)
      .toISOString()
      .slice(0, 10);

    selectDate(targetDate);

    cellRefs.current
      .get(targetDate)
      ?.focus();
  }

  return (
    <>
      {/* Summary metrics */}

      <div
        className="
          mb-3 grid grid-cols-1
          gap-3 sm:grid-cols-2
        "
      >
        <div
          className="
            rounded-lg border
            border-green-100
            bg-green-50 px-3 py-2
          "
        >
          <p className="text-xs text-slate-600">
            Available Observations
          </p>

          <p
            className="
              mt-0.5 text-lg font-bold
              tabular-nums text-green-800
            "
          >
            {snapshot.availableCount}
            /{REPORTING_DAYS}
          </p>
        </div>

        <div
          className="
            rounded-lg border
            border-slate-200
            bg-slate-50 px-3 py-2
          "
        >
          <p className="text-xs text-slate-600">
            Peak Reported Prompts
          </p>

          <p
            className="
              mt-0.5 text-lg font-bold
              tabular-nums text-slate-900
            "
          >
            {numberFormatter.format(
              snapshot.maximum,
            )}
          </p>
        </div>
      </div>

      {/* Keyboard and interaction instructions */}

      <p
        id={instructionsId}
        className="
          mb-2 text-[10px] leading-relaxed
          text-slate-600
        "
      >
        Hover or select a date to view its
        reported prompt activity. Use arrow keys
        to navigate dates, or Home and End to
        reach the reporting period boundaries.
      </p>

      {/* Responsive monthly calendars */}

      <div
        role="group"
        aria-label="Copilot activity calendars"
        aria-describedby={instructionsId}
        className="
          @container
          min-w-0
        "
      >
        <div
          className="
            grid grid-cols-1 gap-3
            @min-[440px]:grid-cols-2
            @min-[880px]:grid-cols-4
          "
        >
          {snapshot.months.map((month) => (
            <MonthCalendar
              key={month.key}
              month={month}
              maximum={snapshot.maximum}
              selectedDate={
                effectiveSelectedDate
              }
              detailsId={detailsId}
              onSelect={selectDate}
              onPreview={setPreviewDate}
              onNavigate={navigateDate}
              registerCell={registerCell}
            />
          ))}
        </div>
      </div>

      {/* Stable activity details panel */}

      {displayedDay && (
        <div
          id={detailsId}
          className="
            mt-3 flex flex-wrap
            items-center justify-between
            gap-3 rounded-lg
            border border-slate-200
            bg-slate-50 px-3 py-2
          "
        >
          <div>
            <p
              className="
                text-[10px] font-semibold
                uppercase tracking-wide
                text-slate-500
              "
            >
              Activity Details
            </p>

            <p
              className="
                mt-1 text-sm font-semibold
                text-slate-800
              "
            >
              {formatDate(
                displayedDay.date,
                true,
              )}
            </p>

            <p
              className="
                mt-1 text-xs text-slate-600
              "
            >
              {getActivityLabel(
                displayedDay.prompts,
                snapshot.maximum,
              )}
            </p>
          </div>

          <div className="text-right">
            <p
              className="
                text-lg font-bold
                tabular-nums text-slate-900
              "
            >
              {displayedDay.prompts === null
                ? "Unavailable"
                : numberFormatter.format(
                    displayedDay.prompts,
                  )}
            </p>

            <p className="text-xs text-slate-500">
              Reported prompts
            </p>
          </div>
        </div>
      )}

      {/* Activity legend */}

      <div
        className="
          my-3 flex flex-wrap
          items-center justify-end
          gap-2 text-xs text-slate-600
        "
        aria-label="Activity color legend"
      >
        <span>Low</span>

        {COLORS.map((color) => (
          <span
            key={color}
            className="h-3 w-3 rounded-sm"
            style={{
              backgroundColor: color,
            }}
            aria-hidden="true"
          />
        ))}

        <span>High</span>

        <span
          className="
            ml-2 h-3 w-3 rounded-sm
            border border-green-300
          "
          style={{
            backgroundColor: ZERO_COLOR,
          }}
          aria-hidden="true"
        />

        <span>Zero</span>

        <span
          className="ml-2 h-3 w-3 rounded-sm"
          style={{
            backgroundColor:
              UNAVAILABLE_COLOR,
          }}
          aria-hidden="true"
        />

        <span>Unavailable</span>
      </div>

      {/* Reporting metadata */}

      <div
        className="
          space-y-1 border-t
          border-slate-100 pt-3
          text-[10px] leading-relaxed
          text-slate-600
        "
      >
        <p>
          Report refreshed:{" "}
          {formatDate(
            snapshot.reportRefreshDate,
          )}
        </p>

        {snapshot.unavailableCount > 0 && (
          <p>
            Unavailable observations:{" "}
            {snapshot.unavailableCount}.
            Missing values are not treated
            as zero activity.
          </p>
        )}

        <p>
          Only dates within the reporting
          period are displayed as activity cells.
        </p>

        <p>
          Color intensity is relative to the
          highest reported prompt count in
          this reporting period.
        </p>

        <p>
          Organization-level aggregate.
          Not an individual productivity measure.
        </p>
      </div>
    </>
  );
}

/* =========================================
   Main Heatmap Component
   ========================================= */

export default function CopilotActivityHeatmap({
  data,
  isLoading = false,
}: CopilotActivityHeatmapProps) {
  const headingId = useId();

  const snapshot = isLoading
    ? null
    : prepareSnapshot(data);

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={isLoading}
      className="
        relative flex w-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
        transition-[border-color,box-shadow]
        duration-300 ease-out
        hover:border-green-200
        hover:shadow-[0_4px_24px_rgba(22,163,74,0.10)]
        motion-reduce:transition-none
      "
    >
      <div className="mb-3">
        <h2
          id={headingId}
          className="
            text-base font-bold
            text-[#0F172A]
          "
        >
          Copilot Activity Heatmap
        </h2>

        <p className="mt-1 text-xs text-[#475569]">
          Historical reported prompt activity by date
        </p>

        {snapshot && (
          <p className="mt-1 text-[11px] text-slate-600">
            {formatDate(snapshot.periodStart)}
            {" — "}
            {formatDate(snapshot.periodEnd)}
          </p>
        )}
      </div>

      {isLoading ? (
        <div
          role="status"
          className="
            flex min-h-[220px]
            items-center justify-center
            text-sm text-slate-500
          "
        >
          Loading Copilot activity heatmap...
        </div>
      ) : snapshot === null ? (
        <div
          role="status"
          className="
            flex min-h-[220px] flex-col
            items-center justify-center
            px-4 text-center
          "
        >
          <p className="text-sm font-medium text-slate-700">
            No activity heatmap available
          </p>

          <p className="mt-1 text-[11px] text-slate-600">
            {data.unavailableReason ??
              "Verified historical prompt observations are unavailable or inconsistent."}
          </p>
        </div>
      ) : (
        <HeatmapContent
          key={
            `${snapshot.periodStart}:` +
            `${snapshot.periodEnd}:` +
            snapshot.reportRefreshDate
          }
          snapshot={snapshot}
        />
      )}
    </section>
  );
}

/* =========================================
   Data Integrity and Accessibility

   - Uses validated historical API data.
   - Exactly 90 consecutive reporting dates.
   - Rejects duplicate or inconsistent dates.
   - Preserves zero and unavailable values.
   - Never fabricates activity observations.
   - Supports dynamic month/year transitions.
   - Uses UTC calendar calculations.
   - No employee-level analytics.
   - No additional network requests.
   - Supports keyboard and touch interaction.
   - Uses one calendar tab stop.
   - Respects reduced-motion preferences.
   - Backend release controls remain
     authoritative.
   ========================================= */
