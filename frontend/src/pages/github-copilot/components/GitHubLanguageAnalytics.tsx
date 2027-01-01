import { GitHubKpiCard } from "./GitHubKpiCard";
import { Code2 as KpiIcon0, Zap as KpiIcon1, CheckCircle2 as KpiIcon2, Plus as KpiIcon3 } from "lucide-react";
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
  Code2,
  Database,
  Search,
  X,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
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

interface GitHubLanguageAnalyticsProps {
  dashboard: SurfaceDashboard;
}

interface LanguageRecord {
  id: string;
  language: string;
  model: string | null;
  developers: number | null;
  reportingDays: number | null;
  generated: number | null;
  accepted: number | null;
  linesAdded: number | null;
  linesDeleted: number | null;
  suggestedAdditions: number | null;
  suggestedDeletions: number | null;
}

type LanguageMetric =
  | "generated"
  | "accepted"
  | "linesAdded";

type SortField =
  | "language"
  | "developers"
  | "reportingDays"
  | "generated"
  | "accepted"
  | "linesAdded"
  | "linesDeleted";

type SortDirection = "asc" | "desc";

// ============================================================
// SECTION 02 - Language Configuration
// ============================================================

const LANGUAGE_NAMES: Record<string, string> = {
  python: "Python",
  javascript: "JavaScript",
  typescript: "TypeScript",
  java: "Java",
  html: "HTML",
  css: "CSS",
  scss: "SCSS",
  sql: "SQL",
  powershell: "PowerShell",
  shell: "Shell",
  jsx: "JSX",
  tsx: "TSX",
  json: "JSON",
  jsonc: "JSONC",
  yaml: "YAML",
  markdown: "Markdown",
  text: "Text",
  csharp: "C#",
  cpp: "C++",
  rust: "Rust",
  go: "Go",
  ruby: "Ruby",
  php: "PHP",
  kotlin: "Kotlin",
  swift: "Swift",
  unknown: "Unknown",
  others: "Others",
};

const LANGUAGE_COLORS: Record<string, string> = {
  python: "#2563eb",
  javascript: "#d97706",
  typescript: "#0284c7",
  java: "#dc2626",
  html: "#ea580c",
  css: "#7c3aed",
  scss: "#db2777",
  sql: "#0d9488",
  powershell: "#1d4ed8",
  shell: "#16a34a",
  jsx: "#0891b2",
  tsx: "#4f46e5",
  json: "#ca8a04",
  jsonc: "#a16207",
  yaml: "#e11d48",
  markdown: "#475569",
  text: "#64748b",
  unknown: "#94a3b8",
  others: "#64748b",
};

const METRIC_LABELS: Record<
  LanguageMetric,
  string
> = {
  generated: "Code generations",
  accepted: "Code acceptances",
  linesAdded: "Lines added",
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

function formatLanguage(
  value: string,
): string {
  return (
    LANGUAGE_NAMES[value.toLowerCase()] ??
    value
  );
}

function languageColor(
  value: string,
): string {
  return (
    LANGUAGE_COLORS[value.toLowerCase()] ??
    "#0d9488"
  );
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

// ============================================================
// SECTION 05 - Language Data Normalization
// ============================================================

function normalizeLanguage(
  value: unknown,
  index: number,
): LanguageRecord {
  const row = asRecord(value);

  const dimensions = asRecord(
    row.dimensions,
  );

  const metrics = asRecord(
    row.metrics,
  );

  const language =
    readText(
      row.language,
      row.language_name,
      dimensions.language,
      row.name,
      row.label,
    ) ?? "unknown";

  const model = readText(
    row.model,
    row.model_name,
    dimensions.model,
  );

  return {
    id: `${language}-${model ?? "all"}-${index}`,

    language,

    model,

    developers: readNumber(
      row.developers_with_records,
      row.unique_developers,
      row.developer_count,
      row.developers,
    ),

    reportingDays: readNumber(
      row.reporting_days,
      row.observed_days,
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
      metrics.lines_added,
    ),

    linesDeleted: readNumber(
      row.lines_deleted,
      row.loc_deleted_sum,
      metrics.loc_deleted_sum,
      metrics.lines_deleted,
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
  };
}

// ============================================================
// SECTION 06 - Empty State
// ============================================================

function LanguageEmptyState({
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
// SECTION 07 - Language Distribution
// ============================================================

interface LanguageDistributionProps {
  languages: LanguageRecord[];
  selectedLanguage: string | null;
  onSelect: (language: string) => void;
}

function LanguageDistribution({
  languages,
  selectedLanguage,
  onSelect,
}: LanguageDistributionProps) {
  const [metric, setMetric] =
    useState<LanguageMetric>("generated");

  const [expanded, setExpanded] =
    useState(false);

  const distribution = useMemo(() => {
    const rows = languages
      .filter(
        (item) => item[metric] !== null,
      )
      .sort(
        (first, second) =>
          (second[metric] ?? 0) -
          (first[metric] ?? 0),
      );

    const total = rows.reduce(
      (sum, item) =>
        sum + (item[metric] ?? 0),
      0,
    );

    return {
      rows,
      total,
    };
  }, [languages, metric]);

  const visibleLanguages = expanded
    ? distribution.rows
    : distribution.rows.slice(0, 8);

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
          justify-between gap-4
        "
      >
        <div>
          <div
            className="
              flex flex-wrap items-center gap-3
            "
          >
            <h2
              className="
                text-[15px] font-semibold
                text-slate-900
              "
            >
              Programming Language Distribution
            </h2>

            <span
              className="
                rounded-full bg-blue-50
                px-3 py-1 text-[11px]
                font-medium text-blue-700
              "
            >
              {languages.length} categories
            </span>
          </div>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Select a language to explore its
            associated AI models.
          </p>
        </div>

        <select
          aria-label="Language distribution metric"
          value={metric}
          onChange={(event) => {
            setMetric(
              event.target.value as LanguageMetric,
            );

            setExpanded(false);
          }}
          className="
            rounded-lg border border-slate-200
            bg-white px-3 py-2 text-xs
            text-slate-700 outline-none
            focus:border-teal-500
          "
        >
          <option value="generated">
            Code generations
          </option>

          <option value="accepted">
            Code acceptances
          </option>

          <option value="linesAdded">
            Lines added
          </option>
        </select>
      </div>

      {distribution.rows.length === 0 ? (
        <div className="mt-5">
          <LanguageEmptyState
            message="Language distribution is unavailable."
          />
        </div>
      ) : (
        <>
          {/* Proportional Distribution Strip */}

          <div
            className="
              mt-6 overflow-hidden
              rounded-xl bg-slate-100
            "
          >
            <div className="flex h-12 w-full">
              {distribution.total > 0 &&
                distribution.rows.map(
                  (item) => {
                    const value =
                      item[metric] ?? 0;

                    const percentage =
                      (value /
                        distribution.total) *
                      100;

                    if (percentage <= 0) {
                      return null;
                    }

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onSelect(
                            item.language,
                          )
                        }
                        aria-label={
                          `${formatLanguage(item.language)} ` +
                          `${formatPercentage(percentage)}`
                        }
                        aria-pressed={
                          selectedLanguage ===
                          item.language
                        }
                        title={
                          `${formatLanguage(item.language)} ` +
                          `· ${formatNumber(value)} ` +
                          `· ${formatPercentage(percentage)}`
                        }
                        className="
                          flex h-full shrink-0
                          items-center justify-center
                          overflow-hidden
                          border-r border-white/40
                          text-[11px] font-semibold
                          text-white
                          transition-opacity
                          hover:opacity-80
                        "
                        style={{
                          width: `${percentage}%`,

                          backgroundColor:
                            languageColor(
                              item.language,
                            ),
                        }}
                      >
                        {percentage >= 12
                          ? `${percentage.toFixed(1)}%`
                          : ""}
                      </button>
                    );
                  },
                )}
            </div>
          </div>

          {/* Language Cards */}

          <div
            className="
              mt-5 grid grid-cols-2
              gap-3 md:grid-cols-3
              xl:grid-cols-4
            "
          >
            {visibleLanguages.map((item) => {
              const value = item[metric];

              const percentage =
                value !== null &&
                distribution.total > 0
                  ? (
                      value /
                      distribution.total
                    ) * 100
                  : null;

              const selected =
                selectedLanguage ===
                item.language;

              const color = languageColor(
                item.language,
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onSelect(item.language)
                  }
                  className={`
                    min-w-0 rounded-xl border
                    p-4 text-left
                    transition-all duration-200
                    hover:shadow-sm
                    ${
                      selected
                        ? "border-teal-500 bg-teal-50/60 ring-1 ring-teal-100"
                        : "border-slate-200 bg-white hover:border-teal-300"
                    }
                  `}
                >
                  <div
                    className="
                      flex items-center
                      justify-between gap-2
                    "
                  >
                    <div
                      className="
                        flex min-w-0
                        items-center gap-2
                      "
                    >
                      <span
                        className="
                          h-2.5 w-2.5
                          shrink-0 rounded-full
                        "
                        style={{
                          backgroundColor:
                            color,
                        }}
                      />

                      <span
                        className="
                          truncate text-xs
                          font-semibold
                          text-slate-800
                        "
                      >
                        {formatLanguage(
                          item.language,
                        )}
                      </span>
                    </div>

                    <Code2
                      size={15}
                      style={{ color }}
                    />
                  </div>

                  <div
                    className="
                      mt-3 flex flex-wrap
                      items-end justify-between
                      gap-2
                    "
                  >
                    <span
                      className="
                        text-xl font-bold
                        text-slate-900
                      "
                      title={formatNumber(
                        value,
                      )}
                    >
                      {formatCompact(value)}
                    </span>

                    <span
                      className="
                        text-xs font-medium
                        text-slate-500
                      "
                    >
                      {formatPercentage(
                        percentage,
                      )}
                    </span>
                  </div>

                  <p
                    className="
                      mt-2 text-[11px]
                      text-slate-500
                    "
                  >
                    {formatNumber(
                      item.developers,
                    )}{" "}
                    developers
                  </p>
                </button>
              );
            })}
          </div>

          {distribution.rows.length > 8 && (
            <button
              type="button"
              onClick={() =>
                setExpanded(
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
              {expanded
                ? "Show fewer languages"
                : `View all ${distribution.rows.length} categories`}
            </button>
          )}

          <p
            className="
              mt-4 border-t border-slate-100
              pt-3 text-[11px] leading-5
              text-slate-500
            "
          >
            Distribution is calculated from
            reported {METRIC_LABELS[
              metric
            ].toLowerCase()}. Developers may
            appear across multiple languages.
          </p>
        </>
      )}
    </section>
  );
}

// ============================================================
// SECTION 08 - Generation and Acceptance Chart
// ============================================================

function LanguageGenerationChart({
  languages,
}: {
  languages: LanguageRecord[];
}) {
  const [limit, setLimit] =
    useState(8);

  const chartData = useMemo(
    () =>
      [...languages]
        .filter(
          (item) =>
            item.generated !== null ||
            item.accepted !== null,
        )
        .sort(
          (first, second) =>
            (second.generated ?? -1) -
            (first.generated ?? -1),
        )
        .slice(0, limit)
        .map((item) => ({
          language: formatLanguage(
            item.language,
          ),

          generated: item.generated,

          accepted: item.accepted,
        })),
    [languages, limit],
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
            Generation vs Acceptance
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Coding activity by programming
            language.
          </p>
        </div>

        <select
          aria-label="Generation chart languages"
          value={limit}
          onChange={(event) =>
            setLimit(
              Number(event.target.value),
            )
          }
          className="
            rounded-lg border border-slate-200
            bg-white px-3 py-2 text-xs
            text-slate-700
          "
        >
          <option value={5}>Top 5</option>
          <option value={8}>Top 8</option>
          <option value={10}>Top 10</option>
          <option value={100000}>All</option>
        </select>
      </div>

      <div className="mt-5">
        {chartData.length === 0 ? (
          <LanguageEmptyState
            message="Code generation data is unavailable."
          />
        ) : (
          <div
            className="w-full"
            style={{
              height: Math.max(
                320,
                chartData.length * 46,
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
                barGap={3}
                margin={{
                  top: 5,
                  right: 15,
                  bottom: 5,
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
                  dataKey="language"
                  width={90}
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

                <Bar
                  dataKey="generated"
                  name="Generated"
                  fill="#3b82f6"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={13}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="accepted"
                  name="Accepted"
                  fill="#0d9488"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={13}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================
// SECTION 09 - Lines of Code Activity
// ============================================================

function LanguageLinesChart({
  languages,
}: {
  languages: LanguageRecord[];
}) {
  const [limit, setLimit] =
    useState(8);

  const chartData = useMemo(
    () =>
      [...languages]
        .filter(
          (item) =>
            item.linesAdded !== null ||
            item.linesDeleted !== null,
        )
        .sort(
          (first, second) =>
            (
              (second.linesAdded ?? 0) +
              (second.linesDeleted ?? 0)
            ) -
            (
              (first.linesAdded ?? 0) +
              (first.linesDeleted ?? 0)
            ),
        )
        .slice(0, limit)
        .map((item) => ({
          language: formatLanguage(
            item.language,
          ),

          added: item.linesAdded,

          deleted:
            item.linesDeleted === null
              ? null
              : -item.linesDeleted,
        })),
    [languages, limit],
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
            Lines of Code Activity
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Reported additions and deletions
            by language.
          </p>
        </div>

        <select
          aria-label="Lines chart languages"
          value={limit}
          onChange={(event) =>
            setLimit(
              Number(event.target.value),
            )
          }
          className="
            rounded-lg border border-slate-200
            bg-white px-3 py-2 text-xs
            text-slate-700
          "
        >
          <option value={5}>Top 5</option>
          <option value={8}>Top 8</option>
          <option value={10}>Top 10</option>
          <option value={100000}>All</option>
        </select>
      </div>

      <div className="mt-5">
        {chartData.length === 0 ? (
          <LanguageEmptyState
            message="Lines of code information is unavailable."
          />
        ) : (
          <div
            className="w-full"
            style={{
              height: Math.max(
                320,
                chartData.length * 46,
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
                stackOffset="sign"
                margin={{
                  top: 5,
                  right: 15,
                  bottom: 5,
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
                  dataKey="language"
                  width={90}
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                />

                <ReferenceLine
                  x={0}
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                />

                <Tooltip
                  cursor={{
                    fill: "#f8fafc",
                  }}
                  formatter={(value) =>
                    typeof value === "number"
                      ? formatNumber(
                          Math.abs(value),
                        )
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

                <Bar
                  dataKey="deleted"
                  name="Lines deleted"
                  stackId="lines"
                  fill="#f59e0b"
                  radius={[4, 0, 0, 4]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="added"
                  name="Lines added"
                  stackId="lines"
                  fill="#10b981"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================
// SECTION 10 - Language and Model Analysis
// ============================================================

interface LanguageModelProps {
  languages: LanguageRecord[];
  records: LanguageRecord[];
  selectedLanguage: string | null;
  onSelect: (language: string) => void;
}

function LanguageModelAnalysis({
  languages,
  records,
  selectedLanguage,
  onSelect,
}: LanguageModelProps) {
  const [metric, setMetric] =
    useState<LanguageMetric>("generated");

  const languageOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...languages.map(
            (item) => item.language,
          ),
          ...records.map(
            (item) => item.language,
          ),
        ]),
      ).sort(),
    [languages, records],
  );

  const modelData = useMemo(() => {
    const grouped = new Map<
      string,
      number
    >();

    for (const item of records) {
      if (
        item.language !== selectedLanguage ||
        !item.model
      ) {
        continue;
      }

      const value = item[metric];

      if (value === null) {
        continue;
      }

      grouped.set(
        item.model,
        (grouped.get(item.model) ?? 0) +
          value,
      );
    }

    return Array.from(grouped.entries())
      .map(([model, value]) => ({
        model,
        value,
      }))
      .sort(
        (first, second) =>
          second.value - first.value,
      );
  }, [records, selectedLanguage, metric]);

  const total = modelData.reduce(
    (sum, item) => sum + item.value,
    0,
  );

  const selectedRecord = languages.find(
    (item) =>
      item.language === selectedLanguage,
  );

  return (
    <section
      id="github-language-model-analysis"
      className="
        min-w-0 scroll-mt-20
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm
      "
    >
      <div
        className="
          flex flex-wrap items-start
          justify-between gap-4
        "
      >
        <div>
          <h2
            className="
              text-[15px] font-semibold
              text-slate-900
            "
          >
            Language &amp; AI Model Analysis
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Explore the AI models contributing
            to the selected language.
          </p>
        </div>

        <div
          className="
            flex flex-wrap items-center gap-2
          "
        >
          <select
            aria-label="Select programming language"
            value={selectedLanguage ?? ""}
            onChange={(event) =>
              onSelect(event.target.value)
            }
            className="
              rounded-lg border border-slate-200
              bg-white px-3 py-2 text-xs
              font-medium text-slate-700
              outline-none focus:border-teal-500
            "
          >
            {languageOptions.map((language) => (
              <option
                key={language}
                value={language}
              >
                {formatLanguage(language)}
              </option>
            ))}
          </select>

          <select
            aria-label="Select model comparison metric"
            value={metric}
            onChange={(event) =>
              setMetric(
                event.target.value as LanguageMetric,
              )
            }
            className="
              rounded-lg border border-slate-200
              bg-white px-3 py-2 text-xs
              text-slate-700 outline-none
              focus:border-teal-500
            "
          >
            <option value="generated">
              Code generations
            </option>

            <option value="accepted">
              Code acceptances
            </option>

            <option value="linesAdded">
              Lines added
            </option>
          </select>
        </div>
      </div>

      <div
        className="
          mt-5 grid grid-cols-1 gap-5
          lg:grid-cols-[0.8fr_1.2fr]
        "
      >
        {/* Selected Language Summary */}

        <div
          className="
            rounded-xl border border-slate-200
            bg-slate-50/70 p-5
          "
        >
          <div
            className="
              flex items-center gap-3
            "
          >
            <div
              className="
                flex h-11 w-11 items-center
                justify-center rounded-xl
              "
              style={{
                backgroundColor:
                  `${languageColor(
                    selectedLanguage ?? "",
                  )}15`,

                color: languageColor(
                  selectedLanguage ?? "",
                ),
              }}
            >
              <Code2 size={22} />
            </div>

            <div>
              <p
                className="
                  text-[10px] font-semibold
                  uppercase tracking-wider
                  text-slate-500
                "
              >
                Selected language
              </p>

              <h3
                className="
                  mt-1 text-lg font-bold
                  text-slate-900
                "
              >
                {selectedLanguage
                  ? formatLanguage(
                      selectedLanguage,
                    )
                  : "—"}
              </h3>
            </div>
          </div>

          <div
            className="
              mt-5 grid grid-cols-2 gap-3
            "
          >
            {[
              {
                label: "Developers",
                value:
                  selectedRecord?.developers,
              },
              {
                label: "Models with data",
                value:
                  modelData.length > 0
                    ? modelData.length
                    : null,
              },
              {
                label: "Generated",
                value:
                  selectedRecord?.generated,
              },
              {
                label: "Accepted",
                value:
                  selectedRecord?.accepted,
              },
              {
                label: "Lines added",
                value:
                  selectedRecord?.linesAdded,
              },
              {
                label: "Lines deleted",
                value:
                  selectedRecord?.linesDeleted,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="
                  rounded-xl border
                  border-slate-100
                  bg-white p-3
                "
              >
                <p
                  className="
                    text-[11px] text-slate-500
                  "
                >
                  {item.label}
                </p>

                <p
                  className="
                    mt-1 text-lg font-bold
                    text-slate-900
                  "
                >
                  {formatNumber(item.value)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Language-Specific Model Ranking */}

        <div
          className="
            rounded-xl border
            border-slate-200 p-5
          "
        >
          <h3
            className="
              text-sm font-semibold
              text-slate-800
            "
          >
            Model Contribution
          </h3>

          <p
            className="
              mt-1 text-xs text-slate-500
            "
          >
            {METRIC_LABELS[metric]} by AI model
          </p>

          {modelData.length === 0 ? (
            <div className="mt-4">
              <LanguageEmptyState
                message="No model breakdown is available for this language."
              />
            </div>
          ) : (
            <div
              className="
                mt-5 max-h-80 space-y-5
                overflow-y-auto pr-1
              "
            >
              {modelData.map((item) => {
                const percentage =
                  total > 0
                    ? (item.value / total) * 100
                    : null;

                return (
                  <div
                    key={item.model}
                    className="
                      flex items-center gap-3
                    "
                  >
                    <div
                      className="
                        flex h-9 w-9 shrink-0
                        items-center justify-center
                        rounded-xl bg-violet-50
                        text-violet-600
                      "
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
                            text-slate-700
                          "
                          title={item.model}
                        >
                          {item.model}
                        </span>

                        <span
                          className="
                            shrink-0 text-xs
                            font-semibold
                            text-slate-900
                          "
                        >
                          {formatNumber(
                            item.value,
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
                            bg-gradient-to-r
                            from-violet-400
                            to-violet-600
                          "
                          style={{
                            width:
                              `${percentage ?? 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <p
        className="
          mt-4 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Language totals and model contributions
        come from separate GitHub reporting
        breakdowns. Coverage can differ.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 11 - Language Explorer Configuration
// ============================================================

interface LanguageColumn {
  key: SortField;
  label: string;
}

const LANGUAGE_COLUMNS: LanguageColumn[] = [
  {
    key: "language",
    label: "Language",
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
    key: "generated",
    label: "Generated",
  },
  {
    key: "accepted",
    label: "Accepted",
  },
  {
    key: "linesAdded",
    label: "Lines added",
  },
  {
    key: "linesDeleted",
    label: "Lines deleted",
  },
];

// ============================================================
// SECTION 12 - Language Usage Explorer
// ============================================================

function LanguageExplorer({
  languages,
  selectedLanguage,
  onSelect,
}: LanguageDistributionProps) {
  const [search, setSearch] =
    useState("");

  const [sortField, setSortField] =
    useState<SortField>("generated");

  const [direction, setDirection] =
    useState<SortDirection>("desc");

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(10);

  const filteredLanguages = useMemo(() => {
    const query = search
      .trim()
      .toLowerCase();

    return languages
      .filter((item) =>
        formatLanguage(item.language)
          .toLowerCase()
          .includes(query) ||
        item.language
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
          return first.language.localeCompare(
            second.language,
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
          return first.language.localeCompare(
            second.language,
          );
        }

        return direction === "asc"
          ? comparison
          : -comparison;
      });
  }, [
    languages,
    search,
    sortField,
    direction,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredLanguages.length / pageSize,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const start =
    (currentPage - 1) * pageSize;

  const visibleLanguages =
    filteredLanguages.slice(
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
      field === "language"
        ? "asc"
        : "desc",
    );
  }

  function handleLanguageClick(
    language: string,
  ) {
    onSelect(language);

    document
      .getElementById(
        "github-language-model-analysis",
      )
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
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
              flex items-center gap-3
            "
          >
            <h2
              className="
                text-[15px] font-semibold
                text-slate-900
              "
            >
              Language Usage Explorer
            </h2>

            <span
              className="
                rounded-full bg-blue-50
                px-3 py-1 text-[11px]
                font-medium text-blue-700
              "
            >
              {filteredLanguages.length} categories
            </span>
          </div>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Search languages and select a name
            to explore its AI model breakdown.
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
              -translate-y-1/2 text-slate-400
            "
          />

          <input
            type="text"
            aria-label="Search programming languages"
            placeholder="Search languages..."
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
              focus:border-teal-500
              focus:ring-2 focus:ring-teal-100
            "
          />

          {search && (
            <button
              type="button"
              aria-label="Clear language search"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="
                absolute right-3 top-1/2
                -translate-y-1/2 text-slate-400
                hover:text-slate-700
              "
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Language Table */}

      <div
        className="
          mt-5 overflow-x-auto rounded-xl
          border border-slate-200
        "
      >
        <table
          className="
            w-full min-w-[900px]
            border-collapse text-left
          "
        >
          <thead className="bg-slate-50">
            <tr>
              {LANGUAGE_COLUMNS.map(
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
            {visibleLanguages.length === 0 ? (
              <tr>
                <td
                  colSpan={LANGUAGE_COLUMNS.length}
                  className="
                    px-4 py-12 text-center
                    text-sm text-slate-500
                  "
                >
                  No matching languages found.
                </td>
              </tr>
            ) : (
              visibleLanguages.map((item) => (
                <tr
                  key={item.id}
                  className={`
                    transition-colors
                    ${
                      selectedLanguage === item.language
                        ? "bg-teal-50/60"
                        : "hover:bg-slate-50"
                    }
                  `}
                >
                  <td
                    className="
                      whitespace-nowrap
                      px-4 py-4
                    "
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleLanguageClick(
                          item.language,
                        )
                      }
                      className="
                        flex items-center gap-3
                        text-xs font-semibold
                        text-slate-800
                        hover:text-teal-700
                      "
                    >
                      <div
                        className="
                          flex h-9 w-9
                          items-center
                          justify-center
                          rounded-xl
                        "
                        style={{
                          backgroundColor:
                            `${languageColor(
                              item.language,
                            )}15`,

                          color: languageColor(
                            item.language,
                          ),
                        }}
                      >
                        <Code2 size={17} />
                      </div>

                      {formatLanguage(
                        item.language,
                      )}

                      <ChevronRight
                        size={13}
                        className="text-slate-400"
                      />
                    </button>
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-slate-700">
                    {formatNumber(item.developers)}
                  </td>

                  <td className="px-4 py-4 text-xs text-slate-600">
                    {formatNumber(item.reportingDays)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-blue-700">
                    {formatNumber(item.generated)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-teal-700">
                    {formatNumber(item.accepted)}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-emerald-700">
                    {item.linesAdded !== null
                      ? `+${formatNumber(item.linesAdded)}`
                      : "—"}
                  </td>

                  <td className="px-4 py-4 text-xs font-medium text-amber-700">
                    {item.linesDeleted !== null
                      ? `−${formatNumber(item.linesDeleted)}`
                      : "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}

      <div
        className="
          mt-4 flex flex-wrap items-center
          justify-between gap-4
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
            {filteredLanguages.length > 0
              ? start + 1
              : 0}
            –
            {start + visibleLanguages.length}
            {" "}of{" "}
            {filteredLanguages.length} categories
          </span>

          <select
            aria-label="Languages per page"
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

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Previous language page"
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
            aria-label="Next language page"
            disabled={currentPage >= totalPages}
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
// SECTION 13 - Main Language Analytics Component
// ============================================================

export default function GitHubLanguageAnalytics({
  dashboard,
}: GitHubLanguageAnalyticsProps) {
  const [selected, setSelected] =
    useState<string | null>(null);

  const languages = useMemo(
    () =>
      dashboard.languages.map(
        (item, index) =>
          normalizeLanguage(item, index),
      ),
    [dashboard.languages],
  );

  const languageModels = useMemo(
    () =>
      dashboard.languageModels.map(
        (item, index) =>
          normalizeLanguage(item, index),
      ),
    [dashboard.languageModels],
  );

  const defaultLanguage = useMemo(() => {
    const ranked = [...languages].sort(
      (first, second) =>
        (second.generated ?? -1) -
        (first.generated ?? -1),
    );

    return (
      ranked[0]?.language ??
      languageModels[0]?.language ??
      null
    );
  }, [languages, languageModels]);

  const selectedLanguage =
    selected &&
    (
      languages.some(
        (item) => item.language === selected,
      ) ||
      languageModels.some(
        (item) => item.language === selected,
      )
    )
      ? selected
      : defaultLanguage;

  if (
    !dashboard.enabled ||
    !dashboard.dataAvailable
  ) {
    return null;
  }

  if (
    languages.length === 0 &&
    languageModels.length === 0
  ) {
    return (
      <LanguageEmptyState
        message="Programming language analytics are unavailable for this reporting period."
      />
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <section aria-label="Language summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GitHubKpiCard
          label="Languages"
          value={formatCompact(new Set(languages.map(row => row.language)).size)}
          description="Distinct reported names"
          icon={KpiIcon0}
          tone="blue"
        />
        <GitHubKpiCard
          label="Generations"
          value={formatCompact(sumKpiValues(languages.map(row => row.generated)))}
          description="Reported language totals"
          icon={KpiIcon1}
          tone="teal"
        />
        <GitHubKpiCard
          label="Acceptances"
          value={formatCompact(sumKpiValues(languages.map(row => row.accepted)))}
          description="Reported language totals"
          icon={KpiIcon2}
          tone="purple"
        />
        <GitHubKpiCard
          label="Lines Added"
          value={formatCompact(sumKpiValues(languages.map(row => row.linesAdded)))}
          description="Reported language totals"
          icon={KpiIcon3}
          tone="amber"
        />
      </section>

      {/* Language Distribution */}

      <LanguageDistribution
        languages={languages}
        selectedLanguage={selectedLanguage}
        onSelect={setSelected}
      />

      {/* Coding Activity Comparison */}

      <div
        className="
          grid min-w-0 grid-cols-1
          gap-5 xl:grid-cols-2
        "
      >
        <LanguageGenerationChart
          languages={languages}
        />

        <LanguageLinesChart
          languages={languages}
        />
      </div>

      {/* Interactive Language and Model Analysis */}

      <LanguageModelAnalysis
        languages={languages}
        records={languageModels}
        selectedLanguage={selectedLanguage}
        onSelect={setSelected}
      />

      {/* Detailed Language Explorer */}

      <LanguageExplorer
        languages={languages}
        selectedLanguage={selectedLanguage}
        onSelect={setSelected}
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
