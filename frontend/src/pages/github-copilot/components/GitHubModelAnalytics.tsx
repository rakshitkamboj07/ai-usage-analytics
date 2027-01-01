import { GitHubKpiCard } from "./GitHubKpiCard";
import { Bot as KpiIcon0, Activity as KpiIcon1, ArrowUpRight as KpiIcon2, ArrowDownLeft as KpiIcon3 } from "lucide-react";
import {
  useMemo,
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bot,
  ChevronLeft,
  ChevronRight,
  Database,
  Search,
  X,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  useGitHubCopilotSurfaces,
} from "../useGitHubCopilotSurfaces";

// ============================================================
// SECTION 01 - Component Types
// ============================================================

type SurfaceDashboard = ReturnType<
  typeof useGitHubCopilotSurfaces
>;

interface GitHubModelAnalyticsProps {
  dashboard: SurfaceDashboard;
}

interface ModelRecord {
  id: string;
  model: string;
  client: string | null;
  selectionMode: string | null;
  developers: number | null;
  reportingDays: number | null;
  requests: number | null;
  promptTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  averageTokens: number | null;
}

type SortField =
  | "model"
  | "developers"
  | "reportingDays"
  | "requests"
  | "promptTokens"
  | "outputTokens"
  | "totalTokens"
  | "averageTokens";

type SortDirection = "asc" | "desc";

type RankingMode = "tokens" | "requests";

type HeatmapMode = "tokens" | "requests";

// ============================================================
// SECTION 02 - Configuration
// ============================================================

const MODEL_COLORS = [
  "#0d9488",
  "#2563eb",
  "#7c3aed",
  "#f59e0b",
  "#0891b2",
  "#db2777",
  "#16a34a",
  "#ea580c",
  "#4f46e5",
  "#64748b",
];

const SELECTION_LABELS: Record<string, string> = {
  auto: "Automatic",

  user_selected: "User Selected",

  product_selected: "Product Selected",

  fusion_standard: "Fusion Standard",

  fusion_high: "Fusion High",

  fusion_low: "Fusion Low",

  unknown: "Unknown",

  unspecified: "Unspecified",
};

const CLIENT_LABELS: Record<string, string> = {
  vscode: "VS Code",

  visualstudio: "Visual Studio",

  jetbrains: "JetBrains",

  eclipse: "Eclipse",

  xcode: "Xcode",

  copilot_cli: "Copilot CLI",

  github_web: "GitHub Web",

  github_mobile: "GitHub Mobile",

  github_desktop: "GitHub Desktop",

  github_app: "GitHub App",

  copilot_sdk: "Copilot SDK",

  cloud_agent: "Cloud Agent",

  code_review: "Code Review",

  other: "Other",
};

// ============================================================
// SECTION 03 - Formatting Utilities
// ============================================================

function formatNumber(
  value: number | null | undefined,
  digits = 0,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
  }).format(value);
}

function formatCompact(
  value: number | null | undefined,
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  if (Math.abs(value) < 1000) {
    return formatNumber(value, 2);
  }

  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercentage(
  value: number | null,
): string {
  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${value.toFixed(2)}%`;
}

function formatLabel(
  value: string,
): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(
      /\b\w/g,
      (character) =>
        character.toUpperCase(),
    );
}

function formatClient(
  value: string,
): string {
  return (
    CLIENT_LABELS[value.toLowerCase()] ??
    formatLabel(value)
  );
}

function formatSelection(
  value: string,
): string {
  return (
    SELECTION_LABELS[value.toLowerCase()] ??
    formatLabel(value)
  );
}

// ============================================================
// SECTION 04 - Safe Response Utilities
// ============================================================

function asRecord(
  value: unknown,
): Record<string, unknown> {
  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  ) {
    return value as Record<string, unknown>;
  }

  return {};
}

function readNumber(
  ...values: unknown[]
): number | null {
  for (const value of values) {
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= 0
    ) {
      return value;
    }
  }

  return null;
}

function readText(
  ...values: unknown[]
): string | null {
  for (const value of values) {
    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return null;
}

// ============================================================
// SECTION 05 - Model Data Normalization
// ============================================================

function normalizeModel(
  value: unknown,
  index: number,
): ModelRecord {
  const row = asRecord(value);

  const dimensions = asRecord(
    row.dimensions,
  );

  const metrics = asRecord(
    row.metrics,
  );

  const model =
    readText(
      row.model,
      row.model_name,
      dimensions.model,
      row.name,
      row.label,
    ) ?? "Unknown";

  const client = readText(
    row.client,
    row.client_name,
    dimensions.client,
  );

  const selectionMode = readText(
    row.model_selection_mode,
    row.selection_mode,
    dimensions.model_selection_mode,
    dimensions.selection_mode,
    row.mode,
  );

  const promptTokens = readNumber(
    row.prompt_tokens,
    row.prompt_tokens_sum,
    metrics.prompt_tokens,
    metrics.prompt_tokens_sum,
  );

  const outputTokens = readNumber(
    row.output_tokens,
    row.output_tokens_sum,
    metrics.output_tokens,
    metrics.output_tokens_sum,
  );

  const totalTokens =
    readNumber(
      row.total_tokens,
      metrics.total_tokens,
    ) ??
    (
      promptTokens !== null &&
      outputTokens !== null
        ? promptTokens + outputTokens
        : null
    );

  return {
    id: `${model}-${client ?? "all"}-${index}`,

    model,

    client,

    selectionMode,

    developers: readNumber(
      row.developers_with_records,
      row.developers_with_token_records,
      row.unique_developers,
      row.developer_count,
      row.developers,
    ),

    reportingDays: readNumber(
      row.reporting_days,
      row.observed_days,
    ),

    requests: readNumber(
      row.request_count,
      row.total_requests,
      row.requests,
      metrics.request_count,
    ),

    promptTokens,

    outputTokens,

    totalTokens,

    averageTokens: readNumber(
      row.avg_tokens_per_request,
      row.average_tokens_per_request,
      metrics.avg_tokens_per_request,
    ),
  };
}

// ============================================================
// SECTION 06 - Model Provider Styling
// ============================================================

function getModelStyle(
  model: string,
): string {
  const name = model.toLowerCase();

  if (name.includes("claude")) {
    return "bg-orange-50 text-orange-600";
  }

  if (
    name.includes("gpt") ||
    name.includes("codex")
  ) {
    return "bg-emerald-50 text-emerald-600";
  }

  if (name.includes("gemini")) {
    return "bg-blue-50 text-blue-600";
  }

  if (name.includes("mai")) {
    return "bg-violet-50 text-violet-600";
  }

  if (name.includes("auto")) {
    return "bg-cyan-50 text-cyan-600";
  }

  return "bg-slate-100 text-slate-600";
}

// ============================================================
// SECTION 07 - Empty State
// ============================================================

function ModelEmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div
      className="
        flex min-h-56 flex-col
        items-center justify-center
        gap-3 rounded-xl border
        border-dashed border-slate-200
        bg-slate-50 p-6 text-center
      "
    >
      <Database
        size={26}
        className="text-slate-400"
      />

      <p
        className="
          max-w-sm text-sm
          leading-6 text-slate-500
        "
      >
        {message}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 08 - AI Model Consumption Ranking
// ============================================================

function ModelConsumption({
  models,
}: {
  models: ModelRecord[];
}) {
  const [mode, setMode] =
    useState<RankingMode>("tokens");

  const [showAll, setShowAll] =
    useState(false);

  const ranking = useMemo(() => {
    const rows = models
      .map((model) => ({
        ...model,

        value:
          mode === "tokens"
            ? model.totalTokens
            : model.requests,
      }))
      .filter(
        (
          item,
        ): item is ModelRecord & {
          value: number;
        } => item.value !== null,
      )
      .sort(
        (first, second) =>
          second.value - first.value,
      );

    const total = rows.reduce(
      (sum, row) => sum + row.value,
      0,
    );

    return {
      rows,
      total,
    };
  }, [models, mode]);

  const visibleModels = showAll
    ? ranking.rows
    : ranking.rows.slice(0, 6);

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            AI Model Consumption
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            {mode === "tokens"
              ? "Share of reported model token consumption."
              : "Share of reported model requests."}
          </p>
        </div>

        <div
          className="
            inline-flex rounded-lg
            bg-slate-100 p-1
          "
        >
          {(["tokens", "requests"] as const).map(
            (item) => (
              <button
                key={item}
                type="button"
                aria-pressed={mode === item}
                onClick={() => {
                  setMode(item);
                  setShowAll(false);
                }}
                className={`
                  rounded-md px-3 py-1.5
                  text-xs font-medium
                  transition-colors
                  ${
                    mode === item
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }
                `}
              >
                {item === "tokens"
                  ? "Tokens"
                  : "Requests"}
              </button>
            ),
          )}
        </div>
      </div>

      {visibleModels.length === 0 ? (
        <div className="mt-5">
          <ModelEmptyState
            message="Model consumption data is unavailable."
          />
        </div>
      ) : (
        <>
          <div
            className="
              mt-6 max-h-[520px]
              space-y-5 overflow-y-auto pr-1
            "
          >
            {visibleModels.map(
              (model, index) => {
                const percentage =
                  ranking.total > 0
                    ? (
                        model.value /
                        ranking.total
                      ) * 100
                    : null;

                const color =
                  MODEL_COLORS[
                    index % MODEL_COLORS.length
                  ] ?? "#0d9488";

                return (
                  <div
                    key={model.id}
                    className="
                      flex items-center gap-3
                    "
                  >
                    <div
                      className={`
                        flex h-9 w-9 shrink-0
                        items-center justify-center
                        rounded-xl
                        ${getModelStyle(model.model)}
                      `}
                    >
                      <Bot size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div
                        className="
                          flex items-center
                          justify-between gap-3
                        "
                      >
                        <span
                          className="
                            truncate text-xs
                            font-semibold
                            text-slate-800
                          "
                          title={model.model}
                        >
                          {model.model}
                        </span>

                        <span
                          className="
                            shrink-0 text-xs
                            font-semibold
                            text-slate-900
                          "
                          title={formatNumber(
                            model.value,
                          )}
                        >
                          {formatCompact(
                            model.value,
                          )}

                          <span
                            className="
                              ml-2 font-normal
                              text-slate-500
                            "
                          >
                            {formatPercentage(
                              percentage,
                            )}
                          </span>
                        </span>
                      </div>

                      <div
                        className="
                          mt-2 h-2 overflow-hidden
                          rounded-full bg-slate-100
                        "
                      >
                        <div
                          className="
                            h-full rounded-full
                            transition-all
                            duration-300
                          "
                          style={{
                            width: `${percentage ?? 0}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>

                      <p
                        className="
                          mt-1.5 text-[11px]
                          text-slate-500
                        "
                      >
                        {formatNumber(
                          model.developers,
                        )}{" "}
                        developers
                        {" · "}
                        {formatNumber(
                          model.reportingDays,
                        )}{" "}
                        reporting days
                      </p>
                    </div>
                  </div>
                );
              },
            )}
          </div>

          {ranking.rows.length > 6 && (
            <button
              type="button"
              onClick={() =>
                setShowAll(
                  (current) => !current,
                )
              }
              className="
                mt-5 w-full rounded-lg
                border border-slate-200
                px-4 py-2.5 text-xs
                font-medium text-teal-700
                transition hover:bg-teal-50
              "
            >
              {showAll
                ? "Show fewer models"
                : `View all ${ranking.rows.length} models`}
            </button>
          )}
        </>
      )}

      <p
        className="
          mt-5 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Percentages use the available model
        breakdown. Model coverage may differ
        from overall client reporting.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 09 - Model Selection Distribution
// ============================================================

function ModelSelectionDistribution({
  selections,
}: {
  selections: ModelRecord[];
}) {
  const [mode, setMode] =
    useState<RankingMode>("requests");

  const chartData = useMemo(() => {
    const grouped = new Map<string, number>();

    for (const item of selections) {
      const name = formatSelection(
        item.selectionMode ??
          "unspecified",
      );

      const value =
        mode === "requests"
          ? item.requests
          : item.totalTokens;

      if (value === null) {
        continue;
      }

      grouped.set(
        name,
        (grouped.get(name) ?? 0) + value,
      );
    }

    return Array.from(grouped.entries())
      .map(([name, value]) => ({
        name,
        value,
      }))
      .sort(
        (first, second) =>
          second.value - first.value,
      );
  }, [selections, mode]);

  const total = chartData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            Model Selection Mode
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            How Copilot models were selected.
          </p>
        </div>

        <select
          aria-label="Model selection metric"
          value={mode}
          onChange={(event) =>
            setMode(
              event.target.value as RankingMode,
            )
          }
          className="
            rounded-lg border border-slate-200
            bg-white px-3 py-2 text-xs
            text-slate-700 outline-none
            focus:border-teal-500
          "
        >
          <option value="requests">
            Requests
          </option>

          <option value="tokens">
            Tokens
          </option>
        </select>
      </div>

      {total > 0 ? (
        <>
          <div
            className="
              relative mt-5 h-64 w-full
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
                  innerRadius="62%"
                  outerRadius="86%"
                  paddingAngle={2}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {chartData.map(
                    (item, index) => (
                      <Cell
                        key={item.name}
                        fill={
                          MODEL_COLORS[
                            index %
                            MODEL_COLORS.length
                          ]
                        }
                      />
                    ),
                  )}
                </Pie>

                <Tooltip
                  formatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(value)
                      : "—"
                  }
                  contentStyle={{
                    borderRadius: 12,
                    border:
                      "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            <div
              className="
                pointer-events-none absolute
                inset-0 flex flex-col
                items-center justify-center
              "
            >
              <span
                className="
                  text-2xl font-bold
                  text-slate-900
                "
              >
                {formatCompact(total)}
              </span>

              <span
                className="
                  mt-1 text-xs
                  text-slate-500
                "
              >
                {mode === "requests"
                  ? "Requests"
                  : "Tokens"}
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {chartData.map((item, index) => (
              <div
                key={item.name}
                className="
                  flex items-center
                  justify-between gap-3
                  rounded-xl border
                  border-slate-100 p-3
                "
              >
                <div
                  className="
                    flex items-center gap-2
                  "
                >
                  <span
                    className="
                      h-2.5 w-2.5
                      shrink-0 rounded-full
                    "
                    style={{
                      backgroundColor:
                        MODEL_COLORS[
                          index %
                          MODEL_COLORS.length
                        ],
                    }}
                  />

                  <span
                    className="
                      text-xs font-medium
                      text-slate-700
                    "
                  >
                    {item.name}
                  </span>
                </div>

                <div className="text-right">
                  <span
                    className="
                      text-sm font-semibold
                      text-slate-900
                    "
                  >
                    {formatCompact(item.value)}
                  </span>

                  <span
                    className="
                      ml-3 text-xs
                      text-slate-500
                    "
                  >
                    {formatPercentage(
                      (item.value / total) * 100,
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5">
          <ModelEmptyState
            message={
              chartData.length > 0
                ? "No model selection activity was reported."
                : "Model selection information is unavailable."
            }
          />
        </div>
      )}

      <p
        className="
          mt-5 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Selection modes are based on GitHub's
        reported model selection metadata.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 10 - Prompt vs Output Token Comparison
// ============================================================

function ModelTokenBreakdown({
  models,
}: {
  models: ModelRecord[];
}) {
  const [limit, setLimit] =
    useState(10);

  const chartData = useMemo(
    () =>
      [...models]
        .filter(
          (item) =>
            item.promptTokens !== null ||
            item.outputTokens !== null,
        )
        .sort(
          (first, second) =>
            (second.totalTokens ?? -1) -
            (first.totalTokens ?? -1),
        )
        .slice(0, limit),
    [models, limit],
  );

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            Model Token Breakdown
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Compare prompt and output token
            consumption across AI models.
          </p>
        </div>

        <select
          aria-label="Number of models"
          value={limit}
          onChange={(event) =>
            setLimit(
              Number(event.target.value),
            )
          }
          className="
            rounded-lg border border-slate-200
            bg-white px-3 py-2
            text-xs text-slate-700
            outline-none focus:border-teal-500
          "
        >
          <option value={5}>Top 5</option>

          <option value={10}>Top 10</option>

          <option value={15}>Top 15</option>

          <option value={100000}>
            All models
          </option>
        </select>
      </div>

      <div className="mt-6">
        {chartData.length === 0 ? (
          <ModelEmptyState
            message="Model token breakdown is unavailable."
          />
        ) : (
          <div
            className="w-full"
            style={{
              height: Math.max(
                300,
                chartData.length * 43,
              ),
            }}
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                layout="vertical"
                data={chartData}
                margin={{
                  top: 5,
                  right: 20,
                  bottom: 10,
                  left: 0,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={
                    formatCompact
                  }
                  tick={{
                    fontSize: 11,
                    fill: "#64748b",
                  }}
                />

                <YAxis
                  type="category"
                  dataKey="model"
                  width={155}
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                  tickFormatter={(value) => {
                    const name =
                      String(value);

                    return name.length > 23
                      ? `${name.slice(0, 21)}…`
                      : name;
                  }}
                />

                <Tooltip
                  cursor={{
                    fill: "#f8fafc",
                  }}
                  formatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(value)
                      : "—"
                  }
                  contentStyle={{
                    borderRadius: 12,
                    border:
                      "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                />

                <Legend
                  iconType="circle"
                  iconSize={9}
                  wrapperStyle={{
                    fontSize: 12,
                    paddingTop: 12,
                  }}
                />

                <Bar
                  dataKey="promptTokens"
                  name="Prompt tokens"
                  stackId="tokens"
                  fill="#3b82f6"
                  maxBarSize={22}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="outputTokens"
                  name="Output tokens"
                  stackId="tokens"
                  fill="#0d9488"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <p
        className="
          mt-4 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Prompt tokens represent model input.
        Output tokens represent generated responses.
        Only reported token components are displayed.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 11 - Heatmap Colour Calculation
// ============================================================

function heatmapStyle(
  value: number | null,
  maximum: number,
) {
  if (value === null) {
    return {
      backgroundColor: "#f8fafc",
      color: "#94a3b8",
    };
  }

  if (value === 0 || maximum <= 0) {
    return {
      backgroundColor: "#ecfdf5",
      color: "#64748b",
    };
  }

  const intensity = Math.sqrt(
    value / maximum,
  );

  if (intensity >= 0.8) {
    return {
      backgroundColor: "#0f766e",
      color: "#ffffff",
    };
  }

  if (intensity >= 0.6) {
    return {
      backgroundColor: "#0d9488",
      color: "#ffffff",
    };
  }

  if (intensity >= 0.4) {
    return {
      backgroundColor: "#5eead4",
      color: "#134e4a",
    };
  }

  if (intensity >= 0.2) {
    return {
      backgroundColor: "#99f6e4",
      color: "#134e4a",
    };
  }

  return {
    backgroundColor: "#ccfbf1",
    color: "#115e59",
  };
}

// ============================================================
// SECTION 12 - Client x Model Heatmap
// ============================================================

function ClientModelHeatmap({
  records,
}: {
  records: ModelRecord[];
}) {
  const [mode, setMode] =
    useState<HeatmapMode>("tokens");

  const [expanded, setExpanded] =
    useState(false);

  const heatmap = useMemo(() => {
    const clients = new Set<string>();

    const totals = new Map<
      string,
      number
    >();

    const matrix = new Map<
      string,
      Map<string, number>
    >();

    let maximum = 0;

    for (const record of records) {
      if (!record.client) {
        continue;
      }

      const value =
        mode === "tokens"
          ? record.totalTokens
          : record.requests;

      if (value === null) {
        continue;
      }

      const client = record.client;

      clients.add(client);

      if (!matrix.has(record.model)) {
        matrix.set(
          record.model,
          new Map<string, number>(),
        );
      }

      const row = matrix.get(
        record.model,
      );

      if (!row) {
        continue;
      }

      const cellValue =
        (row.get(client) ?? 0) + value;

      row.set(client, cellValue);

      totals.set(
        record.model,
        (totals.get(record.model) ?? 0) +
          value,
      );

      maximum = Math.max(
        maximum,
        cellValue,
      );
    }

    const models = Array.from(
      matrix.keys(),
    ).sort(
      (first, second) =>
        (totals.get(second) ?? 0) -
        (totals.get(first) ?? 0),
    );

    return {
      clients: Array.from(clients).sort(),
      models,
      matrix,
      maximum,
      totals,
    };
  }, [records, mode]);

  const visibleModels = expanded
    ? heatmap.models
    : heatmap.models.slice(0, 10);

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            Client × Model Usage
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Explore which AI models are used
            across GitHub Copilot clients.
          </p>
        </div>

        <div
          className="
            inline-flex rounded-lg
            bg-slate-100 p-1
          "
        >
          {(["tokens", "requests"] as const).map(
            (item) => (
              <button
                key={item}
                type="button"
                aria-pressed={mode === item}
                onClick={() => setMode(item)}
                className={`
                  rounded-md px-3 py-1.5
                  text-xs font-medium
                  transition-colors
                  ${
                    mode === item
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }
                `}
              >
                {item === "tokens"
                  ? "Tokens"
                  : "Requests"}
              </button>
            ),
          )}
        </div>
      </div>

      {heatmap.models.length === 0 ? (
        <div className="mt-5">
          <ModelEmptyState
            message="Client and model usage combinations are unavailable."
          />
        </div>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto">
            <table
              className="
                w-full border-separate
                border-spacing-1.5
              "
            >
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="
                      min-w-44 px-3 py-3
                      text-left text-xs
                      font-semibold text-slate-600
                    "
                  >
                    AI Model
                  </th>

                  {heatmap.clients.map(
                    (client) => (
                      <th
                        key={client}
                        scope="col"
                        className="
                          min-w-28 whitespace-nowrap
                          px-3 py-3 text-center
                          text-xs font-semibold
                          text-slate-600
                        "
                      >
                        {formatClient(client)}
                      </th>
                    ),
                  )}

                  <th
                    scope="col"
                    className="
                      min-w-28 px-3 py-3
                      text-right text-xs
                      font-semibold text-slate-600
                    "
                  >
                    Total
                  </th>
                </tr>
              </thead>

              <tbody>
                {visibleModels.map((model) => (
                  <tr key={model}>
                    <th
                      scope="row"
                      className="
                        whitespace-nowrap
                        px-3 py-3 text-left
                        text-xs font-medium
                        text-slate-700
                      "
                    >
                      {model}
                    </th>

                    {heatmap.clients.map(
                      (client) => {
                        const value =
                          heatmap.matrix
                            .get(model)
                            ?.get(client) ??
                          null;

                        return (
                          <td
                            key={client}
                            className="
                              rounded-lg px-3 py-3
                              text-center text-xs
                              font-semibold
                              transition-opacity
                              hover:opacity-80
                            "
                            style={heatmapStyle(
                              value,
                              heatmap.maximum,
                            )}
                            title={
                              `${model} · ` +
                              `${formatClient(client)} · ` +
                              `${formatNumber(value)} ${mode}`
                            }
                          >
                            {formatCompact(
                              value,
                            )}
                          </td>
                        );
                      },
                    )}

                    <td
                      className="
                        whitespace-nowrap
                        px-3 py-3 text-right
                        text-xs font-semibold
                        text-slate-900
                      "
                      title={formatNumber(
                        heatmap.totals.get(model),
                      )}
                    >
                      {formatCompact(
                        heatmap.totals.get(model),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="
              mt-5 flex flex-wrap
              items-center justify-between
              gap-4
            "
          >
            <div
              className="
                flex flex-wrap items-center
                gap-2 text-[11px]
                text-slate-500
              "
            >
              <span>Lower usage</span>

              {[
                "#ccfbf1",
                "#99f6e4",
                "#5eead4",
                "#0d9488",
                "#0f766e",
              ].map((color) => (
                <span
                  key={color}
                  className="
                    h-4 w-5 rounded
                  "
                  style={{
                    backgroundColor: color,
                  }}
                />
              ))}

              <span>Higher usage</span>
            </div>

            {heatmap.models.length > 10 && (
              <button
                type="button"
                onClick={() =>
                  setExpanded(
                    (current) => !current,
                  )
                }
                className="
                  rounded-lg border
                  border-slate-200 px-3
                  py-2 text-xs font-medium
                  text-teal-700
                  hover:bg-teal-50
                "
              >
                {expanded
                  ? "Show fewer models"
                  : `View all ${heatmap.models.length} models`}
              </button>
            )}
          </div>

          <p
            className="
              mt-4 border-t border-slate-100
              pt-3 text-[11px] leading-5
              text-slate-500
            "
          >
            Darker cells indicate higher
            consumption. Hover over a cell
            for the exact value. A dash indicates
            an unavailable observation.
          </p>
        </>
      )}
    </section>
  );
}

// ============================================================
// SECTION 13 - Model Explorer Table Columns
// ============================================================

interface ModelColumn {
  key: SortField;
  label: string;
}

const MODEL_COLUMNS: ModelColumn[] = [
  {
    key: "model",
    label: "AI Model",
  },
  {
    key: "developers",
    label: "Developers",
  },
  {
    key: "reportingDays",
    label: "Reporting days",
  },
  {
    key: "requests",
    label: "Requests",
  },
  {
    key: "promptTokens",
    label: "Prompt tokens",
  },
  {
    key: "outputTokens",
    label: "Output tokens",
  },
  {
    key: "totalTokens",
    label: "Total tokens",
  },
  {
    key: "averageTokens",
    label: "Avg. tokens / request",
  },
];

// ============================================================
// SECTION 14 - Model Usage Explorer
// ============================================================

function ModelUsageExplorer({
  models,
}: {
  models: ModelRecord[];
}) {
  const [search, setSearch] =
    useState("");

  const [sortField, setSortField] =
    useState<SortField>("totalTokens");

  const [direction, setDirection] =
    useState<SortDirection>("desc");

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(10);

  const filteredModels = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    return models
      .filter((item) =>
        item.model
          .toLowerCase()
          .includes(query),
      )
      .sort((first, second) => {
        const firstValue =
          first[sortField];

        const secondValue =
          second[sortField];

        if (
          firstValue === null &&
          secondValue === null
        ) {
          return first.model.localeCompare(
            second.model,
          );
        }

        if (firstValue === null) {
          return 1;
        }

        if (secondValue === null) {
          return -1;
        }

        let comparison = 0;

        if (
          typeof firstValue === "string" &&
          typeof secondValue === "string"
        ) {
          comparison =
            firstValue.localeCompare(
              secondValue,
            );
        } else if (
          typeof firstValue === "number" &&
          typeof secondValue === "number"
        ) {
          comparison =
            firstValue - secondValue;
        }

        if (comparison === 0) {
          return first.model.localeCompare(
            second.model,
          );
        }

        return direction === "asc"
          ? comparison
          : -comparison;
      });
  }, [
    models,
    search,
    sortField,
    direction,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredModels.length / pageSize,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const start =
    (currentPage - 1) * pageSize;

  const visibleModels =
    filteredModels.slice(
      start,
      start + pageSize,
    );

  function handleSort(
    field: SortField,
  ) {
    setPage(1);

    if (sortField === field) {
      setDirection((current) =>
        current === "asc"
          ? "desc"
          : "asc",
      );

      return;
    }

    setSortField(field);

    setDirection(
      field === "model"
        ? "asc"
        : "desc",
    );
  }

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >
        <div>
          <div
            className="
              flex flex-wrap
              items-center gap-3
            "
          >
            <h2
              className="
                text-[15px] font-semibold
                text-slate-900
              "
            >
              Model Usage Explorer
            </h2>

            <span
              className="
                rounded-full bg-blue-50
                px-3 py-1 text-[11px]
                font-medium text-blue-700
              "
            >
              {filteredModels.length} models
            </span>
          </div>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Explore model adoption, request
            volume and token consumption.
          </p>
        </div>

        <div
          className="
            relative w-full sm:w-64
          "
        >
          <Search
            size={16}
            className="
              absolute left-3 top-1/2
              -translate-y-1/2
              text-slate-400
            "
          />

          <input
            type="text"
            aria-label="Search AI models"
            placeholder="Search AI models..."
            value={search}
            maxLength={100}
            autoComplete="off"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="
              h-10 w-full rounded-lg
              border border-slate-200
              bg-white pl-10 pr-10
              text-xs text-slate-700
              outline-none transition
              placeholder:text-slate-400
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          />

          {search && (
            <button
              type="button"
              aria-label="Clear model search"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="
                absolute right-3 top-1/2
                -translate-y-1/2
                text-slate-400
                hover:text-slate-700
              "
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Model Table */}

      <div
        className="
          mt-5 overflow-x-auto
          rounded-xl border
          border-slate-200
        "
      >
        <table
          className="
            w-full min-w-[1100px]
            border-collapse text-left
          "
        >
          <thead className="bg-slate-50">
            <tr>
              {MODEL_COLUMNS.map(
                (column) => (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      sortField === column.key
                        ? direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    className="
                      whitespace-nowrap
                      border-b border-slate-200
                      px-4 py-3
                    "
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleSort(column.key)
                      }
                      className={`
                        inline-flex items-center
                        gap-1.5 text-xs
                        font-semibold
                        hover:text-teal-700
                        ${
                          sortField === column.key
                            ? "text-teal-700"
                            : "text-slate-600"
                        }
                      `}
                    >
                      {column.label}

                      {sortField === column.key ? (
                        direction === "asc" ? (
                          <ArrowUp size={13} />
                        ) : (
                          <ArrowDown size={13} />
                        )
                      ) : (
                        <ArrowUpDown
                          size={13}
                          className="text-slate-400"
                        />
                      )}
                    </button>
                  </th>
                ),
              )}
            </tr>
          </thead>

          <tbody
            className="
              divide-y divide-slate-100
            "
          >
            {visibleModels.length === 0 ? (
              <tr>
                <td
                  colSpan={MODEL_COLUMNS.length}
                  className="
                    px-4 py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  {search
                    ? "No models match your search."
                    : "Model usage records are unavailable."}
                </td>
              </tr>
            ) : (
              visibleModels.map((item) => (
                <tr
                  key={item.id}
                  className="
                    transition-colors
                    hover:bg-slate-50
                  "
                >
                  <td
                    className="
                      whitespace-nowrap
                      px-4 py-4
                    "
                  >
                    <div
                      className="
                        flex items-center gap-3
                      "
                    >
                      <div
                        className={`
                          flex h-9 w-9
                          shrink-0 items-center
                          justify-center
                          rounded-xl
                          ${getModelStyle(item.model)}
                        `}
                      >
                        <Bot size={18} />
                      </div>

                      <span
                        className="
                          text-xs font-semibold
                          text-slate-800
                        "
                      >
                        {item.model}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-slate-700">
                    {formatNumber(
                      item.developers,
                    )}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-600">
                    {formatNumber(
                      item.reportingDays,
                    )}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-700">
                    {formatNumber(
                      item.requests,
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-xs text-blue-700">
                    {formatNumber(
                      item.promptTokens,
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-xs text-teal-700">
                    {formatNumber(
                      item.outputTokens,
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-xs font-semibold text-slate-900">
                    {formatNumber(
                      item.totalTokens,
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-700">
                    {formatNumber(
                      item.averageTokens,
                      2,
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination */}

      <div
        className="
          mt-4 flex flex-wrap
          items-center justify-between
          gap-4
        "
      >
        <div
          className="
            flex flex-wrap items-center gap-3
          "
        >
          <span
            className="
              text-xs text-slate-500
            "
          >
            Showing{" "}
            {filteredModels.length > 0
              ? start + 1
              : 0}
            –
            {start + visibleModels.length}
            {" "}of{" "}
            {filteredModels.length} models
          </span>

          <select
            aria-label="Models per page"
            value={pageSize}
            onChange={(event) => {
              setPageSize(
                Number(event.target.value),
              );

              setPage(1);
            }}
            className="
              rounded-lg border border-slate-200
              bg-white px-2 py-1.5
              text-xs text-slate-600
            "
          >
            {[5, 10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </div>

        <div
          className="
            flex items-center gap-3
          "
        >
          <button
            type="button"
            aria-label="Previous model page"
            disabled={currentPage <= 1}
            onClick={() =>
              setPage(
                Math.max(1, currentPage - 1),
              )
            }
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-600
              hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronLeft size={15} />
          </button>

          <span
            className="
              text-xs font-medium text-slate-600
            "
          >
            Page {currentPage} of {totalPages}
          </span>

          <button
            type="button"
            aria-label="Next model page"
            disabled={
              currentPage >= totalPages
            }
            onClick={() =>
              setPage(
                Math.min(
                  totalPages,
                  currentPage + 1,
                ),
              )
            }
            className="
              rounded-lg border border-slate-200
              p-2 text-slate-600
              hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

// ============================================================
// SECTION 15 - Main Model Analytics Component
// ============================================================

export default function GitHubModelAnalytics({
  dashboard,
}: GitHubModelAnalyticsProps) {
  const models = useMemo(
    () =>
      dashboard.modelTokenUsage.map(
        (item, index) =>
          normalizeModel(item, index),
      ),
    [dashboard.modelTokenUsage],
  );

  const clientModels = useMemo(
    () =>
      dashboard.clientModelUsage.map(
        (item, index) =>
          normalizeModel(item, index),
      ),
    [dashboard.clientModelUsage],
  );

  const selections = useMemo(
    () =>
      dashboard.modelSelectionUsage.map(
        (item, index) =>
          normalizeModel(item, index),
      ),
    [dashboard.modelSelectionUsage],
  );

  if (
    !dashboard.enabled ||
    !dashboard.dataAvailable
  ) {
    return null;
  }

  return (
    <div className="min-w-0 space-y-5">
      <section aria-label="Model summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GitHubKpiCard
          label="AI Models"
          value={formatCompact(new Set(models.map(row => row.model)).size)}
          description="Distinct reported names"
          icon={KpiIcon0}
          tone="blue"
        />
        <GitHubKpiCard
          label="Requests"
          value={formatCompact(sumKpiValues(models.map(row => row.requests)))}
          description="Reported model totals"
          icon={KpiIcon1}
          tone="teal"
        />
        <GitHubKpiCard
          label="Prompt Tokens"
          value={formatCompact(sumKpiValues(models.map(row => row.promptTokens)))}
          description="Reported model totals"
          icon={KpiIcon2}
          tone="purple"
        />
        <GitHubKpiCard
          label="Output Tokens"
          value={formatCompact(sumKpiValues(models.map(row => row.outputTokens)))}
          description="Reported model totals"
          icon={KpiIcon3}
          tone="amber"
        />
      </section>

      {/* Model Consumption and Selection */}

      <div
        className="
          grid min-w-0 grid-cols-1
          gap-5 xl:grid-cols-[1.35fr_1fr]
        "
      >
        <ModelConsumption
          models={models}
        />

        <ModelSelectionDistribution
          selections={selections}
        />
      </div>

      {/* Prompt and Output Comparison */}

      <ModelTokenBreakdown
        models={models}
      />

      {/* Client and Model Heatmap */}

      <ClientModelHeatmap
        records={clientModels}
      />

      {/* Searchable Model Explorer */}

      <ModelUsageExplorer
        models={models}
      />
    </div>
  );
}


function sumKpiValues(
  values: (number | null)[],
): number | null {

  const reported = values.filter(
    (value): value is number => value !== null,
  );

  return reported.length
    ? reported.reduce(
        (sum, value) => sum + value,
        0,
      )
    : null;
}
