import { useEffect, useState } from "react"

import {
  loadMembers,
  type Member,
} from "../../services/studioMembersApi"

const control =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"

export default function StudioMembers() {

  const [open, setOpen] = useState(false)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

      <button
        type="button"
        className="font-semibold text-teal-700"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open
          ? "Hide licensed members"
          : "View licensed members"}
      </button>

      {open && <Directory />}

    </section>
  )
}

function Directory() {

  const [rows, setRows] =
    useState<Member[] | null>(null)

  const [failed, setFailed] = useState(false)
  const [search, setSearch] = useState("")
  const [dept, setDept] = useState("")
  const [size, setSize] = useState(25)
  const [page, setPage] = useState(0)

  useEffect(() => {

    const c = new AbortController()

    loadMembers(c.signal).then(

      data => {
        if (!c.signal.aborted) setRows(data)
      },

      () => {
        if (!c.signal.aborted) setFailed(true)
      },

    )

    return () => c.abort()

  }, [])

  if (failed) {
    return (
      <p role="alert" className="mt-4 text-sm text-red-600">
        Directory unavailable. Check administrator access and retry.
      </p>
    )
  }

  if (!rows) {
    return (
      <p role="status" className="mt-4 text-sm">
        Loading license assignments...
      </p>
    )
  }

  const options = [
    ...new Set(
      rows.map(r => r.department ?? "Unmapped")
    ),
  ].sort()

  const matches = rows.filter(r =>
    (!dept ||
      (r.department ?? "Unmapped") === dept) &&
    (r.name ?? "")
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  const start = page * size

  const end = Math.min(
    start + size,
    matches.length,
  )

  return (
    <div className="mt-5 space-y-5">

      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Licensed Employees ({rows.length})
        </h2>

        <p className="mt-1 text-xs text-slate-500">
          Microsoft Graph license assignments
        </p>
      </div>

      <div className="flex flex-wrap gap-3">

        <input
          className={control}
          placeholder="Search employee name"
          aria-label="Search employee name"
          value={search}
          onChange={e => {
            setSearch(e.target.value)
            setPage(0)
          }}
        />

        <select
          className={control}
          aria-label="Department"
          value={dept}
          onChange={e => {
            setDept(e.target.value)
            setPage(0)
          }}
        >

          <option value="">All departments</option>

          {options.map(d => (
            <option key={d}>{d}</option>
          ))}

        </select>

        <select
          className={control}
          aria-label="Rows per page"
          value={size}
          onChange={e => {
            setSize(Number(e.target.value))
            setPage(0)
          }}
        >

          {[10, 25, 50].map(n => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}

        </select>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full text-left text-sm">

          <thead className="bg-slate-50">

            <tr>
              <th className="p-3">Employee name</th>
              <th className="p-3">Department</th>
            </tr>

          </thead>

          <tbody>

            {matches.slice(start, end).map((r, i) => (

              <tr
                className="border-b border-slate-100 hover:bg-slate-50"
                key={start + i}
              >

                <td className="p-3 font-medium">
                  {r.name ?? "Name unavailable"}
                </td>

                <td className="p-3 text-slate-600">
                  {r.department ?? "Unmapped"}
                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">

        <span
          aria-live="polite"
          className="mr-auto text-slate-500"
        >

          {matches.length
            ? (start + 1) + "-" + end + " of " + matches.length
            : "No matching employees"}

        </span>

        <button
          type="button"
          className={control}
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>

        <button
          type="button"
          className={control}
          disabled={end >= matches.length}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>

      </div>

    </div>
  )
}
