import {
  Activity,
  AlertTriangle,
  Lightbulb,
  Target,
  ShieldAlert,
  Bot,
  CheckCircle2,
  Coins,
  Layers,
  MessageSquare,
  Server,
  Users,
  Zap,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CopilotStudioDashboardResponse,
} from "../../../schemas/copilotStudioDashboard.schema";


/* ============================================================
   SECTION 01 - Component Types
   ============================================================ */

export interface CopilotStudioOverviewProps {

  readonly data: CopilotStudioDashboardResponse;
}

type CardTone =

  | "blue"

  | "teal"

  | "violet"

  | "amber"

  | "emerald"

  | "cyan"

  | "rose"

  | "indigo";

interface KpiCardProps {

  readonly title: string;

  readonly value: string;

  readonly description: string;

  readonly icon: LucideIcon;

  readonly tone: CardTone;
}


/* ============================================================
   SECTION 02 - Shared Styling
   ============================================================ */

const panelClass = [

  "min-w-0",

  "rounded-2xl",

  "border",

  "border-slate-200",

  "bg-white",

  "p-5",

  "shadow-sm",

].join(" ");


const tones: Record<
  CardTone,
  string
> = {

  blue:
    "bg-blue-50 text-blue-600",

  teal:
    "bg-teal-50 text-teal-600",

  violet:
    "bg-violet-50 text-violet-600",

  amber:
    "bg-amber-50 text-amber-600",

  emerald:
    "bg-emerald-50 text-emerald-600",

  cyan:
    "bg-cyan-50 text-cyan-600",

  rose:
    "bg-rose-50 text-rose-600",

  indigo:
    "bg-indigo-50 text-indigo-600",
};


/* ============================================================
   SECTION 03 - Formatting Helpers
   ============================================================ */

function formatNumber(

  value: number | null | undefined,

): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {

    return " - ";
  }

  return new Intl.NumberFormat(
    "en-IN",
  ).format(value);
}


function formatCompactNumber(

  value: number | null | undefined,

): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {

    return " - ";
  }

  return new Intl.NumberFormat(

    "en-IN",

    {

      notation: "compact",

      maximumFractionDigits: 2,
    },

  ).format(value);
}


function formatPercentage(

  value: number | null | undefined,

): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {

    return " - ";
  }

  return `${Number(value.toFixed(2))}%`;
}


function formatMoney(

  value: string | null | undefined,

  currency: "USD" | "INR",

): string {

  if (
    value === null ||
    value === undefined
  ) {

    return " - ";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {

    return " - ";
  }

  return new Intl.NumberFormat(

    currency === "INR"
      ? "en-IN"
      : "en-US",

    {

      style: "currency",

      currency,

      minimumFractionDigits: 2,

      maximumFractionDigits: 2,
    },

  ).format(amount);
}


function formatDay(

  value: string,

): string {

  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime())
  ) {

    return value;
  }

  return new Intl.DateTimeFormat(

    "en-GB",

    {

      day: "2-digit",

      month: "short",

      timeZone: "UTC",
    },

  ).format(date);
}


function formatChartNumber(

  value: number,

): string {

  return formatCompactNumber(value);
}


/* ============================================================
   SECTION 04 - Compact KPI Card
   ============================================================ */

function KpiCard({

  title,

  value,

  description,

  icon: Icon,

  tone,

}: KpiCardProps) {

  return (

    <div className="
      min-w-0
      rounded-xl
      border
      border-slate-200
      bg-white
      p-4
      shadow-sm
      transition-shadow
      hover:shadow-md
    ">

      <div className="flex items-start gap-3">

        <div
          className={`
            flex
            h-10
            w-10
            shrink-0
            items-center
            justify-center
            rounded-xl
            ${tones[tone]}
          `}
        >

          <Icon
            size={19}
            strokeWidth={1.8}
            aria-hidden="true"
          />

        </div>

        <div className="min-w-0 flex-1">

          <p className="
            text-xs
            font-medium
            leading-5
            text-slate-600
          ">
            {title}
          </p>

          <p
            className="
              mt-1
              break-words
              text-xl
              font-bold
              tracking-tight
              text-slate-900
              tabular-nums
              xl:text-2xl
            "
            title={value}
          >
            {value}
          </p>

          <p className="
            mt-1
            text-[11px]
            leading-4
            text-slate-500
          ">
            {description}
          </p>

        </div>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 05 - Shared Panel Heading
   ============================================================ */

function PanelHeading({

  title,

  description,

}: {

  title: string;

  description: string;

}) {

  return (

    <div className="mb-5">

      <h2 className="
        text-base
        font-semibold
        tracking-tight
        text-slate-900
      ">
        {title}
      </h2>

      <p className="
        mt-1
        text-xs
        leading-5
        text-slate-500
      ">
        {description}
      </p>

    </div>
  );
}


/* ============================================================
   SECTION 06 - Empty Data State
   ============================================================ */

function EmptyState({

  message,

}: {

  message: string;

}) {

  return (

    <div className="
      flex
      min-h-[180px]
      items-center
      justify-center
      rounded-xl
      border
      border-dashed
      border-slate-200
      bg-slate-50
      px-6
      text-center
      text-sm
      text-slate-500
    ">

      {message}

    </div>
  );
}


/* ============================================================
   SECTION 07 - Dashboard KPI Cards
   ============================================================ */

function OverviewKpis({

  data,

}: CopilotStudioOverviewProps) {

  const overview = data.overview;

  return (

    <div className="
      grid
      grid-cols-1
      gap-3
      sm:grid-cols-2
      xl:grid-cols-4
    ">

      <KpiCard

        title="Total Agents"

        value={formatNumber(
          overview.total_agents,
        )}

        description={
          `${formatNumber(
            overview.agents_with_activity,
          )} agents with activity`
        }

        icon={Bot}

        tone="blue"

      />

      <KpiCard

        title="Conversations"

        value={formatNumber(
          overview.total_conversations,
        )}

        description="Selected reporting period"

        icon={MessageSquare}

        tone="teal"

      />

      <KpiCard

        title="Total Sessions"

        value={formatNumber(
          overview.total_sessions,
        )}

        description="Recorded conversation sessions"

        icon={Activity}

        tone="violet"

      />

      <KpiCard

        title="Active Employees"

        value={formatNumber(
          overview.active_employees,
        )}

        description={
          `${formatNumber(
            overview.active_departments,
          )} active departments`
        }

        icon={Users}

        tone="cyan"

      />

      <KpiCard

        title="Agent Topics"

        value={formatNumber(
          overview.total_topics,
        )}

        description={
          `${formatNumber(
            overview.total_components,
          )} total components`
        }

        icon={Layers}

        tone="indigo"

      />

      <KpiCard

        title="Resolution Rate"

        value={formatPercentage(
          overview.resolution_rate,
        )}

        description={
          `${formatPercentage(
            overview.engagement_rate,
          )} engagement rate`
        }

        icon={CheckCircle2}

        tone="emerald"

      />

      <KpiCard

        title="Reported & Estimated Tokens"

        value={formatCompactNumber(
          overview.total_selected_tokens,
        )}

        description={
          `${formatPercentage(
            overview.token_coverage_percentage,
          )} token data coverage (not accuracy)`
        }

        icon={Zap}

        tone="amber"

      />

      <KpiCard

        title="Estimated Cost"

        value={formatMoney(

          overview.modeled_cost_inr,

          "INR",
        )}

        description={
          `${formatMoney(
            overview.modeled_cost_usd,
            "USD",
          )} USD equivalent`
        }

        icon={Coins}

        tone="rose"

      />

    </div>
  );
}


/* ============================================================
   SECTION 08 - Daily Conversation Activity
   ============================================================ */

function ConversationActivityChart({

  data,

}: CopilotStudioOverviewProps) {

  const trend =
    data.conversation_analytics.daily_trend;

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Conversation Activity"

        description="Daily conversations and sessions across the selected environments."

      />

      {trend.length === 0 ? (

        <EmptyState
          message="No daily conversation activity is available for this period."
        />

      ) : (

        <div className="
          h-[300px]
          w-full
          min-w-0
        ">

          <ResponsiveContainer
            width="100%"
            height="100%"
          >

            <ComposedChart

              data={trend}

              margin={{

                top: 12,

                right: 12,

                left: -10,

                bottom: 0,
              }}

            >

              <CartesianGrid

                stroke="#e2e8f0"

                strokeDasharray="3 4"

                vertical={false}

              />

              <XAxis

                dataKey="activity_date"

                tickFormatter={formatDay}

                tick={{

                  fontSize: 11,

                  fill: "#64748b",
                }}

                tickLine={false}

                axisLine={false}

                minTickGap={24}

              />

              <YAxis

                allowDecimals={false}

                tickFormatter={
                  formatChartNumber
                }

                tick={{

                  fontSize: 11,

                  fill: "#64748b",
                }}

                tickLine={false}

                axisLine={false}

              />

              <Tooltip

                labelFormatter={(label) =>
                  formatDay(String(label))
                }

                contentStyle={{

                  borderRadius: 12,

                  border:
                    "1px solid #e2e8f0",

                  fontSize: 12,

                  boxShadow:
                    "0 4px 16px rgba(15,23,42,0.08)",
                }}

              />

              <Legend

                iconSize={9}

                wrapperStyle={{

                  fontSize: 11,

                  paddingTop: 12,
                }}

              />

              <Bar

                dataKey="conversations"

                name="Conversations"

                fill="#3b82f6"

                maxBarSize={25}

                radius={[4, 4, 0, 0]}

              />

              <Line

                type="monotone"

                dataKey="sessions"

                name="Sessions"

                stroke="#0d9488"

                strokeWidth={2.5}

                dot={false}

                activeDot={{

                  r: 4,
                }}

              />

            </ComposedChart>

          </ResponsiveContainer>

        </div>

      )}

    </section>
  );
}


/* ============================================================
   SECTION 09 - Progress Indicator
   ============================================================ */

function ProgressRow({

  label,

  value,

  percentage,

  color,

}: {

  label: string;

  value: string;

  percentage: number | null;

  color: string;

}) {

  const width =

    percentage !== null

      ? Math.max(
          0,
          Math.min(100, percentage),
        )

      : 0;

  return (

    <div>

      <div className="
        mb-2
        flex
        items-center
        justify-between
        gap-3
      ">

        <span className="
          text-sm
          font-medium
          text-slate-700
        ">
          {label}
        </span>

        <span className="
          text-xs
          font-semibold
          text-slate-600
          tabular-nums
        ">
          {value}
        </span>

      </div>

      <div

        role="progressbar"

        aria-label={label}

        aria-valuemin={0}

        aria-valuemax={100}

        aria-valuenow={
          percentage === null
            ? undefined
            : width
        }

        className="
          h-2
          overflow-hidden
          rounded-full
          bg-slate-100
        "

      >

        <div

          className="
            h-full
            rounded-full
            transition-all
            duration-500
          "

          style={{

            width: `${width}%`,

            backgroundColor: color,
          }}

        />

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 10 - Engagement and Resolution
   ============================================================ */

function EngagementOverview({

  data,

}: CopilotStudioOverviewProps) {

  const kpis =
    data.conversation_analytics.kpis;

  const outcome =
    data.conversation_analytics
      .outcome_distribution;

  const totalSessions =
    data.overview.total_sessions;

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Engagement & Resolution"

        description="Conversation quality and recorded session outcomes."

      />

      <div className="
        mb-5
        grid
        grid-cols-2
        gap-3
      ">

        <div className="
          rounded-xl
          bg-teal-50
          p-3
        ">

          <p className="
            text-xs
            font-medium
            text-teal-700
          ">
            Engagement
          </p>

          <p className="
            mt-2
            text-2xl
            font-bold
            text-slate-900
          ">
            {formatPercentage(
              data.overview.engagement_rate,
            )}
          </p>

        </div>

        <div className="
          rounded-xl
          bg-emerald-50
          p-3
        ">

          <p className="
            text-xs
            font-medium
            text-emerald-700
          ">
            Resolution
          </p>

          <p className="
            mt-2
            text-2xl
            font-bold
            text-slate-900
          ">
            {formatPercentage(
              data.overview.resolution_rate,
            )}
          </p>

        </div>

      </div>

      <div className="space-y-4">

        <ProgressRow

          label="Engaged sessions"

          value={formatNumber(
            kpis.engaged_sessions,
          )}

          percentage={

            totalSessions > 0 &&
            typeof kpis.engaged_sessions === "number"

              ? (
                  kpis.engaged_sessions /
                  totalSessions
                ) * 100

              : null
          }

          color="#0d9488"

        />

        {outcome.slice(0, 4).map(

          (row, index) => (

            <ProgressRow

              key={`${row.label}-${index}`}

              label={
                row.label.replaceAll("_", " ")
              }

              value={
                `${formatNumber(row.count)}  -  ${formatPercentage(row.percentage)}`
              }

              percentage={row.percentage}

              color={
                [
                  "#10b981",
                  "#f59e0b",
                  "#8b5cf6",
                  "#64748b",
                ][index % 4]
              }

            />

          ),
        )}

      </div>

    </section>
  );
}


/* ============================================================
   SECTION 11 - Environment Comparison
   ============================================================ */

function EnvironmentComparison({

  data,

}: CopilotStudioOverviewProps) {

  const inventory =
    data.agent_inventory.environment_summary;

  const activity =
    data.conversation_analytics
      .environment_summary;

  const costs =
    data.cost_analytics.environment_costs;

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Environment Comparison"

        description="Agent inventory, employee activity and modeled token costs by Dataverse environment."

      />

      <div className="
        grid
        grid-cols-1
        gap-4
        lg:grid-cols-2
      ">

        {data.environments.map(

          (environment, index) => {

            const inventoryRow =
              inventory.find(

                (row) =>
                  row.environment === environment,
              );

            const activityRow =
              activity.find(

                (row) =>
                  row.environment === environment,
              );

            const costRow =
              costs.find(

                (row) =>
                  row.environment === environment,
              );

            const employees =
              data.employee_analytics.employees.filter(

                (employee) =>
                  employee.environments.includes(
                    environment,
                  ),

              ).length;

            const color = index % 2 === 0

              ? "bg-blue-50 text-blue-600"

              : "bg-violet-50 text-violet-600";

            return (

              <div

                key={environment}

                className="
                  rounded-xl
                  border
                  border-slate-200
                  p-4
                "

              >

                <div className="
                  flex
                  items-center
                  gap-3
                ">

                  <div
                    className={`
                      flex
                      h-10
                      w-10
                      shrink-0
                      items-center
                      justify-center
                      rounded-lg
                      ${color}
                    `}
                  >

                    <Server size={19} />

                  </div>

                  <div className="min-w-0">

                    <h3 className="
                      break-words
                      text-sm
                      font-semibold
                      text-slate-900
                    ">
                      {environment}
                    </h3>

                    <p className="
                      mt-1
                      text-xs
                      text-slate-500
                    ">
                      Dataverse environment
                    </p>

                  </div>

                </div>

                <div className="
                  mt-5
                  grid
                  grid-cols-2
                  gap-x-4
                  gap-y-5
                  sm:grid-cols-3
                ">

                  <EnvironmentMetric

                    label="Agents"

                    value={formatNumber(
                      inventoryRow?.total_agents,
                    )}

                  />

                  <EnvironmentMetric

                    label="Conversations"

                    value={formatNumber(
                      activityRow?.conversations,
                    )}

                  />

                  <EnvironmentMetric

                    label="Verified employees"

                    value={formatNumber(
                      employees,
                    )}

                  />

                  <EnvironmentMetric

                    label="Sessions"

                    value={formatNumber(
                      activityRow?.sessions,
                    )}

                  />

                  <EnvironmentMetric

                    label="Tokens"

                    value={formatCompactNumber(
                      costRow?.breakdown.total.tokens,
                    )}

                  />

                  <EnvironmentMetric

                    label="Estimated cost"

                    value={formatMoney(

                      costRow?.breakdown.total.cost_inr,

                      "INR",
                    )}

                  />

                </div>

                <div className="
                  mt-5
                  border-t
                  border-slate-100
                  pt-4
                ">

                  <ProgressRow

                    label="Engagement rate"

                    value={formatPercentage(
                      activityRow?.engagement_rate,
                    )}

                    percentage={
                      activityRow?.engagement_rate ?? null
                    }

                    color={
                      index % 2 === 0
                        ? "#2563eb"
                        : "#7c3aed"
                    }

                  />

                </div>

              </div>
            );
          },
        )}

      </div>

      <p className="
        mt-3
        text-xs
        leading-5
        text-slate-500
      ">
        Employees may use agents in both environments.
        Environment-specific employee counts can overlap.
      </p>

    </section>
  );
}


function EnvironmentMetric({

  label,

  value,

}: {

  label: string;

  value: string;

}) {

  return (

    <div className="min-w-0">

      <p className="
        text-xs
        text-slate-500
      ">
        {label}
      </p>

      <p className="
        mt-1
        break-words
        text-base
        font-semibold
        text-slate-900
        tabular-nums
      ">
        {value}
      </p>

    </div>
  );
}


/* ============================================================
   SECTION 12 - Most Used Agents
   ============================================================ */

function MostUsedAgents({

  data,

}: CopilotStudioOverviewProps) {

  const agents = [...data.agents]

    .filter(
      (agent) =>
        agent.total_conversations > 0,
    )

    .sort(
      (a, b) =>
        b.total_conversations -
        a.total_conversations,
    )

    .slice(0, 5);

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Most Used Agents"

        description="Top five agents ranked by recorded conversations, including their share of total activity."

      />

      {agents.length === 0 ? (

        <EmptyState

          message="No agent activity is available for this reporting period."

        />

      ) : (

        <div className="overflow-x-auto">

          <table className="
            w-full
            min-w-[580px]
            text-left
            text-sm
          ">

            <thead>

              <tr className="
                border-b
                border-slate-200
                text-xs
                text-slate-500
              ">

                <th className="pb-3 font-medium">
                  Agent
                </th>

                <th className="
                  px-3
                  pb-3
                  text-right
                  font-medium
                ">
                  Conversations
                </th>
                <th className="px-3 pb-3 text-right font-medium">
                  Share
                </th>

                <th className="
                  px-3
                  pb-3
                  text-right
                  font-medium
                ">
                  Sessions
                </th>

                <th className="
                  pb-3
                  text-right
                  font-medium
                ">
                  Resolution
                </th>

              </tr>

            </thead>

            <tbody>

              {agents.map(

                (agent) => (

                  <tr

                    key={
                      `${agent.environment}:${agent.agent_id}`
                    }

                    className="
                      border-b
                      border-slate-100
                      last:border-0
                    "

                  >

                    <td className="py-4 pr-3">

                      <div className="
                        flex
                        items-center
                        gap-2.5
                      ">

                        <div className="
                          flex
                          h-8
                          w-8
                          shrink-0
                          items-center
                          justify-center
                          rounded-lg
                          bg-blue-50
                          text-blue-600
                        ">

                          <Bot size={16} />

                        </div>

                        <div className="min-w-0">

                          <p

                            className="
                              max-w-[180px]
                              truncate
                              text-sm
                              font-medium
                              text-slate-900
                            "

                            title={agent.name}

                          >
                            {agent.name}
                          </p>

                          <p className="
                            mt-1
                            text-[10px]
                            text-slate-500
                          ">
                            {agent.environment}
                          </p>

                        </div>

                      </div>

                    </td>

                    <td className="
                      px-3
                      py-4
                      text-right
                      font-medium
                      text-slate-800
                      tabular-nums
                    ">

                      {formatNumber(
                        agent.total_conversations,
                      )}

                    </td>
                    <td className="px-3 py-4 text-right font-medium text-teal-700 tabular-nums">

                      {formatPercentage(
                        calculateShare(
                          agent.total_conversations,
                          data.overview.total_conversations,
                        ),
                      )}

                    </td>

                    <td className="
                      px-3
                      py-4
                      text-right
                      text-slate-600
                      tabular-nums
                    ">

                      {formatNumber(
                        agent.total_sessions,
                      )}

                    </td>

                    <td className="
                      py-4
                      text-right
                      text-slate-600
                      tabular-nums
                    ">

                      {formatPercentage(
                        agent.resolution_rate,
                      )}

                    </td>

                  </tr>
                ),
              )}

            </tbody>

          </table>

        </div>

      )}

    </section>
  );
}


/* ============================================================
   SECTION 13 - Token and Estimated Cost Summary
   ============================================================ */

function TokenCostOverview({

  data,

}: CopilotStudioOverviewProps) {

  const overview = data.overview;

  const configuration =
    data.cost_analytics.configuration;

  const cost =
    data.cost_analytics.overview;

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Token & Cost Summary"

        description="Modeled costs based on reported and estimated token consumption."

      />

      <div className="
        rounded-xl
        border
        border-teal-100
        bg-teal-50/70
        p-4
      ">

        <p className="
          text-xs
          font-medium
          text-teal-700
        ">
          Total estimated cost
        </p>

        <p className="
          mt-2
          break-words
          text-2xl
          font-bold
          tracking-tight
          text-slate-900
        ">

          {formatMoney(

            overview.modeled_cost_inr,

            "INR",
          )}

        </p>

        <p className="
          mt-1
          text-sm
          text-slate-600
        ">

          {formatMoney(

            overview.modeled_cost_usd,

            "USD",
          )}

        </p>

      </div>

      <div className="
        mt-5
        space-y-4
      ">

        <ProgressRow

          label="Reported conversations"

          value={formatNumber(
            cost.reported_conversations,
          )}

          percentage={

            cost.conversations > 0

              ? (
                  cost.reported_conversations /
                  cost.conversations
                ) * 100

              : null
          }

          color="#2563eb"

        />

        <ProgressRow

          label="Estimated conversations"

          value={formatNumber(
            cost.estimated_conversations,
          )}

          percentage={

            cost.conversations > 0

              ? (
                  cost.estimated_conversations /
                  cost.conversations
                ) * 100

              : null
          }

          color="#0d9488"

        />

        <ProgressRow

          label="Unavailable token data"

          value={formatNumber(
            cost.unavailable_conversations,
          )}

          percentage={

            cost.conversations > 0

              ? (
                  cost.unavailable_conversations /
                  cost.conversations
                ) * 100

              : null
          }

          color="#94a3b8"

        />

      </div>

      <div className="
        mt-5
        grid
        grid-cols-2
        gap-4
        border-t
        border-slate-100
        pt-4
      ">

        <EnvironmentMetric

          label="Cost per token"

          value={formatMoney(

            configuration.cost_per_token_usd,

            "USD",
          )}

        />

        <EnvironmentMetric

          label="USD-to-INR rate"

          value={formatMoney(

            configuration.usd_to_inr_rate,

            "INR",
          )}

        />

      </div>

      <p className="
        mt-3
        text-xs
        text-slate-500
      ">

        Manual exchange rate dated{" "}

        {formatDay(
          configuration.exchange_rate_date,
        )}

      </p>

      <div className="
        mt-4
        flex
        items-start
        gap-2
        rounded-lg
        border
        border-amber-100
        bg-amber-50
        p-3
      ">

        <Coins

          size={16}

          className="
            mt-0.5
            shrink-0
            text-amber-600
          "

        />

        <p className="
          text-xs
          leading-5
          text-amber-800
        ">

          Estimated costs use the configured internal
          token rate. Official Microsoft billing and
          Copilot Credits consumption are unavailable.

        </p>

      </div>

    </section>
  );
}


/* ============================================================
   SECTION 14 - Complete Copilot Studio Overview
   ============================================================ */


/* ============================================================
   Agent Utilization and Actionable Insights
   ============================================================ */

const INSIGHT_THRESHOLDS = {
  minimumConversations: 20,
  minimumSessions: 20,
  minimumAgents: 5,
  concentration: 50,
  utilization: 50,
  resolution: 80,
  strongResolution: 90,
  engagementGap: 10,
  reportedCoverage: 50,
} as const;


function calculateShare(
  numerator: number | null | undefined,
  denominator: number | null | undefined,
): number | null {

  if (
    typeof numerator !== "number" ||
    typeof denominator !== "number" ||
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0 ||
    numerator < 0 ||
    numerator > denominator
  ) {
    return null;
  }

  return (numerator / denominator) * 100;
}


function AgentUtilization({
  data,
}: CopilotStudioOverviewProps) {

  const total = data.overview.total_agents;

  const active = data.overview.agents_with_activity;

  const utilization = calculateShare(active, total);

  const inactive = utilization !== null
    ? total - active
    : null;

  const chartData = utilization !== null
    ? [
        {
          name: "With recorded activity",
          value: active,
          color: "#0d9488",
        },
        {
          name: "Without recorded activity",
          value: total - active,
          color: "#cbd5e1",
        },
      ]
    : [];

  return (
    <section className={panelClass}>

      <PanelHeading
        title="Agent Utilization"
        description="Share of inventoried agents with recorded activity during the selected period."
      />

      {utilization === null ? (

        <EmptyState
          message="Agent utilization is unavailable for this period."
        />

      ) : (

        <div className="grid items-center gap-5 sm:grid-cols-2">

          <div className="relative h-[230px] min-w-0">

            <ResponsiveContainer width="100%" height="100%">

              <PieChart>

                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="68%"
                  outerRadius="88%"
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={0}
                  stroke="none"
                  isAnimationActive={false}
                >

                  {chartData.map((entry) => (

                    <Cell
                      key={entry.name}
                      fill={entry.color}
                    />

                  ))}

                </Pie>

                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    fontSize: 12,
                    border: "1px solid #e2e8f0",
                  }}
                />

              </PieChart>

            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">

              <span className="text-3xl font-bold tracking-tight text-slate-900">

                {formatPercentage(utilization)}

              </span>

              <span className="mt-1 text-xs text-slate-500">

                Utilization

              </span>

            </div>

          </div>

          <div className="space-y-5">

            <div className="flex items-center justify-between gap-3">

              <div className="flex items-center gap-2">

                <span className="h-3 w-3 shrink-0 rounded-sm bg-teal-600" />

                <span className="text-sm text-slate-600">
                  With activity
                </span>

              </div>

              <span className="text-lg font-semibold text-slate-900">

                {formatNumber(active)}

              </span>

            </div>

            <div className="flex items-center justify-between gap-3">

              <div className="flex items-center gap-2">

                <span className="h-3 w-3 shrink-0 rounded-sm bg-slate-300" />

                <span className="text-sm text-slate-600">
                  Without activity
                </span>

              </div>

              <span className="text-lg font-semibold text-slate-900">

                {formatNumber(inactive)}

              </span>

            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">

              <span className="text-sm font-medium text-slate-600">
                Total agents
              </span>

              <span className="text-lg font-bold text-slate-900">

                {formatNumber(total)}

              </span>

            </div>

          </div>

        </div>

      )}

      <p className="mt-4 text-xs leading-5 text-slate-500">

        No recorded activity does not necessarily mean an
        agent is disabled or no longer required.

      </p>

    </section>
  );
}


type InsightSeverity =
  | "attention"
  | "positive"
  | "information";


interface PerformanceInsight {

  readonly id: string;

  readonly title: string;

  readonly observation: string;

  readonly recommendation: string;

  readonly severity: InsightSeverity;

  readonly icon: LucideIcon;
}


function buildPerformanceInsights(
  data: CopilotStudioDashboardResponse,
): PerformanceInsight[] {

  const insights: PerformanceInsight[] = [];

  const overview = data.overview;

  const cost = data.cost_analytics.overview;

  const thresholds = INSIGHT_THRESHOLDS;

  const totalAgents = overview.total_agents;

  const activeAgents = overview.agents_with_activity;

  const totalConversations = overview.total_conversations;

  const totalSessions = overview.total_sessions;

  const utilization = calculateShare(
    activeAgents,
    totalAgents,
  );

  const engagement = overview.engagement_rate;

  const resolution = overview.resolution_rate;

  const leadingAgent = [...data.agents]
    .filter((agent) => agent.total_conversations > 0)
    .sort(
      (a, b) =>
        b.total_conversations - a.total_conversations,
    )[0];

  const leadingShare = calculateShare(
    leadingAgent?.total_conversations,
    totalConversations,
  );

  const reportedCoverage = calculateShare(
    cost.reported_conversations,
    cost.conversations,
  );

  const estimatedCoverage = calculateShare(
    cost.estimated_conversations,
    cost.conversations,
  );


  // Insight 01 - Agent usage concentration

  if (
    leadingAgent &&
    totalConversations >= thresholds.minimumConversations &&
    leadingShare !== null &&
    leadingShare > thresholds.concentration
  ) {

    insights.push({
      id: "agent-concentration",

      title: "Concentrated agent usage",

      observation:
        `${leadingAgent.name} accounts for ` +
        `${formatPercentage(leadingShare)} of all recorded ` +
        `conversations. Usage is concentrated in one agent.`,

      recommendation:
        "Review whether other agents serve distinct business " +
        "needs and whether their discoverability can be improved.",

      severity: "attention",

      icon: Target,
    });
  }


  // Insight 02 - Resolution and engagement opportunities

  if (
    totalSessions >= thresholds.minimumSessions &&
    typeof resolution === "number" &&
    Number.isFinite(resolution) &&
    resolution >= 0 &&
    resolution <= 100
  ) {

    const validEngagement =
      typeof engagement === "number" &&
      Number.isFinite(engagement) &&
      engagement >= 0 &&
      engagement <= 100;

    const gap = validEngagement
      ? engagement - resolution
      : null;

    if (
      resolution < thresholds.resolution ||
      (gap !== null && gap > thresholds.engagementGap)
    ) {

      insights.push({
        id: "resolution-opportunity",

        title: "Conversation resolution opportunity",

        observation:
          gap !== null && gap > thresholds.engagementGap

            ? `Engagement is ${formatPercentage(engagement)}, ` +
              `while resolution is ${formatPercentage(resolution)}. ` +
              `The difference is ${gap.toFixed(2)} percentage points.`

            : `The recorded resolution rate is ` +
              `${formatPercentage(resolution)}, below the ` +
              `${thresholds.resolution}% internal review threshold.`,

        recommendation:
          "Review recorded unresolved and abandoned sessions. " +
          "Investigate knowledge coverage, topic routing and " +
          "conversation flow before making changes.",

        severity: "attention",

        icon: Activity,
      });

    } else if (
      resolution >= thresholds.strongResolution
    ) {

      insights.push({
        id: "strong-resolution",

        title: "Strong recorded resolution",

        observation:
          `The resolution rate is ${formatPercentage(resolution)} ` +
          `across ${formatNumber(totalSessions)} recorded sessions.`,

        recommendation:
          "Review successful conversation patterns and assess " +
          "whether they can be applied to other agents.",

        severity: "positive",

        icon: CheckCircle2,
      });
    }
  }


  // Insight 03 - Agent portfolio optimization

  if (
    totalAgents >= thresholds.minimumAgents &&
    utilization !== null &&
    utilization < thresholds.utilization
  ) {

    insights.push({
      id: "agent-utilization",

      title: "Agent portfolio optimization",

      observation:
        `${formatNumber(totalAgents - activeAgents)} of ` +
        `${formatNumber(totalAgents)} inventoried agents ` +
        `have no recorded activity during this period.`,

      recommendation:
        "Review agent purpose, lifecycle status and expected " +
        "usage with owners before considering promotion, " +
        "consolidation or retirement.",

      severity: "attention",

      icon: Bot,
    });
  }


  // Insight 04 - Token telemetry limitations

  if (
    cost.conversations > 0 &&
    reportedCoverage !== null &&
    reportedCoverage < thresholds.reportedCoverage
  ) {

    insights.push({
      id: "token-reliability",

      title: "Limited reported token telemetry",

      observation:
        `Only ${formatPercentage(reportedCoverage)} of ` +
        `conversations contain accepted reported token measurements.` +
        (
          estimatedCoverage !== null
            ? ` ${formatPercentage(estimatedCoverage)} use estimates.`
            : ""
        ),

      recommendation:
        "Use modeled token costs for indicative usage analysis. " +
        "Do not use them as official billing, actual model " +
        "consumption or financial reconciliation.",

      severity: "information",

      icon: ShieldAlert,
    });
  }

  return insights;
}


function KeyPerformanceInsights({
  data,
}: CopilotStudioOverviewProps) {

  const insights = buildPerformanceInsights(data);

  const severityStyles: Record<
    InsightSeverity,
    {
      container: string;
      icon: string;
      label: string;
      badge: string;
    }
  > = {

    attention: {
      container: "border-amber-100 bg-amber-50/30",
      icon: "bg-amber-100 text-amber-700",
      label: "Review opportunity",
      badge: "bg-amber-100 text-amber-800",
    },

    positive: {
      container: "border-emerald-100 bg-emerald-50/30",
      icon: "bg-emerald-100 text-emerald-700",
      label: "Positive indicator",
      badge: "bg-emerald-100 text-emerald-800",
    },

    information: {
      container: "border-blue-100 bg-blue-50/30",
      icon: "bg-blue-100 text-blue-700",
      label: "Data limitation",
      badge: "bg-blue-100 text-blue-800",
    },
  };

  return (
    <section className={panelClass}>

      <div className="mb-5 flex items-start gap-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">

          <Lightbulb size={21} />

        </div>

        <div>

          <h2 className="text-base font-semibold text-slate-900">

            Key Performance Insights

          </h2>

          <p className="mt-1 text-xs leading-5 text-slate-500">

            Actionable observations generated from the
            selected reporting period and filters.

          </p>

        </div>

      </div>

      {insights.length === 0 ? (

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">

          <AlertTriangle
            size={19}
            className="mt-0.5 shrink-0 text-slate-500"
          />

          <div>

            <p className="text-sm font-medium text-slate-700">

              No insight rules triggered

            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">

              Available data did not meet the configured
              insight thresholds or minimum sample sizes.
              This does not establish that all agents
              are performing optimally.

            </p>

          </div>

        </div>

      ) : (

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

          {insights.map((insight) => {

            const Icon = insight.icon;

            const style = severityStyles[insight.severity];

            return (

              <article
                key={insight.id}
                className={`min-w-0 rounded-xl border p-4 ${style.container}`}
              >

                <div className="flex items-start gap-3">

                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.icon}`}>

                    <Icon size={18} />

                  </div>

                  <div className="min-w-0 flex-1">

                    <span className={`inline-block rounded-md px-2 py-1 text-[10px] font-medium ${style.badge}`}>

                      {style.label}

                    </span>

                    <h3 className="mt-2 break-words text-sm font-semibold text-slate-900">

                      {insight.title}

                    </h3>

                  </div>

                </div>

                <p className="mt-3 break-words text-sm leading-6 text-slate-700">

                  {insight.observation}

                </p>

                <div className="mt-3 border-t border-slate-200/70 pt-3">

                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">

                    Recommended action

                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-600">

                    {insight.recommendation}

                  </p>

                </div>

              </article>
            );
          })}

        </div>

      )}

      <p className="mt-4 text-[11px] leading-5 text-slate-500">

        Insights use internal review thresholds and minimum
        sample sizes. They are not official Microsoft
        benchmarks or confirmed root-cause findings.

      </p>

    </section>
  );
}


export default function CopilotStudioOverview({

  data,

}: CopilotStudioOverviewProps) {

  return (

    <div className="min-w-0 space-y-5">

      {/* Compact overview KPI cards */}

      <OverviewKpis data={data} />




      {/* Conversation and engagement analytics */}

      <div className="
        grid
        min-w-0
        grid-cols-1
        gap-5
        xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]
      ">

        <ConversationActivityChart
          data={data}
        />

        <EngagementOverview
          data={data}
        />

      </div>


      {/* Agent portfolio utilization */}

      <AgentUtilization data={data} />

      {/* Environment comparison */}

      <EnvironmentComparison
        data={data}
      />

      {/* Dynamic management insights */}

      <KeyPerformanceInsights
        data={data}
      />


      {/* Agent activity and estimated costs */}

      <div className="
        grid
        min-w-0
        grid-cols-1
        gap-5
        xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]
      ">

        <MostUsedAgents
          data={data}
        />

        <TokenCostOverview
          data={data}
        />

      </div>

    </div>
  );
}