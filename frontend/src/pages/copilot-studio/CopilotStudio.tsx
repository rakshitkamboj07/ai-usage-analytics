import { isPreviewEnabled } from "../../services/previewSession"
import StudioMembers from "./StudioMembers"
import type { ReactNode } from "react"

import {
  Bot,
  Building2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react"

import {
  useCopilotStudioData,
  type StudioAccess,
} from "./useCopilotStudioData"

import type {
  StudioView,
} from "./copilotStudio.mapper"

import AgeChart from "../../components/charts/StudioAssignmentAgeChart"

import AccessChart from "../../components/charts/StudioDepartmentAccessChart"

import SeatsChart from "../../components/charts/StudioLicenseAvailabilityChart"


/* =========================================
   01. Dashboard Configuration
   ========================================= */

const panel =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"

const number = new Intl.NumberFormat("en-IN")

const percent = new Intl.NumberFormat("en-IN", {

  style: "percent",

  maximumFractionDigits: 1,

})

const date = new Intl.DateTimeFormat("en-IN", {

  day: "numeric",

  month: "short",

  year: "numeric",

  hour: "2-digit",

  minute: "2-digit",

  timeZoneName: "short",

})


/* =========================================
   02. Reusable Chart Container
   ========================================= */

interface CardProps {

  title: string

  note: string

  children: ReactNode
}

function Card({

  title,

  note,

  children,

}: CardProps) {

  return (

    <section className={panel}>

      <h2 className="text-base font-semibold">

        {title}

      </h2>

      <p
        className="
          mb-6 mt-1 text-xs
          leading-5 text-slate-500
        "
      >

        {note}

      </p>

      {children}

    </section>

  )
}


/* =========================================
   03. Dashboard Overview
   ========================================= */

function Overview({

  data,

}: {

  data: StudioView

}) {

  const total = data.licensedMembers

  const shown = total

    ? data.visibleMembers / total

    : 0

  const mapped = total

    ? data.membersWithDepartment / total

    : 0


  /* =======================================
     04. KPI Card Configuration
     ======================================= */

  const metrics = [

    [

      "Licensed members",

      number.format(total),

      "Enabled member accounts",

      Users,

      "text-blue-700 bg-blue-50",

    ],

    [

      "Departments",

      number.format(data.departmentCount),

      data.departments.length +
        " shown individually",

      Building2,

      "text-indigo-700 bg-indigo-50",

    ],

    [

      "Department coverage",

      total
        ? percent.format(mapped)
        : "—",

      number.format(
        data.membersWithDepartment
      ) + " members mapped",

      UserCheck,

      "text-teal-700 bg-teal-50",

    ],

    [

      "Grouped for privacy",

      number.format(data.suppressedMembers),

      "Members in smaller departments",

      ShieldCheck,

      "text-violet-700 bg-violet-50",

    ],

  ] as const


  /* =======================================
     05. Department Visibility Configuration
     ======================================= */

  const groups = [

    [

      "Listed departments",

      data.visibleMembers,

      "bg-teal-600",

    ],

    [

      "Grouped for privacy",

      data.suppressedMembers,

      "bg-indigo-500",

    ],

    [

      "No department",

      data.unmappedMembers,

      "bg-slate-300",

    ],

  ] as const


  return (

    <>

      {/* =====================================
          06. KPI Cards
          ===================================== */}

      <dl
        className="
          grid gap-4
          sm:grid-cols-2
          xl:grid-cols-4
        "
      >

        {metrics.map(([

          title,

          value,

          note,

          Icon,

          tone,

        ]) => (

          <div
            key={title}
            className={panel}
          >

            <dt
              className="
                flex items-center
                justify-between gap-2
                text-sm font-medium
                text-slate-600
              "
            >

              {title}

              <span
                className={
                  "rounded-lg p-2 " + tone
                }
              >

                <Icon
                  size={18}
                  aria-hidden="true"
                />

              </span>

            </dt>

            <dd
              className="
                mt-2 text-3xl
                font-bold tabular-nums
                tracking-tight
              "
            >

              {value}

            </dd>

            <dd
              className="
                mt-2 text-xs
                leading-5 text-slate-500
              "
            >

              {note}

            </dd>

          </div>

        ))}

      </dl>
    {!isPreviewEnabled() && (
      <StudioMembers key={data.retrievedAt} />
    )}


      {total > 0 ? (

        <>

          {/* ===================================
              07. Existing Department Charts
              =================================== */}

          <div
            className="
              grid gap-5
              xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]
            "
          >

            {/* Licenses by Department */}

            <Card
              title="Licenses by department"
              note={

                "Share of all " +

                number.format(total) +

                " licensed members"

              }
            >

              <ul
                className="
                  max-h-80 space-y-6
                  overflow-y-auto pr-2
                "
              >

                {data.departments.map(d => (

                  <li key={d.name}>

                    <div
                      className="
                        flex justify-between
                        gap-3 text-sm
                      "
                    >

                      <span
                        className="
                          min-w-0 break-words
                          font-medium
                        "
                      >

                        {d.name}

                      </span>

                      <span
                        className="
                          shrink-0 tabular-nums
                        "
                      >

                        <strong>

                          {number.format(d.members)}

                        </strong>

                        <span
                          className="
                            ml-3 text-slate-500
                          "
                        >

                          {percent.format(
                            d.shareOfAll ?? 0
                          )}

                        </span>

                      </span>

                    </div>

                    <div
                      aria-hidden="true"
                      className="
                        mt-2 h-2.5
                        rounded-full
                        bg-slate-100
                      "
                    >

                      <div
                        className="
                          h-full rounded-full
                          bg-teal-600
                        "
                        style={{

                          width:

                            100 *
                            (d.shareOfAll ?? 0)
                            + "%",

                        }}
                      />

                    </div>

                  </li>

                ))}

              </ul>

              {!data.departments.length && (

                <p className="text-sm text-slate-500">

                  No department meets the display threshold.

                </p>

              )}

              <div
                className="
                  mt-7 flex gap-3
                  rounded-xl bg-slate-50
                  p-4 text-xs leading-5
                  text-slate-600
                "
              >

                <ShieldCheck
                  size={18}
                  className="shrink-0 text-teal-700"
                  aria-hidden="true"
                />

                <p>

                  Departments with fewer than{" "}

                  <strong>

                    {data.minimumGroupSize}

                  </strong>{" "}

                  licensed members are grouped for privacy.
                  Their members still count toward the total.

                </p>

              </div>

            </Card>


            {/* Department Visibility */}

            <Card
              title="Department visibility"
              note="Distribution of licensed members"
            >

              <div
                className="
                  mx-auto mb-6 grid
                  h-40 w-40 place-items-center
                  rounded-full
                "
                style={{

                  background:

                    `conic-gradient(
                      #0d9488 0 ${shown * 100}%,
                      #6366f1 ${shown * 100}% ${mapped * 100}%,
                      #cbd5e1 ${mapped * 100}% 100%
                    )`,

                }}
              >

                <div
                  className="
                    flex h-32 w-32
                    flex-col items-center
                    justify-center
                    rounded-full bg-white
                  "
                >

                  <strong className="text-2xl">

                    {percent.format(shown)}

                  </strong>

                  <span
                    className="text-xs text-slate-500"
                  >

                    In listed groups

                  </span>

                </div>

              </div>

              <ul className="space-y-3 text-sm">

                {groups.map(([label, count, color]) => (

                  <li
                    key={label}
                    className="flex items-center gap-2"
                  >

                    <span
                      aria-hidden="true"
                      className={

                        "h-2.5 w-2.5 rounded-full " +
                        color

                      }
                    />

                    <span className="text-slate-600">

                      {label}

                    </span>

                    <strong
                      className="ml-auto tabular-nums"
                    >

                      {number.format(count)}

                    </strong>

                  </li>

                ))}

              </ul>

            </Card>

          </div>


          {/* ===================================
              08. New Analytics Charts
              =================================== */}

          {!data.legacy && (

            <div
              className="
                grid gap-5
                xl:grid-cols-2
              "
            >

              {/* License Assignment Age */}

              <Card
                title="License assignment age"
                note="Days since each current Studio plan was assigned"
              >

                <AgeChart data={data} />

              </Card>


              {/* Department Access Rate */}

              <Card
                title="Studio access by department"
                note="Share of enabled member accounts with Studio access"
              >

                <AccessChart data={data} />

              </Card>

            </div>

          )}

        </>

      ) : (

        <p
          role="status"
          className={panel}
        >

          No enabled members have this Studio plan.

        </p>

      )}


      {/* =====================================
          09. Product License Availability
          ===================================== */}

      {data.legacy ? (

        <p
          className={panel}
          role="status"
        >

          The server returned the earlier format.
          Restart the backend preview and refresh.

        </p>

      ) : (

        <Card
          title="Seat availability by product"
          note="Counts are product seats. One person can hold more than one license."
        >

          <SeatsChart data={data} />

        </Card>

      )}


      {/* =====================================
          10. Source and Refresh Timestamp
          ===================================== */}

      <footer
        className="
          flex flex-wrap justify-between
          gap-3 text-xs text-slate-500
        "
      >

        <span>

          Microsoft Graph · License assignments only.
          Agent activity is excluded.

        </span>

        <time dateTime={data.retrievedAt}>

          Retrieved{" "}

          {date.format(
            new Date(data.retrievedAt)
          )}

        </time>

      </footer>

    </>
  )
}


/* =========================================
   11. Main Dashboard Component
   ========================================= */

export default function CopilotStudio(
  props: StudioAccess,
) {

  const {

    active,

    data,

    isFetching,

    isError,

    refresh,

  } = useCopilotStudioData(props)


  return (

    <main
      aria-busy={isFetching}
      className="
        mx-auto w-full min-w-0
        max-w-[1600px]
        space-y-6 pb-8
        text-slate-900
      "
    >

      {/* Dashboard Header */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >

        <div className="flex items-center gap-4">

          <div
            className="
              rounded-xl bg-teal-100
              p-3 text-teal-700
            "
          >

            <Bot
              size={26}
              aria-hidden="true"
            />

          </div>

          <div>

            <p
              className="
                text-[10px] font-semibold
                uppercase tracking-wider
                text-teal-700
              "
            >

              Infocepts AI Usage Analytics

            </p>

            <h1
              className="
                mt-1 text-2xl font-bold
                tracking-tight
              "
            >

              Copilot Studio

            </h1>

            <p className="mt-1 text-sm text-slate-500">

              Microsoft 365 license assignments
              and department coverage

            </p>

          </div>

        </div>


        {/* Refresh Button */}

        <button
          type="button"
          onClick={refresh}
          disabled={!active || isFetching}
          className="
            inline-flex items-center gap-2
            rounded-lg border border-slate-200
            bg-white px-4 py-2.5
            text-xs font-semibold
            shadow-sm hover:bg-slate-50
            focus-visible:ring-2
            focus-visible:ring-teal-600
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >

          <RefreshCw
            size={15}
            aria-hidden="true"
            className={
              isFetching ? "animate-spin" : ""
            }
          />

          {isFetching ? "Refreshing..." : "Refresh"}

        </button>

      </header>


      {/* Authorization, Loading and Error States */}

      {!active || isError || !data ? (

        <div
          className={panel}
          role={isError ? "alert" : "status"}
        >

          {!active

            ? "Sign in as an analytics admin, or use preview for summary data."

            : isError

              ? "Could not load Studio licenses. Check your session and access, then retry."

              : "Loading license assignments..."}

        </div>

      ) : (

        <Overview data={data} />

      )}

    </main>
  )
}