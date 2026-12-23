/* =========================================
   AI Usage Pulse
   Copilot Studio API Types
   ========================================= */


/* =========================================
   01. Department License Distribution
   ========================================= */

export interface StudioDepartment {

  readonly department: string

  readonly licensed_members: number

  readonly enabled_members?: number | null
}


/* =========================================
   02. Product License Availability
   ========================================= */

export interface StudioProduct {

  readonly sku_part_number: string

  readonly enabled_seats: number

  readonly assigned_seats: number
}


/* =========================================
   03. License Assignment Age
   ========================================= */

export interface StudioAssignmentAge {

  readonly days_0_90: number

  readonly days_91_180: number

  readonly days_181_plus: number
}


/* =========================================
   04. Copilot Studio Overview
   ========================================= */

export interface StudioOverview {

  readonly retrieved_at: string

  readonly licensed_members: number

  readonly members_with_names: number

  readonly members_with_department: number

  readonly department_count: number

  readonly minimum_group_size: number

  readonly departments: readonly StudioDepartment[]

  readonly suppressed_members: number

  readonly unmapped_members: number

  readonly enabled_members?: number | null

  readonly product_seats?: readonly StudioProduct[] | null

  readonly assignment_age?: StudioAssignmentAge | null
}