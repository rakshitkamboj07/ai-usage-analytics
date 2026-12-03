
/* =========================================
   AI Usage Pulse - Engagement Segments
   ========================================= */

export interface EngagementSegment {
  id: string;

  label: string;

  percentage: number;

  color: string;
}

/* =========================================
   Live Engagement Data
   ========================================= */

export interface EngagementReport {
  readonly reportedUsers: number;

  readonly activeUsers: number;

  readonly inactiveUsers: number;
}

/* =========================================
   Component Properties

   Preserve compatibility with existing
   illustrative chart consumers.
   ========================================= */

interface LegacyEngagementChartProps {
  readonly reportMode?: false;

  readonly data: readonly EngagementSegment[];

  readonly isIllustrative?: boolean;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

interface ReportEngagementChartProps {
  readonly reportMode: true;

  readonly report: EngagementReport | null;

  readonly isIllustrative?: false;

  readonly isLoading?: boolean;

  readonly unavailableReason?: string;
}

type EngagementChartProps =
  | LegacyEngagementChartProps
  | ReportEngagementChartProps;

/* =========================================
   Formatting
   ========================================= */

const numberFormatter = new Intl.NumberFormat(
  "en-US",
);

const percentageFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

/* =========================================
   Internal Chart Row
   ========================================= */

interface EngagementChartRow {
  readonly id: string;

  readonly label: string;

  readonly percentage: number;

  readonly color: string;

  readonly count: number | null;
}

/* =========================================
   Validate Report Counts
   ========================================= */

function isValidCount(
  value: number,
): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isValidReport(
  report: EngagementReport,
): boolean {
  return (
    isValidCount(report.reportedUsers) &&
    isValidCount(report.activeUsers) &&
    isValidCount(report.inactiveUsers) &&

    report.reportedUsers > 0 &&

    report.activeUsers <=
      report.reportedUsers &&

    report.inactiveUsers ===
      report.reportedUsers -
        report.activeUsers
  );
}

/* =========================================
   Build Live Engagement Rows
   ========================================= */

function buildReportRows(
  report: EngagementReport | null,
): readonly EngagementChartRow[] {
  if (
    report === null ||
    !isValidReport(report)
  ) {
    return [];
  }

  return [
    {
      id: "active-reported-users",

      label: "Active users",

      percentage:
        (
          report.activeUsers /
          report.reportedUsers
        ) * 100,

      color: "#0D9488",

      count: report.activeUsers,
    },

    {
      id: "inactive-reported-users",

      label: "Inactive reported users",

      percentage:
        (
          report.inactiveUsers /
          report.reportedUsers
        ) * 100,

      color: "#94A3B8",

      count: report.inactiveUsers,
    },
  ];
}

/* =========================================
   Validate Legacy Engagement Rows
   ========================================= */

function buildLegacyRows(
  data: readonly EngagementSegment[],
): readonly EngagementChartRow[] {
  const ids = new Set<string>();

  const rows: EngagementChartRow[] = [];

  for (const segment of data) {
    if (
      typeof segment.id !== "string" ||
      segment.id.trim().length === 0 ||

      ids.has(segment.id) ||

      typeof segment.label !== "string" ||
      segment.label.trim().length === 0 ||

      !Number.isFinite(segment.percentage) ||

      segment.percentage < 0 ||
      segment.percentage > 100 ||

      typeof segment.color !== "string" ||
      segment.color.trim().length === 0
    ) {
      return [];
    }

    ids.add(segment.id);

    rows.push({
      id: segment.id,

      label: segment.label,

      percentage: segment.percentage,

      color: segment.color,

      count: null,
    });
  }

  return rows;
}

/* =========================================
   Main Engagement Chart
   ========================================= */

export default function EngagementChart(
  props: EngagementChartProps,
) {
  const reportMode =
    props.reportMode === true;

  const isIllustrative =
    reportMode
      ? false
      : props.isIllustrative ?? true;

  const isLoading =
    props.isLoading === true;

  const report =
    props.reportMode === true
      ? props.report
      : null;

  const rows =
    props.reportMode === true
      ? buildReportRows(props.report)
      : buildLegacyRows(props.data);

  const hasData =
    !isLoading &&
    rows.length > 0;

  const unavailableMessage =
    props.unavailableReason ??
    "No engagement data available.";

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-5 shadow-sm
      "
      aria-label="Engagement Segments"
      aria-busy={isLoading}
    >
      {/* ===================================
          Section Heading
          =================================== */}

      <div
        className="
          mb-6 flex flex-wrap items-start
          justify-between gap-2
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-bold
              text-slate-900
            "
          >
            Engagement Segments
          </h2>

          <p
            className="
              mt-1 text-xs text-slate-500
            "
          >
            {reportMode
              ? "Reported Copilot users · Last 90 days"
              : "All Copilot Users"}
          </p>
        </div>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2 py-1
              text-[10px] font-medium
              text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {/* ===================================
          Loading State
          =================================== */}

      {isLoading && (
        <div
          role="status"
          className="
            flex min-h-[160px] flex-1
            items-center justify-center
            text-sm text-slate-500
          "
        >
          Loading engagement analytics...
        </div>
      )}

      {/* ===================================
          Unavailable State
          =================================== */}

      {!isLoading && !hasData && (
        <div
          role="status"
          className="
            flex min-h-[160px] flex-1
            items-center justify-center
            px-3 py-8 text-center
            text-sm text-slate-500
          "
        >
          {unavailableMessage}
        </div>
      )}

      {/* ===================================
          Engagement Progress Bars
          =================================== */}

      {hasData && (
        <div className="space-y-5">
          {rows.map((segment) => {
            const percentageLabel =
              reportMode
                ? percentageFormatter.format(
                    segment.percentage,
                  )
                : segment.percentage.toFixed(0);

            const countLabel =
              segment.count !== null
                ? numberFormatter.format(
                    segment.count,
                  )
                : null;

            return (
              <div
                key={segment.id}
                className="space-y-2"
              >
                <div
                  className="
                    flex items-center
                    justify-between gap-3
                  "
                >
                  <span
                    className="
                      text-xs font-medium
                      text-slate-700
                    "
                  >
                    {segment.label}
                  </span>

                  <span
                    className="
                      shrink-0 text-xs font-bold
                      text-slate-900 tabular-nums
                    "
                  >
                    {countLabel !== null
                      ? `${countLabel} (${percentageLabel}%)`
                      : `${percentageLabel}%`}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={segment.label}
                  aria-valuenow={
                    segment.percentage
                  }
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={
                    countLabel !== null
                      ? `${countLabel} users, ${percentageLabel}%`
                      : `${percentageLabel}%`
                  }
                  className="
                    h-3 overflow-hidden
                    rounded-md bg-slate-100
                  "
                >
                  <div
                    className={
                      reportMode
                        ? "h-full rounded-md"
                        : "h-full rounded-md transition-all duration-700 ease-out"
                    }
                    style={{
                      width:
                        `${segment.percentage}%`,

                      backgroundColor:
                        segment.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================
          Report Population Summary
          =================================== */}

      {reportMode &&
        hasData &&
        report !== null && (
          <div
            className="
              mt-6 border-t
              border-slate-100 pt-4
            "
          >
            <div
              className="
                flex items-center
                justify-between gap-3
              "
            >
              <span
                className="
                  text-xs font-medium
                  text-slate-600
                "
              >
                Total reported users
              </span>

              <span
                className="
                  text-sm font-bold
                  text-slate-900 tabular-nums
                "
              >
                {numberFormatter.format(
                  report.reportedUsers,
                )}
              </span>
            </div>

            <p
              className="
                mt-4 text-[11px]
                leading-relaxed text-slate-500
              "
            >
              Engagement is calculated within
              the reported Copilot population.
              Inactive reported users do not
              represent unused licenses or
              inactive employees across the
              organization.
            </p>
          </div>
        )}
    </section>
  );
}
