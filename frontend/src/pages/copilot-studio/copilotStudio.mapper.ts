/* =========================================
   AI Usage Pulse
   Copilot Studio Dashboard Mapper
   ========================================= */

import type {
  StudioOverview,
} from "./copilotStudio.types"


/* =========================================
   01. Product Display Names
   ========================================= */

const labels = new Map([

  [
    "microsoft_365_copilot",
    "Microsoft 365 Copilot",
  ],

  [
    "microsoft_copilot_for_sales",
    "Copilot for Sales",
  ],

  [
    "microsoftcopilot_for_finance",
    "Copilot for Finance",
  ],

  [
    "microsoft_copilot_for_service",
    "Copilot for Service",
  ],

])


/* =========================================
   02. Dashboard Data Mapper
   ========================================= */

export function mapStudioOverview(
  v: StudioOverview,
) {

  const total = v.licensed_members

  const age = v.assignment_age


  /* =======================================
     03. Existing Department Distribution
     ======================================= */

  const departments = v.departments

    .map(d => ({

      name: d.department,

      members: d.licensed_members,

      shareOfAll: total

        ? d.licensed_members / total

        : null,

    }))

    .sort(

      (a, b) =>

        b.members - a.members ||

        a.name.localeCompare(b.name)

    )


  /* =======================================
     04. Department Access Rate
     ======================================= */

  const access = v.departments

    .flatMap(d =>

      d.enabled_members

        ? [

            {

              name: d.department,

              members: d.licensed_members,

              total: d.enabled_members,

              rate:

                d.licensed_members /
                d.enabled_members,

            },

          ]

        : []

    )

    .sort(
      (a, b) => b.rate - a.rate
    )


  /* =======================================
     05. Product License Availability
     ======================================= */

  const products = (

    v.product_seats ?? []

  ).map(p => {

    const sku = p.sku_part_number.trim()

    return {

      sku,

      name:

        labels.get(
          sku.toLowerCase()
        ) ??

        sku.replace(/_/g, " "),

      assigned: p.assigned_seats,

      capacity: p.enabled_seats,

      balance:

        p.enabled_seats -
        p.assigned_seats,

    }
  })


  /* =======================================
     06. License Assignment Age
     ======================================= */

  const ages = age

    ? [

        {

          label: "0-90 days",

          count: age.days_0_90,

        },

        {

          label: "91-180 days",

          count: age.days_91_180,

        },

        {

          label: "181+ days",

          count: age.days_181_plus,

        },

      ]

    : []


  /* =======================================
     07. Final Dashboard Data
     ======================================= */

  return {

    retrievedAt: v.retrieved_at,

    licensedMembers: total,

    membersWithNames:
      v.members_with_names,

    membersWithDepartment:
      v.members_with_department,

    departmentCount:
      v.department_count,

    minimumGroupSize:
      v.minimum_group_size,

    visibleMembers:

      departments.reduce(

        (sum, d) => sum + d.members,

        0

      ),

    suppressedMembers:
      v.suppressed_members,

    unmappedMembers:
      v.unmapped_members,

    departments,

    access,

    workforce:
      v.enabled_members ?? null,

    products,

    ages,

    legacy:

      v.product_seats === undefined &&

      v.assignment_age === undefined &&

      v.enabled_members === undefined,

  }
}


/* =========================================
   08. Shared Dashboard View Type
   ========================================= */

export type StudioView = ReturnType<
  typeof mapStudioOverview
>