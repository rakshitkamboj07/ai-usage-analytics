import {
  useMemo,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Database,
  Layers3,
  MessagesSquare,
  Users,
  Zap,
} from "lucide-react";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

interface GitHubTokenAnalyticsProps {
  dashboard: SurfaceDashboard;
}

type ChartMode = "area" | "bar";

interface TokenKpiProps {
  title: string;
  value: string;
  description: string;
  icon: ReactNode;
  accent: string;
  iconStyle: string;
  exactValue?: string;
}

interface SecondaryMetricProps {
  title: string;
  value: string;
  icon: ReactNode;
  iconStyle: string;
}

// ============================================================
// SECTION 02 - Number Formatting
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
// SECTION 03 - Date Formatting
// ============================================================

function formatShortDate(
  value: string,
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function formatFullDate(
  value: string,
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// ============================================================
// SECTION 04 - Token KPI Card
// ============================================================

function TokenKpiCard({
  title,
  value,
  description,
  icon,
  accent,
  iconStyle,
  exactValue,
}: TokenKpiProps) {
  return (
    <div
      className={`
        min-w-0 rounded-2xl border
        border-slate-200 border-l-4
        bg-white p-5 shadow-sm
        transition-shadow duration-200
        hover:shadow-md
        ${accent}
      `}
    >
      <div
        className="
          flex items-center
          justify-between gap-3
        "
      >
        <p
          className="
            text-xs font-medium
            text-slate-600
          "
        >
          {title}
        </p>

        <div
          className={`
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-xl ${iconStyle}
          `}
        >
          {icon}
        </div>
      </div>

      <div
        className="
          mt-3 break-words
          text-3xl font-bold
          tracking-tight text-slate-900
        "
        title={exactValue}
      >
        {value}
      </div>

      <p
        className="
          mt-2 text-xs leading-5
          text-slate-500
        "
      >
        {description}
      </p>
    </div>
  );
}

// ============================================================
// SECTION 05 - Secondary Metric Card
// ============================================================

function SecondaryMetric({
  title,
  value,
  icon,
  iconStyle,
}: SecondaryMetricProps) {
  return (
    <div
      className="
        flex min-w-0 items-center
        gap-3
      "
    >
      <div
        className={`
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-xl ${iconStyle}
        `}
      >
        {icon}
      </div>

      <div className="min-w-0">
        <p
          className="
            break-words text-xl
            font-bold text-slate-900
          "
        >
          {value}
        </p>

        <p
          className="
            mt-0.5 text-xs
            text-slate-500
          "
        >
          {title}
        </p>
      </div>
    </div>
  );
}

// ============================================================
// SECTION 06 - Empty Analytics State
// ============================================================

function TokenEmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div
      className="
        flex min-h-64 flex-col
        items-center justify-center
        gap-3 rounded-xl border
        border-dashed border-slate-200
        bg-slate-50 p-6 text-center
      "
    >
      <Database
        size={28}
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
// SECTION 07 - Daily Token Tooltip
// ============================================================

interface TokenTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    value?: unknown;
    name?: unknown;
    color?: string;
  }>;
}

function TokenTooltip({
  active,
  payload,
  label,
}: TokenTooltipProps) {
  if (
    !active ||
    !payload ||
    payload.length === 0
  ) {
    return null;
  }

  return (
    <div
      className="
        min-w-44 rounded-xl border
        border-slate-200 bg-white
        p-4 shadow-lg
      "
    >
      <p
        className="
          mb-3 text-xs font-semibold
          text-slate-900
        "
      >
        {label !== undefined
          ? formatFullDate(String(label))
          : "Token usage"}
      </p>

      <div className="space-y-2">
        {payload.map((item, index) => (
          <div
            key={index}
            className="
              flex items-center
              justify-between gap-5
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
                  rounded-full
                "
                style={{
                  backgroundColor:
                    item.color ?? "#0d9488",
                }}
              />

              <span
                className="
                  text-xs text-slate-600
                "
              >
                {String(
                  item.name ?? "Tokens",
                )}
              </span>
            </div>

            <span
              className="
                text-xs font-semibold
                text-slate-900
              "
            >
              {typeof item.value === "number"
                ? formatNumber(item.value)
                : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SECTION 08 - Daily Token Consumption
// ============================================================

function DailyTokenConsumption({
  dashboard,
}: GitHubTokenAnalyticsProps) {
  const [chartMode, setChartMode] =
    useState<ChartMode>("area");

  const chartData = useMemo(
    () =>
      dashboard.dailyTokenUsage.map(
        (item) => ({
          day: item.day,
          totalTokens: item.total_tokens,
        }),
      ),
    [dashboard.dailyTokenUsage],
  );

  const activitySummary = useMemo(() => {
    const available = chartData.filter(
      (
        item,
      ): item is {
        day: string;
        totalTokens: number;
      } =>
        typeof item.totalTokens ===
          "number" &&
        Number.isFinite(item.totalTokens),
    );

    if (available.length === 0) {
      return null;
    }

    const total = available.reduce(
      (sum, item) =>
        sum + item.totalTokens,
      0,
    );

    const peak = available.reduce(
      (highest, item) =>
        item.totalTokens > highest.totalTokens
          ? item
          : highest,
    );

    return {
      average: total / available.length,
      peak: peak.totalTokens,
      peakDay: peak.day,
      reportingDays: available.length,
    };
  }, [chartData]);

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
            Daily Token Consumption
          </h2>

          <p
            className="
              mt-1 text-xs leading-5
              text-slate-500
            "
          >
            Reported prompt and output tokens
            across GitHub Copilot clients.
          </p>
        </div>

        <div
          className="
            inline-flex rounded-lg
            bg-slate-100 p-1
          "
        >
          {(["area", "bar"] as const).map(
            (mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={
                  chartMode === mode
                }
                onClick={() =>
                  setChartMode(mode)
                }
                className={`
                  rounded-md px-3 py-1.5
                  text-xs font-medium
                  transition-colors
                  ${
                    chartMode === mode
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }
                `}
              >
                {mode === "area"
                  ? "Trend"
                  : "Bars"}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Activity Summary */}

      {activitySummary && (
        <div
          className="
            mt-5 grid grid-cols-1
            gap-3 sm:grid-cols-3
          "
        >
          <div
            className="
              rounded-xl bg-blue-50/80 p-3
            "
          >
            <p
              className="
                text-[11px] font-medium
                text-blue-700
              "
            >
              Daily Average
            </p>

            <p
              className="
                mt-1 text-xl font-bold
                text-slate-900
              "
              title={formatNumber(
                activitySummary.average,
                2,
              )}
            >
              {formatCompact(
                activitySummary.average,
              )}
            </p>

            <p
              className="
                mt-1 text-[11px]
                text-slate-500
              "
            >
              Per reported day
            </p>
          </div>

          <div
            className="
              rounded-xl bg-teal-50/80 p-3
            "
          >
            <p
              className="
                text-[11px] font-medium
                text-teal-700
              "
            >
              Peak Consumption
            </p>

            <p
              className="
                mt-1 text-xl font-bold
                text-slate-900
              "
              title={formatNumber(
                activitySummary.peak,
              )}
            >
              {formatCompact(
                activitySummary.peak,
              )}
            </p>

            <p
              className="
                mt-1 text-[11px]
                text-slate-500
              "
            >
              {formatFullDate(
                activitySummary.peakDay,
              )}
            </p>
          </div>

          <div
            className="
              rounded-xl bg-violet-50/80 p-3
            "
          >
            <p
              className="
                text-[11px] font-medium
                text-violet-700
              "
            >
              Token Reporting Days
            </p>

            <p
              className="
                mt-1 text-xl font-bold
                text-slate-900
              "
            >
              {activitySummary.reportingDays}
              <span
                className="
                  ml-1 text-sm font-medium
                  text-slate-400
                "
              >
                / {chartData.length}
              </span>
            </p>

            <p
              className="
                mt-1 text-[11px]
                text-slate-500
              "
            >
              Days with token data
            </p>
          </div>
        </div>
      )}

      {/* Token Consumption Chart */}

      <div className="mt-6">
        {!dashboard.hasDailyTokenData ? (
          <TokenEmptyState
            message="Daily token consumption is unavailable for this reporting period."
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              {chartMode === "area" ? (
                <AreaChart
                  data={chartData}
                  margin={{
                    top: 12,
                    right: 12,
                    bottom: 5,
                    left: 0,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="githubTokenAreaGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#0d9488"
                        stopOpacity={0.28}
                      />

                      <stop
                        offset="100%"
                        stopColor="#0d9488"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="day"
                    tickFormatter={
                      formatShortDate
                    }
                    minTickGap={25}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: "#64748b",
                    }}
                  />

                  <YAxis
                    width={60}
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

                  <Tooltip
                    content={<TokenTooltip />}
                  />

                  <Area
                    type="monotone"
                    dataKey="totalTokens"
                    name="Total tokens"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    fill="url(#githubTokenAreaGradient)"
                    connectNulls={false}
                    dot={{
                      r: 3,
                      strokeWidth: 2,
                      fill: "#ffffff",
                    }}
                    activeDot={{
                      r: 5,
                    }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={chartData}
                  margin={{
                    top: 12,
                    right: 12,
                    bottom: 5,
                    left: 0,
                  }}
                >
                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="day"
                    tickFormatter={
                      formatShortDate
                    }
                    minTickGap={25}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: "#64748b",
                    }}
                  />

                  <YAxis
                    width={60}
                    allowDecimals={false}
                    tickFormatter={
                      formatCompact
                    }
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: "#64748b",
                    }}
                  />

                  <Tooltip
                    content={<TokenTooltip />}
                    cursor={{
                      fill: "#f1f5f9",
                    }}
                  />

                  <Bar
                    dataKey="totalTokens"
                    name="Total tokens"
                    fill="#0d9488"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div
        className="
          mt-3 flex flex-wrap
          items-center justify-center
          gap-4
        "
      >
        <span
          className="
            inline-flex items-center
            gap-2 text-xs text-slate-500
          "
        >
          <span
            className="
              h-2.5 w-2.5 rounded-full
              bg-teal-600
            "
          />

          Total tokens
        </span>
      </div>

      <p
        className="
          mt-4 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Missing token observations are excluded
        from the daily average. Gaps indicate
        unavailable reporting data.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 09 - Prompt vs Output Distribution
// ============================================================

function TokenDistribution({
  dashboard,
}: GitHubTokenAnalyticsProps) {
  const promptTokens =
    dashboard.promptTokens;

  const outputTokens =
    dashboard.outputTokens;

  const combinedTokens =
    promptTokens !== null &&
    outputTokens !== null
      ? promptTokens + outputTokens
      : null;

  const distributionAvailable =
    combinedTokens !== null &&
    combinedTokens > 0 &&
    dashboard.totalTokens !== null &&
    combinedTokens === dashboard.totalTokens;

  const promptPercentage =
    distributionAvailable &&
    promptTokens !== null
      ? (promptTokens / combinedTokens) * 100
      : null;

  const outputPercentage =
    distributionAvailable &&
    outputTokens !== null
      ? (outputTokens / combinedTokens) * 100
      : null;

  const distribution = [
    {
      name: "Prompt tokens",
      value: promptTokens,
      percentage: promptPercentage,
      color: "#3b82f6",
    },
    {
      name: "Output tokens",
      value: outputTokens,
      percentage: outputPercentage,
      color: "#0d9488",
    },
  ];

  return (
    <section
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-5 shadow-sm
      "
    >
      <h2
        className="
          text-[15px] font-semibold
          text-slate-900
        "
      >
        Token Distribution
      </h2>

      <p
        className="
          mt-1 text-xs leading-5
          text-slate-500
        "
      >
        Prompt and generated output token
        consumption.
      </p>

      {distributionAvailable ? (
        <div
          className="
            relative mt-4 h-64 w-full
          "
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <PieChart>
              <Pie
                data={distribution}
                cx="50%"
                cy="50%"
                innerRadius="65%"
                outerRadius="85%"
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
                stroke="none"
                isAnimationActive={false}
              >
                {distribution.map((item) => (
                  <Cell
                    key={item.name}
                    fill={item.color}
                  />
                ))}
              </Pie>

              <Tooltip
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
                tracking-tight text-slate-900
              "
            >
              {formatCompact(combinedTokens)}
            </span>

            <span
              className="
                mt-1 text-xs text-slate-500
              "
            >
              Total tokens
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <TokenEmptyState
            message={
              combinedTokens === 0 &&
              dashboard.totalTokens === 0
                ? "No token consumption was reported."
                : "A complete prompt and output token breakdown is unavailable."
            }
          />
        </div>
      )}

      {/* Token Category Details */}

      <div className="mt-4 space-y-3">
        {distribution.map((item) => (
          <div
            key={item.name}
            className="
              rounded-xl border
              border-slate-100
              bg-slate-50/60 p-3
            "
          >
            <div
              className="
                flex items-center
                justify-between gap-3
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
                    backgroundColor:
                      item.color,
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

              <span
                className="
                  text-xs font-semibold
                  text-slate-900
                "
              >
                {formatPercentage(
                  item.percentage,
                )}
              </span>
            </div>

            <div
              className="
                mt-2 text-lg font-bold
                text-slate-900
              "
            >
              {formatNumber(item.value)}
            </div>

            {item.percentage !== null && (
              <div
                className="
                  mt-2 h-1.5 overflow-hidden
                  rounded-full bg-slate-200
                "
              >
                <div
                  className="
                    h-full rounded-full
                  "
                  style={{
                    backgroundColor:
                      item.color,

                    width: `${item.percentage}%`,
                  }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <p
        className="
          mt-4 border-t border-slate-100
          pt-3 text-[11px] leading-5
          text-slate-500
        "
      >
        Prompt tokens represent model input.
        Output tokens represent content
        generated by the model.
      </p>
    </section>
  );
}

// ============================================================
// SECTION 10 - Token Coverage Indicator
// ============================================================

function TokenCoverage({
  dashboard,
}: GitHubTokenAnalyticsProps) {
  const coverage = [
    {
      label: "Client token coverage",
      complete:
        dashboard.completeTokenCoverage,
    },
    {
      label: "Model token coverage",
      complete:
        dashboard.completeModelTokenCoverage,
    },
    {
      label: "Request average coverage",
      complete:
        dashboard.completeAverageCoverage,
    },
  ];

  return (
    <div
      className="
        flex flex-wrap items-center
        justify-between gap-4 rounded-xl
        border border-slate-200 bg-white
        px-5 py-3.5 shadow-sm
      "
    >
      <div
        className="
          flex items-center gap-2
        "
      >
        <Database
          size={16}
          className="text-slate-400"
        />

        <span
          className="
            text-xs font-medium
            text-slate-600
          "
        >
          Token reporting coverage
        </span>
      </div>

      <div
        className="
          flex flex-wrap items-center gap-3
        "
      >
        {coverage.map((item) => (
          <span
            key={item.label}
            className={`
              inline-flex items-center
              gap-1.5 rounded-full
              px-2.5 py-1.5 text-[11px]
              font-medium
              ${
                item.complete
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }
            `}
          >
            {item.complete ? (
              <CheckCircle2 size={13} />
            ) : (
              <AlertCircle size={13} />
            )}

            {item.label}

            <span>
              {item.complete
                ? "Complete"
                : "Incomplete"}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SECTION 11 - Main Token Analytics Component
// ============================================================

export default function GitHubTokenAnalytics({
  dashboard,
}: GitHubTokenAnalyticsProps) {
  if (
    !dashboard.enabled ||
    !dashboard.dataAvailable
  ) {
    return null;
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Primary Token KPI Cards */}

      <div
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2 xl:grid-cols-4
        "
      >
        <TokenKpiCard
          title="Total Tokens"
          value={formatCompact(
            dashboard.totalTokens,
          )}
          exactValue={formatNumber(
            dashboard.totalTokens,
          )}
          description="Reported token consumption"
          icon={<Cpu size={19} />}
          accent="border-l-blue-500"
          iconStyle="bg-blue-50 text-blue-600"
        />

        <TokenKpiCard
          title="Prompt Tokens"
          value={formatCompact(
            dashboard.promptTokens,
          )}
          exactValue={formatNumber(
            dashboard.promptTokens,
          )}
          description="Input tokens sent to models"
          icon={<ArrowUpRight size={19} />}
          accent="border-l-teal-500"
          iconStyle="bg-teal-50 text-teal-600"
        />

        <TokenKpiCard
          title="Output Tokens"
          value={formatCompact(
            dashboard.outputTokens,
          )}
          exactValue={formatNumber(
            dashboard.outputTokens,
          )}
          description="Tokens generated by models"
          icon={<ArrowDownLeft size={19} />}
          accent="border-l-violet-500"
          iconStyle="bg-violet-50 text-violet-600"
        />

        <TokenKpiCard
          title="Avg. Tokens / Request"
          value={formatCompact(
            dashboard.averageTokensPerRequest,
          )}
          exactValue={formatNumber(
            dashboard.averageTokensPerRequest,
            2,
          )}
          description="Weighted average per model request"
          icon={<Zap size={19} />}
          accent="border-l-amber-500"
          iconStyle="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Secondary Usage Metrics */}

      <div
        className="
          grid grid-cols-2 gap-5
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm
          lg:grid-cols-4
        "
      >
        <SecondaryMetric
          title="Model Requests"
          value={formatNumber(
            dashboard.totalRequests,
          )}
          icon={<Activity size={19} />}
          iconStyle="bg-blue-50 text-blue-600"
        />

        <SecondaryMetric
          title="Reported Sessions"
          value={formatNumber(
            dashboard.totalSessions,
          )}
          icon={<MessagesSquare size={19} />}
          iconStyle="bg-teal-50 text-teal-600"
        />

        <SecondaryMetric
          title="Developers with Token Records"
          value={formatNumber(
            dashboard.developersWithTokenRecords,
          )}
          icon={<Users size={19} />}
          iconStyle="bg-violet-50 text-violet-600"
        />

        <SecondaryMetric
          title="Reported Clients"
          value={formatNumber(
            dashboard.clientCount,
          )}
          icon={<Layers3 size={19} />}
          iconStyle="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Token Consumption Charts */}

      <div
        className="
          grid min-w-0 grid-cols-1 gap-5
          xl:grid-cols-[1.6fr_1fr]
        "
      >
        <DailyTokenConsumption
          dashboard={dashboard}
        />

        <TokenDistribution
          dashboard={dashboard}
        />
      </div>

      {/* Reporting Coverage */}

      <TokenCoverage dashboard={dashboard} />
    </div>
  );
}