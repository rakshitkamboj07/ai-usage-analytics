/* =========================================================
   AI Usage Pulse
   Recommendations Dashboard - Supporting Evidence
   ========================================================= */

import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Database,
  Info,
  Layers3,
  Ticket,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  RecommendationRow,
} from "../recommendations.mapper";

import {
  formatDate,
  formatEvidenceLabel,
  formatEvidenceValue,
  formatNumber,
  formatPercentage,
} from "../recommendations.utils";

/* =========================================================
   SECTION 01 - Component Properties
   ========================================================= */

interface RecommendationEvidenceProps {

  readonly item: RecommendationRow;

}

/* =========================================================
   SECTION 02 - Evidence Data Types
   ========================================================= */

type EvidenceData =
  RecommendationRow["evidence"];

interface EvidenceMetricProps {

  readonly label: string;

  readonly value: string;

  readonly icon: LucideIcon;

  readonly iconClass: string;

  readonly valueClass?: string;

}

interface EvidenceProgressProps {

  readonly label: string;

  readonly percentage: number | null;

  readonly barClass: string;

  readonly valueClass: string;

  readonly description: string;

}

interface EvidenceMessageProps {

  readonly message: string;

  readonly type:
    | "warning"
    | "information"
    | "success";

}

/* =========================================================
   SECTION 03 - Safe Numeric Evidence Extraction
   ========================================================= */

function getEvidenceNumber(
  evidence: EvidenceData,
  key: string,
): number | null {

  const value = evidence[key];

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}

/* =========================================================
   SECTION 04 - Safe Count Extraction
   ========================================================= */

function getEvidenceCount(
  evidence: EvidenceData,
  key: string,
): number | null {

  const value = getEvidenceNumber(
    evidence,
    key,
  );

  if (
    value === null ||
    !Number.isSafeInteger(value)
  ) {
    return null;
  }

  return value;
}

/* =========================================================
   SECTION 05 - Safe Text Extraction
   ========================================================= */

function getEvidenceText(
  evidence: EvidenceData,
  key: string,
): string | null {

  const value = evidence[key];

  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  return value.trim();
}

/* =========================================================
   SECTION 06 - Individual Evidence Metric
   ========================================================= */

function EvidenceMetric({
  label,
  value,
  icon: Icon,
  iconClass,
  valueClass = "text-slate-900",
}: EvidenceMetricProps) {

  return (

    <div
      className="
        flex min-w-0
        items-center gap-3
        rounded-lg
        border border-slate-200
        bg-white
        px-3 py-3
      "
    >

      <div
        className={[
          "flex h-9 w-9",
          "shrink-0",
          "items-center justify-center",
          "rounded-lg",
          iconClass,
        ].join(" ")}
      >

        <Icon
          size={17}
          strokeWidth={1.8}
          aria-hidden="true"
        />

      </div>

      <div className="min-w-0">

        <p
          className="
            text-[11px]
            font-medium
            leading-4
            text-slate-500
          "
        >
          {label}
        </p>

        <p
          className={[
            "mt-0.5",
            "text-lg font-bold",
            "leading-6",
            "tracking-tight",
            "tabular-nums",
            "break-words",

            value === "—"
              ? "text-slate-400"
              : valueClass,

          ].join(" ")}
        >
          {value}
        </p>

      </div>

    </div>

  );
}

/* =========================================================
   SECTION 07 - Percentage Progress Indicator
   ========================================================= */

function EvidenceProgress({
  label,
  percentage,
  barClass,
  valueClass,
  description,
}: EvidenceProgressProps) {

  const available =
    percentage !== null &&
    Number.isFinite(percentage);

  const visualPercentage = available
    ? Math.min(100, Math.max(0, percentage))
    : 0;

  return (

    <div
      className="
        rounded-xl
        border border-slate-200
        bg-slate-50/70
        p-3.5
      "
    >

      <div
        className="
          flex items-center
          justify-between
          gap-3
        "
      >

        <span
          className="
            text-xs
            font-semibold
            text-slate-700
          "
        >
          {label}
        </span>

        <span
          className={[
            "text-xl",
            "font-bold",
            "tracking-tight",
            "tabular-nums",

            available
              ? valueClass
              : "text-slate-400",

          ].join(" ")}
        >

          {formatPercentage(percentage)}

        </span>

      </div>

      {/* Progress Bar */}

      {available ? (

        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={visualPercentage}
          aria-valuetext={formatPercentage(percentage)}
          className="
            mt-3
            h-2 w-full
            overflow-hidden
            rounded-full
            bg-slate-200
          "
        >

          <div
            className={[
              "h-full rounded-full",
              "transition-all duration-500",
              "motion-reduce:transition-none",
              barClass,
            ].join(" ")}
            style={{
              width: `${visualPercentage}%`,
            }}
          />

        </div>

      ) : (

        <p
          className="
            mt-3
            text-[11px]
            text-slate-500
          "
        >

          Percentage unavailable

        </p>

      )}

      {/* Progress Description */}

      <div
        className="
          mt-2
          flex flex-wrap
          items-center
          justify-between
          gap-2
        "
      >

        <p
          className="
            text-[11px]
            leading-4
            text-slate-500
          "
        >
          {description}
        </p>

        {available && (

          <span
            className="
              text-[10px]
              font-medium
              text-slate-400
            "
          >

            100% reference

          </span>

        )}

      </div>

    </div>

  );
}

/* =========================================================
   SECTION 08 - Contextual Evidence Message
   ========================================================= */

function EvidenceMessage({
  message,
  type,
}: EvidenceMessageProps) {

  const styles = {

    warning: {
      container:
        "border-red-100 bg-red-50/80",

      text:
        "text-red-700",

      icon:
        AlertTriangle,
    },

    information: {
      container:
        "border-blue-100 bg-blue-50/80",

      text:
        "text-blue-700",

      icon:
        Info,
    },

    success: {
      container:
        "border-emerald-100 bg-emerald-50/80",

      text:
        "text-emerald-700",

      icon:
        CheckCircle2,
    },

  } as const;

  const config = styles[type];

  const Icon = config.icon;

  return (

    <div
      className={[
        "flex items-start gap-2.5",
        "rounded-lg border",
        "px-3 py-2.5",
        config.container,
      ].join(" ")}
    >

      <Icon
        size={15}
        strokeWidth={1.9}
        aria-hidden="true"
        className={[
          "mt-0.5 shrink-0",
          config.text,
        ].join(" ")}
      />

      <p
        className={[
          "text-[11px]",
          "font-medium",
          "leading-[18px]",
          config.text,
        ].join(" ")}
      >
        {message}
      </p>

    </div>

  );
}

/* =========================================================
   SECTION 09 - Evidence Date
   ========================================================= */

function EvidenceDate({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string | null;
}) {

  return (

    <div
      className="
        flex flex-wrap
        items-center gap-1.5
        text-[11px]
        text-slate-500
      "
    >

      <CalendarDays
        size={13}
        strokeWidth={1.8}
        aria-hidden="true"
        className="text-slate-400"
      />

      <span>{label}</span>

      <span className="font-medium text-slate-700">

        {formatDate(value)}

      </span>

    </div>

  );
}

/* =========================================================
   SECTION 10 - License Optimization Evidence
   ========================================================= */

function LicenseEvidence({
  item,
}: RecommendationEvidenceProps) {

  const evidence = item.evidence;

  const enabledSeats =
    getEvidenceCount(
      evidence,
      "enabled_seats",
    );

  const assignedSeats =
    getEvidenceCount(
      evidence,
      "consumed_seats",
    );

  const availableSeats =
    getEvidenceCount(
      evidence,
      "available_seats",
    );

  const excessSeats =
    getEvidenceCount(
      evidence,
      "overallocated_seats",
    );

  const utilization =
    getEvidenceNumber(
      evidence,
      "utilization_percent",
    );

  const snapshotDate =
    getEvidenceText(
      evidence,
      "snapshot_date",
    );

  const overallocated =
    (excessSeats !== null && excessSeats > 0) ||
    (utilization !== null && utilization > 100);

  const allocationDescription =
    assignedSeats !== null &&
    enabledSeats !== null
      ? `${formatNumber(assignedSeats)} assigned / ${formatNumber(enabledSeats)} enabled seats`
      : "Assignment comparison unavailable";

  return (

    <div className="space-y-3">

      {/* License Evidence Metrics */}

      <div
        className="
          grid grid-cols-1
          gap-2.5
          sm:grid-cols-2
        "
      >

        <EvidenceMetric
          label="Enabled Seats"
          value={formatNumber(enabledSeats)}
          icon={Layers3}
          iconClass="bg-blue-50 text-blue-600"
        />

        <EvidenceMetric
          label="Assigned Seats"
          value={formatNumber(assignedSeats)}
          icon={UserCheck}
          iconClass="bg-violet-50 text-violet-600"
        />

        <EvidenceMetric
          label="Available Seats"
          value={formatNumber(availableSeats)}
          icon={Ticket}
          iconClass="bg-emerald-50 text-emerald-600"
          valueClass="text-emerald-700"
        />

        <EvidenceMetric
          label="Excess Assignments"
          value={formatNumber(excessSeats)}
          icon={AlertTriangle}
          iconClass={
            overallocated
              ? "bg-red-50 text-red-600"
              : "bg-slate-100 text-slate-500"
          }
          valueClass={
            overallocated
              ? "text-red-600"
              : "text-slate-700"
          }
        />

      </div>

      {/* Utilization Progress */}

      <EvidenceProgress
        label="License Utilization"
        percentage={utilization}
        barClass={
          overallocated
            ? "bg-red-500"
            : "bg-blue-600"
        }
        valueClass={
          overallocated
            ? "text-red-600"
            : "text-blue-600"
        }
        description={allocationDescription}
      />

      {/* Overallocation Insight */}

      {excessSeats !== null &&
        excessSeats > 0 && (

          <EvidenceMessage
            type="warning"
            message={
              `${formatNumber(excessSeats)} ${
                excessSeats === 1
                  ? "assignment exceeds"
                  : "assignments exceed"
              } the reported enabled capacity. Review subscription and licensing records.`
            }
          />

        )}

      {/* Availability Insight */}

      {availableSeats !== null &&
        availableSeats > 0 &&
        !overallocated && (

          <EvidenceMessage
            type="information"
            message={
              `${formatNumber(availableSeats)} enabled ${
                availableSeats === 1
                  ? "seat is"
                  : "seats are"
              } currently unassigned. Review upcoming demand and subscription commitments.`
            }
          />

        )}

      {/* Inventory Source Date */}

      <EvidenceDate
        label="Inventory snapshot"
        value={snapshotDate}
      />

    </div>

  );
}

/* =========================================================
   SECTION 11 - Copilot Adoption Evidence
   ========================================================= */

function AdoptionEvidence({
  item,
}: RecommendationEvidenceProps) {

  const evidence = item.evidence;

  const reportedUsers =
    getEvidenceCount(
      evidence,
      "reported_users",
    );

  const activeUsers =
    getEvidenceCount(
      evidence,
      "active_users",
    );

  const inactiveUsers =
    getEvidenceCount(
      evidence,
      "inactive_reported_users",
    );

  const reportedAdoption =
    getEvidenceNumber(
      evidence,
      "adoption_percent",
    );

  const adoptionRate =
    reportedAdoption !== null &&
    reportedAdoption <= 100
      ? reportedAdoption
      : null;

  const refreshDate =
    getEvidenceText(
      evidence,
      "report_refresh_date",
    );

  const reportPeriod =
    getEvidenceText(
      evidence,
      "report_period",
    );

  const adoptionDescription =
    activeUsers !== null &&
    reportedUsers !== null
      ? `${formatNumber(activeUsers)} active out of ${formatNumber(reportedUsers)} reported users`
      : "Adoption comparison unavailable";

  return (

    <div className="space-y-3">

      {/* Adoption Metrics */}

      <div
        className="
          grid grid-cols-1
          gap-2.5
          sm:grid-cols-2
        "
      >

        <EvidenceMetric
          label="Reported Users"
          value={formatNumber(reportedUsers)}
          icon={Users}
          iconClass="bg-blue-50 text-blue-600"
        />

        <EvidenceMetric
          label="Active Users"
          value={formatNumber(activeUsers)}
          icon={UserCheck}
          iconClass="bg-emerald-50 text-emerald-600"
          valueClass="text-emerald-700"
        />

        <EvidenceMetric
          label="No Recorded Activity"
          value={formatNumber(inactiveUsers)}
          icon={UserMinus}
          iconClass="bg-amber-50 text-amber-600"
          valueClass="text-amber-700"
        />

        <EvidenceMetric
          label="Reporting Period"
          value={formatEvidenceValue(
            "report_period",
            reportPeriod,
          )}
          icon={CalendarDays}
          iconClass="bg-violet-50 text-violet-600"
        />

      </div>

      {/* Adoption Percentage */}

      <EvidenceProgress
        label="Copilot Adoption Rate"
        percentage={adoptionRate}
        barClass="bg-emerald-500"
        valueClass="text-emerald-700"
        description={adoptionDescription}
      />

      {/* Adoption Opportunity */}

      {inactiveUsers !== null &&
        inactiveUsers > 0 && (

          <EvidenceMessage
            type="information"
            message={
              `${formatNumber(inactiveUsers)} reported ${
                inactiveUsers === 1
                  ? "user had"
                  : "users had"
              } no recorded Copilot activity during this reporting period. Consider onboarding and organization-wide training.`
            }
          />

        )}

      {/* Source Information */}

      <EvidenceDate
        label="Report refreshed"
        value={refreshDate}
      />

    </div>

  );
}

/* =========================================================
   SECTION 12 - Generic Supporting Evidence

   Supports future recommendation types and
   data quality recommendations.
   ========================================================= */

function GenericEvidence({
  item,
}: RecommendationEvidenceProps) {

  const entries = Object.entries(
    item.evidence,
  );

  if (entries.length === 0) {

    return (

      <div
        className="
          flex items-start gap-3
          rounded-lg
          border border-slate-200
          bg-slate-50
          p-4
        "
      >

        <Database
          size={18}
          strokeWidth={1.8}
          aria-hidden="true"
          className="shrink-0 text-slate-400"
        />

        <div>

          <p
            className="
              text-xs
              font-semibold
              text-slate-700
            "
          >

            Evidence unavailable

          </p>

          <p
            className="
              mt-1
              text-[11px]
              leading-5
              text-slate-500
            "
          >

            Additional supporting metrics were not
            supplied with this recommendation.

          </p>

        </div>

      </div>

    );
  }

  return (

    <dl
      className="
        divide-y divide-slate-100
        overflow-hidden
        rounded-lg
        border border-slate-200
        bg-white
      "
    >

      {entries.map(([key, value]) => (

        <div
          key={key}
          className="
            flex flex-wrap
            items-center
            justify-between
            gap-3
            px-3.5 py-3
          "
        >

          <dt
            className="
              text-xs
              font-medium
              text-slate-500
            "
          >

            {formatEvidenceLabel(key)}

          </dt>

          <dd
            className="
              max-w-full
              break-words
              text-xs
              font-semibold
              tabular-nums
              text-slate-900
            "
          >

            {formatEvidenceValue(
              key,
              value,
            )}

          </dd>

        </div>

      ))}

    </dl>

  );
}

/* =========================================================
   SECTION 13 - Main Supporting Evidence Component
   ========================================================= */

export default function RecommendationEvidence({
  item,
}: RecommendationEvidenceProps) {

  const isLicenseRecommendation =
    item.code === "license_overallocation" ||
    item.code === "review_available_licenses";

  const isAdoptionRecommendation =
    item.code === "improve_copilot_adoption";

  return (

    <section
      aria-label="Supporting evidence"
      className="space-y-3.5"
    >

      {/* Evidence Section Header */}

      <div
        className="
          flex flex-wrap
          items-center
          justify-between
          gap-2
        "
      >

        <div className="flex items-center gap-2">

          <div
            className="
              flex h-8 w-8
              items-center justify-center
              rounded-lg
              bg-blue-50
              text-blue-600
            "
          >

            <BarChart3
              size={17}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </div>

          <h3
            className="
              text-sm
              font-semibold
              text-slate-900
            "
          >

            Supporting Evidence

          </h3>

        </div>

        {(isLicenseRecommendation ||
          isAdoptionRecommendation) && (

          <span
            className="
              inline-flex
              items-center gap-1.5
              rounded-full
              border border-slate-200
              bg-slate-50
              px-2.5 py-1
              text-[10px]
              font-medium
              text-slate-600
            "
          >

            <Database
              size={11}
              strokeWidth={1.8}
              aria-hidden="true"
            />

            Microsoft Graph

          </span>

        )}

      </div>

      {/* Dynamic Evidence Rendering */}

      {isLicenseRecommendation ? (

        <LicenseEvidence item={item} />

      ) : isAdoptionRecommendation ? (

        <AdoptionEvidence item={item} />

      ) : (

        <GenericEvidence item={item} />

      )}

    </section>

  );
}