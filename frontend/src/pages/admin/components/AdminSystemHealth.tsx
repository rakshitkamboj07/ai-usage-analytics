import {
  AlertCircle,
  CheckCircle2,
  Database,
  Info,
  Server,
} from "lucide-react";

import type {
  AdminOverview,
} from "../../../schemas/admin.schema";

import {
  formatAdminDate,
  formatAdminDateTime,
  formatAdminNumber,
} from "../admin.utils";

interface AdminSystemHealthProps {
  data: AdminOverview;
}

export default function AdminSystemHealth({
  data,
}: AdminSystemHealthProps) {
  const {
    database,
    performance,
    processed_records,
  } = data;

  const connected =
    database.status === "connected";

  const unavailable =
    database.status === "unavailable";

  const counters = [
    {
      label: "Directory users",
      value: processed_records.directory_users,
    },

    {
      label: "Subscription products",
      value: processed_records.subscribed_skus,
    },

    {
      label: "Copilot usage records",
      value: processed_records.copilot_usage_rows,
    },

    {
      label: "Teams activity records",
      value: processed_records.teams_activity_rows,
    },

    {
      label: "Organization aggregates",
      value:
        processed_records.organization_aggregates,
    },

    {
      label: "Department aggregates",
      value:
        processed_records.department_aggregates,
    },

    {
      label: "Department license aggregates",
      value:
        processed_records.department_license_aggregates,
    },

    {
      label: "Unmatched report records",
      value:
        processed_records.unmatched_report_rows,
    },
  ];

  return (
    <section
      className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      "
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          System Health
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Database connectivity and synchronization
          processing information.
        </p>
      </div>

      <div
        className="
          mt-5 grid grid-cols-1 gap-5
          xl:grid-cols-2
        "
      >
        <div className="space-y-4">
          <div
            className="
              flex flex-wrap items-center
              justify-between gap-3 rounded-xl
              border border-slate-200 p-4
            "
          >
            <div className="flex items-center gap-3">
              <div
                className="
                  flex h-11 w-11 items-center
                  justify-center rounded-xl
                  bg-blue-50 text-blue-600
                "
              >
                <Database size={21} />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  PostgreSQL Database
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Checked{" "}
                  {formatAdminDateTime(
                    database.checked_at,
                  )}
                </p>
              </div>
            </div>

            <span
              className={`
                inline-flex items-center gap-1.5
                rounded-full border px-3 py-1.5
                text-xs font-medium
                ${
                  connected
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : unavailable
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                }
              `}
            >
              {connected ? (
                <CheckCircle2 size={14} />
              ) : (
                <AlertCircle size={14} />
              )}

              {connected
                ? "Connected"
                : unavailable
                  ? "Unavailable"
                  : "Unknown"}
            </span>
          </div>

          <div
            className="
              rounded-xl border border-slate-200
              p-4
            "
          >
            <div className="flex items-center gap-2">
              <Server
                size={18}
                className="text-slate-500"
              />

              <h3 className="text-sm font-semibold text-slate-800">
                Execution Diagnostics
              </h3>
            </div>

            <dl className="mt-4 space-y-4">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-sm text-slate-500">
                  Last failed sync
                </dt>

                <dd className="text-right text-sm font-medium text-slate-800">
                  {performance.last_failed_sync
                    ? formatAdminDateTime(
                        performance.last_failed_sync,
                      )
                    : "No recorded failure"}
                </dd>
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-sm text-slate-500">
                  Last interrupted sync
                </dt>

                <dd className="text-right text-sm font-medium text-slate-800">
                  {performance.last_interrupted_sync
                    ? formatAdminDateTime(
                        performance.last_interrupted_sync,
                      )
                    : "No recorded interruption"}
                </dd>
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-sm text-slate-500">
                  Overview generated
                </dt>

                <dd className="text-right text-sm font-medium text-slate-800">
                  {formatAdminDateTime(
                    data.generated_at,
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div
          className="
            rounded-xl border border-slate-200 p-4
          "
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              Processing Details
            </h3>

            <span
              className={`
                rounded-full px-2.5 py-1 text-xs
                font-medium
                ${
                  processed_records.counters_available
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }
              `}
            >
              {processed_records.counters_available
                ? "Available"
                : "Unavailable"}
            </span>
          </div>

          {processed_records.counters_available ? (
            <>
              <p className="mt-2 text-xs text-slate-500">
                Report refresh{" "}
                {formatAdminDate(
                  processed_records.report_refresh_date,
                )}
              </p>

              <div
                className="
                  mt-4 grid grid-cols-1 gap-3
                  sm:grid-cols-2
                "
              >
                {counters.map((counter) => (
                  <div
                    key={counter.label}
                    className="rounded-xl bg-slate-50 p-3"
                  >
                    <p className="text-xs text-slate-500">
                      {counter.label}
                    </p>

                    <p className="mt-1.5 text-lg font-semibold text-slate-900">
                      {formatAdminNumber(counter.value)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              className="
                mt-4 flex min-h-40 flex-col
                items-center justify-center
                rounded-xl bg-slate-50 p-5 text-center
              "
            >
              <Info
                size={25}
                className="text-slate-400"
              />

              <p className="mt-3 text-sm font-medium text-slate-700">
                Processing counters unavailable
              </p>

              <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
                The latest synchronization history does
                not include record-level processing
                totals.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}