import { GitHubKpiCard } from "./GitHubKpiCard";
import { Layers as KpiIcon0, Monitor as KpiIcon1, Activity as KpiIcon2, CheckCircle2 as KpiIcon3 } from "lucide-react";
import {
  useMemo,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Activity,
  Bot,
  Code2,
  Database,
  Layers3,
  MessageSquare,
  Monitor,
  Puzzle,
  Search,
  Terminal,
  Users,
  X,
  Zap,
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

interface GitHubFeatureAnalyticsProps {
  dashboard: SurfaceDashboard;
}

type DimensionType =
  | "ide"
  | "feature"
  | "plugin"
  | "skill"
  | "mcp"
  | "slash_cmd"
  | "cli";

type FeatureChartMode =
  | "coding"
  | "interactions"
  | "lines";

type CapabilityType =
  | "plugins"
  | "skills"
  | "mcp"
  | "slashCommands";

interface FeatureRecord {
  id: string;
  rawName: string;
  name: string;
  developers: number | null;
  activeDevelopers: number | null;
  reportingDays: number | null;
  interactions: number | null;
  generated: number | null;
  accepted: number | null;
  linesAdded: number | null;
  linesDeleted: number | null;
  suggestedAdditions: number | null;
  suggestedDeletions: number | null;
  requests: number | null;
  sessions: number | null;
  prompts: number | null;
  promptTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

// ============================================================
// SECTION 02 - Display Configuration
// ============================================================

const FEATURE_NAMES: Record<string, string> = {
  agent_edit: "Agent Edit",

  chat_inline: "Inline Chat",

  chat_panel: "Chat Panel",

  chat_panel_agent_mode:
    "Chat Panel Agent Mode",

  code_completion: "Code Completion",

  code_review: "Code Review",

  cloud_agent: "Cloud Agent",

  coding_agent: "Coding Agent",

  copilot_chat: "Copilot Chat",

  copilot_cli: "Copilot CLI",

  unknown: "Unknown",

  others: "Others",
};

const IDE_NAMES: Record<string, string> = {
  vscode: "Visual Studio Code",

  visualstudio: "Visual Studio",

  visual_studio: "Visual Studio",

  jetbrains: "JetBrains",

  eclipse: "Eclipse",

  xcode: "Xcode",

  zed: "Zed",

  neovim: "Neovim",

  vim: "Vim",

  unknown: "Unknown IDE",
};

const CAPABILITY_LABELS: Record<
  CapabilityType,
  string
> = {
  plugins: "Plugins",
  skills: "Skills",
  mcp: "MCP",
  slashCommands: "Slash Commands",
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

function formatDimensionName(
  name: string,
  dimension: DimensionType,
): string {
  const normalized = name.toLowerCase();

  if (dimension === "feature") {
    return (
      FEATURE_NAMES[normalized] ??
      formatLabel(name)
    );
  }

  if (dimension === "ide") {
    return (
      IDE_NAMES[normalized] ??
      formatLabel(name)
    );
  }

  if (dimension === "cli") {
    return "Copilot CLI";
  }

  return name;
}

// ============================================================
// SECTION 04 - Safe Data Resolution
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

function sumReported(
  values: Array<number | null>,
): number | null {
  const available = values.filter(
    (value): value is number =>
      value !== null,
  );

  if (available.length === 0) {
    return null;
  }

  return available.reduce(
    (sum, value) => sum + value,
    0,
  );
}

// ============================================================
// SECTION 05 - Feature Data Normalization
// ============================================================

function normalizeFeature(
  value: unknown,
  index: number,
  dimension: DimensionType,
): FeatureRecord {
  const row = asRecord(value);

  const dimensions = asRecord(
    row.dimensions,
  );

  const metrics = asRecord(
    row.metrics,
  );

  const rawName =
    readText(
      row[dimension],
      row[`${dimension}_name`],
      dimensions[dimension],
      row.name,
      row.label,
      row.client,
      dimensions.client,
    ) ?? "Unknown";

  const promptTokens = readNumber(
    row.prompt_tokens,
    row.prompt_tokens_sum,
    metrics.prompt_tokens_sum,
  );

  const outputTokens = readNumber(
    row.output_tokens,
    row.output_tokens_sum,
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
    id: `${dimension}-${rawName}-${index}`,

    rawName,

    name: formatDimensionName(
      rawName,
      dimension,
    ),

    developers: readNumber(
      row.developers_with_records,
      row.unique_developers,
      row.developer_count,
      row.developers,
    ),

    activeDevelopers: readNumber(
      row.developers_with_positive_activity,
      row.active_developers,
    ),

    reportingDays: readNumber(
      row.reporting_days,
      row.observed_days,
    ),

    interactions: readNumber(
      row.user_initiated_interaction_count,
      row.interaction_count,
      row.total_interactions,
      row.interactions,
      metrics.user_initiated_interaction_count,
      metrics.interaction_count,
    ),

    generated: readNumber(
      row.code_generation_activity_count,
      row.code_generation_activities,
      row.generated,
      metrics.code_generation_activity_count,
    ),

    accepted: readNumber(
      row.code_acceptance_activity_count,
      row.code_acceptance_activities,
      row.accepted,
      metrics.code_acceptance_activity_count,
    ),

    linesAdded: readNumber(
      row.lines_added,
      row.loc_added_sum,
      metrics.loc_added_sum,
    ),

    linesDeleted: readNumber(
      row.lines_deleted,
      row.loc_deleted_sum,
      metrics.loc_deleted_sum,
    ),

    suggestedAdditions: readNumber(
      row.suggested_lines_to_add,
      row.loc_suggested_to_add_sum,
      metrics.loc_suggested_to_add_sum,
    ),

    suggestedDeletions: readNumber(
      row.suggested_lines_to_delete,
      row.loc_suggested_to_delete_sum,
      metrics.loc_suggested_to_delete_sum,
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

    prompts: readNumber(
      row.prompt_count,
      row.total_prompts,
      row.prompts,
      metrics.prompt_count,
    ),

    promptTokens,

    outputTokens,

    totalTokens,
  };
}

// ============================================================
// SECTION 06 - Shared Section Container
// ============================================================

interface FeatureSectionProps {
  title: string;
  description: string;
  children: ReactNode;
  action?: ReactNode;
}

function FeatureSection({
  title,
  description,
  children,
  action,
}: FeatureSectionProps) {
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
          mb-5 flex flex-wrap items-start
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
            {title}
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            {description}
          </p>
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

// ============================================================
// SECTION 07 - Empty State
// ============================================================

function FeatureEmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div
      className="
        flex min-h-44 flex-col
        items-center justify-center
        gap-3 rounded-xl border
        border-dashed border-slate-200
        bg-slate-50 p-6 text-center
      "
    >
      <Database
        size={25}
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
// SECTION 08 - Shared Metric Tile
// ============================================================

interface MetricTileProps {
  label: string;
  value: number | null;
  color?: string;
}

function MetricTile({
  label,
  value,
  color = "text-slate-900",
}: MetricTileProps) {
  return (
    <div
      className="
        min-w-0 rounded-xl border
        border-slate-100 bg-slate-50/70
        p-4
      "
    >
      <p
        className="
          text-[11px] font-medium
          leading-5 text-slate-500
        "
      >
        {label}
      </p>

      <p
        className={`
          mt-1 break-words text-xl
          font-bold ${color}
        `}
        title={formatNumber(value)}
      >
        {formatCompact(value)}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 09 - Development Environment Analytics
// ============================================================

function DevelopmentEnvironments({
  ides,
}: {
  ides: FeatureRecord[];
}) {
  return (
    <FeatureSection
      title="Development Environments"
      description="GitHub Copilot activity across reported IDEs and code editors."
      action={
        <span
          className="
            rounded-full bg-blue-50
            px-3 py-1.5 text-[11px]
            font-medium text-blue-700
          "
        >
          {ides.length}{" "}
          {ides.length === 1
            ? "environment"
            : "environments"}
        </span>
      }
    >
      {ides.length === 0 ? (
        <FeatureEmptyState
          message="Development environment data is unavailable."
        />
      ) : (
        <div className="space-y-5">
          {ides.map((ide) => (
            <div
              key={ide.id}
              className="
                rounded-xl border
                border-slate-200 p-5
              "
            >
              {/* IDE Header */}

              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-4
                "
              >
                <div
                  className="
                    flex items-center gap-3
                  "
                >
                  <div
                    className="
                      flex h-12 w-12
                      shrink-0 items-center
                      justify-center rounded-xl
                      bg-blue-50 text-blue-600
                    "
                  >
                    <Monitor size={24} />
                  </div>

                  <div>
                    <h3
                      className="
                        text-base font-semibold
                        text-slate-900
                      "
                    >
                      {ide.name}
                    </h3>

                    <p
                      className="
                        mt-1 text-xs
                        text-slate-500
                      "
                    >
                      {formatNumber(
                        ide.reportingDays,
                      )}{" "}
                      reporting days
                    </p>
                  </div>
                </div>

                <span
                  className="
                    inline-flex items-center
                    gap-2 rounded-full
                    bg-teal-50 px-3 py-1.5
                    text-xs font-medium
                    text-teal-700
                  "
                >
                  <Users size={14} />

                  {formatNumber(
                    ide.developers,
                  )}{" "}
                  developers with records
                </span>
              </div>

              {/* IDE Metrics */}

              <div
                className="
                  mt-5 grid grid-cols-2
                  gap-3 md:grid-cols-3
                  xl:grid-cols-6
                "
              >
                <MetricTile
                  label="Active developers"
                  value={ide.activeDevelopers}
                  color="text-teal-700"
                />

                <MetricTile
                  label="Interactions"
                  value={ide.interactions}
                  color="text-blue-700"
                />

                <MetricTile
                  label="Code generations"
                  value={ide.generated}
                  color="text-violet-700"
                />

                <MetricTile
                  label="Code acceptances"
                  value={ide.accepted}
                  color="text-teal-700"
                />

                <MetricTile
                  label="Lines added"
                  value={ide.linesAdded}
                  color="text-emerald-700"
                />

                <MetricTile
                  label="Lines deleted"
                  value={ide.linesDeleted}
                  color="text-amber-700"
                />
              </div>
            </div>
          ))}

          <p
            className="
              text-[11px] leading-5
              text-slate-500
            "
          >
            Developers may use multiple
            environments. IDE activity depends
            on available client telemetry.
          </p>
        </div>
      )}
    </FeatureSection>
  );
}

// ============================================================
// SECTION 10 - Feature Icon Configuration
// ============================================================

function featureIcon(
  name: string,
): ReactNode {
  const normalized = name.toLowerCase();

  if (normalized.includes("agent")) {
    return <Bot size={20} />;
  }

  if (normalized.includes("chat")) {
    return <MessageSquare size={20} />;
  }

  if (normalized.includes("code")) {
    return <Code2 size={20} />;
  }

  return <Zap size={20} />;
}

function featureStyle(
  name: string,
): string {
  const normalized = name.toLowerCase();

  if (normalized.includes("agent_edit")) {
    return "bg-violet-50 text-violet-700";
  }

  if (normalized.includes("inline")) {
    return "bg-blue-50 text-blue-700";
  }

  if (normalized.includes("agent")) {
    return "bg-teal-50 text-teal-700";
  }

  return "bg-amber-50 text-amber-700";
}

// ============================================================
// SECTION 11 - Feature Usage Cards
// ============================================================

function FeatureUsageCards({
  features,
}: {
  features: FeatureRecord[];
}) {
  const rankedFeatures = useMemo(
    () =>
      [...features].sort(
        (first, second) =>
          (second.generated ?? -1) -
          (first.generated ?? -1),
      ),
    [features],
  );

  return (
    <FeatureSection
      title="Copilot Feature Usage"
      description="Explore how developers use Copilot coding and conversational features."
      action={
        <span
          className="
            rounded-full bg-violet-50
            px-3 py-1.5 text-[11px]
            font-medium text-violet-700
          "
        >
          {features.length} features
        </span>
      }
    >
      {rankedFeatures.length === 0 ? (
        <FeatureEmptyState
          message="Copilot feature usage is unavailable."
        />
      ) : (
        <div
          className="
            grid grid-cols-1 gap-4
            md:grid-cols-2 xl:grid-cols-3
          "
        >
          {rankedFeatures.map((feature) => (
            <div
              key={feature.id}
              className="
                rounded-xl border
                border-slate-200 p-5
                transition-shadow
                hover:shadow-sm
              "
            >
              <div
                className="
                  flex items-center gap-3
                "
              >
                <div
                  className={`
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-xl
                    ${featureStyle(
                      feature.rawName,
                    )}
                  `}
                >
                  {featureIcon(
                    feature.rawName,
                  )}
                </div>

                <div className="min-w-0">
                  <h3
                    className="
                      break-words text-sm
                      font-semibold
                      text-slate-900
                    "
                  >
                    {feature.name}
                  </h3>

                  <p
                    className="
                      mt-1 text-[11px]
                      text-slate-500
                    "
                  >
                    {formatNumber(
                      feature.reportingDays,
                    )}{" "}
                    reporting days
                  </p>
                </div>
              </div>

              <div
                className="
                  mt-5 grid grid-cols-2
                  gap-3
                "
              >
                <div>
                  <p
                    className="
                      text-[11px] text-slate-500
                    "
                  >
                    Developers
                  </p>

                  <p
                    className="
                      mt-1 text-2xl
                      font-bold text-slate-900
                    "
                  >
                    {formatNumber(
                      feature.developers,
                    )}
                  </p>
                </div>

                <div>
                  <p
                    className="
                      text-[11px] text-slate-500
                    "
                  >
                    Interactions
                  </p>

                  <p
                    className="
                      mt-1 text-2xl
                      font-bold text-slate-900
                    "
                    title={formatNumber(
                      feature.interactions,
                    )}
                  >
                    {formatCompact(
                      feature.interactions,
                    )}
                  </p>
                </div>
              </div>

              <div
                className="
                  mt-5 space-y-3 border-t
                  border-slate-100 pt-4
                "
              >
                {[
                  {
                    label: "Code generations",
                    value: feature.generated,
                    color: "text-blue-700",
                  },
                  {
                    label: "Code acceptances",
                    value: feature.accepted,
                    color: "text-teal-700",
                  },
                  {
                    label: "Lines added",
                    value: feature.linesAdded,
                    color: "text-emerald-700",
                  },
                  {
                    label: "Lines deleted",
                    value: feature.linesDeleted,
                    color: "text-amber-700",
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="
                      flex items-center
                      justify-between gap-3
                    "
                  >
                    <span
                      className="
                        text-xs text-slate-500
                      "
                    >
                      {metric.label}
                    </span>

                    <span
                      className={`
                        text-xs font-semibold
                        ${metric.color}
                      `}
                    >
                      {formatNumber(
                        metric.value,
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </FeatureSection>
  );
}

// ============================================================
// SECTION 12 - Feature Comparison Chart
// ============================================================

function FeatureActivityComparison({
  features,
}: {
  features: FeatureRecord[];
}) {
  const [mode, setMode] =
    useState<FeatureChartMode>("coding");

  const chartData = useMemo(
    () =>
      features.map((item) => ({
        name: item.name,
        generated: item.generated,
        accepted: item.accepted,
        interactions: item.interactions,
        linesAdded: item.linesAdded,
        linesDeleted: item.linesDeleted,
      })),
    [features],
  );

  const hasData = chartData.some((item) => {
    if (mode === "coding") {
      return (
        item.generated !== null ||
        item.accepted !== null
      );
    }

    if (mode === "lines") {
      return (
        item.linesAdded !== null ||
        item.linesDeleted !== null
      );
    }

    return item.interactions !== null;
  });

  const chartOptions: {
    id: FeatureChartMode;
    label: string;
  }[] = [
    {
      id: "coding",
      label: "Coding Activity",
    },
    {
      id: "interactions",
      label: "Interactions",
    },
    {
      id: "lines",
      label: "Lines of Code",
    },
  ];

  return (
    <FeatureSection
      title="Feature Activity Comparison"
      description="Compare reported activity across GitHub Copilot features."
      action={
        <div
          className="
            inline-flex flex-wrap
            rounded-lg bg-slate-100 p-1
          "
        >
          {chartOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() =>
                setMode(option.id)
              }
              className={`
                rounded-md px-3 py-1.5
                text-xs font-medium
                transition-colors
                ${
                  mode === option.id
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }
              `}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
    >
      {!hasData ? (
        <FeatureEmptyState
          message="The selected feature metric is unavailable."
        />
      ) : (
        <div
          className="w-full"
          style={{
            height: Math.max(
              300,
              chartData.length * 75,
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
              barGap={6}
              margin={{
                top: 10,
                right: 20,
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
                width={155}
                interval={0}
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 11,
                  fill: "#475569",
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
                  border: "1px solid #e2e8f0",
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

              {mode === "coding" && (
                <Bar
                  dataKey="generated"
                  name="Code generations"
                  fill="#3b82f6"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              )}

              {mode === "coding" && (
                <Bar
                  dataKey="accepted"
                  name="Code acceptances"
                  fill="#0d9488"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              )}

              {mode === "interactions" && (
                <Bar
                  dataKey="interactions"
                  name="User interactions"
                  fill="#7c3aed"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              )}

              {mode === "lines" && (
                <Bar
                  dataKey="linesAdded"
                  name="Lines added"
                  fill="#10b981"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              )}

              {mode === "lines" && (
                <Bar
                  dataKey="linesDeleted"
                  name="Lines deleted"
                  fill="#f59e0b"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p
        className="
          mt-4 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        User interactions and coding activities
        are measured independently. Agent-driven
        edits can generate code without additional
        user-initiated interactions.
      </p>
    </FeatureSection>
  );
}

// ============================================================
// SECTION 13 - Advanced Capability Configuration
// ============================================================

interface CapabilityConfiguration {
  id: CapabilityType;
  label: string;
  icon: ReactNode;
  iconStyle: string;
  records: FeatureRecord[];
}

interface AdvancedCapabilitiesProps {
  plugins: FeatureRecord[];
  skills: FeatureRecord[];
  mcp: FeatureRecord[];
  slashCommands: FeatureRecord[];
}

// ============================================================
// SECTION 14 - Advanced Copilot Capabilities
// ============================================================

function AdvancedCapabilities({
  plugins,
  skills,
  mcp,
  slashCommands,
}: AdvancedCapabilitiesProps) {
  const [selected, setSelected] =
    useState<CapabilityType | null>(null);

  const capabilities: CapabilityConfiguration[] = [
    {
      id: "plugins",
      label: "Plugins",
      icon: <Puzzle size={20} />,
      iconStyle:
        "bg-violet-50 text-violet-700",
      records: plugins,
    },
    {
      id: "skills",
      label: "Skills",
      icon: <Zap size={20} />,
      iconStyle:
        "bg-amber-50 text-amber-700",
      records: skills,
    },
    {
      id: "mcp",
      label: "MCP",
      icon: <Layers3 size={20} />,
      iconStyle:
        "bg-blue-50 text-blue-700",
      records: mcp,
    },
    {
      id: "slashCommands",
      label: "Slash Commands",
      icon: <Terminal size={20} />,
      iconStyle:
        "bg-teal-50 text-teal-700",
      records: slashCommands,
    },
  ];

  const selectedCapability =
    selected ??
    capabilities.find(
      (item) => item.records.length > 0,
    )?.id ??
    "plugins";

  const current = capabilities.find(
    (item) => item.id === selectedCapability,
  );

  const records = [
    ...(current?.records ?? []),
  ].sort(
    (first, second) =>
      (second.interactions ?? -1) -
      (first.interactions ?? -1),
  );

  const maxInteractions = records.reduce(
    (maximum, item) =>
      Math.max(
        maximum,
        item.interactions ?? 0,
      ),
    0,
  );

  return (
    <FeatureSection
      title="Advanced Copilot Capabilities"
      description="Explore adoption of plugins, skills, MCP integrations and slash commands."
    >
      {/* Capability Selection Cards */}

      <div
        className="
          grid grid-cols-2 gap-4
          xl:grid-cols-4
        "
      >
        {capabilities.map((capability) => {
          const active =
            selectedCapability ===
            capability.id;

          const interactions = sumReported(
            capability.records.map(
              (item) => item.interactions,
            ),
          );

          return (
            <button
              key={capability.id}
              type="button"
              aria-pressed={active}
              onClick={() =>
                setSelected(capability.id)
              }
              className={`
                min-w-0 rounded-xl border
                p-4 text-left transition-all
                duration-200
                ${
                  active
                    ? "border-teal-500 bg-teal-50/50 ring-1 ring-teal-100"
                    : "border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm"
                }
              `}
            >
              <div
                className="
                  flex items-center
                  justify-between gap-2
                "
              >
                <span
                  className={`
                    flex h-10 w-10 shrink-0
                    items-center justify-center
                    rounded-xl
                    ${capability.iconStyle}
                  `}
                >
                  {capability.icon}
                </span>

                <span
                  className="
                    text-xs font-medium
                    text-slate-500
                  "
                >
                  {capability.records.length}{" "}
                  items
                </span>
              </div>

              <h3
                className="
                  mt-4 text-sm font-semibold
                  text-slate-800
                "
              >
                {capability.label}
              </h3>

              <div
                className="
                  mt-2 text-2xl font-bold
                  text-slate-900
                "
              >
                {formatCompact(interactions)}
              </div>

              <p
                className="
                  mt-1 text-[11px]
                  text-slate-500
                "
              >
                {capability.records.length > 0
                  ? "Reported interactions"
                  : "No reported records"}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Capability Details */}

      <div
        className="
          mt-5 rounded-xl border
          border-slate-200 p-5
        "
      >
        <div
          className="
            mb-5 flex flex-wrap items-center
            justify-between gap-3
          "
        >
          <h3
            className="
              text-sm font-semibold
              text-slate-900
            "
          >
            {CAPABILITY_LABELS[
              selectedCapability
            ]}{" "}
            Usage Details
          </h3>

          <span
            className="
              rounded-full bg-slate-100
              px-3 py-1 text-[11px]
              font-medium text-slate-600
            "
          >
            {records.length} reported
          </span>
        </div>

        {records.length === 0 ? (
          <FeatureEmptyState
            message={
              `No ${CAPABILITY_LABELS[
                selectedCapability
              ].toLowerCase()} usage records ` +
              "are available for this period."
            }
          />
        ) : (
          <div
            className="
              max-h-96 space-y-5
              overflow-y-auto pr-1
            "
          >
            {records.map((item) => {
              const width =
                item.interactions !== null &&
                maxInteractions > 0
                  ? (
                      item.interactions /
                      maxInteractions
                    ) * 100
                  : 0;

              return (
                <div key={item.id}>
                  <div
                    className="
                      flex flex-wrap items-center
                      justify-between gap-2
                    "
                  >
                    <span
                      className="
                        break-words text-xs
                        font-semibold
                        text-slate-800
                      "
                    >
                      {item.name}
                    </span>

                    <span
                      className="
                        text-xs font-semibold
                        text-teal-700
                      "
                    >
                      {formatNumber(
                        item.interactions,
                      )}{" "}
                      interactions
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
                        bg-gradient-to-r
                        from-teal-400
                        to-teal-600
                      "
                      style={{
                        width: `${width}%`,
                      }}
                    />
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
                    <span>
                      {formatNumber(
                        item.developers,
                      )}{" "}
                      developers
                    </span>

                    <span>
                      {formatNumber(
                        item.reportingDays,
                      )}{" "}
                      reporting days
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p
        className="
          mt-4 text-[11px] leading-5
          text-slate-500
        "
      >
        Capability counts represent distinct
        reported items. Developer counts can
        overlap across capabilities.
      </p>
    </FeatureSection>
  );
}

// ============================================================
// SECTION 15 - Copilot CLI Analytics
// ============================================================

function CopilotCliAnalytics({
  records,
}: {
  records: FeatureRecord[];
}) {
  const sessions = sumReported(
    records.map((item) => item.sessions),
  );

  const requests = sumReported(
    records.map((item) => item.requests),
  );

  const prompts = sumReported(
    records.map((item) => item.prompts),
  );

  const totalTokens = sumReported(
    records.map((item) => item.totalTokens),
  );

  const promptTokens = sumReported(
    records.map((item) => item.promptTokens),
  );

  const outputTokens = sumReported(
    records.map((item) => item.outputTokens),
  );

  const hasReportedMetrics = [
    sessions,
    requests,
    prompts,
    totalTokens,
    promptTokens,
    outputTokens,
  ].some((value) => value !== null);

  return (
    <FeatureSection
      title="Copilot CLI Activity"
      description="Command-line interaction and token consumption metrics."
      action={
        <span
          className={`
            inline-flex items-center gap-2
            rounded-full px-3 py-1.5
            text-[11px] font-medium
            ${
              hasReportedMetrics
                ? "bg-teal-50 text-teal-700"
                : "bg-slate-100 text-slate-500"
            }
          `}
        >
          <Terminal size={14} />

          {hasReportedMetrics
            ? "Metrics available"
            : "No reported metrics"}
        </span>
      }
    >
      {hasReportedMetrics ? (
        <>
          <div
            className="
              grid grid-cols-2 gap-3
              md:grid-cols-3 xl:grid-cols-6
            "
          >
            <MetricTile
              label="CLI sessions"
              value={sessions}
              color="text-blue-700"
            />

            <MetricTile
              label="CLI requests"
              value={requests}
              color="text-teal-700"
            />

            <MetricTile
              label="CLI prompts"
              value={prompts}
              color="text-violet-700"
            />

            <MetricTile
              label="Prompt tokens"
              value={promptTokens}
              color="text-blue-700"
            />

            <MetricTile
              label="Output tokens"
              value={outputTokens}
              color="text-emerald-700"
            />

            <MetricTile
              label="Total tokens"
              value={totalTokens}
              color="text-amber-700"
            />
          </div>

          <p
            className="
              mt-4 text-[11px] leading-5
              text-slate-500
            "
          >
            CLI tokens are presented separately
            and may already be included in
            client-level token consumption.
          </p>
        </>
      ) : (
        <div
          className="
            flex items-center gap-4
            rounded-xl border border-dashed
            border-slate-200 bg-slate-50
            p-5
          "
        >
          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl bg-slate-100
              text-slate-500
            "
          >
            <Terminal size={22} />
          </div>

          <div>
            <h3
              className="
                text-sm font-medium
                text-slate-700
              "
            >
              No CLI activity metrics available
            </h3>

            <p
              className="
                mt-1 text-xs leading-5
                text-slate-500
              "
            >
              CLI usage details will appear
              when GitHub provides reporting
              data for this capability.
            </p>
          </div>
        </div>
      )}
    </FeatureSection>
  );
}

// ============================================================
// SECTION 16 - Feature Usage Explorer
// ============================================================

function FeatureUsageExplorer({
  features,
}: {
  features: FeatureRecord[];
}) {
  const [search, setSearch] =
    useState("");

  const [sortBy, setSortBy] =
    useState<
      "generated" |
      "accepted" |
      "interactions" |
      "developers"
    >("generated");

  const filteredFeatures = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    return features
      .filter(
        (item) =>
          item.name
            .toLowerCase()
            .includes(query) ||
          item.rawName
            .toLowerCase()
            .includes(query),
      )
      .sort(
        (first, second) =>
          (second[sortBy] ?? -1) -
          (first[sortBy] ?? -1),
      );
  }, [features, search, sortBy]);

  return (
    <FeatureSection
      title="Feature Usage Explorer"
      description="Detailed feature-wise developer activity and coding metrics."
      action={
        <span
          className="
            rounded-full bg-blue-50
            px-3 py-1.5 text-[11px]
            font-medium text-blue-700
          "
        >
          {filteredFeatures.length} features
        </span>
      }
    >
      {/* Search and Sorting */}

      <div
        className="
          mb-5 flex flex-wrap
          items-center gap-3
        "
      >
        <div
          className="
            relative min-w-48 flex-1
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
            aria-label="Search Copilot features"
            placeholder="Search Copilot features..."
            value={search}
            maxLength={100}
            autoComplete="off"
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="
              h-10 w-full rounded-lg
              border border-slate-200
              bg-white pl-10 pr-10
              text-xs text-slate-700
              outline-none transition
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          />

          {search && (
            <button
              type="button"
              aria-label="Clear feature search"
              onClick={() => setSearch("")}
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

        <select
          aria-label="Sort features"
          value={sortBy}
          onChange={(event) =>
            setSortBy(
              event.target.value as typeof sortBy,
            )
          }
          className="
            h-10 rounded-lg border
            border-slate-200 bg-white
            px-3 text-xs text-slate-700
            outline-none focus:border-teal-500
          "
        >
          <option value="generated">
            Highest generations
          </option>

          <option value="accepted">
            Highest acceptances
          </option>

          <option value="interactions">
            Highest interactions
          </option>

          <option value="developers">
            Most developers
          </option>
        </select>
      </div>

      {/* Detailed Feature Table */}

      <div
        className="
          overflow-x-auto rounded-xl
          border border-slate-200
        "
      >
        <table
          className="
            w-full min-w-[1150px]
            border-collapse text-left
          "
        >
          <thead className="bg-slate-50">
            <tr>
              {[
                "Feature",
                "Developers",
                "Reporting days",
                "Interactions",
                "Generated",
                "Accepted",
                "Lines added",
                "Lines deleted",
                "Suggested additions",
                "Suggested deletions",
              ].map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="
                    whitespace-nowrap
                    border-b border-slate-200
                    px-4 py-3 text-xs
                    font-semibold text-slate-600
                  "
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody
            className="
              divide-y divide-slate-100
            "
          >
            {filteredFeatures.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="
                    px-4 py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  No matching features found.
                </td>
              </tr>
            ) : (
              filteredFeatures.map((item) => (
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
                          flex h-9 w-9 shrink-0
                          items-center
                          justify-center
                          rounded-xl
                          ${featureStyle(
                            item.rawName,
                          )}
                        `}
                      >
                        {featureIcon(
                          item.rawName,
                        )}
                      </div>

                      <span
                        className="
                          text-xs font-semibold
                          text-slate-800
                        "
                      >
                        {item.name}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-slate-700">
                    {formatNumber(item.developers)}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-600">
                    {formatNumber(item.reportingDays)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-violet-700">
                    {formatNumber(item.interactions)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-blue-700">
                    {formatNumber(item.generated)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-teal-700">
                    {formatNumber(item.accepted)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-emerald-700">
                    {formatNumber(item.linesAdded)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-amber-700">
                    {formatNumber(item.linesDeleted)}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-600">
                    {formatNumber(item.suggestedAdditions)}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-600">
                    {formatNumber(item.suggestedDeletions)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p
        className="
          mt-4 text-[11px] leading-5
          text-slate-500
        "
      >
        A dash indicates an unavailable metric.
        Reported zero values are displayed
        explicitly.
      </p>
    </FeatureSection>
  );
}

// ============================================================
// SECTION 17 - Feature Activity Summary
// ============================================================

function FeatureActivitySummary({
  features,
}: {
  features: FeatureRecord[];
}) {
  const summary = useMemo(() => {
    const withGenerations = features.filter(
      (item) =>
        item.generated !== null &&
        item.generated > 0,
    );

    const withInteractions = features.filter(
      (item) =>
        item.interactions !== null &&
        item.interactions > 0,
    );

    const generationLeader =
      [...withGenerations].sort(
        (first, second) =>
          (second.generated ?? 0) -
          (first.generated ?? 0),
      )[0];

    const interactionLeader =
      [...withInteractions].sort(
        (first, second) =>
          (second.interactions ?? 0) -
          (first.interactions ?? 0),
      )[0];

    return {
      generationLeader,
      interactionLeader,
    };
  }, [features]);

  if (
    !summary.generationLeader &&
    !summary.interactionLeader
  ) {
    return null;
  }

  return (
    <div
      className="
        grid grid-cols-1 gap-4
        lg:grid-cols-2
      "
    >
      {summary.generationLeader && (
        <div
          className="
            flex items-start gap-4
            rounded-xl border border-blue-100
            bg-blue-50/60 p-5
          "
        >
          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl bg-blue-100
              text-blue-700
            "
          >
            <Code2 size={20} />
          </div>

          <div>
            <p
              className="
                text-xs font-medium
                text-blue-700
              "
            >
              Highest Code Generation
            </p>

            <h3
              className="
                mt-1 text-base font-semibold
                text-slate-900
              "
            >
              {summary.generationLeader.name}
            </h3>

            <p
              className="
                mt-1 text-xs leading-5
                text-slate-600
              "
            >
              {formatNumber(
                summary.generationLeader.generated,
              )}{" "}
              reported code generation activities
              during the reporting period.
            </p>
          </div>
        </div>
      )}

      {summary.interactionLeader && (
        <div
          className="
            flex items-start gap-4
            rounded-xl border border-teal-100
            bg-teal-50/60 p-5
          "
        >
          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl bg-teal-100
              text-teal-700
            "
          >
            <Activity size={20} />
          </div>

          <div>
            <p
              className="
                text-xs font-medium
                text-teal-700
              "
            >
              Most User Interactions
            </p>

            <h3
              className="
                mt-1 text-base font-semibold
                text-slate-900
              "
            >
              {summary.interactionLeader.name}
            </h3>

            <p
              className="
                mt-1 text-xs leading-5
                text-slate-600
              "
            >
              {formatNumber(
                summary.interactionLeader.interactions,
              )}{" "}
              reported user-initiated interactions
              during the reporting period.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// SECTION 18 - Main Feature Analytics Component
// ============================================================

export default function GitHubFeatureAnalytics({
  dashboard,
}: GitHubFeatureAnalyticsProps) {
  const ides = useMemo(
    () =>
      dashboard.ides.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "ide",
          ),
      ),
    [dashboard.ides],
  );

  const features = useMemo(
    () =>
      dashboard.features.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "feature",
          ),
      ),
    [dashboard.features],
  );

  const plugins = useMemo(
    () =>
      dashboard.plugins.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "plugin",
          ),
      ),
    [dashboard.plugins],
  );

  const skills = useMemo(
    () =>
      dashboard.skills.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "skill",
          ),
      ),
    [dashboard.skills],
  );

  const mcp = useMemo(
    () =>
      dashboard.mcp.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "mcp",
          ),
      ),
    [dashboard.mcp],
  );

  const slashCommands = useMemo(
    () =>
      dashboard.slashCommands.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "slash_cmd",
          ),
      ),
    [dashboard.slashCommands],
  );

  const cli = useMemo(
    () =>
      dashboard.cli.map(
        (item, index) =>
          normalizeFeature(
            item,
            index,
            "cli",
          ),
      ),
    [dashboard.cli],
  );

  // ----------------------------------------------------------
  // Administrator and Data Availability Protection
  // ----------------------------------------------------------

  if (
    !dashboard.enabled ||
    !dashboard.dataAvailable
  ) {
    return null;
  }

  // ----------------------------------------------------------
  // Feature Analytics Layout
  // ----------------------------------------------------------

  return (
    <div className="min-w-0 space-y-5">
      <section aria-label="Feature summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GitHubKpiCard
          label="Features"
          value={formatCompact(new Set(features.map(row => row.rawName)).size)}
          description="Distinct reported names"
          icon={KpiIcon0}
          tone="blue"
        />
        <GitHubKpiCard
          label="IDEs"
          value={formatCompact(new Set(ides.map(row => row.rawName)).size)}
          description="Reported environments"
          icon={KpiIcon1}
          tone="teal"
        />
        <GitHubKpiCard
          label="Interactions"
          value={formatCompact(sumKpiValues(features.map(row => row.interactions)))}
          description="Reported feature totals"
          icon={KpiIcon2}
          tone="purple"
        />
        <GitHubKpiCard
          label="Acceptances"
          value={formatCompact(sumKpiValues(features.map(row => row.accepted)))}
          description="Reported feature totals"
          icon={KpiIcon3}
          tone="amber"
        />
      </section>

      {/* Development Environment Analytics */}

      <DevelopmentEnvironments
        ides={ides}
      />

      {/* Copilot Feature Usage */}

      <FeatureUsageCards
        features={features}
      />

      {/* Feature Comparison */}

      <FeatureActivityComparison
        features={features}
      />

      {/* Advanced Copilot Capabilities */}

      <AdvancedCapabilities
        plugins={plugins}
        skills={skills}
        mcp={mcp}
        slashCommands={slashCommands}
      />

      {/* Copilot CLI */}

      <CopilotCliAnalytics
        records={cli}
      />

      {/* Feature Explorer */}

      <FeatureUsageExplorer
        features={features}
      />

      {/* Dynamic Feature Insights */}

      <FeatureActivitySummary
        features={features}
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
