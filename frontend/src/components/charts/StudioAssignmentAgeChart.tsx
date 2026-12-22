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
   02. License Assignment Age Chart
   ========================================= */

export default function StudioAssignmentAgeChart({
  data,
}: Props) {

  const max = Math.max(
    1,
    ...data.ages.map(a => a.count)
  )

  if (
    !data.ages.length ||
    !data.licensedMembers
  ) {

    return (
      <p className="text-sm text-slate-500">
        Age breakdown unavailable due to
        privacy or incomplete assignment dates.
      </p>
    )
  }

  return (

    <ul
      className="
        grid grid-cols-3
        gap-3 text-center
        tabular-nums
      "
    >

      {data.ages.map(a => (

        <li key={a.label}>

          <div
            className="
              flex h-44 flex-col
              items-center justify-end
              gap-2 border-b
              border-slate-200
            "
          >

            <strong className="text-base text-slate-800">

              {a.count.toLocaleString("en-IN")}

            </strong>

            <div
              aria-hidden="true"
              className="
                w-2/3 max-w-20
                rounded-t-md bg-teal-600
                transition-all duration-500
                hover:bg-teal-700
              "
              style={{
                height:
                  (a.count / max) * 78 + "%",
              }}
            />

          </div>

          <div
            className="
              mt-3 text-xs
              font-medium text-slate-700
            "
          >

            {a.label}

          </div>

          <div
            className="
              mt-1 text-xs
              text-slate-500
            "
          >

            {(
              100 *
              a.count /
              data.licensedMembers
            ).toFixed(1)}%

          </div>

        </li>

      ))}

    </ul>
  )
}