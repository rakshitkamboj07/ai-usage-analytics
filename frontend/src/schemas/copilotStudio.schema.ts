/* =========================================
   AI Usage Pulse
   Copilot Studio Response Validation
   ========================================= */

import type {
  StudioOverview,
} from "../pages/copilot-studio/copilotStudio.types"


/* =========================================
   01. Numeric Validation
   ========================================= */

function count(n: unknown): n is number {

  return (

    typeof n === "number" &&

    Number.isSafeInteger(n) &&

    n >= 0
  )
}


/* =========================================
   02. Dashboard Overview Validation
   ========================================= */

export function isStudioOverview(
  value: unknown,
): value is StudioOverview {

  if (!value || typeof value !== "object") {

    return false
  }

  const v = value as Partial<StudioOverview>

  const min = v.minimum_group_size

  const n = v.licensed_members


  /* =======================================
     03. Existing Dashboard KPI Validation
     ======================================= */

  if (

    typeof v.retrieved_at !== "string" ||

    !Number.isFinite(
      Date.parse(v.retrieved_at)
    ) ||

    !count(n) ||

    !count(min) ||

    min < 10 ||

    !Array.isArray(v.departments) ||

    !count(v.department_count) ||

    !count(v.suppressed_members) ||

    !count(v.members_with_names) ||

    v.members_with_names > n ||

    !count(v.members_with_department) ||

    !count(v.unmapped_members) ||

    v.members_with_department
      + v.unmapped_members !== n

  ) {

    return false
  }


  /* =======================================
     04. Privacy Threshold Validation
     ======================================= */

  const safe = (x: number) =>

    x === 0 || x >= min


  const validTotal = (
    total: unknown,
    licensed: number,
  ) =>

    total == null ||

    (

      count(total) &&

      safe(licensed) &&

      safe(total - licensed)

    )


  if (!validTotal(v.enabled_members, n)) {

    return false
  }


  /* =======================================
     05. Department Access Validation
     ======================================= */

  const seen = new Set<string>()

  let shown = 0

  let others = 0

  for (const d of v.departments) {

    if (

      typeof d?.department !== "string" ||

      !count(d.licensed_members) ||

      d.licensed_members < min ||

      !validTotal(
        d.enabled_members,
        d.licensed_members
      )

    ) {

      return false
    }

    const key = d.department
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase()

    if (!key || seen.has(key)) {

      return false
    }

    seen.add(key)

    shown += d.licensed_members

    if (d.enabled_members != null) {

      others += (

        d.enabled_members
        - d.licensed_members

      )
    }
  }


  /* =======================================
     06. Department Reconciliation
     ======================================= */

  const hidden =

    v.department_count - seen.size

  if (

    shown + v.suppressed_members !==
      v.members_with_department ||

    hidden < 0 ||

    v.suppressed_members < hidden ||

    v.suppressed_members >
      hidden * (min - 1) ||

    (

      v.enabled_members != null &&

      others > v.enabled_members - n

    )

  ) {

    return false
  }


  /* =======================================
     07. Assignment Age Validation
     ======================================= */

  const age = v.assignment_age

  if (age != null) {

    const bands = [

      age.days_0_90,

      age.days_91_180,

      age.days_181_plus,

    ]

    if (

      !bands.every(
        x => count(x) && safe(x)
      ) ||

      bands.reduce(
        (sum, x) => sum + x,
        0
      ) !== n

    ) {

      return false
    }
  }


  /* =======================================
     08. Product License Validation
     ======================================= */

  if (v.product_seats != null) {

    if (

      !Array.isArray(v.product_seats) ||

      !v.product_seats.length

    ) {

      return false
    }

    const skus = new Set<string>()

    for (const p of v.product_seats) {

      if (

        typeof p?.sku_part_number !== "string" ||

        !count(p.enabled_seats) ||

        !count(p.assigned_seats)

      ) {

        return false
      }

      const sku = p.sku_part_number
        .trim()
        .toLowerCase()

      if (!sku || skus.has(sku)) {

        return false
      }

      skus.add(sku)
    }
  }


  /* =======================================
     09. Validation Successful
     ======================================= */

  return true
}