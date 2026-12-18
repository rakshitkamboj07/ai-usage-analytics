import {
  useState,
  Fragment,
} from "react";

import {
  Database,
  Bot,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleCheck,
  Clock3,
  TriangleAlert,
  CircleHelp,
  CalendarDays,
  Info,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  DatasetFreshnessItem,
  DatasetIdentifier,
  DatasetStatus,
} from "../dataSources.types";


/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface DatasetFreshnessProps {

  readonly datasets:
    readonly DatasetFreshnessItem[];

}


/* =========================================
   SECTION 02 - Dataset Icon Configuration
   ========================================= */

interface DatasetVisual {

  readonly icon: LucideIcon;

  readonly background: string;

  readonly foreground: string;

}


const DATASET_VISUALS: Readonly<
  Record<DatasetIdentifier, DatasetVisual>
> = {

  license_inventory: {

    icon: Database,

    background: "bg-teal-50",

    foreground: "text-teal-700",

  },

  copilot_usage_d90: {

    icon: Bot,

    background: "bg-violet-50",

    foreground: "text-violet-700",

  },

  department_licenses: {

    icon: Building2,

    background: "bg-blue-50",

    foreground: "text-blue-700",

  },

  copilot_trends: {

    icon: ChartNoAxesCombined,

    background: "bg-indigo-50",

    foreground: "text-indigo-700",

  },

};


/* =========================================
   SECTION 03 - Status Configuration
   ========================================= */

interface StatusVisual {

  readonly icon: LucideIcon;

  readonly className: string;

}


const STATUS_VISUALS: Readonly<
  Record<DatasetStatus, StatusVisual>
> = {

  current: {

    icon: CircleCheck,

    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700",

  },

  available: {

    icon: Clock3,

    className:
      "border-sky-200 bg-sky-50 text-sky-700",

  },

  delayed: {

    icon: TriangleAlert,

    className:
      "border-amber-200 bg-amber-50 text-amber-700",

  },

  unavailable: {

    icon: CircleHelp,

    className:
      "border-slate-200 bg-slate-100 text-slate-500",

  },

};


/* =========================================
   SECTION 04 - Date Formatting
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


/* =========================================
   SECTION 05 - Data Age Formatting
   ========================================= */

function formatAge(
  ageDays: number | null,
): string {

  if (
    ageDays === null ||
    !Number.isInteger(ageDays) ||
    ageDays < 0
  ) {
    return "Unavailable";
  }

  if (ageDays === 0) {
    return "Today";
  }

  if (ageDays === 1) {
    return "1 day ago";
  }

  return `${ageDays} days ago`;

}


/* =========================================
   SECTION 06 - Dataset Status Badge
   ========================================= */

function StatusBadge({
  status,
  label,
}: {
  readonly status: DatasetStatus;
  readonly label: string;
}) {

  const visual = STATUS_VISUALS[status];

  const Icon = visual.icon;

  return (

    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        border px-2.5 py-1
        text-xs font-medium
        ${visual.className}
      `}
    >

      <Icon
        size={13}
        strokeWidth={2}
        aria-hidden="true"
      />

      {label}

    </span>

  );

}


/* =========================================
   SECTION 07 - Dataset Icon
   ========================================= */

function DatasetIcon({
  id,
}: {
  readonly id: DatasetIdentifier;
}) {

  const visual = DATASET_VISUALS[id];

  const Icon = visual.icon;

  return (

    <div
      className={`
        flex h-10 w-10 shrink-0
        items-center justify-center
        rounded-xl
        ${visual.background}
        ${visual.foreground}
      `}
    >

      <Icon
        size={20}
        strokeWidth={1.8}
        aria-hidden="true"
      />

    </div>

  );

}


/* =========================================
   SECTION 08 - Expanded Dataset Information
   ========================================= */

function DatasetInformation({
  dataset,
}: {
  readonly dataset: DatasetFreshnessItem;
}) {

  return (

    <div
      id={`dataset-info-${dataset.id}`}
      className="
        mx-5 mb-4 flex items-start
        gap-3 rounded-lg
        border border-slate-100
        bg-slate-50 px-4 py-3
      "
    >

      <Info
        size={16}
        className="
          mt-0.5 shrink-0
          text-slate-400
        "
        aria-hidden="true"
      />

      <div className="min-w-0">

        <p
          className="
            text-xs font-semibold
            text-slate-700
          "
        >
          About this dataset
        </p>

        <p
          className="
            mt-1 text-xs
            leading-relaxed
            text-slate-500
          "
        >
          {dataset.description}
        </p>

        <p
          className="
            mt-2 text-xs
            leading-relaxed
            text-slate-500
          "
        >
          Data age is calculated using the
          latest stored reporting date and
          the UTC report generation date.
        </p>

      </div>

    </div>

  );

}


/* =========================================
   SECTION 09 - Empty State
   ========================================= */

function EmptyState() {

  return (

    <div
      className="
        flex min-h-[220px]
        flex-col items-center
        justify-center gap-3
        px-6 py-10 text-center
      "
    >

      <div
        className="
          flex h-12 w-12
          items-center justify-center
          rounded-xl bg-slate-100
        "
      >

        <Database
          size={23}
          className="text-slate-400"
          aria-hidden="true"
        />

      </div>

      <div>

        <p
          className="
            text-sm font-medium
            text-slate-700
          "
        >
          Dataset information unavailable
        </p>

        <p
          className="
            mt-1 text-xs
            text-slate-500
          "
        >
          No verified dataset metadata
          is currently available.
        </p>

      </div>

    </div>

  );

}


/* =========================================
   SECTION 10 - Main Component
   ========================================= */

export default function DatasetFreshness({
  datasets,
}: DatasetFreshnessProps) {

  const [
    expandedDataset,
    setExpandedDataset,
  ] = useState<DatasetIdentifier | null>(
    null,
  );


  function toggleDataset(
    id: DatasetIdentifier,
  ) {

    setExpandedDataset(
      (current) =>
        current === id
          ? null
          : id,
    );

  }


  return (

    <section
      aria-labelledby="dataset-freshness-title"
      className="
        min-w-0 overflow-hidden
        rounded-2xl border
        border-slate-200
        bg-white shadow-sm
      "
    >

      {/* Section header */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          px-5 py-5 sm:px-6
        "
      >

        <div>

          <h2
            id="dataset-freshness-title"
            className="
              text-base font-semibold
              tracking-tight
              text-slate-900
            "
          >
            Dataset Freshness
          </h2>

          <p
            className="
              mt-1 text-xs
              leading-relaxed
              text-slate-500
            "
          >
            Latest available reporting dates
            across connected analytics datasets.
          </p>

        </div>

        <div
          className="
            inline-flex items-center
            gap-2 rounded-lg
            border border-slate-200
            bg-slate-50 px-3 py-1.5
            text-xs font-medium
            text-slate-600
          "
        >

          <Database
            size={14}
            className="text-slate-400"
            aria-hidden="true"
          />

          {datasets.length}

          {" "}

          {datasets.length === 1
            ? "dataset"
            : "datasets"}

        </div>

      </div>


      {/* Dataset table */}

      {datasets.length === 0 ? (

        <EmptyState />

      ) : (

        <div
          className="
            overflow-x-auto
            px-5 pb-3 sm:px-6
          "
        >

          <table
            className="
              w-full min-w-[780px]
              border-collapse text-left
            "
          >

            <thead>

              <tr
                className="
                  bg-slate-50
                  text-xs font-semibold
                  text-slate-600
                "
              >

                <th
                  scope="col"
                  className="
                    rounded-l-lg
                    px-4 py-3
                  "
                >
                  Dataset
                </th>

                <th
                  scope="col"
                  className="px-4 py-3"
                >
                  Source
                </th>

                <th
                  scope="col"
                  className="px-4 py-3"
                >
                  Latest Data
                </th>

                <th
                  scope="col"
                  className="px-4 py-3"
                >
                  Data Age
                </th>

                <th
                  scope="col"
                  className="px-4 py-3"
                >
                  Status
                </th>

                <th
                  scope="col"
                  className="
                    w-12 rounded-r-lg
                    px-3 py-3
                  "
                >

                  <span className="sr-only">
                    Dataset details
                  </span>

                </th>

              </tr>

            </thead>

            <tbody>

              {datasets.map((dataset) => {

                const expanded =
                  expandedDataset === dataset.id;

                return (

                  <Fragment key={dataset.id}>

                    <tr
                      className={`
                        border-b border-slate-100
                        transition-colors
                        ${
                          expanded
                            ? "bg-slate-50/60"
                            : "hover:bg-slate-50/70"
                        }
                      `}
                    >

                      {/* Dataset name */}

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                        "
                      >

                        <div
                          className="
                            flex items-center
                            gap-3
                          "
                        >

                          <DatasetIcon
                            id={dataset.id}
                          />

                          <span
                            className="
                              text-sm font-medium
                              text-slate-800
                            "
                          >
                            {dataset.name}
                          </span>

                        </div>

                      </td>


                      {/* Data source */}

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                          text-sm
                          text-slate-600
                        "
                      >
                        {dataset.source}
                      </td>


                      {/* Latest reporting date */}

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                        "
                      >

                        <div
                          className="
                            flex items-center
                            gap-2
                          "
                        >

                          <CalendarDays
                            size={15}
                            className="
                              shrink-0
                              text-slate-400
                            "
                            aria-hidden="true"
                          />

                          <span
                            className="
                              text-sm
                              tabular-nums
                              text-slate-700
                            "
                          >
                            {formatDate(
                              dataset.latestDate,
                            )}
                          </span>

                        </div>

                      </td>


                      {/* Reporting age */}

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                        "
                      >

                        <span
                          className={`
                            text-sm tabular-nums
                            ${
                              dataset.status === "delayed"
                                ? "font-medium text-amber-700"
                                : "text-slate-600"
                            }
                          `}
                        >
                          {formatAge(dataset.ageDays)}
                        </span>

                      </td>


                      {/* Availability status */}

                      <td className="px-4 py-4">

                        <StatusBadge
                          status={dataset.status}
                          label={dataset.statusLabel}
                        />

                      </td>


                      {/* Expand dataset information */}

                      <td
                        className="
                          px-3 py-4
                          text-right
                        "
                      >

                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={
                            expanded
                              ? `dataset-info-${dataset.id}`
                              : undefined
                          }
                          aria-label={
                            expanded
                              ? `Hide ${dataset.name} details`
                              : `Show ${dataset.name} details`
                          }
                          onClick={() =>
                            toggleDataset(dataset.id)
                          }
                          className="
                            inline-flex h-8 w-8
                            items-center justify-center
                            rounded-lg
                            text-slate-400
                            transition-colors
                            hover:bg-slate-100
                            hover:text-slate-700
                            focus-visible:outline-2
                            focus-visible:outline-offset-2
                            focus-visible:outline-teal-600
                          "
                        >

                          <ChevronDown
                            size={17}
                            className={`
                              transition-transform
                              duration-200
                              ${
                                expanded
                                  ? "rotate-180"
                                  : ""
                              }
                            `}
                            aria-hidden="true"
                          />

                        </button>

                      </td>

                    </tr>


                    {/* Expanded description */}

                    {expanded && (

                      <tr
                        className="
                          border-b
                          border-slate-100
                        "
                      >

                        <td
                          colSpan={6}
                          className="pt-3"
                        >

                          <DatasetInformation
                            dataset={dataset}
                          />

                        </td>

                      </tr>

                    )}

                  </Fragment>

                );

              })}

            </tbody>

          </table>

        </div>

      )}


      {/* Reporting information */}

      <div
        className="
          flex items-start gap-2
          border-t border-slate-100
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
          Reporting dates may vary across datasets.
          A successful synchronization can still
          contain an earlier Microsoft Graph
          reporting date.
        </p>

      </div>

    </section>

  );

}