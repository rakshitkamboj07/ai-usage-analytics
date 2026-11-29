import { useMemo, useState } from "react";

import {
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import type {
  SeatUsageItem,
  SeatValueRating,
} from "../../pages/copilot-paid/copilotPaid.types";

interface SeatUsageTableProps {
  data: SeatUsageItem[];
  isIllustrative?: boolean;
}

type ValueFilter = "All" | SeatValueRating;

const PAGE_SIZE = 10;

/* Dynamic Value Classification */

function getValueRating(
  activeDays: number
): SeatValueRating {
  if (activeDays >= 40) return "High";
  if (activeDays >= 15) return "Medium";

  return "Low";
}

const ratingStyles: Record<SeatValueRating, string> = {
  High: "bg-emerald-50 text-emerald-700",
  Medium: "bg-amber-50 text-amber-700",
  Low: "bg-red-50 text-red-700",
};

/* Date Formatting */

function formatDate(value: string | null): string {
  if (!value) return "Never";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function SeatUsageTable({
  data,
  isIllustrative = false,
}: SeatUsageTableProps) {

  const [search, setSearch] = useState("");

  const [valueFilter, setValueFilter] =
    useState<ValueFilter>("All");

  const [page, setPage] = useState(1);

  /* Filter and Sort Employees */

  const filteredData = useMemo(() => {
    const query = search.trim().toLowerCase();

    return data
      .filter((item) => {

        const matchesSearch = [
          item.userName,
          item.licenseName,
          item.costCentre,
        ].some((value) =>
          value.toLowerCase().includes(query)
        );

        const matchesValue =
          valueFilter === "All" ||
          getValueRating(item.activeDays) === valueFilter;

        return matchesSearch && matchesValue;
      })
      .sort((a, b) => b.prompts - a.prompts);

  }, [data, search, valueFilter]);

  /* Dynamic Progress Bar Maximum */

  const maxPrompts = useMemo(
    () =>
      data.reduce(
        (max, item) => Math.max(max, item.prompts),
        1
      ),
    [data]
  );

  /* Pagination */

  const totalPages = Math.max(
    1,
    Math.ceil(filteredData.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const startIndex =
    (currentPage - 1) * PAGE_SIZE;

  const visibleData = filteredData.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  return (
    <section className="
      min-w-0 rounded-xl
      border border-[#D7E0ED]
      bg-white p-5 shadow-sm
    ">

      {/* Section Header */}

      <div className="
        mb-5 flex flex-wrap
        items-start justify-between gap-4
      ">
        <div>
          <div className="flex flex-wrap
            items-center gap-3">

            <h2 className="
              text-[15px] font-bold text-slate-900
            ">
              Seat-by-Seat Usage
            </h2>

            {isIllustrative && (
              <span className="
                rounded-md border border-amber-200
                bg-amber-50 px-2 py-1
                text-[10px] font-medium text-amber-700
              ">
                Illustrative
              </span>
            )}

          </div>

          <p className="
            mt-1 max-w-xl text-xs
            leading-relaxed text-slate-500
          ">
            Sorted by prompts. Value rating:
            High = 40+ active days,
            Medium = 15–39 days,
            Low = under 15 days.
          </p>
        </div>

        {/* Search and Filters */}

        <div className="
          flex flex-wrap items-center gap-3
        ">

          <div className="relative">

            <Search
              size={15}
              className="
                pointer-events-none absolute
                left-3 top-1/2
                -translate-y-1/2 text-slate-400
              "
            />

            <input
              type="search"
              value={search}
              aria-label="Search employees"
              placeholder="Search employees..."
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="
                h-9 w-full rounded-lg
                border border-slate-200
                bg-white pl-9 pr-3
                text-xs text-slate-700
                outline-none
                focus:border-blue-500
                sm:w-[210px]
              "
            />

          </div>

          <select
            value={valueFilter}
            aria-label="Filter by value rating"
            onChange={(event) => {
              setValueFilter(
                event.target.value as ValueFilter
              );
              setPage(1);
            }}
            className="
              h-9 rounded-lg border
              border-slate-200 bg-white
              px-3 text-xs text-slate-700
              outline-none
              focus:border-blue-500
            "
          >
            <option value="All">All values</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

        </div>
      </div>

      {/* Responsive Employee Table */}

      <div className="overflow-x-auto">

        <table className="
          w-full min-w-[950px]
          border-collapse text-left text-xs
        ">

          <thead className="
            border-b border-slate-200
            bg-slate-50 text-slate-600
          ">
            <tr>
              <th className="px-3 py-3 font-semibold">
                User
              </th>

              <th className="px-3 py-3 font-semibold">
                License
              </th>

              <th className="px-3 py-3 font-semibold">
                Cost Centre
              </th>

              <th className="
                px-3 py-3 text-right font-semibold
              ">
                Prompts
              </th>

              <th className="
                px-3 py-3 text-right font-semibold
              ">
                Active Days
              </th>

              <th className="
                px-3 py-3 text-right font-semibold
              ">
                Apps Used
              </th>

              <th className="
                whitespace-nowrap px-3 py-3 font-semibold
              ">
                Last Active
              </th>

              <th className="px-3 py-3 font-semibold">
                Value
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">

            {visibleData.map((item) => {

              const rating =
                getValueRating(item.activeDays);

              const progressWidth = Math.max(
                0,
                Math.min(
                  100,
                  (item.prompts / maxPrompts) * 100
                )
              );

              return (
                <tr
                  key={item.id}
                  className="
                    text-slate-700
                    transition-colors hover:bg-slate-50
                  "
                >

                  <td className="
                    px-3 py-3.5 font-medium
                    text-slate-900
                  ">
                    {item.userName}
                  </td>

                  <td className="px-3 py-3.5">
                    {item.licenseName}
                  </td>

                  <td className="max-w-[230px] px-3 py-3.5">
                    {item.costCentre}
                  </td>

                  {/* Dynamic Prompt Progress Bar */}

                  <td className="px-3 py-3.5">

                    <div className="
                      flex min-w-[130px]
                      items-center justify-end gap-2
                    ">

                      <div className="
                        h-1.5 w-16 overflow-hidden
                        rounded-full bg-slate-100
                      ">
                        <div
                          className="
                            h-full rounded-full
                            bg-[#0E7078]
                            transition-all duration-500
                          "
                          style={{
                            width: `${progressWidth}%`,
                          }}
                        />
                      </div>

                      <span className="
                        min-w-[40px] text-right
                        font-medium tabular-nums
                      ">
                        {item.prompts.toLocaleString("en-US")}
                      </span>

                    </div>
                  </td>

                  <td className="
                    px-3 py-3.5 text-right tabular-nums
                  ">
                    {item.activeDays}
                  </td>

                  <td className="
                    px-3 py-3.5 text-right tabular-nums
                  ">
                    {item.appsUsed}
                  </td>

                  <td className="
                    whitespace-nowrap px-3 py-3.5
                  ">
                    {formatDate(item.lastActive)}
                  </td>

                  <td className="px-3 py-3.5">
                    <span
                      className={`
                        inline-flex rounded-md
                        px-2 py-1 text-[11px]
                        font-medium
                        ${ratingStyles[rating]}
                      `}
                    >
                      {rating}
                    </span>
                  </td>

                </tr>
              );
            })}

            {visibleData.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="
                    py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  No employee usage records found.
                </td>
              </tr>
            )}

          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}

      <div className="
        mt-5 flex flex-wrap items-center
        justify-between gap-3
        border-t border-slate-100 pt-4
      ">

        <p className="text-xs text-slate-500">
          Showing{" "}
          {filteredData.length === 0
            ? 0
            : startIndex + 1}
          {" "}to{" "}
          {Math.min(
            startIndex + PAGE_SIZE,
            filteredData.length
          )}
          {" "}of {filteredData.length} employees
        </p>

        <div className="flex items-center gap-3">

          <button
            type="button"
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() =>
              setPage(Math.max(1, currentPage - 1))
            }
            className="
              flex h-8 w-8 items-center
              justify-center rounded-md
              border border-slate-200
              text-slate-600 hover:bg-slate-100
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronLeft size={16} />
          </button>

          <span className="text-xs text-slate-600">
            Page {currentPage} of {totalPages}
          </span>

          <button
            type="button"
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() =>
              setPage(
                Math.min(totalPages, currentPage + 1)
              )
            }
            className="
              flex h-8 w-8 items-center
              justify-center rounded-md
              border border-slate-200
              text-slate-600 hover:bg-slate-100
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronRight size={16} />
          </button>

        </div>
      </div>

    </section>
  );
}