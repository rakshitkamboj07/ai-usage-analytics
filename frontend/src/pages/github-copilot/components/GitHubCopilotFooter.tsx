import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Database,
  Info,
  X,
} from "lucide-react";

/* ============================================================
   01 - Component Properties
   ============================================================ */

export interface GitHubReportingQuality {

  readonly reporting_days: number;

  readonly observed_days: number;

  readonly missing_days: number;

  readonly complete_reporting_period: boolean;

  readonly reporting_coverage_percentage: number;

  readonly last_synchronized_at: string;

}

interface GitHubCopilotFooterProps {

  readonly quality?: GitHubReportingQuality | null;

  readonly reportStart?: string | null;

  readonly reportEnd?: string | null;

  readonly source?: string;

  readonly description?: string;

  readonly limitations?: readonly string[];

}

/* ============================================================
   02 - Default Reporting Information
   ============================================================ */

const DEFAULT_LIMITATIONS = [

  "Analytics are based on the latest synchronized GitHub Copilot enterprise reporting data.",

  "GitHub reporting data may be subject to a publication delay.",

  "Missing observations are treated as unavailable rather than zero activity.",

  "Developers can use multiple Copilot features during the same reporting period.",

  "Refreshing the dashboard retrieves the latest synchronized database snapshot.",

] as const;

/* ============================================================
   03 - Date Formatting
   ============================================================ */

function formatDate(
  value: string | null | undefined,
): string {

  if (!value) {
    return "—";
  }

  const date = new Date(
    `${value}T00:00:00Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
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

/* ============================================================
   04 - Synchronization Timestamp
   ============================================================ */

function formatSyncTime(
  value: string | null | undefined,
): string {

  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  const formatted = new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    },
  ).format(date);

  return `${formatted} IST`;

}

/* ============================================================
   05 - Reporting Status
   ============================================================ */

function getReportingStatus(
  quality: GitHubReportingQuality | null | undefined,
) {

  if (
    !quality ||
    quality.reporting_days <= 0 ||
    quality.observed_days <= 0
  ) {

    return {

      label: "Data unavailable",

      icon: AlertCircle,

      className:
        "border-slate-200 bg-slate-50 text-slate-600",

    };

  }

  if (
    quality.complete_reporting_period &&
    quality.observed_days === quality.reporting_days &&
    quality.missing_days === 0
  ) {

    return {

      label: "Complete reporting period",

      icon: CheckCircle2,

      className:
        "border-emerald-200 bg-emerald-50 text-emerald-700",

    };

  }

  return {

    label: "Partial reporting period",

    icon: AlertCircle,

    className:
      "border-amber-200 bg-amber-50 text-amber-700",

  };

}

/* ============================================================
   06 - Common GitHub Copilot Footer
   ============================================================ */

export default function GitHubCopilotFooter({

  quality,

  reportStart,

  reportEnd,

  source = "GitHub Copilot Enterprise Metrics",

  description =
    "GitHub Copilot usage and engagement analytics.",

  limitations = DEFAULT_LIMITATIONS,

}: GitHubCopilotFooterProps) {

  const [showInformation, setShowInformation] =
    useState(false);

  const informationId = useId();

  const informationRef =
    useRef<HTMLDivElement>(null);

  const buttonRef =
    useRef<HTMLButtonElement>(null);

  const status = getReportingStatus(quality);

  const StatusIcon = status.icon;

  const hasPeriod = Boolean(
    reportStart && reportEnd,
  );

  /* ==========================================================
     07 - Information Panel Controls
     ========================================================== */

  useEffect(() => {

    if (!showInformation) {
      return;
    }

    function handleOutsideClick(
      event: PointerEvent,
    ) {

      const target = event.target;

      if (
        target instanceof Node &&
        !informationRef.current?.contains(target)
      ) {

        setShowInformation(false);

      }

    }

    function handleEscape(
      event: KeyboardEvent,
    ) {

      if (event.key === "Escape") {

        setShowInformation(false);

        buttonRef.current?.focus();

      }

    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick,
    );

    document.addEventListener(
      "keydown",
      handleEscape,
    );

    return () => {

      document.removeEventListener(
        "pointerdown",
        handleOutsideClick,
      );

      document.removeEventListener(
        "keydown",
        handleEscape,
      );

    };

  }, [showInformation]);

  /* ==========================================================
     08 - Footer Layout
     ========================================================== */

  return (

    <footer
      aria-label="GitHub Copilot reporting information"
      className="
        rounded-xl
        border border-slate-200
        bg-white
        shadow-sm
      "
    >

      <div
        className="
          flex flex-col gap-5
          px-5 py-4
          xl:flex-row
          xl:items-center
          xl:justify-between
        "
      >

        {/* ====================================================
            Data Source
            ==================================================== */}

        <div className="flex min-w-0 items-center gap-3">

          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl
              bg-slate-100
              text-slate-600
            "
          >

            <Database
              size={19}
              aria-hidden="true"
            />

          </div>

          <div className="min-w-0">

            <p
              className="
                text-xs font-semibold
                text-slate-800
              "
            >
              {source}
            </p>

            <p
              className="
                mt-1 text-[11px]
                leading-4 text-slate-500
              "
            >

              {quality ? (

                <>
                  {quality.observed_days}
                  {" of "}
                  {quality.reporting_days}
                  {" reporting days synchronized"}
                </>

              ) : (

                "Reporting coverage unavailable"

              )}

            </p>

          </div>

        </div>

        {/* ====================================================
            Reporting Period
            ==================================================== */}

        <div
          className="
            flex flex-wrap
            items-center
            gap-x-8 gap-y-4
          "
        >

          <div className="flex items-center gap-2.5">

            <CalendarDays
              size={16}
              aria-hidden="true"
              className="shrink-0 text-slate-400"
            />

            <div>

              <p
                className="
                  text-[10px] font-medium
                  uppercase tracking-wide
                  text-slate-500
                "
              >
                Reporting Period
              </p>

              <p
                className="
                  mt-1 text-[11px]
                  font-medium text-slate-700
                "
              >

                {hasPeriod
                  ? `${formatDate(reportStart)} – ${formatDate(reportEnd)}`
                  : "Unavailable"}

              </p>

            </div>

          </div>

          {/* Last Synchronization */}

          <div className="flex items-center gap-2.5">

            <Clock3
              size={16}
              aria-hidden="true"
              className="shrink-0 text-slate-400"
            />

            <div>

              <p
                className="
                  text-[10px] font-medium
                  uppercase tracking-wide
                  text-slate-500
                "
              >
                Last Synchronized
              </p>

              <p
                className="
                  mt-1 text-[11px]
                  font-medium text-slate-700
                "
              >

                {formatSyncTime(
                  quality?.last_synchronized_at,
                )}

              </p>

            </div>

          </div>

        </div>

        {/* ====================================================
            Reporting Status
            ==================================================== */}

        <div
          className="
            flex shrink-0
            items-center gap-3
          "
        >

          <div
            className={`
              inline-flex items-center gap-1.5
              rounded-full border
              px-3 py-1.5
              text-[11px] font-medium
              ${status.className}
            `}
          >

            <StatusIcon
              size={14}
              aria-hidden="true"
            />

            {status.label}

          </div>

          {/* ==================================================
              Information Popover
              ================================================== */}

          <div
            ref={informationRef}
            className="relative"
          >

            <button
              ref={buttonRef}
              type="button"
              aria-label="View reporting information"
              aria-expanded={showInformation}
              aria-controls={
                showInformation
                  ? informationId
                  : undefined
              }
              title="Reporting information"
              onClick={() =>
                setShowInformation(
                  (previous) => !previous,
                )
              }
              className={`
                flex h-8 w-8
                items-center justify-center
                rounded-lg border
                transition-colors
                focus-visible:outline-2
                focus-visible:outline-teal-600

                ${
                  showInformation
                    ? "border-teal-200 bg-teal-50 text-teal-700"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }
              `}
            >

              <Info size={16} />

            </button>

            {showInformation && (

              <div
                id={informationId}
                role="region"
                aria-label="Reporting methodology"
                className="
                  absolute bottom-full
                  right-0 z-50 mb-3
                  w-64 max-w-[80vw]
                  rounded-xl border
                  border-slate-200
                  bg-white p-4
                  shadow-xl
                  sm:w-80
                "
              >

                <div
                  className="
                    flex items-center
                    justify-between gap-3
                  "
                >

                  <h3
                    className="
                      text-sm font-semibold
                      text-slate-900
                    "
                  >
                    Reporting Information
                  </h3>

                  <button
                    type="button"
                    aria-label="Close reporting information"
                    onClick={() => {

                      setShowInformation(false);

                      buttonRef.current?.focus();

                    }}
                    className="
                      rounded-md p-1
                      text-slate-400
                      hover:bg-slate-100
                      hover:text-slate-700
                    "
                  >

                    <X size={15} />

                  </button>

                </div>

                <p
                  className="
                    mt-3 text-xs
                    leading-5 text-slate-600
                  "
                >
                  {description}
                </p>

                <div
                  className="
                    my-3 border-t
                    border-slate-100
                  "
                />

                <ul className="space-y-2.5">

                  {limitations.map((item) => (

                    <li
                      key={item}
                      className="
                        flex items-start gap-2
                        text-[11px] leading-5
                        text-slate-500
                      "
                    >

                      <span
                        className="
                          mt-2 h-1.5 w-1.5
                          shrink-0 rounded-full
                          bg-teal-500
                        "
                      />

                      <span>
                        {item}
                      </span>

                    </li>

                  ))}

                </ul>

                {quality && (

                  <div
                    className="
                      mt-4 rounded-lg
                      bg-slate-50 p-3
                    "
                  >

                    <div
                      className="
                        flex items-center
                        justify-between gap-3
                      "
                    >

                      <span className="text-xs text-slate-500">
                        Data coverage
                      </span>

                      <span
                        className="
                          text-xs font-semibold
                          text-slate-800
                        "
                      >
                        {quality.reporting_coverage_percentage.toFixed(1)}%
                      </span>

                    </div>

                    <div
                      className="
                        mt-2 h-1.5
                        overflow-hidden
                        rounded-full bg-slate-200
                      "
                    >

                      <div
                        className={`
                          h-full rounded-full
                          ${
                            quality.complete_reporting_period
                              ? "bg-emerald-500"
                              : "bg-amber-500"
                          }
                        `}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              quality.reporting_coverage_percentage,
                            ),
                          )}%`,
                        }}
                      />

                    </div>

                  </div>

                )}

              </div>

            )}

          </div>

        </div>

      </div>

    </footer>

  );

}