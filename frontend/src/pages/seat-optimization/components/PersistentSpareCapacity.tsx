
import {
  Layers,
  Info,
  CalendarDays,
} from "lucide-react";

import type {
  PersistentSpareCapacityItem,
} from "../seatOptimizationHistory.types";

interface Props {
  readonly data: readonly PersistentSpareCapacityItem[];
}

function formatCount(value: number | null): string {
  return value === null
    ? "—"
    : value.toLocaleString("en-US");
}

function productColor(
  item: PersistentSpareCapacityItem,
): string {
  if (item.productCategory === "paid_copilot") {
    return "bg-blue-500";
  }

  if (item.toolName.toLowerCase().includes("departments")) {
    return "bg-teal-500";
  }

  return "bg-violet-500";
}

export default function PersistentSpareCapacity({
  data,
}: Props) {

  const scale = Math.max(
    1,
    ...data.map(item => item.maximumAvailableSeats ?? 0),
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex items-start gap-3 border-b border-slate-100 p-5">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <Layers size={20} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Persistent Spare Capacity
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Identify consistently available capacity across
            recorded license inventory snapshots.
          </p>
        </div>

      </div>

      {data.length === 0 ? (

        <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Layers size={28} className="text-slate-300" />

          <p className="text-sm font-medium text-slate-600">
            Historical capacity unavailable
          </p>

          <p className="text-xs text-slate-400">
            Validated inventory observations are required.
          </p>

        </div>

      ) : (

        <>

          <div className="flex flex-wrap items-center gap-5 px-5 pt-5 text-[11px] text-slate-500">

            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
              Minimum observed capacity
            </span>

            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-200" />
              Maximum observed capacity
            </span>

          </div>

          <div className="divide-y divide-slate-100">

            {data.map(item => {

              const minimum = item.minimumAvailableSeats;
              const maximum = item.maximumAvailableSeats;

              const available =
                minimum !== null &&
                maximum !== null &&
                item.observedDays > 0;

              const minimumWidth = available
                ? minimum / scale * 100
                : 0;

              const maximumWidth = available
                ? maximum / scale * 100
                : 0;

              return (
                <article key={item.toolId} className="p-5">

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <div className="flex items-center gap-2">

                      <span
                        className={`h-2.5 w-2.5 rounded-full ${productColor(item)}`}
                      />

                      <h3 className="text-sm font-semibold text-slate-800">
                        {item.toolName.replace(/_/g, " ")}
                      </h3>

                    </div>

                    <span className={`rounded-md px-2.5 py-1 text-[10px] font-medium ${
                      item.coverageStatus === "complete"
                        ? "bg-emerald-50 text-emerald-700"
                        : item.coverageStatus === "partial"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-500"
                    }`}>
                      {item.coverageStatus === "complete"
                        ? "Complete coverage"
                        : item.coverageStatus === "partial"
                          ? "Partial coverage"
                          : "History unavailable"}
                    </span>

                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-4">

                    <div>
                      <p className="text-[11px] text-slate-500">
                        Minimum observed
                      </p>

                      <p className="mt-1 text-2xl font-semibold tabular-nums text-teal-700">
                        {formatCount(minimum)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-slate-500">
                        Maximum observed
                      </p>

                      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-800">
                        {formatCount(maximum)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-slate-500">
                        Latest observed
                      </p>

                      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-800">
                        {formatCount(item.latestAvailableSeats)}
                      </p>
                    </div>

                  </div>

                  {available && (

                    <div
                      role="img"
                      aria-label={`Minimum ${minimum} seats, maximum ${maximum} seats`}
                      className="relative mt-4 h-4 overflow-hidden rounded-full bg-slate-50"
                    >

                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-slate-200"
                        style={{
                          width: `${maximumWidth}%`,
                        }}
                      />

                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-teal-600"
                        style={{
                          width: `${minimumWidth}%`,
                        }}
                      />

                    </div>

                  )}

                  <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50/60 p-3">

                    <div className="flex flex-wrap items-center justify-between gap-2">

                      <span className="text-xs font-medium text-slate-600">
                        Historical coverage
                      </span>

                      <span className="text-xs font-semibold tabular-nums text-slate-700">
                        {item.observedDays} / {item.requestedDays} days
                      </span>

                    </div>

                    <div
                      role="progressbar"
                      aria-label="Historical reporting coverage"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={item.coveragePercent}
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"
                    >

                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{
                          width: `${item.coveragePercent}%`,
                        }}
                      />

                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">

                      <span className="flex items-center gap-1.5">

                        <CalendarDays size={13} />

                        {item.firstSnapshotDate &&
                        item.latestSnapshotDate
                          ? `${item.firstSnapshotDate} to ${item.latestSnapshotDate}`
                          : "No recorded snapshots"}

                      </span>

                      <span>
                        {item.coveragePercent.toFixed(1)}% coverage
                      </span>

                    </div>

                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-500">

                    {!available
                      ? "Insufficient inventory data for assessment."
                      : item.observedDays < 2
                        ? "Only one snapshot is available. Persistence cannot yet be assessed."
                        : minimum > 0
                          ? `At least ${formatCount(minimum)} spare seat(s) were available across all ${item.observedDays} recorded snapshots.`
                          : "No positive minimum spare capacity was observed across the recorded snapshots."}

                  </p>

                </article>
              );
            })}

          </div>

        </>

      )}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Minimum spare capacity reflects recorded inventory
          snapshots only. Missing dates are not estimated.
          Observed spare capacity does not establish
          continuous availability, confirmed recoverable
          licenses or financial savings.
        </p>

      </div>

    </section>
  );
}
