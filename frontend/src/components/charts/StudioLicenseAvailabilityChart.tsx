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
   02. Product License Availability
   ========================================= */

export default function StudioLicenseAvailabilityChart({
  data,
}: Props) {

  const rows = data.products

  if (!rows.length) {

    return (

      <p className="text-sm text-slate-500">

        Product inventory unavailable.

      </p>

    )
  }


  /* =======================================
     03. Dynamic License Calculations
     ======================================= */

  const seats = rows.reduce(

    (sum, product) =>
      sum + product.capacity,

    0

  )

  const used = rows.reduce(

    (sum, product) =>
      sum + product.assigned,

    0

  )

  const free = rows.reduce(

    (sum, product) =>
      sum + Math.max(0, product.balance),

    0

  )


  /* =======================================
     04. Chart Rendering
     ======================================= */

  return (

    <>

      {/* Product License Summary */}

      <p
        className="
          mb-3 w-fit rounded-lg
          bg-teal-50 px-3 py-2
          text-sm font-semibold
          text-teal-800
        "
      >

        {used.toLocaleString("en-IN")}

        {" of "}

        {seats.toLocaleString("en-IN")}

        {" seats assigned · "}

        {free.toLocaleString("en-IN")}

        {" available"}

      </p>


      {/* Product License Distribution */}

      <ul className="divide-y divide-slate-100">

        {rows.map(product => (

          <li
            key={product.sku}
            className="
              grid items-center
              gap-3 py-4 text-sm
              md:grid-cols-[1.3fr_2fr_1fr]
            "
          >

            {/* Product Name */}

            <span
              className="
                break-words font-medium
                text-slate-700
              "
            >

              {product.name}

            </span>


            {/* License Utilization */}

            <div>

              <div
                className="
                  flex justify-between
                  gap-2 text-xs
                  tabular-nums
                  text-slate-600
                "
              >

                <span>

                  {product.assigned.toLocaleString("en-IN")}

                  {" / "}

                  {product.capacity.toLocaleString("en-IN")}

                  {" assigned"}

                </span>

                <span className="font-semibold">

                  {product.capacity

                    ? (

                        100 *
                        product.assigned /
                        product.capacity

                      ).toFixed(1) + "%"

                    : "—"}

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
                  className="
                    h-full rounded-full
                    bg-indigo-500
                    transition-all duration-500
                  "
                  style={{

                    width: (

                      product.capacity

                        ? Math.min(

                            100,

                            100 *
                            product.assigned /
                            product.capacity

                          )

                        : 0

                    ) + "%",

                  }}
                />

              </div>

            </div>


            {/* Available Seats */}

            <span
              className="tabular-nums md:text-right"
            >

              <span
                className={

                  product.balance > 0

                    ? "rounded-lg bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700"

                    : product.balance < 0

                      ? "rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"

                      : "rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"

                }
              >

                {product.balance < 0

                  ? -product.balance + " over capacity"

                  : product.balance + " available"}

              </span>

            </span>

          </li>

        ))}

      </ul>

    </>
  )
}