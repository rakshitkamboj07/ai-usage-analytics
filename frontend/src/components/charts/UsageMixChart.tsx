
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface UsageMixItem {
  name: string;
  value: number;
  color: string;
}

export interface CopilotPromptMixReport {
  readonly workChatPrompts: number;
  readonly webChatPrompts: number;
}

interface LegacyUsageMixProps {
  readonly reportMode?: false;
  readonly data: readonly UsageMixItem[];
  readonly totalUsers: number;
  readonly isIllustrative?: boolean;
  readonly isLoading?: boolean;
  readonly unavailableReason?: string;
}

interface ReportUsageMixProps {
  readonly reportMode: true;
  readonly report: CopilotPromptMixReport | null;
  readonly isIllustrative?: false;
  readonly isLoading?: boolean;
  readonly unavailableReason?: string;
}

type UsageMixChartProps =
  | LegacyUsageMixProps
  | ReportUsageMixProps;

const numberFormatter = new Intl.NumberFormat("en-US");

const percentageFormatter = new Intl.NumberFormat(
  "en-US",
  {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }
);

function isValidCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function buildReportItems(
  report: CopilotPromptMixReport | null
): UsageMixItem[] {
  if (
    report === null ||
    !isValidCount(report.workChatPrompts) ||
    !isValidCount(report.webChatPrompts)
  ) {
    return [];
  }

  const total =
    report.workChatPrompts +
    report.webChatPrompts;

  if (!isValidCount(total) || total === 0) {
    return [];
  }

  return [
    {
      name: "Work Chat",
      value: report.workChatPrompts,
      color: "#2563EB",
    },
    {
      name: "Web Chat",
      value: report.webChatPrompts,
      color: "#0D9488",
    },
  ];
}

function validateLegacyItems(
  items: readonly UsageMixItem[]
): UsageMixItem[] {
  const names = new Set<string>();

  for (const item of items) {
    if (
      !item.name.trim() ||
      !item.color.trim() ||
      !isValidCount(item.value) ||
      names.has(item.name)
    ) {
      return [];
    }

    names.add(item.name);
  }

  return items.map((item) => ({
    ...item,
  }));
}

export default function UsageMixChart(
  props: UsageMixChartProps
) {
  const reportMode = props.reportMode === true;

  const isIllustrative = reportMode
    ? false
    : props.isIllustrative ?? true;

  const isLoading = props.isLoading === true;

  const items = reportMode
    ? buildReportItems(props.report)
    : validateLegacyItems(props.data);

  const total = items.reduce(
    (sum, item) => sum + item.value,
    0
  );

  const centerValue = reportMode
    ? total
    : props.totalUsers;

  const hasData =
    !isLoading &&
    isValidCount(total) &&
    total > 0 &&
    isValidCount(centerValue);

  const chartData = hasData
    ? items.map((item) => ({
        ...item,
        percentage:
          (item.value / total) * 100,
      }))
    : [];

  const title = reportMode
    ? "Copilot Chat Prompt Mix"
    : "Overall AI Usage Mix";

  const unavailableMessage =
    props.unavailableReason ??
    "No usage data available.";

  return (
    <section
      aria-label={title}
      aria-busy={isLoading}
      className="
        @container flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-6
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >
      {/* Chart Heading */}
      <div
        className="
          mb-7 flex flex-wrap
          items-start justify-between gap-3
        "
      >
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            {title}
          </h2>

          {reportMode && (
            <p className="mt-1 text-xs text-slate-500">
              Work and Web Chat prompts
            </p>
          )}
        </div>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2.5 py-1
              text-[11px] font-medium
              text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          role="status"
          className="
            flex min-h-[320px] items-center
            justify-center text-sm text-slate-500
          "
        >
          Loading usage analytics...
        </div>
      ) : !hasData ? (
        <div
          role="status"
          className="
            flex min-h-[320px] items-center
            justify-center px-4 text-center
            text-sm text-slate-500
          "
        >
          {unavailableMessage}
        </div>
      ) : (
        <div
          className="
            grid min-h-[320px]
            grid-cols-1 items-center gap-6
            @min-[420px]:grid-cols-[1fr_1fr]
          "
        >
          {/* Donut Chart */}
          <div className="relative h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData.filter(
                    (item) => item.value > 0
                  )}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="59%"
                  outerRadius="92%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={1.5}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  animationDuration={700}
                  isAnimationActive={!reportMode}
                >
                  {chartData
                    .filter((item) => item.value > 0)
                    .map((item) => (
                      <Cell
                        key={item.name}
                        fill={item.color}
                      />
                    ))}
                </Pie>

                <Tooltip
                  formatter={(value) => {
                    const count = Number(value);

                    const percentage =
                      percentageFormatter.format(
                        (count / total) * 100
                      );

                    return [
                      reportMode
                        ? `${numberFormatter.format(count)} prompts (${percentage}%)`
                        : `${percentage}%`,
                      reportMode
                        ? "Prompt share"
                        : "Usage share",
                    ];
                  }}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #D7E0ED",
                    backgroundColor: "#FFFFFF",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Value */}
            <div
              className="
                pointer-events-none
                absolute inset-0 flex flex-col
                items-center justify-center
              "
            >
              <span
                className="
                  text-3xl font-bold
                  tracking-tight text-[#0F172A]
                  tabular-nums
                "
              >
                {numberFormatter.format(centerValue)}
              </span>

              <span className="mt-1 text-xs text-[#475569]">
                {reportMode ? "Chat prompts" : "Users"}
              </span>
            </div>
          </div>

          {/* Chart Legend */}
          <div className="space-y-6">
            {chartData.map((item) => (
              <div
                key={item.name}
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.color,
                    }}
                  />

                  <div className="min-w-0">
                    <span
                      className="
                        text-xs font-medium
                        leading-relaxed text-[#334155]
                      "
                    >
                      {item.name}
                    </span>

                    {reportMode && (
                      <p className="mt-1 text-xs text-slate-500">
                        {numberFormatter.format(item.value)}
                        {" prompts"}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className="
                    shrink-0 text-sm
                    font-bold text-[#0F172A]
                    tabular-nums
                  "
                >
                  {percentageFormatter.format(
                    item.percentage
                  )}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportMode && hasData && (
        <p
          className="
            mt-auto border-t border-slate-100
            pt-4 text-xs leading-relaxed
            text-slate-500
          "
        >
          Percentages represent the combined reported
          Work Chat and Web Chat prompt counts only.
          They do not represent total Copilot activity
          across all applications or unique users.
        </p>
      )}
    </section>
  );
}
