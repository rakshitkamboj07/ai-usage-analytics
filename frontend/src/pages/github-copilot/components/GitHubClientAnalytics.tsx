import { GitHubKpiCard } from "./GitHubKpiCard";
import { Monitor as KpiIcon0, Activity as KpiIcon1, Clock as KpiIcon2, Cpu as KpiIcon3 } from "lucide-react";
import {
  useMemo,
  useState,
} from "react";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bot,
  Code2,
  Database,
  Globe,
  Laptop,
  Monitor,
  Smartphone,
  Terminal,
  Users,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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

interface GitHubClientAnalyticsProps {
  dashboard: SurfaceDashboard;
}

interface ClientRecord {
  id: string;
  name: string;
  developers: number | null;
  reportingDays: number | null;
  requests: number | null;
  sessions: number | null;
  promptTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  averageTokens: number | null;
}

type SortField =
  | "name"
  | "developers"
  | "reportingDays"
  | "requests"
  | "sessions"
  | "promptTokens"
  | "outputTokens"
  | "totalTokens"
  | "averageTokens";

type SortDirection = "asc" | "desc";

type ChartMode =
  | "requests"
  | "tokens";

// ============================================================
// SECTION 02 - Client Configuration
// ============================================================

const CLIENT_NAMES: Record<string, string> = {
  vscode: "VS Code",

  visualstudio: "Visual Studio",

  visual_studio: "Visual Studio",

  jetbrains: "JetBrains",

  eclipse: "Eclipse",

  xcode: "Xcode",

  zed: "Zed",

  copilot_cli: "Copilot CLI",

  cli: "Copilot CLI",

  github_app: "GitHub App",

  github_web: "GitHub Web",

  github_mobile: "GitHub Mobile",

  github_desktop: "GitHub Desktop",

  copilot_sdk: "Copilot SDK",

  cloud_agent: "Cloud Agent",

  code_review: "Code Review",

  agentic_workflows: "Agentic Workflows",

  claude_code: "Claude Code",

  codex: "Codex",

  opencode: "OpenCode",

  slack: "Slack",

  azure_devops: "Azure DevOps",

  other: "Other",

  unknown: "Unknown",
};

const CLIENT_COLORS = [
  "#2563eb",
  "#0d9488",
  "#7c3aed",
  "#f59e0b",
  "#0891b2",
  "#db2777",
  "#16a34a",
  "#ea580c",
  "#4f46e5",
  "#64748b",
];

// ============================================================
// SECTION 03 - Number Formatting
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

// ============================================================
// SECTION 04 - Client Name Formatting
// ============================================================

function clientDisplayName(
  value: string,
): string {
  const normalized = value
    .trim()
    .toLowerCase();

  if (CLIENT_NAMES[normalized]) {
    return CLIENT_NAMES[normalized];
  }

  return normalized
    .replace(/[_-]+/g, " ")
    .replace(
      /\b\w/g,
      (character) =>
        character.toUpperCase(),
    );
}

// ============================================================
// SECTION 05 - Safe Metric Resolution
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
// SECTION 06 - Client Data Normalization
// ============================================================

function normalizeClient(
  value: unknown,
  index: number,
): ClientRecord {
  const row = asRecord(value);

  const dimensions = asRecord(
    row.dimensions,
  );

  const metrics = asRecord(
    row.metrics,
  );

  const rawName =
    readText(
      row.client,
      row.client_name,
      dimensions.client,
      row.name,
      row.label,
    ) ?? "unknown";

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

  const reportedTotal = readNumber(
    row.total_tokens,
    metrics.total_tokens,
  );

  const totalTokens =
    reportedTotal ??
    (
      promptTokens !== null &&
      outputTokens !== null
        ? promptTokens + outputTokens
        : null
    );

  return {
    id: `${rawName}-${index}`,

    name: clientDisplayName(rawName),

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

    sessions: readNumber(
      row.session_count,
      row.total_sessions,
      row.sessions,
      metrics.session_count,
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
// SECTION 07 - Client Icon
// ============================================================

function ClientIcon({
  name,
}: {
  name: string;
}) {
  const normalized = name.toLowerCase();

  if (
    normalized.includes("cli") ||
    normalized.includes("terminal")
  ) {
    return (
      <Terminal size={18} />
    );
  }

  if (
    normalized.includes("mobile")
  ) {
    return (
      <Smartphone size={18} />
    );
  }

  if (
    normalized.includes("web")
  ) {
    return (
      <Globe size={18} />
    );
  }

  if (
    normalized.includes("agent") ||
    normalized.includes("copilot")
  ) {
    return (
      <Bot size={18} />
    );
  }

  if (
    normalized.includes("code") ||
    normalized.includes("jetbrains") ||
    normalized.includes("studio")
  ) {
    return (
      <Code2 size={18} />
    );
  }

  if (
    normalized.includes("desktop")
  ) {
    return (
      <Monitor size={18} />
    );
  }

  return (
    <Laptop size={18} />
  );
}

// ============================================================
// SECTION 08 - Empty State
// ============================================================

function ClientEmptyState({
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
          max-w-sm text-sm leading-6
          text-slate-500
        "
      >
        {message}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 09 - Client Token Consumption
// ============================================================

interface ClientConsumptionProps {
  clients: ClientRecord[];
  totalTokens: number | null;
}

function ClientConsumption({
  clients,
  totalTokens,
}: ClientConsumptionProps) {
  const rankedClients = useMemo(
    () =>
      [...clients].sort(
        (first, second) =>
          (second.totalTokens ?? -1) -
          (first.totalTokens ?? -1),
      ),
    [clients],
  );

  const hasTokenData = rankedClients.some(
    (client) =>
      client.totalTokens !== null,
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
          flex items-start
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
            Token Consumption by Client
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Share of reported token consumption
            across Copilot clients.
          </p>
        </div>

        <span
          className="
            shrink-0 rounded-full
            bg-blue-50 px-3 py-1.5
            text-[11px] font-medium
            text-blue-700
          "
        >
          {clients.length}{" "}
          {clients.length === 1
            ? "client"
            : "clients"}
        </span>
      </div>

      {!hasTokenData ? (
        <div className="mt-5">
          <ClientEmptyState
            message="Client token consumption is unavailable."
          />
        </div>
      ) : (
        <div
          className="
            mt-6 max-h-[420px]
            space-y-5 overflow-y-auto pr-1
          "
        >
          {rankedClients.map(
            (client, index) => {
              const color =
                CLIENT_COLORS[
                  index % CLIENT_COLORS.length
                ] ?? "#2563eb";

              const percentage =
                totalTokens !== null &&
                totalTokens > 0 &&
                client.totalTokens !== null
                  ? (
                      client.totalTokens /
                      totalTokens
                    ) * 100
                  : null;

              const validPercentage =
                percentage !== null &&
                percentage <= 100
                  ? percentage
                  : null;

              return (
                <div
                  key={client.id}
                  className="
                    flex items-start gap-3
                  "
                >
                  <div
                    className="
                      flex h-10 w-10 shrink-0
                      items-center justify-center
                      rounded-xl
                    "
                    style={{
                      color,

                      backgroundColor:
                        `${color}12`,
                    }}
                  >
                    <ClientIcon
                      name={client.name}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className="
                        flex flex-wrap
                        items-center
                        justify-between gap-2
                      "
                    >
                      <span
                        className="
                          text-sm font-semibold
                          text-slate-800
                        "
                      >
                        {client.name}
                      </span>

                      <span
                        className="
                          text-sm font-bold
                          text-slate-900
                        "
                        title={formatNumber(
                          client.totalTokens,
                        )}
                      >
                        {formatCompact(
                          client.totalTokens,
                        )}

                        <span
                          className="
                            ml-2 text-xs
                            font-normal
                            text-slate-500
                          "
                        >
                          {formatPercentage(
                            validPercentage,
                          )}
                        </span>
                      </span>
                    </div>

                    <div
                      className="
                        mt-2.5 h-2.5
                        overflow-hidden
                        rounded-full
                        bg-slate-100
                      "
                    >
                      {validPercentage !== null && (
                        <div
                          className="
                            h-full rounded-full
                            transition-all
                            duration-300
                          "
                          style={{
                            width:
                              `${validPercentage}%`,

                            backgroundColor:
                              color,
                          }}
                        />
                      )}
                    </div>

                    <div
                      className="
                        mt-2 flex flex-wrap
                        items-center
                        justify-between gap-2
                        text-[11px]
                        text-slate-500
                      "
                    >
                      <span
                        className="
                          inline-flex
                          items-center gap-1
                        "
                      >
                        <Users size={12} />

                        {formatNumber(
                          client.developers,
                        )}{" "}
                        developers
                      </span>

                      <span>
                        {formatNumber(
                          client.requests,
                        )}{" "}
                        requests
                      </span>
                    </div>
                  </div>
                </div>
              );
            },
          )}
        </div>
      )}

      <div
        className="
          mt-5 border-t
          border-slate-100 pt-3
        "
      >
        <p
          className="
            text-[11px] leading-5
            text-slate-500
          "
        >
          Token share is calculated against
          total reported client consumption.
          Developers may use multiple clients.
        </p>
      </div>
    </section>
  );
}

// ============================================================
// SECTION 10 - Client Activity Comparison
// ============================================================

function ClientActivityComparison({
  clients,
}: {
  clients: ClientRecord[];
}) {
  const [chartMode, setChartMode] =
    useState<ChartMode>("requests");

  const chartData = useMemo(
    () =>
      [...clients]
        .sort((first, second) => {
          if (chartMode === "tokens") {
            return (
              (second.totalTokens ?? -1) -
              (first.totalTokens ?? -1)
            );
          }

          return (
            (second.requests ?? -1) -
            (first.requests ?? -1)
          );
        })
        .slice(0, 10),
    [clients, chartMode],
  );

  const hasChartData = chartData.some(
    (client) =>
      chartMode === "requests"
        ? client.requests !== null ||
          client.sessions !== null
        : client.promptTokens !== null ||
          client.outputTokens !== null,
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
            Client Activity Comparison
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            {chartMode === "requests"
              ? "Model requests and reported sessions by client."
              : "Prompt and output token consumption by client."}
          </p>
        </div>

        <div
          className="
            inline-flex rounded-lg
            bg-slate-100 p-1
          "
        >
          <button
            type="button"
            aria-pressed={
              chartMode === "requests"
            }
            onClick={() =>
              setChartMode("requests")
            }
            className={`
              rounded-md px-3 py-1.5
              text-xs font-medium
              transition-colors
              ${
                chartMode === "requests"
                  ? "bg-white text-teal-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }
            `}
          >
            Activity
          </button>

          <button
            type="button"
            aria-pressed={
              chartMode === "tokens"
            }
            onClick={() =>
              setChartMode("tokens")
            }
            className={`
              rounded-md px-3 py-1.5
              text-xs font-medium
              transition-colors
              ${
                chartMode === "tokens"
                  ? "bg-white text-teal-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }
            `}
          >
            Tokens
          </button>
        </div>
      </div>

      <div className="mt-6">
        {!hasChartData ? (
          <ClientEmptyState
            message="Client comparison data is unavailable."
          />
        ) : (
          <div
            className="w-full"
            style={{
              height: Math.max(
                300,
                chartData.length * 52,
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
                barGap={4}
                margin={{
                  top: 5,
                  right: 15,
                  bottom: 10,
                  left: 0,
                }}
              >
                <CartesianGrid
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                  horizontal={false}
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
                  dataKey="name"
                  width={105}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                  tickFormatter={(value) => {
                    const name =
                      String(value);

                    return name.length > 16
                      ? `${name.slice(0, 14)}…`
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
                    paddingTop: 10,
                  }}
                />

                {chartMode === "requests" ? (
                  <>
                    <Bar
                      dataKey="requests"
                      name="Requests"
                      fill="#3b82f6"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={16}
                      isAnimationActive={false}
                    />

                    <Bar
                      dataKey="sessions"
                      name="Sessions"
                      fill="#0d9488"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={16}
                      isAnimationActive={false}
                    />
                  </>
                ) : (
                  <>
                    <Bar
                      dataKey="promptTokens"
                      name="Prompt tokens"
                      fill="#7c3aed"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={16}
                      isAnimationActive={false}
                    />

                    <Bar
                      dataKey="outputTokens"
                      name="Output tokens"
                      fill="#f59e0b"
                      radius={[0, 5, 5, 0]}
                      maxBarSize={16}
                      isAnimationActive={false}
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div
        className="
          mt-4 border-t
          border-slate-100 pt-3
        "
      >
        <p
          className="
            text-[11px] leading-5
            text-slate-500
          "
        >
          {chartMode === "requests"
            ? "Requests represent model calls. Session counts are derived from developer-level reporting."
            : "Input and output tokens are shown separately for each reported client."}

          {clients.length > 10 &&
            " Showing the top 10 clients."}
        </p>
      </div>
    </section>
  );
}

// ============================================================
// SECTION 11 - Sortable Table Configuration
// ============================================================

interface TableColumn {
  key: SortField;
  label: string;
}

const TABLE_COLUMNS: TableColumn[] = [
  {
    key: "name",
    label: "Client",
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
    key: "sessions",
    label: "Sessions",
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
// SECTION 12 - Detailed Client Breakdown
// ============================================================

function ClientBreakdown({
  clients,
}: {
  clients: ClientRecord[];
}) {
  const [sortField, setSortField] =
    useState<SortField>("totalTokens");

  const [sortDirection, setSortDirection] =
    useState<SortDirection>("desc");

  const sortedClients = useMemo(() => {
    return [...clients].sort(
      (first, second) => {
        const firstValue =
          first[sortField];

        const secondValue =
          second[sortField];

        if (
          firstValue === null &&
          secondValue === null
        ) {
          return first.name.localeCompare(
            second.name,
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
          return first.name.localeCompare(
            second.name,
          );
        }

        return sortDirection === "asc"
          ? comparison
          : -comparison;
      },
    );
  }, [
    clients,
    sortField,
    sortDirection,
  ]);

  function handleSort(
    field: SortField,
  ) {
    if (field === sortField) {
      setSortDirection((current) =>
        current === "asc"
          ? "desc"
          : "asc",
      );

      return;
    }

    setSortField(field);

    setSortDirection(
      field === "name"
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
          mb-5 flex flex-wrap
          items-start justify-between
          gap-3
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            Client Usage Breakdown
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Compare developer adoption, requests,
            sessions and token consumption.
          </p>
        </div>

        <div
          className="
            rounded-full bg-teal-50
            px-3 py-1.5 text-xs
            font-medium text-teal-700
          "
        >
          {clients.length} reported{" "}
          {clients.length === 1
            ? "client"
            : "clients"}
        </div>
      </div>

      {clients.length === 0 ? (
        <ClientEmptyState
          message="No client usage records are available."
        />
      ) : (
        <>
          <div
            className="
              overflow-x-auto rounded-xl
              border border-slate-200
            "
          >
            <table
              className="
                w-full min-w-[1100px]
                border-collapse text-left
              "
            >
              <thead>
                <tr
                  className="
                    border-b border-slate-200
                    bg-slate-50
                  "
                >
                  {TABLE_COLUMNS.map(
                    (column) => (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={
                          sortField ===
                          column.key
                            ? sortDirection ===
                              "asc"
                              ? "ascending"
                              : "descending"
                            : "none"
                        }
                        className="
                          whitespace-nowrap
                          px-4 py-3
                        "
                      >
                        <button
                          type="button"
                          onClick={() =>
                            handleSort(
                              column.key,
                            )
                          }
                          className={`
                            inline-flex
                            items-center gap-1.5
                            text-xs font-semibold
                            transition-colors
                            hover:text-teal-700
                            ${
                              sortField ===
                              column.key
                                ? "text-teal-700"
                                : "text-slate-600"
                            }
                          `}
                        >
                          {column.label}

                          {sortField ===
                          column.key ? (
                            sortDirection ===
                            "asc" ? (
                              <ArrowUp
                                size={13}
                              />
                            ) : (
                              <ArrowDown
                                size={13}
                              />
                            )
                          ) : (
                            <ArrowUpDown
                              size={13}
                              className="
                                text-slate-400
                              "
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
                {sortedClients.map(
                  (client) => (
                    <tr
                      key={client.id}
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
                            flex items-center
                            gap-3
                          "
                        >
                          <div
                            className="
                              flex h-9 w-9
                              shrink-0
                              items-center
                              justify-center
                              rounded-xl
                              bg-blue-50
                              text-blue-600
                            "
                          >
                            <ClientIcon
                              name={
                                client.name
                              }
                            />
                          </div>

                          <span
                            className="
                              text-xs
                              font-semibold
                              text-slate-800
                            "
                          >
                            {client.name}
                          </span>
                        </div>
                      </td>

                      <td
                        className="
                          px-4 py-4
                          text-xs font-medium
                          text-slate-700
                        "
                      >
                        {formatNumber(
                          client.developers,
                        )}
                      </td>

                      <td
                        className="
                          px-4 py-4
                          text-xs
                          text-slate-600
                        "
                      >
                        {formatNumber(
                          client.reportingDays,
                        )}
                      </td>

                      <td
                        className="
                          px-4 py-4
                          text-xs
                          text-slate-700
                        "
                      >
                        {formatNumber(
                          client.requests,
                        )}
                      </td>

                      <td
                        className="
                          px-4 py-4
                          text-xs
                          text-slate-700
                        "
                      >
                        {formatNumber(
                          client.sessions,
                        )}
                      </td>

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                          text-xs
                          text-blue-700
                        "
                      >
                        {formatNumber(
                          client.promptTokens,
                        )}
                      </td>

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                          text-xs
                          text-teal-700
                        "
                      >
                        {formatNumber(
                          client.outputTokens,
                        )}
                      </td>

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                          text-xs font-semibold
                          text-slate-900
                        "
                      >
                        {formatNumber(
                          client.totalTokens,
                        )}
                      </td>

                      <td
                        className="
                          whitespace-nowrap
                          px-4 py-4
                          text-xs
                          text-slate-700
                        "
                      >
                        {formatNumber(
                          client.averageTokens,
                          2,
                        )}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          <div
            className="
              mt-4 flex flex-wrap
              items-center justify-between
              gap-3
            "
          >
            <p
              className="
                text-[11px] leading-5
                text-slate-500
              "
            >
              Select a column heading to sort.
              Unavailable metrics are displayed
              as —.
            </p>

            <p
              className="
                text-[11px] font-medium
                text-slate-500
              "
            >
              {clients.length}{" "}
              {clients.length === 1
                ? "record"
                : "records"}
            </p>
          </div>
        </>
      )}
    </section>
  );
}

// ============================================================
// SECTION 13 - Main Client Analytics Component
// ============================================================

export default function GitHubClientAnalytics({
  dashboard,
}: GitHubClientAnalyticsProps) {
  const clients = useMemo(
    () =>
      dashboard.clients.map(
        (client, index) =>
          normalizeClient(
            client,
            index,
          ),
      ),
    [dashboard.clients],
  );

  if (
    !dashboard.enabled ||
    !dashboard.dataAvailable
  ) {
    return null;
  }

  return (
    <div className="min-w-0 space-y-5">
      <section aria-label="Client summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GitHubKpiCard
          label="Clients"
          value={formatCompact(new Set(clients.map(row => row.name)).size)}
          description="Distinct reported names"
          icon={KpiIcon0}
          tone="blue"
        />
        <GitHubKpiCard
          label="Requests"
          value={formatCompact(sumKpiValues(clients.map(row => row.requests)))}
          description="Reported client totals"
          icon={KpiIcon1}
          tone="teal"
        />
        <GitHubKpiCard
          label="Sessions"
          value={formatCompact(sumKpiValues(clients.map(row => row.sessions)))}
          description="Reported client totals"
          icon={KpiIcon2}
          tone="purple"
        />
        <GitHubKpiCard
          label="Tokens"
          value={formatCompact(sumKpiValues(clients.map(row => row.totalTokens)))}
          description="Reported client totals"
          icon={KpiIcon3}
          tone="amber"
        />
      </section>

      {/* Client Analytics Charts */}

      <div
        className="
          grid min-w-0 grid-cols-1
          gap-5 xl:grid-cols-2
        "
      >
        <ClientConsumption
          clients={clients}
          totalTokens={
            dashboard.totalTokens
          }
        />

        <ClientActivityComparison
          clients={clients}
        />
      </div>

      {/* Detailed Client Breakdown */}

      <ClientBreakdown
        clients={clients}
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
