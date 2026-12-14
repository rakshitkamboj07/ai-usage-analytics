/* =========================================
   AI Usage Pulse
   Copilot Chat Prompt Mix Chart
   ========================================= */

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  MessagesSquare,
  Info,
  AlertCircle,
  Loader2,
} from "lucide-react";

import type {
  CopilotChatPromptMixChartProps,
} from "../../pages/app-surface-usage/appSurfaceUsage.types";

import {
  formatCount,
  formatPercentage,
  formatDate,
} from "../../pages/app-surface-usage/appSurfaceUsage.mapper";

/* =========================================
   SECTION 01 - Main Chart Component
   ========================================= */

export default function CopilotChatPromptMixChart({
  data,
  status,
  periodStart,
  periodEnd,
  reportRefreshDate,
}: CopilotChatPromptMixChartProps) {

  /* =======================================
     SECTION 02 - Dynamic Chart Data
     ======================================= */

  const hasCompleteData =
    status === "success" &&
    data.hasCompleteData &&
    data.totalChatPrompts !== null;

  const hasChartData =
    hasCompleteData &&
    data.totalChatPrompts !== null &&
    data.totalChatPrompts > 0;

  const chartData = hasChartData
    ? data.items.flatMap((item) => {
        if (
          item.prompts === null ||
          item.prompts <= 0
        ) {
          return [];
        }

        return [
          {
            name: item.name,
            value: item.prompts,
            color: item.color,
          },
        ];
      })
    : [];

  /* =======================================
     SECTION 03 - Chart Card
     ======================================= */

  return (
    <section
      className="
        flex h-full min-w-0 w-full flex-col
        rounded-xl border border-slate-200
        bg-white p-4 shadow-sm
        transition-shadow duration-200
        hover:shadow-md
      "
      aria-label="Copilot Chat Prompt Mix"
      aria-busy={status === "loading"}
    >

      {/* =================================
          Chart Header
          ================================= */}

      <div className="flex items-start gap-3">

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-violet-50
            text-violet-600
          "
        >
          <MessagesSquare size={21} />
        </div>

        <div className="min-w-0">

          <h2
            className="
              text-base font-semibold
              text-slate-900
            "
          >
            Copilot Chat Prompt Mix
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Work vs. Web chat prompt distribution
          </p>

        </div>

      </div>

      {/* =================================
          Reporting Information
          ================================= */}

      <div
        className="
          mt-3 space-y-1
          border-t border-slate-100
          pt-2 text-xs text-slate-500
        "
      >
        <p>
          Reporting period:{" "}
          {status === "success"
            ? formatDate(periodStart)
            : "N/A"}
          {" – "}
          {status === "success"
            ? formatDate(periodEnd)
            : "N/A"}
        </p>

        <p>
          Last refreshed:{" "}
          {status === "success"
            ? formatDate(reportRefreshDate)
            : "N/A"}
        </p>
      </div>

      {/* =================================
          Loading State
          ================================= */}

      {status === "loading" && (
        <div
          className="
            flex h-[220px] items-center
            justify-center gap-2
            text-sm text-slate-500
          "
          role="status"
        >
          <Loader2
            size={20}
            className="animate-spin text-violet-600"
          />

          Loading chat prompt analytics...
        </div>
      )}

      {/* =================================
          Disabled State
          ================================= */}

      {status === "disabled" && (
        <div
          className="
            flex h-[220px] flex-col
            items-center justify-center
            gap-3 text-center
          "
        >
          <Info
            size={28}
            className="text-slate-400"
          />

          <p className="text-sm text-slate-500">
            Authorized analytics access is required.
          </p>
        </div>
      )}

      {/* =================================
          Error State
          ================================= */}

      {status === "error" && (
        <div
          className="
            flex h-[220px] flex-col
            items-center justify-center
            gap-3 text-center
          "
          role="alert"
        >
          <AlertCircle
            size={28}
            className="text-red-500"
          />

          <p className="text-sm text-slate-600">
            Unable to load chat prompt analytics.
          </p>
        </div>
      )}

      {/* =================================
          Unavailable Data State
          ================================= */}

      {status === "success" &&
        !hasCompleteData &&
        !data.hasPartialData && (
          <div
            className="
              flex h-[220px] flex-col
              items-center justify-center
              gap-3 text-center
            "
          >
            <Info
              size={28}
              className="text-slate-400"
            />

            <p
              className="
                text-sm font-medium
                text-slate-600
              "
            >
              Chat prompt data is unavailable
            </p>

            <p className="text-xs text-slate-500">
              Metrics may be unavailable or
              restricted by privacy controls.
            </p>
          </div>
        )}

      {/* =================================
          Partial Data State
          ================================= */}

      {status === "success" &&
        data.hasPartialData && (
          <div
            className="
              mt-4 flex items-start gap-2
              rounded-lg bg-amber-50 p-3
              text-xs leading-relaxed
              text-amber-700
            "
          >
            <Info
              size={16}
              className="mt-0.5 shrink-0"
            />

            <p>
              Only partial chat prompt data is
              available. The distribution cannot
              be calculated until both Work and
              Web prompt counts are available.
              Missing values are not treated as zero.
            </p>
          </div>
        )}

      {/* =================================
          Zero Prompt State
          ================================= */}

      {hasCompleteData &&
        data.totalChatPrompts === 0 && (
          <div
            className="
              flex h-[220px] flex-col
              items-center justify-center
              gap-2 text-center
            "
          >
            <MessagesSquare
              size={30}
              className="text-slate-400"
            />

            <p
              className="
                text-2xl font-bold
                text-slate-900
              "
            >
              0
            </p>

            <p className="text-sm text-slate-500">
              No chat prompts recorded
            </p>
          </div>
        )}

      {/* =================================
          Dynamic Donut Chart
          ================================= */}

      {hasChartData && (
        <div
          className="
            relative mt-3 h-[220px] w-full
          "
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <PieChart>

              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={94}
                startAngle={90}
                endAngle={-270}
                paddingAngle={0}
                stroke="none"
                animationDuration={600}
              >
                {chartData.map((item) => (
                  <Cell
                    key={item.name}
                    fill={item.color}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #E2E8F0",
                  backgroundColor: "#FFFFFF",
                  boxShadow:
                    "0 4px 12px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                }}
              />

            </PieChart>
          </ResponsiveContainer>

          {/* Donut Center Content */}

          <div
            className="
              pointer-events-none absolute inset-0
              flex flex-col items-center
              justify-center
            "
          >
            <span
              className="
                text-xl font-bold
                tracking-tight text-slate-900
              "
            >
              {formatCount(
                data.totalChatPrompts,
              )}
            </span>

            <span
              className="
                mt-1 text-[11px]
                text-slate-500
              "
            >
              Total chat prompts
            </span>
          </div>

        </div>
      )}

      {/* =================================
          Dynamic Prompt Summary Cards
          ================================= */}

      {status === "success" &&
        (hasCompleteData ||
          data.hasPartialData) && (
          <div
            className="
              mt-3 grid grid-cols-1
              gap-2 sm:grid-cols-2
            "
          >
            {data.items.map((item) => (
              <div
                key={item.surfaceId}
                className="
                  rounded-lg border
                  border-slate-100
                  bg-slate-50 p-3
                "
              >
                <div
                  className="
                    flex items-center gap-2
                  "
                >
                  <span
                    className="
                      h-2.5 w-2.5 shrink-0
                      rounded-full
                    "
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <p
                    className="
                      text-xs font-medium
                      text-slate-600
                    "
                  >
                    {item.name}
                  </p>
                </div>

                <div
                  className="
                    mt-2 flex flex-wrap
                    items-end justify-between gap-1
                  "
                >
                  <p
                    className="
                      text-xl font-bold
                      text-slate-900
                    "
                  >
                    {formatCount(item.prompts)}
                  </p>

                  <span
                    className="
                      text-xs font-semibold
                    "
                    style={{
                      color: item.color,
                    }}
                  >
                    {formatPercentage(
                      item.percentage,
                    )}
                  </span>
                </div>

                <p
                  className="
                    mt-1 text-[11px]
                    text-slate-500
                  "
                >
                  {item.prompts === null
                    ? "Data unavailable"
                    : "Recorded prompts"}
                </p>
              </div>
            ))}
          </div>
        )}

      {/* =================================
          Flexible Spacing
          ================================= */}

      <div className="flex-1" />

      {/* =================================
          Chart Footer
          ================================= */}

      <div
        className="
          mt-3 flex items-start gap-2
          rounded-lg bg-slate-50
          px-3 py-2
        "
      >
        <Info
          size={15}
          className="
            mt-0.5 shrink-0
            text-slate-400
          "
        />

        <div
          className="
            space-y-1 text-[11px]
            leading-relaxed text-slate-500
          "
        >
          <p>
            Source: Microsoft Graph via FastAPI.
          </p>

          <p>
            Percentages represent the combined
            Work and Web chat prompt counts.
          </p>

          <p>
            Chat prompts are not equivalent to
            unique users or total Copilot prompts
            across all applications.
          </p>
        </div>
      </div>

    </section>
  );
}