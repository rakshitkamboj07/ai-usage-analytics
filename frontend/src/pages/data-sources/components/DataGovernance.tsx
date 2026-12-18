import { useState } from "react";

import {
  BookOpen,
  ShieldCheck,
  ChevronDown,
  Search,
  Database,
  Info,
  FileText,
  LockKeyhole,
  CalendarDays,
  EyeOff,
  CircleCheck,
  SearchX,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  DataDefinition,
} from "../dataSources.types";


/* =========================================
   SECTION 01 - Component Properties
   ========================================= */

interface DataGovernanceProps {

  readonly definitions:
    readonly DataDefinition[];

  readonly sourceLimitations:
    readonly string[];

}


/* =========================================
   SECTION 02 - Governance Configuration
   ========================================= */

interface GovernanceItem {

  readonly id: string;

  readonly title: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconBackground: string;

  readonly iconColor: string;

}


const GOVERNANCE_ITEMS:
  readonly GovernanceItem[] = [

    {

      id: "operational-metadata",

      title: "Operational Metadata",

      description:
        "This monitoring page displays dataset dates, synchronization outcomes and historical inventory coverage.",

      icon: Database,

      iconBackground: "bg-teal-50",

      iconColor: "text-teal-700",

    },

    {

      id: "employee-privacy",

      title: "Employee Privacy",

      description:
        "Individual employee names, email addresses, personal activity records and prompt content are excluded from this monitoring response.",

      icon: EyeOff,

      iconBackground: "bg-violet-50",

      iconColor: "text-violet-700",

    },

    {

      id: "access-control",

      title: "Access Control",

      description:
        "Access to monitoring information is subject to backend authentication and applicable data release controls.",

      icon: LockKeyhole,

      iconBackground: "bg-blue-50",

      iconColor: "text-blue-700",

    },

    {

      id: "historical-integrity",

      title: "Historical Data Integrity",

      description:
        "Missing or incomplete inventory snapshots remain identifiable. Historical observations are not estimated or replaced with zero values.",

      icon: CalendarDays,

      iconBackground: "bg-indigo-50",

      iconColor: "text-indigo-700",

    },

  ];


/* =========================================
   SECTION 03 - Metric Definition Card
   ========================================= */

function DefinitionCard({
  definition,
}: {
  readonly definition: DataDefinition;
}) {

  return (

    <article
      className="
        rounded-xl border
        border-slate-200
        bg-white p-4
        transition-colors
        hover:border-teal-200
      "
    >

      <div
        className="
          flex items-start gap-3
        "
      >

        <div
          className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg bg-slate-100
            text-slate-600
          "
        >

          <FileText
            size={17}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0 flex-1">

          <h4
            className="
              text-sm font-semibold
              text-slate-800
            "
          >
            {definition.title}
          </h4>

          <p
            className="
              mt-2 text-xs
              leading-relaxed
              text-slate-500
            "
          >
            {definition.description}
          </p>

        </div>

      </div>


      {/* Data source reference */}

      <div
        className="
          mt-4 flex items-start gap-2
          border-t border-slate-100
          pt-3
        "
      >

        <Database
          size={13}
          className="
            mt-0.5 shrink-0
            text-slate-400
          "
          aria-hidden="true"
        />

        <p
          className="
            text-[11px] leading-relaxed
            text-slate-500
          "
        >

          <span
            className="
              font-medium text-slate-600
            "
          >
            Source:
          </span>

          {" "}

          {definition.source}

        </p>

      </div>

    </article>

  );

}


/* =========================================
   SECTION 04 - Metric Dictionary
   ========================================= */

function MetricDictionary({
  definitions,
}: {
  readonly definitions:
    readonly DataDefinition[];
}) {

  const [search, setSearch] =
    useState("");

  const normalizedSearch = search
    .trim()
    .toLowerCase();

  const filteredDefinitions =
    definitions.filter((definition) => {

      if (!normalizedSearch) {
        return true;
      }

      return [

        definition.title,

        definition.description,

        definition.source,

      ].some((value) =>

        value
          .toLowerCase()
          .includes(normalizedSearch),

      );

    });


  return (

    <div>

      {/* Dictionary header */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >

        <div
          className="
            flex items-center gap-3
          "
        >

          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl bg-blue-50
              text-blue-700
            "
          >

            <BookOpen
              size={20}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <div>

            <div
              className="
                flex items-center gap-2
              "
            >

              <h3
                className="
                  text-sm font-semibold
                  text-slate-800
                "
              >
                Metric Dictionary
              </h3>

              <span
                className="
                  rounded-full bg-slate-100
                  px-2 py-0.5 text-[11px]
                  font-medium text-slate-600
                "
              >
                {definitions.length}
              </span>

            </div>

            <p
              className="
                mt-1 text-xs
                text-slate-500
              "
            >
              Definitions, calculations and
              reporting methodology.
            </p>

          </div>

        </div>


        {/* Search field */}

        <div
          className="
            relative w-full
            sm:w-64
          "
        >

          <Search
            size={16}
            className="
              pointer-events-none
              absolute left-3 top-1/2
              -translate-y-1/2
              text-slate-400
            "
            aria-hidden="true"
          />

          <input
            type="search"
            value={search}
            aria-label="Search metric definitions"
            placeholder="Search metric definitions..."
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="
              h-10 w-full rounded-lg
              border border-slate-200
              bg-white pl-9 pr-3
              text-sm text-slate-700
              outline-none
              placeholder:text-slate-400
              focus:border-teal-500
              focus:ring-2
              focus:ring-teal-100
            "
          />

        </div>

      </div>


      {/* Metric cards */}

      {filteredDefinitions.length > 0 ? (

        <div
          className="
            mt-5 grid grid-cols-1
            gap-4 md:grid-cols-2
            xl:grid-cols-3
          "
        >

          {filteredDefinitions.map(
            (definition) => (

              <DefinitionCard
                key={definition.id}
                definition={definition}
              />

            ),
          )}

        </div>

      ) : (

        <div
          className="
            mt-5 flex min-h-[180px]
            flex-col items-center
            justify-center gap-3
            rounded-xl border
            border-dashed border-slate-200
            bg-slate-50/50 p-6
            text-center
          "
        >

          <SearchX
            size={28}
            className="text-slate-400"
            aria-hidden="true"
          />

          <div>

            <p
              className="
                text-sm font-medium
                text-slate-700
              "
            >
              No matching definitions
            </p>

            <p
              className="
                mt-1 text-xs
                text-slate-500
              "
            >
              Try another metric or keyword.
            </p>

          </div>

          {search.length > 0 && (

            <button
              type="button"
              onClick={() => setSearch("")}
              className="
                text-xs font-medium
                text-teal-700
                hover:underline
              "
            >
              Clear search
            </button>

          )}

        </div>

      )}

    </div>

  );

}


/* =========================================
   SECTION 05 - Privacy and Governance
   ========================================= */

function PrivacyGovernance() {

  return (

    <div>

      <div
        className="
          flex items-center gap-3
        "
      >

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-teal-50
            text-teal-700
          "
        >

          <ShieldCheck
            size={20}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

        <div>

          <h3
            className="
              text-sm font-semibold
              text-slate-800
            "
          >
            Data Privacy and Governance
          </h3>

          <p
            className="
              mt-1 text-xs
              text-slate-500
            "
          >
            How monitoring information
            is handled and presented.
          </p>

        </div>

      </div>


      {/* Governance information */}

      <div
        className="
          mt-5 grid grid-cols-1
          gap-4 md:grid-cols-2
        "
      >

        {GOVERNANCE_ITEMS.map((item) => {

          const Icon = item.icon;

          return (

            <article
              key={item.id}
              className="
                flex items-start gap-3
                rounded-xl border
                border-slate-100
                bg-slate-50/60 p-4
              "
            >

              <div
                className={`
                  flex h-10 w-10 shrink-0
                  items-center justify-center
                  rounded-xl
                  ${item.iconBackground}
                  ${item.iconColor}
                `}
              >

                <Icon
                  size={19}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />

              </div>

              <div>

                <h4
                  className="
                    text-sm font-medium
                    text-slate-800
                  "
                >
                  {item.title}
                </h4>

                <p
                  className="
                    mt-1.5 text-xs
                    leading-relaxed
                    text-slate-500
                  "
                >
                  {item.description}
                </p>

              </div>

            </article>

          );

        })}

      </div>

    </div>

  );

}


/* =========================================
   SECTION 06 - Source Limitations
   ========================================= */

function ReportingLimitations({
  limitations,
}: {
  readonly limitations:
    readonly string[];
}) {

  if (limitations.length === 0) {
    return null;
  }


  return (

    <div
      className="
        rounded-xl border
        border-sky-100
        bg-sky-50/50 p-5
      "
    >

      <div
        className="
          flex items-center gap-2
        "
      >

        <Info
          size={18}
          className="
            shrink-0 text-sky-700
          "
          aria-hidden="true"
        />

        <h3
          className="
            text-sm font-semibold
            text-slate-800
          "
        >
          Reporting Limitations
        </h3>

      </div>


      <ul className="mt-4 space-y-3">

        {limitations.map(
          (limitation, index) => (

            <li
              key={`${index}-${limitation}`}
              className="
                flex items-start gap-2.5
              "
            >

              <CircleCheck
                size={14}
                className="
                  mt-0.5 shrink-0
                  text-sky-600
                "
                aria-hidden="true"
              />

              <span
                className="
                  text-xs leading-relaxed
                  text-slate-600
                "
              >
                {limitation}
              </span>

            </li>

          ),
        )}

      </ul>

    </div>

  );

}


/* =========================================
   SECTION 07 - Main Component
   ========================================= */

export default function DataGovernance({
  definitions,
  sourceLimitations,
}: DataGovernanceProps) {

  const [expanded, setExpanded] =
    useState(false);


  return (

    <section
      aria-labelledby="data-governance-title"
      className="
        min-w-0 overflow-hidden
        rounded-2xl border
        border-slate-200
        bg-white shadow-sm
      "
    >

      {/* Collapsible header */}

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="data-governance-content"
        onClick={() =>
          setExpanded((current) => !current)
        }
        className="
          flex w-full items-center
          justify-between gap-4
          px-5 py-5 text-left
          transition-colors
          hover:bg-slate-50/70
          focus-visible:outline-2
          focus-visible:-outline-offset-2
          focus-visible:outline-teal-600
          sm:px-6
        "
      >

        <span
          className="
            flex min-w-0
            items-center gap-3
          "
        >

          <span
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl bg-blue-50
              text-blue-700
            "
          >

            <BookOpen
              size={22}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </span>

          <span className="min-w-0">

            <span
              id="data-governance-title"
              className="
                block text-sm font-semibold
                tracking-tight text-slate-900
                sm:text-base
              "
            >
              Metric Definitions and Privacy
            </span>

            <span
              className="
                mt-1 block text-xs
                leading-relaxed
                text-slate-500
              "
            >
              Explore calculation methodology,
              reporting limitations and
              data governance.
            </span>

          </span>

        </span>


        {/* Definition count and expand button */}

        <span
          className="
            flex shrink-0
            items-center gap-4
          "
        >

          <span
            className="
              hidden items-center gap-2
              rounded-lg border
              border-slate-200
              bg-slate-50 px-3 py-1.5
              text-xs font-medium
              text-slate-600 sm:inline-flex
            "
          >

            <FileText
              size={14}
              aria-hidden="true"
            />

            {definitions.length} definitions

          </span>

          <span
            className="
              flex h-8 w-8
              items-center justify-center
              rounded-lg text-slate-500
            "
          >

            <ChevronDown
              size={20}
              aria-hidden="true"
              className={`
                transition-transform
                duration-200
                motion-reduce:transition-none
                ${
                  expanded
                    ? "rotate-180"
                    : ""
                }
              `}
            />

          </span>

        </span>

      </button>


      {/* Expandable content */}

      <div
        id="data-governance-content"
        hidden={!expanded}
        className="
          border-t border-slate-100
        "
      >

        {expanded && (

          <div
            className="
              space-y-6 px-5
              py-6 sm:px-6
            "
          >

            {/* Metric dictionary */}

            <MetricDictionary
              definitions={definitions}
            />


            {/* Privacy information */}

            <div
              className="
                border-t border-slate-100
                pt-6
              "
            >

              <PrivacyGovernance />

            </div>


            {/* Backend-provided limitations */}

            <ReportingLimitations
              limitations={sourceLimitations}
            />

          </div>

        )}

      </div>

    </section>

  );

}