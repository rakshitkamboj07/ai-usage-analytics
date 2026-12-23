/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Sources and Limitations
   ========================================================= */

import {
  useId,
  useState,
} from "react";

import {
  CalendarDays,
  ChevronDown,
  Database,
  FileText,
  Info,
  Layers3,
  ShieldCheck,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

/* =========================================================
   SECTION 01 - Component Properties
   ========================================================= */

interface RecommendationSourceLimitationsProps {

  readonly sourceLimitations: readonly string[];

  readonly reportingPeriod: string;

  readonly reportRefreshDate: string;

  readonly licenseSnapshotDate: string;

  readonly loading?: boolean;

}

/* =========================================================
   SECTION 02 - Source Metadata Properties
   ========================================================= */

interface SourceMetadataProps {

  readonly label: string;

  readonly value: string;

  readonly icon: LucideIcon;

  readonly iconClass: string;

}

/* =========================================================
   SECTION 03 - Individual Source Metadata
   ========================================================= */

function SourceMetadata({
  label,
  value,
  icon: Icon,
  iconClass,
}: SourceMetadataProps) {

  const available =
    Boolean(value.trim()) &&
    value !== "—" &&
    value !== "Reporting period unavailable";

  return (

    <div
      className="
        flex min-w-0
        items-center gap-3
        rounded-lg
        border border-slate-200
        bg-slate-50/60
        px-3 py-3
      "
    >

      <div
        className={[
          "flex h-8 w-8",
          "shrink-0",
          "items-center justify-center",
          "rounded-lg",
          iconClass,
        ].join(" ")}
      >

        <Icon
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <div className="min-w-0">

        <p
          className="
            text-[11px]
            font-medium
            text-slate-500
          "
        >

          {label}

        </p>

        <p
          className={[
            "mt-0.5",
            "break-words",
            "text-xs",
            "font-semibold",
            "leading-5",

            available
              ? "text-slate-800"
              : "text-slate-400",

          ].join(" ")}
        >

          {available ? value : "Unavailable"}

        </p>

      </div>

    </div>

  );

}

/* =========================================================
   SECTION 04 - Loading Skeleton
   ========================================================= */

function SourceLimitationsSkeleton() {

  return (

    <div
      role="status"
      aria-label="Loading reporting information"
      className="
        flex items-center gap-3
        rounded-xl
        border border-slate-200
        bg-white
        px-4 py-3.5
        shadow-sm
      "
    >

      <div
        aria-hidden="true"
        className="
          h-9 w-9
          shrink-0
          rounded-lg
          bg-slate-100
          motion-safe:animate-pulse
        "
      />

      <div className="flex-1 space-y-2">

        <div
          aria-hidden="true"
          className="
            h-3.5 w-48
            max-w-full
            rounded
            bg-slate-100
            motion-safe:animate-pulse
          "
        />

        <div
          aria-hidden="true"
          className="
            h-2.5 w-72
            max-w-full
            rounded
            bg-slate-100
            motion-safe:animate-pulse
          "
        />

      </div>

    </div>

  );

}

/* =========================================================
   SECTION 05 - Individual Reporting Limitation
   ========================================================= */

interface LimitationItemProps {

  readonly text: string;

  readonly index: number;

}

function LimitationItem({
  text,
  index,
}: LimitationItemProps) {

  return (

    <li
      className="
        flex items-start gap-3
        rounded-lg
        border border-slate-100
        bg-white
        px-3 py-2.5
        transition-colors
        hover:bg-slate-50
      "
    >

      <span
        aria-hidden="true"
        className="
          flex h-5 w-5
          shrink-0
          items-center justify-center
          rounded-md
          bg-blue-50
          text-[10px]
          font-semibold
          tabular-nums
          text-blue-600
        "
      >

        {String(index + 1).padStart(2, "0")}

      </span>

      <p
        className="
          min-w-0
          break-words
          text-xs
          leading-5
          text-slate-600
        "
      >

        {text}

      </p>

    </li>

  );

}

/* =========================================================
   SECTION 06 - Main Component
   ========================================================= */

export default function RecommendationSourceLimitations({
  sourceLimitations,
  reportingPeriod,
  reportRefreshDate,
  licenseSnapshotDate,
  loading = false,
}: RecommendationSourceLimitationsProps) {

  const [expanded, setExpanded] =
    useState(false);

  const contentId = useId();

  const headingId = useId();

  /* Remove empty and duplicate limitation messages */

  const limitations = Array.from(

    new Set(

      sourceLimitations
        .map(value => value.trim())
        .filter(value => value.length > 0),

    ),

  );

  const limitationCount =
    limitations.length;

  /* Loading state */

  if (loading) {

    return <SourceLimitationsSkeleton />;

  }

  return (

    <section
      aria-labelledby={headingId}
      className="
        w-full
        overflow-hidden
        rounded-xl
        border border-slate-200
        bg-white
        shadow-sm
      "
    >

      {/* =================================================
          Collapsible Header
          ================================================= */}

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() =>
          setExpanded(previous => !previous)
        }
        className="
          flex w-full
          items-center
          justify-between
          gap-4
          px-4 py-3.5
          text-left

          transition-colors

          hover:bg-slate-50/80

          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-inset
          focus-visible:ring-blue-500

          sm:px-5
        "
      >

        {/* Header Identity */}

        <span
          className="
            flex min-w-0
            items-center gap-3
          "
        >

          <span
            className="
              flex h-9 w-9
              shrink-0
              items-center justify-center
              rounded-lg
              bg-blue-50
              text-blue-600
            "
          >

            <Info
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </span>

          <span className="block min-w-0">

            <span
              id={headingId}
              className="
                block
                text-sm
                font-semibold
                text-slate-900
              "
            >

              Data Sources & Reporting Limitations

            </span>

            <span
              className="
                mt-0.5
                block
                text-[11px]
                leading-4
                text-slate-500
              "
            >

              Review data coverage, reporting dates
              and interpretation guidance.

            </span>

          </span>

        </span>

        {/* Header Controls */}

        <span
          className="
            flex shrink-0
            items-center gap-3
          "
        >

          {/* Source Indicator */}

          <span
            className="
              hidden
              items-center gap-1.5
              rounded-full
              border border-slate-200
              bg-slate-50
              px-2.5 py-1
              text-[11px]
              font-medium
              text-slate-600
              lg:inline-flex
            "
          >

            <Database
              size={12}
              strokeWidth={1.8}
              aria-hidden="true"
            />

            Microsoft Graph

          </span>

          {/* Limitation Count */}

          {limitationCount > 0 && (

            <span
              className="
                hidden
                items-center gap-1
                rounded-full
                border border-amber-100
                bg-amber-50
                px-2.5 py-1
                text-[11px]
                font-medium
                text-amber-700
                sm:inline-flex
              "
            >

              {limitationCount}

              {limitationCount === 1
                ? " limitation"
                : " limitations"}

            </span>

          )}

          {/* Expand / Collapse Arrow */}

          <span
            className="
              flex h-7 w-7
              shrink-0
              items-center justify-center
              rounded-lg
              bg-slate-100
              text-slate-500
            "
          >

            <ChevronDown
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
              className={[
                "transition-transform duration-200",
                "motion-reduce:transition-none",

                expanded
                  ? "rotate-180"
                  : "rotate-0",

              ].join(" ")}
            />

          </span>

        </span>

      </button>

      {/* =================================================
          Expandable Content
          ================================================= */}

      <div
        id={contentId}
        hidden={!expanded}
      >

        <div
          className="
            space-y-5
            border-t border-slate-100
            p-4
            sm:p-5
          "
        >

          {/* =============================================
              Source Metadata
              ============================================= */}

          <section>

            <div
              className="
                mb-3
                flex items-center gap-2
              "
            >

              <Database
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="text-blue-600"
              />

              <h3
                className="
                  text-xs
                  font-semibold
                  text-slate-900
                "
              >

                Data Source Information

              </h3>

            </div>

            <div
              className="
                grid grid-cols-1
                gap-3
                md:grid-cols-3
              "
            >

              <SourceMetadata
                label="Copilot Reporting Period"
                value={reportingPeriod}
                icon={CalendarDays}
                iconClass="bg-blue-50 text-blue-600"
              />

              <SourceMetadata
                label="Copilot Report Refreshed"
                value={reportRefreshDate}
                icon={FileText}
                iconClass="bg-emerald-50 text-emerald-600"
              />

              <SourceMetadata
                label="License Inventory Snapshot"
                value={licenseSnapshotDate}
                icon={Layers3}
                iconClass="bg-violet-50 text-violet-600"
              />

            </div>

          </section>

          {/* =============================================
              Dynamic Backend Limitations
              ============================================= */}

          <section
            className="
              border-t border-slate-100
              pt-4
            "
          >

            <div
              className="
                mb-3
                flex flex-wrap
                items-center
                justify-between
                gap-2
              "
            >

              <div
                className="
                  flex items-center gap-2
                "
              >

                <Info
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="text-amber-600"
                />

                <h3
                  className="
                    text-xs
                    font-semibold
                    text-slate-900
                  "
                >

                  Reporting Limitations

                </h3>

              </div>

              <span
                className="
                  text-[11px]
                  font-medium
                  text-slate-500
                "
              >

                {limitationCount} reporting notes

              </span>

            </div>

            {limitationCount > 0 ? (

              <ol
                className="
                  grid grid-cols-1
                  gap-2
                  lg:grid-cols-2
                "
              >

                {limitations.map((limitation, index) => (

                  <LimitationItem
                    key={limitation}
                    text={limitation}
                    index={index}
                  />

                ))}

              </ol>

            ) : (

              <div
                className="
                  rounded-lg
                  border border-dashed
                  border-slate-200
                  bg-slate-50
                  px-4 py-4
                  text-xs
                  leading-5
                  text-slate-500
                "
              >

                No additional reporting limitations
                were supplied with this response.

              </div>

            )}

          </section>

          {/* =============================================
              Governance Information
              ============================================= */}

          <div
            className="
              flex items-start gap-3
              rounded-xl
              border border-blue-100
              bg-blue-50/60
              px-4 py-3
            "
          >

            <ShieldCheck
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
              className="
                mt-0.5
                shrink-0
                text-blue-600
              "
            />

            <div>

              <h3
                className="
                  text-xs
                  font-semibold
                  text-blue-900
                "
              >

                Governance & Responsible Use

              </h3>

              <p
                className="
                  mt-1
                  text-[11px]
                  leading-[18px]
                  text-blue-800
                "
              >

                Recommendations support administrative
                review and decision-making. License
                assignments, financial commitments and
                employee-related decisions require
                independent verification by the
                responsible teams.

              </p>

            </div>

          </div>

        </div>

      </div>

    </section>

  );

}