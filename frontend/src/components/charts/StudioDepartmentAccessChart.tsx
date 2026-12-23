import type {
  StudioView,
} from "../../pages/copilot-studio/copilotStudio.mapper"


/* =========================================
   01. Component Properties
   ========================================= */

interface Props {
  data: StudioView
}


/* =========================================
   02. Department Access Chart
   ========================================= */

export default function StudioDepartmentAccessChart({
  data,
}: Props) {

  const rows = [...data.access]

  const total = data.workforce


  /* =======================================
     03. Organization Comparison
     ======================================= */

  if (total) {

    rows.push({

      name: "Organization",

      members: data.licensedMembers,

      total,

      rate:
        data.licensedMembers / total,

    })
  }


  /* =======================================
     04. Dynamic Chart Scale
     ======================================= */

  const scale = Math.ceil(

    rows.reduce(

      (max, row) =>
        Math.max(max, row.rate),

      0.1

    ) * 10

  ) / 10


  /* =======================================
     05. Chart Rendering
     ======================================= */

  return (

    <>

      {!data.access.length && (

        <p className="mb-3 text-sm text-slate-500">

          No department rates available for display.

        </p>

      )}

      <ul
        className="
          max-h-80 space-y-5
          overflow-y-auto pr-1
        "
      >

        {rows.map((row, index) => {

          const organization =
            index === data.access.length

          return (

            <li
              key={
                organization
                  ? "overall"
                  : "dept-" + row.name
              }
            >

              <div
                className="
                  flex flex-wrap
                  justify-between gap-2
                  text-sm
                "
              >

                <span
                  className="
                    min-w-0 break-words
                    font-medium
                    text-slate-700
                  "
                >

                  {row.name}

                </span>

                <span className="tabular-nums">

                  <span
                    className="
                      mr-3 text-xs
                      text-slate-500
                    "
                  >

                    {row.members.toLocaleString("en-IN")}

                    {" / "}

                    {row.total.toLocaleString("en-IN")}

                  </span>

                  <strong>

                    {(100 * row.rate).toFixed(1)}%

                  </strong>

                </span>

              </div>

              <div
                aria-hidden="true"
                className="
                  mt-2 h-2.5
                  overflow-hidden
                  rounded-full
                  bg-slate-100
                "
              >

                <div
                  className={

                    organization

                      ? "h-full rounded-full bg-indigo-500 transition-all duration-500"

                      : "h-full rounded-full bg-teal-600 transition-all duration-500"

                  }
                  style={{

                    width:

                      (100 * row.rate / scale)
                      + "%",

                  }}
                />

              </div>

            </li>

          )
        })}

      </ul>


      {/* Percentage Scale */}

      {rows.length > 0 && (

        <div
          className="
            mt-2 flex justify-between
            text-xs text-slate-500
          "
        >

          <span>0%</span>

          <span>
            {Math.round(scale * 50)}%
          </span>

          <span>
            {Math.round(scale * 100)}%
          </span>

        </div>

      )}

    </>
  )
}