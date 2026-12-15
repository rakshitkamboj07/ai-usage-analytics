import {
  useId,
  useLayoutEffect,
  useRef,
} from "react";

import {
  Activity,
  BadgeCheck,
  Building2,
  CalendarDays,
  CalendarCheck,
  CircleHelp,
  Clock3,
  Info,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  DepartmentViewModel,
  EmployeeViewModel,
  NullableString,
} from "../costCentres.types";

import {
  formatDate,
  formatNumber,
  formatPercentage,
  getAvatarColor,
  getEmployeeDisplayName,
  getReportingDays,
  getUsageFrequencyDisplay,
} from "../costCentres.utils";

import EmployeeLicenseBadges
  from "./EmployeeLicenseBadges";

import UsageFrequencyIndicator
  from "./UsageFrequencyIndicator";

/* =========================================
   AI Usage Pulse
   Employee Details Panel
   ========================================= */

interface EmployeeDetailsPanelProps {
  readonly employee: EmployeeViewModel;

  readonly department: DepartmentViewModel;

  readonly reportRefreshDate?: NullableString;

  readonly onClose: () => void;
}

/* =========================================
   01. Metric Card
   ========================================= */

interface EmployeeMetricCardProps {
  readonly label: string;

  readonly value: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconBackground: string;

  readonly iconColor: string;
}

function EmployeeMetricCard({
  label,
  value,
  description,
  icon: Icon,
  iconBackground,
  iconColor,
}: EmployeeMetricCardProps) {
  return (
    <div
      className="
        min-w-0
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
        transition-shadow
        hover:shadow-sm
      "
    >
      <div
        className={`
          flex
          h-9
          w-9
          items-center
          justify-center
          rounded-xl
          ${iconBackground}
        `}
      >
        <Icon
          size={18}
          strokeWidth={1.9}
          aria-hidden="true"
          className={iconColor}
        />
      </div>

      <p
        className="
          mt-4
          break-words
          text-xl
          font-bold
          tracking-tight
          text-slate-900
          tabular-nums
        "
      >
        {value}
      </p>

      <p
        className="
          mt-1
          text-xs
          font-semibold
          text-slate-700
        "
      >
        {label}
      </p>

      <p
        className="
          mt-1
          text-[11px]
          leading-4
          text-slate-500
        "
      >
        {description}
      </p>
    </div>
  );
}

/* =========================================
   02. Employee Premium Status
   ========================================= */

function PremiumStatus({
  employee,
}: {
  readonly employee: EmployeeViewModel;
}) {
  if (employee.hasBothProducts === true) {
    return (
      <span
        className="
          inline-flex
          items-center
          gap-1.5
          rounded-full
          border
          border-emerald-200
          bg-emerald-50
          px-3
          py-1.5
          text-xs
          font-medium
          text-emerald-700
        "
      >
        <BadgeCheck
          size={15}
          aria-hidden="true"
        />

        Both premium products
      </span>
    );
  }

  if (employee.hasAnyPremium === true) {
    return (
      <span
        className="
          inline-flex
          items-center
          gap-1.5
          rounded-full
          border
          border-violet-200
          bg-violet-50
          px-3
          py-1.5
          text-xs
          font-medium
          text-violet-700
        "
      >
        <Sparkles
          size={14}
          aria-hidden="true"
        />

        Premium license assigned
      </span>
    );
  }

  if (employee.hasAnyPremium === false) {
    return (
      <span
        className="
          inline-flex
          items-center
          gap-1.5
          rounded-full
          border
          border-slate-200
          bg-slate-50
          px-3
          py-1.5
          text-xs
          font-medium
          text-slate-600
        "
      >
        No premium license
      </span>
    );
  }

  return (
    <span
      className="
        inline-flex
        items-center
        gap-1.5
        rounded-full
        border
        border-amber-200
        bg-amber-50
        px-3
        py-1.5
        text-xs
        font-medium
        text-amber-700
      "
    >
      <CircleHelp
        size={14}
        aria-hidden="true"
      />

      License status unavailable
    </span>
  );
}

/* =========================================
   03. Employee Profile
   ========================================= */

interface EmployeeProfileProps {
  readonly employee: EmployeeViewModel;

  readonly department: DepartmentViewModel;
}

function EmployeeProfile({
  employee,
  department,
}: EmployeeProfileProps) {
  const displayName =
    getEmployeeDisplayName(
      employee.displayName,
    );

  const avatarColor = getAvatarColor(
    employee.displayName,
  );

  return (
    <section
      aria-label="Employee profile"
      className="
        overflow-hidden
        rounded-2xl
        border
        border-slate-200
        bg-white
      "
    >
      {/* Profile Banner */}

      <div
        className="
          relative
          h-24
          overflow-hidden
          bg-gradient-to-r
          from-slate-900
          via-blue-900
          to-indigo-800
        "
      >
        <div
          aria-hidden="true"
          className="
            absolute
            -right-8
            -top-16
            h-48
            w-48
            rounded-full
            border
            border-white/15
          "
        />

        <div
          aria-hidden="true"
          className="
            absolute
            -right-2
            -top-10
            h-36
            w-36
            rounded-full
            border
            border-white/15
          "
        />

        <div
          aria-hidden="true"
          className="
            absolute
            right-4
            top-4
            flex
            items-center
            gap-1.5
            rounded-full
            border
            border-white/15
            bg-white/10
            px-3
            py-1.5
            text-[10px]
            font-medium
            text-white
          "
        >
          <ShieldCheck size={13} />

          Restricted view
        </div>
      </div>

      {/* Employee Information */}

      <div className="relative px-5 pb-5">
        <div
          aria-hidden="true"
          className={`
            -mt-9
            flex
            h-[76px]
            w-[76px]
            items-center
            justify-center
            rounded-2xl
            border-4
            border-white
            text-2xl
            font-bold
            shadow-sm
            ${avatarColor}
          `}
        >
          {employee.initials}
        </div>

        <h3
          className="
            mt-4
            break-words
            text-xl
            font-bold
            tracking-tight
            text-slate-900
          "
        >
          {displayName}
        </h3>

        <div className="mt-2 flex items-start gap-2">
          <Building2
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-slate-400"
          />

          <p className="break-words text-sm text-slate-600">
            {department.name}
          </p>
        </div>

        {department.costCentre && (
          <div className="mt-2 text-xs text-slate-500">
            Cost centre{" "}
            <span className="font-semibold text-slate-700">
              {department.costCentre}
            </span>
          </div>
        )}

        <div className="mt-4">
          <PremiumStatus
            employee={employee}
          />
        </div>
      </div>
    </section>
  );
}

/* =========================================
   04. Section Heading
   ========================================= */

interface SectionHeadingProps {
  readonly title: string;

  readonly description?: string;
}

function SectionHeading({
  title,
  description,
}: SectionHeadingProps) {
  return (
    <div className="mb-4">
      <h3
        className="
          text-sm
          font-semibold
          tracking-tight
          text-slate-900
        "
      >
        {title}
      </h3>

      {description && (
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </p>
      )}
    </div>
  );
}

/* =========================================
   05. Employee Activity Overview
   ========================================= */

function EmployeeActivityOverview({
  employee,
}: {
  readonly employee: EmployeeViewModel;
}) {
  const reportingDays =
    getReportingDays(
      employee.reportingPeriod,
    );

  const activeDays =
    employee.activeDays === null
      ? "—"
      : `${formatNumber(
          employee.activeDays,
        )} / ${reportingDays}`;

  const averagePrompts =
    employee.averagePromptsPerActiveDay === null
      ? "—"
      : employee.averagePromptsPerActiveDay
          .toLocaleString("en-IN", {
            maximumFractionDigits: 2,
          });

  return (
    <section aria-label="Copilot activity overview">
      <SectionHeading
        title="Copilot Activity Overview"
        description={`Recorded activity during the last ${reportingDays} reporting days.`}
      />

      <div className="grid grid-cols-2 gap-3">
        <EmployeeMetricCard
          label="Active Days"
          value={activeDays}
          description="Days with recorded activity"
          icon={CalendarCheck}
          iconBackground="bg-blue-50"
          iconColor="text-blue-600"
        />

        <EmployeeMetricCard
          label="Total Prompts"
          value={formatNumber(
            employee.totalPrompts,
          )}
          description="Across reported Copilot apps"
          icon={MessageSquare}
          iconBackground="bg-violet-50"
          iconColor="text-violet-600"
        />

        <EmployeeMetricCard
          label="Prompts per Active Day"
          value={averagePrompts}
          description="Average on recorded active days"
          icon={Activity}
          iconBackground="bg-emerald-50"
          iconColor="text-emerald-600"
        />

        <EmployeeMetricCard
          label="Active Day Share"
          value={formatPercentage(
            employee.activityPercentage,
          )}
          description="Share of reporting calendar days"
          icon={CalendarDays}
          iconBackground="bg-cyan-50"
          iconColor="text-cyan-600"
        />
      </div>
    </section>
  );
}

/* =========================================
   06. Last Recorded Activity
   ========================================= */

function LastActivityCard({
  employee,
}: {
  readonly employee: EmployeeViewModel;
}) {
  const available =
    employee.lastActivityDate !== null;

  return (
    <section
      aria-label="Last recorded Copilot activity"
      className="
        flex
        items-center
        gap-4
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-4
      "
    >
      <div
        className="
          flex
          h-11
          w-11
          shrink-0
          items-center
          justify-center
          rounded-xl
          bg-amber-50
          text-amber-600
        "
      >
        <Clock3
          size={21}
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500">
          Last Recorded Copilot Activity
        </p>

        <p
          className={`
            mt-1
            text-base
            font-semibold
            ${
              available
                ? "text-slate-900"
                : "text-slate-400"
            }
          `}
        >
          {formatDate(
            employee.lastActivityDate,
          )}
        </p>
      </div>

      <CalendarDays
        size={18}
        aria-hidden="true"
        className="shrink-0 text-slate-300"
      />
    </section>
  );
}

/* =========================================
   07. Activity Summary

   Uses observed data only.
   No employee performance scoring.
   ========================================= */

function EmployeeActivitySummary({
  employee,
}: {
  readonly employee: EmployeeViewModel;
}) {
  const frequency =
    getUsageFrequencyDisplay(
      employee.usageFrequency,
    );

  const reportingDays =
    getReportingDays(
      employee.reportingPeriod,
    );

  if (
    employee.activeDays === null ||
    employee.activityStatus === "unavailable"
  ) {
    return (
      <section
        className="
          rounded-2xl
          border
          border-amber-200
          bg-amber-50
          p-5
        "
      >
        <div className="flex items-start gap-3">
          <CircleHelp
            size={19}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-amber-600"
          />

          <div>
            <h4 className="text-sm font-semibold text-amber-900">
              Activity information unavailable
            </h4>

            <p className="mt-2 text-xs leading-5 text-amber-800">
              Recorded active days are unavailable
              for this reporting period. No usage
              conclusion can be made from missing
              activity information.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (employee.activityStatus === "inactive") {
    return (
      <section
        className="
          rounded-2xl
          border
          border-slate-200
          bg-slate-50
          p-5
        "
      >
        <div className="flex items-start gap-3">
          <Info
            size={19}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-slate-500"
          />

          <div>
            <h4 className="text-sm font-semibold text-slate-800">
              No recorded active days
            </h4>

            <p className="mt-2 text-xs leading-5 text-slate-600">
              The selected Copilot report recorded
              zero active days across the{" "}
              {reportingDays}-day reporting period.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Copilot usage summary"
      className="
        rounded-2xl
        border
        border-blue-100
        bg-blue-50/60
        p-5
      "
    >
      <div className="flex items-start gap-3">
        <div
          className="
            flex
            h-9
            w-9
            shrink-0
            items-center
            justify-center
            rounded-xl
            bg-blue-100
            text-blue-600
          "
        >
          <Activity
            size={18}
            aria-hidden="true"
          />
        </div>

        <div>
          <h4 className="text-sm font-semibold text-blue-900">
            Usage Summary
          </h4>

          <p className="mt-2 text-xs leading-5 text-blue-800">
            Copilot activity was recorded on{" "}
            <strong>
              {formatNumber(
                employee.activeDays,
              )}
            </strong>{" "}
            of {reportingDays} reporting days.
          </p>

          {employee.totalPrompts !== null && (
            <p className="mt-2 text-xs leading-5 text-blue-800">
              The report contains{" "}
              <strong>
                {formatNumber(
                  employee.totalPrompts,
                )}
              </strong>{" "}
              prompts across supported Copilot
              applications.
            </p>
          )}

          <p className="mt-2 text-xs leading-5 text-blue-800">
            The recorded usage frequency falls
            within the{" "}
            <strong>{frequency.label}</strong>{" "}
            dashboard category.
          </p>
        </div>
      </div>
    </section>
  );
}

/* =========================================
   08. Reporting Information
   ========================================= */

interface ReportingInformationProps {
  readonly employee: EmployeeViewModel;

  readonly reportRefreshDate:
    NullableString;
}

function ReportingInformation({
  employee,
  reportRefreshDate,
}: ReportingInformationProps) {
  const days = getReportingDays(
    employee.reportingPeriod,
  );

  return (
    <section
      className="
        rounded-2xl
        border
        border-slate-200
        bg-slate-50
        p-5
      "
    >
      <div className="flex items-center gap-2">
        <Info
          size={16}
          aria-hidden="true"
          className="text-slate-500"
        />

        <h4 className="text-xs font-semibold text-slate-700">
          Reporting Information
        </h4>
      </div>

      <dl className="mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-xs text-slate-500">
            Activity source
          </dt>

          <dd className="text-xs font-medium text-slate-800">
            Microsoft Graph
          </dd>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-xs text-slate-500">
            Reporting period
          </dt>

          <dd className="text-xs font-medium text-slate-800">
            {days} days
          </dd>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-xs text-slate-500">
            Report refreshed
          </dt>

          <dd className="text-xs font-medium text-slate-800">
            {formatDate(reportRefreshDate)}
          </dd>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <dt className="text-xs text-slate-500">
            Active days available
          </dt>

          <dd
            className={`
              text-xs
              font-medium
              ${
                employee.activityAvailable
                  ? "text-emerald-700"
                  : "text-slate-500"
              }
            `}
          >
            {employee.activityAvailable
              ? "Available"
              : "Unavailable"}
          </dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="text-[11px] leading-5 text-slate-500">
          License assignments reflect directory
          information. Copilot activity comes
          from the selected reporting period.
          Teams Premium-specific activity is
          unavailable.
        </p>

        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          Usage frequency describes recorded
          activity and does not measure employee
          productivity or work quality.
        </p>
      </div>
    </section>
  );
}

/* =========================================
   09. Main Employee Details Panel
   ========================================= */

export default function EmployeeDetailsPanel({
  employee,
  department,
  reportRefreshDate = null,
  onClose,
}: EmployeeDetailsPanelProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const titleId = useId();

  const descriptionId = useId();

  /* =======================================
     Native Modal and Focus Management
     ======================================= */

  useLayoutEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    if (!dialog.open) {
      dialog.showModal();
    }

    document.body.style.overflow = "hidden";

    const reducedMotion =
      window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

    const animation = reducedMotion
      ? null
      : dialog.animate(
          [
            {
              transform: "translateX(100%)",
              opacity: 0.6,
            },
            {
              transform: "translateX(0)",
              opacity: 1,
            },
          ],
          {
            duration: 260,

            easing:
              "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        );

    return () => {
      animation?.cancel();

      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow =
        previousOverflow;

      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus({
          preventScroll: true,
        });
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (
          event.target !== event.currentTarget
        ) {
          return;
        }

        const bounds =
          event.currentTarget
            .getBoundingClientRect();

        const outside =
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom;

        if (outside) {
          onClose();
        }
      }}
      className="
        fixed
        inset-y-0
        left-auto
        right-0
        m-0
        h-dvh
        max-h-none
        w-full
        max-w-[520px]
        overflow-hidden
        border-0
        bg-white
        p-0
        text-slate-900
        shadow-2xl
        backdrop:bg-slate-950/40
        backdrop:backdrop-blur-[2px]
      "
    >
      <div className="flex h-full min-h-0 flex-col">

        {/* Panel Header */}

        <header
          className="
            flex
            shrink-0
            items-center
            justify-between
            gap-4
            border-b
            border-slate-200
            bg-white
            px-5
            py-5
            sm:px-6
          "
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className="
                text-lg
                font-semibold
                tracking-tight
                text-slate-900
              "
            >
              Employee Details
            </h2>

            <p
              id={descriptionId}
              className="mt-1 text-xs text-slate-500"
            >
              License assignments and recorded
              Copilot activity
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee details"
            title="Close employee details"
            className="
              flex
              h-10
              w-10
              shrink-0
              items-center
              justify-center
              rounded-xl
              border
              border-slate-200
              bg-white
              text-slate-500
              transition-colors
              hover:bg-slate-100
              hover:text-slate-900
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
            "
          >
            <X
              size={20}
              aria-hidden="true"
            />
          </button>
        </header>

        {/* Scrollable Panel Content */}

        <div
          className="
            min-h-0
            flex-1
            overflow-y-auto
            overscroll-contain
            bg-slate-50/50
            px-5
            py-6
            sm:px-6
          "
        >
          <div className="space-y-7">

            {/* Profile */}

            <EmployeeProfile
              employee={employee}
              department={department}
            />

            {/* License Portfolio */}

            <section>
              <SectionHeading
                title="License Portfolio"
                description="Current premium product assignments"
              />

              <EmployeeLicenseBadges
                copilotPaid={
                  employee.copilotPaid
                }
                teamsPremium={
                  employee.teamsPremium
                }
              />
            </section>

            {/* Activity Overview */}

            <EmployeeActivityOverview
              employee={employee}
            />

            {/* Frequency */}

            <UsageFrequencyIndicator
              activeDays={employee.activeDays}
              period={employee.reportingPeriod}
              showPercentage
              showActiveDays
            />

            {/* Last Recorded Activity */}

            <LastActivityCard
              employee={employee}
            />

            {/* Employee Usage Summary */}

            <EmployeeActivitySummary
              employee={employee}
            />

            {/* Reporting Information */}

            <ReportingInformation
              employee={employee}
              reportRefreshDate={
                reportRefreshDate
              }
            />
          </div>
        </div>

        {/* Panel Footer */}

        <footer
          className="
            flex
            shrink-0
            items-center
            justify-between
            gap-4
            border-t
            border-slate-200
            bg-white
            px-5
            py-4
            sm:px-6
          "
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={15}
              aria-hidden="true"
              className="shrink-0 text-slate-400"
            />

            <span className="text-[11px] text-slate-500">
              Authorized internal access
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="
              rounded-xl
              bg-slate-900
              px-6
              py-2.5
              text-sm
              font-medium
              text-white
              transition-colors
              hover:bg-slate-800
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-blue-500
              focus-visible:ring-offset-2
            "
          >
            Close
          </button>
        </footer>
      </div>
    </dialog>
  );
}