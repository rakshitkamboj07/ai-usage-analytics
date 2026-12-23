import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  History,
  Timer,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  formatAdminDateTime,
  formatAdminNumber,
} from "../admin.utils";


/* ============================================================
   AI Usage Pulse
   Administration Dashboard - Automation Overview

   Responsibilities
   - Display latest successful synchronization
   - Display latest synchronization attempt
   - Display available scheduling information
   - Display currently running executions
   - Preserve unavailable monitoring information
   ============================================================ */


// ============================================================
// SECTION 01 - Component Properties
// ============================================================

export interface AdminAutomationOverviewProps {

  readonly data: AdminOverview;

}


// ============================================================
// SECTION 02 - Automation Metric Definition
// ============================================================

interface AutomationMetric {

  readonly id: string;

  readonly title: string;

  readonly value: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly iconClass: string;

  readonly valueClass: string;

}


// ============================================================
// SECTION 03 - Individual Automation Metric
// ============================================================

function AutomationMetricCard({

  metric,

}: {

  readonly metric: AutomationMetric;

}) {

  const Icon = metric.icon;

  return (

    <article

      className="
        min-w-0
        rounded-xl
        border
        border-slate-200
        bg-slate-50/60
        p-4
        transition-colors
        hover:bg-slate-50
      "

    >

      <div

        className="
          flex
          items-center
          gap-3
        "

      >

        <div

          className={`
            flex
            h-9
            w-9
            shrink-0
            items-center
            justify-center
            rounded-xl
            ${metric.iconClass}
          `}

        >

          <Icon

            size={18}

            strokeWidth={1.8}

            aria-hidden="true"

          />

        </div>


        <h3

          className="
            text-xs
            font-medium
            leading-5
            text-slate-600
          "

        >

          {metric.title}

        </h3>

      </div>


      <p

        className={`
          mt-4
          break-words
          text-base
          font-semibold
          tracking-tight
          tabular-nums
          ${metric.valueClass}
        `}

      >

        {metric.value}

      </p>


      <p

        className="
          mt-1.5
          text-xs
          leading-5
          text-slate-500
        "

      >

        {metric.description}

      </p>

    </article>

  );

}


// ============================================================
// SECTION 04 - Main Automation Overview
// ============================================================

export default function AdminAutomationOverview({

  data,

}: AdminAutomationOverviewProps) {

  const {

    automation,

    performance,

    live_sync,

  } = data;


  const scheduleAvailable =

    automation.schedule_available;


  const nextScheduledSync =

    automation.next_scheduled_sync;


  const runningExecutions =

    live_sync.running_runs;


  const hasRunningExecutions =

    runningExecutions > 0;


  // ----------------------------------------------------------
  // Automation metrics derived from the validated API response.
  // ----------------------------------------------------------

  const metrics: readonly AutomationMetric[] = [

    {

      id: "last-successful-sync",

      title: "Last Successful Sync",

      value: formatAdminDateTime(

        performance.last_successful_sync,

      ),

      description:

        performance.last_successful_sync

          ? "Latest successful execution"

          : "No successful execution recorded",

      icon: CheckCircle2,

      iconClass:

        "bg-emerald-50 text-emerald-600",

      valueClass:

        "text-slate-900",

    },


    {

      id: "last-started-sync",

      title: "Last Started Sync",

      value: formatAdminDateTime(

        performance.last_started_sync,

      ),

      description:

        performance.last_started_sync

          ? "Most recent synchronization attempt"

          : "No execution recorded",

      icon: History,

      iconClass:

        "bg-blue-50 text-blue-600",

      valueClass:

        "text-slate-900",

    },


    {

      id: "next-scheduled-sync",

      title: "Next Scheduled Sync",

      value:

        scheduleAvailable && nextScheduledSync

          ? formatAdminDateTime(

              nextScheduledSync,

            )

          : "Unavailable",

      description:

        scheduleAvailable && nextScheduledSync

          ? "Reported by the scheduler"

          : "Next execution time is unavailable",

      icon: CalendarClock,

      iconClass:

        "bg-violet-50 text-violet-600",

      valueClass:

        scheduleAvailable && nextScheduledSync

          ? "text-slate-900"

          : "text-slate-500",

    },


    {

      id: "running-executions",

      title: "Running Executions",

      value: formatAdminNumber(

        runningExecutions,

      ),

      description:

        hasRunningExecutions

          ? "Synchronization in progress"

          : "No synchronization in progress",

      icon: Timer,

      iconClass:

        "bg-teal-50 text-teal-600",

      valueClass:

        hasRunningExecutions

          ? "text-teal-700"

          : "text-slate-900",

    },

  ];


  // ==========================================================
  // SECTION 05 - Dashboard Presentation
  // ==========================================================

  return (

    <section

      aria-labelledby="admin-automation-title"

      className="
        min-w-0
        rounded-2xl
        border
        border-slate-200
        bg-white
        p-5
        shadow-sm
        sm:p-6
      "

    >

      {/* Section heading */}

      <div

        className="
          flex
          flex-col
          gap-3
          sm:flex-row
          sm:items-center
          sm:justify-between
        "

      >

        <div>

          <h2

            id="admin-automation-title"

            className="
              text-base
              font-semibold
              tracking-tight
              text-slate-900
            "

          >

            Automation Overview

          </h2>


          <p

            className="
              mt-1
              text-sm
              leading-5
              text-slate-500
            "

          >

            Synchronization activity and scheduling
            information in IST.

          </p>

        </div>


        {/* Schedule availability */}

        <span

          className={`
            inline-flex
            w-fit
            shrink-0
            items-center
            gap-2
            rounded-full
            border
            px-3
            py-1.5
            text-xs
            font-medium
            ${
              scheduleAvailable

                ? "border-emerald-200 bg-emerald-50 text-emerald-700"

                : "border-slate-200 bg-slate-50 text-slate-600"
            }
          `}

        >

          <Clock3

            size={14}

            strokeWidth={1.8}

            aria-hidden="true"

          />

          {scheduleAvailable

            ? "Schedule available"

            : "Schedule unavailable"}

        </span>

      </div>


      {/* Automation metric cards */}

      <div

        className="
          mt-5
          grid
          grid-cols-1
          gap-4
          sm:grid-cols-2
          xl:grid-cols-4
        "

      >

        {metrics.map((metric) => (

          <AutomationMetricCard

            key={metric.id}

            metric={metric}

          />

        ))}

      </div>


      {/* Active synchronization indicator */}

      {hasRunningExecutions && (

        <div

          role="status"

          className="
            mt-4
            flex
            items-center
            gap-2.5
            rounded-xl
            border
            border-blue-100
            bg-blue-50
            px-4
            py-3
            text-xs
            font-medium
            text-blue-700
          "

        >

          <span

            aria-hidden="true"

            className="
              h-2
              w-2
              shrink-0
              rounded-full
              bg-blue-500
              motion-safe:animate-pulse
            "

          />

          {formatAdminNumber(runningExecutions)}

          {" "}

          {runningExecutions === 1

            ? "synchronization is currently running."

            : "synchronizations are currently running."}

        </div>

      )}

    </section>

  );

}


/* ============================================================
   IMPLEMENTATION NOTES

   - Read-only administration component.
   - Existing validated AdminOverview response reused.
   - No additional API requests.
   - No synchronization execution controls.
   - No hardcoded scheduling intervals.
   - Missing schedule information remains unavailable.
   - Zero running executions remains a valid value.
   - No employee information displayed.
   ============================================================ */