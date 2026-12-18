import { useState } from "react";

import {
  CalendarDays,
  CircleCheck,
  CircleDashed,
  Database,
  Info,
  CalendarCheck,
} from "lucide-react";

import type {
  InventoryCoverageView,
  InventoryCoverageDay,
} from "../dataSources.types";


/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface InventoryCoverageProps {

  readonly data:
    InventoryCoverageView | null;

}


/* =========================================
   SECTION 02 - Date Formatting
   ========================================= */

function formatDate(
  value: string | null,
): string {

  if (!value) {
    return "Unavailable";
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(date);

}


function formatFullDate(
  value: string,
): string {

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      weekday: "long",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    },
  ).format(date);

}


function getDayNumber(
  value: string,
): string {

  return value.slice(8, 10);

}


/* =========================================
   SECTION 03 - Empty State
   ========================================= */

function EmptyState() {

  return (

    <div
      className="
        flex min-h-[280px]
        flex-1 flex-col
        items-center justify-center
        gap-3 px-6 py-10
        text-center
      "
    >

      <div
        className="
          flex h-12 w-12
          items-center justify-center
          rounded-xl bg-slate-100
        "
      >

        <CalendarDays
          size={24}
          className="text-slate-400"
          aria-hidden="true"
        />

      </div>

      <div>

        <h3
          className="
            text-sm font-medium
            text-slate-700
          "
        >
          Inventory coverage unavailable
        </h3>

        <p
          className="
            mt-1 max-w-xs
            text-xs leading-relaxed
            text-slate-500
          "
        >
          Historical inventory coverage
          could not be verified for the
          supported license products.
        </p>

      </div>

    </div>

  );

}


/* =========================================
   SECTION 04 - Coverage Progress
   ========================================= */

function CoverageProgress({
  data,
}: {
  readonly data: InventoryCoverageView;
}) {

  return (

    <div>

      <div
        className="
          flex flex-wrap items-end
          justify-between gap-3
        "
      >

        <div>

          <div
            className="
              flex items-baseline
              gap-2
            "
          >

            <span
              className="
                text-3xl font-semibold
                tracking-tight
                tabular-nums
                text-slate-900
              "
            >
              {data.recordedDays}
            </span>

            <span
              className="
                text-base font-medium
                text-slate-500
              "
            >
              of {data.totalDays} days
            </span>

          </div>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            Verified inventory snapshots
          </p>

        </div>

        <div className="text-right">

          <p
            className="
              text-xl font-semibold
              tracking-tight
              tabular-nums
              text-teal-700
            "
          >
            {data.coveragePercent.toFixed(2)}%
          </p>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            Coverage
          </p>

        </div>

      </div>


      {/* Progress bar */}

      <div
        role="progressbar"
        aria-label="Verified inventory coverage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={data.coveragePercent}
        aria-valuetext={
          `${data.recordedDays} of ` +
          `${data.totalDays} days recorded`
        }
        className="
          mt-4 h-2.5 w-full
          overflow-hidden rounded-full
          bg-slate-100
        "
      >

        <div
          className="
            h-full rounded-full
            bg-teal-600
            transition-all
            duration-500
            motion-reduce:transition-none
          "
          style={{
            width: `${data.coveragePercent}%`,
          }}
        />

      </div>

    </div>

  );

}


/* =========================================
   SECTION 05 - Date Details
   ========================================= */

function DayDetails({
  day,
}: {
  readonly day: InventoryCoverageDay;
}) {

  const recorded =
    day.status === "recorded";

  return (

    <div
      aria-live="polite"
      className="
        mt-4 rounded-xl
        border border-slate-100
        bg-slate-50 px-4 py-3
      "
    >

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >

        <div
          className="
            flex items-center gap-2
          "
        >

          <CalendarDays
            size={15}
            className="shrink-0 text-slate-400"
            aria-hidden="true"
          />

          <span
            className="
              text-xs font-semibold
              text-slate-700
            "
          >
            {formatFullDate(day.date)}
          </span>

        </div>

        <span
          className={`
            inline-flex items-center
            gap-1.5 rounded-full
            border px-2.5 py-1
            text-[11px] font-medium
            ${
              recorded
                ? "border-teal-200 bg-teal-50 text-teal-700"
                : "border-slate-200 bg-white text-slate-600"
            }
          `}
        >

          {recorded ? (

            <CircleCheck
              size={13}
              aria-hidden="true"
            />

          ) : (

            <CircleDashed
              size={13}
              aria-hidden="true"
            />

          )}

          {recorded
            ? "Recorded"
            : "Missing or incomplete"}

        </span>

      </div>

      <p
        className="
          mt-2 text-xs
          leading-relaxed
          text-slate-500
        "
      >

        {recorded
          ? "A complete inventory snapshot is available for all currently supported active license products."
          : "A complete inventory snapshot could not be verified for this date."}

      </p>

    </div>

  );

}


/* =========================================
   SECTION 06 - Interactive Coverage Calendar
   ========================================= */

function CoverageCalendar({
  data,
}: {
  readonly data: InventoryCoverageView;
}) {

  const [
    selectedDate,
    setSelectedDate,
  ] = useState<string | null>(null);

  const selectedDay =
    data.calendar.find(
      (day) => day.date === selectedDate,
    ) ??
    data.calendar[data.calendar.length - 1];


  return (

    <div>

      {/* Calendar heading */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >

        <h3
          className="
            text-xs font-semibold
            text-slate-700
          "
        >
          Inventory snapshot history
        </h3>

        <span
          className="
            text-[11px] text-slate-400
          "
        >
          Last {data.totalDays} days
        </span>

      </div>


      {/* Reporting window */}

      <div
        className="
          mt-3 flex items-center
          justify-between gap-2
          text-[11px] font-medium
          text-slate-500
        "
      >

        <span>
          {formatDate(data.windowStart)}
        </span>

        <span>
          {formatDate(data.windowEnd)}
        </span>

      </div>


      {/* Calendar cells */}

      <div
        role="group"
        aria-label="Daily inventory snapshot availability"
        className="
          mt-3 grid grid-cols-6
          gap-1.5 sm:grid-cols-10
        "
      >

        {data.calendar.map((day) => {

          const recorded =
            day.status === "recorded";

          const selected =
            selectedDay?.date === day.date;

          return (

            <button
              key={day.date}
              type="button"
              title={
                `${formatFullDate(day.date)} — ` +
                (
                  recorded
                    ? "Recorded"
                    : "Missing or incomplete"
                )
              }
              aria-label={
                `${formatFullDate(day.date)}, ` +
                (
                  recorded
                    ? "Verified inventory snapshot"
                    : "Missing or incomplete inventory"
                )
              }
              aria-pressed={selected}
              onClick={() =>
                setSelectedDate(day.date)
              }
              onMouseEnter={() =>
                setSelectedDate(day.date)
              }
              onFocus={() =>
                setSelectedDate(day.date)
              }
              className={`
                flex h-9 min-w-0
                items-center justify-center
                rounded-lg text-xs
                font-medium tabular-nums
                transition-all duration-150
                motion-reduce:transition-none
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-teal-700
                ${
                  recorded
                    ? "bg-teal-600 text-white hover:bg-teal-700"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }
                ${
                  selected
                    ? "ring-2 ring-teal-500 ring-offset-2"
                    : ""
                }
              `}
            >

              {getDayNumber(day.date)}

            </button>

          );

        })}

      </div>


      {/* Calendar legend */}

      <div
        className="
          mt-4 flex flex-wrap
          items-center gap-x-5
          gap-y-2
        "
      >

        <div
          className="
            flex items-center gap-2
          "
        >

          <span
            aria-hidden="true"
            className="
              h-3 w-3 rounded
              bg-teal-600
            "
          />

          <span
            className="
              text-xs text-slate-600
            "
          >
            Recorded
          </span>

          <span
            className="
              text-xs font-semibold
              tabular-nums text-slate-800
            "
          >
            ({data.recordedDays})
          </span>

        </div>

        <div
          className="
            flex items-center gap-2
          "
        >

          <span
            aria-hidden="true"
            className="
              h-3 w-3 rounded
              border border-slate-200
              bg-slate-100
            "
          />

          <span
            className="
              text-xs text-slate-600
            "
          >
            Missing or incomplete
          </span>

          <span
            className="
              text-xs font-semibold
              tabular-nums text-slate-800
            "
          >
            ({data.missingDays})
          </span>

        </div>

      </div>


      {/* Selected date details */}

      {selectedDay && (

        <DayDetails day={selectedDay} />

      )}

    </div>

  );

}


/* =========================================
   SECTION 07 - Latest Verified Snapshot
   ========================================= */

function LatestVerifiedSnapshot({
  data,
}: {
  readonly data: InventoryCoverageView;
}) {

  const latestRecorded = [
    ...data.calendar,
  ]
    .reverse()
    .find(
      (day) => day.status === "recorded",
    );


  return (

    <div
      className="
        flex flex-wrap items-center
        justify-between gap-3
        border-t border-slate-100
        pt-4
      "
    >

      <div
        className="
          flex items-center gap-2
        "
      >

        <CalendarCheck
          size={16}
          className="shrink-0 text-teal-600"
          aria-hidden="true"
        />

        <span
          className="
            text-xs text-slate-500
          "
        >
          Latest verified snapshot in window
        </span>

      </div>

      <span
        className="
          text-xs font-semibold
          tabular-nums text-slate-800
        "
      >

        {latestRecorded
          ? formatDate(latestRecorded.date)
          : "Unavailable"}

      </span>

    </div>

  );

}


/* =========================================
   SECTION 08 - Main Component
   ========================================= */

export default function InventoryCoverage({
  data,
}: InventoryCoverageProps) {

  return (

    <section
      aria-labelledby="inventory-coverage-title"
      className="
        flex h-full min-w-0
        flex-col overflow-hidden
        rounded-2xl border
        border-slate-200
        bg-white shadow-sm
      "
    >

      {/* Section header */}

      <div
        className="
          flex items-start
          justify-between gap-3
          px-5 pt-5 sm:px-6
        "
      >

        <div>

          <h2
            id="inventory-coverage-title"
            className="
              text-base font-semibold
              tracking-tight
              text-slate-900
            "
          >
            Inventory Coverage
          </h2>

          <p
            className="
              mt-1 text-xs
              leading-relaxed
              text-slate-500
            "
          >
            Historical availability of verified
            license inventory snapshots.
          </p>

        </div>

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-indigo-50
            text-indigo-600
          "
        >

          <Database
            size={21}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

      </div>


      {data === null ? (

        <EmptyState />

      ) : (

        <>

          {/* Coverage summary */}

          <div
            className="
              px-5 py-5 sm:px-6
            "
          >

            <CoverageProgress
              data={data}
            />

          </div>


          {/* Interactive calendar */}

          <div
            className="
              mx-5 flex-1
              border-t border-slate-100
              py-5 sm:mx-6
            "
          >

            <CoverageCalendar
              data={data}
            />

          </div>


          {/* Latest inventory date */}

          <div
            className="
              px-5 pb-5 sm:px-6
            "
          >

            <LatestVerifiedSnapshot
              data={data}
            />

          </div>


          {/* Data interpretation */}

          <div
            className="
              mt-auto flex items-start
              gap-2 border-t
              border-slate-100
              bg-slate-50/50
              px-5 py-3.5 sm:px-6
            "
          >

            <Info
              size={15}
              className="
                mt-0.5 shrink-0
                text-slate-400
              "
              aria-hidden="true"
            />

            <p
              className="
                text-xs leading-relaxed
                text-slate-500
              "
            >
              Coverage includes complete Copilot
              and Teams Premium inventory snapshots
              across supported active products.
              Missing dates do not indicate zero
              license availability.
            </p>

          </div>

        </>

      )}

    </section>

  );

}